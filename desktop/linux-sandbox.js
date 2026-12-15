// electron-builder "afterPack" step (Linux builds only).
// Chromium needs one of two sandboxes: a "setuid" helper (set up by the .deb and .rpm installers) or "user namespaces".
// Newer Linux (Ubuntu 24.04 and up) blocks user namespaces, and an AppImage can't use the setuid helper — the app then
// crashes before any of Wave's own code runs. So the program file becomes a tiny launcher that turns the sandbox off
// only where neither can work: always inside an AppImage, and for the .tar.gz when user namespaces are blocked.
// The .deb, the .rpm and ChromeOS keep the sandbox on.
const fs = require('fs'), path = require('path');
exports.default = async ctx => {
  if (ctx.electronPlatformName !== 'linux') return;
  const exe = ctx.packager.executableName || 'wave', bin = path.join(ctx.appOutDir, exe), real = path.join(ctx.appOutDir, exe + '-bin');
  if (!fs.existsSync(bin)) throw new Error(`Wave: ${bin} is missing`);
  const head = Buffer.alloc(9), fd = fs.openSync(bin, 'r'); fs.readSync(fd, head, 0, 9, 0); fs.closeSync(fd);
  if (head.toString('latin1') === '#!/bin/sh' && fs.existsSync(real)) return;   // (already done in this folder)
  fs.renameSync(bin, real);   // (a fresh program file from a second build in the same folder replaces the old one too)
  fs.writeFileSync(bin, `#!/bin/sh
# Wave launcher (made by linux-sandbox.js): turns Chromium's sandbox off only where it can't start.
HERE="$(dirname "$(readlink -f "$0")")"
NOSB=""
if [ -n "$APPIMAGE" ]; then
  NOSB=1
else
  SB="$HERE/chrome-sandbox"
  if [ ! -u "$SB" ] || [ "$(stat -c %u "$SB" 2>/dev/null)" != "0" ]; then
    # no setuid helper here (the .tar.gz): use user namespaces if the system allows them
    if [ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null)" = "1" ] || [ "$(cat /proc/sys/kernel/unprivileged_userns_clone 2>/dev/null)" = "0" ] || [ "$(cat /proc/sys/user/max_user_namespaces 2>/dev/null)" = "0" ]; then NOSB=1; fi
  fi
fi
if [ -n "$NOSB" ]; then exec "$HERE/${exe}-bin" --no-sandbox "$@"; fi
exec "$HERE/${exe}-bin" "$@"
`, { mode: 0o755 });
  fs.chmodSync(bin, 0o755);
  console.log(`  • Wave: ${exe} is now a launcher for ${exe}-bin`);
};
