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

/* the widget card's stand-in (a placeholder: no real song, no real cover — and nothing is looked up online) */
const SONGS = [{ t: 'Your song', a: 'Your artist', d: 200, c: ['#5ee7ff', '#7b5cff'] }];
const art = (s, sz = 34) => `<span class="wm-art" style="width:${sz}px;height:${sz}px;background:linear-gradient(135deg,${s.c[0]},${s.c[1]})">${ic('music', Math.round(sz * .46))}</span>`;
const eq = '<span class="wm-eq"><i></i><i></i><i></i></span>';

/* =========================== look =========================== */
const CSS = `
#install.site.on{display:block}
#install.site{overflow-y:auto;overflow-x:hidden;--sa:var(--accent);--sa2:var(--accent2);--nb:rgba(255,255,255,.045);--nl:rgba(255,255,255,.09);--nt:#eef2ff;--nm:#98a2bf}
#install.site *{-webkit-user-select:none;user-select:none}
#siteHome{overflow-x:clip;color:var(--nt)}
html.siteon,html.siteon body{height:100%;overflow:hidden;overscroll-behavior:none}
html.siteon body{position:fixed;left:0;top:0;right:0;bottom:0;width:100%}   /* (the page itself can never move: only the website inside it scrolls, and it ends at the footer) */
html.siteon #big{display:none}
#install.site{overscroll-behavior:none;-webkit-overflow-scrolling:touch;touch-action:pan-y}
#install.site a{text-decoration:none}
.rv{opacity:0;transform:translateY(22px);transition:opacity .6s cubic-bezier(.2,.8,.2,1),transform .6s cubic-bezier(.2,.8,.2,1)}
.rv.in{opacity:1;transform:none}
.rv.fl{transform:translateX(-40px)}.rv.fr{transform:translateX(40px)}.rv.fl.in,.rv.fr.in{transform:none}
@media (prefers-reduced-motion:reduce){.rv,.rv.fl,.rv.fr{transform:none!important;transition:opacity .4s}}
/* the bar at the top: logo, the links in a pill, GitHub + download */
.n-nav{position:sticky;top:0;z-index:30;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:16px;padding:14px clamp(16px,4vw,48px);transition:background .3s,box-shadow .3s}
.n-nav.solid{background:rgba(5,7,14,.74);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);box-shadow:0 1px 0 var(--nl)}
.n-logo{justify-self:start;display:flex;align-items:center;gap:10px;background:none;border:0;color:var(--nt);cursor:pointer;padding:0;font:inherit}
.n-logo img{width:34px;height:34px;border-radius:10px;display:block}
.n-logo .brand{font-size:20px}
.n-pill{display:flex;gap:2px;padding:5px;border-radius:999px;background:var(--nb);border:1px solid var(--nl);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
.n-pill button{background:none;border:0;padding:8px 15px;border-radius:999px;color:var(--nm);font:inherit;font-weight:600;font-size:14px;cursor:pointer;transition:color .2s,background .2s}
.n-pill button:hover{color:var(--nt);background:rgba(255,255,255,.06)}
.n-right{justify-self:end;display:flex;gap:8px;align-items:center}
.n-chip{display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 16px;border-radius:13px;background:var(--nb);border:1px solid var(--nl);color:var(--nt);font:inherit;font-weight:700;font-size:14px;cursor:pointer;transition:background .2s,border-color .2s}
.n-chip:hover{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.16)}
.n-chip svg{width:18px;height:18px;flex:none}
.n-chip.sm{height:38px;padding:0 13px;font-size:13.5px;border-radius:11px}
.n-chip .sep{width:1px;height:16px;background:var(--nl)}
@media (max-width:860px){.n-nav{grid-template-columns:auto 1fr}.n-pill{display:none}.n-right .n-gh{display:none}}
/* hero */
.n-hero{position:relative;text-align:center;padding:clamp(54px,10vh,110px) 20px 30px;display:grid;justify-items:center;gap:20px}
.n-hero h1{font-size:clamp(40px,6.6vw,78px);line-height:1.03;letter-spacing:-.04em;font-weight:800;max-width:920px;animation:nUp .8s cubic-bezier(.2,.8,.2,1) both}
.n-hero h1 em{font-style:normal;background:linear-gradient(90deg,var(--sa),var(--sa2));-webkit-background-clip:text;background-clip:text;color:transparent}
.n-hero>p{color:var(--nm);font-size:clamp(16px,1.6vw,19px);max-width:640px;line-height:1.55;animation:nUp .8s .08s cubic-bezier(.2,.8,.2,1) both}
.n-cta{position:relative;z-index:25;display:flex;gap:10px;flex-wrap:wrap;justify-content:center;align-items:center;animation:nUp .8s .16s cubic-bezier(.2,.8,.2,1) both}
.n-small{color:var(--nm);font-size:13px;animation:nUp .8s .22s cubic-bezier(.2,.8,.2,1) both}
@keyframes nUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
/* the split download button: the main part downloads for your computer, the arrow lists the others */
.n-split{position:relative;display:inline-flex;height:50px;border-radius:14px}
.n-split>.n-dl{display:inline-flex;align-items:center;gap:10px;padding:0 20px;border-radius:14px 0 0 14px;background:var(--sa);color:#031018;font-weight:800;font-size:15px;cursor:pointer;border:0;font-family:inherit}
.n-split>.n-dl svg{width:19px;height:19px}
.n-split>.n-more{width:46px;border:0;border-left:1px solid rgba(0,0,0,.2);border-radius:0 14px 14px 0;background:var(--sa);color:#031018;display:grid;place-items:center;cursor:pointer;padding:0}
.n-split>.n-more svg{width:18px;height:18px;transition:transform .2s}
.n-split.open>.n-more svg{transform:rotate(180deg)}
.n-split>.n-dl:hover,.n-split>.n-more:hover{filter:brightness(1.07)}
.n-split.off>.n-dl{background:#2a3146;color:var(--nm);cursor:default}
.n-menu{position:absolute;top:calc(100% + 8px);left:0;min-width:350px;padding:6px;border-radius:16px;background:rgba(13,16,27,.97);border:1px solid var(--nl);box-shadow:0 30px 70px -24px #000;display:none;z-index:40;text-align:left;gap:2px}
.n-split.open .n-menu{display:grid;animation:nUp .18s ease both}
.n-menu .mi{display:flex;align-items:center;gap:12px;padding:7px 12px;border-radius:11px;color:var(--nt);font-size:14px;font-weight:700;cursor:pointer;border:0;background:none;font-family:inherit;text-align:left}
.n-menu .mi:hover{background:rgba(255,255,255,.06)}
.n-menu .mi .pi{width:32px;height:32px;border-radius:10px;display:grid;place-items:center;background:rgba(255,255,255,.05);border:1px solid var(--nl);flex:none}
.n-menu .mi small{display:block;color:var(--nm);font-size:12px;font-weight:500;margin-top:1px}
.n-menu .mi.me{background:color-mix(in srgb,var(--sa) 9%,transparent)}
.n-menu .mi.off{opacity:.45;cursor:default}.n-menu .mi.off:hover{background:none}
.n-menu .mi em{margin-left:auto;white-space:nowrap;font-style:normal;font-size:11px;font-weight:800;color:var(--sa)}
.n-hint{max-width:560px;color:var(--nm);font-size:13px;line-height:1.55;min-height:20px}
.n-hint b{color:var(--nt)}
#nHint{margin:14px auto 0;font-size:14px}
.n-hbox{text-align:left;padding:16px 18px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid var(--nl)}
.n-htitle{display:block;font-size:14.5px;margin-bottom:6px}
.n-hbox ol{margin:0 0 4px;padding-left:20px;display:grid;gap:5px}
.n-hbox code{font:600 12.5px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#e6f3ff}
.n-hbox .n-cmd{margin-top:10px}
.n-alt{margin:10px 0 0;font-size:13px;color:var(--nm)}
.n-alt a{color:var(--nt);font-weight:700}
.n-ios .n-share{display:inline-block;width:15px;height:15px;vertical-align:-2px;margin:0 2px}
.n-ios .n-warn{margin:12px 0 0;padding:10px 12px;border-radius:12px;background:rgba(255,196,87,.08);border:1px solid rgba(255,196,87,.3);color:var(--nt)}
.n-ios .n-side{margin:10px 0 0}
.n-ios a{color:var(--sa);font-weight:700;text-decoration:underline}
.n-phone svg{flex:none}
.n-phone{display:inline-flex;align-items:center;gap:8px;padding:10px 16px;border-radius:999px;background:var(--nb);border:1px solid var(--nl);color:var(--nt);font-size:14px;font-weight:600}
/* how it works, in a panel, in front of the black hole */
.n-shot{position:relative;padding:170px clamp(14px,4vw,48px) 10px;display:grid;justify-items:center}
.n-shot .s-hole{position:absolute;left:50%;top:170px;width:min(62vw,800px);aspect-ratio:2/1;transform:translate(-50%,-50%);pointer-events:none}
.n-shot.ph{padding:0;height:min(84vw,440px)}
.n-shot.ph .s-hole{top:50%;width:min(92vw,560px)}
.n-glow{position:absolute;left:50%;top:50%;width:min(110vw,1400px);height:70%;transform:translate(-50%,-50%);background:radial-gradient(closest-side,color-mix(in srgb,var(--sa2) 30%,transparent),transparent 70%),radial-gradient(closest-side at 30% 60%,color-mix(in srgb,var(--sa) 20%,transparent),transparent 70%);pointer-events:none;opacity:.8}
.n-howbox{position:relative;width:min(1100px,100%);border-radius:26px;border:1px solid rgba(255,255,255,.12);background:rgba(6,8,15,.93);box-shadow:0 50px 140px -40px rgba(0,0,0,.95);padding:clamp(24px,3.6vw,44px) clamp(18px,3vw,36px);display:grid;gap:clamp(22px,3vw,34px)}
.n-howhead{display:grid;justify-items:center;gap:12px;text-align:center}.n-howhead h2{font-size:clamp(26px,3.4vw,40px);letter-spacing:-.03em;line-height:1.1;font-weight:800}
.n-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
.n-steps li{display:grid;gap:8px;align-content:start;padding:4px clamp(14px,2.4vw,30px)}.n-steps li+li{border-left:1px solid var(--nl)}
.n-steps .num{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:16px;color:#031018;background:linear-gradient(135deg,var(--sa),var(--sa2));margin-bottom:4px}
.n-steps h3{font-size:19px;letter-spacing:-.02em;font-weight:750}.n-steps p{color:var(--nm);font-size:15px;line-height:1.55}
@media (max-width:760px){.n-steps{grid-template-columns:minmax(0,1fr);gap:18px}.n-steps li{padding:0;grid-template-columns:auto minmax(0,1fr);column-gap:14px}.n-steps li+li{border-left:0;border-top:1px solid var(--nl);padding-top:18px}.n-steps .num{grid-row:span 2;margin:0}}
/* questions: one line each, the answer opens under it */
.n-faq{max-width:820px;margin:0 auto;display:grid;gap:10px}
.n-q{border:1px solid var(--nl);border-radius:18px;background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(255,255,255,.02));overflow:hidden}
.n-q summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:14px;padding:18px 20px;font-size:16.5px;font-weight:700;letter-spacing:-.01em}
.n-q summary::-webkit-details-marker{display:none}
.n-q summary::after{content:"";flex:none;width:9px;height:9px;margin-right:4px;border-right:2px solid var(--nm);border-bottom:2px solid var(--nm);transform:translateY(-3px) rotate(45deg);transition:transform .2s}
.n-q[open] summary::after{transform:translateY(2px) rotate(-135deg)}
.n-q p{margin:0;padding:0 20px 18px;color:var(--nm);font-size:15px;line-height:1.6}
/* sections */
.n-sec{position:relative;max-width:1160px;margin:0 auto;padding:clamp(80px,13vh,140px) clamp(16px,4vw,40px) 0}
.n-head{text-align:center;display:grid;justify-items:center;gap:14px;margin-bottom:40px}
.n-kick{font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--sa);padding:6px 11px;border-radius:999px;background:color-mix(in srgb,var(--sa) 9%,transparent);border:1px solid color-mix(in srgb,var(--sa) 22%,transparent)}
.n-head h2{font-size:clamp(30px,4.2vw,50px);letter-spacing:-.035em;line-height:1.06;font-weight:800;max-width:780px}
.n-head p{color:var(--nm);max-width:620px;line-height:1.6;font-size:16px}
/* the feature cards */
.n-bento{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:14px}
.n-card{grid-column:span 3;position:relative;border-radius:24px;background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(255,255,255,.02));border:1px solid var(--nl);padding:26px;overflow:hidden;display:grid;gap:8px;align-content:start}
.n-card.w4{grid-column:span 4}.n-card.w2{grid-column:span 2}.n-card.full{grid-column:1/-1}
.n-card .tg{font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace;font-size:11.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--sa)}
.n-card h3{font-size:21px;letter-spacing:-.02em;line-height:1.2}
.n-card>p{color:var(--nm);font-size:14.5px;line-height:1.6}
.n-card .vis{display:grid;place-items:center;min-height:230px;margin-top:12px;position:relative}
.n-card .vis .ft-files,.n-card .vis .wg{margin:0 auto}
.n-card{grid-template-columns:minmax(0,1fr)}.n-card .vis{grid-template-columns:minmax(0,1fr);min-width:0}   /* (a wide demo can never push a card past a narrow phone screen) */
.n-card.full .ft-ownrow{display:grid;grid-template-columns:1fr 1.2fr;gap:30px;align-items:center}
@media (max-width:960px){.n-bento{grid-template-columns:1fr}.n-card,.n-card.w4,.n-card.w2{grid-column:1/-1}.n-card.full .ft-ownrow{grid-template-columns:1fr}}
/* private */
.n-trio{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.n-trio .n-card{grid-column:auto}
.n-trio .big{font-size:clamp(34px,3.6vw,44px);font-weight:800;letter-spacing:-.04em;background:linear-gradient(90deg,var(--sa),var(--sa2));-webkit-background-clip:text;background-clip:text;color:transparent;line-height:1}
@media (max-width:860px){.n-trio{grid-template-columns:1fr}}
/* downloads */
.n-plats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.n-plat{border-radius:22px;background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(255,255,255,.02));border:1px solid var(--nl);padding:22px;display:grid;gap:12px;align-content:start}
.n-plat.me{border-color:color-mix(in srgb,var(--sa) 50%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,var(--sa) 25%,transparent) inset}
.n-plat .hd{display:flex;align-items:center;gap:12px}
.n-plat .hd .pi{width:44px;height:44px;border-radius:13px;display:grid;place-items:center;background:rgba(255,255,255,.05);border:1px solid var(--nl);flex:none}
.n-plat .hd b{font-size:18px;display:block}.n-plat .hd small{color:var(--nm);font-size:13px}
.n-plat .hd em{margin-left:auto;font-style:normal;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--sa);padding:4px 9px;border-radius:999px;background:color-mix(in srgb,var(--sa) 12%,transparent)}
.n-plat ol{margin:0;padding-left:20px;color:var(--nm);font-size:13.5px;line-height:1.6;display:grid;gap:3px}
.n-plat ol b{color:var(--nt)}
.n-plat code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;background:rgba(255,255,255,.07);padding:2px 6px;border-radius:6px;color:var(--nt);-webkit-user-select:all;user-select:all}
.n-btns{display:flex;gap:8px;flex-wrap:wrap}
.n-go{display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 16px;border-radius:12px;background:var(--sa);color:#031018;font-weight:800;font-size:14px;border:0;cursor:pointer;font-family:inherit}
.n-go.alt{background:var(--nb);color:var(--nt);border:1px solid var(--nl)}
.n-go[aria-disabled=true]{background:#232a3d;color:var(--nm);cursor:default;pointer-events:none}
.n-go svg{width:17px;height:17px}
@media (max-width:760px){.n-plats{grid-template-columns:1fr}}
/* the end of the page */
.n-final{text-align:center;display:grid;justify-items:center;gap:18px;padding-bottom:20px}
.n-final h2{font-size:clamp(34px,5vw,60px);letter-spacing:-.04em;font-weight:800;line-height:1.05}
.n-final p{color:var(--nm)}
.n-foot{max-width:1160px;margin:clamp(70px,11vh,120px) auto 0;padding:40px clamp(16px,4vw,40px) 28px;display:grid;grid-template-columns:1.5fr repeat(3,minmax(0,1fr));gap:26px}
.n-foot .about p{color:var(--nm);font-size:14px;line-height:1.55;margin-top:10px;max-width:300px}
.n-foot h4{font-size:13px;margin-bottom:10px;color:var(--nt)}
.n-foot .col button,.n-foot .col a{display:block;background:none;border:0;padding:4px 0;color:var(--nm);font:inherit;font-size:14px;cursor:pointer;text-align:left}
.n-foot .col button:hover,.n-foot .col a:hover{color:var(--nt)}
.n-copy{grid-column:1/-1;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;color:var(--nm);font-size:12.5px;padding-top:20px;}
@media (max-width:760px){.n-foot{grid-template-columns:1fr 1fr}.n-foot .about{grid-column:1/-1}}
@media (max-width:700px){.n-foot{padding-bottom:calc(20px + env(safe-area-inset-bottom,0px))}.n-final{padding-bottom:0}}
/* phones: no see-through blur on the bar (it is redrawn on every scrolled frame) */
@media (max-width:760px){.n-nav.solid{background:rgba(5,7,14,.95);-webkit-backdrop-filter:none;backdrop-filter:none}.n-pill{-webkit-backdrop-filter:none;backdrop-filter:none}}
/* Donate */
.n-chip.n-donate svg{color:#ff6b8e}
@media (max-width:640px){
  .n-shot{padding-top:150px}.n-shot .s-hole{top:150px;width:min(92vw,560px)}
  .n-cta .n-chip{height:40px;padding:0 12px;font-size:13.5px;gap:6px}
}
/* the wide card: words on the left, the picture on the right */
.n-card.row2{grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);column-gap:30px;align-items:center}
.n-card.row2>.tg,.n-card.row2>h3,.n-card.row2>p{grid-column:1}.n-card.row2>.vis{grid-column:2;grid-row:1/span 4;margin-top:0;min-height:200px}
@media (max-width:960px){.n-card.row2{grid-template-columns:1fr}.n-card.row2>.vis{grid-column:1;grid-row:auto;margin-top:12px}}
/* the themes, as small tiles */
.ft-themes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;width:100%;max-width:560px}
.ft-th{position:relative;aspect-ratio:16/11;border-radius:13px;overflow:hidden;border:1px solid rgba(255,255,255,.1);display:grid;align-content:end;padding:8px 10px;font-size:12.5px;font-weight:700;color:#fff;text-shadow:0 1px 6px rgba(0,0,0,.7)}
.ft-th i{position:absolute;left:10px;top:9px;display:flex;gap:4px}.ft-th i b{width:16px;height:5px;border-radius:3px;background:rgba(255,255,255,.75)}.ft-th i b+b{width:9px;opacity:.5}
.ft-th.lt{color:#23254a;text-shadow:none;border-color:rgba(255,255,255,.5)}.ft-th.lt i b{background:rgba(35,37,74,.72)}
.ft-th.own{grid-column:3/-1;min-height:54px;aspect-ratio:auto;border-style:dashed;border-color:rgba(255,255,255,.28);background:rgba(255,255,255,.03);color:var(--nt);text-shadow:none;place-content:center;justify-items:center;gap:4px;text-align:center}
.ft-th.own svg{width:18px;height:18px;color:var(--sa)}
@media (max-width:520px){.ft-themes{grid-template-columns:repeat(2,minmax(0,1fr))}.ft-th.own{grid-column:1/-1}}
/* the small Cinema that the panic key hides */
.mc{position:absolute;inset:0;background:linear-gradient(180deg,#0d0b2b,#3b1d5c 42%,#c2456b 72%,#ff8a5c);transition:opacity .25s,transform .3s}
.mc::after{content:"";position:absolute;left:50%;top:58%;width:46px;height:46px;border-radius:50%;transform:translate(-50%,-50%);background:#ffe2a0;box-shadow:0 0 40px 14px rgba(255,180,110,.45)}
.mc-top{position:absolute;left:12px;top:10px;right:12px;display:flex;justify-content:space-between;font-size:11px;font-weight:700;color:#fff;z-index:1}.mc-top em{font-style:normal;letter-spacing:.14em;font-size:9.5px;opacity:.8}
.mc-bar{position:absolute;left:12px;right:12px;bottom:12px;height:4px;border-radius:2px;background:rgba(255,255,255,.28);z-index:1}.mc-bar i{display:block;width:42%;height:100%;border-radius:2px;background:#fff}
.ft-screen.hidden .mc{opacity:0;transform:scale(.96)}
/* reviews: a row that starts to scroll by itself once there are more reviews than fit */
.n-revs{position:relative;overflow:hidden;margin:0 auto;max-width:100%}
.n-rtrack{display:flex;gap:14px;justify-content:center;width:max-content;min-width:100%}
.n-revs.go .n-rtrack{justify-content:flex-start;animation:nRev var(--rt,40s) linear infinite}
.n-revs.go:hover .n-rtrack{animation-play-state:paused}
.n-revs.go{-webkit-mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}
@keyframes nRev{to{transform:translateX(calc(-50% - 7px))}}
@media (prefers-reduced-motion:reduce){.n-revs.go .n-rtrack{animation:none}.n-revs.go{overflow-x:auto}}
.n-rev{flex:none;width:min(400px,calc(100vw - 32px));border-radius:22px;background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(255,255,255,.02));border:1px solid var(--nl);padding:24px;display:grid;gap:14px;align-content:start;margin:0}
.n-stars{display:flex;gap:3px;color:#ffd34d}.n-stars svg{width:18px;height:18px;fill:currentColor;stroke:none}
.n-rev blockquote{margin:0;font-size:17px;line-height:1.5;font-weight:600;letter-spacing:-.01em}
.n-rev figcaption{display:flex;align-items:center;gap:10px;font-size:14px;font-weight:700}
.n-rev figcaption em{font-style:normal;margin-left:auto;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--sa);padding:4px 9px;border-radius:999px;background:color-mix(in srgb,var(--sa) 12%,transparent)}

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
.wg,.wg *{pointer-events:none!important;cursor:default!important;-webkit-user-select:none;user-select:none}   /* it only shows what the widget looks like */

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
.n-plat.flash{animation:nFlash 1.2s ease}
.n-plat .hd em{white-space:nowrap;flex:none}
.n-plat[hidden],.n-menu .mi[hidden],.n-foot [hidden]{display:none!important}
.n-cmd{display:flex;align-items:center;gap:8px;padding:7px 7px 7px 12px;border-radius:12px;background:rgba(0,0,0,.4);border:1px solid var(--nl);min-width:0}
.n-cmd code{flex:1;min-width:0;font:600 13px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#e6f3ff;white-space:nowrap;overflow-x:auto;scrollbar-width:none}
.n-cmd code::-webkit-scrollbar{display:none}
.n-cmd button{flex:none;height:30px;padding:0 12px;border-radius:9px;background:rgba(255,255,255,.1);border:1px solid var(--nl);color:var(--nt);font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}
.n-cmd button:hover{background:rgba(255,255,255,.16)}
.n-plat[data-plat="mac"]{grid-column:1/-1;display:flex;align-items:center;gap:22px;flex-wrap:wrap}
.n-plat[data-plat="mac"] .hd{margin:0;min-width:220px}
.n-plat[data-plat="mac"] .n-btns{margin:0}
.n-plat[data-plat="mac"] ol{display:none}

@keyframes nFlash{0%,100%{box-shadow:none}30%{box-shadow:0 0 0 2px var(--sa)}}
.ft-ownbox{position:relative}
.n-dl span{white-space:nowrap}
/* phones: the list of downloads is never wider than the screen; a phone turned on its side keeps the page clear of the notch */
@media (max-width:420px){.n-menu{min-width:0;width:min(350px,calc(100vw - 24px));left:50%;margin-left:calc(min(350px,100vw - 24px)/-2)}}
#install.site{padding-left:var(--sal,0px);padding-right:var(--sar,0px)}
.n-nav{padding-top:max(14px,var(--sat,0px))}
.cine-ui{grid-template-columns:minmax(0,1fr)}
.cine-row{min-width:0}.cine-row button{flex:none}.cine-vol{min-width:0}
@media (max-width:360px){.cine-tl{gap:6px;font-size:10.5px}}
`;

