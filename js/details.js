// What was seen in street photos of the open neighbourhoods, drawn in the style of the game:
// planted medians with painted kerbs, street furniture, traffic lights and a few landmarks.
// Photos were only looked at (Mapillary, asturksever, CC BY-SA 4.0). No photo is part of the game.
import * as T from '../vendor/three.module.min.js';
import { W, lightOf } from './world.js';
import { Buf, rgb, shade } from './buf.js';

const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const FONT = '"Barlow Semi Condensed",Arial,sans-serif';

// tree kinds 7 to 12 of city.js; posts are turned along the street (local x = along)
export function streetKinds(mk, trunk, leaf, ico, M) {
  return [
    mk(b => { b.geo(new T.CylinderGeometry(.17, .26, 4.6, 6, 1, true), M(0, 2.3, 0), rgb('#a89c86')); const c = leaf('#6f9a45', 3.4, 9.5); b.geo(ico, M(0, 6, 0, 2.5, 2.3, 2.5), c); b.geo(ico, M(.9, 7.9, .4, 1.8, 1.7, 1.8, 1), c); b.geo(ico, M(-1, 7.3, -.5, 1.7, 1.5, 1.7, 2), c); }),
    mk(b => { trunk(b, .1, 1.7); b.geo(ico, M(0, 2.5, 0, 1.05, 1, 1.05), leaf('#5f8f43', 1.5, 3.5)); }),
    mk(b => { for (const [x, z] of [[.18, 0], [-.14, .12], [-.05, -.18]]) b.geo(new T.CylinderGeometry(.05, .07, 1.7, 5, 1, true), M(x, .85, z), rgb('#7d6a52')); const c = leaf('#5d8748', 1.1, 3.6); b.geo(ico, M(0, 2.3, 0, 1.25, 1.1, 1.25), c); const P = ['#e86f9c', '#f29bbb', '#d9567f'].map(rgb); for (let i = 0; i < 48; i++) { const a = i * 2.4, y = 1 - 2 * (i + .5) / 48, r = Math.sqrt(1 - y * y); if (y < -.55) continue; b.geo(new T.OctahedronGeometry(.15), M(Math.cos(a) * r * 1.2, 2.35 + y * 1.1, Math.sin(a) * r * 1.2), P[i % 3]); } }),
    mk(b => b.geo(ico, M(0, .55, 0, .8, .68, .8), leaf('#4d7c3a', 0, 1.2))),
    mk(b => { const c = rgb('#a9b0b3'); b.geo(new T.CylinderGeometry(.06, .11, 8.6, 7, 1, true), M(0, 4.3, 0), c); for (const s of [-1, 1]) { b.geo(new T.BoxGeometry(.07, .07, 1.9), at(0, 8.75, s * .92, -s * .22), c); b.geo(new T.BoxGeometry(.2, .1, .62), at(0, 8.96, s * 2), rgb('#e9e7db')); } }),
    // keep-right sign at both ends of a median
    mk(b => { b.geo(new T.CylinderGeometry(.035, .035, 2.1, 6, 1, true), M(0, 1.05, 0), rgb('#8d9497')); for (const s of [-1, 1]) { b.geo(new T.CylinderGeometry(.36, .36, .03, 20), at(s * .04, 2.1, 0, 0, 0, Math.PI / 2), rgb('#f4f4f0')); b.geo(new T.CylinderGeometry(.33, .33, .03, 20), at(s * .05, 2.1, 0, 0, 0, Math.PI / 2), rgb('#1f62b3')); b.geo(new T.BoxGeometry(.02, .34, .08), at(s * .07, 2.13, s * .04, s * -.7), rgb('#ffffff')); b.geo(new T.BoxGeometry(.02, .2, .08), at(s * .07, 1.98, s * .1), rgb('#ffffff')); b.geo(new T.BoxGeometry(.02, .08, .2), at(s * .07, 1.98, s * .1), rgb('#ffffff')); } for (let k = 0; k < 4; k++) b.geo(new T.BoxGeometry(.09, .22, .34), at(0, .5 + k * .22, 0), rgb(k % 2 ? '#25282b' : '#f3c01c')); }),
  ];
}

