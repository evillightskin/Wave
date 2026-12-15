// electron-builder "afterPack" step (Linux builds only).
// Newer Linux (Ubuntu 24.04 and up) blocks Chromium's sandbox inside an AppImage, and the app then crashes before any of
// Wave's own code runs. So the program file becomes a tiny launcher: inside an AppImage it starts Wave with --no-sandbox;
// everywhere else (the .deb, ChromeOS) Wave starts normally, with the sandbox.
const fs = require('fs'), path = require('path');
exports.default = async ctx => {
  if (ctx.electronPlatformName !== 'linux') return;
  const exe = ctx.packager.executableName || 'wave', bin = path.join(ctx.appOutDir, exe), real = path.join(ctx.appOutDir, exe + '-bin');
  if (!fs.existsSync(bin)) throw new Error(`Wave: ${bin} is missing`);
  if (fs.existsSync(real)) return;   // (already done)
  fs.renameSync(bin, real);
  fs.writeFileSync(bin, `#!/bin/sh
# Wave launcher (made by linux-sandbox.js). Inside an AppImage the Chromium sandbox can't start on newer Linux, so it is turned off there.
HERE="$(dirname "$(readlink -f "$0")")"
if [ -n "$APPIMAGE" ]; then exec "$HERE/${exe}-bin" --no-sandbox "$@"; fi
exec "$HERE/${exe}-bin" "$@"
`, { mode: 0o755 });
  fs.chmodSync(bin, 0o755);
  console.log(`  • Wave: ${exe} is now a launcher for ${exe}-bin`);
};
