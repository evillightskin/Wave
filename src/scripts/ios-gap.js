
/* Runs before the page is drawn: on iPhone/iPad home-screen apps, stretch the page to the real screen right away
   (using the size remembered from last time), so the tab bar is at the bottom from the first frame. */
(function(){ try {
  var r = document.documentElement, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!ios || !(navigator.standalone === true || matchMedia('(display-mode: standalone)').matches) || !matchMedia('(orientation: portrait)').matches) return;
  var full = Math.max(screen.width, screen.height), gap = 0, c = JSON.parse(localStorage.getItem('wave.gapfix') || 'null');
  if (c && c.full === full && c.gap > 0) gap = c.gap;
  else {
    var d = document.createElement('div'); d.style.cssText = 'position:absolute;visibility:hidden;height:0;padding-top:var(--sat)'; r.appendChild(d);
    var sat = parseFloat(getComputedStyle(d).paddingTop) || 0, g = full - r.clientHeight; r.removeChild(d);
    if (sat > 0 && r.clientHeight > 0 && g > 2 && g <= 120) gap = g;
  }
  if (gap) { r.style.setProperty('--gap', gap + 'px'); r.classList.add('gapfix'); }
} catch (e) {} })();
