/* Wave.mp4 — the website (what people see in a browser).
   It only loads when Wave is opened in a browser, never inside the app. Made by lightskinsuicide. */
(() => {
'use strict';
const A = window.WaveSite;   // handed over by index.html: ic, esc, RELEASE, REPO, phone(), desktop(), findDesktop()
if (!A || window.WaveSiteRender) return;
const ic = A.ic, esc = A.esc;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmt = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const DISCORD = 'https://discord.gg/nFFr3zE9Dg';
const root = document.getElementById('install');

/* songs for the previews (just names — nothing plays and nothing is uploaded) */
const SONGS = [
  { t: 'Last Resort', a: 'Papa Roach', d: 200, c: ['#ff5f6d', '#ffc371'] },
  { t: 'Blinding Lights', a: 'The Weeknd', d: 200, c: ['#ff416c', '#ff4b2b'] },
  { t: 'Mr. Brightside', a: 'The Killers', d: 222, c: ['#4776e6', '#8e54e9'] },
  { t: 'Numb', a: 'Linkin Park', d: 187, c: ['#3a7bd5', '#00d2ff'] },
  { t: 'HUMBLE.', a: 'Kendrick Lamar', d: 177, c: ['#f7971e', '#ffd200'] },
  { t: 'Lose Yourself', a: 'Eminem', d: 326, c: ['#636fa4', '#e8cbc0'] },
  { t: 'SICKO MODE', a: 'Travis Scott', d: 312, c: ['#8e2de2', '#4a00e0'] },
  { t: 'Smells Like Teen Spirit', a: 'Nirvana', d: 301, c: ['#11998e', '#38ef7d'] },
  { t: 'Bohemian Rhapsody', a: 'Queen', d: 355, c: ['#c94b4b', '#4b134f'] },
  { t: 'In the End', a: 'Linkin Park', d: 216, c: ['#00b4db', '#0083b0'] }
];
const PLS = [
  { n: 'Late Night Drive', s: [1, 2, 6, 3, 9], c: ['#5ee7ff', '#3a56ff'] },
  { n: 'Gym', s: [5, 0, 4, 9, 6], c: ['#ff5f6d', '#ff9a44'] },
  { n: 'Classics', s: [8, 7, 2, 3], c: ['#a18cd1', '#5b3cc4'] }
];
const FILES = ['Last Resort.mp3', 'Blinding Lights.m4a', 'Mr. Brightside.flac', 'Numb.wav', 'HUMBLE..mp3', 'Lose Yourself.wma'];
const art = (s, sz = 34) => `<span class="wm-art" data-si="${SONGS.indexOf(s)}" style="width:${sz}px;height:${sz}px;background:linear-gradient(135deg,${s.c[0]},${s.c[1]})">${esc(s.t[0])}</span>`;
/* the real cover art, looked up from Apple once the page is open (if it can't be reached, the coloured squares stay) */
function covers(){
  if (!A.lookup) return;
  Promise.all(SONGS.map(s => A.lookup(s.t, s.a).catch(() => null))).then(found => {
    const css = found.map((f, i) => f && f.art ? `.wm-art[data-si="${i}"]{background:#111 url("${f.art}") center/cover no-repeat!important;color:transparent!important;text-shadow:none!important}` : '').join('');
    if (!css) return; const st = document.createElement('style'); st.id = 'siteCovers'; st.textContent = css; document.head.appendChild(st);
  });
}
const eq = '<span class="wm-eq"><i></i><i></i><i></i></span>';

/* =========================== look =========================== */
const CSS = `
#install.site.on{display:block}
#install.site{overflow-y:auto;overflow-x:hidden;--sa:var(--accent);--sa2:var(--accent2)}
#install.site *{-webkit-user-select:none;user-select:none}
#siteHome{overflow-x:clip}
html.siteon,html.siteon body{height:100%;overflow:hidden;overscroll-behavior:none}
html.siteon #big{display:none}
#install.site{overscroll-behavior:none;-webkit-overflow-scrolling:touch}
.s-nav{position:sticky;top:0;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px clamp(16px,4vw,48px);transition:background .35s,box-shadow .35s}
.s-nav.solid{background:rgba(3,6,18,.75);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:0 10px 30px -20px #000}
.s-logo{display:flex;align-items:center;gap:10px;background:none;border:0;color:var(--text);cursor:pointer;padding:0}
.s-logo img{width:36px;height:36px;border-radius:10px;display:block}
.s-logo .brand{font-size:21px}
.s-links{display:flex;align-items:center;gap:6px}
.s-links>button:not(.btn){background:none;border:0;color:var(--muted);font:inherit;font-size:14.5px;font-weight:600;padding:8px 12px;border-radius:10px;cursor:pointer;transition:color .2s}
.s-links>button:not(.btn):hover{color:var(--text)}
.s-links .btn{height:40px}
.s-dc{background:#5865f2!important;color:#fff!important}
.s-dc svg{width:18px;height:18px}
@media (max-width:700px){.s-links>button:not(.btn){display:none}.s-links .s-dc span.t{display:none}.s-links .s-dc{padding:0 12px}}
.s-hero{position:relative;min-height:calc(100vh - 64px);min-height:calc(100dvh - 64px);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:10px 20px 60px}
.s-hole{position:relative;flex:none;width:clamp(280px,44vw,600px);aspect-ratio:2/1;pointer-events:none;margin-bottom:clamp(4px,1.5vh,16px)}
.s-hero-in{position:relative;max-width:800px;will-change:transform,opacity}
.s-hero h1{font-size:clamp(52px,9.5vw,116px);animation:sUp 1s cubic-bezier(.2,.8,.2,1) .1s both}
.s-tag{font-size:clamp(18px,2.5vw,27px);font-weight:700;margin-top:14px;animation:sUp 1s cubic-bezier(.2,.8,.2,1) .25s both}
.s-lead{color:var(--muted);font-size:clamp(15px,1.6vw,18px);line-height:1.6;max-width:640px;margin:12px auto 0}
.s-hero .s-lead{animation:sUp 1s cubic-bezier(.2,.8,.2,1) .4s both}
.s-cta{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:28px;animation:sUp 1s cubic-bezier(.2,.8,.2,1) .55s both}
.s-cta .btn{min-width:180px}
.s-pill{display:inline-block;margin-bottom:18px;padding:7px 14px;border-radius:999px;background:color-mix(in srgb,var(--sa) 16%,transparent);color:var(--sa);font-size:13.5px;font-weight:700}
@keyframes sUp{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
.s-sec{scroll-margin-top:70px;max-width:1160px;margin:0 auto;padding:clamp(60px,10vh,120px) clamp(18px,4vw,40px)}
.s-kicker{color:var(--sa);font-weight:800;font-size:12.5px;letter-spacing:.14em;text-transform:uppercase;margin-bottom:10px}
.s-sec h2,.st-cap h2{font-size:clamp(30px,4.2vw,50px);font-weight:800;letter-spacing:-.02em;line-height:1.06;margin-bottom:14px}
.s-sec p,.st-cap p{color:var(--muted);font-size:16px;line-height:1.65}
.s-center{text-align:center;max-width:720px;margin:0 auto 40px}
/* every block fades in each time it scrolls into view (up or down) */
.rv{opacity:0;transform:translateY(40px) scale(.985);transition:opacity .8s ease,transform .9s cubic-bezier(.2,.8,.2,1);transition-delay:var(--d,0s)}
.rv.in{opacity:1;transform:none}
.rv.fl{transform:translateX(-50px)}.rv.fr{transform:translateX(50px)}.rv.fl.in,.rv.fr.in{transform:none}
@media (prefers-reduced-motion:reduce){.rv,.rv.fl,.rv.fr{transform:none!important;transition:opacity .4s}.s-hero h1,.s-tag,.s-hero .s-lead,.s-cta{animation:none}}

/* ---------- the Wave look-alike used by the story and the demo ---------- */
.wm{--a:var(--sa);--a2:var(--sa2);position:relative;border-radius:18px;background:linear-gradient(160deg,#0a0e1c,#04060d);border:1px solid rgba(255,255,255,.1);box-shadow:0 50px 100px -40px #000,0 0 0 1px rgba(0,0,0,.4);overflow:hidden;display:grid;grid-template-columns:168px minmax(0,1fr);color:#eef2ff;font-size:13px;transition:font-family 0s}
.wm-side{padding:16px 10px;border-right:1px solid rgba(255,255,255,.06);background:rgba(255,255,255,.02);display:flex;flex-direction:column;gap:2px}
.wm-brand{font-weight:800;font-size:17px;padding:2px 10px 14px;letter-spacing:-.02em}.wm-brand i{font-style:normal;color:var(--a)}
.wm-tab{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:10px;color:rgba(238,242,255,.62);font-weight:600;border:0;background:none;font:inherit;font-weight:600;text-align:left;cursor:default;transition:background .25s,color .25s}
.wm-tab svg{width:17px;height:17px;flex:none}
.wm-tab.on{background:rgba(255,255,255,.07);color:var(--a)}
.wm-main{position:relative;padding:18px 20px;min-width:0;min-height:0}
.wm-art{border-radius:8px;display:grid;place-items:center;font-weight:800;color:#fff;flex:none;font-size:14px;text-shadow:0 1px 4px rgba(0,0,0,.25)}
.wm-row{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:10px;transition:background .25s,opacity .5s,transform .5s}
.wm-row .m{min-width:0;flex:1}.wm-row b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wm-row small{display:block;color:rgba(238,242,255,.55);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wm-row .tm{color:rgba(238,242,255,.5);font-size:12px;font-variant-numeric:tabular-nums}
.wm-row.cur b{color:var(--a)}
.wm-eq{display:none;gap:2px;align-items:flex-end;height:14px;margin-right:2px}.wm-eq i{width:3px;background:var(--a);border-radius:2px;animation:wmEq .9s ease-in-out infinite alternate}.wm-eq i:nth-child(2){animation-delay:-.3s}.wm-eq i:nth-child(3){animation-delay:-.6s}
.wm-row.cur.playing .wm-eq{display:flex}
@keyframes wmEq{from{height:3px}to{height:14px}}
.wm-btn{border:0;background:rgba(255,255,255,.07);color:#eef2ff;border-radius:999px;height:32px;padding:0 14px;font:inherit;font-weight:700;font-size:12.5px;display:inline-flex;align-items:center;gap:6px;cursor:pointer;transition:background .2s,transform .15s}
.wm-btn:hover{background:rgba(255,255,255,.12)}.wm-btn:active{transform:scale(.96)}
.wm-btn.pri{background:var(--a);color:#061018}
.wm-btn svg{width:15px;height:15px}
.wm-ib{width:34px;height:34px;border-radius:50%;border:0;background:none;color:#eef2ff;display:grid;place-items:center;cursor:pointer;opacity:.85;transition:background .2s,opacity .2s,color .2s}
.wm-ib:hover{opacity:1;background:rgba(255,255,255,.08)}.wm-ib svg{width:18px;height:18px}.wm-ib.on{color:var(--a);opacity:1}
.wm-ib.big{width:42px;height:42px;background:#fff;color:#05070f;opacity:1}.wm-ib.big:hover{background:#fff;transform:scale(1.05)}
.wm-sl{position:relative;height:18px;flex:1;cursor:pointer;touch-action:none}
.wm-sl::before{content:"";position:absolute;left:0;right:0;top:7px;height:4px;border-radius:3px;background:rgba(255,255,255,.16)}
.wm-sl .f{position:absolute;left:0;top:7px;height:4px;border-radius:3px;background:var(--a,var(--sa));width:0}
.wm-sl .k{position:absolute;top:3px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.5);transition:transform .12s}
.wm-sl:hover .k{transform:scale(1.25)}
.wm-np{display:flex;flex-direction:column;gap:8px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.07)}
.wm-np .top{display:flex;align-items:center;gap:10px}.wm-np .top .m{min-width:0;flex:1}.wm-np b{display:block}.wm-np small{color:rgba(238,242,255,.55)}
.wm-np .now{font-size:10px;font-weight:800;letter-spacing:.12em;color:var(--a,var(--sa))}
.wm-np .tl{display:flex;align-items:center;gap:10px;font-size:11px;color:rgba(238,242,255,.55);font-variant-numeric:tabular-nums}
.wm-np .ctl{display:flex;align-items:center;gap:4px}
/* the widget */
.wg{--a:var(--sa);--a2:var(--sa2);width:360px;max-width:100%;border-radius:18px;background:rgba(1,2,10,.94);border:1px solid rgba(255,255,255,.1);padding:12px;color:#eef2ff;box-shadow:0 30px 60px -20px #000;position:relative}
.wg .top{display:flex;gap:12px}.wg .m{min-width:0;flex:1}.wg b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:48px}.wg small{display:block;font-size:12.5px;color:rgba(238,242,255,.65);margin-top:1px}
.wg .ctl{display:flex;align-items:center;gap:2px;margin-top:4px}.wg .ctl .wm-ib{width:30px;height:30px}.wg .ctl .wm-ib svg{width:16px;height:16px}
.wg .ctl .wm-ib.big{width:34px;height:34px;background:var(--a);color:#061018}
.wg .vol{display:flex;align-items:center;gap:4px;flex:1;margin-left:6px}
.wg .seek{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:11px;color:rgba(238,242,255,.6);font-variant-numeric:tabular-nums}
.wg .corner{position:absolute;top:8px;right:8px;display:flex;gap:2px}.wg .corner .wm-ib{width:26px;height:26px}.wg .corner svg{width:15px;height:15px}

/* ---------- the story: scroll down and Wave does it in front of you ---------- */
.st{position:relative;height:560vh}
.st-pin{position:sticky;top:64px;overflow-x:clip;overflow-y:visible;height:calc(100vh - 64px);height:calc(100dvh - 64px);display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.3fr);gap:clamp(20px,4vw,60px);align-items:center;max-width:1200px;margin:0 auto;padding:0 clamp(18px,4vw,40px)}
.st-caps{position:relative;height:300px}
.st-cap{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;opacity:0;transform:translateY(30px);transition:opacity .6s ease,transform .7s cubic-bezier(.2,.8,.2,1);pointer-events:none}
.st-cap.on{opacity:1;transform:none}
.st-cap.gone{transform:translateY(-30px)}
.st-dots{display:flex;gap:8px;margin-top:26px}
.st-dots i{width:26px;height:4px;border-radius:2px;background:rgba(255,255,255,.15);overflow:hidden;position:relative}
.st-dots i b{position:absolute;inset:0;background:var(--sa);transform-origin:left;transform:scaleX(var(--f,0))}
.st-stage{position:relative;height:min(470px,62vh);perspective:1400px}
.st-stage .wm{position:absolute;inset:0;transition:transform 1s cubic-bezier(.2,.8,.2,1),opacity .8s,filter .8s}
.st-stage .wm-main{display:flex;flex-direction:column;gap:10px;overflow:hidden}
.st-head{display:flex;gap:14px;align-items:center;max-height:0;opacity:0;transition:max-height .7s ease,opacity .6s ease,margin .7s}
.st-head .cov{width:72px;height:72px;border-radius:14px;background:linear-gradient(135deg,var(--a),#3a56ff);display:grid;place-items:center;color:#fff;flex:none}
.st-head small{font-size:10px;font-weight:800;letter-spacing:.14em;color:rgba(238,242,255,.55)}.st-head h4{font-size:24px;letter-spacing:-.02em}.st-head p{font-size:12px;color:rgba(238,242,255,.55)}
.st-q{font-weight:800;font-size:15px;display:flex;justify-content:space-between;align-items:center}
.st-rows .wm-row{opacity:0;transform:translateX(30px)}
.st-rows .wm-row.in{opacity:1;transform:none}
.st-np{position:absolute;left:16px;right:16px;bottom:14px;background:#111729;box-shadow:0 -14px 30px -6px #05070d,0 34px 0 14px #04060d;transform:translateY(30px);opacity:0;transition:transform .7s cubic-bezier(.2,.8,.2,1),opacity .6s}
.st-files{position:absolute;inset:0;pointer-events:none}
.st-file{position:absolute;right:-10px;padding:8px 12px;border-radius:10px;background:#141a2e;border:1px solid rgba(255,255,255,.12);font-size:12.5px;font-weight:600;display:flex;gap:8px;align-items:center;box-shadow:0 10px 30px -10px #000;opacity:0;white-space:nowrap}
.st-file svg{width:15px;height:15px;color:var(--sa)}
.st-desk{position:absolute;inset:-6%;border-radius:24px;background:radial-gradient(120% 90% at 70% 0%,#2e5bd8,#0d1a4a 55%,#050816);opacity:0;transition:opacity .9s ease}
.st-stage .wg{position:absolute;left:50%;top:50%;transform:translate(-50%,-30%) scale(.7);opacity:0;transition:transform 1s cubic-bezier(.2,.8,.2,1),opacity .8s}
.st-cursor{position:absolute;left:0;top:0;width:22px;height:22px;opacity:0;transition:opacity .5s;pointer-events:none;z-index:3}
.st-cursor svg{width:22px;height:22px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))}
.st-spark{position:absolute;inset:0;pointer-events:none;z-index:2}
.st[data-s="1"] .st-head,.st[data-s="2"] .st-head{max-height:90px;opacity:1}
.st[data-s="2"] .st-np{transform:none;opacity:1}
.st[data-s="3"] .st-desk,.st[data-s="4"] .st-desk{opacity:1}
.st[data-s="3"] .wm,.st[data-s="4"] .wm{transform:translateY(-6%) scale(.62) rotateX(8deg);opacity:.0;filter:blur(4px)}
.st[data-s="3"] .wg,.st[data-s="4"] .wg{transform:translate(-50%,-50%) scale(1.05);opacity:1}
.st[data-s="4"] .st-cursor{opacity:1}
@media (max-width:900px){.st{height:520vh}.st-pin{grid-template-columns:1fr;grid-template-rows:auto 1fr;align-content:center;gap:14px}.st-caps{height:170px}.st-cap h2{font-size:28px}.st-stage{height:min(380px,48vh)}.st-stage .wm{grid-template-columns:minmax(0,1fr)}.st-stage .wm-side{display:none}}

/* ---------- the live preview: the real Wave in a frame ---------- */
.dm-wrap{position:relative;max-width:1180px;margin:0 auto;border-radius:20px;overflow:hidden;background:#01020a;border:1px solid rgba(255,255,255,.12);box-shadow:0 50px 100px -40px #000}
.dm-wrap iframe{position:absolute;left:0;top:0;border:0;display:block;transform-origin:0 0;background:#01020a;opacity:0;transition:opacity .6s ease}
.dm-wrap iframe.ready{opacity:1}
.dm-load{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:12px;color:var(--muted);font-weight:700;transition:opacity .4s}
.dm-load.gone{opacity:0;pointer-events:none}
.dm-spin{width:22px;height:22px;border-radius:50%;border:3px solid rgba(255,255,255,.15);border-top-color:var(--sa);animation:dmSpin .9s linear infinite}
@keyframes dmSpin{to{transform:rotate(360deg)}}
/* ---------- the best features ---------- */
.ft{display:grid;grid-template-columns:1fr 1.05fr;gap:clamp(26px,5vw,70px);align-items:center;margin-bottom:clamp(70px,12vh,130px)}
.ft.flip>.ft-vis{order:-1}
@media (max-width:860px){.ft{grid-template-columns:1fr}.ft.flip>.ft-vis{order:0}}
.ft-vis{position:relative;min-height:300px;border-radius:24px;background:radial-gradient(120% 100% at 30% 0%,rgba(58,86,255,.18),rgba(255,255,255,.02));border:1px solid var(--line);display:grid;place-items:center;overflow:hidden;padding:28px}
.ft ul{list-style:none;margin-top:16px;display:grid;gap:10px}.ft li{display:flex;gap:10px;font-size:15px;line-height:1.45}.ft li svg{color:var(--sa);flex:none;width:20px;height:20px}
.ft-files{display:grid;gap:10px;width:min(340px,100%)}
.ft-file{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);font-weight:600;font-size:14px}
.ft-file .x{margin-left:auto;font-size:12px;font-weight:800;padding:3px 8px;border-radius:6px;background:rgba(255,255,255,.08);color:var(--muted);transition:background .4s,color .4s}
.ft-file.ok .x{background:color-mix(in srgb,var(--sa) 22%,transparent);color:var(--sa)}
.ft-sw{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:16px}
.ft-sw button{width:38px;height:38px;border-radius:50%;border:2px solid transparent;cursor:pointer;transition:transform .2s}.ft-sw button:hover{transform:scale(1.12)}.ft-sw button.on{border-color:#fff}
.ft-fonts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px}.ft-fonts button{border:1px solid var(--line);background:var(--hover);color:var(--text);border-radius:999px;padding:8px 14px;font-size:14px;cursor:pointer}.ft-fonts button.on{border-color:var(--sa);color:var(--sa)}
.ft-own{text-align:center}.ft-own h3{font-size:28px;letter-spacing:-.02em}.ft-own p{font-size:13.5px}
.ft-spark{position:absolute;inset:0;pointer-events:none}
.ft-keys{display:flex;gap:10px;align-items:center;justify-content:center;pointer-events:none}
.ft-keys kbd{min-width:62px;height:58px;padding:0 14px;border-radius:12px;background:linear-gradient(#1b2238,#10152a);border:1px solid rgba(255,255,255,.14);border-bottom-width:4px;display:grid;place-items:center;font:700 16px/1 var(--font,system-ui);color:var(--text);cursor:default;transition:transform .1s,border-bottom-width .1s}
.ft-keys kbd:active,.ft-keys kbd.down{transform:translateY(3px);border-bottom-width:1px}
.ft-keys b{color:var(--muted)}
.ft-screen{--a:var(--sa);width:min(330px,100%);height:150px;margin-top:22px;border-radius:14px;border:1px solid var(--line);position:relative;overflow:hidden;background:#05070f;transition:background .3s;pointer-events:none}
.ft-screen .wm-np{position:absolute;inset:12px;transition:opacity .25s,transform .3s}
.ft-screen.hidden{background:#fff}.ft-screen.hidden .wm-np{opacity:0;transform:scale(.95)}
.ft-screen .msg{position:absolute;inset:0;display:grid;place-items:center;color:#334;font-weight:700;font-size:13px;opacity:0;transition:opacity .3s}.ft-screen.hidden .msg{opacity:1}
/* Cinema: a movie that really plays */
.ft-vis.cv{padding:12px;min-height:0}
.cine{position:relative;width:100%;max-width:560px;aspect-ratio:16/9;border-radius:14px;overflow:hidden;background:#000;color:#fff;user-select:none;box-shadow:0 30px 60px -25px #000;pointer-events:none}
.cine:fullscreen{max-width:none;border-radius:0}
.cine-scene{position:absolute;inset:0}
.cine-scene svg{width:100%;height:100%;display:block}
.cine .cine-scene *{animation-play-state:paused}
.cine.run:not(.paused) .cine-scene *{animation-play-state:running}
.cs-sun{animation:csSun 40s ease-in-out infinite alternate}@keyframes csSun{to{transform:translateY(16px)}}
.cs-waves{animation:csWave 16s linear infinite}@keyframes csWave{to{transform:translateX(-320px)}}
.cs-waves.b{animation-duration:24s;opacity:.6}
.cs-glint rect{transform-box:fill-box;transform-origin:center;animation:csGlint 2.4s ease-in-out infinite alternate}
.cs-glint rect:nth-child(2n){animation-delay:-1.1s}.cs-glint rect:nth-child(3n){animation-delay:-.6s}
@keyframes csGlint{from{opacity:.25;transform:scaleX(.6)}to{opacity:.95;transform:scaleX(1.1)}}
.cs-clouds{animation:csCloud 70s linear infinite alternate}@keyframes csCloud{to{transform:translateX(-90px)}}
.cs-birds{animation:csBirds 26s linear infinite}@keyframes csBirds{from{transform:translate(-120px,0)}to{transform:translate(760px,-30px)}}
.cs-birds path{transform-box:fill-box;transform-origin:center;animation:csFlap .5s ease-in-out infinite alternate}@keyframes csFlap{to{transform:scaleY(.4)}}
.cs-stars circle{animation:csTw 3s ease-in-out infinite alternate}.cs-stars circle:nth-child(2n){animation-delay:-1.4s}@keyframes csTw{to{opacity:.2}}
.cs-boat{animation:csBoat 50s ease-in-out infinite alternate}@keyframes csBoat{to{transform:translateX(60px)}}
.cs-palm{transform-box:fill-box;transform-origin:50% 100%;animation:csPalm 5s ease-in-out infinite alternate}@keyframes csPalm{to{transform:rotate(-2.5deg)}}
.cine-top{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;justify-content:space-between;padding:10px 12px 24px;background:linear-gradient(rgba(0,0,0,.55),transparent);font-size:13px;font-weight:700;pointer-events:none}
.cine-top span{display:flex;align-items:center;gap:6px}.cine-top em{font-style:normal;font-size:10.5px;letter-spacing:.14em;opacity:.75}
.cine-ui{position:absolute;left:0;right:0;bottom:0;padding:26px 12px 10px;background:linear-gradient(transparent,rgba(0,0,0,.7));display:grid;gap:6px}
.cine-tl{display:flex;align-items:center;gap:10px;font-size:11.5px;font-variant-numeric:tabular-nums}
.cine-tl .wm-sl::before{background:rgba(255,255,255,.28)}.cine .wm-sl .f{background:#fff}
.cine-row{display:flex;align-items:center;gap:4px}
.cine-row button{border:0;background:none;color:#fff;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;cursor:pointer;font:inherit;font-size:11.5px;font-weight:800;transition:background .2s}
.cine-row button:hover{background:rgba(255,255,255,.14)}
.cine-row .main{width:40px;height:40px;background:#fff;color:#05070f}.cine-row .main:hover{background:#fff}
.cine-vol{display:flex;align-items:center;gap:6px;margin-left:6px;flex:1;max-width:170px}
.cine-vol .wm-sl{flex:1}
.cine-vol b{min-width:44px;font-size:11.5px;text-align:right}.cine-vol b.boost{color:var(--sa)}
.cine-pill{margin-left:auto;display:flex;gap:4px}
.cine-pill button{width:auto;height:30px;padding:0 10px;border-radius:999px;border:1px solid rgba(255,255,255,.25);display:flex;gap:5px;font-size:11.5px}
.cine-pill button.ico{width:30px;padding:0;justify-content:center}
.cine-pill button{white-space:nowrap;align-items:center}
.cine-pill button.on{background:var(--sa);color:#061018;border-color:transparent}
.cine-flash{position:absolute;left:50%;top:45%;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;background:rgba(0,0,0,.45);display:grid;place-items:center;opacity:0;pointer-events:none}
.cine-flash.go{animation:cFlash .7s ease-out}
@keyframes cFlash{0%{opacity:1;transform:scale(.8)}100%{opacity:0;transform:scale(1.3)}}
@media (max-width:520px){.cine-pill button span{display:none}.cine-pill button{padding:0 8px}.cine-vol{max-width:110px}.cine-row [data-c=rew],.cine-row [data-c=fwd]{display:none}}
.s-extra{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}
.s-chips{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:-18px 0 26px}
.s-chips button{border:1px solid var(--line);background:var(--hover);color:var(--text);font:inherit;font-weight:700;font-size:14px;padding:9px 16px;border-radius:999px;cursor:pointer;transition:background .25s,color .25s,border-color .25s}
.s-chips button.on{background:var(--sa);color:#061018;border-color:transparent}
.s-card.pop{animation:sPop .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:var(--d,0s)}
@keyframes sPop{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}
.s-card .tag{display:inline-block;margin-top:10px;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.s-card{padding:22px;border-radius:calc(18px*var(--rk));transition:transform .3s,border-color .3s}.s-card:hover{transform:translateY(-4px);border-color:color-mix(in srgb,var(--sa) 40%,var(--line))}
.s-card .ci{width:46px;height:46px;border-radius:13px;display:grid;place-items:center;background:color-mix(in srgb,var(--sa) 14%,transparent);color:var(--sa);margin-bottom:14px}
.s-card h3{font-size:17px;margin-bottom:6px}.s-card p{font-size:14.5px;line-height:1.55}
.s-final{text-align:center}.s-final .s-cta{animation:none}
.s-foot{padding:30px 20px 50px;text-align:center;display:grid;gap:8px;justify-items:center}
@media (max-width:700px){.s-final{padding-bottom:26px}.s-foot{padding:18px 20px calc(22px + env(safe-area-inset-bottom,0px))}}
.s-foot-brand{display:flex;align-items:center;gap:10px}.s-foot-brand img{width:30px;height:30px;border-radius:8px}.s-foot-brand .brand{font-size:19px}
.s-foot p{color:var(--muted);font-size:13.5px}.s-foot a{color:var(--sa);font-weight:700}
/* download page */
.s-dl{position:relative;max-width:1000px;margin:0 auto;padding:34px clamp(18px,4vw,40px) 90px;animation:sUp .7s cubic-bezier(.2,.8,.2,1) both}
.s-dlhole{position:absolute;right:clamp(0px,4vw,40px);top:30px;width:clamp(150px,24vw,260px);aspect-ratio:2/1;pointer-events:none}
.s-back{display:inline-flex;align-items:center;gap:6px;background:none;border:0;color:var(--muted);font:inherit;font-weight:700;font-size:14.5px;cursor:pointer;padding:6px 0;margin-bottom:18px}
.s-back:hover{color:var(--text)}.s-back svg{width:18px;height:18px}
.s-dl h1{font-size:clamp(38px,6vw,62px);font-weight:800;letter-spacing:-.02em}
.s-dl .s-lead{margin:10px 0 0}
.s-plats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:30px}
.s-plat{padding:22px;border-radius:calc(18px*var(--rk));display:flex;flex-direction:column;gap:6px;min-height:220px;opacity:0;animation:sUp .7s cubic-bezier(.2,.8,.2,1) both;animation-delay:var(--d,0s)}
.s-plat .pi{width:48px;height:48px;border-radius:14px;display:grid;place-items:center;background:var(--hover);color:var(--text);margin-bottom:8px}
.s-plat.main{grid-column:1/-1;min-height:0;padding:26px}.s-plat.main .pi{background:color-mix(in srgb,var(--sa) 16%,transparent);color:var(--sa)}
.s-plat h3{font-size:19px}.s-plat.main h3{font-size:22px}
.s-plat small{color:var(--muted);font-size:13px;line-height:1.5}
.s-pbody{margin-top:auto;display:grid;gap:8px}
.s-plat .btn{width:100%;white-space:nowrap}
.s-plat.main .s-pbody{margin-top:14px;justify-items:start}
.s-plat.main .btn{width:auto;min-width:260px}
.s-plat.off{filter:saturate(.4)}.s-plat.off .btn{opacity:.55;pointer-events:none}
.s-plat .inst-note{text-align:left;margin-top:8px;max-width:560px}
.s-dl-dc{margin-top:22px;display:flex;align-items:center;gap:12px;color:var(--muted);font-size:14px;flex-wrap:wrap}
@media (max-width:640px){.s-plats{grid-template-columns:1fr}.s-plat{min-height:0}}
`;

/* =========================== page =========================== */
const DC_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.3 5.3A16.6 16.6 0 0 0 15.2 4l-.5 1a15.4 15.4 0 0 0-5.4 0l-.5-1a16.5 16.5 0 0 0-4.1 1.3C2.1 9.2 1.4 13 1.7 16.7a16.7 16.7 0 0 0 5 2.6l1.1-1.7c-.6-.2-1.2-.5-1.7-.9l.4-.3a11.8 11.8 0 0 0 10.2 0l.4.3c-.5.4-1.1.7-1.7.9l1.1 1.7a16.6 16.6 0 0 0 5-2.6c.4-4.3-.7-8-2.2-11.4zM8.9 14.4c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm6.2 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z"/></svg>';
const PTR = '<svg viewBox="0 0 24 24"><path d="M4 2l15 10-7 1.5L8.5 21z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const tabIcons = [['home', 'Home'], ['list', 'Playlists'], ['film', 'Cinema'], ['chart', 'Usage'], ['gear', 'Settings']];
const sideTabs = on => tabIcons.map(([i, n]) => `<span class="wm-tab${n === on ? ' on' : ''}">${ic(i, 17)}${n}</span>`).join('');
const widgetHTML = (id, s, playing) => `<div class="wg" ${id ? `id="${id}"` : ''}>
  <div class="top">${art(s, 62)}<div class="m"><b data-w="t">${esc(s.t)}</b><small data-w="a">by ${esc(s.a)}</small>
    <div class="ctl"><button class="wm-ib" data-w="shuf">${ic('shuffle', 16)}</button><button class="wm-ib" data-w="prev">${ic('prev', 16)}</button><button class="wm-ib big" data-w="play">${ic(playing ? 'pause' : 'play', 16)}</button><button class="wm-ib" data-w="next">${ic('next', 16)}</button><button class="wm-ib on" data-w="rep">${ic('repeat', 16)}</button>
    <span class="vol"><span style="display:flex;opacity:.8">${ic('vol', 15)}</span><span class="wm-sl" data-w="vol"><i class="f" style="width:70%"></i><i class="k" style="left:70%"></i></span></span></div></div></div>
  <div class="corner"><button class="wm-ib" data-w="list">${ic('rows', 15)}</button><button class="wm-ib" data-w="full">${ic('expand', 15)}</button></div>
  <div class="seek"><span data-w="tc">1:14</span><span class="wm-sl" data-w="seek"><i class="f" style="width:37%"></i><i class="k" style="left:37%"></i></span><span data-w="td">${fmt(s.d)}</span></div></div>`;

function markup(){
  const ph = A.phone();
  const tick = t => `<li>${ic('check', 20)}<span>${t}</span></li>`;
  return `<header class="s-nav" id="sNav">
    <button class="s-logo" data-sgo="home" aria-label="Wave.mp4 — top of the page"><img src="icon-192.png" alt=""><span class="brand">Wave<b>.mp4</b></span></button>
    <nav class="s-links"><button data-sgo="s-story">How it works</button>${ph ? '' : '<button data-sgo="s-demo">Try it</button>'}<button data-sgo="s-features">Features</button>
      <a class="btn sm s-dc" href="${DISCORD}" target="_blank" rel="noopener noreferrer" id="sNavDc">${DC_ICON}<span class="t">Discord</span></a>
      <button class="btn primary sm" data-sdl>Download</button></nav>
  </header>
  <div id="siteHome">
    <section class="s-hero" id="s-top">
      <div id="sHoleSlot"></div>
      <div class="s-hero-in" id="sHeroIn">
        <p class="s-pill" id="sPhonePill" ${ph ? '' : 'hidden'}>Wave is on PC only right now</p>
        <h1 class="brand">Wave<b>.mp4</b></h1>
        <p class="s-tag">Your music and movies. No Wi-Fi, no data, no ads.</p>
        <p class="s-lead">Wave plays the songs and videos you already have, straight from your computer — no streaming service, no internet. Then it lets you make every part of it your own.</p>
        <div class="s-cta"><button class="btn primary" data-sdl>${ic('download', 18)}Download Wave</button>${ph ? '' : `<button class="btn ghost" data-sgo="s-demo">${ic('play', 16)}Try the demo</button>`}<a class="btn ghost" href="${DISCORD}" target="_blank" rel="noopener noreferrer">${DC_ICON.replace('<svg', '<svg width="18" height="18"')}Join the Discord</a></div>
      </div>
    </section>

    <section class="st" id="s-story" data-s="0">
      <div class="st-pin">
        <div>
          <div class="st-caps">
            <div class="st-cap on"><p class="s-kicker">Step 1</p><h2>Drop in your music</h2><p>Songs, whole folders, even videos. They stay on your computer — nothing is uploaded and nothing streams.</p></div>
            <div class="st-cap"><p class="s-kicker">Step 2</p><h2>Make it a playlist</h2><p>Give it a name and a picture, pin it, drag songs into the order you want.</p></div>
            <div class="st-cap"><p class="s-kicker">Step 3</p><h2>Press play</h2><p>Gapless, offline, never interrupted. Shuffle, repeat, a sleep timer — and it keeps going when you switch apps.</p></div>
            <div class="st-cap"><p class="s-kicker">Step 4</p><h2>Shrink it to a widget</h2><p>A little player that floats on top of your games and windows, with every button you need.</p></div>
            <div class="st-cap"><p class="s-kicker">Step 5</p><h2>Make it yours</h2><p>Colours, fonts, your own pointer with sparkles, a black hole start-up with your own sound… change anything.</p></div>
          </div>
          <div class="st-dots">${'<i><b></b></i>'.repeat(5)}</div>
        </div>
        <div class="st-stage" id="stStage">
          <div class="st-desk"></div>
          <div class="wm" id="stWin">
            <div class="wm-side"><div class="wm-brand">Wave<i>.mp4</i></div>${sideTabs('Playlists')}</div>
            <div class="wm-main">
              <div class="st-head"><span class="cov">${ic('music', 30)}</span><div><small>PLAYLIST</small><h4>Late Night Drive</h4><p>6 songs · 22 min</p></div></div>
              <div class="st-q"><span>Your songs</span><span class="wm-btn" style="pointer-events:none">${ic('upload', 14)}Add songs</span></div>
              <div class="st-rows">${SONGS.slice(0, 6).map((s, i) => `<div class="wm-row" data-i="${i}">${art(s)}<span class="m"><b>${esc(s.t)}</b><small>${esc(s.a)}</small></span>${i === 0 ? eq : ''}<span class="tm">${fmt(s.d)}</span></div>`).join('')}</div>
              <div class="wm-np st-np"><div class="top">${art(SONGS[0], 40)}<span class="m"><span class="now">NOW PLAYING</span><b>${esc(SONGS[0].t)}</b><small>${esc(SONGS[0].a)}</small></span><span class="ctl"><span class="wm-ib">${ic('prev', 16)}</span><span class="wm-ib big">${ic('pause', 18)}</span><span class="wm-ib">${ic('next', 16)}</span></span></div>
                <div class="tl"><span id="stT">0:00</span><span class="wm-sl" style="pointer-events:none"><i class="f" id="stF"></i><i class="k" id="stK"></i></span><span>${fmt(SONGS[0].d)}</span></div></div>
            </div>
          </div>
          <div class="st-files">${FILES.map((f, i) => `<div class="st-file" data-f="${i}">${ic('music', 15)}${esc(f)}</div>`).join('')}</div>
          ${widgetHTML('stWg', SONGS[0], true)}
          <canvas class="st-spark" id="stSpark"></canvas>
          <div class="st-cursor" id="stCur">${PTR}</div>
        </div>
      </div>
    </section>

    ${ph ? '' : `<section class="s-sec" id="s-demo">
      <div class="s-center rv"><p class="s-kicker">Try it</p><h2>Click around. It's live.</h2><p>This is the real Wave, running right here. Play songs, open the playlists, the big view, Cinema and Usage — everything works like in the app. Settings are locked in the preview.</p></div>
      <div class="dm-wrap rv" id="dmWrap"><div class="dm-load" id="dmLoad"><span class="dm-spin"></span>Loading Wave…</div></div>
    </section>`}

    <section class="s-sec" id="s-features">
      <div class="s-center rv"><p class="s-kicker">Why Wave</p><h2>The stuff you won't find anywhere else</h2></div>
      <div class="ft flip">
        <div class="rv fr"><p class="s-kicker">Widget mode</p><h2>A player that floats over everything</h2><p>Press one key and Wave shrinks into a small player that stays on top — perfect while gaming. Shuffle, repeat, volume, the song bar, your playlists: all there.</p><ul>${tick('Drag it anywhere, it remembers the spot')}${tick('Keyboard shortcuts work in it too')}${tick('Can open as a widget when your PC starts')}</ul></div>
        <div class="ft-vis rv fl">${widgetHTML('ftWg', SONGS[0], true)}</div>
      </div>
      <div class="ft">
        <div class="rv fl"><p class="s-kicker">Any file</p><h2>Plays the files other players won't</h2><p>MP3, M4A, WAV, FLAC and OGG play straight away. Everything else — WMA, AIFF, AVI, MKV, movies with Dolby or DTS sound — the Windows app converts by itself. Your original file is never touched.</p></div>
        <div class="ft-vis rv fr"><div class="ft-files" id="ftFiles">${[['Old mix.wma', 'WMA'], ['Studio take.aiff', 'AIFF'], ['Concert.mkv', 'MKV · Dolby'], ['Home video.avi', 'AVI'], ['Lossless.flac', 'FLAC']].map(([n, x]) => `<div class="ft-file">${ic('music', 18)}<span>${n}</span><span class="x" data-x="${x}">${x}</span></div>`).join('')}</div></div>
      </div>
      <div class="ft flip">
        <div class="rv fr"><p class="s-kicker">Make it yours</p><h2>Change literally everything</h2><p>Colours — even the button colours — the background, dozens of fonts or your own font file, your own mouse pointer with sparkles, or your own picture trailing behind it. Rename the tabs, move things around, give every shortcut its own sound.</p><p style="margin-top:10px">Go on, try it — it changes this page.</p></div>
        <div class="ft-vis rv fl" id="ftOwn"><canvas class="ft-spark" id="ftSpark"></canvas><div class="ft-own"><h3>Pick a colour</h3><p>Move your mouse around in here too.</p>
          <div class="ft-sw">${[['#5ee7ff', '#7b5cff'], ['#ff5fa2', '#ffb35c'], ['#3ddc84', '#16a3ff'], ['#ffd34d', '#ff6b4a'], ['#b48cff', '#5ee7ff'], ['#ffffff', '#9aa4c2']].map(([a, b], i) => `<button data-acc="${a}" data-acc2="${b}" class="${i ? '' : 'on'}" style="background:linear-gradient(135deg,${a},${b})" aria-label="Use this colour"></button>`).join('')}</div>
          <div class="ft-fonts">${[['Standard', ''], ['Rounded', '"Arial Rounded MT Bold","Nunito","Varela Round",sans-serif'], ['Serif', 'Georgia,"Times New Roman",serif'], ['Mono', 'ui-monospace,Consolas,Menlo,monospace']].map(([n, f], i) => `<button data-font="${esc(f)}" class="${i ? '' : 'on'}" style="font-family:${f ? f.replace(/"/g, "'") : 'inherit'}">${n}</button>`).join('')}</div></div></div>
      </div>
      <div class="ft">
        <div class="rv fl"><p class="s-kicker">Panic keys</p><h2>Someone walks in? One key.</h2><p>Ctrl + Alt + P pauses everything and hides Wave instantly — even from inside a game. Press it again and it's back. There's a panic mute too, and you can change any of these keys to the ones you want.</p>${ph ? '' : '<p style="margin-top:10px">Try it: press Ctrl + Alt + P.</p>'}</div>
        <div class="ft-vis rv fr"><div style="display:grid;justify-items:center"><div class="ft-keys" id="ftKeys"><kbd>Ctrl</kbd><b>+</b><kbd>Alt</kbd><b>+</b><kbd>P</kbd></div>
          <div class="ft-screen" id="ftScreen"><div class="wm-np"><div class="top">${art(SONGS[2], 40)}<span class="m"><span class="now">NOW PLAYING</span><b>${esc(SONGS[2].t)}</b><small>${esc(SONGS[2].a)}</small></span></div><div class="tl"><span>1:02</span><span class="wm-sl"><i class="f" style="width:28%"></i><i class="k" style="left:28%"></i></span><span>${fmt(SONGS[2].d)}</span></div></div><span class="msg">Hidden. Press it again to come back.</span></div></div></div>
      </div>
      <div class="ft flip">
        <div class="rv fr"><p class="s-kicker">Cinema</p><h2>Your movies, with the sound turned up</h2><p>Drop in your own videos and watch them right in Wave. Quiet movie? Turn the volume past 100% — all the way to 200%.</p><ul>${tick('Volume up to 200% for quiet videos')}${tick('Jump back or forward 10 seconds, scrub anywhere')}${tick('A sleep timer that stops after a time or at the end of the video')}${tick('Full screen, repeat and shuffle')}</ul></div>
        <div class="ft-vis cv rv fl">
          <div class="cine" id="cine">
            <div class="cine-scene">
              <svg viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <defs>
                  <linearGradient id="csSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0b2b"/><stop offset=".4" stop-color="#3b1d5c"/><stop offset=".68" stop-color="#c2456b"/><stop offset=".88" stop-color="#ff8a5c"/><stop offset="1" stop-color="#ffc977"/></linearGradient>
                  <linearGradient id="csSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a62"/><stop offset=".22" stop-color="#8a3462"/><stop offset=".6" stop-color="#3a1747"/><stop offset="1" stop-color="#120a24"/></linearGradient>
                  <radialGradient id="csGlow"><stop offset="0" stop-color="#fff1c2" stop-opacity=".95"/><stop offset=".35" stop-color="#ffb36b" stop-opacity=".5"/><stop offset="1" stop-color="#ff6a5c" stop-opacity="0"/></radialGradient>
                  <clipPath id="csTop"><rect width="640" height="226"/></clipPath>
                </defs>
                <rect width="640" height="226" fill="url(#csSky)"/>
                <g class="cs-stars" fill="#fff">${[[40, 30], [110, 62], [180, 22], [260, 48], [350, 18], [430, 55], [500, 28], [590, 44], [620, 12], [80, 90], [560, 85]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1 : 1.4}"/>`).join('')}</g>
                <g class="cs-clouds" fill="#ffb8a8" opacity=".22"><ellipse cx="140" cy="120" rx="90" ry="9"/><ellipse cx="190" cy="132" rx="60" ry="6"/><ellipse cx="480" cy="104" rx="110" ry="8"/><ellipse cx="560" cy="150" rx="70" ry="6"/></g>
                <g clip-path="url(#csTop)"><g class="cs-sun"><circle cx="320" cy="206" r="130" fill="url(#csGlow)"/><circle cx="320" cy="206" r="42" fill="#ffe2a0"/></g></g>
                <path d="M0 226 L36 215 L80 221 L130 207 L190 219 L240 212 L290 226Z" fill="#2a1240"/>
                <path d="M370 226 L420 211 L470 219 L530 201 L590 216 L640 207 L640 226Z" fill="#2a1240"/>
                <rect y="226" width="640" height="134" fill="url(#csSea)"/>
                <g class="cs-glint" fill="#ffe2a0">${[[232, 60], [244, 46], [256, 70], [268, 36], [280, 54], [292, 28], [304, 40], [316, 22]].map(([y, w]) => `<rect x="${320 - w / 2}" y="${y}" width="${w}" height="2.4" rx="1.2"/>`).join('')}</g>
                <g class="cs-waves" fill="none" stroke="#ffc6a8" stroke-opacity=".28" stroke-width="1.4">${[262, 290, 322].map(y => `<path d="M0 ${y} ${Array.from({ length: 24 }, () => 'q 20 -5 40 0').join(' ')}"/>`).join('')}</g>
                <g class="cs-waves b" fill="none" stroke="#ffc6a8" stroke-opacity=".18" stroke-width="1">${[276, 306, 342].map(y => `<path d="M0 ${y} ${Array.from({ length: 24 }, () => 'q 20 4 40 0').join(' ')}"/>`).join('')}</g>
                <g class="cs-boat" fill="#1c0f2c"><path d="M120 231 h30 l-5 6 h-20z"/><path d="M135 230 v-20 l12 18z"/></g>
                <g class="cs-birds" fill="none" stroke="#1a0d26" stroke-width="2" stroke-linecap="round"><path d="M0 70 q6 -6 12 0 q6 -6 12 0"/><path d="M30 84 q5 -5 10 0 q5 -5 10 0"/><path d="M-20 92 q4 -4 8 0 q4 -4 8 0"/></g>
                <g class="cs-palm"><path d="M572 360 C 568 318 560 290 546 262" stroke="#0e0718" stroke-width="8" fill="none" stroke-linecap="round"/><g fill="#0e0718"><path d="M546 262 C 520 246 496 250 480 266 C 504 258 524 260 546 266Z"/><path d="M546 262 C 548 236 566 222 590 222 C 572 232 560 246 550 266Z"/><path d="M546 262 C 572 250 600 258 614 276 C 590 266 568 266 548 268Z"/><path d="M546 262 C 530 240 512 234 494 238 C 514 246 528 256 544 268Z"/><path d="M546 262 C 556 274 560 292 556 310 C 552 292 546 280 540 268Z"/></g></g>
              </svg>
            </div>
            <div class="cine-top"><span>${ic('back', 15)}Summer trip.mp4</span><em>CINEMA</em></div>
            <div class="cine-flash" id="cineFlash"></div>
            <div class="cine-ui">
              <div class="cine-tl"><span id="cineT">48:10</span><span class="wm-sl" data-s="cseek" id="cineSeek"><i class="f"></i><i class="k"></i></span><span>1:54:00</span></div>
              <div class="cine-row">
                <button data-c="rew" title="Back 10 seconds">−10</button><button class="main" data-c="play" id="cinePlay" aria-label="Play or pause"></button><button data-c="fwd" title="Forward 10 seconds">+10</button>
                <span class="cine-vol"><button data-c="mute" id="cineMute" aria-label="Mute"></button><span class="wm-sl" data-s="cvol" id="cineVol"><i class="f"></i><i class="k"></i></span><b id="cineVolT">200%</b></span>
                <span class="cine-pill"><button data-c="sleep" id="cineSleep">${ic('moon', 14)}<span>Sleep</span></button><button data-c="full" class="ico" title="Full screen" aria-label="Full screen">${ic('expand', 14)}</button></span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="s-center rv" style="margin-top:20px"><h2 style="font-size:clamp(26px,3vw,36px)">And a lot more</h2><p>Pick a group, or look through all of it.</p></div>
      <div class="s-chips rv" id="sChips">${[['all', 'Everything'], ['listen', 'Listening'], ['look', 'Make it yours'], ['pc', 'PC app'], ['you', 'Your stuff']].map(([g, n], i) => `<button data-g="${g}" class="${i ? '' : 'on'}">${n}</button>`).join('')}</div>
      <div class="s-extra" id="sGrid">${[
        ['listen', 'rows', 'Setlist mode', 'Line songs up in any order for tonight without touching your playlists.'],
        ['listen', 'edit', 'Trim like an editor', 'Start a song later, stop it earlier, or cut a part out of the middle.'],
        ['listen', 'moon', 'Sleep timer', 'The music fades out slowly and stops when you want it to.'],
        ['listen', 'sliders', 'Equalizer & speed', 'Bass, mids and treble presets, and 50–200% speed that can keep the pitch.'],
        ['listen', 'wave', 'Crossfade', 'Blend the end of one song into the next — up to 12 seconds.'],
        ['listen', 'reset', 'Picks up where you left off', 'Open Wave again and it’s on the same song, at the same spot.'],
        ['listen', 'vol', 'Up to 200% volume', 'Quiet song? Turn it past 100% — all the way to 200%.'],
        ['look', 'palette', 'Colours & buttons', 'Accent, background, text — and the colour of the buttons too.'],
        ['look', 'image', 'Your own background', 'Any picture behind Wave, darkened or blurred the way you like.'],
        ['look', 'edit', 'Dozens of fonts', 'Pick one from the list, or upload your own font file.'],
        ['look', 'orbit', 'Black hole your way', 'Its colour, size, spin and stars — it can even follow your mouse.'],
        ['look', 'grid', 'Your layout', 'Move and resize the boxes on Home, rename and reorder the tabs.'],
        ['look', 'key', 'Your own key sounds', 'Give every keyboard shortcut its own sound — a click, a beat, a voice.'],
        ['pc', 'download', 'Updates itself', 'New features arrive on their own — no reinstalling.'],
        ['pc', 'pc', 'Opens with your PC', 'As the full window, as the widget, or minimized — your choice.'],
        ['pc', 'mute', 'Panic mute', 'Silence everything in one press, even from inside a game.'],
        ['you', 'chart', 'Usage & streaks', 'Milestones, a login streak and how much you listen.'],
        ['you', 'user', 'Just a username', 'No email and no password — everything stays on your computer.'],
        ['you', 'box', 'One-file backup', 'Save everything to one file and bring it all back any time.']
      ].map(([g, i, t, p], n) => `<div class="s-card glass rv" data-g="${g}" style="--d:${(n % 3) * .08}s"><span class="ci">${ic(i, 22)}</span><h3>${t}</h3><p>${p}</p></div>`).join('')}</div>
    </section>

    <section class="s-sec s-final">
      <div class="s-center rv"><h2>Ready when you are</h2><p>Free, offline and yours.</p>
        <div class="s-cta"><button class="btn primary" data-sdl>${ic('download', 18)}Download Wave</button><a class="btn ghost" href="${DISCORD}" target="_blank" rel="noopener noreferrer">${DC_ICON.replace('<svg', '<svg width="18" height="18"')}Join the Discord</a></div></div>
    </section>
    <footer class="s-foot">
      <div class="s-foot-brand"><img src="icon-192.png" alt=""><span class="brand">Wave<b>.mp4</b></span></div>
      <p>Made by lightskinsuicide</p>
    </footer>
  </div>
  <div id="siteDL" hidden>
    <section class="s-dl">
      <div class="hole s-dlhole" aria-hidden="true"></div>
      <button class="s-back" data-sgo="home">${ic('back', 18)}Back</button>
      <h1>Download Wave</h1>
      <p class="s-lead">Pick your device. More are on the way.</p>
      <div class="s-plats" id="sPlats"></div>
      <div class="s-dl-dc">Questions, updates, or just want to hang out? <a class="btn sm s-dc" href="${DISCORD}" target="_blank" rel="noopener noreferrer">${DC_ICON.replace('<svg', '<svg width="18" height="18"')}Join the Discord</a></div>
    </section>
  </div>`;
}

/* =========================== behaviour =========================== */
let built = false;
function build(){
  built = true;
  const st = document.createElement('style'); st.id = 'siteCss'; st.textContent = CSS; document.head.appendChild(st);
  document.documentElement.classList.add('siteon');   // the page itself never scrolls: only the website does, and it stops at the bottom
  const hole = document.getElementById('holeSpotI'); if (hole) hole.remove();
  root.classList.add('site'); root.innerHTML = markup();
  const slot = $('#sHoleSlot'); const h = hole || document.createElement('div'); h.id = 'holeSpotI'; h.className = 'hole s-hole'; slot.replaceWith(h);
  reveal(); story(); demo(); toys(); cinema(); extras(); covers(); edges();
  root.addEventListener('scroll', onScroll, { passive: true });
  root.addEventListener('click', onClick);
  addEventListener('hashchange', route); addEventListener('popstate', route);
  addEventListener('resize', onScroll);
}
// fades in every time something comes into view — scrolling down or back up
let io = null;
function reveal(){
  if (!('IntersectionObserver' in window)) { $$('.rv', root).forEach(e => e.classList.add('in')); return; }
  io = new IntersectionObserver(es => es.forEach(en => { en.target.classList.toggle('in', en.isIntersecting); en.target.dispatchEvent(new CustomEvent('seen', { detail: en.isIntersecting })); }), { root, threshold: .16 });
  $$('.rv', root).forEach(e => io.observe(e));
}
let ticking = false;
function onScroll(){ if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; const y = root.scrollTop, hi = $('#sHeroIn'); $('#sNav').classList.toggle('solid', y > 24); if (hi && !$('#siteHome').hidden) { const k = Math.min(1, y / 560); hi.style.transform = y ? `translateY(${(y * .28).toFixed(1)}px)` : ''; hi.style.opacity = (1 - k * .92).toFixed(3); } storyFrame(); }); }
function onClick(e){
  if (e.target.closest('[data-sdl]')) { e.preventDefault(); if (location.hash !== '#download') location.hash = 'download'; else view('download'); return; }
  const g = e.target.closest('[data-sgo]'); if (!g) return; const t = g.dataset.sgo;
  if (t === 'home') { const was = curView; home(); view('home'); if (was === 'home') root.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  if (!$('#siteDL').hidden) { home(); view('home'); }
  const el = document.getElementById(t); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
const home = () => { if (location.hash) history.pushState(null, '', location.pathname + location.search); };
function route(){ if (root.classList.contains('on')) view(location.hash === '#download' ? 'download' : 'home'); }
// switching pages happens once (the back button, the link and the address can all ask for the same page at the same moment)
let curView = '';
function view(v, quiet){
  if (v === curView) return; curView = v;
  const dl = v === 'download';
  $('#siteHome').hidden = dl; $('#siteDL').hidden = !dl;
  if (dl) { plats(); stopAudio(); }
  if (!quiet || dl) root.scrollTop = 0;
  onScroll();
}
function plats(){
  const ph = A.phone(), d = A.desktop();
  const card = (cls, icn, name, sub, body, dl, id) => `<div class="s-plat glass ${cls}" style="--d:${dl}s"><span class="pi">${icn}</span><h3>${name}</h3><small>${sub}</small><div class="s-pbody"${id ? ` id="${id}"` : ''}>${body}</div></div>`;
  const soon = '<button class="btn ghost" disabled>Coming soon</button>';
  if (!$('#sWinBody')) $('#sPlats').innerHTML = card('main', ic('pc', 26), 'Windows', `Windows 10 and 11 · Release ${A.RELEASE}`, '', 0, 'sWinBody')
    + card('off', ic('pc', 26), 'Mac', 'Coming soon', soon, .08) + card('off', ic('pc', 26), 'Linux', 'Coming soon', soon, .16)
    + card('off', ic('phone', 26), 'iPhone & Android', 'Not yet — Wave is on PC only right now', '<button class="btn ghost" disabled>Not available</button>', .24);
  const fill = () => {   // only the Windows button changes once the download is found — the cards don't flash again
    const d = A.desktop(), exe = d ? d.exe || d.page : '';
    $('#sWinBody').innerHTML = ph ? `<p class="inst-note">Open this page on a Windows computer to download it.</p>`
      : exe ? `<a class="btn primary" id="instDL" href="${esc(exe)}" ${d.page && exe === d.page ? 'target="_blank" rel="noopener"' : ''}>${ic('download', 18)}Download for Windows</a><p class="inst-note">Open the file you downloaded to install Wave. If Windows shows “Windows protected your PC”, click <b>More info</b> → <b>Run anyway</b>. If Wave is open, the installer closes it for you.</p>`
      : d === null ? `<button class="btn primary" disabled>Looking for the download…</button>`
      : `<a class="btn primary" href="https://github.com/${A.REPO}/releases/tag/desktop" target="_blank" rel="noopener">${ic('download', 18)}Open the download page</a>`;
  };
  fill();
  if (d === null) A.findDesktop(() => { if ($('#sWinBody')) fill(); });
}

/* phones: no stretching past the top or the bottom of the page (some phones ignore overscroll-behavior) */
function edges(){
  if (!A.phone()) return;
  let y0 = 0;
  root.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  root.addEventListener('touchmove', e => {
    if (e.touches.length !== 1 || e.target.closest('input, textarea')) return;
    const dy = e.touches[0].clientY - y0, top = root.scrollTop <= 0, end = root.scrollTop + root.clientHeight >= root.scrollHeight - 1;
    if ((end && dy < 0) || (top && dy > 0)) e.preventDefault();
  }, { passive: false });
}
/* ---------- the story: Wave does it as you scroll ---------- */
let stEl, stPrev = -1, sparkSt = null;
function story(){ stEl = $('#s-story'); sparkSt = sparkler($('#stSpark')); storyFrame(); }
function storyFrame(){
  if (!stEl || $('#siteHome').hidden) return;
  const rr = root.getBoundingClientRect(), r = stEl.getBoundingClientRect(), span = r.height - (rr.height - 64);
  const p = clamp((rr.top + 64 - r.top) / Math.max(1, span), 0, 1), f = p * 5, s = Math.min(4, Math.floor(f)), k = f - s;
  if (s !== stPrev) {
    stEl.dataset.s = s;
    $$('.st-cap', stEl).forEach((c, i) => { c.classList.toggle('on', i === s); c.classList.toggle('gone', i < s); });
    stPrev = s;
  }
  $$('.st-dots i b', stEl).forEach((b, i) => b.style.setProperty('--f', i < s ? 1 : i === s ? k.toFixed(3) : 0));
  // 1: the files fly in and turn into songs
  const files = $$('.st-file', stEl), rows = $$('.st-rows .wm-row', stEl), stage = $('#stStage').getBoundingClientRect();
  files.forEach((el, i) => {
    const q = s > 0 ? 1 : clamp(k * 7.5 - i, 0, 1), row = rows[i];
    const rb = row.getBoundingClientRect(), ty = rb.top - stage.top + 4;
    el.style.top = ty + 'px';
    el.style.transform = `translateX(${((1 - q) * 120 + 10).toFixed(1)}px) translateX(${q >= 1 ? -40 : 0}px)`;
    el.style.opacity = s > 0 ? 0 : q <= 0 ? 0 : q < 1 ? (Math.min(1, q * 3)).toFixed(2) : 0;
    row.classList.toggle('in', s > 0 || q >= 1);
  });
  // 3: the song plays
  const pr = s === 2 ? k * .5 : s > 2 ? .5 : 0, t = SONGS[0].d * pr;
  $('#stF').style.width = (pr * 100) + '%'; $('#stK').style.left = (pr * 100) + '%'; $('#stT').textContent = fmt(t);
  $$('.st-rows .wm-row', stEl).forEach((rw, i) => { rw.classList.toggle('cur', i === 0 && s >= 2); rw.classList.toggle('playing', i === 0 && s >= 2); });
  const wgF = $('#stWg [data-w="seek"] .f'), wgK = $('#stWg [data-w="seek"] .k'), wp = .37 + (s >= 3 ? k * .2 : 0);
  if (wgF) { wgF.style.width = (wp * 100) + '%'; wgK.style.left = (wp * 100) + '%'; $('#stWg [data-w="tc"]').textContent = fmt(SONGS[0].d * wp); }
  // 5: colours and the pointer with sparkles
  const SW = ['#5ee7ff', '#ff5fa2', '#3ddc84', '#ffd34d', '#b48cff'];
  if (s === 4) { const a = SW[Math.min(SW.length - 1, Math.floor(k * SW.length))]; stEl.style.setProperty('--sa', a); const cx = stage.width * (.25 + .5 * k), cy = stage.height * (.5 + .22 * Math.sin(k * Math.PI * 2)); const c = $('#stCur'); c.style.transform = `translate(${cx}px,${cy}px)`; sparkSt.at(cx + 4, cy + 4, a); }
  else stEl.style.removeProperty('--sa');
}

/* ---------- sparkles that follow a point (the pointer effect, as in the app) ---------- */
function sparkler(cv){
  if (!cv) return { at(){}, };
  const g = cv.getContext('2d'); let parts = [], raf = 0, last = 0;
  const fit = () => { const b = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); cv.width = b.width * dpr; cv.height = b.height * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
  const star = (x, y, r) => { g.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * .38 : r, a = i * Math.PI / 4; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); };
  const frame = now => {
    raf = 0; const b = cv.getBoundingClientRect(); g.clearRect(0, 0, b.width, b.height);
    parts = parts.filter(p => now - p.t < p.life);
    parts.forEach(p => { const k = 1 - (now - p.t) / p.life; p.x += p.vx; p.y += p.vy; p.vy += .035; g.globalAlpha = k; g.fillStyle = k > .55 ? '#fff' : p.c; star(p.x, p.y, p.s * (.5 + k * .5)); });
    g.globalAlpha = 1; if (parts.length) raf = requestAnimationFrame(frame);
  };
  return {
    at(x, y, c){
      const now = performance.now(); if (now - last < 16) return; last = now;
      if (!cv.width || Math.abs(cv.width / Math.min(2, devicePixelRatio || 1) - cv.getBoundingClientRect().width) > 2) fit();
      for (let i = 0; i < 2; i++) parts.push({ x, y, vx: (Math.random() - .5) * 1.8, vy: (Math.random() - .5) * 1.8 - .5, t: now, life: 450 + Math.random() * 450, s: 2 + Math.random() * 3, c: c || getComputedStyle(root).getPropertyValue('--sa') || '#5ee7ff' });
      if (parts.length > 160) parts.splice(0, parts.length - 160);
      if (!raf) raf = requestAnimationFrame(frame);
    }
  };
}

/* ---------- the live preview: the real Wave in a frame, shown at its real size and scaled to fit ---------- */
let frame = null;
const say = msg => { try { if (frame && frame.contentWindow) frame.contentWindow.postMessage(msg, location.origin); } catch (e) {} };
function demo(){
  const wrap = $('#dmWrap'); if (!wrap) return;   // (phones don't get the preview)
  const size = () => {   // computers see Wave as on a computer; phones see the phone layout, big enough to tap
    const w = wrap.clientWidth || 1, phone = w < 700, LW = phone ? 420 : 1280, LH = phone ? 800 : 780, k = w / LW;
    wrap.style.height = Math.round(LH * k) + 'px';
    if (frame) { frame.style.width = LW + 'px'; frame.style.height = LH + 'px'; frame.style.transform = `scale(${k})`; }
  };
  const make = () => {
    if (frame) return;
    frame = document.createElement('iframe');
    frame.title = 'Wave — live preview'; frame.setAttribute('allow', 'autoplay; fullscreen');
    frame.addEventListener('load', () => { setTimeout(() => { frame.classList.add('ready'); $('#dmLoad').classList.add('gone'); }, 350); });
    frame.src = 'index.html?demo=1';
    wrap.appendChild(frame); size();
  };
  size(); addEventListener('resize', size);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { make(); o.disconnect(); } }, { root, rootMargin: '900px 0px' }).observe(wrap);
    // the preview only draws while you can see it (the music keeps playing)
    new IntersectionObserver(es => es.forEach(e => say({ wave: 'demo-visible', v: e.isIntersecting })), { root, threshold: 0 }).observe(wrap);
  } else make();
}
function stopAudio(){ say({ wave: 'demo-pause' }); }

/* ---------- Cinema: a movie you can pause, scrub and turn up to 200% ---------- */
function cinema(){   // just a preview that plays by itself — nothing to click
  const c = $('#cine'); if (!c) return;
  const host = c.closest('.rv'), LEN = 6840, vol = 200;
  let t = 2890;
  const hms = x => { x = Math.floor(x); const h = Math.floor(x / 3600), m = Math.floor(x % 3600 / 60), sec = x % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0'); };
  const paint = () => {
    $('#cineT').textContent = hms(t);
    const f = t / LEN; $('#cineSeek .f').style.width = f * 100 + '%'; $('#cineSeek .k').style.left = f * 100 + '%';
    $('#cineVol .f').style.width = vol / 2 + '%'; $('#cineVol .k').style.left = vol / 2 + '%';
    const lb = $('#cineVolT'); lb.textContent = vol + '%'; lb.classList.add('boost');
    $('#cinePlay').innerHTML = ic('pause', 22); $('#cineMute').innerHTML = ic('vol', 18);
  };
  host.addEventListener('seen', e => c.classList.toggle('run', !!e.detail));
  setInterval(() => { if (c.classList.contains('run')) { t = (t + 1) % LEN; paint(); } }, 1000);
  paint();
}

/* ---------- “And a lot more”: pick a group ---------- */
function extras(){
  const chips = $('#sChips'), grid = $('#sGrid'); if (!chips) return;
  chips.addEventListener('click', e => {
    const b = e.target.closest('[data-g]'); if (!b) return; const g = b.dataset.g;
    $$('[data-g]', chips).forEach(x => x.classList.toggle('on', x === b));
    let n = 0;
    $$('.s-card', grid).forEach(card => {
      const show = g === 'all' || card.dataset.g === g;
      card.hidden = !show;
      if (show) { card.style.setProperty('--d', (n++ % 8) * .045 + 's'); card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop'); }
    });
  });
}

/* ---------- the feature toys ---------- */
function toys(){
  // files turn into "plays" one after another while in view
  let fi = 0; setInterval(() => { const box = $('#ftFiles'); if (!box || !box.closest('.rv').classList.contains('in')) { $$('#ftFiles .ft-file').forEach(f => { f.classList.remove('ok'); f.querySelector('.x').textContent = f.querySelector('.x').dataset.x; }); fi = 0; return; } const fs = $$('.ft-file', box); if (fi < fs.length) { fs[fi].classList.add('ok'); fs[fi].querySelector('.x').textContent = '✓ plays'; fi++; } }, 650);
  // pick a colour / font for the whole page; sparkles follow the mouse in the box
  const own = $('#ftOwn'), sp = sparkler($('#ftSpark'));
  own.addEventListener('pointermove', e => { const b = own.getBoundingClientRect(); sp.at(e.clientX - b.left, e.clientY - b.top); });
  own.addEventListener('click', e => {
    const a = e.target.closest('[data-acc]'); if (a) { root.style.setProperty('--sa', a.dataset.acc); root.style.setProperty('--sa2', a.dataset.acc2); $$('[data-acc]', own).forEach(x => x.classList.toggle('on', x === a)); }
    const f = e.target.closest('[data-font]'); if (f) { $('#siteHome').style.fontFamily = f.dataset.font || ''; $$('[data-font]', own).forEach(x => x.classList.toggle('on', x === f)); }
  });
  // panic keys
  const scr = $('#ftScreen'), keys = $$('#ftKeys kbd');
  const panic = () => { keys.forEach(k => { k.classList.add('down'); setTimeout(() => k.classList.remove('down'), 160); }); scr.classList.toggle('hidden'); };
  setInterval(() => { const box = $('#ftKeys'); if (box && box.closest('.rv').classList.contains('in') && !$('#siteHome').hidden) panic(); }, 2600);   // it shows itself while you look at it
  addEventListener('keydown', e => { if (!root.classList.contains('on') || !(e.ctrlKey && e.altKey && e.code === 'KeyP')) return; e.preventDefault(); panic(); });
  // the widget in the features plays along
  let wt = 74; setInterval(() => { const w = $('#ftWg'); if (!w || !w.closest('.rv').classList.contains('in')) return; wt = (wt + 1) % SONGS[0].d; const f = wt / SONGS[0].d; w.querySelector('[data-w="seek"] .f').style.width = f * 100 + '%'; w.querySelector('[data-w="seek"] .k').style.left = f * 100 + '%'; w.querySelector('[data-w="tc"]').textContent = fmt(wt); }, 1000);
}

window.WaveSiteRender = () => { if (!built) build(); $('#sPhonePill').hidden = !A.phone(); view(location.hash === '#download' ? 'download' : 'home', true); };
window.WaveSiteRender();
})();
