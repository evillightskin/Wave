// Wave Assistant on Windows: Windows' own speech recognizer (System.Speech — works offline, nothing leaves the computer)
// listens for the things Wave can do. Wave gives it the list of what can be said (commands, song and playlist names).
//
// It must not act on ordinary talking, a video or the music itself, so:
//  - next to Wave's commands a second, catch-all grammar (free dictation) is loaded. Anything that is just speech lands
//    there and is thrown away, instead of being forced onto the nearest command (which is what made it do random things);
//  - "Hey Wave" mode only acts on "hey wave" + a command in one go, or "hey wave", a pause, then a command within 10 seconds
//    (7 before 1.6.10; the page can ask for 4 to 20);
//  - every result must be this sure (the confidence Windows reports): see LEVELS. Stricter = fewer mistakes.
// One press of the mic = one short listen. "Hey Wave" mode keeps listening until it's turned off or Wave closes.
//
// 1.6.9: saying just "Hey Wave" now reliably starts the listening —
//  - Wave's own phrases win over the catch-all when both fit (before, "hey wave" could land in the catch-all and be lost);
//  - "hey wave" heard by the catch-all counts as the wake word too;
//  - after the wake word it keeps listening for the whole 7 seconds: a bit of music or noise no longer ends it early;
//  - what's said after the wake word may be worded freely ("guess") — the page works out which command was meant, or
//    says it didn't catch that. Nothing is ever done without the wake word (or a press of the mic) first.
//  - the page is told when the microphone is really open ("armed") and when something is wrong (no mic, no recognizer).
const { spawn: realSpawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const LEVELS = { relaxed: { tw: 0.74, t: 0.66 }, normal: { tw: 0.85, t: 0.78 }, strict: { tw: 0.93, t: 0.88 } };
const levelOf = name => LEVELS[name] || LEVELS.normal;

const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
function Say($o) { [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress)); [Console]::Out.Flush() }
function Alive { if (-not $env:WAVE_PID) { return $true }; return [bool](Get-Process -Id ([int]$env:WAVE_PID) -ErrorAction SilentlyContinue) }
try { Add-Type -AssemblyName System.Speech } catch { Say @{ error = 'no-speech' }; exit 1 }
$rec = $null
foreach ($c in @('en-US', 'en-GB', 'en-AU', 'en-CA', 'en-IN')) {
  try { $rec = New-Object System.Speech.Recognition.SpeechRecognitionEngine([System.Globalization.CultureInfo]::GetCultureInfo($c)); break } catch { $rec = $null }
}
if (-not $rec) { try { $rec = New-Object System.Speech.Recognition.SpeechRecognitionEngine } catch { Say @{ error = 'no-recognizer' }; exit 1 } }
try { $rec.SetInputToDefaultAudioDevice() } catch { Say @{ error = 'no-mic' }; exit 1 }
$culture = $rec.RecognizerInfo.Culture
$T = [double]$env:WAVE_T
$TW = [double]$env:WAVE_TW
function NewGB { $b = New-Object System.Speech.Recognition.GrammarBuilder; $b.Culture = $culture; return $b }
$lines = [System.IO.File]::ReadAllLines($env:WAVE_PHRASES, [System.Text.Encoding]::UTF8) | Where-Object { $_.Trim() -ne '' } | Select-Object -Unique
$choices = New-Object System.Speech.Recognition.Choices
foreach ($l in $lines) { [void]$choices.Add([string]$l) }
$wakeWords = New-Object System.Speech.Recognition.Choices
[void]$wakeWords.Add('hey wave')
[void]$wakeWords.Add('okay wave')
# your own wake word (Settings → Wave Assistant): plain lower-case words, at most four
if ($env:WAVE_WAKE) { $own = ([string]$env:WAVE_WAKE).ToLower().Trim(); if ($own -ne '') { try { [void]$wakeWords.Add($own) } catch { } } }
$b1 = NewGB; $b1.Append($wakeWords)
$gWake = New-Object System.Speech.Recognition.Grammar($b1); $gWake.Name = 'wake'
$b2 = NewGB; $b2.Append($wakeWords); $b2.Append($choices)
$gWakeCmd = New-Object System.Speech.Recognition.Grammar($b2); $gWakeCmd.Name = 'wakecmd'
$b3 = NewGB; $b3.Append($choices)
$gCmd = New-Object System.Speech.Recognition.Grammar($b3); $gCmd.Name = 'cmd'
$sink = $false
try { $gOther = New-Object System.Speech.Recognition.DictationGrammar; $gOther.Name = 'other'; $rec.LoadGrammar($gOther); $sink = $true } catch {
  try { $bw = NewGB; $bw.AppendWildcard(); $gOther = New-Object System.Speech.Recognition.Grammar($bw); $gOther.Name = 'other'; $rec.LoadGrammar($gOther); $sink = $true } catch { $sink = $false }
}
foreach ($g in @($gWake, $gWakeCmd, $gCmd)) { try { $g.Priority = 100 } catch {} }
$rec.LoadGrammar($gWake); $rec.LoadGrammar($gWakeCmd); $rec.LoadGrammar($gCmd)
try { $rec.EndSilenceTimeoutAmbiguous = [TimeSpan]::FromMilliseconds(380) } catch {}
if (-not $sink) { $T = [Math]::Max($T, 0.9); $TW = [Math]::Max($TW, 0.94) }
function WakeOk($r) { $n = WakeLen $r; if ($r.Words.Count -le $n) { return $false }; for ($i = 0; $i -lt $n; $i++) { if ($r.Words[$i].Confidence -lt ($TW - 0.12)) { return $false } }; return $true }
# the words of your own wake word, and how many words the wake word took in what was heard (2 for "hey wave")
$cw = @()
if ($env:WAVE_WAKE) { $own2 = ([string]$env:WAVE_WAKE).ToLower().Trim(); if ($own2 -ne '') { $cw = @($own2 -split '\s+') } }
function WakeLen($r) {
  if ($cw.Count -gt 0 -and $r.Words.Count -ge $cw.Count) {
    $same = $true
    for ($i = 0; $i -lt $cw.Count; $i++) { if ($r.Words[$i].Text.ToLower().Trim(' ', ',', '.', '!', '?') -ne $cw[$i]) { $same = $false; break } }
    if ($same) { return $cw.Count }
  }
  return 2
}
function Rest($r) { $n = WakeLen $r; return (($r.Words | Select-Object -Skip $n | ForEach-Object { $_.Text }) -join ' ') }
# free speech (the catch-all) that begins with the wake word: what came after it, '' for just the wake word, $null otherwise
function AfterWake($r) {
  $w = @($r.Words | ForEach-Object { $_.Text.ToLower().Trim(' ', ',', '.', '!', '?') })
  if ($cw.Count -gt 0 -and $w.Count -ge $cw.Count) {
    $same = $true
    for ($i = 0; $i -lt $cw.Count; $i++) { if ($w[$i] -ne $cw[$i]) { $same = $false; break } }
    if ($same) { return (($w | Select-Object -Skip $cw.Count) -join ' ') }
  }
  if ($w.Count -lt 2) { return $null }
  if ((@('hey', 'hay', 'okay', 'ok') -contains $w[0]) -and (@('wave', 'waves', 'waive') -contains $w[1])) { return (($w | Select-Object -Skip 2) -join ' ') }
  return $null
}
# keeps listening until the time is up; noise or music that isn't a command doesn't end it
function Command($secs, $free) {
  $end = (Get-Date).AddSeconds($secs)
  while ($true) {
    $left = ($end - (Get-Date)).TotalSeconds
    if ($left -lt 0.5) { return $null }
    $r = $rec.Recognize([TimeSpan]::FromSeconds($left))
    if (-not $r) { continue }
    $n = $r.Grammar.Name
    if ($n -eq 'cmd' -and $r.Confidence -ge $T) { return @{ text = $r.Text; conf = $r.Confidence } }
    if ($n -eq 'wakecmd' -and $r.Confidence -ge $T) { return @{ text = (Rest $r); conf = $r.Confidence } }
    if ($n -eq 'other' -and $free -and $r.Confidence -ge ($T - 0.08) -and $r.Words.Count -ge 1 -and $r.Words.Count -le 12) {
      $t = AfterWake $r; if ($t -eq $null) { $t = $r.Text }
      if ($t -ne '') { return @{ guess = $t; conf = $r.Confidence } }
    }
  }
}
Say @{ ready = $true; sink = $sink }
if ($env:WAVE_MODE -ne 'wake') {
  $gWake.Enabled = $false
  $c = Command ([double]$env:WAVE_SECS) $true
  if ($c -and $c.text) { Say @{ text = $c.text; conf = $c.conf } }
  elseif ($c -and $c.guess) { Say @{ text = $c.guess; conf = $c.conf; guess = $true } }
  else { Say @{ error = 'nothing' } }
  exit 0
}
$WAIT = 10; if ($env:WAVE_WAIT) { try { $WAIT = [Math]::Max(4, [Math]::Min(20, [double]$env:WAVE_WAIT)) } catch {} }   # how long you have to say the command after "Hey Wave"
while (Alive) {
  $gWake.Enabled = $true; $gWakeCmd.Enabled = $true; $gCmd.Enabled = $false
  $r = $rec.Recognize([TimeSpan]::FromSeconds(4))
  if (-not $r) { continue }
  $n = $r.Grammar.Name
  if ($n -eq 'wakecmd' -and $r.Confidence -ge $T -and (WakeOk $r)) { Say @{ text = (Rest $r); conf = $r.Confidence }; continue }
  $woke = ($n -eq 'wake' -and $r.Confidence -ge $TW)
  if (-not $woke -and $n -eq 'other' -and $r.Confidence -ge $TW) {
    $t = AfterWake $r
    if ($t -eq '') { $woke = $true }
    elseif ($t -ne $null -and $r.Words.Count -le 12) { Say @{ guess = $t; conf = $r.Confidence }; continue }
  }
  if ($woke) {
    Say @{ wake = $true }
    $gWake.Enabled = $false; $gCmd.Enabled = $true
    $c = Command $WAIT $true
    if ($c -and $c.text) { Say @{ text = $c.text; conf = $c.conf } }
    elseif ($c -and $c.guess) { Say @{ guess = $c.guess; conf = $c.conf } }
    else { Say @{ miss = $true } }
  }
}
`;
const encoded = () => Buffer.from(SCRIPT, 'utf16le').toString('base64');

// your own wake word: plain lower-case words, at most four, never anything PowerShell could read as code
function cleanWake(w){ const s = String(w || '').toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 4).join(' ').slice(0, 30); return s.replace(/ /g, '').length >= 3 && s !== 'hey wave' && s !== 'okay wave' ? s : ''; }
// what can be said: plain words only, one per line, and not too many
function cleanPhrases(list){
  const out = new Set();
  for (const p of Array.isArray(list) ? list : []) { const s = String(p || '').replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 120); if (s) out.add(s); if (out.size >= 6000) break; }
  return [...out];
}

class Voice {
  constructor({ dir, platform = process.platform, spawnImpl = realSpawn, log, pid = process.pid } = {}) {
    Object.assign(this, { dir, platform, spawn: spawnImpl, log: log || (() => {}), pid });
    this.once = null; this.wakeProc = null;
  }
  available() { return this.platform === 'win32'; }
  file(name, list) { fs.mkdirSync(this.dir, { recursive: true }); const f = path.join(this.dir, name); fs.writeFileSync(f, cleanPhrases(list).join('\n'), 'utf8'); return f; }
  run(mode, phrasesFile, { secs = 7, t, tw, wait, wake } = {}) {
    return this.spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded()],
      { windowsHide: true, env: { ...process.env, WAVE_PHRASES: phrasesFile, WAVE_MODE: mode, WAVE_SECS: String(secs), WAVE_T: String(t), WAVE_TW: String(tw), WAVE_WAIT: String(wait || 10), WAVE_WAKE: cleanWake(wake), WAVE_PID: String(this.pid) } });
  }
  // lines of JSON from the script
  lines(proc, onMsg) {
    let buf = '';
    proc.stdout.on('data', d => { buf += d.toString('utf8'); let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l) continue; try { onMsg(JSON.parse(l)); } catch (e) {} } });
  }
  // one short listen (you pressed the mic): resolves to { text } or { error }
  listen(phrases, { secs = 7, onReady, level } = {}) {
    if (!this.available()) return Promise.resolve({ error: 'not-windows' });
    if (this.once) { try { this.once.kill(); } catch (e) {} this.once = null; }
    const L = levelOf(level), t = Math.round(Math.max(0.5, L.t - 0.2) * 100) / 100;   // (you asked it to listen, so it needn't be quite as sure)
    return new Promise(res => {
      let done = false, proc = null;
      const fin = v => { if (done) return; done = true; clearTimeout(to); try { proc && proc.kill(); } catch (e) {} if (this.once === proc) this.once = null; res(v); };
      try { proc = this.run('once', this.file('voice-once.txt', phrases), { secs, t, tw: L.tw }); } catch (e) { return fin({ error: 'no-speech' }); }
      this.once = proc;
      const to = setTimeout(() => fin({ error: 'timeout' }), (secs + 12) * 1000);
      this.lines(proc, m => { if (m.ready) { if (onReady) onReady(); return; } if (m.text) fin({ text: String(m.text), guess: !!m.guess }); else if (m.error) fin({ error: String(m.error) }); });
      proc.on('error', () => fin({ error: 'no-speech' }));
      proc.on('close', () => fin({ error: 'nothing' }));
    });
  }
  // "Hey Wave": keeps listening. onArmed = the microphone is open and it is listening for its name; onWake = it heard
  // "hey wave" and is waiting for the command; onHeard = a command, word for word; onGuess = something else was said
  // after the wake word; onMiss = nothing (clear enough) followed; onError = no microphone / no recognizer / it stopped.
  wake(on, phrases, { level, wait, wakeWord, onHeard, onWake, onMiss, onGuess, onArmed, onError } = {}) {
    if (this.wakeProc) { try { this.wakeProc.kill(); } catch (e) {} this.wakeProc = null; }
    if (!on || !this.available()) return false;
    const L = levelOf(level); let proc;
    try { proc = this.run('wake', this.file('voice-wake.txt', phrases), { t: L.t, tw: L.tw, wait: Math.max(4, Math.min(20, +wait || 10)), wake: wakeWord }); } catch (e) { return false; }
    const own = cleanWake(wakeWord);
    this.wakeProc = proc;
    this.lines(proc, m => {
      if (m.text) { let t = String(m.text).replace(/^(hey|okay) wave\s*/i, ''); if (own && t.toLowerCase().startsWith(own + ' ')) t = t.slice(own.length + 1); if (onHeard) onHeard(t); }
      else if (m.guess) { if (onGuess) onGuess(String(m.guess).slice(0, 200)); }
      else if (m.wake) { if (onWake) onWake(); }
      else if (m.miss) { if (onMiss) onMiss(); }
      else if (m.ready) { if (onArmed) onArmed(); }
      else if (m.error) { told = true; this.log('voice: ' + m.error); if (onError) onError(String(m.error)); }
    });
    let told = false;
    proc.on('error', () => { if (this.wakeProc === proc) { this.wakeProc = null; if (!told && onError) onError('stopped'); } });
    proc.on('close', () => { if (this.wakeProc === proc) { this.wakeProc = null; if (!told && onError) onError('stopped'); } });   // (it ended by itself: not switched off by Wave)
    return true;
  }
  stop() { for (const p of [this.once, this.wakeProc]) { try { p && p.kill(); } catch (e) {} } this.once = this.wakeProc = null; }
}

module.exports = { Voice, cleanPhrases, cleanWake, SCRIPT, LEVELS };
