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
console.log('Wave web files copied into desktop/web');
