// Picture and smoothness settings: the ready-made levels, the player's own changes and the settings screen.
const $ = s => document.querySelector(s), touch = matchMedia('(pointer:coarse)').matches;
// view and trees in metres, dpr: drawn pixels per point of the screen, shadow: size of its picture, light: 1 glow, 2 glow and soft corner shadows
// The blur of far things needs pixels of twice the size (64 bits, look.js): on a phone hardly visible and never worth that, so there only who asks for it gets it
const SET = {
  dusuk: { view: 480, trees: 200, grass: 0, dpr: 1.3, shadow: 0, dof: 0, light: 0, mirror: 0 },
  orta: { view: 800, trees: 280, grass: 30, dpr: 1.8, shadow: 1024, dof: .5, light: 1, mirror: 1 },
  yuksek: { view: 1000, trees: 340, grass: 40, dpr: 2.25, shadow: 2048, dof: touch ? 0 : .5, light: 2, mirror: 1 },
  ultra: { view: 1400, trees: 650, grass: 60, dpr: 3, shadow: 2048, dof: .5, light: 2, mirror: 1 },
};
const VIEW = { 480: [200, 0], 800: [280, 30], 1000: [340, 40], 1400: [650, 60] };
// what the automatic level gives up before the picture loses its sharpness: first far things and their blur, then corner shadows and finer shadows, then the glow
const LESS = [{}, { view: 800, trees: 240, grass: 20, dof: 0 }, { view: 700, trees: 210, grass: 0, dof: 0, light: 1, shadow: 1024 }, { view: 600, trees: 180, grass: 0, dof: 0, light: 0, shadow: 1024 }], SEEN = ['view', 'trees', 'grass'];
export const FRESH = () => ({ preset: 'oto', res: 'oto', fps: 60, show: false, step: touch ? 2 : 1, bad: -1, own: {} });
export function values(g, level = 0) {
  const q = { ...SET[g.preset === 'oto' ? 'yuksek' : g.preset] || SET.yuksek, ...g.own }; if (g.own.view) [q.trees, q.grass] = VIEW[g.own.view] || [q.trees, q.grass];
  for (const k in LESS[level]) if (!(k in g.own) && !(g.own.view && SEEN.includes(k))) q[k] = Math.min(q[k], LESS[level][k]); return q;   // what the player chose stays
}
// The canvas itself never has more than 2.25 pixels per point on a phone: a sharper one costs the last pass and the screen a third more time and looks the same
// at arm's length. Only "En yüksek" on a phone that has never been late gets every pixel (decided when the game starts, main.js).
// how many pixels of the screen are really drawn: { screen, part }. A chosen sharpness is where it starts; 60 pictures a second come first
// slim: a phone that draws fewer pixels than that anyway (rung 3 and below when the game starts) gets a canvas of 2 per point: a fifth less for the last pass, the town itself stays as sharp
export function pixels(g, q, scale) { const have = devicePixelRatio || 1, screen = Math.min(have, touch ? g.full ? 3 : g.slim ? 2 : 2.25 : 2); return { screen, part: Math.min(1, (g.res === 'oto' ? q.dpr / screen : +g.res / 100) * scale) }; }
export function bind(g, { change, back }) {
  const own = { '#gShadow': 'shadow', '#gView': 'view', '#gDof': 'dof', '#gLight': 'light', '#gMirror': 'mirror' };
  const show = () => { const q = values(g); $('#gPreset').value = g.preset; $('#gRes').value = g.res; $('#gFps').value = g.fps; $('#gShow').checked = g.show; $('#fps').hidden = !g.show; for (const k in own) $(k).value = q[own[k]]; $('#gOwn').hidden = !Object.keys(g.own).length; };
  const on = (id, f) => $(id).addEventListener('change', e => { f(e.target); show(); change(); });
  on('#gPreset', e => { g.preset = e.value; g.own = {}; }); on('#gRes', e => g.res = e.value === 'oto' ? 'oto' : +e.value); on('#gFps', e => g.fps = +e.value); on('#gShow', e => g.show = e.checked); for (const k in own) on(k, e => g.own[own[k]] = +e.value);
  $('#gReset').onclick = () => { Object.assign(g, FRESH(), { show: g.show }); show(); change(); }; $('#setBack').onclick = back; show(); steppers();
}
// every list gets an arrow on each side; the list itself still opens on a tap
const GO = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;
function steppers() {
  for (const s of document.querySelectorAll('.set select')) for (const d of [-1, 1]) { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = GO(d); b.setAttribute('aria-label', `${s.parentNode.firstChild.textContent.trim()}, ${d < 0 ? 'önceki' : 'sonraki'}`); b.onclick = e => { e.preventDefault(); const n = s.options.length; s.selectedIndex = (s.selectedIndex + d + n) % n; s.dispatchEvent(new Event('change', { bubbles: true })); }; d < 0 ? s.before(b) : s.after(b); }
  const T = [...document.querySelectorAll('#tabs button')], P = [...document.querySelectorAll('#settings .set')]; T.forEach((t, i) => t.onclick = () => { T.forEach((q, j) => q.setAttribute('aria-pressed', j === i)); P.forEach((q, j) => q.hidden = j !== i); $('#settings footer').hidden = i > 0; $('#settings .sets').scrollTop = 0; });
  $('#gMore').onclick = e => { const open = $('#gFine').hidden; $('#gFine').hidden = !open; e.currentTarget.setAttribute('aria-expanded', open); };
}