/* =========================== page =========================== */
const DC_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.3 5.3A16.6 16.6 0 0 0 15.2 4l-.5 1a15.4 15.4 0 0 0-5.4 0l-.5-1a16.5 16.5 0 0 0-4.1 1.3C2.1 9.2 1.4 13 1.7 16.7a16.7 16.7 0 0 0 5 2.6l1.1-1.7c-.6-.2-1.2-.5-1.7-.9l.4-.3a11.8 11.8 0 0 0 10.2 0l.4.3c-.5.4-1.1.7-1.7.9l1.1 1.7a16.6 16.6 0 0 0 5-2.6c.4-4.3-.7-8-2.2-11.4zM8.9 14.4c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm6.2 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z"/></svg>';
const PTR = '<svg viewBox="0 0 24 24"><path d="M4 2l15 10-7 1.5L8.5 21z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const tabIcons = [['home', 'Home'], ['list', 'Playlists'], ['film', 'Cinema'], ['chart', 'Usage'], ['gear', 'Settings']];
const sideTabs = on => tabIcons.map(([i, n]) => `<span class="wm-tab${n === on ? ' on' : ''}">${ic(i, 17)}${n}</span>`).join('');
// (a picture of the widget, not a working one: nothing in it can be pressed, tabbed to or hovered)
const widgetHTML = (id, s, playing) => `<div class="wg" ${id ? `id="${id}"` : ''} inert aria-hidden="true">
  <div class="top">${art(s, 62)}<div class="m"><b data-w="t">${esc(s.t)}</b><small data-w="a">by ${esc(s.a)}</small>
    <div class="ctl"><button type="button" tabindex="-1" class="wm-ib" data-w="shuf">${ic('shuffle', 16)}</button><button type="button" tabindex="-1" class="wm-ib" data-w="prev">${ic('prev', 16)}</button><button type="button" tabindex="-1" class="wm-ib big" data-w="play">${ic(playing ? 'pause' : 'play', 16)}</button><button type="button" tabindex="-1" class="wm-ib" data-w="next">${ic('next', 16)}</button><button type="button" tabindex="-1" class="wm-ib on" data-w="rep">${ic('repeat', 16)}</button>
    <span class="vol"><span style="display:flex;opacity:.8">${ic('vol', 15)}</span><span class="wm-sl" data-w="vol"><i class="f" style="width:70%"></i><i class="k" style="left:70%"></i></span></span></div></div></div>
  <div class="corner"><button type="button" tabindex="-1" class="wm-ib" data-w="list">${ic('rows', 15)}</button><button type="button" tabindex="-1" class="wm-ib" data-w="full">${ic('expand', 15)}</button></div>
  <div class="seek"><span data-w="tc">1:14</span><span class="wm-sl" data-w="seek"><i class="f" style="width:37%"></i><i class="k" style="left:37%"></i></span><span data-w="td">${fmt(s.d)}</span></div></div>`;

