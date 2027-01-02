// Schools, kindergartens and parks: facade, entrance, fence, gate, playground, sports court, flag, children.
// Which building and yard belongs to which name comes from tools/details.json ("site" of a board).
import * as T from '../vendor/three.module.min.js';
import { W, buildingAt, asphaltAt } from './world.js';
import { Buf, rgb, shade } from './buf.js';
import { pad } from './bodyparts.js';
import { person, wear, look, kid as child } from './people.js';

const FONT = '"Barlow Semi Condensed",Arial,sans-serif', GAY = ['#e2503f', '#f4b92f', '#3f9f5c', '#3b82c4', '#8d5bb0', '#f08a3c'].map(rgb), WHITE = rgb('#f4f2ec'), STEEL = rgb('#9aa3a6');
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const E3 = new T.Euler(), Q = new T.Quaternion(), ONE = new T.Vector3(1, 1, 1), mat = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), Q.setFromEuler(E3.set(rx, ry, rz)).clone(), ONE);

// painted wall of the kindergarten: sun, rainbow, hills, flowers and children holding hands
const mural = () => paint(1024, 420, (g, w, h) => {
  g.fillStyle = '#9fdcf2'; g.fillRect(0, 0, w, h); const disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  for (let i = 0; i < 12; i++) { g.save(); g.translate(130, 105); g.rotate(i * .5236); g.fillStyle = '#ffc93a'; g.fillRect(70, -7, 34, 14); g.restore(); } disc(130, 105, 58, '#ffd94f'); disc(112, 95, 6, '#5a3b16'); disc(148, 95, 6, '#5a3b16'); g.strokeStyle = '#5a3b16'; g.lineWidth = 6; g.beginPath(); g.arc(130, 108, 26, .4, 2.74); g.stroke();
  ['#e2503f', '#f08a3c', '#f9d548', '#58b368', '#3b82c4', '#8d5bb0'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 19; g.beginPath(); g.arc(560, 330, 262 - i * 19, Math.PI, 0); g.stroke(); });
  for (const [x, y] of [[300, 80], [800, 70], [930, 140]]) for (const d of [-34, 0, 34]) disc(x + d, y + (d ? 8 : 0), d ? 24 : 32, '#ffffff');
  g.fillStyle = '#6fbf57'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, 318 + Math.sin(x * .008) * 26); g.lineTo(w, h); g.fill();
  const P = ['#e2503f', '#f4b92f', '#3b82c4', '#8d5bb0', '#f08a3c', '#2f9c8c'], S = ['#e2b18b', '#d09b74', '#edc6a2']; for (let i = 0; i < 6; i++) { const x = 350 + i * 84, y = 268 + Math.sin(x * .008) * 20; g.strokeStyle = S[i % 3]; g.lineWidth = 9; g.beginPath(); g.moveTo(x - 42, y + 34); g.lineTo(x, y + 26); g.lineTo(x + 42, y + 34); g.stroke(); g.fillStyle = P[i]; g.beginPath(); if (i % 2) { g.moveTo(x, y + 8); g.lineTo(x + 28, y + 72); g.lineTo(x - 28, y + 72); } else g.rect(x - 15, y + 10, 30, 56); g.fill(); g.fillStyle = '#33415c'; g.fillRect(x - 12, y + 68, 9, 26); g.fillRect(x + 4, y + 68, 9, 26); disc(x, y - 8, 22, ['#3a2618', '#5b3a22', '#1f1712'][i % 3]); disc(x, y - 4, 19, S[i % 3]); disc(x - 7, y - 6, 2.6, '#26170f'); disc(x + 7, y - 6, 2.6, '#26170f'); g.strokeStyle = '#a3453a'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 8, .4, 2.74); g.stroke(); }
  for (let i = 0; i < 16; i++) { const x = 20 + i * 66, y = 372 + (i * 37) % 30; g.fillStyle = '#3f8f45'; g.fillRect(x - 2, y, 4, 30); for (let k = 0; k < 5; k++) disc(x + Math.cos(k * 1.257) * 9, y + Math.sin(k * 1.257) * 9, 7, P[i % 6]); disc(x, y, 6, '#fff2b0'); }
  g.strokeStyle = '#ffffff'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14);
});
const title = (name, kid) => paint(1024, 150, (g, w, h) => {
  g.fillStyle = kid ? '#ffffff' : '#8f2a26'; g.fillRect(0, 0, w, h); g.strokeStyle = kid ? '#f4b92f' : '#f4f2ec'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16); let f = 92; do g.font = `700 ${f}px ${FONT}`; while (g.measureText(name).width > 940 && (f -= 3) > 30);
  g.textAlign = 'left'; let x = (w - g.measureText(name).width) / 2; [...name].forEach((c, i) => { g.fillStyle = kid ? ['#e2503f', '#e08a12', '#2f8f4e', '#2f73b8', '#8d5bb0'][i % 5] : '#fff'; g.fillText(c, x, h / 2 + f * .36); x += g.measureText(c).width; });
});
const flagTex = () => paint(384, 256, (g, w, h) => { g.fillStyle = '#e30a17'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 64, 0, 7); g.fill(); g.fillStyle = '#e30a17'; g.beginPath(); g.arc(144, 128, 51, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 12.2 : 32, a = Math.PI + i * Math.PI / 5; g.lineTo(212 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.fill(); });

// free ground in a yard: as far as possible from its edge, from trees and from what stands there already
function spot(s, r, room) {
  const P = s.p, X = P.map(p => p[0]), Z = P.map(p => p[1]), trees = W.trees.flat().filter(t => t[0] > Math.min(...X) - 4 && t[0] < Math.max(...X) + 4 && t[1] > Math.min(...Z) - 4 && t[1] < Math.max(...Z) + 4); let best = null, top = room;
  const inside = (x, z) => { let o = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > z !== P[j][1] > z && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) o = !o; return o; };
  for (let x = Math.min(...X) + 2; x < Math.max(...X); x += 2) for (let z = Math.min(...Z) + 2; z < Math.max(...Z); z += 2) { if (!inside(x, z) || buildingAt(x, z) || asphaltAt(x, z) || [0, 1, 2, 3, 4, 5, 6, 7].some(k => { const a = x + Math.cos(k * .785) * (r + 1), b = z + Math.sin(k * .785) * (r + 1); return !inside(a, b) || buildingAt(a, b) || asphaltAt(a, b); })) continue; const d = Math.min(9, ...s.items.map(t => Math.hypot(t.x - x, t.z - z) - (t.r || 2)), ...trees.map(t => Math.hypot(t[0] - x, t[1] - z) - .8), s.gate ? Math.hypot(s.gate.x - x, s.gate.z - z) : 9) - r; if (d > top) { top = d; best = { x, z }; } }
  return best;
}
let stone; const stele = () => stone ||= paint(256, 256, (g, w) => { g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, w, w); g.strokeStyle = '#8a6a34'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, w - 16); g.textAlign = 'center'; g.fillStyle = '#7a5a28'; g.font = `700 50px ${FONT}`; g.fillText('ATATÜRK', 128, 176); g.font = `600 23px ${FONT}`; g.fillText('Yurtta sulh, cihanda sulh', 128, 214, 224);
  // moon and star in a wreath of laurel
  g.save(); g.translate(128, 76); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const a = .35 + i * .3; g.save(); g.scale(s, 1); g.rotate(-a + Math.PI / 2); g.translate(48, 0); g.rotate(1.1); g.beginPath(); g.ellipse(0, 0, 11, 4.4, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#c8322c'; g.beginPath(); g.arc(-5, 0, 24, 0, 7); g.fill(); g.fillStyle = '#f4f1e8'; g.beginPath(); g.arc(2, 0, 19, 0, 7); g.fill(); g.fillStyle = '#c8322c'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 4 : 10.5, a = Math.PI + i * Math.PI / 5; g.lineTo(17 + Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.restore(); });

export function addSites(city, scene, solid, sign, fine) {
  const deck = new Buf(), paintB = new Buf(); let flag, wall;
  for (const s of W.sites) {
    if (s.k === 'park') { const a = s.items[0]?.a || 0, f = spot(s, 2.6, .5); if (f) s.items.push({ k: 'fountain', ...f, a, r: 2.6 }); if (!s.items.some(t => t.k === 'arbor')) { const q = spot(s, 2.2, .4); if (q) s.items.push({ k: 'arbor', ...q, a, r: 2.4 }); } for (let n = 0; n < 2; n++) { const q = spot(s, 1, .3); if (q) s.items.push({ k: 'seat', ...q, a: a + n * 1.571, r: 1.2 }); } }
    if (s.k === 'school') { const t = s.items.find(t => t.k === 'flag'); if (t) for (const o of [3, -3, 4.5, -4.5]) { const x = t.x + Math.cos(t.a) * o, z = t.z - Math.sin(t.a) * o; if (![0, 1, 2, 3].some(k => buildingAt(x + Math.cos(k * 1.571) * 1.3, z + Math.sin(k * 1.571) * 1.3))) { s.items.push({ k: 'bust', x, z, a: t.a, r: 1 }); break; } } }
    const kid = s.k === 'kinder', ccw = T.ShapeUtils.area(s.p.map(p => new T.Vector2(p[0], -p[1]))) > 0;
    // ---------- building ----------
    for (const b of s.b) {
      const top = b.h, n = b.p.length, out = T.ShapeUtils.area(b.p.map(p => new T.Vector2(p[0], -p[1]))) > 0 ? 1 : -1, trim = rgb(b.look[1]);
      for (let i = 0; i < n; i++) {
        const a = b.p[i], e = b.p[(i + 1) % n], L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L < .4) continue; const ux = (e[0] - a[0]) / L, uz = (e[1] - a[1]) / L, nx = -uz * out, nz = ux * out, ang = Math.atan2(-uz, ux);
        const bar = (t, w, y0, y1, d, c, o = 0) => solid.box(a[0] + ux * t + nx * (d / 2 + o), y0, y1, a[1] + uz * t + nz * (d / 2 + o), w / 2, d / 2, ang, c, true), m = Math.max(1, Math.round(L / 2.2));
        for (let k = 0; k < m; k++) { bar((k + .5) * L / m, L / m, 0, .75, .07, kid ? GAY[(k + i) % 6] : shade(trim, .8)); if (kid) bar((k + .5) * L / m, L / m * .62, top, top + .5 + (k % 2) * .28, .12, GAY[(k + i + 2) % 6], -.14); }
        for (let f = 1; f < (b.fl || 2); f++) bar(L / 2, L, f * 3.1 - .12, f * 3.1 + .16, .08, kid ? rgb('#ffffff') : trim);
        bar(L / 2, L, top - .32, top + .06, .16, kid ? trim : shade(trim, .92)); if (!kid && L > 12) for (let t = 0; t <= L + .01; t += L / Math.round(L / 13.2)) bar(Math.min(L - .25, Math.max(.25, t)), .5, 0, top, .14, trim);
      }
    }
    // ---------- entrance: canopy, door, steps, name; pencils and a mural at the kindergarten ----------
    if (s.ent) {
      const e = s.ent, ry = Math.atan2(e.nx, e.nz), ux = Math.cos(ry), uz = -Math.sin(ry), P = (u, o) => [e.x + ux * u + e.nx * o, e.z + uz * u + e.nz * o], box = (u, o, y0, y1, w, d, c) => { const p = P(u, o); solid.box(p[0], y0, y1, p[1], w, d, ry, c, true); }, trim = s.b[0] ? rgb(s.b[0].look[1]) : GAY[0], w = Math.min(4.2, Math.max(2.2, e.L * .3));
      box(0, .1, 0, 2.7, 1.5, .12, rgb('#eef1f0')); for (const g of [-1, 1]) { box(g * .66, .2, .1, 2.35, .56, .06, rgb('#3e5a6b')); box(g * .1, .28, 1, 1.35, .03, .03, STEEL); } box(0, .9, 0, .14, 2, .9, rgb('#d8d2c6')); box(0, .6, 0, .26, 1.7, .6, rgb('#cac4b7'));
      box(0, 1.2, 2.95, 3.2, w / 2 + .5, 1.3, kid ? GAY[1] : trim); for (const g of [-1, 1]) {
        if (!kid) { box(g * w / 2, 2.2, 0, 2.95, .14, .14, WHITE); continue; }
        const p = P(g * (w / 2 + .1), 2.1), c = GAY[g < 0 ? 0 : 3]; solid.geo(new T.CylinderGeometry(.24, .24, 3.5, 6), mat(p[0], 1.75, p[1]), c); solid.geo(new T.CylinderGeometry(.245, .245, .24, 6), mat(p[0], .2, p[1]), rgb('#f2a8b6')); solid.geo(new T.CylinderGeometry(.07, .24, .5, 6), mat(p[0], 3.75, p[1]), rgb('#eccb98')); solid.geo(new T.ConeGeometry(.07, .18, 6), mat(p[0], 4.09, p[1]), c);
      }
      const q = P(0, kid ? 2.56 : .32), tw = kid ? 5.4 : Math.min(9, Math.max(5, e.L * .8)); sign(title(s.name, kid), tw, tw * .147, q[0], kid ? 3.62 : 3.75, q[1], ry); if (kid) { box(0, 2.45, 3.2, 4.02, tw / 2, .05, WHITE); wall ||= mural(); const u = w / 2 + 3.9, side = e.L / 2 > u + 1 ? 1 : 0; if (side) { const m = P(u, .2); sign(wall, 5.2, 2.13, m[0], 1.95, m[1], ry); } }
    }
    // ---------- fence and gate ----------
    const low = s.name === 'NAMIK KEMAL İLKOKULU' ? '#dca79d' : '#ddd3c0';   // its garden wall is pink (Mapillary, 2019)
    if (s.k !== 'park') s.p.forEach((a, i) => {
      const b = s.p[(i + 1) % s.p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .3) return; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ang = Math.atan2(-uz, ux), t0 = (s.gate.x - a[0]) * ux + (s.gate.z - a[1]) * uz, off = Math.abs((s.gate.x - a[0]) * -uz + (s.gate.z - a[1]) * ux), g = off < .4 && t0 > 0 && t0 < L ? t0 : -99;
      const run = (p, q) => { const l = q - p; if (l < .2) return; const c = t => [a[0] + ux * t, a[1] + uz * t], m = c((p + q) / 2); solid.box(m[0], 0, .48, m[1], l / 2, .11, ang, rgb(kid ? '#f3e4bd' : low)); const r = kid ? WHITE : rgb('#3d6b57'); for (const y of kid ? [.72, 1.2] : [.62, 1.5]) fine.box(m[0], y, y + .05, m[1], l / 2, .025, ang, r, true);
        const n = Math.max(1, Math.round(l / (kid ? .34 : .42))); for (let k = 0; k <= n; k++) { const v = c(p + l * k / n), big = k % (kid ? 9 : 7) === 0; if (kid) { fine.box(v[0], .52, 1.34 + (k % 2) * .1, v[1], .07, .03, ang, GAY[Math.floor(k / 3) % 6]); } else if (!big) fine.box(v[0], .48, 1.55, v[1], .012, .012, ang, r); if (big) solid.box(v[0], 0, kid ? 1.5 : 1.75, v[1], .09, .09, ang, kid ? WHITE : rgb(low)); } };
      if (g < 0) return run(0, L); run(0, g - 1.75); run(g + 1.75, L); for (const d of [-1.6, 1.6]) { const x = a[0] + ux * (g + d), z = a[1] + uz * (g + d); solid.box(x, 0, 2.85, z, .17, .17, ang, kid ? GAY[d < 0 ? 0 : 3] : rgb('#8f2a26')); }
      for (const d of [-1, 1]) { const h = ang + d * 1.15, x = a[0] + ux * (g + d * 1.42), z = a[1] + uz * (g + d * 1.42), v = d * (ccw ? 1 : 1); for (let k = 0; k < 6; k++) { const o = .12 + k * .23, px = x - Math.cos(ang) * v * o * .42, pz = z + Math.sin(ang) * v * o * .42, qx = s.gate.nx * -o * .9, qz = s.gate.nz * -o * .9; fine.box(px + qx, .12, 1.5, pz + qz, .03, .03, h, kid ? GAY[k % 6] : rgb('#3d6b57')); } }
    });
    // ---------- what stands in the yard ----------
    const play = [];
    for (const t of s.items) {
      const ring = (b, r, c, y = .02, n = 28) => { const k = typeof c === 'string' ? rgb(c) : c; for (let i = 0; i < n; i++) { const A = i / n * 6.2832, B = (i + 1) / n * 6.2832, p = A => [t.x + Math.cos(A) * r, y, t.z - Math.sin(A) * r]; b.quad([t.x, y, t.z], p(A), p(B), p(B), k); } };
      const c = Math.cos(t.a), q = Math.sin(t.a), P = (u, v) => [t.x + c * u - q * v, t.z - q * u - c * v], box = (u, v, y0, y1, w, d, col, a = 0) => { const p = P(u, v); solid.box(p[0], y0, y1, p[1], w, d, t.a + a, typeof col === 'string' ? rgb(col) : col, true); }, geo = (g, u, v, y, col, rx = 0, ry = 0, rz = 0) => { const p = P(u, v); solid.geo(g, mat(p[0], y, p[1], rx, t.a + ry, rz), typeof col === 'string' ? rgb(col) : col); };
      if (t.k === 'flag') { geo(new T.CylinderGeometry(.045, .08, 9, 8), 0, 0, 4.5, WHITE); box(0, 0, 0, .35, .6, .6, '#d8d2c6'); geo(new T.SphereGeometry(.1, 8, 6), 0, 0, 9.05, '#e0b53a'); flag ||= flagTex(); const g = new T.PlaneGeometry(2.1, 1.4, 10, 1), a = g.attributes.position; g.translate(1.1, 0, 0); for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 3.4) * .09 * a.getX(i) / 2); g.computeVertexNormals(); city.poster(flag.image, g, mat(t.x, 8.1, t.z, 0, .5), { both: true, cast: true }); }
      // the memorial of every school yard: a stone of white marble with his name and his words in bronze, flowers at its foot; it looks to the gate
      if (t.k === 'bust') {
        const g = Math.atan2(-(s.gate.z - t.z), s.gate.x - t.x), q0 = Math.cos(g), q1 = Math.sin(g), at = (u, v) => [t.x + q0 * u - q1 * v, t.z - q1 * u - q0 * v], B = (u, v, y0, y1, w, d, col) => { const p = at(u, v); solid.box(p[0], y0, y1, p[1], w, d, g, rgb(col)); };
        B(0, 0, 0, .16, 1, 1.5, '#cfc9ba'); B(0, 0, .16, .32, .7, 1.2, '#e4dfd2'); B(-.1, 0, .32, 2.3, .16, .82, '#f4f1e8'); B(-.1, 0, 2.3, 2.38, .22, .9, '#dcd6c6'); for (const v of [-.98, .98]) { B(-.1, v, .32, 1.7, .13, .13, '#e9e4d8'); B(-.1, v, 1.7, 1.78, .17, .17, '#dcd6c6'); }
        const n = at(.075, 0); sign(stele(), 1.3, 1.3, n[0], 1.45, n[1], g + Math.PI / 2); for (let k = 0; k < 12; k++) { const A = k / 12 * 6.283, p = at(.48 + (k & 1) * .12, (k - 5.5) * .17); fine.geo(new T.IcosahedronGeometry(.09, 0), mat(p[0], .38, p[1]), rgb(k % 2 ? '#d8322c' : '#f4f2ec')); }
      }
      // a fountain as in a mosque yard: eight sides with tiles, water, a brass jet
      if (t.k === 'fountain') {
        const side = (r, y0, y1, w, d, col) => { for (let k = 0; k < 8; k++) { const A = k * .7854, p = P(Math.cos(A) * r, Math.sin(A) * r); solid.box(p[0], y0, y1, p[1], d, w, t.a + A, rgb(typeof col === 'string' ? col : col[k % 2])); } };
        ring(deck, 2.9, '#cbbfa8', .016, 24); side(1.72, 0, .5, .73, .1, ['#1f6f86', '#f2e8d2']); side(1.72, .5, .6, .8, .19, '#efe9db'); { const k = P(0, 0); solid.geo(new T.CircleGeometry(1.64, 12), mat(k[0], .44, k[1], -Math.PI / 2), rgb('#5fb4c8')); }
        for (let k = 0; k < 8; k++) { const A = k * .7854, p = P(Math.cos(A) * 1.83, Math.sin(A) * 1.83); fine.box(p[0], .18, .36, p[1], .012, .1, t.a + A, rgb(k % 2 ? '#1f6f86' : '#b5322b')); }
        geo(new T.CylinderGeometry(.14, .22, .95, 8), 0, 0, .47, '#efe9db'); geo(new T.CylinderGeometry(.62, .2, .2, 12), 0, 0, 1.02, '#efe9db'); geo(new T.CylinderGeometry(.07, .1, .4, 8), 0, 0, 1.3, '#efe9db'); geo(new T.SphereGeometry(.1, 8, 6), 0, 0, 1.55, '#d9a23c'); for (let k = 0; k < 4; k++) { const A = k * 1.571 + .4; geo(new T.CylinderGeometry(.018, .03, .62, 4), Math.cos(A) * .74, Math.sin(A) * .74, .72, '#e4f4f8'); } W.post.add(t.x - 4, t.z - 4, t.x + 4, t.z + 4, [t.x, t.z, 1.8]);
      }
      if (t.k === 'seat') { for (const v of [-.18, 0, .18]) box(0, v, .42, .47, .85, .07, '#a4703f'); for (const u of [-.65, .65]) box(u, 0, 0, .42, .05, .2, '#1f5f72'); for (const y of [.62, .8]) box(0, .27, y, y + .1, .85, .03, '#a4703f'); for (const u of [-1.25, 1.25]) { box(u, 0, 0, .42, .2, .2, '#b9674a'); geo(new T.IcosahedronGeometry(.27, 0), u, 0, .58, '#5b8a3c'); for (let k = 0; k < 4; k++) geo(new T.IcosahedronGeometry(.08, 0), u + Math.cos(k * 1.6) * .18, Math.sin(k * 1.6) * .18, .76, k % 2 ? '#e0567c' : '#d8322c'); } }
      if (t.k === 'court') {
        const w = t.r, d = t.d, quad = (u0, u1, v0, v1, y, col) => { const r = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)].map(p => [p[0], y, p[1]]); paintB.quad(...r, rgb(col)); }; quad(-w, w, -d, d, .015, '#3f7f6a'); quad(-w + .7, w - .7, -d + .7, d - .7, .02, '#b8593f');
        for (const [a, b, e, f] of [[-w + .7, w - .7, -d + .7, -d + .8], [-w + .7, w - .7, d - .8, d - .7], [-w + .7, -w + .8, -d + .7, d - .7], [w - .8, w - .7, -d + .7, d - .7], [-.05, .05, -d + .7, d - .7]]) quad(a, b, e, f, .025, '#f4f2ec');
        for (const g of [-1, 1]) { const u = g * (w - .9), i = u - g * w * .36; quad(Math.min(u, i), Math.max(u, i), -1.7, 1.7, .022, '#3b6ea5'); geo(new T.CylinderGeometry(.09, .1, 3.4, 8), g * (w - .25), 0, 1.7, '#39506b'); box(g * (w - .75), 0, 3.2, 3.3, .55, .06, '#39506b'); box(g * (w - 1.3), 0, 2.85, 3.85, .03, .85, '#f4f2ec'); box(g * (w - 1.335), 0, 3.05, 3.5, .02, .28, '#d8432f'); geo(new T.TorusGeometry(.23, .02, 6, 16), g * (w - 1.6), 0, 3.02, '#e2622f', Math.PI / 2); }
      }
      if (t.k === 'play') {
        play.push(t); ring(deck, t.r, '#4f9fc9', .015); ring(deck, t.r * .78, '#f0b63c', .02); ring(deck, t.r * .5, '#db5a48', .025);
        // tower with two roofs, slide, ladder and climbing bars
        for (const u of [-.75, .75]) for (const v of [-.75, .75]) geo(new T.CylinderGeometry(.065, .065, 3, 7), u, v, 1.5, GAY[3]); box(0, 0, 1.25, 1.37, .85, .85, GAY[1]); geo(new T.ConeGeometry(1.35, 1, 4), 0, 0, 3.45, GAY[0], 0, Math.PI / 4); for (const v of [-.78, .78]) box(0, v, 1.37, 1.95, .75, .04, GAY[v < 0 ? 2 : 4]);
        geo(new T.BoxGeometry(2.7, .07, .66), 2, 0, .74, GAY[2], 0, 0, -.47); for (const v of [-.36, .36]) geo(new T.BoxGeometry(2.75, .24, .06), 2, v, .86, GAY[1], 0, 0, -.47); box(3.35, 0, .1, .17, .28, .33, GAY[2]);
        for (let k = 0; k < 4; k++) box(-.95 - .1 * (3 - k), 0, .22 + k * .3, .29 + k * .3, .07, .38, GAY[0]); for (const v of [-.42, .42]) geo(new T.BoxGeometry(.06, 1.75, .06), -1.05, v, .78, WHITE, 0, 0, -.28);
        if (t.r > 4.6) { const v0 = -t.r * .62; for (const u of [-1.7, 1.7]) for (const g of [-1, 1]) geo(new T.CylinderGeometry(.05, .05, 2.5, 6), u, v0 + g * .5, 1.2, GAY[0], g * .41); geo(new T.CylinderGeometry(.05, .05, 3.5, 6), 0, v0, 2.34, GAY[1], 0, 0, Math.PI / 2); for (const u of [-.75, .75]) { for (const d of [-.2, .2]) box(u + d, v0, .58, 2.34, .012, .012, STEEL); box(u, v0, .52, .58, .25, .12, GAY[u < 0 ? 3 : 2]); } }
        if (t.r > 5.4) { const v0 = t.r * .6; geo(new T.BoxGeometry(2.9, .08, .24), -.6, v0, .52, GAY[4], 0, 0, .2); geo(new T.CylinderGeometry(.16, .22, .5, 8), -.6, v0, .25, STEEL); for (const g of [-1, 1]) box(-.6 + g * 1.05, v0, .55 + g * .21, .88 + g * .21, .025, .16, GAY[1]); geo(new T.CylinderGeometry(1, 1, .09, 14), 2.6, t.r * .5, .3, GAY[3]); geo(new T.CylinderGeometry(.07, .07, .8, 7), 2.6, t.r * .5, .6, STEEL); for (let k = 0; k < 4; k++) { const A = k * 1.571; box(2.6 + Math.cos(A) * .72, t.r * .5 + Math.sin(A) * .72, .34, .95, .03, .03, GAY[1]); } }
      }
      if (t.k === 'sand') { ring(deck, t.r, '#e8d29a', .02); for (let k = 0; k < 14; k++) { const A = k / 14 * 6.2832; box(Math.cos(A) * t.r, Math.sin(A) * t.r, 0, .32, t.r * .23, .11, GAY[k % 6], A + Math.PI / 2); } geo(new T.ConeGeometry(.6, .5, 10), .4, -.3, .25, '#dfc482'); geo(new T.CylinderGeometry(.14, .1, .24, 8), -.7, .5, .14, GAY[0]); geo(new T.CylinderGeometry(.14, .1, .24, 8), -.3, .9, .14, GAY[3]); play.push(t); }
      if (t.k === 'table') { geo(new T.CylinderGeometry(.16, .2, .55, 8), 0, 0, .27, WHITE); geo(new T.SphereGeometry(.85, 14, 6, 0, 6.3, 0, 1.5), 0, 0, .5, GAY[0]); for (let k = 0; k < 7; k++) { const A = k * .9; geo(new T.SphereGeometry(.1, 7, 5), Math.cos(A) * .52, Math.sin(A) * .52, 1.13, WHITE); } for (let k = 0; k < 4; k++) { const A = k * 1.571 + .6, u = Math.cos(A) * 1.45, v = Math.sin(A) * 1.45; geo(new T.CylinderGeometry(.09, .12, .28, 7), u, v, .14, WHITE); geo(new T.SphereGeometry(.28, 10, 5, 0, 6.3, 0, 1.5), u, v, .26, GAY[k + 1]); } }
      if (t.k === 'arbor') { for (const u of [-1.5, 1.5]) for (const v of [-1.2, 1.2]) box(u, v, 0, 2.5, .09, .09, '#8a5f3c'); geo(new T.ConeGeometry(2.6, 1, 4), 0, 0, 3, '#a8483a', 0, Math.PI / 4); box(0, 0, .7, .78, .8, .4, '#a4703f'); box(0, 0, 0, .7, .1, .1, '#6f4c30'); for (const v of [-.85, .85]) box(0, v, .4, .47, .8, .16, '#a4703f'); }
    }
    // ---------- children at play and a teacher; only drawn nearby ----------
    if (play.length) {
      const g = new T.Group(), R = k => { const v = Math.sin(k * 91.7 + s.p[0][0]) * 43758.5; return v - Math.floor(v); }; let n = 0; for (const t of play) for (let k = 0; k < (t.k === 'sand' ? 2 : 4); k++) { const A = R(n) * 6.28, r = t.r * (t.k === 'sand' ? .5 : .72 + R(n + 9) * .2), m = wear(child(R(n + 3)), false); m.position.set(t.x + Math.cos(A) * r, .03, t.z - Math.sin(A) * r); m.rotation.y = A - Math.PI / 2 + (R(n + 7) - .5); g.add(m); n++; }
      if (kid) { const t = play[0], m = person(.6, false); m.position.set(t.x + (s.gate.x - t.x) * .25, 0, t.z + (s.gate.z - t.z) * .25); g.add(m); } scene.add(g); city.far.push({ g, x: s.gate.x, z: s.gate.z, r: 30, near: 90 });
    }
  }
  city.add(paintB, 'line', 14); city.add(deck, 'line', 14.5);
}

