// The game as an app on the home screen: install button, full screen, offline copy (sw.js), screen stays awake.
// Does nothing when the page runs inside another page (the claude.ai preview).
const $ = s => document.querySelector(s), own = (() => { try { return self === top; } catch { return false; } })();
const installed = ['standalone', 'fullscreen'].some(m => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
let prompt = null, lock = null;

const awake = async () => { if (!navigator.wakeLock || document.hidden || lock) return; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } catch {} };

if (own) {
  const btn = $('#install'), sheet = $('#howto'), root = document.documentElement;
  if (installed) { root.classList.add('app'); $('#full').hidden = true; if (apple && !/iPad/.test(navigator.userAgent)) $('#turn').hidden = false; }
  else if (apple || /Android/.test(navigator.userAgent)) btn.hidden = false;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; btn.hidden = false; });
  addEventListener('appinstalled', () => { btn.hidden = true; sheet.hidden = true; });
  btn.onclick = async () => {
    if (prompt) { prompt.prompt(); const r = await prompt.userChoice; prompt = null; if (r.outcome === 'accepted') btn.hidden = true; return; }
    $('#howApple').hidden = !apple; $('#howOther').hidden = apple; sheet.hidden = false;
  };
  $('#howClose').onclick = () => sheet.hidden = true;
  addEventListener('pointerdown', awake); document.addEventListener('visibilitychange', awake);
  // a pinch or a double tap must not zoom the game
  document.addEventListener('contextmenu', e => { if (!e.target.closest?.('input,textarea,a,.small')) e.preventDefault(); });   // a long press belongs to the game
  for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    let asked = Date.now(); const had = !!navigator.serviceWorker.controller, up = $('#update');
    // the offline copy is fetched once the game stands, otherwise the first visit would load everything twice at the same time
    const stands = new Promise(ok => { const t = setInterval(() => { if (!$('#load') || Date.now() - asked > 4e4) { clearInterval(t); ok(); } }, 500); });
    (had ? Promise.resolve() : stands).then(() => navigator.serviceWorker.register('sw.js')).then(r => {
      const ready = () => { if (!r.waiting || !had) return; up.hidden = false; up.onclick = () => { up.disabled = true; r.waiting.postMessage('go'); }; };
      ready(); r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', ready));
      document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - asked > 6e5) { asked = Date.now(); r.update().catch(() => 0); } });
    }).catch(() => 0);
    if (had) navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
  }
}
