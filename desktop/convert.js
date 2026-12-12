// Makes any audio or video file playable in Wave.
//
// Wave plays files with the same engine as Chrome, which only understands some formats (MP3, AAC/M4A, WAV, FLAC, Ogg/Opus, MP4, WebM).
// For everything else (WMA, AIFF, APE, AVI, WMV, FLV, MKV, MPG, movies with Dolby or DTS sound, ...) the desktop app uses FFmpeg,
// which comes with the installer, to make a copy Wave can play. The user's original file is never changed.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

// FFmpeg that came with the installer (the "ffmpeg-static" package). Inside the installed app it sits next to app.asar, unpacked.
function findFFmpeg() {
  const tries = [];
  try { const p = require('ffmpeg-static'); if (p) tries.push(String(p).replace(/app\.asar([\\/])/, 'app.asar.unpacked$1'), String(p)); } catch (e) {}
  if (process.env.WAVE_FFMPEG) tries.unshift(process.env.WAVE_FFMPEG);
  for (const p of tries) { try { if (p && fs.existsSync(p)) return p; } catch (e) {} }
  return null;
}

// sounds and pictures the player can play
const AUDIO_OK = new Set(['aac', 'mp3', 'opus', 'vorbis', 'flac', 'pcm_s16le', 'pcm_s24le', 'pcm_s32le', 'pcm_f32le', 'pcm_u8']);
const VIDEO_AUDIO_OK = new Set(['aac', 'mp3', 'opus', 'vorbis', 'flac']);
const MP4_FAMILY = /(^|,)(mov|mp4|m4a)(,|$)/;

function parseProbe(text) {
  const out = { container: '', duration: 0, audio: [], video: [] };
  const c = /Input #0, (.+?), from /.exec(text); if (c) out.container = c[1];
  const d = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(text); if (d) out.duration = +d[1] * 3600 + +d[2] * 60 + +d[3];
  const re = /Stream #0:(\d+)[^:]*: (Video|Audio): ([A-Za-z0-9_]+)([^\n]*)/g; let m;
  while ((m = re.exec(text))) {
    if (m[2] === 'Audio') out.audio.push({ index: +m[1], codec: m[3].toLowerCase() });
    else if (!/attached pic/i.test(m[4])) out.video.push({ index: +m[1], codec: m[3].toLowerCase() });   // album covers inside MP3s are not video
  }
  return out;
}

