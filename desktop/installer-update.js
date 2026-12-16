// Settings → About → Check for updates, for the app itself (not just Wave's page): when a newer installer is on the
// "desktop" release, it is downloaded by itself; "Install" runs it and closes Wave. The installer closes the old Wave,
// writes the new one over it and opens it again. Works for the Windows installer and the Linux AppImage; for .deb, .rpm
// and .tar.gz the page tells you to get the new file from the website (those need your password to install).
const path = require('path');
const fs = require('fs');

const RELEASE_API = 'https://api.github.com/repos/evillightskin/Wave/releases/tags/desktop';

// "1.6.10" is newer than "1.6.9"
function newer(a, b) {
  const pa = String(a || '').split('.').map(n => parseInt(n, 10) || 0), pb = String(b || '').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
}

class InstallerUpdate {
  constructor({ current, dir, platform, arch, appImage, fetchImpl, log }) {
    Object.assign(this, { current, dir, platform, arch, appImage, fetch: fetchImpl, log: log || (() => {}) });
    this.ready = null; this.busy = null;
  }
  kind() { return this.platform === 'win32' ? 'win' : this.platform === 'linux' && this.appImage ? 'appimage' : this.platform === 'linux' ? 'linux' : ''; }
  // the old downloaded installers are deleted (the one in use is gone once it has run)
  clean(keep) {
    try { for (const f of fs.readdirSync(this.dir)) { const p = path.join(this.dir, f); if (p !== keep) { try { fs.rmSync(p, { force: true, recursive: true }); } catch (e) {} } } } catch (e) {}
  }
  async json(url) { const r = await this.fetch(url, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Wave' }, cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
  // { newer, version, ready, manual } — never throws
  check() {
    if (this.busy) return this.busy;
    this.busy = (async () => {
      const kind = this.kind(); if (!kind) return { newer: false };
      try {
        const rel = await this.json(RELEASE_API), assets = rel.assets || [];
        const vf = assets.find(a => a.name === (kind === 'win' ? 'version-win.json' : 'version-linux.json'));
        if (!vf) return { newer: false };
        const v = String((await this.json(vf.browser_download_url)).version || '');
        if (!newer(v, this.current)) { this.clean(); return { newer: false, version: v }; }
        if (kind === 'linux') return { newer: true, version: v, manual: true };   // .deb / .rpm / .tar.gz: from the website
        const want = kind === 'win' ? assets.find(a => /\.exe$/i.test(a.name)) : assets.find(a => a.name === (this.arch === 'arm64' ? 'Wave-arm64.AppImage' : 'Wave-x64.AppImage'));
        if (!want) return { newer: true, version: v, manual: true };
        fs.mkdirSync(this.dir, { recursive: true });
        const file = path.join(this.dir, `Wave-${v}${kind === 'win' ? '.exe' : '.AppImage'}`);
        let have = false; try { have = fs.statSync(file).size === want.size; } catch (e) {}
        if (!have) {
          const r = await this.fetch(want.browser_download_url, { headers: { 'User-Agent': 'Wave' } });
          if (!r.ok) throw new Error('download HTTP ' + r.status);
          const buf = Buffer.from(await r.arrayBuffer());
          if (want.size && buf.length !== want.size) throw new Error('download was cut off');
          fs.writeFileSync(file + '.part', buf); fs.renameSync(file + '.part', file);
          if (kind === 'appimage') fs.chmodSync(file, 0o755);
        }
        this.clean(file); this.ready = { file, version: v, kind };
        this.log('new app ' + v + ' downloaded');
        return { newer: true, version: v, ready: true };
      } catch (e) { this.log('app update check failed: ' + (e && e.message)); return { newer: false, failed: true }; }
      finally { this.busy = null; }
    })();
    return this.busy;
  }
  // runs the downloaded installer; the caller quits Wave right after
  install(spawn) {
    const r = this.ready; if (!r || !fs.existsSync(r.file)) return false;
    if (r.kind === 'win') {   // the installer closes Wave, puts the new one in place and opens it
      spawn(r.file, ['--updated', '--force-run'], { detached: true, stdio: 'ignore' }).unref();
      return true;
    }
    if (r.kind === 'appimage' && this.appImage) {   // the new AppImage takes the old one's place, then opens
      const tmp = this.appImage + '.new';
      fs.copyFileSync(r.file, tmp); fs.chmodSync(tmp, 0o755); fs.renameSync(tmp, this.appImage);
      spawn(this.appImage, [], { detached: true, stdio: 'ignore' }).unref();
      return true;
    }
    return false;
  }
}

module.exports = { InstallerUpdate, newer };
