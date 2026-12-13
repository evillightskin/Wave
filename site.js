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
const art = (s, sz = 34) => `<span class="wm-art" style="width:${sz}px;height:${sz}px;background:linear-gradient(135deg,${s.c[0]},${s.c[1]})">${esc(s.t[0])}</span>`;
const eq = '<span class="wm-eq"><i></i><i></i><i></i></span>';

/* =========================== look =========================== */
const CSS = `
#install.site.on{display:block}
#install.site{overflow-y:auto;overflow-x:hidden;--sa:var(--accent);--sa2:var(--accent2)}
#install.site *{-webkit-user-select:none;user-select:none}
#siteHome{overflow-x:clip}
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
.wm-sl .f{position:absolute;left:0;top:7px;height:4px;border-radius:3px;background:var(--a);width:0}
.wm-sl .k{position:absolute;top:3px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.5);transition:transform .12s}
.wm-sl:hover .k{transform:scale(1.25)}
.wm-np{display:flex;flex-direction:column;gap:8px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.07)}
.wm-np .top{display:flex;align-items:center;gap:10px}.wm-np .top .m{min-width:0;flex:1}.wm-np b{display:block}.wm-np small{color:rgba(238,242,255,.55)}
.wm-np .now{font-size:10px;font-weight:800;letter-spacing:.12em;color:var(--a)}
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

/* ---------- the demo you can click around in ---------- */
.dm-wrap{position:relative;max-width:1060px;margin:0 auto}
.dm{height:560px;grid-template-rows:minmax(0,1fr) auto;transition:transform .8s cubic-bezier(.2,.8,.2,1),opacity .6s,filter .6s}
.dm .wm-side{grid-row:1/3}
.dm .dm-main{grid-column:2;grid-row:1}
.dm-view{position:absolute;inset:0;padding:18px 22px;overflow:auto;scrollbar-width:none;opacity:0;transform:translateY(12px);transition:opacity .45s ease,transform .5s cubic-bezier(.2,.8,.2,1);pointer-events:none}
.dm-view::-webkit-scrollbar{display:none}
.dm-view.on{opacity:1;transform:none;pointer-events:auto}
.dm-main{padding:0;overflow:hidden}
.dm-greet{font-size:30px;font-weight:800;letter-spacing:-.02em;background:linear-gradient(90deg,var(--a),var(--a2));-webkit-background-clip:text;background-clip:text;color:transparent;display:inline-block}
.dm-sub{color:rgba(238,242,255,.55);margin:4px 0 16px}
.dm-card{border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);padding:12px}
.dm-card h5{font-size:13px;margin:2px 4px 8px;display:flex;justify-content:space-between;align-items:center}
.dm-grid2{display:grid;grid-template-columns:1.4fr 1fr;gap:12px}
.dm-pills{display:flex;flex-wrap:wrap;gap:6px}.dm-pills span{padding:6px 10px;border-radius:999px;background:rgba(255,255,255,.06);font-size:12px;font-weight:600}.dm-pills span.on{background:color-mix(in srgb,var(--a) 20%,transparent);color:var(--a)}
.dm-pls{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
.dm-pl{border:0;background:rgba(255,255,255,.04);border-radius:14px;padding:10px;text-align:left;color:#eef2ff;font:inherit;cursor:pointer;transition:transform .25s,background .25s}
.dm-pl:hover{transform:translateY(-3px);background:rgba(255,255,255,.07)}
.dm-pl .cov{aspect-ratio:1;border-radius:10px;margin-bottom:8px;display:grid;place-items:center;color:#fff}
.dm-pl b{display:block}.dm-pl small{color:rgba(238,242,255,.55)}
.dm-plh{display:flex;gap:16px;align-items:center;margin-bottom:14px}
.dm-plh .cov{width:96px;height:96px;border-radius:16px;display:grid;place-items:center;color:#fff;flex:none}
.dm-plh h4{font-size:28px;letter-spacing:-.02em}.dm-plh small{font-size:10px;font-weight:800;letter-spacing:.14em;color:rgba(238,242,255,.55)}
.dm-plh .btns{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.dm-list .wm-row{cursor:pointer}.dm-list .wm-row:hover{background:rgba(255,255,255,.05)}
.dm-movies{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px}
.dm-movie{border:0;border-radius:12px;aspect-ratio:16/10;color:#fff;font:inherit;font-weight:700;display:flex;align-items:flex-end;padding:10px;cursor:pointer;position:relative;overflow:hidden;transition:transform .25s}
.dm-movie:hover{transform:scale(1.03)}
.dm-movie::after{content:"";position:absolute;inset:0;background:linear-gradient(transparent 40%,rgba(0,0,0,.6))}.dm-movie span{position:relative;z-index:1}
.dm-set{display:grid;gap:12px}
.dm-set .row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.dm-sw{display:flex;gap:8px}.dm-sw button{width:28px;height:28px;border-radius:50%;border:2px solid transparent;cursor:pointer;transition:transform .2s}.dm-sw button:hover{transform:scale(1.12)}.dm-sw button.on{border-color:#fff}
.dm-seg{display:flex;gap:6px;flex-wrap:wrap}.dm-seg button{border:0;border-radius:999px;padding:7px 12px;background:rgba(255,255,255,.06);color:#eef2ff;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer}.dm-seg button.on{background:var(--a);color:#061018}
.dm-bar{grid-column:2;display:flex;align-items:center;gap:14px;padding:10px 16px;border-top:1px solid rgba(255,255,255,.07);background:rgba(0,0,0,.25)}
.dm-bar .who{display:flex;align-items:center;gap:10px;width:200px;min-width:0}.dm-bar .who .m{min-width:0}.dm-bar .who b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dm-bar .who small{color:rgba(238,242,255,.55);white-space:nowrap}
.dm-bar .mid{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:0}
.dm-bar .ctl{display:flex;align-items:center;gap:6px}
.dm-bar .tl{display:flex;align-items:center;gap:10px;width:100%;font-size:11px;color:rgba(238,242,255,.55);font-variant-numeric:tabular-nums}
.dm-bar .vol{display:flex;align-items:center;gap:6px;width:150px}
.dm-toast{position:absolute;left:50%;bottom:86px;transform:translate(-50%,20px);opacity:0;background:#141a2e;border:1px solid rgba(255,255,255,.12);padding:10px 16px;border-radius:12px;font-weight:600;font-size:13px;transition:opacity .3s,transform .35s;pointer-events:none;white-space:nowrap;z-index:5}
.dm-toast.on{opacity:1;transform:translate(-50%,0)}
.dm-boot{position:absolute;inset:0;z-index:6;background:#01020a;display:grid;place-items:center;opacity:0;pointer-events:none;transition:opacity .8s}
.dm-boot.on{opacity:1;pointer-events:auto}
.dm-boot .lg{position:absolute;top:62%;font-size:34px;font-weight:800;letter-spacing:-.02em;opacity:0;transform:translateY(-10px);transition:opacity 1s .6s,transform 1s .6s}
.dm-boot.on .lg{opacity:1;transform:none}.dm-boot .lg i{font-style:normal;font-size:.4em;color:var(--a)}
.bh{--c:var(--a,var(--sa));position:relative;width:110px;height:110px;display:block}
.bh i{position:absolute;display:block;pointer-events:none}
.bh .d,.bh .f{left:-95%;right:-95%;top:50%;aspect-ratio:1;transform:translateY(-50%) scaleY(.2)}
.bh .d::before,.bh .f::before{content:"";position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 0deg,#fff4e6,var(--c),color-mix(in srgb,var(--c) 30%,#000),#ffd9a8,var(--c),#fff4e6,color-mix(in srgb,var(--c) 40%,#000),#fff4e6);-webkit-mask:radial-gradient(closest-side,transparent 31%,#000 36%,#000 58%,rgba(0,0,0,.35) 75%,transparent 100%);mask:radial-gradient(closest-side,transparent 31%,#000 36%,#000 58%,rgba(0,0,0,.35) 75%,transparent 100%);animation:bhSpin 3.2s linear infinite;filter:blur(.6px) brightness(1.15)}
.bh .f{clip-path:inset(50% 0 0 0);z-index:3}
.bh .lz{inset:-17%;border-radius:50%;background:radial-gradient(closest-side,transparent 70%,#fff3e2 76%,var(--c) 82%,transparent 100%);clip-path:inset(0 0 52% 0);filter:blur(1px);opacity:.95}
.bh .lz.b{clip-path:inset(56% 0 0 0);opacity:.45;inset:-10%}
.bh .h{inset:0;border-radius:50%;background:#000;z-index:2;box-shadow:0 0 0 1.5px rgba(255,240,220,.85),0 0 16px 4px color-mix(in srgb,var(--c) 55%,transparent),0 0 60px 18px color-mix(in srgb,var(--c) 18%,transparent)}
@keyframes bhSpin{to{transform:rotate(360deg)}}
.dm-wg{display:grid;justify-items:center;gap:14px;position:absolute;left:50%;top:50%;transform:translate(-50%,-40%) scale(.8);opacity:0;pointer-events:none;transition:transform .8s cubic-bezier(.2,.8,.2,1),opacity .6s}
.dm-wrap.widget .dm{transform:scale(.7);opacity:0;filter:blur(6px);pointer-events:none}
.dm-wrap.widget .dm-wg{transform:translate(-50%,-50%) scale(1.1);opacity:1;pointer-events:auto}
.dm-wrap.widget .dm-bg{opacity:1}
.dm-bg{position:absolute;inset:6% 0;border-radius:26px;background:radial-gradient(120% 90% at 70% 0%,#2e5bd8,#0d1a4a 55%,#050816);opacity:0;transition:opacity .8s}
.dm-note{text-align:center;color:var(--muted);font-size:13.5px;margin-top:14px}
@media (max-width:900px){.dm{grid-template-columns:minmax(0,1fr);height:620px}.dm .wm-side{display:none}.dm .dm-main{grid-column:1}.dm-view{top:46px}.dm-bar{grid-column:1;flex-wrap:wrap}.dm-bar .vol{display:none}.dm-bar .who{width:auto;flex:1}.dm-grid2{grid-template-columns:1fr}.dm-mtabs{display:flex!important}}
.dm-mtabs{display:none;gap:6px;overflow:auto;padding:10px 14px 0;scrollbar-width:none}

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
.ft-keys{display:flex;gap:10px;align-items:center;justify-content:center}
.ft-keys kbd{min-width:62px;height:58px;padding:0 14px;border-radius:12px;background:linear-gradient(#1b2238,#10152a);border:1px solid rgba(255,255,255,.14);border-bottom-width:4px;display:grid;place-items:center;font:700 16px/1 var(--font,system-ui);color:var(--text);cursor:pointer;transition:transform .1s,border-bottom-width .1s}
.ft-keys kbd:active,.ft-keys kbd.down{transform:translateY(3px);border-bottom-width:1px}
.ft-keys b{color:var(--muted)}
.ft-screen{width:min(330px,100%);height:150px;margin-top:22px;border-radius:14px;border:1px solid var(--line);position:relative;overflow:hidden;background:#05070f;transition:background .3s}
.ft-screen .wm-np{position:absolute;inset:12px;transition:opacity .25s,transform .3s}
.ft-screen.hidden{background:#fff}.ft-screen.hidden .wm-np{opacity:0;transform:scale(.95)}
.ft-screen .msg{position:absolute;inset:0;display:grid;place-items:center;color:#334;font-weight:700;font-size:13px;opacity:0;transition:opacity .3s}.ft-screen.hidden .msg{opacity:1}
.ft-cine{width:min(380px,100%);aspect-ratio:16/9;border-radius:14px;position:relative;overflow:hidden;background:linear-gradient(135deg,#1d2b64,#f8cdda)}
.ft-cine .bar{position:absolute;left:12px;right:12px;bottom:12px;display:flex;align-items:center;gap:10px;color:#fff;font-size:12px;font-weight:700}
.ft-cine .boost{position:absolute;right:12px;top:12px;padding:6px 10px;border-radius:999px;background:rgba(0,0,0,.45);color:#fff;font-size:12px;font-weight:800}
.ft-cine .play{position:absolute;inset:0;display:grid;place-items:center}.ft-cine .play span{width:62px;height:62px;border-radius:50%;background:rgba(255,255,255,.9);display:grid;place-items:center;color:#111}
.ft-vid{display:flex;gap:10px;align-items:center;margin-top:18px;justify-content:center;color:var(--muted);font-size:13px}
.ft-big .bh{width:120px;height:120px}
.ft-big .lg{margin-top:44px;font-size:34px;font-weight:800;letter-spacing:-.02em}.ft-big .lg i{font-style:normal;font-size:.4em;color:var(--sa)}
.s-extra{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
.s-card{padding:22px;border-radius:calc(18px*var(--rk));transition:transform .3s,border-color .3s}.s-card:hover{transform:translateY(-4px);border-color:color-mix(in srgb,var(--sa) 40%,var(--line))}
.s-card .ci{width:46px;height:46px;border-radius:13px;display:grid;place-items:center;background:color-mix(in srgb,var(--sa) 14%,transparent);color:var(--sa);margin-bottom:14px}
.s-card h3{font-size:17px;margin-bottom:6px}.s-card p{font-size:14.5px;line-height:1.55}
.s-final{text-align:center}.s-final .s-cta{animation:none}
.s-foot{padding:30px 20px 50px;text-align:center;display:grid;gap:8px;justify-items:center}
.s-foot-brand{display:flex;align-items:center;gap:10px}.s-foot-brand img{width:30px;height:30px;border-radius:8px}.s-foot-brand .brand{font-size:19px}
.s-foot p{color:var(--muted);font-size:13.5px}.s-foot a{color:var(--sa);font-weight:700}
/* download page */
.s-dl{max-width:1000px;margin:0 auto;padding:34px clamp(18px,4vw,40px) 90px;animation:sUp .7s cubic-bezier(.2,.8,.2,1) both}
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
.s-plat .btn{margin-top:auto;width:100%;white-space:nowrap}
.s-plat.main .btn{width:auto;align-self:flex-start;min-width:260px;margin-top:14px}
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
    <nav class="s-links"><button data-sgo="s-story">How it works</button><button data-sgo="s-demo">Try it</button><button data-sgo="s-features">Features</button>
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
        <div class="s-cta"><button class="btn primary" data-sdl>${ic('download', 18)}Download Wave</button><button class="btn ghost" data-sgo="s-demo">${ic('play', 16)}Try the demo</button><a class="btn ghost" href="${DISCORD}" target="_blank" rel="noopener noreferrer">${DC_ICON.replace('<svg', '<svg width="18" height="18"')}Join the Discord</a></div>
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

    <section class="s-sec" id="s-demo">
      <div class="s-center rv"><p class="s-kicker">Try it</p><h2>Click around. It's live.</h2><p>This is Wave, running right here. Open playlists, play songs, change the colours, switch to widget mode. (Adding your own songs needs the app.)</p></div>
      <div class="dm-wrap rv" id="dmWrap">
        <div class="dm-bg"></div>
        <div class="wm dm" id="dm">
          <div class="wm-side"><div class="wm-brand">Wave<i>.mp4</i></div>
            ${[['home', 'Home', 'home'], ['list', 'Playlists', 'pls'], ['film', 'Cinema', 'cine'], ['gear', 'Settings', 'set']].map(([i, n, v]) => `<button class="wm-tab${v === 'home' ? ' on' : ''}" data-dt="${v}">${ic(i, 17)}${n}</button>`).join('')}
          </div>
          <div class="wm-main dm-main">
            <div class="dm-mtabs">${[['Home', 'home'], ['Playlists', 'pls'], ['Cinema', 'cine'], ['Settings', 'set']].map(([n, v]) => `<button class="wm-btn${v === 'home' ? ' pri' : ''}" data-dt="${v}">${n}</button>`).join('')}</div>
            <div class="dm-view on" data-dv="home"></div>
            <div class="dm-view" data-dv="pls"></div>
            <div class="dm-view" data-dv="cine"></div>
            <div class="dm-view" data-dv="set"></div>
          </div>
          <div class="dm-bar" id="dmBar"></div>
          <div class="dm-toast" id="dmToast"></div>
          <div class="dm-boot" id="dmBoot"><span class="bh"><i class="lz"></i><i class="lz b"></i><i class="d"></i><i class="h"></i><i class="f"></i></span><span class="lg">Wave<i>.mp4</i></span></div>
        </div>
        <div class="dm-wg"><div id="dmWg"></div><button class="wm-btn dm-wgback" data-dm="full">${ic('expand', 14)}Back to the full player</button></div>
      </div>
      <p class="dm-note rv">Nothing here plays sound or uploads anything — it's a preview of the real app.</p>
    </section>

    <section class="s-sec" id="s-features">
      <div class="s-center rv"><p class="s-kicker">Why Wave</p><h2>The stuff you won't find anywhere else</h2></div>
      <div class="ft">
        <div class="rv fl"><p class="s-kicker">Start-up</p><h2>A black hole every time it opens</h2><p>Wave opens with its own black hole animation — or yours. Upload any video, trim it inside Wave, and add your own start-up sound.</p><ul>${tick('Your video, any length, cut in a built-in editor')}${tick('Your own sound, and Wave opens when it ends')}${tick('Plays even when Wave starts with your PC')}</ul></div>
        <div class="ft-vis rv fr ft-big"><div style="display:grid;place-items:center"><span class="bh"><i class="lz"></i><i class="lz b"></i><i class="d"></i><i class="h"></i><i class="f"></i></span><span class="lg">Wave<i>.mp4</i></span></div></div>
      </div>
      <div class="ft flip">
        <div class="rv fr"><p class="s-kicker">Widget mode</p><h2>A player that floats over everything</h2><p>Press one key and Wave shrinks into a small player that stays on top — perfect while gaming. Shuffle, repeat, volume, the song bar, your playlists: all there.</p><ul>${tick('Drag it anywhere, it remembers the spot')}${tick('Keyboard shortcuts work in it too')}${tick('Can open as a widget when your PC starts')}</ul></div>
        <div class="ft-vis rv fl">${widgetHTML('ftWg', SONGS[0], true)}</div>
      </div>
      <div class="ft">
        <div class="rv fl"><p class="s-kicker">Any file</p><h2>Plays the files other players won't</h2><p>MP3, M4A, WAV, FLAC and OGG play straight away. Everything else — WMA, AIFF, AVI, MKV, movies with Dolby or DTS sound — the Windows app converts by itself. Your original file is never touched.</p></div>
        <div class="ft-vis rv fr"><div class="ft-files" id="ftFiles">${[['Old mix.wma', 'WMA'], ['Studio take.aiff', 'AIFF'], ['Concert.mkv', 'MKV · Dolby'], ['Home video.avi', 'AVI'], ['Lossless.flac', 'FLAC']].map(([n, x]) => `<div class="ft-file">${ic('music', 18)}<span>${n}</span><span class="x" data-x="${x}">${x}</span></div>`).join('')}</div></div>
      </div>
      <div class="ft flip">
        <div class="rv fr"><p class="s-kicker">Make it yours</p><h2>Change literally everything</h2><p>Colours, the background, dozens of fonts or your own font file, your own mouse pointer with sparkles — or your own picture trailing behind it. Rename the tabs, move things around, give every shortcut its own sound.</p><p style="margin-top:10px">Go on, try it — it changes this page.</p></div>
        <div class="ft-vis rv fl" id="ftOwn"><canvas class="ft-spark" id="ftSpark"></canvas><div class="ft-own"><h3>Pick a colour</h3><p>Move your mouse around in here too.</p>
          <div class="ft-sw">${[['#5ee7ff', '#7b5cff'], ['#ff5fa2', '#ffb35c'], ['#3ddc84', '#16a3ff'], ['#ffd34d', '#ff6b4a'], ['#b48cff', '#5ee7ff'], ['#ffffff', '#9aa4c2']].map(([a, b], i) => `<button data-acc="${a}" data-acc2="${b}" class="${i ? '' : 'on'}" style="background:linear-gradient(135deg,${a},${b})" aria-label="Use this colour"></button>`).join('')}</div>
          <div class="ft-fonts">${[['Standard', ''], ['Rounded', '"Arial Rounded MT Bold","Nunito","Varela Round",sans-serif'], ['Serif', 'Georgia,"Times New Roman",serif'], ['Mono', 'ui-monospace,Consolas,Menlo,monospace']].map(([n, f], i) => `<button data-font="${esc(f)}" class="${i ? '' : 'on'}" style="font-family:${f ? f.replace(/"/g, "'") : 'inherit'}">${n}</button>`).join('')}</div></div></div>
      </div>
      <div class="ft">
        <div class="rv fl"><p class="s-kicker">Panic keys</p><h2>Someone walks in? One key.</h2><p>Ctrl + Alt + P pauses everything and hides Wave instantly — even from inside a game. Press it again and it's back. There's a panic mute too.</p><p style="margin-top:10px">Try it: click the keys, or press Ctrl + Alt + P.</p></div>
        <div class="ft-vis rv fr"><div style="display:grid;justify-items:center"><div class="ft-keys" id="ftKeys"><kbd>Ctrl</kbd><b>+</b><kbd>Alt</kbd><b>+</b><kbd>P</kbd></div>
          <div class="ft-screen" id="ftScreen"><div class="wm-np"><div class="top">${art(SONGS[2], 40)}<span class="m"><span class="now">NOW PLAYING</span><b>${esc(SONGS[2].t)}</b><small>${esc(SONGS[2].a)}</small></span></div><div class="tl"><span>1:02</span><span class="wm-sl"><i class="f" style="width:28%"></i><i class="k" style="left:28%"></i></span><span>${fmt(SONGS[2].d)}</span></div></div><span class="msg">Hidden. Press it again to come back.</span></div></div></div>
      </div>
      <div class="ft flip">
        <div class="rv fr"><p class="s-kicker">Cinema</p><h2>Your movies, with the sound turned up</h2><p>Drop in your own videos and watch them right in Wave — with a progress bar, repeat, a sleep timer, and a volume boost up to 200% for quiet movies.</p></div>
        <div class="ft-vis rv fl"><div class="ft-cine"><span class="boost">${ic('vol', 13)} 200%</span><span class="play"><span>${ic('play', 26)}</span></span><div class="bar"><span>48:10</span><span class="wm-sl" style="pointer-events:none"><i class="f" style="width:42%;background:#fff"></i><i class="k" style="left:42%"></i></span><span>1:54:00</span></div></div></div>
      </div>
      <div class="s-center rv" style="margin-top:20px"><h2 style="font-size:clamp(26px,3vw,36px)">And a lot more</h2></div>
      <div class="s-extra" id="sGrid">${[
        ['rows', 'Setlist mode', 'Line songs up in any order for tonight without touching your playlists.'],
        ['edit', 'Trim like an editor', 'Cut the intro, the outro or any part in the middle of a song.'],
        ['key', 'Your own key sounds', 'Give every keyboard shortcut its own sound — a click, a beat, a voice.'],
        ['chart', 'Usage & streaks', 'See how much you listen and keep your login streak going.'],
        ['grid', 'Your layout', 'Move and resize things on Home, reorder and rename the tabs.'],
        ['download', 'Updates itself', 'New features arrive on their own — no reinstalling.']
      ].map(([i, t, p], n) => `<div class="s-card glass rv" style="--d:${(n % 3) * .08}s"><span class="ci">${ic(i, 22)}</span><h3>${t}</h3><p>${p}</p></div>`).join('')}</div>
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
  const hole = document.getElementById('holeSpotI'); if (hole) hole.remove();
  root.classList.add('site'); root.innerHTML = markup();
  const slot = $('#sHoleSlot'); const h = hole || document.createElement('div'); h.id = 'holeSpotI'; h.className = 'hole s-hole'; slot.replaceWith(h);
  reveal(); story(); demo(); toys();
  root.addEventListener('scroll', onScroll, { passive: true });
  root.addEventListener('click', onClick);
  addEventListener('hashchange', route); addEventListener('popstate', route);
  addEventListener('resize', onScroll);
}
// fades in every time something comes into view — scrolling down or back up
let io = null;
function reveal(){
  if (!('IntersectionObserver' in window)) { $$('.rv', root).forEach(e => e.classList.add('in')); return; }
  io = new IntersectionObserver(es => es.forEach(en => en.target.classList.toggle('in', en.isIntersecting)), { root, threshold: .16 });
  $$('.rv', root).forEach(e => io.observe(e));
}
let ticking = false;
function onScroll(){ if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; const y = root.scrollTop, hi = $('#sHeroIn'); $('#sNav').classList.toggle('solid', y > 24); if (hi && !$('#siteHome').hidden) { const k = Math.min(1, y / 560); hi.style.transform = y ? `translateY(${(y * .28).toFixed(1)}px)` : ''; hi.style.opacity = (1 - k * .92).toFixed(3); } storyFrame(); }); }
function onClick(e){
  if (e.target.closest('[data-sdl]')) { e.preventDefault(); if (location.hash !== '#download') location.hash = 'download'; else view('download'); return; }
  const g = e.target.closest('[data-sgo]'); if (!g) return; const t = g.dataset.sgo;
  if (t === 'home') { home(); view('home'); root.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  if (!$('#siteDL').hidden) { home(); view('home'); }
  const el = document.getElementById(t); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
const home = () => { if (location.hash) history.pushState(null, '', location.pathname + location.search); };
function route(){ if (root.classList.contains('on')) view(location.hash === '#download' ? 'download' : 'home'); }
function view(v, quiet){
  const dl = v === 'download';
  $('#siteHome').hidden = dl; $('#siteDL').hidden = !dl;
  if (dl) plats();
  if (!quiet || dl) root.scrollTop = 0;
  onScroll();
}
function plats(){
  const ph = A.phone(), d = A.desktop();
  if (d === null) A.findDesktop(() => { if (!$('#siteDL').hidden) plats(); });
  const exe = d ? d.exe || d.page : '';
  const win = ph ? `<p class="inst-note">Open this page on a Windows computer to download it.</p>`
    : exe ? `<a class="btn primary" id="instDL" href="${esc(exe)}" ${d.page && exe === d.page ? 'target="_blank" rel="noopener"' : ''}>${ic('download', 18)}Download for Windows</a><p class="inst-note">Open the file you downloaded to install Wave. If Windows shows “Windows protected your PC”, click <b>More info</b> → <b>Run anyway</b>.</p>`
    : d === null ? `<button class="btn primary" disabled>Looking for the download…</button>`
    : `<a class="btn primary" href="https://github.com/${A.REPO}/releases/tag/desktop" target="_blank" rel="noopener">${ic('download', 18)}Open the download page</a>`;
  const card = (cls, icn, name, sub, body, dl) => `<div class="s-plat glass ${cls}" style="--d:${dl}s"><span class="pi">${icn}</span><h3>${name}</h3><small>${sub}</small>${body}</div>`;
  const soon = '<button class="btn ghost" disabled>Coming soon</button>';
  $('#sPlats').innerHTML = card('main', ic('pc', 26), 'Windows', `Windows 10 and 11 · Release ${A.RELEASE}`, win, 0)
    + card('off', ic('pc', 26), 'Mac', 'Coming soon', soon, .08) + card('off', ic('pc', 26), 'Linux', 'Coming soon', soon, .16)
    + card('off', ic('phone', 26), 'iPhone & Android', 'Not yet — Wave is on PC only right now', '<button class="btn ghost" disabled>Not available</button>', .24);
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

/* ---------- the demo: a Wave you can click around in ---------- */
const D = { list: PLS[0].s.slice(), i: 0, playing: false, t: 0, vol: 70, shuffle: false, repeat: 'all', view: 'home', pl: null, timer: 0, wg: false };
const cur = () => SONGS[D.list[D.i]];
function demo(){
  const w = $('#dmWrap');
  w.addEventListener('click', demoClick);
  slider($('#dmBar'), 'seek', f => { D.t = f * cur().d; paintBar(true); });
  slider($('#dmBar'), 'vol', f => { D.vol = Math.round(f * 100); paintBar(true); });
  slider($('#dmWg'), 'seek', f => { D.t = f * cur().d; paintBar(true); });
  slider($('#dmWg'), 'vol', f => { D.vol = Math.round(f * 100); paintBar(true); });
  views(); paintBar(); setInterval(tickDemo, 250);
}
function slider(host, name, set){
  let drag = false;
  const at = (el, e) => { const b = el.getBoundingClientRect(); return clamp((e.clientX - b.left) / b.width, 0, 1); };
  host.addEventListener('pointerdown', e => { const el = e.target.closest(`[data-s="${name}"],[data-w="${name}"]`); if (!el) return; drag = el; el.setPointerCapture(e.pointerId); set(at(el, e)); e.preventDefault(); });
  host.addEventListener('pointermove', e => { if (drag) set(at(drag, e)); });
  host.addEventListener('pointerup', () => { drag = false; });
}
function tickDemo(){
  if (!D.playing) return;
  D.t += .25;
  if (D.t >= cur().d) { if (D.repeat === 'one') D.t = 0; else if (D.i < D.list.length - 1 || D.repeat === 'all') next(); else { D.playing = false; D.t = cur().d; } }
  paintBar(true);
}
function next(){ D.i = D.shuffle ? (D.i + 1 + Math.floor(Math.random() * (D.list.length - 1))) % D.list.length : (D.i + 1) % D.list.length; D.t = 0; paintAll(); }
function prev(){ if (D.t > 3) D.t = 0; else D.i = (D.i - 1 + D.list.length) % D.list.length, D.t = 0; paintAll(); }
function play(list, i){ D.list = list.slice(); D.i = i; D.t = 0; D.playing = true; paintAll(); }
function paintAll(){ paintBar(); paintLists(); }
let toastT = 0;
function toast(msg){ const t = $('#dmToast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
function greet(){ const h = new Date().getHours(); return h >= 22 || h < 4 ? 'Up late?' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }
function rowsHTML(list, ctx){ return list.map((n, i) => { const s = SONGS[n]; const isCur = SONGS[D.list[D.i]] === s && D.list.join() === list.join(); return `<div class="wm-row${isCur ? ' cur' : ''}${isCur && D.playing ? ' playing' : ''}" data-play="${ctx}:${i}">${art(s)}<span class="m"><b>${esc(s.t)}</b><small>${esc(s.a)}</small></span>${eq}<span class="tm">${fmt(s.d)}</span></div>`; }).join(''); }
const ALL = SONGS.map((s, i) => i);
function views(){
  const v = $$('#dm .dm-view');
  v[0].innerHTML = `<div class="dm-greet">${greet()}</div><p class="dm-sub">${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
    <div class="dm-grid2"><div class="dm-card"><h5>Your songs <button class="wm-btn" data-dm="add">${ic('upload', 14)}Add songs</button></h5><div class="dm-list" data-list="all">${rowsHTML(ALL.slice(0, 6), 'all')}</div></div>
    <div style="display:grid;gap:12px;align-content:start"><div class="dm-card"><h5>Milestones</h5><div class="dm-pills"><span class="on">3-day streak</span><span>50 songs played</span><span class="on">10 hours</span><span>First playlist</span></div></div>
    <div class="dm-card"><h5>Release ${esc(A.RELEASE)}</h5><p style="color:rgba(238,242,255,.6);font-size:12.5px;line-height:1.5">Widget mode, panic keys, your own start-up, pointer and fonts.</p></div></div></div>`;
  v[2].innerHTML = `<h4 style="font-size:24px;margin-bottom:12px">Cinema</h4><div class="dm-movies">${[['Summer trip.mp4', '#ff9966,#ff5e62'], ['Concert.mkv', '#4568dc,#b06ab3'], ['Movie night.mp4', '#0f2027,#2c5364'], ['Birthday.mov', '#f7971e,#ffd200']].map(([n, g]) => `<button class="dm-movie" data-dm="movie" style="background:linear-gradient(135deg,${g})"><span>${n}</span></button>`).join('')}</div>`;
  v[3].innerHTML = `<h4 style="font-size:24px;margin-bottom:12px">Settings</h4><div class="dm-set">
    <div class="dm-card row"><span><b>Accent colour</b></span><span class="dm-sw">${['#5ee7ff', '#ff5fa2', '#3ddc84', '#ffd34d', '#b48cff'].map((c, i) => `<button data-dacc="${c}" class="${i ? '' : 'on'}" style="background:${c}" aria-label="Accent colour"></button>`).join('')}</span></div>
    <div class="dm-card row"><span><b>Font</b></span><span class="dm-seg">${[['Standard', ''], ['Rounded', '"Arial Rounded MT Bold","Nunito",sans-serif'], ['Serif', 'Georgia,serif'], ['Mono', 'ui-monospace,Consolas,monospace']].map(([n, f], i) => `<button data-dfont="${esc(f)}" class="${i ? '' : 'on'}">${n}</button>`).join('')}</span></div>
    <div class="dm-card row"><span><b>Start-up animation</b><br><small style="color:rgba(238,242,255,.55)">The black hole, or your own video</small></span><button class="wm-btn pri" data-dm="boot">${ic('play', 14)}Watch it</button></div>
    <div class="dm-card row"><span><b>Widget mode</b><br><small style="color:rgba(238,242,255,.55)">A small player on top of everything</small></span><button class="wm-btn pri" data-dm="widget">${ic('mini', 14)}Switch</button></div>
    <div class="dm-card row"><span><b>Panic key</b><br><small style="color:rgba(238,242,255,.55)">Hides Wave in one press</small></span><span class="wm-btn" style="pointer-events:none">Ctrl + Alt + P</span></div></div>`;
  plsView();
}
function plsView(){
  const v = $$('#dm .dm-view')[1];
  if (D.pl === null) v.innerHTML = `<h4 style="font-size:24px;margin-bottom:12px">Playlists</h4><div class="dm-pls">${PLS.map((p, i) => `<button class="dm-pl" data-dm="pl" data-i="${i}"><span class="cov" style="background:linear-gradient(135deg,${p.c[0]},${p.c[1]})">${ic('music', 28)}</span><b>${esc(p.n)}</b><small>${p.s.length} songs</small></button>`).join('')}</div>`;
  else { const p = PLS[D.pl], mins = Math.round(p.s.reduce((a, n) => a + SONGS[n].d, 0) / 60), on = D.list.join() === p.s.join() && D.playing;
    v.innerHTML = `<button class="wm-btn" data-dm="back" style="margin-bottom:12px">${ic('back', 14)}All playlists</button><div class="dm-plh"><span class="cov" style="background:linear-gradient(135deg,${p.c[0]},${p.c[1]})">${ic('music', 34)}</span><div><small>PLAYLIST</small><h4>${esc(p.n)}</h4><span style="color:rgba(238,242,255,.55)">${p.s.length} songs · ${mins} min</span>
      <div class="btns"><button class="wm-btn pri" data-dm="plplay">${ic(on ? 'pause' : 'play', 14)}${on ? 'Playing' : 'Play'}</button><button class="wm-btn${D.shuffle ? ' pri' : ''}" data-dm="shuf">${ic('shuffle', 14)}Shuffle</button><button class="wm-btn" data-dm="add">${ic('plus', 14)}Add songs</button></div></div></div>
      <div class="dm-list">${rowsHTML(p.s, 'pl' + D.pl)}</div>`; }
}
function paintLists(){
  const all = $('#dm [data-list="all"]'); if (all) all.innerHTML = rowsHTML(ALL.slice(0, 6), 'all');
  if ($$('#dm .dm-view')[1].classList.contains('on')) plsView();
}
function paintBar(fromTick){
  const s = cur(), f = clamp(D.t / s.d, 0, 1), bar = $('#dmBar');
  if (!fromTick || !bar.firstChild) bar.innerHTML = `<div class="who">${art(s, 40)}<span class="m"><b>${esc(s.t)}</b><small>${esc(s.a)}</small></span></div>
    <div class="mid"><div class="ctl"><button class="wm-ib${D.shuffle ? ' on' : ''}" data-dm="shuf">${ic('shuffle', 17)}</button><button class="wm-ib" data-dm="prev">${ic('prev', 18)}</button><button class="wm-ib big" data-dm="toggle">${ic(D.playing ? 'pause' : 'play', 20)}</button><button class="wm-ib" data-dm="next">${ic('next', 18)}</button><button class="wm-ib${D.repeat !== 'off' ? ' on' : ''}" data-dm="rep" style="position:relative">${ic('repeat', 17)}${D.repeat === 'one' ? '<b style="position:absolute;right:5px;bottom:4px;font-size:8px">1</b>' : ''}</button></div>
    <div class="tl"><span data-v="tc">${fmt(D.t)}</span><span class="wm-sl" data-s="seek"><i class="f"></i><i class="k"></i></span><span>${fmt(s.d)}</span></div></div>
    <div class="vol"><button class="wm-ib" data-dm="mute">${ic(D.vol ? 'vol' : 'mute', 17)}</button><span class="wm-sl" data-s="vol"><i class="f"></i><i class="k"></i></span><button class="wm-ib" data-dm="widget">${ic('mini', 17)}</button></div>`;
  const put = (el, v) => { if (!el) return; el.querySelector('.f').style.width = v * 100 + '%'; el.querySelector('.k').style.left = v * 100 + '%'; };
  put(bar.querySelector('[data-s="seek"]'), f); put(bar.querySelector('[data-s="vol"]'), D.vol / 100); const tc = bar.querySelector('[data-v="tc"]'); if (tc) tc.textContent = fmt(D.t);
  // the widget copy
  const wg = $('#dmWg');
  if (!fromTick || !wg.firstChild) { wg.innerHTML = widgetHTML('', s, D.playing); const sh = wg.querySelector('[data-w="shuf"]'); sh.classList.toggle('on', D.shuffle); wg.querySelector('[data-w="rep"]').classList.toggle('on', D.repeat !== 'off'); }
  put(wg.querySelector('[data-w="seek"]'), f); put(wg.querySelector('[data-w="vol"]'), D.vol / 100); wg.querySelector('[data-w="tc"]').textContent = fmt(D.t);
}
function demoClick(e){
  const r = e.target.closest('[data-play]');
  if (r) { const [ctx, i] = r.dataset.play.split(':'), list = ctx === 'all' ? ALL.slice(0, 6) : PLS[+ctx.slice(2)].s; if (D.list.join() === list.join() && D.i === +i) { D.playing = !D.playing; paintAll(); } else play(list, +i); return; }
  const t = e.target.closest('[data-dt]');
  if (t) { D.view = t.dataset.dt; $$('#dm [data-dt]').forEach(b => { b.classList.toggle('on', b.dataset.dt === D.view); if (b.classList.contains('wm-btn')) b.classList.toggle('pri', b.dataset.dt === D.view); }); $$('#dm .dm-view').forEach(v => v.classList.toggle('on', v.dataset.dv === D.view)); if (D.view === 'pls') plsView(); return; }
  const ac = e.target.closest('[data-dacc]'); if (ac) { $('#dmWrap').style.setProperty('--sa', ac.dataset.dacc); $$('#dm [data-dacc]').forEach(b => b.classList.toggle('on', b === ac)); return; }
  const fo = e.target.closest('[data-dfont]'); if (fo) { $('#dmWrap').style.fontFamily = fo.dataset.dfont || ''; $$('#dm [data-dfont]').forEach(b => b.classList.toggle('on', b === fo)); return; }
  const w = e.target.closest('[data-w]');
  if (w) { const k = w.dataset.w; if (k === 'play') { D.playing = !D.playing; paintAll(); } else if (k === 'next') next(); else if (k === 'prev') prev(); else if (k === 'shuf') { D.shuffle = !D.shuffle; paintAll(); } else if (k === 'rep') { D.repeat = { all: 'one', one: 'off', off: 'all' }[D.repeat]; paintAll(); } else if (k === 'full' || k === 'list') { $('#dmWrap').classList.remove('widget'); } return; }
  const b = e.target.closest('[data-dm]'); if (!b) return;
  switch (b.dataset.dm) {
    case 'toggle': D.playing = !D.playing; paintAll(); break;
    case 'next': next(); break;
    case 'prev': prev(); break;
    case 'shuf': D.shuffle = !D.shuffle; paintAll(); break;
    case 'rep': D.repeat = { all: 'one', one: 'off', off: 'all' }[D.repeat]; paintAll(); toast(D.repeat === 'one' ? 'Repeat this song' : D.repeat === 'all' ? 'Repeat the playlist' : 'Repeat off'); break;
    case 'mute': D.vol = D.vol ? 0 : 70; paintBar(); break;
    case 'add': toast('In the app, drop your songs here — the demo can’t add any'); break;
    case 'movie': toast('In the app, your video plays right here'); break;
    case 'pl': D.pl = +b.dataset.i; plsView(); break;
    case 'back': D.pl = null; plsView(); break;
    case 'plplay': { const p = PLS[D.pl]; if (D.list.join() === p.s.join()) { D.playing = !D.playing; paintAll(); } else play(p.s, 0); break; }
    case 'widget': $('#dmWrap').classList.add('widget'); break;
    case 'full': $('#dmWrap').classList.remove('widget'); break;
    case 'boot': { const bt = $('#dmBoot'); bt.classList.add('on'); setTimeout(() => bt.classList.remove('on'), 3200); break; }
  }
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
  $('#ftKeys').addEventListener('click', e => { if (e.target.closest('kbd')) panic(); });
  addEventListener('keydown', e => { if (!root.classList.contains('on') || !(e.ctrlKey && e.altKey && e.code === 'KeyP')) return; e.preventDefault(); panic(); });
  // the widget in the features plays along
  let wt = 74; setInterval(() => { const w = $('#ftWg'); if (!w || !w.closest('.rv').classList.contains('in')) return; wt = (wt + 1) % SONGS[0].d; const f = wt / SONGS[0].d; w.querySelector('[data-w="seek"] .f').style.width = f * 100 + '%'; w.querySelector('[data-w="seek"] .k').style.left = f * 100 + '%'; w.querySelector('[data-w="tc"]').textContent = fmt(wt); }, 1000);
}

window.WaveSiteRender = () => { if (!built) build(); $('#sPhonePill').hidden = !A.phone(); view(location.hash === '#download' ? 'download' : 'home', true); };
window.WaveSiteRender();
})();
