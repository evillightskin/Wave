/* ----- Lyrics: read the words that come inside a song file (MP3, M4A, FLAC, OGG/Opus) or from timed LRC text ----- */
// Result: { lines: [{ t: seconds or null, text }], synced: true when every line has a time }  ·  null when there are none.
const Lyrics = (() => {
  const td = (bytes, enc) => { try { return new TextDecoder(enc).decode(bytes); } catch (e) { return ''; } };
  const clean = s => String(s || '').replace(/\r\n?/g, '\n').replace(/\u0000/g, '').trim();
  // "[01:23.45] words" (LRC). Lines with several times are repeated at each time. Tags like [ar:…] are skipped.
  function parseText(text){
    text = clean(text); if (!text) return null;
    const out = []; let timed = 0, plain = 0;
    for (const raw of text.split('\n')) {
      const line = raw.trim(); const times = []; let rest = line, m;
      while ((m = /^\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/.exec(rest))) { times.push(+m[1] * 60 + parseFloat(m[2].replace(':', '.'))); rest = rest.slice(m[0].length); }
      rest = rest.replace(/<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g, '').trim();   // (word-by-word times inside a line)
      if (times.length) { timed++; for (const t of times) out.push({ t, text: rest }); }
      else if (/^\[[a-z]+:.*\]$/i.test(line)) continue;
      else { plain++; out.push({ t: null, text: line }); }
    }
    if (!out.some(l => l.text)) return null;
    if (timed && timed >= plain) { const s = out.filter(l => l.t != null).sort((a, b) => a.t - b.t); return { lines: s, synced: true }; }
    return { lines: out.filter((l, i, a) => l.text || (i > 0 && a[i - 1].text)).map(l => ({ t: null, text: l.text })), synced: false };
  }
  // ---- MP3: ID3v2 (USLT = words, SYLT = words with times, TXXX "LYRICS") ----
  const syncsafe = (b, o) => (b[o] << 21) | (b[o + 1] << 14) | (b[o + 2] << 7) | b[o + 3];
  const be32 = (b, o) => ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
  function unsync(b){ const o = []; for (let i = 0; i < b.length; i++) { o.push(b[i]); if (b[i] === 0xff && b[i + 1] === 0) i++; } return Uint8Array.from(o); }
  const ENC = ['latin1', 'utf-16', 'utf-16be', 'utf-8'];
  function strEnd(b, o, enc){   // where a zero-ended string starts after it
    if (enc === 1 || enc === 2) { for (let i = o; i + 1 < b.length; i += 2) if (b[i] === 0 && b[i + 1] === 0) return [i, i + 2]; return [b.length, b.length]; }
    for (let i = o; i < b.length; i++) if (b[i] === 0) return [i, i + 1]; return [b.length, b.length];
  }
  function id3(b){
    if (b.length < 10 || b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return null;
    const ver = b[3], flags = b[5], size = syncsafe(b, 6); let body = b.subarray(10, 10 + size);
    if (flags & 0x80 && ver < 4) body = unsync(body);
    let o = 0; if (flags & 0x40) o += ver === 4 ? syncsafe(body, 0) : be32(body, 0) + 4;
    let uslt = null, sylt = null, txxx = null;
    while (o + 10 <= body.length) {
      const id = String.fromCharCode(body[o], body[o + 1], body[o + 2], body[o + 3]); if (!/^[A-Z0-9]{4}$/.test(id)) break;
      const fs = ver === 4 ? syncsafe(body, o + 4) : be32(body, o + 4), ff = body[o + 9]; let fb = body.subarray(o + 10, o + 10 + fs);
      if (ver === 4 && ff & 0x02) fb = unsync(fb);
      if (id === 'USLT' && fb.length > 4 && !uslt) { const enc = fb[0], [, s] = strEnd(fb, 4, enc); uslt = td(fb.subarray(s), ENC[enc] || 'latin1'); }
      if (id === 'SYLT' && fb.length > 6 && !sylt) {
        const enc = fb[0], fmt = fb[4]; let [, p] = strEnd(fb, 6, enc); const lines = [];
        while (p < fb.length) { const [e, n] = strEnd(fb, p, enc); if (n + 4 > fb.length) break; const t = be32(fb, n); lines.push({ t: t / 1000, text: td(fb.subarray(p, e), ENC[enc] || 'latin1').replace(/\r\n?/g, '\n').replace(/\u0000/g, '') }); p = n + 4; }   // (times in ms; a few taggers use frames, treated the same)
        if (lines.length) sylt = lines;
      }
      if (id === 'TXXX' && fb.length > 2 && !txxx) { const enc = fb[0], [e, n] = strEnd(fb, 1, enc), d = td(fb.subarray(1, e), ENC[enc] || 'latin1'); if (/lyric|^uslt$/i.test(d.trim())) txxx = td(fb.subarray(n), ENC[enc] || 'latin1'); }
      o += 10 + fs;
    }
    if (sylt) {   // words or syllables come one by one: a new line starts at a line break
      const lines = [];
      for (const s of sylt) {
        const prev = lines[lines.length - 1];
        if (!prev || /^\n/.test(s.text) || /\n$/.test(prev.raw)) lines.push({ t: s.t, text: s.text, raw: s.text });
        else { prev.text += s.text; prev.raw = s.text; }
      }
      const out = lines.map(l => ({ t: l.t, text: l.text.replace(/\s+/g, ' ').trim() })).filter(l => l.text);
      if (out.length) return { lines: out, synced: true };
    }
    return parseText(uslt || txxx);
  }
  // ---- M4A / MP4: the ©lyr atom (moov › udta › meta › ilst › ©lyr › data) ----
  function mp4(b){
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const walk = (s, e, path) => {
      for (let o = s; o + 8 <= e;) {
        let sz = dv.getUint32(o); const type = String.fromCharCode(b[o + 4], b[o + 5], b[o + 6], b[o + 7]); let h = 8;
        if (sz === 1 && o + 16 <= e) { sz = dv.getUint32(o + 8) * 4294967296 + dv.getUint32(o + 12); h = 16; } else if (sz === 0) sz = e - o;
        if (sz < h || o + sz > e) break;
        if (type === path[0]) {
          if (path.length === 1) return [o + h, o + sz];
          const inner = type === 'meta' ? 4 : 0; const r = walk(o + h + inner, o + sz, path.slice(1)); if (r) return r;
        }
        o += sz;
      }
      return null;
    };
    const r = walk(0, b.length, ['moov', 'udta', 'meta', 'ilst', '©lyr', 'data']);
    return r ? parseText(td(b.subarray(r[0] + 8, r[1]), 'utf-8')) : null;
  }
  // ---- FLAC and OGG (Vorbis / Opus): the "LYRICS" or "UNSYNCEDLYRICS" comment ----
  function comments(b, o){
    const le = i => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | ((b[i + 3] << 24) >>> 0);
    const vl = le(o); o += 4 + vl; const n = le(o); o += 4; let words = null;
    for (let i = 0; i < n && o + 4 <= b.length; i++) { const l = le(o); o += 4; const c = td(b.subarray(o, o + l), 'utf-8'); o += l; const m = /^(UNSYNCED)?LYRICS=/i.exec(c); if (m && (!words || !m[1])) words = c.slice(m[0].length); }
    return words ? parseText(words) : null;
  }
  function flac(b){
    if (!(b[0] === 0x66 && b[1] === 0x4c && b[2] === 0x61 && b[3] === 0x43)) return null;
    for (let o = 4; o + 4 <= b.length;) { const last = b[o] & 0x80, type = b[o] & 0x7f, len = (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]; if (type === 4) return comments(b, o + 4); if (last) break; o += 4 + len; }
    return null;
  }
  function ogg(b){
    if (!(b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53)) return null;
    const data = []; let o = 0, packets = 0;   // put the first pages' packets back together
    while (o + 27 <= b.length && packets < 3) {
      const segs = b[o + 26], lace = b.subarray(o + 27, o + 27 + segs); let p = o + 27 + segs;
      for (const l of lace) { data.push(b.subarray(p, p + l)); p += l; if (l < 255) packets++; }
      o = p;
    }
    const all = new Uint8Array(data.reduce((s, x) => s + x.length, 0)); let q = 0; for (const x of data) { all.set(x, q); q += x.length; }
    const find = (sig) => { outer: for (let i = 0; i + sig.length <= all.length; i++) { for (let j = 0; j < sig.length; j++) if (all[i + j] !== sig[j]) continue outer; return i + sig.length; } return -1; };
    let at = find([3, 0x76, 0x6f, 0x72, 0x62, 0x69, 0x73]); if (at < 0) at = find([0x4f, 0x70, 0x75, 0x73, 0x54, 0x61, 0x67, 0x73]);   // "\x03vorbis" · "OpusTags"
    return at < 0 ? null : comments(all, at);
  }
  async function fromBlob(blob){
    if (!blob) return null;
    try {
      const head = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
      const isMp4 = head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70;   // "ftyp"
      const part = async (a, z) => new Uint8Array(await blob.slice(a, z).arrayBuffer());
      if (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) { const h = await part(0, 10); return id3(await part(0, 10 + syncsafe(h, 6))); }
      if (head[0] === 0x66 && head[1] === 0x4c) return flac(await part(0, Math.min(blob.size, 4 << 20)));
      if (head[0] === 0x4f && head[1] === 0x67) return ogg(await part(0, Math.min(blob.size, 1 << 20)));
      if (isMp4) return mp4(await part(0, Math.min(blob.size, 64 << 20)));
    } catch (e) {}
    return null;
  }
  return { fromBlob, parseText, _: { id3, mp4, flac, ogg } };
})();