/* =========================== page =========================== */
const GH = `https://github.com/${A.REPO}`;
const CODE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m8 7-5 5 5 5"/><path d="m16 7 5 5-5 5"/><path d="m13.5 4-3 16"/></svg>';
const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
const SVG = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const OS_ICON = {
  win: () => ic('pc', 20), mac: () => ic('pc', 20),
  android: () => SVG('<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>'),
  ios: () => SVG('<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 5h4"/>'),
  appimage: () => SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3"/><path d="M13 15h4"/>'),
  deb: () => SVG('<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>'),
  chromeos: () => SVG('<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>'),
  rpm: () => SVG('<path d="M12 3 4 7v10l8 4 8-4V7z"/><circle cx="12" cy="12" r="3"/>'),
  tar: () => SVG('<path d="M4 7h16v13H4z"/><path d="M4 7l2-3h12l2 3"/><path d="M10 11h4"/>')
};
/* which computer is looking at the page */
const PL = (() => {
  const ua = navigator.userAgent, pf = navigator.platform || '', arm = /aarch64|arm64|armv8|armv7|\barm/i.test(ua + ' ' + pf);
  if (/CrOS/.test(ua)) return { os: 'chromeos', arm };
  if (/Win/i.test(pf) || /Windows/.test(ua)) return { os: 'windows', arm: false };
  if (/Mac/i.test(pf)) return { os: 'mac', arm: false };
  if (/Linux|X11/i.test(pf + ' ' + ua)) return { os: 'linux', arm };
  return { os: 'windows', arm: false };
})();
// Chrome no longer tells in its user agent whether a computer is ARM — every Chromebook says "x86_64" — so ask it the
// proper way (Chrome, Edge). Browsers that can't answer keep the guess above.
const archCheck = (() => {
  try {
    const u = navigator.userAgentData;
    if (u && u.getHighEntropyValues && (PL.os === 'chromeos' || PL.os === 'linux')) return u.getHighEntropyValues(['architecture', 'bitness']).then(v => { if (v && v.architecture) { PL.arm = v.architecture === 'arm'; PL.archKnown = true; } }).catch(() => {});
  } catch (e) {}
  return Promise.resolve();
})();
const OPTS = [
  { id: 'win', name: 'Windows', sub: 'Windows 10 and 11', file: 'exe', btn: 'Download for Windows' },
  { id: 'appimage', name: 'Linux', sub: 'AppImage — runs on almost any Linux', file: 'appimage', btn: 'Download for Linux' },
  { id: 'deb', name: 'Linux (.deb)', sub: 'Ubuntu, Debian, Mint, Pop!_OS, Zorin', file: 'deb', btn: 'Download the .deb' },
  { id: 'rpm', name: 'Linux (.rpm)', sub: 'Fedora, openSUSE, Nobara', file: 'rpm', btn: 'Download the .rpm' },
  { id: 'tar', name: 'Linux (.tar.gz)', sub: 'Any Linux — unpack and run, no installing', file: 'tar', btn: 'Download the .tar.gz' },
  { id: 'chromeos', name: 'ChromeOS', sub: 'Chromebooks, installed with one Terminal command', file: 'deb', btn: 'Download for ChromeOS' },
  { id: 'android', name: 'Android', sub: 'Phones and tablets — Wave.apk', file: 'apk', btn: 'Download for Android' },
  { id: 'ios', name: 'iPhone and iPad', sub: 'Add to Home Screen — or sideload Wave.ipa', file: 'ios', btn: 'Get Wave on iPhone' },
  { id: 'mac', name: 'Mac', sub: 'Coming soon', file: null, btn: 'Coming soon for Mac' }
];
const PLAT = A.platform ? A.platform() : '', IPHONE = PLAT === 'ios', ANDROID = PLAT === 'android';
const MINE = IPHONE ? 'ios' : ANDROID ? 'android' : { windows: 'win', linux: 'appimage', chromeos: 'chromeos', mac: 'mac' }[PL.os] || 'win';
const optOf = id => OPTS.find(o => o.id === id);
// the file for an option: null = still asking GitHub · '' = not there (yet)
// the real file for an option on this kind of PC (no fallback): '' when the release has no such file
function fileUrl(id, arm = PL.arm){
  const d = A.desktop(), o = optOf(id); if (!d || !o || !o.file) return '';
  return ({ exe: d.exe, apk: d.apk, appimage: arm ? d.appimageArm : d.appimage, deb: arm ? d.debArm : d.deb, rpm: arm ? d.rpmArm : d.rpm, tar: arm ? d.tarArm : d.tar })[o.file] || '';
}
// does the release have this download at all? Only those are shown. (While GitHub hasn't answered, or can't be reached, everything stays listed.)
const exists = id => { const d = A.desktop(), o = optOf(id); if (id === 'ios' || !d || !o || !o.file) return true; /* (iPhone: adding Wave to the Home Screen needs no file) */ return !!(fileUrl(id, false) || fileUrl(id, true)); };
// the file for an option: null = still asking GitHub · '' = not there
function urlOf(id, arm = PL.arm){
  const d = A.desktop(), o = optOf(id); if (d === null) return null; if (id === 'android') return d && d.apk || '';   // (the Android app has its own release)
  if (!o.file || !d) return d && d.page ? d.page : '';
  return fileUrl(id, arm) || fileUrl(id, !arm) || d.page || '';
}
const nameOf = u => { try { return decodeURIComponent(String(u).split('/').pop().split('?')[0]); } catch (e) { return ''; } };
// the file names (normal PCs: x64 · ARM: arm64) and the commands that install them
const fileOf = (ext, arm = PL.arm) => `Wave-${arm ? 'arm64' : 'x64'}.${ext}`;
const CMDS = { deb: n => `sudo apt install ./${n}`, chromeos: n => `sudo apt install ./${n}`, rpm: n => `sudo dnf install ./${n}`, tar: n => `tar -xzf ${n}` };
const EXT = { deb: 'deb', chromeos: 'deb', rpm: 'rpm', tar: 'tar.gz' };
const cmdOf = id => { const u = fileUrl(id, PL.arm) || fileUrl(id, !PL.arm); return CMDS[id](u ? nameOf(u) : fileOf(EXT[id])); };   // (the name of the file you actually get)
const cmdHTML = id => CMDS[id] ? `<div class="n-cmd"><code>${esc(cmdOf(id))}</code><button type="button" data-copy="${esc(cmdOf(id))}">Copy</button></div>` : '';
const HINTS = {
  win: 'Open <b>Wave Setup.exe</b>. If Windows says it protected your PC, click <b>More info</b> → <b>Run anyway</b>.',
  appimage: 'Right-click the file → <b>Properties</b> → allow it to run as a program, then double-click it.',
  deb: 'In a terminal in your Downloads folder, run <b>sudo apt install ./</b> and the file name — or open it with your software app.',
  rpm: 'In a terminal in your Downloads folder, run <b>sudo dnf install ./</b> and the file name (openSUSE: <b>sudo zypper install</b>).',
  tar: 'Unpack it, open the folder and run <b>./wave</b>.',
  chromeos: 'In Files, drag it into <b>Linux files</b>, then open the <b>Terminal</b> app and run the command below.',
  android: 'Open <b>Wave.apk</b>. The first time, Android asks to allow installs from your browser — allow it, go back and tap <b>Install</b>.'
};
const STEPS = {
  win: ['Download and open <b>Wave Setup.exe</b>.', 'If Windows says it protected your PC, click <b>More info</b> → <b>Run anyway</b>.', 'Wave opens when it’s installed (if Wave is already open, the installer closes it for you) — and updates itself after that.'],
  appimage: ['Download the AppImage.', 'Right-click it → <b>Properties</b> → turn on <b>Allow executing as program</b> (or run <code>chmod +x Wave-x64.AppImage</code>).', 'Double-click it to open Wave. Nothing happens? Install FUSE 2 (<code>sudo apt install libfuse2t64</code> on Ubuntu 24.04+, <code>libfuse2</code> on older) — or use the .deb.'],
  deb: ['Download the .deb.', 'Open a terminal in your Downloads folder and run the command below (or open the file with your software app).', 'Find Wave with your other apps.'],
  rpm: ['Download the .rpm.', 'Open a terminal in your Downloads folder and run the command below (openSUSE: <code>sudo zypper install</code> instead of <code>sudo dnf install</code>).', 'Find Wave with your other apps.'],
  tar: ['Download it and unpack it (right-click → <b>Extract here</b>, or the command below).', 'Open the folder and run <code>./wave</code> — or double-click <b>wave</b>.', 'Nothing to install: it runs from that folder. Delete the folder to remove it.'],
  chromeos: ['Turn on Linux: <b>Settings → About ChromeOS → Developers → Linux development environment → Set up</b>.', 'Download the .deb for your Chromebook’s chip (this page picks it for you), then in the <b>Files</b> app drag it into <b>Linux files</b>. Not sure which chip? In the <b>Terminal</b>, type <code>dpkg --print-architecture</code>: <b>amd64</b> means Intel or AMD, <b>arm64</b> means ARM.', 'Open the <b>Terminal</b> app, pick <b>penguin</b> (your Linux), and run the command below. Wave then shows up in your launcher with your Linux apps. If it lists packages ending in <code>:amd64</code> as “not installable”, that file is for Intel and AMD Chromebooks and yours has an ARM chip: download the ARM one and run its command instead. If it says “Unsupported file”, type <code>ls</code> to see the file’s exact name and use that name.'],
  android: ['Download <b>Wave.apk</b> on your phone or tablet and open it.', 'The first time, Android asks to allow installing apps from your browser: tap <b>Settings</b>, allow it, go back and tap <b>Install</b>.', 'Open Wave. It plays with the screen off and has its player on the lock screen. Updating: download the new APK and open it — everything stays.'],
  mac: ['Wave for Mac is on the way.', 'Join the Discord to hear the moment it’s out.']
};
/* iPhone and iPad: Wave is added to the Home Screen from Safari (nothing to download), or sideloaded as Wave.ipa.
   The note says plainly what iPhone does not let a Home Screen app do — those bugs can't be fixed from Wave's side. */
