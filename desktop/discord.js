// Talks to the Discord desktop app on this computer (Rich Presence), with no extra libraries.
// If Discord isn't open, it quietly keeps checking and connects when it appears.
const net = require('net');
const path = require('path');

const OP = { HANDSHAKE: 0, FRAME: 1, CLOSE: 2, PING: 3, PONG: 4 };

function pipePaths() {
  const out = [];
  for (let i = 0; i < 10; i++) {
    if (process.platform === 'win32') out.push(`\\\\?\\pipe\\discord-ipc-${i}`);
    else {
      const base = process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || process.env.TMP || process.env.TEMP || '/tmp';
      out.push(path.join(base, `discord-ipc-${i}`));
      out.push(path.join(base, 'app', 'com.discordapp.Discord', `discord-ipc-${i}`));   // Flatpak
      out.push(path.join(base, 'snap.discord', `discord-ipc-${i}`));                    // Snap
    }
  }
  return out;
}

function encode(op, data) {
  const body = Buffer.from(JSON.stringify(data), 'utf8');
  const head = Buffer.alloc(8);
  head.writeInt32LE(op, 0); head.writeInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

class DiscordPresence {
  constructor(clientId, opts = {}) {
    this.clientId = String(clientId);
    this.paths = opts.paths || pipePaths();
    this.retryMs = opts.retryMs || 15000;
    this.socket = null; this.ready = false; this.wanted = null; this.sent = undefined; this.timer = null; this.closed = false; this.buf = Buffer.alloc(0);
    this.connect();
  }
  connect() {
    if (this.closed || this.socket) return;
    const tryPath = i => {
      if (this.closed) return;
      if (i >= this.paths.length) return this.later();
      const s = net.createConnection(this.paths[i]);
      let opened = false;
      s.once('connect', () => { opened = true; this.socket = s; this.buf = Buffer.alloc(0); s.write(encode(OP.HANDSHAKE, { v: 1, client_id: this.clientId })); });
      s.on('data', d => this.onData(d));
      s.once('error', () => { if (!opened) tryPath(i + 1); });
      s.once('close', () => { if (opened) { this.socket = null; this.ready = false; this.sent = undefined; this.later(); } });
    };
    tryPath(0);
  }
  later() { if (this.closed || this.timer) return; this.timer = setTimeout(() => { this.timer = null; this.connect(); }, this.retryMs); }
  onData(d) {
    this.buf = Buffer.concat([this.buf, d]);
    while (this.buf.length >= 8) {
      const op = this.buf.readInt32LE(0), len = this.buf.readInt32LE(4);
      if (this.buf.length < 8 + len) return;
      let msg = null; try { msg = JSON.parse(this.buf.slice(8, 8 + len).toString('utf8')); } catch (e) {}
      this.buf = this.buf.slice(8 + len);
      if (op === OP.PING) this.socket && this.socket.write(encode(OP.PONG, msg || {}));
      else if (op === OP.CLOSE) { this.socket && this.socket.destroy(); return; }
      else if (op === OP.FRAME && msg && msg.cmd === 'DISPATCH' && msg.evt === 'READY') { this.ready = true; this.flush(); }
    }
  }
  // activity = an object in Discord's format, or null to clear the status
  set(activity) { this.wanted = activity; this.flush(); }
  flush() {
    if (!this.ready || !this.socket) return;
    const key = JSON.stringify(this.wanted);
    if (key === this.sent) return;
    this.sent = key;
    this.socket.write(encode(OP.FRAME, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity: this.wanted || undefined }, nonce: `${Date.now()}-${Math.random().toString(36).slice(2)}` }));
  }
  destroy() { this.closed = true; clearTimeout(this.timer); try { this.set(null); } catch (e) {} if (this.socket) { const s = this.socket; setTimeout(() => s.destroy(), 150); } }
}

