// Copies the Wave web app (the files at the top of the repository) into desktop/web so the desktop app can bundle it.
const fs = require('fs'), path = require('path');
const from = path.join(__dirname, '..'), to = path.join(__dirname, 'web');
const files = ['index.html', 'manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
fs.mkdirSync(to, { recursive: true });
for (const f of files) {
  const src = path.join(from, f);
  if (!fs.existsSync(src)) { console.error(`Missing ${f} — put the desktop folder next to Wave's index.html`); process.exit(1); }
  fs.copyFileSync(src, path.join(to, f));
}
// extra files: copied when they are there (the app works without them, that part just isn't available)
for (const f of ['cinema.js', 'widget.html', 'lang.js']) { const src = path.join(from, f); if (fs.existsSync(src)) fs.copyFileSync(src, path.join(to, f)); else console.warn(`Note: ${f} is not in the repository`); }
console.log('Wave web files copied into desktop/web');
// The installer's extra steps live in build/installer.nsh. GitHub's upload page can drop folders, so an installer.nsh
// uploaded right next to this file is used as well: it is copied into build/ before every build.
const nshTop = path.join(__dirname, 'installer.nsh'), nshDir = path.join(__dirname, 'build'), nsh = path.join(nshDir, 'installer.nsh');
if (fs.existsSync(nshTop)) { fs.mkdirSync(nshDir, { recursive: true }); fs.copyFileSync(nshTop, nsh); console.log('installer.nsh copied into desktop/build'); }
if (!fs.existsSync(nsh) || !/customCheckAppRunning/.test(fs.readFileSync(nsh, 'utf8'))) console.warn('Note: installer.nsh has no closing step, so the installer will ask before closing Wave');