function probe(ff, file) {
  return new Promise(resolve => {
    let err = '';
    let p; try { p = spawn(ff, ['-hide_banner', '-i', file], { windowsHide: true }); } catch (e) { return resolve(null); }
    p.stderr.on('data', b => { err += b; if (err.length > 400000) err = err.slice(-400000); });
    p.on('error', () => resolve(null));
    p.on('close', () => resolve(/Input #0/.test(err) ? parseProbe(err) : null));
  });
}

// What to do with a file. kind: 'audio' (a song) or 'video' (Cinema). opts.hevc: this computer can show HEVC (H.265) video.
// Returns { need:false } when it already plays, { need:true, ext, type, args } with the FFmpeg arguments to make a playable copy,
// or { error } when there is nothing to play.
function plan(info, kind, opts = {}) {
  if (!info) return { error: 'This file could not be read' };
  const a = info.audio[0] && info.audio[0].codec, v = info.video[0] && info.video[0].codec, cont = info.container || '';
  if (kind === 'audio') {
    if (!a) return { error: 'This file has no sound' };
    const mkv = /matroska|webm/.test(cont);
    const contOK = MP4_FAMILY.test(cont) || /(^|,)(mp3|ogg|wav|flac|aac)(,|$)/.test(cont) || (mkv && (a === 'opus' || a === 'vorbis'));
    const aOK = AUDIO_OK.has(a) && !(/(^|,)ogg(,|$)/.test(cont) && a === 'flac');
    if (contOK && aOK && (!v || MP4_FAMILY.test(cont))) return { need: false };
    const pick = { aac: ['m4a', 'audio/mp4'], mp3: ['mp3', 'audio/mpeg'], flac: ['flac', 'audio/flac'], opus: ['ogg', 'audio/ogg'], vorbis: ['ogg', 'audio/ogg'] }[a];
    if (pick) return { need: true, ext: pick[0], type: pick[1], args: ['-map', '0:a:0', '-vn', '-c:a', 'copy'], fallback: ['-map', '0:a:0', '-vn', '-c:a', 'aac', '-b:a', '256k'], fallbackExt: 'm4a', fallbackType: 'audio/mp4' };
    return { need: true, ext: 'm4a', type: 'audio/mp4', args: ['-map', '0:a:0', '-vn', '-c:a', 'aac', '-b:a', '256k'] };
  }
  if (!v) return { error: 'This file has no picture' };
  const webmV = ['vp8', 'vp9'].includes(v), vOK = v === 'h264' || v === 'av1' || webmV || (v === 'hevc' && opts.hevc);
  const aOK = !a || VIDEO_AUDIO_OK.has(a);
  if (vOK && aOK) {
    if (MP4_FAMILY.test(cont) && !webmV) return { need: false };
    if (/webm/.test(cont) && (webmV || v === 'av1') && (!a || a === 'opus' || a === 'vorbis')) return { need: false };
  }
  const audioOut = fmt => !a ? [] : (fmt === 'webm' ? ((a === 'opus' || a === 'vorbis') ? ['-map', '0:a:0', '-c:a', 'copy'] : ['-map', '0:a:0', '-c:a', 'libopus', '-b:a', '160k'])
    : ((a === 'aac' || a === 'mp3') ? ['-map', '0:a:0', '-c:a', 'copy'] : ['-map', '0:a:0', '-c:a', 'aac', '-b:a', '192k', '-ac', '2']));
  if (webmV) return { need: true, ext: 'webm', type: 'video/webm', args: ['-map', '0:v:0', '-c:v', 'copy', ...audioOut('webm')] };
  const copyV = vOK;   // the picture is fine, only the box or the sound needs changing: quick
  const video = copyV ? ['-map', '0:v:0', '-c:v', 'copy'] : ['-map', '0:v:0', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p'];
  const args = [...video, ...audioOut('mp4'), '-movflags', '+faststart'];
  if (copyV && v === 'hevc') args.splice(4, 0, '-tag:v', 'hvc1');
  return { need: true, ext: 'mp4', type: 'video/mp4', slow: !copyV, args,
    fallback: copyV ? null : ['-map', '0:v:0', '-c:v', 'h264_mf', '-b:v', '6M', '-pix_fmt', 'yuv420p', ...audioOut('mp4'), '-movflags', '+faststart'] };
}

// Runs FFmpeg. onProgress gets 0-100. Resolves { ok, out } or { ok:false, error }.
function run(ff, input, args, out, duration, onProgress, jobs, id) {
  return new Promise(resolve => {
    let err = '', last = -1;
    const p = spawn(ff, ['-hide_banner', '-nostdin', '-y', '-i', input, ...args, out], { windowsHide: true });
    if (jobs && id) jobs.set(id, p);
    p.stderr.on('data', b => {
      const s = String(b); err = (err + s).slice(-20000);
      const m = /time=(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(s);
      if (m && duration > 0 && onProgress) { const pct = Math.max(0, Math.min(99, Math.floor((+m[1] * 3600 + +m[2] * 60 + +m[3]) / duration * 100))); if (pct !== last) { last = pct; try { onProgress(pct); } catch (e) {} } }
    });
    p.on('error', e => resolve({ ok: false, error: e.message }));
    p.on('close', code => {
      if (jobs && id) jobs.delete(id);
      let size = 0; try { size = fs.statSync(out).size; } catch (e) {}
      if (code === 0 && size > 0) resolve({ ok: true, out });
      else { try { fs.rmSync(out, { force: true }); } catch (e) {} resolve({ ok: false, error: (err.trim().split('\n').pop() || 'FFmpeg stopped') }); }
    });
  });
}

class Converter {
  constructor({ ffmpeg, tempDir, log } = {}) {
    this.ff = ffmpeg === undefined ? findFFmpeg() : ffmpeg;
    this.dir = tempDir; this.log = log || (() => {}); this.files = new Map(); this.jobs = new Map(); this.n = 0;
    try { fs.rmSync(this.dir, { recursive: true, force: true }); } catch (e) {}   // copies left over from last time
  }
  get available() { return !!this.ff; }
  async check(file, kind, opts) {
    if (!this.ff) return { available: false };
    const info = await probe(this.ff, file), p = plan(info, kind, opts);
    return { available: true, ...p, duration: info ? info.duration : 0, audio: info && info.audio[0] ? info.audio[0].codec : '', video: info && info.video[0] ? info.video[0].codec : '' };
  }
  // Makes the playable copy. Resolves { ok, token, name, type, size } — the copy is then fetched from wave://app/__media/<token>.
  async convert(file, kind, opts, onProgress, id) {
    if (!this.ff) return { ok: false, error: 'FFmpeg is missing' };
    const info = await probe(this.ff, file), p = plan(info, kind, opts);
    if (p.error) return { ok: false, error: p.error };
    if (!p.need) return { ok: true, same: true };
    fs.mkdirSync(this.dir, { recursive: true });
    const base = path.basename(file).replace(/\.[^.]+$/, '') || 'file', token = 'c' + Date.now().toString(36) + (++this.n);
    let out = path.join(this.dir, token + '.' + p.ext), type = p.type, ext = p.ext;
    let r = await run(this.ff, file, p.args, out, info.duration, onProgress, this.jobs, id);
    if (!r.ok && p.fallback && !this.cancelled(id)) {
      this.log('first try failed (' + r.error + '), trying again another way');
      ext = p.fallbackExt || p.ext; type = p.fallbackType || p.type; out = path.join(this.dir, token + '.' + ext);
      r = await run(this.ff, file, p.fallback, out, info.duration, onProgress, this.jobs, id);
    }
    if (!r.ok) return { ok: false, error: this.cancelled(id) ? 'Stopped' : r.error };
    this.files.set(token, out);
    return { ok: true, token: token + '.' + ext, name: base + '.' + ext, type, size: fs.statSync(out).size };
  }
  cancelled(id) { return id && this._stopped && this._stopped.has(id); }
  stop(id) { (this._stopped = this._stopped || new Set()).add(id); const p = this.jobs.get(id); if (p) { try { p.kill(); } catch (e) {} } }
  // the path of a finished copy, for the wave:// protocol (only names this converter made are served)
  fileFor(name) { const token = String(name).replace(/\.[^.]+$/, ''); const f = this.files.get(token); return f && path.basename(f) === name ? f : null; }
  done(name) { const f = this.fileFor(name); if (!f) return; this.files.delete(String(name).replace(/\.[^.]+$/, '')); try { fs.rmSync(f, { force: true }); } catch (e) {} }
  // a file the page only has in memory (not on disk): saved to a temporary file first
  saveTemp(bytes, name) {
    fs.mkdirSync(this.dir, { recursive: true });
    const safe = String(name || 'file').replace(/[^\w.\- ]+/g, '_').replace(/\.{2,}/g, '.').slice(-80) || 'file';
    const f = path.join(this.dir, 'in-' + Date.now().toString(36) + (++this.n) + '-' + safe);
    fs.writeFileSync(f, Buffer.from(bytes)); this.temps = this.temps || new Set(); this.temps.add(f); return f;
  }
  isTemp(f) { return !!(this.temps && this.temps.has(f)); }
  dropTemp(f) { if (this.isTemp(f)) { this.temps.delete(f); try { fs.rmSync(f, { force: true }); } catch (e) {} } }
}

module.exports = { Converter, plan, parseProbe, probe, findFFmpeg };
