// Wave Assistant on Windows: Windows' own speech recognizer (System.Speech — works offline, nothing leaves the computer)
// listens for the things Wave can do. Wave gives it the list of what can be said (commands, song and playlist names),
// which makes it accurate. One press of the mic = one short listen; "Hey Wave" mode keeps listening until it's turned off.
const { spawn: realSpawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
function Say($o) { [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress)); [Console]::Out.Flush() }
try { Add-Type -AssemblyName System.Speech } catch { Say @{ error = 'no-speech' }; exit 1 }
$rec = $null
foreach ($c in @('en-US', 'en-GB', 'en-AU', 'en-CA', 'en-IN')) {
  try { $rec = New-Object System.Speech.Recognition.SpeechRecognitionEngine([System.Globalization.CultureInfo]::GetCultureInfo($c)); break } catch { $rec = $null }
}
if (-not $rec) { try { $rec = New-Object System.Speech.Recognition.SpeechRecognitionEngine } catch { Say @{ error = 'no-recognizer' }; exit 1 } }
try { $rec.SetInputToDefaultAudioDevice() } catch { Say @{ error = 'no-mic' }; exit 1 }
$lines = [System.IO.File]::ReadAllLines($env:WAVE_PHRASES, [System.Text.Encoding]::UTF8) | Where-Object { $_.Trim() -ne '' } | Select-Object -Unique
$choices = New-Object System.Speech.Recognition.Choices
foreach ($l in $lines) { [void]$choices.Add([string]$l) }
$gb = New-Object System.Speech.Recognition.GrammarBuilder
$gb.Culture = $rec.RecognizerInfo.Culture
$hey = New-Object System.Speech.Recognition.GrammarBuilder
$hey.Culture = $rec.RecognizerInfo.Culture
$hey.Append('hey wave')
if ($env:WAVE_MODE -eq 'wake') { $gb.Append($hey) } else { $gb.Append($hey, 0, 1) }
$gb.Append($choices)
$rec.LoadGrammar((New-Object System.Speech.Recognition.Grammar($gb)))
Say @{ ready = $true }
if ($env:WAVE_MODE -eq 'wake') {
  while ($true) {
    $r = $rec.Recognize()
    if ($r -and $r.Confidence -ge 0.6) { Say @{ text = $r.Text; conf = $r.Confidence } }
  }
} else {
  $r = $rec.Recognize([TimeSpan]::FromSeconds([double]$env:WAVE_SECS))
  if ($r -and $r.Confidence -ge 0.3) { Say @{ text = $r.Text; conf = $r.Confidence } } else { Say @{ error = 'nothing' } }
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
  constructor({ dir, platform = process.platform, spawnImpl = realSpawn, log } = {}) {
    Object.assign(this, { dir, platform, spawn: spawnImpl, log: log || (() => {}) });
    this.once = null; this.wakeProc = null;
  }
  available() { return this.platform === 'win32'; }
  file(name, list) { fs.mkdirSync(this.dir, { recursive: true }); const f = path.join(this.dir, name); fs.writeFileSync(f, cleanPhrases(list).join('\n'), 'utf8'); return f; }
  run(mode, phrasesFile, secs) {
    return this.spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded()],
      { windowsHide: true, env: { ...process.env, WAVE_PHRASES: phrasesFile, WAVE_MODE: mode, WAVE_SECS: String(secs || 7) } });
  }
  // lines of JSON from the script
  lines(proc, onMsg) {
    let buf = '';
    proc.stdout.on('data', d => { buf += d.toString('utf8'); let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l) continue; try { onMsg(JSON.parse(l)); } catch (e) {} } });
  }
  // one short listen: resolves to { text } or { error }
  listen(phrases, { secs = 7, onReady } = {}) {
    if (!this.available()) return Promise.resolve({ error: 'not-windows' });
    if (this.once) { try { this.once.kill(); } catch (e) {} this.once = null; }
    return new Promise(res => {
      let done = false, proc = null;
      const fin = v => { if (done) return; done = true; clearTimeout(to); try { proc && proc.kill(); } catch (e) {} if (this.once === proc) this.once = null; res(v); };
      try { proc = this.run('once', this.file('voice-once.txt', phrases), secs); } catch (e) { return fin({ error: 'no-speech' }); }
      this.once = proc;
      const to = setTimeout(() => fin({ error: 'timeout' }), (secs + 10) * 1000);
      this.lines(proc, m => { if (m.ready) { if (onReady) onReady(); return; } if (m.text) fin({ text: String(m.text) }); else if (m.error) fin({ error: String(m.error) }); });
      proc.on('error', () => fin({ error: 'no-speech' }));
      proc.on('close', () => fin({ error: 'nothing' }));
    });
  }
  // "Hey Wave": keeps listening; every command heard goes to onHeard (without the "hey wave")
  wake(on, phrases, onHeard) {
    if (this.wakeProc) { try { this.wakeProc.kill(); } catch (e) {} this.wakeProc = null; }
    if (!on || !this.available()) return false;
    let proc;
    try { proc = this.run('wake', this.file('voice-wake.txt', phrases)); } catch (e) { return false; }
    this.wakeProc = proc;
    this.lines(proc, m => { if (m.text && onHeard) onHeard(String(m.text).replace(/^hey wave\s*/i, '')); else if (m.error) this.log('voice: ' + m.error); });
    proc.on('error', () => { if (this.wakeProc === proc) this.wakeProc = null; });
    proc.on('close', () => { if (this.wakeProc === proc) this.wakeProc = null; });
    return true;
  }
  stop() { for (const p of [this.once, this.wakeProc]) { try { p && p.kill(); } catch (e) {} } this.once = this.wakeProc = null; }
}

module.exports = { Voice, cleanPhrases, SCRIPT };