const SHARE_ICON = '<svg class="n-share" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="m8 7 4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
const IOS_NOTE = 'iPhone limits what a Home Screen app may do, so a few bugs there can’t be avoided. After a call or another app’s sound, the lock-screen buttons can fall out of step with the music — open Wave and press Play. The volume is your phone’s buttons only. And the sound effects (8D, pitch, equalizer, crossfade) aren’t available.';
const iosHTML = () => {
  const d = A.desktop(), ipa = d && d.ipa || '';
  return `<div class="n-hbox n-ios"><b class="n-htitle">Wave on iPhone and iPad</b>
    <ol><li>Open this page in <b>Safari</b> on your iPhone or iPad.</li><li>Tap the <b>Share</b> button ${SHARE_ICON} at the bottom of the screen.</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open <b>Wave</b> from your Home Screen. Your music is kept in that app.</li></ol>
    <p class="n-warn"><b>Good to know.</b> ${IOS_NOTE}</p>
    <p class="n-side"><b>Or sideload it.</b> ${ipa ? `<a href="${esc(ipa)}">Download Wave.ipa</a> and put it on your iPhone with AltStore or Sideloadly from a computer. With a free Apple ID it has to be refreshed every 7 days.` : 'A file to sideload (Wave.ipa, for AltStore or Sideloadly) is on its way.'} It runs as a real app, so it may not have the lock-screen bug above (the volume and the sound effects are the same there).</p></div>`;
};
let PICK = '';   // the download someone chose from the list — the big button follows it, so it never says one thing while the steps under it say another
const btnText = id => optOf(id).btn.replace('the .deb', 'for Linux (.deb)').replace('the .tar.gz', 'for Linux (.tar.gz)').replace('the .rpm', 'for Linux (.rpm)').replace('the AppImage', 'for Linux (AppImage)');
const splitHTML = n => {
  const me = optOf(MINE);
  return `<div class="n-split${MINE === 'mac' ? ' off' : ''}" data-split="${n}"><a class="n-dl" data-get="${MINE}" href="#download">${ic('download', 19)}<span>${esc(me.btn)}</span></a><button class="n-more" data-more aria-label="Other downloads" aria-expanded="false">${CHEV}</button>
    <div class="n-menu" role="menu">${OPTS.map(o => `<a class="mi${o.id === MINE ? ' me' : ''}${o.file ? '' : ' off'}" data-get="${o.id}" href="#download" role="menuitem"><span class="pi">${OS_ICON[o.id]()}</span><span>${esc(o.name)}<small>${esc(o.sub)}</small></span>${o.id === MINE ? '<em>This computer</em>' : ''}</a>`).join('')}</div></div>`;
};
const DONATE = 'https://cash.app/$pcxclipz';   // (the same place as the Donate button in the player)
/* reviews: only real ones, word for word, from people who use Wave */
/* how it works, and the questions people ask first (kept short on purpose) */
const HOW_STEPS = [
  ['Download Wave', 'For Windows, Linux, Chromebook, Android and iPhone. It’s free and you don’t need an account.'],
  ['Add your own files', 'Drop in the songs, edits and videos you already have. Almost any file type plays.'],
  ['Press play, anywhere', 'Everything stays on your device and plays with no internet.']
];
const SITE_FAQ = [
  ['Is Wave really free?', 'Yes. There is no subscription, no paid version and no ads. Donating is optional.'],
  ['Where does the music come from?', 'From you. Wave plays the files you already have. It doesn’t come with songs and it doesn’t download them from anywhere.'],
  ['Do I need an account or the internet?', 'No. Continue as a guest and everything in the player works. The internet is only needed to download Wave, to get updates and to look up lyrics.'],
  ['What can I use it on?', 'Windows, Linux, Chromebook, Android, and iPhone or iPad (added to the Home Screen from Safari, or sideloaded). There is no Mac version right now.'],
  ['Why does the iPhone version have a few bugs?', 'iPhone limits what a Home Screen app may do, so a few bugs can’t be avoided: after a call or another app’s sound, the lock-screen buttons can fall out of step (open Wave and press Play), the volume is your phone’s buttons only, and the sound effects aren’t available. The sideloaded app may not have the lock-screen bug.'],
  ['Windows or Android warns me when I install it. Is that normal?', 'Yes. Wave isn’t in a store and isn’t signed with a paid certificate, so the system asks first. Download it only from this page. The code is public on GitHub for anyone who wants to look.'],
  ['Can I move my music to another device?', 'Yes. In Wave, Settings → Backup &amp; sharing saves your library to one file that you open in Wave on the other device.']
];
const REVIEWS = [
  { name: 'Siah Wonger', role: 'Tester', stars: 5, text: 'Woah it’s so loud it made my headphones shake with the 200% volume' }
];
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z"/></svg>';
const revHTML = r => `<figure class="n-rev"><div class="n-stars" role="img" aria-label="${r.stars} out of 5 stars">${STAR.repeat(r.stars)}</div><blockquote>“${esc(r.text)}”</blockquote><figcaption><span>${esc(r.name)}</span><em>${esc(r.role)}</em></figcaption></figure>`;
const THEME_TILES = [['OG', 'radial-gradient(120% 120% at 50% 0%,#1b2a6b,#01020a 70%)'], ['Glass', 'linear-gradient(135deg,#2a3a8f,#7b5cff 60%,#5ee7ff)'], ['Obsidian', 'linear-gradient(160deg,#2b2b2e,#060607)'], ['Sakura', 'linear-gradient(160deg,#2a1030,#b0486f 70%,#ffb7cf)'], ['Blood Moon', 'radial-gradient(90% 90% at 70% 25%,#ff4a3d,#5a0b12 45%,#0a0204)'], ['Ocean', 'linear-gradient(180deg,#ffb37a,#2f6f9f 45%,#062338)'], ['Opal', 'linear-gradient(128deg,#e6dbfa 0%,#fbe3ee 28%,#d6e6fb 54%,#ffffff 68%,#e3d7f8 100%)', 'lt'], ['Phantom', 'radial-gradient(70% 80% at 96% 4%,rgba(255,255,255,.42),transparent 70%),radial-gradient(60% 70% at 0% 100%,rgba(255,255,255,.24),transparent 70%),#070708'], ['Cosmic', 'radial-gradient(34% 46% at 82% 26%,#f0a23c 0 58%,transparent 60%),radial-gradient(60% 70% at 0% 100%,rgba(214,45,128,.75),transparent 72%),radial-gradient(50% 60% at 100% 100%,rgba(214,45,128,.55),transparent 72%),#15062a'], ['I.N.K', 'radial-gradient(46% 30% at 16% 4%,#141414 0 62%,transparent 64%),radial-gradient(46% 30% at 86% 98%,#f4f4f2 0 62%,transparent 64%),linear-gradient(112deg,#f3f2ef 0 50%,#0c0c0c 50% 100%)', 'lt']];
const THEMES_VIS = `<div class="ft-themes">${THEME_TILES.map(([n, bg, k]) => `<span class="ft-th${k ? ' ' + k : ''}" style="background:${bg}"><i><b></b><b></b></i>${n}</span>`).join('')}<span class="ft-th own">${ic('plus', 18)}Your own</span></div>`;
const KEYS_VIS = `<div style="display:grid;justify-items:center"><div class="ft-keys" id="ftKeys"><kbd>Ctrl</kbd><b>+</b><kbd>Alt</kbd><b>+</b><kbd>P</kbd></div>
          <div class="ft-screen" id="ftScreen"><div class="mc"><span class="mc-top"><span>Summer trip.mp4</span><em>CINEMA</em></span><span class="mc-bar"><i></i></span></div><span class="msg">Hidden. Press it again to come back.</span></div></div>`;