// The two buttons under the status (other people see them; Discord never shows you your own) — Wave sends its own list
// (Settings → Discord RPC can turn each one off); these are only used if it sends none at all.
const BUTTONS = [{ label: 'Discord', url: 'https://discord.gg/nFFr3zE9Dg' }, { label: 'Download', url: 'https://evillightskin.github.io/Wave/' }];
const PAUSED_ICON = 'https://evillightskin.github.io/Wave/discord-paused.png';   // the small "paused" circle
const okUrl = u => typeof u === 'string' && u.length <= 512 && /^https:\/\/[^\s]+$/.test(u);
function extras(a, info) {
  if (!a) return a;
  const want = info && Array.isArray(info.buttons) ? info.buttons : BUTTONS;
  const buttons = want.filter(b => b && okUrl(b.url) && String(b.label || '').trim()).slice(0, 2).map(b => ({ label: String(b.label).trim().slice(0, 32), url: b.url }));
  if (buttons.length) a.buttons = buttons;
  if (info && info.small && okUrl(info.small.image) && !a.assets.small_image) {
    a.assets.small_image = info.small.image;
    const t = String(info.small.text || '').trim(); if (t) a.assets.small_text = (t.length < 2 ? t + ' ' : t).slice(0, 128);
  }
  return a;
}
// What shows after "Listening to" in your status and the member list: the app's name (0), the state line — the artist (1) —
// or the details line — the song (2).
const LINE = { name: 0, artist: 1, song: 2 };

// Turns "what Wave is playing" into the status people see on your profile.
function activityFor(info, credit) { return extras(baseActivity(info, credit), info); }
function baseActivity(info, credit) {
  if (!info || info.off) return null;   // Settings → Discord RPC → off
  // Sitting in the app with nothing playing: say so instead of showing nothing.
  if (info.idle) {
    const base = { timestamps: { start: Math.round(info.since || Date.now()) }, assets: { large_image: 'wave', large_text: String(credit || 'Wave.mp4').slice(0, 128) }, instance: false };
    if (info.status === 'launcher') return { type: 0, details: 'In the launcher', state: 'Signing in', ...base };
    if (info.status === 'cinema') return { type: 3, details: 'Watching a movie', state: String(info.title || 'A video').padEnd(2, ' ').slice(0, 128), ...base };
    return { type: 2, details: 'Idle', state: 'Sitting idle in the app', ...base };
  }
  if (!info.title || !(info.playing || info.paused)) return null;
  const clip = (s, fallback) => { s = String(s || '').trim() || fallback; if (s.length < 2) s += ' '; return s.slice(0, 128); };
  const rate = info.rate > 0 ? info.rate : 1, now = Date.now();
  const by = info.artist && info.artist !== 'Unknown artist' ? info.artist : '';
  const a = {
    type: 2,   // "Listening to <the Discord application's name>" — name the application Wave.mp4 in the Discord Developer Portal
    details: clip(info.title, 'Unknown song'),
    state: clip(by ? (LINE[info.line] === 1 ? by : 'by ' + by) : (info.playlist ? 'from ' + info.playlist : 'Unknown artist'), 'Unknown artist'),
    assets: { large_image: okUrl(info.art) ? info.art : 'wave', large_text: clip(credit, 'Wave.mp4') },
    instance: false
  };
  if (LINE[info.line] !== undefined) a.status_display_type = LINE[info.line];
  if (info.paused) {   // paused: the status stays, "Song name – Paused", with a "Paused" circle and no moving time
    a.assets.small_image = PAUSED_ICON; a.assets.small_text = 'Paused'; a.details = clip(String(info.title || 'Unknown song').trim().slice(0, 116) + ' – Paused', 'Paused');
  } else if (info.timeline !== false) {   // the progress bar: the time gone and the time left
    const start = Math.round(now - (info.position || 0) * 1000 / rate);
    a.timestamps = { start };
    if (info.duration > 0) a.timestamps.end = Math.round(start + info.duration * 1000 / rate);
  }
  if (okUrl(info.art) && !info.paused) { a.assets.small_image = 'wave'; a.assets.small_text = clip(credit, 'Wave.mp4'); }   // (the song's cover is big: the Wave picture goes in the circle)
  return a;
}

module.exports = { DiscordPresence, activityFor, encode, OP, BUTTONS, LINE };
