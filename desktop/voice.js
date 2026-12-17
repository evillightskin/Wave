// Wave Assistant on Windows: Windows' own speech recognizer (System.Speech — works offline, nothing leaves the computer)
// listens for the things Wave can do. Wave gives it the list of what can be said (commands, song and playlist names).
//
// It must not act on ordinary talking, a video or the music itself, so:
//  - next to Wave's commands a second, catch-all grammar (free dictation) is loaded. Anything that is just speech lands
//    there and is thrown away, instead of being forced onto the nearest command (which is what made it do random things);
//  - "Hey Wave" mode only acts on "hey wave" + a command in one go, or "hey wave", a pause, then a command within 6 seconds;
//  - every result must be this sure (the confidence Windows reports): see LEVELS. Stricter = fewer mistakes.
// One press of the mic = one short listen. "Hey Wave" mode keeps listening until it's turned off or Wave closes.
const { spawn: realSpawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const LEVELS = { relaxed: { tw: 0.8, t: 0.68 }, normal: { tw: 0.9, t: 0.8 }, strict: { tw: 0.95, t: 0.88 } };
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
$rec.LoadGrammar($gWake); $rec.LoadGrammar($gWakeCmd); $rec.LoadGrammar($gCmd)
if (-not $sink) { $T = [Math]::Max($T, 0.9); $TW = [Math]::Max($TW, 0.94) }
function WakeOk($r) { if ($r.Words.Count -lt 3) { return $false }; return (($r.Words[0].Confidence -ge ($TW - 0.12)) -and ($r.Words[1].Confidence -ge ($TW - 0.12))) }
function Rest($r) { return (($r.Words | Select-Object -Skip 2 | ForEach-Object { $_.Text }) -join ' ') }
Say @{ ready = $true; sink = $sink }
if ($env:WAVE_MODE -ne 'wake') {
  $gWake.Enabled = $false
  $r = $rec.Recognize([TimeSpan]::FromSeconds([double]$env:WAVE_SECS))
  if ($r -and $r.Grammar.Name -eq 'wakecmd' -and $r.Confidence -ge $T) { Say @{ text = (Rest $r); conf = $r.Confidence } }
  elseif ($r -and $r.Grammar.Name -eq 'cmd' -and $r.Confidence -ge $T) { Say @{ text = $r.Text; conf = $r.Confidence } }
  else { Say @{ error = 'nothing' } }
  exit 0
}
while (Alive) {
  $gWake.Enabled = $true; $gWakeCmd.Enabled = $true; $gCmd.Enabled = $false
  $r = $rec.Recognize([TimeSpan]::FromSeconds(4))
  if (-not $r) { continue }
  $n = $r.Grammar.Name
  if ($n -eq 'wakecmd' -and $r.Confidence -ge $T -and (WakeOk $r)) { Say @{ text = (Rest $r); conf = $r.Confidence }; continue }
  if ($n -eq 'wake' -and $r.Confidence -ge $TW) {
    Say @{ wake = $true }
    $gWake.Enabled = $false; $gWakeCmd.Enabled = $false; $gCmd.Enabled = $true
    $r2 = $rec.Recognize([TimeSpan]::FromSeconds(6))
    if ($r2 -and $r2.Grammar.Name -eq 'cmd' -and $r2.Confidence -ge $T) { Say @{ text = $r2.Text; conf = $r2.Confidence } } else { Say @{ miss = $true } }
  }
}
`;
const encoded = () => Buffer.from(SCRIPT, 'utf16le').toString('base64');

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
  run(mode, phrasesFile, { secs = 7, t, tw } = {}) {
    return this.spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded()],
      { windowsHide: true, env: { ...process.env, WAVE_PHRASES: phrasesFile, WAVE_MODE: mode, WAVE_SECS: String(secs), WAVE_T: String(t), WAVE_TW: String(tw), WAVE_PID: String(this.pid) } });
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
      this.lines(proc, m => { if (m.ready) { if (onReady) onReady(); return; } if (m.text) fin({ text: String(m.text) }); else if (m.error) fin({ error: String(m.error) }); });
      proc.on('error', () => fin({ error: 'no-speech' }));
      proc.on('close', () => fin({ error: 'nothing' }));
    });
  }
  // "Hey Wave": keeps listening. onWake = it heard "hey wave" and is waiting for the command; onHeard = a command;
  // onMiss = nothing (clear enough) followed.
  wake(on, phrases, { level, onHeard, onWake, onMiss } = {}) {
    if (this.wakeProc) { try { this.wakeProc.kill(); } catch (e) {} this.wakeProc = null; }
    if (!on || !this.available()) return false;
    const L = levelOf(level); let proc;
    try { proc = this.run('wake', this.file('voice-wake.txt', phrases), { t: L.t, tw: L.tw }); } catch (e) { return false; }
    this.wakeProc = proc;
    this.lines(proc, m => {
      if (m.text) { if (onHeard) onHeard(String(m.text).replace(/^(hey|okay) wave\s*/i, '')); }
      else if (m.wake) { if (onWake) onWake(); }
      else if (m.miss) { if (onMiss) onMiss(); }
      else if (m.error) this.log('voice: ' + m.error);
    });
    proc.on('error', () => { if (this.wakeProc === proc) this.wakeProc = null; });
    proc.on('close', () => { if (this.wakeProc === proc) this.wakeProc = null; });
    return true;
  }
  stop() { for (const p of [this.once, this.wakeProc]) { try { p && p.kill(); } catch (e) {} } this.once = this.wakeProc = null; }
}

module.exports = { Voice, cleanPhrases, SCRIPT, LEVELS };