const FILES_VIS = `<div class="ft-files" id="ftFiles">${[['Old mix.wma', 'WMA'], ['Studio take.aiff', 'AIFF'], ['Concert.mkv', 'MKV · Dolby'], ['Home video.avi', 'AVI'], ['Lossless.flac', 'FLAC']].map(([n, x]) => `<div class="ft-file">${ic('music', 18)}<span>${n}</span><span class="x" data-x="${x}">${x}</span></div>`).join('')}</div>`;
const CINE_VIS = `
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
        `;
const OWN_VIS = `<div class="ft-ownbox" id="ftOwn"><canvas class="ft-spark" id="ftSpark"></canvas><div class="ft-own"><h3>Pick a colour</h3><p>Move your mouse around in here too.</p>
          <div class="ft-sw">${[['#5ee7ff', '#7b5cff'], ['#ff5fa2', '#ffb35c'], ['#3ddc84', '#16a3ff'], ['#ffd34d', '#ff6b4a'], ['#b48cff', '#5ee7ff'], ['#ffffff', '#9aa4c2']].map(([a, b], i) => `<button data-acc="${a}" data-acc2="${b}" class="${i ? '' : 'on'}" style="background:linear-gradient(135deg,${a},${b})" aria-label="Use this colour"></button>`).join('')}</div>
          <div class="ft-fonts">${[['Standard', ''], ['Rounded', '"Arial Rounded MT Bold","Nunito","Varela Round",sans-serif'], ['Serif', 'Georgia,"Times New Roman",serif'], ['Mono', 'ui-monospace,Consolas,Menlo,monospace']].map(([n, f], i) => `<button data-font="${esc(f)}" class="${i ? '' : 'on'}" style="font-family:${f ? f.replace(/"/g, "'") : 'inherit'}">${n}</button>`).join('')}</div></div></div>`;