export function addDetails(city, scene) {
  const grass = new Buf(), kerb = new Buf(), solid = new Buf(), white = rgb('#eceae2'), red = rgb('#c4473a'), grey = rgb('#c9c5bb'), steel = rgb('#8d9497'), line = new Buf();
  // ---------- medians ----------
  for (const m of W.medians) {
    city.poly(grass, [m.p], 0, rgb('#86a556'), 5); let run = 0; const n = m.p.length, cw = T.ShapeUtils.area(m.p.map(p => new T.Vector2(p[0], -p[1]))) < 0;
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
  const sign = (tex, w, h, x, y, z, ry, o = {}) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: tex, ...o })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };
  for (const t of W.things) {
    const c = Math.cos(t.a), s = Math.sin(t.a), P = (u, v) => [t.x + c * u - s * v, t.z - s * u - c * v], B = (u, v, y0, y1, w, d, col) => { const p = P(u, v); solid.box(p[0], y0, y1, p[1], w, d, t.a, typeof col === 'string' ? rgb(col) : col, true); };
    if (t.k === 'ceyhan') {
      B(0, 0, 0, .45, 5.3, .7, '#d9d3c6'); B(0, 0, .45, .55, 5.1, .6, '#f4f1ea');
      const word = side => paint(1024, 200, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = side; g.font = `700 205px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('CEYHAN', 230, 178, 770); g.fillStyle = side === '#ffffff' ? '#e0393b' : '#a02326'; g.beginPath(); g.moveTo(110, 186); g.bezierCurveTo(-40, 90, 20, 5, 75, 18); g.bezierCurveTo(95, 22, 108, 40, 110, 55); g.bezierCurveTo(112, 40, 125, 22, 145, 18); g.bezierCurveTo(200, 5, 260, 90, 110, 186); g.fill(); });
      const face = word('#ffffff'), edge = word('#b9b4a8'); for (let k = -3; k <= 3; k++) { const p = P(0, k * .05); sign(edge, 9.6, 1.9, p[0], 1.5, p[1], t.a, { alphaTest: .5 }); } for (const g of [1, -1]) { const p = P(0, -g * .2); sign(face, 9.6, 1.9, p[0], 1.5, p[1], t.a + (g > 0 ? 0 : Math.PI), { alphaTest: .5 }); }
    } else if (t.k === 'crossing') {
      B(0, 0, 0, 1.15, .22, .3, '#e0a91b'); const p = P(0, 0); for (let k = 0; k < 9; k++) solid.geo(new T.BoxGeometry(.1, .56, .1), new T.Matrix4().makeTranslation(p[0], 1.05, p[1]).multiply(new T.Matrix4().makeRotationY(t.a)).multiply(at(Math.sin(.12) * (k + .5) * .56, Math.cos(.12) * (k + .5) * .56, 0, 0, 0, -.12)), k % 2 ? white : red);
      B(1, 0, 0, 2.6, .04, .04, steel); const q = P(1, 0); for (const r of [.7, -.7]) solid.geo(new T.BoxGeometry(1.15, .16, .05), new T.Matrix4().makeTranslation(q[0], 2.65, q[1]).multiply(new T.Matrix4().makeRotationY(t.a)).multiply(at(0, 0, .03, 0, 0, r)), r > 0 ? white : red);
      for (const r of [0, Math.PI]) sign(stop(), .72, .72, q[0] + Math.sin(t.a + r) * .06, 1.85, q[1] + Math.cos(t.a + r) * .06, t.a + r, { alphaTest: .5 });
    } else if (t.k === 'cabin') { B(0, 0, 0, 2.5, 1.2, 1, '#eeb51d'); B(0, 0, 2.5, 2.65, 1.4, 1.2, '#f6efe0'); for (const g of [-1, 1]) { B(0, g * .99, 1.05, 1.95, .8, .03, '#4a5d68'); B(g * 1.19, 0, 1.05, 1.95, .03, .6, '#4a5d68'); } }
    else if (t.k === 'flag') {
      solid.geo(new T.CylinderGeometry(.07, .14, 15, 8), at(t.x, 7.5, t.z), rgb('#e6e8e8')); const geo = new T.PlaneGeometry(4.5, 3, 12, 1); geo.translate(2.3, 0, 0); { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 1.9) * .16 * p.getX(i) / 3); geo.computeVertexNormals(); }
      const m = new T.Mesh(geo, new T.MeshLambertMaterial({ side: T.DoubleSide, map: paint(384, 256, (g, w, h) => { g.fillStyle = '#e30a17'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 64, 0, 7); g.fill(); g.fillStyle = '#e30a17'; g.beginPath(); g.arc(144, 128, 51, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 12.2 : 32, k = Math.PI + i * Math.PI / 5; g.lineTo(213 + Math.cos(k) * r, 128 + Math.sin(k) * r); } g.fill(); }) })); m.position.set(t.x, 13.2, t.z); m.rotation.y = .5; m.castShadow = true; scene.add(m);
    } else if (t.k === 'cafe') {
      { const q = [P(-9, -4.5), P(9, -4.5), P(9, 4.5), P(-9, 4.5)]; city.poly(grass, [q], 0, rgb('#9aa866'), 5); }
      const col = ['#c8473b', '#e9b43c', '#3f8f6b', '#3f6fa5']; for (let k = 0; k < 4; k++) { const [x, z] = P(-6 + k * 4, k % 2 ? 1.2 : -1.2); solid.geo(new T.CylinderGeometry(.04, .04, 2.4, 6), at(x, 1.2, z), white); solid.geo(new T.ConeGeometry(1.75, .6, 8), at(x, 2.5, z), (px, py, pz) => Math.floor((Math.atan2(pz - z, px - x) + 3.2) / .785) % 2 ? rgb('#f6f1e6') : rgb(col[k])); solid.geo(new T.CylinderGeometry(.5, .5, .06, 10), at(x, .74, z), rgb('#b98a58')); for (const a of [0, 1.57, 3.14, 4.71]) { solid.box(x + Math.cos(a) * .95, .4, .47, z + Math.sin(a) * .95, .22, .22, -a, rgb('#d8cbb0'), true); solid.box(x + Math.cos(a) * 1.16, .1, .9, z + Math.sin(a) * 1.16, .03, .22, -a, rgb('#d8cbb0')); } }
      for (const g of [-1, 1]) B(g * 8.4, 0, 0, 3.4, .05, .05, steel); const f = ['#d9483b', '#f2c33c', '#3e9a63', '#3c78b8', '#f4f1ea'].map(rgb); for (let k = 0; k < 24; k++) { const u = -8.2 + k * .7, y = 3.35 - .7 * (1 - ((u - .1) / 8.4) ** 2), p = P(u, 0), q = P(u + .42, 0), m = P(u + .21, 0); solid.quad([p[0], y, p[1]], [m[0], y - .42, m[1]], [q[0], y, q[1]], [q[0], y, q[1]], f[k % 5]); solid.quad([q[0], y, q[1]], [m[0], y - .42, m[1]], [p[0], y, p[1]], [p[0], y, p[1]], f[k % 5]); }
    }
  }
  city.add(grass, 'earth', 11); city.add(line, 'line', 12.5); for (const b of [kerb, solid]) { const m = city.add(b, 'plain', 40); if (m && b === solid) m.castShadow = true; }

  const OFF = ['#3d1412', '#3d3110', '#123a1d'], ON = ['#ff3b2c', '#ffc22e', '#3dff6e']; let last = '';
  return {
    update(t) { const st = W.lights.flatMap(l => l.ins.map(q => lightOf(l, q, t))), k = st.join(''); if (k === last) return; last = k; bulbs.forEach((b, i) => lamp.setColorAt(i, C.set(st[Math.floor(i / 3)] === 2 - b.k ? ON[b.k] : OFF[b.k]))); lamp.instanceColor.needsUpdate = true; },
    // crossing signs; called once the crossings are known
    zebras() { const b = new Buf(); for (const z of W.zebras) for (const g of [-1, 1]) { const o = z.w / 2 + 1, x = z.x - z.dz * o * g - z.dx * 2.2 * g, y = z.z + z.dx * o * g - z.dz * 2.2 * g, a = Math.atan2(-z.dz, z.dx), r = Math.atan2(-z.dx * g, -z.dz * g); b.geo(new T.CylinderGeometry(.035, .035, 2.5, 6, 1, true), at(x, 1.25, y), steel); b.box(x, 1.85, 2.5, y, .025, .33, a, rgb('#1f62b3'), true); W.post.add(x - 3, y - 3, x + 3, y + 3, [x, y, .1]); signs.push([x - z.dx * .035 * g, 2.175, y - z.dz * .035 * g, r]); } const m = city.add(b, 'plain', 40); if (m) m.castShadow = false; const i = new T.InstancedMesh(new T.PlaneGeometry(.62, .62), new T.MeshLambertMaterial({ map: walker() }), Math.max(1, signs.length)); signs.forEach((p, k) => i.setMatrixAt(k, at(p[0], p[1], p[2], 0, p[3]))); i.count = signs.length; i.computeBoundingSphere(); scene.add(i); },
  };
}
const signs = [];
let stopTex; const stop = () => stopTex ||= paint(128, 128, (g, w) => { const o = (r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.fill(); }; o(64, '#fff'); o(58, '#c8201f'); g.fillStyle = '#fff'; g.font = `700 50px ${FONT}`; g.textAlign = 'center'; g.fillText('DUR', 64, 82); });
const walker = () => paint(128, 128, (g, w) => { g.fillStyle = '#1f62b3'; g.fillRect(0, 0, w, w); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 8); g.lineTo(122, 116); g.lineTo(6, 116); g.fill(); g.fillStyle = '#15181b'; g.beginPath(); g.arc(66, 45, 7, 0, 7); g.fill(); g.strokeStyle = '#15181b'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(65, 56); g.lineTo(62, 78); g.lineTo(74, 104); g.moveTo(62, 78); g.lineTo(50, 104); g.moveTo(48, 72); g.lineTo(64, 60); g.lineTo(80, 74); g.stroke(); });
