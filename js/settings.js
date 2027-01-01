// Picture and smoothness settings: the ready-made levels, the player's own changes and the settings screen.
const $ = s => document.querySelector(s), touch = matchMedia('(pointer:coarse)').matches;
// view and trees in metres, dpr: drawn pixels per point of the screen, shadow: size of its picture, light: 1 glow, 2 glow and soft corner shadows
const SET = {
  dusuk: { view: 480, trees: 200, grass: 0, dpr: 1.3, shadow: 0, dof: 0, light: 0, mirror: 0 },
  orta: { view: 800, trees: 280, grass: 30, dpr: 1.8, shadow: 1024, dof: .5, light: 1, mirror: 0 },
  yuksek: { view: 1000, trees: 340, grass: 40, dpr: 2.25, shadow: 2048, dof: .5, light: 2, mirror: 0 },
  ultra: { view: 1400, trees: 650, grass: 60, dpr: 3, shadow: 2048, dof: .5, light: 2, mirror: 1 },
};
const VIEW = { 480: [200, 0], 800: [280, 30], 1000: [340, 40], 1400: [650, 60] };
const LESS = [{}, { view: 800, trees: 240, grass: 24 }, { view: 600, trees: 200, grass: 0 }];      // what the automatic level gives up, last of all
export const FRESH = () => ({ preset: 'oto', res: 'oto', fps: 60, show: false, rung: 0, own: {} });
export function values(g, level = 0) {
  const q = { ...SET[g.preset === 'oto' ? 'yuksek' : g.preset] || SET.yuksek, ...g.own }; if (g.own.view) [q.trees, q.grass] = VIEW[g.own.view] || [q.trees, q.grass];
  if (g.preset === 'oto' && !g.own.view) for (const k in LESS[level]) q[k] = Math.min(q[k], LESS[level][k]); return q;
}
// how many pixels of the screen are really drawn: { screen, part }
export function pixels(g, q, scale) { const have = devicePixelRatio || 1, screen = Math.min(have, touch ? 3 : 2); return { screen, part: g.res === 'oto' ? Math.min(1, q.dpr / screen) * scale : +g.res / 100 }; }
export function bind(g, { change, back }) {
  const own = { '#gShadow': 'shadow', '#gView': 'view', '#gDof': 'dof', '#gLight': 'light', '#gMirror': 'mirror' };
  const show = () => { const q = values(g); $('#gPreset').value = g.preset; $('#gRes').value = g.res; $('#gFps').value = g.fps; $('#gShow').checked = g.show; $('#fps').hidden = !g.show; for (const k in own) $(k).value = q[own[k]]; $('#gOwn').hidden = !Object.keys(g.own).length; };
  const on = (id, f) => $(id).addEventListener('change', e => { f(e.target); show(); change(); });
  on('#gPreset', e => { g.preset = e.value; g.own = {}; }); on('#gRes', e => g.res = e.value === 'oto' ? 'oto' : +e.value); on('#gFps', e => g.fps = +e.value); on('#gShow', e => g.show = e.checked); for (const k in own) on(k, e => g.own[own[k]] = +e.value);
  $('#gReset').onclick = () => { Object.assign(g, FRESH(), { show: g.show }); show(); change(); }; $('#setBack').onclick = back; show();
}
