// Wave Assistant's own speaking voices.
// Windows only comes with two or three voices that sound alike, so Wave can fetch better ones: each voice is one file
// (about 60 MB) plus a small speech engine (about 30 MB, fetched once, with the first voice). They come from the "voices"
// release of Wave's own GitHub page, are kept in Wave's data folder and then work with no internet. The page itself turns
// text into sound with them (in a background thread) — nothing is installed on the computer and nothing is sent anywhere.
const path = require('path');
const fs = require('fs');

const BASE = 'https://github.com/evillightskin/Wave/releases/download/voices/';
const ENGINE = ['ort.wasm.min.js', 'ort-wasm-simd.wasm', 'piper_phonemize.js', 'piper_phonemize.wasm', 'piper_phonemize.data'];
const TYPES = { '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.data': 'application/octet-stream', '.onnx': 'application/octet-stream' };
const okName = n => typeof n === 'string' && /^[A-Za-z0-9_.-]{1,80}$/.test(n) && !n.includes('..') && !n.startsWith('.');
const okVoice = id => okName(id) && /^[a-z]{2}_[A-Z]{2}-[A-Za-z0-9_]+-[a-z_]+$/.test(id);

class Speech {
  constructor({ dir, fetchImpl, base, log }) {
    Object.assign(this, { dir, fetch: fetchImpl, base: base || BASE, log: log || (() => {}) });
    this.sizes = null; this.busy = null; this.stopNow = false;
    try { fs.mkdirSync(dir, { recursive: true }); } catch (e) {}
    try { for (const f of fs.readdirSync(dir)) if (f.endsWith('.part')) fs.rmSync(path.join(dir, f), { force: true }); } catch (e) {}   // half-finished downloads from last time
    try { this.sizes = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')).files || null; } catch (e) {}
  }
  // how big every file should be (so a file that was cut off is never used)
  async index() {
    try {
      const r = await this.fetch(this.base + 'index.json', { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json(); if (j && j.files && typeof j.files === 'object') { this.sizes = j.files; try { fs.writeFileSync(path.join(this.dir, 'index.json'), JSON.stringify(j)); } catch (e) {} }
    } catch (e) { this.log('voices: no list (' + (e && e.message) + ')'); }
    return this.sizes;
  }
  has(name) {
    if (!okName(name)) return false;
    try { const s = fs.statSync(path.join(this.dir, name)); return s.isFile() && s.size > 0 && (!this.sizes || !this.sizes[name] || this.sizes[name] === s.size); } catch (e) { return false; }
  }
  filesFor(id) { return [id + '.onnx.json', id + '.onnx']; }
  // { engine, voices: [ids that are ready], busy: id being fetched }
  status() {
    let voices = [];
    try { voices = fs.readdirSync(this.dir).filter(f => f.endsWith('.onnx')).map(f => f.slice(0, -5)).filter(id => okVoice(id) && this.filesFor(id).every(f => this.has(f))); } catch (e) {}
    return { engine: ENGINE.every(f => this.has(f)), voices, busy: this.busy };
  }
  async one(name, tick) {
    const r = await this.fetch(this.base + name, { cache: 'no-store' }); if (!r.ok) throw new Error(name + ': HTTP ' + r.status);
    const want = (this.sizes && this.sizes[name]) || +r.headers.get('content-length') || 0, file = path.join(this.dir, name), part = file + '.part';
    const out = fs.createWriteStream(part); let got = 0;
    try {
      const rd = r.body.getReader();
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        if (this.stopNow) { try { await rd.cancel(); } catch (e) {} throw new Error('stopped'); }
        got += value.length; tick(value.length);
        if (!out.write(Buffer.from(value))) await new Promise(res => out.once('drain', res));
      }
      await new Promise((res, rej) => out.end(er => er ? rej(er) : res()));
    } catch (e) { try { out.destroy(); } catch (er) {} try { fs.rmSync(part, { force: true }); } catch (er) {} throw e; }
    if (want && got !== want) { try { fs.rmSync(part, { force: true }); } catch (e) {} throw new Error(name + ': the download was cut off'); }
    fs.renameSync(part, file);
  }
  // fetches a voice (and, the first time, the speech engine). onProgress({ id, got, total }) a few times a second.
  async get(id, onProgress) {
    if (!okVoice(id)) return { ok: false, why: 'bad' };
    if (this.busy) return { ok: false, why: 'busy' };
    this.busy = id; this.stopNow = false;
    try {
      await this.index();
      const need = [...ENGINE, ...this.filesFor(id)].filter(f => !this.has(f));
      const total = need.reduce((n, f) => n + ((this.sizes && this.sizes[f]) || 0), 0); let got = 0, last = 0;
      const tick = n => { got += n; const now = Date.now(); if (onProgress && now - last > 200) { last = now; try { onProgress({ id, got, total }); } catch (e) {} } };
      for (const f of need) await this.one(f, tick);
      if (onProgress) { try { onProgress({ id, got: total || got, total: total || got, done: true }); } catch (e) {} }
      this.log('voice ' + id + ' ready');
      return { ok: true };
    } catch (e) {
      const stopped = e && e.message === 'stopped'; this.log('voice ' + id + (stopped ? ' stopped' : ' failed: ' + (e && e.message)));
      return { ok: false, why: stopped ? 'stopped' : 'failed' };
    } finally { this.busy = null; this.stopNow = false; }
  }
  stop() { if (this.busy) this.stopNow = true; return true; }
  remove(id) {
    if (!okVoice(id) || this.busy === id) return false;
    for (const f of this.filesFor(id)) { try { fs.rmSync(path.join(this.dir, f), { force: true }); } catch (e) {} }
    return true;
  }
  // for wave://app/__voices/<name>: the file's path and type, or null
  file(name) {
    if (!okName(name)) return null;
    const f = path.join(this.dir, name); if (path.dirname(f) !== path.normalize(this.dir)) return null;
    try { if (!fs.statSync(f).isFile()) return null; } catch (e) { return null; }
    return { file: f, type: TYPES[path.extname(name)] || 'application/octet-stream' };
  }
}

module.exports = { Speech, ENGINE, okVoice };
