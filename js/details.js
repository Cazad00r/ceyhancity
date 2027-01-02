// What was seen in street photos of the open neighbourhoods, drawn in the style of the game:
// planted medians with painted kerbs, street furniture, traffic lights and a few landmarks.
// Photos were only looked at (Mapillary, asturksever, CC BY-SA 4.0). No photo is part of the game.
import * as T from '../vendor/three.module.min.js';
import { W, lightOf, buildingAt, asphaltAt } from './world.js';
import { Buf, rgb } from './buf.js';
import { addSites, addClinics } from './sites.js';
import { EDGE, later } from './textures.js';
import { addLife } from './life.js';

const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const FONT = '"Barlow Semi Condensed",Arial,sans-serif';

// tree kinds 7 to 12 of city.js; posts are turned along the street (local x = along)
export function streetKinds(mk, stem, crown, boughs, Lf, M) {
  return [
    // plane tree: bark that flakes off in patches, a wide crown of separate clouds
    mk(b => { const c = rgb('#b9ad93'), l = [[.3, 5.9, 1.4, 1.45, 1.1], [1.7, 6.3, -.1, 1.45, 1.1], [-1.6, 6.0, .3, 1.5, 1.1], [-.2, 6.3, -1.6, 1.45, 1.1], [1, 7.7, .8, 1.35, 1.05], [-1, 7.6, -.5, 1.4, 1.1], [.2, 8.8, 0, 1.15, .9]]; stem(b, .3, 4.3, .04, c, { patch: '#80715a' }); boughs(b, 3.7, l, .17, c, .14); crown(b, l, '#6a9a3c', Lf.plane, { n: 20, s: .7 }); }),
    // young street tree: a loose, slightly lopsided crown, lime on the trunk
    mk(b => { const l = [[.05, 2.2, .35, .62, .5], [.5, 2.5, -.12, .58, .48], [-.45, 2.45, 0, .6, .48], [0, 2.65, -.48, .55, .46], [.16, 3.1, .08, .58, .5]]; stem(b, .085, 1.9, .05, undefined, { lime: .95 }); boughs(b, 1.65, l, .04, undefined, .08); crown(b, l, '#4f8a35', Lf.broad, { n: 15, s: .84 }); }),
    // oleander: several stems from the ground, flowers down to the knee
    mk(b => { const l = [[.1, 1.75, .6, .72, .62], [.62, 1.6, -.2, .72, .62], [-.62, 1.7, .05, .74, .64], [-.05, 1.65, -.65, .68, .6], [.12, 2.45, .02, .78, .62]]; for (const q of l.slice(0, 3)) b.geo(new T.CylinderGeometry(.035, .055, 1.5, 4, 1, true), M(q[0] * .35, .72, q[2] * .35, 1, 1, 1, 0).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(q[2] * .35, 0, -q[0] * .35))), rgb('#7d6a52')); crown(b, l, '#5f9146', Lf.flower, { n: 20, s: .74, warm: '#9cc06a' }); }),
    mk(b => crown(b, [[0, .5, 0, .78, .6]], '#467a30', Lf.broad, { n: 26, s: .5, warm: '#8fb04a' })),
    mk(b => { const c = rgb('#a9b0b3'); b.geo(new T.CylinderGeometry(.06, .11, 8.6, 7, 1, true), M(0, 4.3, 0), c); for (const s of [-1, 1]) { b.geo(new T.BoxGeometry(.07, .07, 1.9), at(0, 8.75, s * .92, -s * .22), c); b.geo(new T.BoxGeometry(.2, .1, .62), at(0, 8.96, s * 2), rgb('#e9e7db')); } }),
    // keep-right sign at both ends of a median
    mk(b => { b.geo(new T.CylinderGeometry(.035, .035, 2.1, 6, 1, true), M(0, 1.05, 0), rgb('#8d9497')); for (const s of [-1, 1]) { b.geo(new T.CylinderGeometry(.36, .36, .03, 20), at(s * .04, 2.1, 0, 0, 0, Math.PI / 2), rgb('#f4f4f0')); b.geo(new T.CylinderGeometry(.33, .33, .03, 20), at(s * .05, 2.1, 0, 0, 0, Math.PI / 2), rgb('#1f62b3')); b.geo(new T.BoxGeometry(.02, .42, .07), at(s * .07, 2.11, s * -.01, s * -.785), rgb('#ffffff')); b.geo(new T.BoxGeometry(.02, .24, .07), at(s * .07, 2.045, s * .145), rgb('#ffffff')); b.geo(new T.BoxGeometry(.02, .07, .24), at(s * .07, 1.96, s * .06), rgb('#ffffff')); } for (let k = 0; k < 4; k++) b.geo(new T.BoxGeometry(.09, .22, .34), at(0, .5 + k * .22, 0), rgb(k % 2 ? '#25282b' : '#f3c01c')); }),
  ];
}

