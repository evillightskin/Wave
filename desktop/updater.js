// Keeps Wave's own files up to date without reinstalling.
//
// The desktop app carries a copy of Wave's files (the same files the phone version uses). This checks the Wave website for a newer
// copy, downloads it next to the app's saved data, and from then on the app uses that copy. If anything goes wrong (no internet,
// a half-finished download, a broken file) the app simply keeps using the copy it already has. Music and settings are never touched.
const fs = require('fs');
const path = require('path');

const FILES = ['index.html', 'cinema.js', 'widget.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
// The website can also list extra files in files.json (e.g. ["newpart.js"]), so a future Wave can add a file without a new installer.
const safeName = n => typeof n === 'string' && /^[A-Za-z0-9][\w.-]{0,80}$/.test(n) && !n.includes('..');
const buildOf = html => { const m = /const APP_VERSION = \d+, BUILD = (\d+);/.exec(String(html || '')); return m ? +m[1] : 0; };
const readBuild = dir => { try { return buildOf(fs.readFileSync(path.join(dir, 'index.html'), 'utf8')); } catch (e) { return 0; } };

class WebUpdater {
  // bundled: folder inside the app · store: folder for downloaded copies · base: the website address, ending in "/"
  constructor({ bundled, store, base, fetchImpl, log }) {
    this.bundled = bundled; this.store = store; this.base = base;
    this.fetch = fetchImpl || ((u, o) => fetch(u, o)); this.log = log || (() => {}); this.busy = false;
  }
  // the folder Wave is served from: the newest downloaded copy if it is newer than the one inside the app, otherwise the one inside the app
  root() {
    try {
      const cur = JSON.parse(fs.readFileSync(path.join(this.store, 'current.json'), 'utf8')), dir = path.join(this.store, path.basename(String(cur.dir)));
      const b = readBuild(dir);
      if (b > 0 && b === cur.build && b > readBuild(this.bundled)) return dir;
    } catch (e) {}
    return this.bundled;
  }
  build() { return readBuild(this.root()); }
  async get(name, asText) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000);
    try {
      const res = await this.fetch(this.base + name + '?t=' + Date.now(), { cache: 'no-store', signal: ctl.signal });
      if (!res.ok) return null;
      return asText ? await res.text() : Buffer.from(await res.arrayBuffer());
    } finally { clearTimeout(timer); }
  }
  // Looks for a newer Wave. Never throws. Resolves to { updated, build }.
  async check() {
    if (this.busy) return { updated: false, build: this.build() };
    this.busy = true; const have = this.build();
    try {
      const html = await this.get('index.html', true), build = buildOf(html);
      if (!html || !(build > have)) return { updated: false, build: have };
      if (html.length < 50000 || !/<\/html>\s*$/.test(html) || !html.includes('Wave.mp4')) { this.log('the downloaded page does not look like Wave'); return { updated: false, build: have }; }
      fs.mkdirSync(this.store, { recursive: true });
      const name = 'web-' + build, part = path.join(this.store, name + '.part'), dir = path.join(this.store, name), from = this.root();
      fs.rmSync(part, { recursive: true, force: true }); fs.mkdirSync(part, { recursive: true });
      fs.writeFileSync(path.join(part, 'index.html'), html);
      let list = FILES.slice();
      try { const extra = JSON.parse((await this.get('files.json', true)) || '[]'); if (Array.isArray(extra)) for (const f of extra.slice(0, 40)) if (safeName(f) && !list.includes(f)) list.push(f); } catch (e) {}
      for (const f of list) {
        if (f === 'index.html') continue;
        let data = null; try { data = await this.get(f, false); } catch (e) {}
        if (data && data.length) fs.writeFileSync(path.join(part, f), data);
        else if (fs.existsSync(path.join(from, f))) fs.copyFileSync(path.join(from, f), path.join(part, f));   // keep the one we already have
      }
      if (readBuild(part) !== build) return { updated: false, build: have };
      fs.rmSync(dir, { recursive: true, force: true }); fs.renameSync(part, dir);
      const tmp = path.join(this.store, 'current.json.tmp');
      fs.writeFileSync(tmp, JSON.stringify({ dir: name, build, at: new Date().toISOString() })); fs.renameSync(tmp, path.join(this.store, 'current.json'));
      for (const d of fs.readdirSync(this.store)) if (/^web-\d+(\.part)?$/.test(d) && d !== name && path.join(this.store, d) !== this.inUse) {   // (not the copy this session is running from)
         try { fs.rmSync(path.join(this.store, d), { recursive: true, force: true }); } catch (e) {} }   // older copies
      this.log('Wave updated to build ' + build);
      return { updated: true, build };
    } catch (e) { this.log('update check failed: ' + (e && e.message)); return { updated: false, build: have }; }
    finally { this.busy = false; }
  }
}
module.exports = { WebUpdater, buildOf, FILES };
