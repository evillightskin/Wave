// Your own app icon (Settings → Computer app → App icon).
// A picture you choose becomes Wave's icon: on the window and the taskbar straight away, and — on Windows — on Wave's shortcuts
// (desktop, Start menu, and the taskbar pin), because those are what Windows draws the icon from.
// Wave's own program file is never changed. "Back to Wave's icon" points every shortcut at the program again.
const fs = require('fs');
const path = require('path');

const SIZES = [16, 24, 32, 48, 64, 128, 256];   // the sizes Windows asks for
const NAME = /^app-icon-[a-z0-9]+\.(png|ico)$/;

// An .ico file from PNG pictures of several sizes (Windows reads PNG pictures inside an .ico).
function ico(list) {
  const n = list.length, head = Buffer.alloc(6 + 16 * n);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(n, 4);
  let at = head.length;
  list.forEach((p, i) => {
    const o = 6 + 16 * i, s = p.size >= 256 ? 0 : p.size;   // (0 means 256)
    head.writeUInt8(s, o); head.writeUInt8(s, o + 1); head.writeUInt8(0, o + 2); head.writeUInt8(0, o + 3);
    head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(p.png.length, o + 8); head.writeUInt32LE(at, o + 12);
    at += p.png.length;
  });
  return Buffer.concat([head, ...list.map(p => p.png)]);
}

class AppIcon {
  // dir: Wave's data folder · nativeImage, shell: Electron's · exe: the running program · links: the shortcut files to keep in step (Windows)
  constructor({ dir, nativeImage, shell, platform, exe, links }) {
    this.dir = dir; this.ni = nativeImage; this.shell = shell; this.win = platform === 'win32'; this.exe = exe || ''; this.links = (links || []).filter(Boolean);
    this.cfg = path.join(dir, 'app-icon.json');
  }
  get can() { return !!(this.ni && typeof this.ni.createFromDataURL === 'function'); }
  // the picture in use now: { png, ico } (full paths), or null for Wave's own icon
  current() {
    try {
      const c = JSON.parse(fs.readFileSync(this.cfg, 'utf8'));
      if (!c || !NAME.test(c.png || '') || !NAME.test(c.ico || '')) return null;
      const png = path.join(this.dir, c.png), icoF = path.join(this.dir, c.ico);
      return fs.existsSync(png) && fs.existsSync(icoF) ? { png, ico: icoF } : null;
    } catch (e) { return null; }
  }
  // for a window: the chosen picture, or null
  image() { try { const c = this.current(); if (!c || !this.can) return null; const img = this.ni.createFromPath(c.png); return img && !img.isEmpty() ? img : null; } catch (e) { return null; } }
  // for the page: is a picture in use, and what does it look like
  info() {
    const c = this.current(); let url = '';
    try { if (c) url = 'data:image/png;base64,' + fs.readFileSync(c.png).toString('base64'); } catch (e) {}
    return { can: this.can, custom: !!c, url, shortcuts: this.win };
  }
  tidy(keep) { try { for (const f of fs.readdirSync(this.dir)) if (NAME.test(f) && !(keep || []).includes(f)) { try { fs.unlinkSync(path.join(this.dir, f)); } catch (e) {} } } catch (e) {} }
  // a new picture (a PNG, JPEG or WebP as a data address, at most about 4 MB): cut square, saved in every size Windows wants
  set(dataUrl) {
    try {
      if (!this.can) return { ok: false, why: 'unavailable' };
      if (typeof dataUrl !== 'string' || dataUrl.length > 6e6 || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) return { ok: false, why: 'picture' };
      let img = this.ni.createFromDataURL(dataUrl); if (!img || img.isEmpty()) return { ok: false, why: 'picture' };
      const sz = img.getSize(), side = Math.min(sz.width, sz.height); if (!(side >= 16)) return { ok: false, why: 'small' };
      if (sz.width !== sz.height) img = img.crop({ x: Math.floor((sz.width - side) / 2), y: Math.floor((sz.height - side) / 2), width: side, height: side });
      const at = (s) => img.resize({ width: s, height: s, quality: 'best' }).toPNG();
      const stamp = Date.now().toString(36), png = 'app-icon-' + stamp + '.png', icoF = 'app-icon-' + stamp + '.ico';   // (a new name each time: Windows keeps old pictures in mind by their file name)
      fs.mkdirSync(this.dir, { recursive: true });
      fs.writeFileSync(path.join(this.dir, png), at(256));
      fs.writeFileSync(path.join(this.dir, icoF), ico(SIZES.map(s => ({ size: s, png: at(s) }))));
      fs.writeFileSync(this.cfg, JSON.stringify({ png, ico: icoF, at: Date.now() }));
      this.tidy([png, icoF]);
      return { ok: true, shortcuts: this.point(path.join(this.dir, icoF)) };
    } catch (e) { return { ok: false, why: 'failed' }; }
  }
  // back to Wave's own icon
  clear() {
    try { fs.unlinkSync(this.cfg); } catch (e) {}
    const n = this.point(null); this.tidy([]);
    return { ok: true, shortcuts: n };
  }
  // Windows: Wave's shortcuts show this picture (null: the program's own icon again). Only shortcuts that really open this copy of Wave are touched.
  // Returns how many shortcuts were changed.
  point(icoPath, onlyIfDifferent) {
    if (!this.win || !this.shell || typeof this.shell.writeShortcutLink !== 'function') return 0;
    const same = (a, b) => path.resolve(String(a || '')).toLowerCase() === path.resolve(String(b || '')).toLowerCase();
    let n = 0;
    for (const p of this.links) {
      try {
        if (!fs.existsSync(p)) continue;
        const cur = this.shell.readShortcutLink(p); if (!cur || !same(cur.target, this.exe)) continue;
        const want = icoPath || this.exe; if (onlyIfDifferent && same(cur.icon, want) && !(cur.iconIndex > 0)) continue;
        if (this.shell.writeShortcutLink(p, 'update', { ...cur, icon: want, iconIndex: 0 })) n++;
      } catch (e) {}
    }
    return n;
  }
  // at start-up: an update of the app writes its shortcuts afresh, with Wave's own icon — the chosen picture is put back on them
  sync() { try { const c = this.current(); return c ? this.point(c.ico, true) : 0; } catch (e) { return 0; } }
}

module.exports = { AppIcon, ico, SIZES };