// ---------- hospitals: a forecourt with a glazed entrance, the emergency door under a red canopy, an ambulance in its bay, hedges, people ----------
const CLINIC = [[45, 5, .5, 'DEVLET HASTANESİ'], [50, 1, .5, 'ÖZEL ÇINAR HASTANESİ']];   // house, wall, place along the wall, name
export const clinics = city => city.clinics ||= CLINIC.flatMap(([id, i, t, name]) => { const b = W.buildings.find(q => q.id === id && q.k === 'hospital'), e = b && city.fronts(b).find(q => q.i === i); return e ? [{ name, x: e.p[0] + e.ux * e.L * t, z: e.p[1] + e.uz * e.L * t, ry: Math.atan2(e.nx, e.nz), nx: e.nx, nz: e.nz }] : []; });
export const onClinic = (city, x, z, more = 0) => clinics(city).some(c => { const dx = x - c.x, dz = z - c.z, n = dx * c.nx + dz * c.nz, u = dx * c.nz - dz * c.nx; return n > -.5 && n < 8.8 + more && Math.abs(u) < 12.3 + more; });
export function addClinics(city, scene, solid) {
  for (const c of clinics(city)) {
    const q = new Buf(), base = new T.Matrix4().makeRotationY(c.ry).setPosition(c.x, 0, c.z), M = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z), col = k => typeof k === 'string' ? rgb(k) : k;
    const box = (x0, x1, y0, y1, z0, z1, k) => q.geo(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), M((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), col(k)), flat = (x0, x1, z0, z1, y, k) => q.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], col(k)), rod = (x, y0, y1, z, r, k, n = 8) => q.geo(new T.CylinderGeometry(r, r, y1 - y0, n), M(x, (y0 + y1) / 2, z), col(k));
    const text = (w, h, x, y, z, f) => { const g = document.createElement('canvas'); g.width = Math.round(w * 90); g.height = Math.round(h * 90); f(g.getContext('2d'), g.width, g.height); city.poster(g, new T.PlaneGeometry(w, h), base.clone().multiply(M(x, y, z)), { near: 420 }); }, word = (s, ink, bg, x0 = 0) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = ink; g.textAlign = 'center'; let f = h * .74; do g.font = `700 ${f}px "Barlow Semi Condensed",Arial,sans-serif`; while (g.measureText(s).width > w - x0 - h * .5 && --f > 9); g.fillText(s, x0 + (w - x0) / 2, h / 2 + f * .36); if (x0) { g.fillStyle = '#c0261f'; g.fillRect(h * .14, h * .14, h * .72, h * .72); g.fillStyle = '#fff'; g.font = `700 ${h * .66}px Arial`; g.fillText('H', h * .5, h * .74); } };
    // paving with joints and a border
    flat(-12, 12, 0, 8.4, .045, '#c9c1b0'); for (let x = -12; x <= 12; x += 2) flat(x - .02, x + .02, 0, 8.4, .05, '#a79f8f'); for (const z of [2.1, 4.2, 6.3]) flat(-12, 12, z - .02, z + .02, .05, '#a79f8f'); box(-12.15, 12.15, 0, .11, 8.35, 8.5, '#d8d3c6'); for (const x of [-12.1, 12.1]) box(x - .07, x + .07, 0, .11, 0, 8.4, '#d8d3c6');
    // glazed doors: frame, panes, handles, a mat in front
    const doors = (x0, x1, h, n, frame) => { box(x0 - .1, x1 + .1, .05, h + .12, 0, .1, frame); const w = (x1 - x0) / n; for (let i = 0; i < n; i++) { box(x0 + w * i + .05, x0 + w * (i + 1) - .05, .14, h * .76, .08, .13, '#4f7482'); box(x0 + w * i + .05, x0 + w * (i + 1) - .05, h * .79, h, .08, .13, '#6c93a0'); box(x0 + w * (i + (i % 2 ? .1 : .84)), x0 + w * (i + (i % 2 ? .16 : .9)), 1, 1.5, .13, .18, '#c9d1d4'); } flat(x0 + .2, x1 - .2, .3, 1.5, .056, '#4b4f52'); };
    doors(-5.7, -1.3, 2.6, 4, '#eef0ee'); box(-7.1, .1, 2.95, 3.22, 0, 3.8, '#f1efe8'); box(-7.12, .12, 3.0, 3.14, 3.78, 3.83, '#b3201d'); for (const x of [-6.6, -.4]) { rod(x, 0, 2.95, 3.4, .11, '#e6e3da'); rod(x, .04, .3, 3.4, .17, '#9c968a'); } for (const x of [-5.2, -3.5, -1.8]) box(x - .35, x + .35, 2.93, 2.955, 1.5, 2.1, [3, 2.8, 2.2]);
    box(-7, 0, 3.22, 4.06, 3.5, 3.62, '#dfe2e2'); text(6.9, .78, -3.5, 3.64, 3.63, word(c.name, '#1d3f6e', '#f8f8f5', 70));
    // emergency: red canopy, sign, sliding door
    doors(5.2, 8, 2.35, 2, '#c0261f'); box(4.2, 9, 2.75, 3.0, 0, 2.7, '#c0261f'); box(4.18, 9.02, 2.84, 2.9, 2.68, 2.73, '#ffffff'); for (const x of [4.5, 8.7]) rod(x, 0, 2.75, 2.45, .07, '#d9dcdc'); box(4.9, 8.3, 3.0, 3.86, 2.35, 2.5, '#9c1c17'); text(3.3, .8, 6.6, 3.43, 2.51, word('ACİL', '#ffffff', '#c9241d'));
    // ambulance in a marked bay, nose to the left
    flat(3.3, 10, 5, 7.9, .053, '#a8463a'); for (const [a, b, d, e] of [[3.3, 10, 5, 5.1], [3.3, 10, 7.8, 7.9], [3.3, 3.4, 5, 7.9], [9.9, 10, 5, 7.9]]) flat(a, b, d, e, .057, '#f4f2ea');
    { const s = new T.Shape(); [[4.0, .42], [3.97, 1.0], [4.1, 1.2], [4.85, 1.42], [5.5, 2.22], [5.8, 2.42], [9.3, 2.46], [9.42, 2.3], [9.42, .42]].forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); const g = new T.ExtrudeGeometry(s, { depth: 1.76, bevelSize: .06, bevelThickness: .07, bevelSegments: 2, steps: 1 }); q.geo(g, M(0, 0, 5.57), (x, y) => y < .5 ? rgb('#4a4f52') : rgb('#f5f6f4'));
      for (const [z, d] of [[7.4, 1], [5.5, -1]]) { const k = (x0, x1, y0, y1, c, t = .012) => box(x0, x1, y0, y1, Math.min(z, z + d * t), Math.max(z, z + d * t), c); k(4.1, 9.4, .98, 1.16, '#d3261f'); k(4.3, 9.4, .88, .93, '#1f5ea8'); k(5.35, 6.1, 1.42, 2.08, '#2b3a42'); k(6.5, 7.5, 1.55, 2.08, '#c9d3d6'); k(6.28, 6.29, .5, 2.25, '#9aa3a6'); k(7.72, 7.73, .5, 2.25, '#9aa3a6'); for (const x of [4.95, 8.35]) { q.geo(new T.CylinderGeometry(.4, .4, .03, 18), M(x, .42, z + d * .004, Math.PI / 2), rgb('#2a2d30')); q.geo(new T.CylinderGeometry(.33, .33, .05, 16), M(x, .36, z + d * .02, Math.PI / 2), rgb('#17191b')); q.geo(new T.CylinderGeometry(.19, .19, .06, 12), M(x, .36, z + d * .024, Math.PI / 2), rgb('#c3c9cb')); } }
      q.quad([4.83, 1.47, 5.66], [4.83, 1.47, 7.24], [5.43, 2.2, 7.18], [5.43, 2.2, 5.72], rgb('#2b3a42')); box(3.88, 3.96, .5, .72, 5.6, 7.3, '#3a4145'); for (const z of [5.8, 7.1]) box(3.9, 4.0, .82, 1.02, z - .16, z + .16, '#e9eef0'); box(5.95, 6.35, 2.46, 2.6, 5.75, 7.15, '#2a62c9'); box(9.43, 9.5, .6, 2.2, 5.7, 7.2, '#e9ebe8'); text(1.9, .3, 8.25, 1.36, 7.425, word('AMBULANS', '#c9241d', '#f5f6f4')); }
    // garden: hedges with flowers, two benches, a rail beside the entrance
    for (const [a, b, d, e] of [[-11.8, -7.8, 7.3, 8.1], [-.6, 2.4, 7.3, 8.1], [-11.8, -8.2, .35, 1.1], [1, 3.6, .35, 1.1]]) { const n = Math.round((b - a) / .8); for (let i = 0; i < n; i++) { const h = .5 + Math.sin(i * 2.7 + a) * .05, x = a + (b - a) * (i + .5) / n; pad(q, x, .2 + h * .5, (d + e) / 2, (b - a) / n + .06, h + .3, .68 + (i % 2) * .06, .12, (X, y, Z) => rgb(y > h * .8 ? (Math.round(X * 9) + Math.round(Z * 9)) % 2 ? '#6c9a44' : '#5f8d3e' : y > .3 ? '#4f7f38' : '#36592b'), 0, (i % 3 - 1) * .05); for (let k = 0; k < 4; k++) { const t = i * 2.1 + k * 1.57; q.geo(new T.OctahedronGeometry(.055), M(x + Math.cos(t) * .28, .36 + h, (d + e) / 2 + Math.sin(t) * .22), rgb(['#e2506b', '#f4c23a', '#f5efe2'][(i + k) % 3])); } } }
    for (const x of [-10, 2.4]) { for (const z of [2.0, 2.2, 2.4]) box(x - .85, x + .85, .46, .5, z - .08, z + .08, '#a4703f'); box(x - .85, x + .85, .62, .92, 1.86, 1.9, '#a4703f'); for (const s of [-.65, .65]) box(x + s - .03, x + s + .03, .05, .9, 1.86, 2.4, '#3f4549'); }
    for (const z of [.6, 2.6]) rod(-7.6, .05, .95, z, .025, '#c9d1d4', 6); box(-7.625, -7.575, .92, .97, .5, 2.7, '#c9d1d4'); solid.join(q.turn(base));
    // a doctor and a nurse talk at the door, one waits beside the ambulance, visitors come and go
    const g = new T.Group(), put = (l, x, z, a) => { const m = wear(l, false), p = new T.Vector3(x, .05, z).applyMatrix4(base); m.position.copy(p); m.rotation.y = c.ry + a; g.add(m); }, team = (r, top, leg) => ({ ...look(r), kind: 0, model: 1, top, leg });
    put(team(.31, '#f3f5f4', '#e4e8e7'), -.7, 2.5, 2.2); put(team(.64, '#4a7fa8', '#4a7fa8'), .3, 1.9, -1.1); put(team(.87, '#f3f5f4', '#4a7fa8'), 3.6, 5.5, .4); put(look(.47), -8.6, 4.6, 1.9); put(look(.83), -7.7, 4.9, -1.2); put(look(.12), -3.4, 6.4, 3.1); scene.add(g); city.far.push({ g, x: c.x + c.nx * 4, z: c.z + c.nz * 4, r: 14, near: 90 });
  }
}