function markup(){
  const ph = A.phone();
  return `<div id="siteHome">
  <header class="n-nav" id="sNav">
    <button class="n-logo" data-sgo="top"><img src="icon-192.png" alt=""><span class="brand">Wave<i>.mp4</i></span></button>
    <nav class="n-pill s-links"><button data-sgo="s-how">How it works</button><button data-sgo="s-features">Features</button><button data-sgo="s-private">Private</button><button data-sgo="s-faq">Questions</button><button data-sgo="s-reviews">Reviews</button></nav>
    <div class="n-right"><a class="n-chip sm n-gh" href="${GH}" target="_blank" rel="noopener noreferrer">${CODE_ICON}GitHub</a><a class="n-chip sm s-dc" href="${DISCORD}" target="_blank" rel="noopener noreferrer">${DC_ICON}<span class="t">Discord</span></a></div>
  </header>
  <section class="n-hero" id="s-top">
    <h1>Your music. Your files.<br><em>One player.</em></h1>
    <p>Wave plays the songs, edits and videos you already have, on your computer, iPhone or Android phone. No subscription, no ads, no account needed, and it works with no internet.</p>
    <div class="n-cta">${IPHONE ? `<span class="n-phone" id="sPhonePill">${OS_ICON.ios()}Add Wave to your Home Screen</span>` : splitHTML(1)}
      <a class="n-chip n-donate" href="${DONATE}" target="_blank" rel="noopener noreferrer">${ic('heart', 18)}Donate</a>
      <a class="n-chip" href="${GH}" target="_blank" rel="noopener noreferrer">${CODE_ICON}GitHub</a>
      <a class="n-chip" href="${DISCORD}" target="_blank" rel="noopener noreferrer">${DC_ICON}Discord</a></div>
    <div class="n-hint" id="nHint" aria-live="polite">${IPHONE ? iosHTML() : ''}</div>
    <p class="n-small">Free · Release ${esc(A.RELEASE)} · Windows, Linux, ChromeOS, Android and iPhone</p>
  </section>
  <section class="n-shot" id="s-how">
    <div class="n-glow" aria-hidden="true"></div><div id="sHoleSlot"></div>
    <div class="n-howbox rv">
      <div class="n-howhead"><span class="n-kick">How it works</span><h2>Three steps and you’re listening</h2></div>
      <ol class="n-steps">${HOW_STEPS.map(([t, d], i) => `<li><span class="num" aria-hidden="true">${i + 1}</span><h3>${t}</h3><p>${d}</p></li>`).join('')}</ol>
    </div>
  </section>

  <section class="n-sec" id="s-features">
    <div class="n-head rv"><span class="n-kick">Only in Wave</span><h2>What most players can’t do</h2><p>Everything plays from your own files. These are the things a normal MP3 player doesn’t have.</p></div>
    <div class="n-bento">
      <div class="n-card w4 rv"><span class="tg">Fully customisable</span><h3>Make it look the way you want</h3><p>Ten themes, each with its own layout. Or build your own in the theme maker: colours, shapes, your own background, the font, the order of the tabs, even the start-up animation.</p><div class="vis">${THEMES_VIS}</div></div>
      <div class="n-card w2 rv"><span class="tg">Any file</span><h3>Plays the files other players won’t</h3><p>MP3 and MP4 are only the start. FLAC, WAV, M4A and OGG play straight away, and WMA, AIFF, AVI, MKV and more are converted for you.</p><div class="vis">${FILES_VIS}</div></div>
      <div class="n-card w2 rv"><span class="tg">Panic keys</span><h3>Someone walks in? One key.</h3><p>You’re watching something in Cinema and someone walks in: Ctrl + Alt + P pauses it and hides Wave at once, even from inside a game. Press it again and it’s back. You can change the keys to any you want.</p>${ph ? '' : '<p style="margin-top:2px">Try it: press Ctrl + Alt + P.</p>'}<div class="vis">${KEYS_VIS}</div></div>
      <div class="n-card w4 rv"><span class="tg">300% volume</span><h3>Turn it up past 100%</h3><p>Quiet song or quiet movie? Wave goes all the way to 300%, in your playlists and in Cinema, where you watch your own videos.</p><div class="vis">${CINE_VIS}</div></div>
      <div class="n-card full row2 rv"><span class="tg">Widget mode</span><h3>A player that floats over everything</h3><p>One key and Wave shrinks into a small player that stays on top of your game or your work.</p><div class="vis">${widgetHTML('ftWg', SONGS[0], true)}</div></div>
    </div>
  </section>

  <section class="n-sec" id="s-private">
    <div class="n-head rv"><span class="n-kick">Private</span><h2>Your music stays on your device</h2><p>Your songs never leave your computer or phone. Wave works without an account — or make a free one for friends and profiles. No ads, and nothing about what you play is collected.</p></div>
    <div class="n-trio">
      <div class="n-card rv"><span class="big">Guest</span><h3>no account needed</h3><p>Continue as a guest and go. Make an account any time for friends — your music stays on your device either way.</p></div>
      <div class="n-card rv"><span class="big">Offline</span><h3>no internet needed</h3><p>Everything plays from your own files — on a plane, in the car, anywhere.</p></div>
      <div class="n-card rv"><span class="big">No ads</span><h3>and no tracking</h3><p>Nothing about what you play is collected or sent anywhere.</p></div>
    </div>
  </section>

  <section class="n-sec" id="s-faq">
    <div class="n-head rv"><span class="n-kick">Questions</span><h2>Good to know</h2></div>
    <div class="n-faq rv">${SITE_FAQ.map(([q, a]) => `<details class="n-q"><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
  </section>

  <section class="n-sec" id="s-reviews">
    <div class="n-head rv"><span class="n-kick">Reviews</span><h2>What people say</h2></div>
    <div class="n-revs rv" id="sRevs"><div class="n-rtrack">${REVIEWS.map(revHTML).join('')}</div></div>
  </section>

  <footer class="n-foot s-foot">
    <div class="about"><span class="brand">Wave<i>.mp4</i></span><p>Your music and videos, offline, in one player. Made by lightskinsuicide.</p></div>
    <div class="col"><h4>Wave</h4><button data-sgo="s-how">How it works</button><button data-sgo="s-features">Features</button><button data-sgo="s-faq">Questions</button><button data-sgo="s-reviews">Reviews</button><button data-sgo="s-top">Download</button></div>
    <div class="col"><h4>Community</h4><a href="${DISCORD}" target="_blank" rel="noopener noreferrer">Discord</a><a href="${GH}" target="_blank" rel="noopener noreferrer">GitHub</a><a href="${DONATE}" target="_blank" rel="noopener noreferrer">Donate</a></div>
    <div class="col"><h4>Get it for</h4><button data-get="win">Windows</button><button data-get="appimage">Linux</button><button data-get="chromeos">ChromeOS</button><button data-get="android">Android</button><button data-get="ios">iPhone</button></div>
    <p class="n-copy"><span>© 2026 lightskinsuicide</span><span>Release ${esc(A.RELEASE)}</span></p>
  </footer>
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
  reveal(); toys(); cinema(); edges(); reviews(); paintDL();
  archCheck.then(() => { try { paintDL(); } catch (e) {} });
  if (A.desktop() === null) A.findDesktop(paintDL);
  root.addEventListener('scroll', onScroll, { passive: true });
  root.addEventListener('click', onClick);
  document.addEventListener('click', e => { if (!e.target.closest('.n-split')) closeMenus(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenus(); });
  addEventListener('hashchange', route); addEventListener('popstate', route);
  addEventListener('resize', onScroll); addEventListener('resize', reviews);
  // the page itself must never move (a jump to a section, or a browser that ignores the lock, could nudge it and leave an empty strip under the website)
  addEventListener('scroll', () => { if (root.classList.contains('on') && (window.scrollY || window.scrollX)) window.scrollTo(0, 0); }, { passive: true });
}
/* the reviews: side by side; once there are more than fit across the screen, the row doubles and glides by itself */
function reviews(){
  const box = $('#sRevs'); if (!box) return; const tr = box.querySelector('.n-rtrack');
  $$('[data-twin]', tr).forEach(e => e.remove()); box.classList.remove('go');
  if (REVIEWS.length < 2 || tr.scrollWidth <= box.clientWidth + 2) return;
  $$('.n-rev', tr).forEach(c => { const t = c.cloneNode(true); t.dataset.twin = '1'; t.setAttribute('aria-hidden', 'true'); tr.appendChild(t); });
  box.style.setProperty('--rt', Math.max(24, REVIEWS.length * 9) + 's'); box.classList.add('go');
}
// fades in the first time something comes into view, then stays ("now" = on screen at this moment: the little demos only run then)
let io = null;
function reveal(){
  if (!('IntersectionObserver' in window)) { $$('.rv', root).forEach(e => e.classList.add('in', 'now')); return; }
  io = new IntersectionObserver(es => es.forEach(en => { const t = en.target; if (en.isIntersecting) t.classList.add('in'); t.classList.toggle('now', en.isIntersecting); t.dispatchEvent(new CustomEvent('seen', { detail: en.isIntersecting })); }), { root, threshold: .08 });
  $$('.rv', root).forEach(e => io.observe(e));
}
let ticking = false;
function onScroll(){ if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; $('#sNav').classList.toggle('solid', root.scrollTop > 24); }); }
const closeMenus = () => $$('.n-split.open', root).forEach(s => { s.classList.remove('open'); s.querySelector('[data-more]').setAttribute('aria-expanded', 'false'); });
function goTo(id, smooth = true){
  if (id === 'top' || id === 's-top') return root.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
  const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
}
function onClick(e){
  const cp = e.target.closest('[data-copy]');
  if (cp) { e.preventDefault(); const t = cp.dataset.copy, done = ok => { cp.textContent = ok ? 'Copied' : 'Select and copy it'; setTimeout(() => { cp.textContent = 'Copy'; }, 1600); };
    try { navigator.clipboard.writeText(t).then(() => done(true), () => done(false)); } catch (er) { done(false); } return; }
  const m = e.target.closest('[data-more]');
  if (m) { e.preventDefault(); const sp = m.closest('.n-split'), open = !sp.classList.contains('open'); closeMenus(); sp.classList.toggle('open', open); m.setAttribute('aria-expanded', String(open));
    if (open) { const mn = sp.querySelector('.n-menu'), r = mn.getBoundingClientRect(), bot = root.getBoundingClientRect().bottom - 12; if (r.bottom > bot) root.scrollBy({ top: r.bottom - bot, behavior: 'smooth' }); }   // (a short screen: scroll so the whole list shows)
    return; }
  const g = e.target.closest('[data-get]');
  if (g) {
    const id = g.dataset.get, u = urlOf(id, g.dataset.arch ? g.dataset.arch === 'arm64' : PL.arm); closeMenus();
    if (id === 'ios') {   // nothing to download for the Home Screen way: show the steps (and the sideload file, if it is out)
      e.preventDefault(); goTo('s-top'); const h = $('#nHint'); if (h) h.innerHTML = iosHTML();
      if (PICK !== id) { PICK = id; paintDL(); } return;
    }
    if (!u || id === 'mac' || (A.phone() && id !== 'android') || (IPHONE && id === 'android')) {   // nothing to download here (yet): say why
      e.preventDefault(); goTo('s-top');
      const why = id === 'mac' ? 'Wave for Mac is on the way — join the Discord to hear when it’s out.' : IPHONE && id === 'android' ? 'That one is for Android phones.' : A.phone() && id !== 'android' ? 'That one is for computers — open this page on a computer to download it.' : u === null ? 'Still asking GitHub where the file is — try again in a moment.' : 'That download isn’t ready yet — join the Discord to hear when it is.';
      const h = $('#nHint'); if (h) h.innerHTML = why; return;
    }
    if (g.tagName !== 'A' || g.getAttribute('href') !== u) { e.preventDefault(); location.href = u; }   // (lets the browser download it)
    const h = $('#nHint'); if (h) h.innerHTML = stepsHTML(id);
    if (!g.dataset.arch && PICK !== id) { PICK = id; paintDL(); }
    return;
  }
  const s = e.target.closest('[data-sgo]'); if (!s) return;
  e.preventDefault(); goTo(s.dataset.sgo);
}
// how to install what you just downloaded (under the download button)
const stepsHTML = id => `<div class="n-hbox"><b class="n-htitle">Installing it on ${esc(optOf(id).name)}</b><ol>${(STEPS[id] || [HINTS[id] || '']).map(t => `<li>${t}</li>`).join('')}</ol>${cmdHTML(id)}${otherChip(id)}</div>`;
// the same download for the other kind of chip (ARM, or Intel/AMD), in case the page guessed wrong
function otherChip(id){
  const o = optOf(id); if (!o || !['appimage', 'deb', 'rpm', 'tar'].includes(o.file)) return '';
  const used = urlOf(id), alt = fileUrl(id, !PL.arm); if (!alt || alt === used) return '';
  const who = id === 'chromeos' ? (PL.arm ? 'An Intel or AMD Chromebook' : 'An ARM Chromebook') : (PL.arm ? 'An Intel or AMD computer' : 'An ARM computer');
  return `<p class="n-alt">${who}? Get <a href="${esc(alt)}" data-alt>${esc(nameOf(alt))}</a> instead${CMDS[id] ? ' and use that name in the command' : ''}.</p>`;
}
const flash = id => { const c = $(`[data-plat="${id}"]`); if (!c) return; c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); };
// #download (the Discord button links here) goes straight to the downloads
function route(){ if (root.classList.contains('on') && location.hash === '#download') setTimeout(() => goTo('s-top', false), 30); }
// the download buttons, once GitHub says where the files are
const FALLBACK = { appimage: ['appimage', 'deb', 'tar', 'rpm'], chromeos: ['chromeos', 'tar'], win: ['win'], mac: ['mac'], android: ['android'], ios: ['ios'] };
function paintDL(){
  const ph = A.phone(), d = A.desktop();
  $$('[data-plat]', root).forEach(c => { c.hidden = !exists(c.dataset.plat); });
  $$('.n-menu .mi[data-get], .n-foot [data-get]', root).forEach(a => { a.hidden = !exists(a.dataset.get); });
  $$('[data-plat] .n-cmd', root).forEach(c => { const id = c.closest('[data-plat]').dataset.plat, t = cmdOf(id); c.querySelector('code').textContent = t; c.querySelector('[data-copy]').dataset.copy = t; });
  const want = PICK && exists(PICK) ? PICK : (FALLBACK[MINE] || [MINE]).find(exists) || MINE;   // what you picked — or your computer's file (if that isn't there: the next one that works on it)
  $$('.n-split .n-dl', root).forEach(a => { if (a.dataset.get !== want) a.dataset.get = want; const sp = a.querySelector('span'), t = btnText(want); if (sp.textContent !== t) sp.textContent = t; });
  $$('.n-menu .mi', root).forEach(m => m.classList.toggle('sel', m.dataset.get === want));
  { const box = $('#nHint .n-ios'); if (box) box.outerHTML = iosHTML(); }   // (the sideload link appears once GitHub has said where the file is)
  $$('[data-get]', root).forEach(a => { if (a.tagName !== 'A') return; if (a.dataset.get === 'ios') { a.setAttribute('href', '#download'); a.classList.remove('na'); return; } const u = urlOf(a.dataset.get, a.dataset.arch ? a.dataset.arch === 'arm64' : PL.arm); a.setAttribute('href', u ? u : '#download'); a.classList.toggle('na', u === ''); });
  $$('[data-btns]', root).forEach(box => {
    const id = box.dataset.btns, o = optOf(id);
    if (!o.file) { box.innerHTML = `<span class="n-go" aria-disabled="true">Coming soon</span><a class="n-go alt" href="${DISCORD}" target="_blank" rel="noopener noreferrer">${DC_ICON}Get told on Discord</a>`; return; }
    if (ph) { box.innerHTML = '<span class="n-go" aria-disabled="true">Open this page on a computer</span>'; return; }
    if (d === null) { box.innerHTML = '<span class="n-go" aria-disabled="true">Looking for the download…</span>'; return; }
    if (!d) { box.innerHTML = `<a class="n-go" href="${GH}/releases/tag/desktop" target="_blank" rel="noopener noreferrer">${ic('download', 17)}Open the download page</a>`; return; }
    const one = (arm, label, alt) => { const u = fileUrl(id, arm); return u ? `<a class="n-go${alt ? ' alt' : ''}" data-get="${id}" data-arch="${arm ? 'arm64' : 'x64'}" href="${esc(u)}">${ic('download', 17)}${label}</a>` : ''; };   // (only files that exist)
    if (id === 'chromeos') {   // (Chromebooks come with both kinds of chip, so both are always offered, named by chip)
      const lab = arm => arm ? 'ARM Chromebook (MediaTek, Snapdragon, Kompanio)' : 'Intel or AMD Chromebook';
      box.innerHTML = (one(PL.arm, `Download — ${lab(PL.arm)}`) || one(!PL.arm, `Download — ${lab(!PL.arm)}`)) + (fileUrl(id, PL.arm) ? one(!PL.arm, lab(!PL.arm), true) : '');
      return;
    }
    box.innerHTML = id === 'win' ? one(false, 'Download for Windows') : (one(PL.arm, `Download (${PL.arm ? 'ARM' : 'x64'})`) || one(!PL.arm, `Download (${PL.arm ? 'x64' : 'ARM'})`)) + (fileUrl(id, PL.arm) ? one(!PL.arm, PL.arm ? 'x64 version' : 'ARM version (arm64)', true) : '');
  });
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

/* ---------- the feature toys ---------- */
function toys(){
  // files turn into "plays" one after another while in view
  let fi = 0; setInterval(() => { const box = $('#ftFiles'); if (!box || !box.closest('.rv').classList.contains('now')) { $$('#ftFiles .ft-file').forEach(f => { f.classList.remove('ok'); f.querySelector('.x').textContent = f.querySelector('.x').dataset.x; }); fi = 0; return; } const fs = $$('.ft-file', box); if (fi < fs.length) { fs[fi].classList.add('ok'); fs[fi].querySelector('.x').textContent = '✓ plays'; fi++; } }, 650);
  // pick a colour / font for the whole page; sparkles follow the mouse in the box
  const own = $('#ftOwn'), sp = own && sparkler($('#ftSpark'));
  if (own) own.addEventListener('pointermove', e => { const b = own.getBoundingClientRect(); sp.at(e.clientX - b.left, e.clientY - b.top); });
  if (own) own.addEventListener('click', e => {
    const a = e.target.closest('[data-acc]'); if (a) { root.style.setProperty('--sa', a.dataset.acc); root.style.setProperty('--sa2', a.dataset.acc2); $$('[data-acc]', own).forEach(x => x.classList.toggle('on', x === a)); }
    const f = e.target.closest('[data-font]'); if (f) { $('#siteHome').style.fontFamily = f.dataset.font || ''; $$('[data-font]', own).forEach(x => x.classList.toggle('on', x === f)); }
  });
  // panic keys
  const scr = $('#ftScreen'), keys = $$('#ftKeys kbd');
  const panic = () => { keys.forEach(k => { k.classList.add('down'); setTimeout(() => k.classList.remove('down'), 160); }); scr.classList.toggle('hidden'); };
  setInterval(() => { const box = $('#ftKeys'); if (box && box.closest('.rv').classList.contains('now') && !$('#siteHome').hidden) panic(); }, 2600);   // it shows itself while you look at it
  addEventListener('keydown', e => { if (!root.classList.contains('on') || !(e.ctrlKey && e.altKey && e.code === 'KeyP')) return; e.preventDefault(); panic(); });
  // the widget in the features plays along
  let wt = 74; setInterval(() => { const w = $('#ftWg'); if (!w || !w.closest('.rv').classList.contains('now')) return; wt = (wt + 1) % SONGS[0].d; const f = wt / SONGS[0].d; w.querySelector('[data-w="seek"] .f').style.width = f * 100 + '%'; w.querySelector('[data-w="seek"] .k').style.left = f * 100 + '%'; w.querySelector('[data-w="tc"]').textContent = fmt(wt); }, 1000);
}

window.WaveSiteRender = () => { if (!built) build(); route(); };
window.WaveSiteRender();
})();
