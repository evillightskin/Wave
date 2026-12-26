/* =====================================================================
   iPhone and iPad
   Wave is a Home Screen app there (added from Safari), or the sideloaded app (Wave.ipa), which sets window.WaveIOSApp.
   What iPhone does not let a Home Screen app do is said once, plainly — and stays readable in Settings → Playback.
   ===================================================================== */
const IOS_APP = !!window.WaveIOSApp;
const IOS_LIMITS = 'iPhone limits what a Home Screen app may do, so a few bugs can’t be avoided. After a call or another app’s sound, the lock-screen buttons can fall out of step with the music — open Wave and press Play. The volume is your phone’s buttons only, and the sound effects (8D, pitch, equalizer, crossfade) aren’t available.';
const IosNote = {
  // once per device, when nothing else is in the way (the start-up animation, the app lock, another window)
  boot(){
    if (!isIOS || IOS_APP || store.get('iosNote')) return;
    let n = 0; const iv = setInterval(() => {
      if (++n > 120 || !S.user) return clearInterval(iv);
      const boot = document.getElementById('boot'), app = document.getElementById('app');
      if ((boot && !boot.hidden) || !app || !app.classList.contains('on') || document.querySelector('#modal.on')) return;
      clearInterval(iv); store.set('iosNote', 1); this.open();
    }, 1000);
  },
  open(){
    openModal(`<h3>Wave on iPhone</h3>
      <p class="sub">${IOS_LIMITS}</p>
      <p class="sub">Keep a backup of your music (Settings → Backup &amp; sharing): taking Wave off the Home Screen also removes the songs kept in it.</p>
      <div class="m-row"><button class="btn primary" data-m="close">OK</button></div>`);
  }
};