export function addDetails(city, scene) {
  const grass = new Buf(), kerb = new Buf(), solid = new Buf(), fine = new Buf() /* thinner than a pixel from 230 m on */, white = rgb('#eceae2'), red = rgb('#c4473a'), grey = rgb('#c9c5bb'), steel = rgb('#8d9497'), line = new Buf(), stone = new Buf();
  // ---------- medians ----------
  for (const m of W.medians) {
    if (m.paved) city.poly(stone, [m.p], 0, rgb('#b9b1a2'), 2.4); else city.poly(grass, [m.p], 0, rgb('#7f9b55'), 5); let run = 0; const n = m.p.length, cw = T.ShapeUtils.area(m.p.map(p => new T.Vector2(p[0], -p[1]))) < 0;
    for (let i = 0; i < n; i++) {
      const a = m.p[i], b = m.p[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue; const step = m.red ? 1 : 1e3, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, s = cw ? 1 : -1, ox = -uz * s * .13, oz = ux * s * .13;
      for (let d = 0; d < L - .01;) { const e = Math.min(L, d + step - run % step || step), mid = (d + e) / 2, c = m.red ? Math.floor(run / step + .01) % 2 ? red : white : grey; kerb.box(a[0] + ux * mid - ox, 0, .17, a[1] + uz * mid - oz, (e - d) / 2, .13, Math.atan2(-uz, ux), c); run += e - d; d = e; }
    }
  }
  // ---------- traffic lights, stop lines ----------
  const bulbs = [];
  for (const l of W.lights) for (const q of l.ins) {
    const rx = -q.dz, rz = q.dx, a = Math.atan2(-q.dz, q.dx); solid.geo(new T.CylinderGeometry(.06, .08, 3.9, 8), at(q.px, 1.95, q.pz), rgb('#d9a520'));
    solid.box(q.px, 2.75, 3.95, q.pz, .14, .2, a, rgb('#1e2123'), true); [3.72, 3.35, 2.98].forEach((y, k) => bulbs.push({ l, q, k, x: q.px - q.dx * .155, y, z: q.pz - q.dz * .155 }));
    const P = (u, v) => [q.x + q.dx * u + rx * v, 0, q.z + q.dz * u + rz * v], one = W.seg.at(q.x, q.z).some(s => s.r.one && Math.hypot(W.nx[s.a] - q.x, W.nz[s.a] - q.z) < 90); line.quad(P(-.2, one ? -q.w / 2 + .3 : .2), P(-.2, q.w / 2 - .3), P(.25, q.w / 2 - .3), P(.25, one ? -q.w / 2 + .3 : .2), white);
  }
  const lampMat = new T.MeshBasicMaterial(), lamp = new T.InstancedMesh(new T.CircleGeometry(.125, 14), lampMat, Math.max(1, bulbs.length)), C = new T.Color(); bulbs.forEach((b, i) => { lamp.setMatrixAt(i, at(b.x, b.y, b.z, 0, Math.atan2(-b.q.dx, -b.q.dz))); lamp.setColorAt(i, C.set('#333')); }); lamp.computeBoundingSphere(); lamp.count = bulbs.length; scene.add(lamp);

  // ---------- landmarks ----------
  const sign = (tex, w, h, x, y, z, ry) => city.poster(tex.image, new T.PlaneGeometry(w, h), at(x, y, z, 0, ry), { near: h < 1 ? 260 : 700 });
  for (const t of W.things) {
    const c = Math.cos(t.a), s = Math.sin(t.a), P = (u, v) => [t.x + c * u - s * v, t.z - s * u - c * v], B = (u, v, y0, y1, w, d, col) => { const p = P(u, v); solid.box(p[0], y0, y1, p[1], w, d, t.a, typeof col === 'string' ? rgb(col) : col, true); };
    if (t.k === 'ceyhan') {
      B(0, 0, 0, .45, 5.3, .7, '#d9d3c6'); B(0, 0, .45, .55, 5.1, .6, '#f4f1ea');
      const word = side => paint(1024, 200, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = side; g.font = `700 205px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('CEYHAN', 230, 178, 770); g.fillStyle = side === '#ffffff' ? '#e0393b' : '#a02326'; g.beginPath(); g.moveTo(110, 186); g.bezierCurveTo(-40, 90, 20, 5, 75, 18); g.bezierCurveTo(95, 22, 108, 40, 110, 55); g.bezierCurveTo(112, 40, 125, 22, 145, 18); g.bezierCurveTo(200, 5, 260, 90, 110, 186); g.fill(); });
      const face = word('#ffffff'), edge = word('#b9b4a8'); for (let k = -3; k <= 3; k++) { const p = P(0, k * .05); sign(edge, 9.6, 1.9, p[0], 1.5, p[1], t.a); } for (const g of [1, -1]) { const p = P(0, -g * .2); sign(face, 9.6, 1.9, p[0], 1.5, p[1], t.a + (g > 0 ? 0 : Math.PI)); }
    } else if (t.k === 'crossing') {
      B(0, 0, 0, 1.15, .22, .3, '#e0a91b'); const p = P(0, 0); for (let k = 0; k < 9; k++) solid.geo(new T.BoxGeometry(.1, .56, .1), new T.Matrix4().makeTranslation(p[0], 1.05, p[1]).multiply(new T.Matrix4().makeRotationY(t.a)).multiply(at(Math.sin(.12) * (k + .5) * .56, Math.cos(.12) * (k + .5) * .56, 0, 0, 0, -.12)), k % 2 ? white : red);
      B(1, 0, 0, 2.6, .04, .04, steel); const q = P(1, 0); for (const r of [.7, -.7]) solid.geo(new T.BoxGeometry(1.15, .16, .05), new T.Matrix4().makeTranslation(q[0], 2.65, q[1]).multiply(new T.Matrix4().makeRotationY(t.a)).multiply(at(0, 0, .03, 0, 0, r)), r > 0 ? white : red);
      for (const r of [0, Math.PI]) sign(stop(), .72, .72, q[0] + Math.sin(t.a + r) * .06, 1.85, q[1] + Math.cos(t.a + r) * .06, t.a + r);
    } else if (t.k === 'totem') {
      B(0, 0, 0, .5, .95, .32, '#c9c6bd'); B(0, 0, .5, 5.2, .8, .13, '#2f9a5b'); const face = paint(256, 640, (g, w, h) => { g.fillStyle = '#2f9a5b'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f1ea'; g.fillRect(14, 196, w - 28, 430); g.beginPath(); g.moveTo(128, 24); g.bezierCurveTo(150, 70, 182, 96, 182, 128); g.arc(128, 128, 54, 0, Math.PI); g.bezierCurveTo(74, 96, 106, 70, 128, 24); g.fill(); g.textAlign = 'center'; ['BENZİN', 'MOTORİN', 'LPG'].forEach((q, i) => { g.fillStyle = ['#2f9a5b', '#2b3136', '#d9483b'][i]; g.fillRect(28, 216 + i * 138, w - 56, 116); g.fillStyle = '#fff'; g.font = `700 46px ${FONT}`; g.fillText(q, 128, 291 + i * 138, w - 76); }); });
      for (const g of [1, -1]) { const p = P(0, -g * .14); sign(face, 1.56, 3.9, p[0], 3.15, p[1], t.a + (g > 0 ? 0 : Math.PI)); }
    } else if (t.k === 'cabin') { B(0, 0, 0, 2.5, 1.2, 1, '#eeb51d'); B(0, 0, 2.5, 2.65, 1.4, 1.2, '#f6efe0'); for (const g of [-1, 1]) { B(0, g * .99, 1.05, 1.95, .8, .03, '#4a5d68'); B(g * 1.19, 0, 1.05, 1.95, .03, .6, '#4a5d68'); } }
    else if (t.k === 'flag') {
      solid.geo(new T.CylinderGeometry(.07, .14, 15, 8), at(t.x, 7.5, t.z), rgb('#e6e8e8')); const geo = new T.PlaneGeometry(4.5, 3, 12, 1); geo.translate(2.3, 0, 0); { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 1.9) * .16 * p.getX(i) / 3); geo.computeVertexNormals(); }
      const flag = paint(384, 256, (g, w, h) => { g.fillStyle = '#e30a17'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 64, 0, 7); g.fill(); g.fillStyle = '#e30a17'; g.beginPath(); g.arc(144, 128, 51.2, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 12.2 : 32, k = Math.PI + i * Math.PI / 5; g.lineTo(210.1 + Math.cos(k) * r, 128 + Math.sin(k) * r); } g.fill(); }); city.poster(flag.image, geo, at(t.x, 13.2, t.z, 0, .5), { both: true, cast: true });
    } else if (t.k === 'cafe') {
      { const q = [P(-9, -4.5), P(9, -4.5), P(9, 4.5), P(-9, 4.5)]; city.poly(grass, [q], 0, rgb('#9aa866'), 5); }
      const col = ['#c8473b', '#e9b43c', '#3f8f6b', '#3f6fa5']; for (let k = 0; k < 4; k++) { const [x, z] = P(-6 + k * 4, k % 2 ? 1.2 : -1.2); solid.geo(new T.CylinderGeometry(.04, .04, 2.4, 6), at(x, 1.2, z), white); solid.geo(new T.ConeGeometry(1.75, .6, 8), at(x, 2.5, z), (px, py, pz) => Math.floor((Math.atan2(pz - z, px - x) + 3.2) / .785) % 2 ? rgb('#f6f1e6') : rgb(col[k])); solid.geo(new T.CylinderGeometry(.5, .5, .06, 10), at(x, .74, z), rgb('#b98a58')); for (const a of [0, 1.57, 3.14, 4.71]) { solid.box(x + Math.cos(a) * .95, .4, .47, z + Math.sin(a) * .95, .22, .22, -a, rgb('#d8cbb0'), true); solid.box(x + Math.cos(a) * 1.16, .1, .9, z + Math.sin(a) * 1.16, .03, .22, -a, rgb('#d8cbb0')); } }
      for (const g of [-1, 1]) B(g * 8.4, 0, 0, 3.4, .05, .05, steel); const f = ['#d9483b', '#f2c33c', '#3e9a63', '#3c78b8', '#f4f1ea'].map(rgb); for (let k = 0; k < 24; k++) { const u = -8.2 + k * .7, y = 3.35 - .7 * (1 - ((u - .1) / 8.4) ** 2), p = P(u, 0), q = P(u + .42, 0), m = P(u + .21, 0); solid.quad([p[0], y, p[1]], [m[0], y - .42, m[1]], [q[0], y, q[1]], [q[0], y, q[1]], f[k % 5]); solid.quad([q[0], y, q[1]], [m[0], y - .42, m[1]], [p[0], y, p[1]], [p[0], y, p[1]], f[k % 5]); }
    }
  }
  // ---------- shop fronts: a picture per shop in front of the wall, with a sign box that stands out ----------
  const shop = new Buf(), D = .14;
  for (const q of W.shops) {
    const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), ux = (q.b[0] - q.a[0]) / L, uz = (q.b[1] - q.a[1]) / L, nx = -uz, nz = ux, n = q.k.length, w = L / n, H = 3.55, ang = Math.atan2(-uz, ux);
    q.k.forEach((k, i) => {
      const P = (t, y, o) => [q.a[0] + ux * w * t + nx * o, y, q.a[1] + uz * w * t + nz * o], u = (k % 8) / 8 + .002, v = 1 - ((k >> 3) + 1) / 4 + .002, du = .121, dv = .246, c = [1, 1, 1], sg = v + dv * .775, top = H * .775, kind = W.shopKinds[k], flat = kind === 'KEPENK' || kind === 'GARAJ';
      shop.quad(P(i, 0, D), P(i + 1, 0, D), P(i + 1, flat ? H : top, D), P(i, flat ? H : top, D), c, [u, v, u + du, v, u + du, flat ? v + dv : sg, u, flat ? v + dv : sg]);
      if (!flat) { const a = i + .03, b = i + .97, o = D + .28; shop.quad(P(a, top, o), P(b, top, o), P(b, H, o), P(a, H, o), c, [u, sg, u + du, sg, u + du, v + dv, u, v + dv]); const m = P(i + .5, 0, D + .13); solid.box(m[0], top, H, m[2], w * .47, .14, ang, rgb('#d9d4c8'), true); }
    });
  }
  // ---------- garden walls ----------
  const wallC = ['#e6dcc6', '#d9d0c0', '#efe7d6', '#cfc6b6', '#e2cdb2'].map(rgb), cap = rgb('#b9b1a2'), green = ['#7f9d52', '#8aa65c', '#94a564'].map(rgb), bushes = [], vine = new Buf();
  W.yards.forEach((y, i) => {
    const p = y.p, c = wallC[i * 7 % 5], low = y.big ? .45 : .95; city.poly(grass, [p], 0, green[i % 3], 5);
    for (let k = 1; k < 4; k++) {
      const a = p[k - 1], b = p[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .6) continue; if (i % 5 === 1 && !y.big && L > 2.5) for (const g of [-.13, .13]) { const o = [-(b[1] - a[1]) / L * g, (b[0] - a[0]) / L * g], r = (i * 37 % 100) / 100, w = k === 2 ? Math.min(.24, .5 - .8 / L) : .5, A = [a[0] + o[0], a[1] + o[1]], m = 2 * w, B = [A[0] + (b[0] - a[0]) * m, A[1] + (b[1] - a[1]) * m]; city.strip(vine, A, B, low - .62, low + .16, EDGE.hang, r, r + L * m / 9); } const ang = Math.atan2(a[1] - b[1], b[0] - a[0]), part = (s, e) => { const m = (s + e) / 2 / L, x = a[0] + (b[0] - a[0]) * m, z = a[1] + (b[1] - a[1]) * m, h = (e - s) / 2; if (h < .15) return; solid.box(x, 0, low, z, h, .1, ang, c); fine.box(x, low, low + .07, z, h + .03, .14, ang, cap); if (y.big || i % 3 === 0) { fine.box(x, low + .55, low + .6, z, h, .025, ang, steel); fine.box(x, low + .3, low + .34, z, h, .02, ang, steel); } };
      if (k === 2 && L > 4) { const g = L * (i % 2 ? .3 : .7); part(0, g - .7); part(g + .7, L); for (const e of [-.78, .78]) { const m = (g + e) / L; solid.box(a[0] + (b[0] - a[0]) * m, 0, 1.55, a[1] + (b[1] - a[1]) * m, .16, .16, ang, c); } const m = g / L; solid.box(a[0] + (b[0] - a[0]) * m, .08, 1.35, a[1] + (b[1] - a[1]) * m, .66, .03, ang, rgb(['#4a6a58', '#5b4a3c', '#3f5a75'][i % 3])); } else part(0, L);
    }
  });
  city.add(vine, 'edge', 32, 260);
  // ---------- street objects at their real places ----------
  const plates = [];
  for (const q of W.posts) {
    const c = Math.cos(q.a), s = Math.sin(q.a), P = (u, v) => [q.x + c * u + s * v, q.z - s * u + c * v];   // u along the street, v to the right
    if (q.k === 'bin') { fine.geo(new T.CylinderGeometry(.2, .16, .6, 8), at(q.x, .75, q.z), rgb('#3f7d4f')); fine.box(q.x, 0, 1.15, q.z, .03, .03, q.a, steel); }
    else if (q.k === 'bench') { for (const v of [-.18, 0, .18]) { const p = P(0, v); fine.box(p[0], .42, .47, p[1], .8, .07, q.a, rgb('#a4703f'), true); } for (const u of [-.6, .6]) { const p = P(u, 0); fine.box(p[0], 0, .42, p[1], .04, .2, q.a, rgb('#3f4549')); } const b = P(0, .28); fine.box(b[0], .55, .85, b[1], .8, .03, q.a, rgb('#a4703f'), true); }
    else if (q.k === 'box') {
      // a yellow letter box stands beside some of them
      { const [x, z] = P(1.35, 0); if ((Math.round(q.x) + 400) % 2 && !buildingAt(x, z) && !asphaltAt(x, z)) { const Y = rgb('#f2c11f'), D = rgb('#2b2f33'), F = (v, y, w, h, c, g) => { const [X, Z] = P(1.35, v * g); solid.box(X, y, y + h, Z, w, .006, q.a, c, true); }; solid.box(x, 0, .55, z, .05, .05, q.a, D); solid.box(x, .55, 1.32, z, .24, .17, q.a, Y); solid.box(x, 1.32, 1.37, z, .27, .2, q.a, rgb('#d9a412')); for (const g of [-1, 1]) { F(.174, 1.16, .16, .035, D, g); F(.174, .74, .13, .17, rgb('#fbf6e6'), g); F(.18, .82, .09, .012, D, g); } } }
      solid.box(q.x, 0, 1.25, q.z, .42, .2, q.a, rgb('#2f7f8a')); solid.box(q.x, 1.25, 1.31, q.z, .47, .25, q.a, rgb('#e9dcc0')); solid.box(q.x, 0, .16, q.z, .45, .23, q.a, rgb('#a5543c')); for (const g of [-1, 1]) { const p = P(0, g * .205); for (const [u, w, h, c] of [[0, .24, .24, '#f4ecd8'], [0, .15, .15, '#b5322b'], [0, .06, .06, '#e0b04a']]) { const d = .003 * (c === '#f4ecd8' ? 0 : c === '#b5322b' ? 1 : 2), y = .72, n = [s * g, Math.cos(q.a) * g], e = [Math.cos(q.a) * g, -Math.sin(q.a) * g], at = (x, v) => [p[0] + e[0] * x + n[0] * d, y + v, p[1] + e[1] * x + n[1] * d]; fine.quad(at(0, -h * 1.3), at(w * 1.3, 0), at(0, h * 1.3), at(-w * 1.3, 0), rgb(c)); } } }
    else if (q.k === 'pole') { solid.geo(new T.CylinderGeometry(.09, .15, 8.4, 7), at(q.x, 4.2, q.z), rgb('#9b9a94')); solid.box(q.x, 7.7, 7.82, q.z, .05, .8, q.a, rgb('#7f858a'), true); }
    else { const big = q.k === 'direction', y = big ? 4.2 : 2.35; for (const u of big ? [-1.1, 1.1] : [0]) { const p = P(0, u); solid.geo(new T.CylinderGeometry(.04, .04, y, 6, 1, true), at(p[0], y / 2, p[1]), steel); } plates.push({ k: q.k, x: q.x - c * .06, z: q.z + s * .06, y, ry: Math.atan2(-c, s), big }); }
  }
  for (const q of plates) { const w = q.big ? 2.9 : .68; sign(plate(q.k), w, q.big ? 1.45 : .68, q.x, q.y - (q.big ? .4 : 0), q.z, q.ry); }
  addSites(city, scene, solid, sign, fine); addClinics(city, scene, solid); addLife(city, solid, fine);
  // ---------- street name plates: the names known for the real streets, each along its own street ----------
  const plate2 = new Buf(), names = [...new Set(W.plates.flatMap(p => p.on.map(q => q.name)))], lines = Math.max(1, Math.ceil(names.length / 2)), pw = .62, ph = .145;
  for (const p of W.plates) {
    solid.geo(new T.CylinderGeometry(.032, .038, 2.95, 7), at(p.x, 1.475, p.z), steel); solid.geo(new T.SphereGeometry(.05, 7, 5), at(p.x, 2.96, p.z), steel); W.post.add(p.x - 3, p.z - 3, p.x + 3, p.z + 3, [p.x, p.z, .08]);
    p.on.forEach((q, i) => {
      const k = names.indexOf(q.name), dx = Math.cos(q.a), dz = -Math.sin(q.a), y = 2.74 - i * .36, u0 = k % 2 / 2 + .004, u1 = u0 + .492, v1 = 1 - (k >> 1) / lines - .03 / lines, v0 = v1 - .94 / lines, P = (u, h, o) => [p.x + dx * (u + pw + .03) - dz * o, y + h, p.z + dz * (u + pw + .03) + dx * o];
      for (const g of [1, -1]) plate2.quad(P(-pw * g, -ph, .012 * g), P(pw * g, -ph, .012 * g), P(pw * g, ph, .012 * g), P(-pw * g, ph, .012 * g), [1, 1, 1], [u0, v0, u1, v0, u1, v1, u0, v1]);
    });
  }
  city.mat.plates = new T.MeshLambertMaterial({ vertexColors: true, map: later(paint(1024, lines * 120, g => names.forEach((n, k) => {
    const x = k % 2 * 512, y = (k >> 1) * 120; g.fillStyle = '#16539b'; g.fillRect(x, y, 512, 120); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.roundRect(x + 9, y + 9, 494, 102, 12); g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; let f = 66; do g.font = `700 ${f}px ${FONT}`; while (g.measureText(n).width > 462 && (f -= 2) > 24); g.fillText(n, x + 256, y + 60 + f * .35);
  }))) }); city.mat.plates.defines = { PACKED: '1.' }; city.add(plate2, 'plates', 40, 90);
  // ---------- name boards ----------
  const board = new Buf(), rows = Math.max(1, W.boards.length);
  W.boards.forEach((q, i) => {
    const c = Math.cos(q.a), s = Math.sin(q.a), P = (u, y, o) => [q.x + c * o - s * u, y, q.z - s * o - c * u], w = 1.9, y0 = 1.9 + q.up, y1 = 2.65 + q.up, v = 1 - (i + 1) / rows, e = 1 / rows;
    board.quad(P(-w, y0, .06), P(w, y0, .06), P(w, y1, .06), P(-w, y1, .06), [1, 1, 1], [0, v + e * .03, 1, v + e * .03, 1, v + e * .97, 0, v + e * .97]);
    solid.quad(P(w, y0, -.02), P(-w, y0, -.02), P(-w, y1, -.02), P(w, y1, -.02), steel); for (const u of [-1.6, 1.6]) { const p = P(u, 0, .02); solid.box(p[0], 0, y1 + .05, p[2], .05, .05, q.a, steel); }
  });
  city.mat.board = new T.MeshLambertMaterial({ vertexColors: true, map: later(paint(512, rows * 100, (g) => W.boards.forEach((q, i) => {
    const y = i * 100, c = { school: '#1d4f91', park: '#2f7a45', mosque: '#1f6f66', office: '#9c2a2a' }[q.k] || '#1d4f91'; g.fillStyle = c; g.fillRect(0, y, 512, 100); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(6, y + 6, 500, 88);
    g.fillStyle = '#fff'; g.textAlign = 'center'; let f = 50; do g.font = `700 ${f}px ${FONT}`; while (g.measureText(q.name).width > 470 && (f -= 2) > 20); g.fillText(q.name, 256, y + 50 + f * .36);
  }))) });
  city.mat.board.defines = { PACKED: '1.' }; city.add(shop, 'shop', 40, undefined, true); city.add(board, 'board', 40);
  city.add(grass, 'earth', 11); city.add(stone, 'walk', 11); city.add(line, 'line', 12.5); city.addBySize(solid.join(kerb), 'plain', 40, 560, true, [[.07, 120], [.5, 230], [2.2, 340]]); city.add(fine, 'plain', 40, 230, true);

  const OFF = ['#3d1412', '#3d3110', '#123a1d'], ON = ['#ff3b2c', '#ffc22e', '#3dff6e']; let last = '';
  return {
    update(t) { const st = W.lights.flatMap(l => l.ins.map(q => lightOf(l, q, t))), k = st.join(''); if (k === last) return; last = k; bulbs.forEach((b, i) => lamp.setColorAt(i, C.set(st[Math.floor(i / 3)] === 2 - b.k ? ON[b.k] : OFF[b.k]))); lamp.instanceColor.needsUpdate = true; },
    // crossing signs; called once the crossings are known
    zebras() { const b = new Buf(); for (const z of W.zebras) for (const g of [-1, 1]) { const o = z.w / 2 + 1, x = z.x - z.dz * o * g - z.dx * 2.2 * g, y = z.z + z.dx * o * g - z.dz * 2.2 * g, a = Math.atan2(-z.dz, z.dx), r = Math.atan2(-z.dx * g, -z.dz * g); b.geo(new T.CylinderGeometry(.035, .035, 2.5, 6, 1, true), at(x, 1.25, y), steel); b.box(x, 1.85, 2.5, y, .025, .33, a, rgb('#1f62b3'), true); W.post.add(x - 3, y - 3, x + 3, y + 3, [x, y, .1]); signs.push([x - z.dx * .035 * g, 2.175, y - z.dz * .035 * g, r]); } city.add(b, 'plain', 40, 560); const g = new Buf(), c = rgb('#eceae2'); for (const z of W.zebras) for (let o = -z.w / 2 + .5; o < z.w / 2 - .3; o += 1) { const P = (u, v) => [z.x + z.dx * u - z.dz * v, 0, z.z + z.dz * u + z.dx * v]; g.quad(P(-1.6, o), P(-1.6, o + .5), P(1.6, o + .5), P(1.6, o), c); } city.add(g, 'line', 13); const pic = walker().image, q = new T.PlaneGeometry(.62, .62); for (const p of signs) city.poster(pic, q, at(p[0], p[1], p[2], 0, p[3]), { near: 260 }); },
  };
}
const signs = [];
let stopTex; const stop = () => stopTex ||= paint(128, 128, (g, w) => { const o = (r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.fill(); }; o(64, '#fff'); o(58, '#c8201f'); g.fillStyle = '#fff'; g.font = `700 50px ${FONT}`; g.textAlign = 'center'; g.fillText('DUR', 64, 82); });
const walker = () => paint(128, 128, (g, w) => { g.fillStyle = '#1f62b3'; g.fillRect(0, 0, w, w); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 8); g.lineTo(122, 116); g.lineTo(6, 116); g.fill(); g.fillStyle = '#15181b'; g.beginPath(); g.arc(66, 45, 7, 0, 7); g.fill(); g.strokeStyle = '#15181b'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(65, 56); g.lineTo(62, 78); g.lineTo(74, 104); g.moveTo(62, 78); g.lineTo(50, 104); g.moveTo(48, 72); g.lineTo(64, 60); g.lineTo(80, 74); g.stroke(); });
// traffic signs, painted once per kind
const plateTex = {}; const plate = k => plateTex[k] ||= k === 'stop' ? stop() : k === 'direction' ? paint(512, 256, (g, w, h) => {
  g.fillStyle = '#1c56a0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#fff'; g.font = `700 60px ${FONT}`; g.textAlign = 'left'; g.fillText('Şehir Merkezi', 120, 96); g.fillText('Adana', 120, 196);
  for (const [y, r] of [[76, -Math.PI / 2], [176, Math.PI]]) { g.save(); g.translate(64, y); g.rotate(r); g.fillRect(-28, -6, 36, 12); g.beginPath(); g.moveTo(32, 0); g.lineTo(4, -20); g.lineTo(4, 20); g.fill(); g.restore(); }
}) : paint(128, 128, g => {
  const tri = ['children', 'signals', 'rail', 'wround'].includes(k), round = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(64, 64, r, 0, 7); g.fill(); }, T3 = (m, c, up = 1) => { g.fillStyle = c; g.beginPath(); for (const [x, y] of [[64, 8 + m * 1.6], [124 - m * 1.5, 114 - m], [4 + m * 1.5, 114 - m]]) g.lineTo(x, up > 0 ? y : 122 - y); g.fill(); };
  if (tri) { T3(0, '#cf2a24'); T3(11, '#fff'); g.fillStyle = '#17191b'; if (k === 'signals') [['#cf2a24', 56], ['#e9a91d', 74], ['#2f9c4c', 92]].forEach(([c, y]) => { g.fillStyle = c; g.beginPath(); g.arc(64, y, 7.5, 0, 7); g.fill(); }); else if (k === 'children') for (const x of [52, 76]) { g.beginPath(); g.arc(x, 58, 6, 0, 7); g.fill(); g.fillRect(x - 5, 66, 10, 20); g.fillRect(x - 6, 86, 4, 14); g.fillRect(x + 2, 86, 4, 14); } else if (k === 'rail') { g.fillRect(38, 76, 52, 6); g.fillRect(38, 92, 52, 6); for (let q = 0; q < 5; q++) g.fillRect(40 + q * 11, 68, 5, 36); } else { g.strokeStyle = '#17191b'; g.lineWidth = 7; g.beginPath(); g.arc(64, 82, 15, .4, 5.6); g.stroke(); } }
  else if (k === 'yield') { T3(0, '#cf2a24', -1); T3(13, '#fff', -1); }
  else if (k === 'nopark' || k === 'nostop') { round(62, '#cf2a24'); round(51, '#1f57a8'); g.strokeStyle = '#cf2a24'; g.lineWidth = 11; for (const q of k === 'nostop' ? [1, -1] : [1]) { g.beginPath(); g.moveTo(64 - 38 * q, 26); g.lineTo(64 + 38 * q, 102); g.stroke(); } }
  else if (k === 'noentry') { round(62, '#cf2a24'); g.fillStyle = '#fff'; g.fillRect(22, 52, 84, 24); }
  else { round(62, '#cf2a24'); round(48, '#fff'); g.fillStyle = '#17191b'; if (/^\d/.test(k)) { g.font = `700 62px ${FONT}`; g.textAlign = 'center'; g.fillText(k, 64, 86); } else { g.strokeStyle = '#17191b'; g.lineWidth = 10; g.beginPath(); g.moveTo(80, 98); g.lineTo(80, 56); g.lineTo(44, 56); g.stroke(); g.beginPath(); g.moveTo(26, 56); g.lineTo(48, 40); g.lineTo(48, 72); g.fill(); g.strokeStyle = '#cf2a24'; g.lineWidth = 9; g.beginPath(); g.moveTo(28, 30); g.lineTo(100, 98); g.stroke(); } }
});
