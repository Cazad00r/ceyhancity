// The three vehicles: outside, cabin, doors and lamps. Drawn from the reference photos in the soft style of the game.
// A body is one skin: horizontal outlines (rows) from the sill to the roof, joined by faces. A painter function
// says for every face whether it is paint, glass or open. No maker's badges are used.
import * as T from '../vendor/three.module.min.js';
import { Buf, rgb, shade } from './buf.js';
import { textTexture } from './busmodel.js';
import { Driver } from './driver.js';
import { blob, U } from './look.js';
import { Screen, Mirror } from './weather.js';
import { wheelAngle } from './controls.js';
import { Rig, Sheet } from './rig.js';
import * as ART from './busart.js';
import { chip, pad, wheel, shape, round, rim, pane as win, seam, frame, handle, band, bowl, frit, cooler } from './bodyparts.js';

const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
const FONT = '"Barlow Semi Condensed",Arial', K = '#282d31', lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lam = new T.MeshLambertMaterial({ vertexColors: true }), two = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
const glassOut = o => new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: o, depthWrite: false });
const paint = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); paint.defines = { GLOSS: '.42' };
const GLASS = { side: glassOut(.68), front: glassOut(.34), inner: new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .1, depthWrite: false }) };
for (const k of ['side', 'front']) GLASS[k].defines = { GLOSS: k === 'side' ? '.85' : '.6' };
// how much the colours of the outer parts reflect: chrome, lacquer, glass of the lamps. Everything else is dull
const SHINE = new Map([['#c9d1d4', 1], ['#dfe4e5', 1], ['#a7b2b6', 1], ['#7f8b90', 1], ['#8d989e', 1], ['#b7c9d1', 1], ['#e4e3dc', .5], ['#e6e5de', .35], ['#f3f2ec', .35], ['#14747d', .4], ['#1b98a2', .45], ['#1b8f99', .45], ['#9fb3bb', .9]].map(([c, k]) => [rgb(c).map(v => Math.round(v * 999)).join(), k]));
const shine = (r, g, b) => SHINE.get(`${Math.round(r * 999)},${Math.round(g * 999)},${Math.round(b * 999)}`) || 0;
const DUST = rgb('#a8977a'), dusty = (c, k) => c.map((v, i) => v + (DUST[i] - v) * k);
const block = (b, x0, x1, y0, y1, z0, z1, c) => b.geo(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), M((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), rgb(c));
const tube = (b, p, q, r, c, n = 6) => { const a = new T.Vector3(...p), d = new T.Vector3(...q).sub(a), L = d.length(); b.geo(new T.CylinderGeometry(r, r, L, n), new T.Matrix4().compose(a.addScaledVector(d, .5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), new T.Vector3(1, 1, 1)), rgb(c)); };
// side profile [z, y] pulled from x0 to x1
function prism(b, pts, x0, x1, c) {
  const col = rgb(c), v = pts.map(p => new T.Vector2(p[0], p[1])); if (T.ShapeUtils.isClockWise(v)) v.reverse();
  v.forEach((p, i) => { const q = v[(i + 1) % v.length]; b.quad([x0, p.y, p.x], [x0, q.y, q.x], [x1, q.y, q.x], [x1, p.y, p.x], col); });
  for (const t of T.ShapeUtils.triangulateShape(v, [])) { const [i, j, k] = t.map(n => v[n]); b.quad([x0, i.y, i.x], [x0, k.y, k.x], [x0, j.y, j.x], [x0, j.y, j.x], col); b.quad([x1, i.y, i.x], [x1, j.y, j.x], [x1, k.y, k.x], [x1, k.y, k.x], col); }
}

class Skin {
  // rows: [y, front z, rear z, half width, front corner, rear corner]
  constructor(rows, ys, zs, bow) {
    this.keys = rows; this.zs = zs; this.bow = bow; const all = rows.slice(); for (const y of ys) if (!all.some(r => Math.abs(r[0] - y) < .004)) all.push(this.row(y)); this.rows = all.sort((a, b) => a[0] - b[0]);
  }
  row(y) { const k = this.keys; if (y <= k[0][0]) return [y, ...k[0].slice(1)]; for (let i = 1; i < k.length; i++) if (y <= k[i][0]) { const t = (y - k[i - 1][0]) / (k[i][0] - k[i - 1][0] || 1); return k[i].map((v, j) => lerp(k[i - 1][j], v, t)); } return k[k.length - 1]; }
  // right half of one outline, from the middle of the front to the middle of the rear: [x, z, part, a, b]
  half(r) {
    const [, f, e, w, cf, cr] = r, o = [], zf = x => f + this.bow * (x / 1) ** 2, c = w - cf, d = w - cr; for (const t of [0, .4, .75, 1]) o.push([c * t, zf(c * t)]);
    for (const a of [.45, .9, 1.25]) o.push([c + Math.sin(a) * cf, zf(c) + (1 - Math.cos(a)) * cf]); const z0 = zf(c) + cf, z1 = e - cr; for (const z of this.zs) o.push([w, clamp(z, z0, Math.max(z0, z1))]);
    for (const a of [.3, .7, 1.15]) o.push([d + Math.cos(a) * cr, z1 + Math.sin(a) * cr]); for (const t of [1, .55, 0]) o.push([d * t, e]); return o;
  }
  build(paint, lining) {
    const out = new Buf(), inn = new Buf(), side = new Buf(), front = new Buf(), back = new Buf(), G = this.rows.map(r => this.half(r)), n = G[0].length, m = this.rows.length, nz = this.zs.length;
    const P = (i, k) => new T.Vector3(G[i][k][0], this.rows[i][0], G[i][k][1]);
    const N = G.map((_, i) => G[i].map((_, k) => { const a = P(i, Math.max(0, k - 1)), b = P(i, Math.min(n - 1, k + 1)), c = P(Math.max(0, i - 1), k), d = P(Math.min(m - 1, i + 1), k); if (k === 0) a.x = -G[i][1][0]; if (k === n - 1) b.x = -G[i][n - 2][0]; const q = d.sub(c).cross(b.sub(a)); return q.lengthSq() < 1e-9 ? new T.Vector3(0, 1, 0) : q.normalize(); }));
    for (let i = 0; i < m - 1; i++) for (let k = 0; k < n - 1; k++) for (const s of [1, -1]) {
      const y = (this.rows[i][0] + this.rows[i + 1][0]) / 2, part = k < 6 ? 'front' : k < 6 + nz ? 'side' : 'rear', j = k - 7, z = part === 'side' && j >= 0 ? (this.zs[j] + this.zs[j + 1]) / 2 : 0, x = (G[i][k][0] + G[i][k + 1][0]) / 2; const where = part === 'side' && j < 0 ? 'pillar' : part === 'side' && j + 1 >= nz ? 'rear' : part;
      const c = paint({ y, z, x, s, part: where, k }); if (!c) continue; let low = false; const q = [[i, k], [i, k + 1], [i + 1, k + 1], [i + 1, k]];
      const put = (buf, col, flip) => { const v = q.map(([a, b]) => { const p = P(a, b), t = N[a][b], g = flip ? -1 : 1; if (buf === inn) p.addScaledVector(t, -.025); return buf.v(p.x * s, p.y, p.z, t.x * s * g, t.y * g, t.z * g, 0, 0, low ? dusty(col, (1 - clamp((p.y - .3) / .5, 0, 1)) * (.3 + .12 * Math.sin(p.z * 2.3 + s) + .08 * Math.sin(p.z * 5.1))) : col); }), w = (s > 0) !== !!flip; buf.i.push(...(w ? [v[0], v[2], v[1], v[0], v[3], v[2]] : [v[0], v[1], v[2], v[0], v[2], v[3]])); };
      if (c === 'glass' || c === 'screen') { put(c === 'glass' ? side : front, rgb(c === 'glass' ? '#1a2229' : '#5b7480')); put(back, rgb('#bcd3da'), true); } else { low = y < .8; put(out, shade(rgb(c), .88 + .12 * clamp((y - .3) / 1.2, 0, 1))); low = false; const l = lining(y, where); if (l) put(inn, rgb(l), true); }
    }
    // the last outline is closed: without this one sees the sky through the middle of the ceiling
    { const r = this.rows[m - 1], g = G[m - 1], col = rgb(paint({ y: r[0], z: 0, x: 0, s: 1, part: 'side', k: 7 }) || '#ffffff'), low = rgb(lining(r[0])); for (let k = 0; k < n - 1; k++) { const [x0, z0] = g[k], [x1, z1] = g[k + 1]; if (z1 - z0 < 1e-4) continue; const A = y => [[-x0, y, z0], [x0, y, z0], [x1, y, z1], [-x1, y, z1]], up = A(r[0]), dn = A(r[0] - .025); out.quad(up[3], up[2], up[1], up[0], col); inn.quad(...dn, low); } }
    return { out, inn, side, front, back };
  }
  frontZ(x, y) { const [, f, , w, cf] = this.row(y), a = Math.min(Math.abs(x), w - .002), c = w - cf, q = f + this.bow * Math.min(a, c) ** 2; return a <= c ? q : q + cf * (1 - Math.sqrt(Math.max(0, 1 - ((a - c) / cf) ** 2))); }
  rearZ(x, y) { const [, , e, w, , cr] = this.row(y), a = Math.min(Math.abs(x), w - .002), d = w - cr; return a <= d ? e : e - cr * (1 - Math.sqrt(Math.max(0, 1 - ((a - d) / cr) ** 2))); }
  // a four-cornered piece laid on the skin. face: 'f' front (x, y), 'r' rear (x, y), 1 or -1 side (z, y)
  patch(b, face, p, c, lift = .012, n = face === 'f' ? 14 : 6, m = 2) {
    const col = rgb(c), at = (u, v) => { const k = (i, j) => lerp(lerp(p[i][j], p[(i + 1) % 4][j], u), lerp(p[(i + 3) % 4][j], p[(i + 2) % 4][j], u), v); const a = k(0, 0), y = k(0, 1); return face === 'f' ? [a * (1 + lift), y, this.frontZ(a, y) - lift] : face === 'r' ? [a, y, this.rearZ(a, y) + lift] : [face * (this.row(y)[3] + lift), y, a]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = [at(i / n, j / m), at((i + 1) / n, j / m), at((i + 1) / n, (j + 1) / m), at(i / n, (j + 1) / m)], uv = [i / n, j / m, (i + 1) / n, j / m, (i + 1) / n, (j + 1) / m, i / n, (j + 1) / m]; b.quad(...q, col, uv); }
  }
  // the same piece on both halves
  pair(b, face, p, c, lift, n, m) { this.patch(b, face, p, c, lift, n, m); this.patch(b, face, [p[1], p[0], p[3], p[2]].map(([x, y]) => [-x, y]), c, lift, n, m); }
  disc(b, face, x, y, r, c, lift = .02, mid = c) { const e = rgb(c), col = [rgb(mid), e, e, e], n = 14, at = (px, py) => face === 'f' ? [px, py, this.frontZ(px, py) - lift] : [px, py, this.rearZ(px, py) + lift], o = at(x, y); for (let i = 0; i < n; i++) { const A = i / n * 6.2832, B = (i + 1) / n * 6.2832, s = face === 'f' ? -1 : 1, p = at(x + Math.cos(A) * r * s, y + Math.sin(A) * r), q = at(x + Math.cos(B) * r * s, y + Math.sin(B) * r); b.quad(o, p, q, q, col); } }
}
// corner order for patches: counter-clockwise seen from outside
const F = (x0, x1, y0, y1) => [[x1, y0], [x0, y0], [x0, y1], [x1, y1]], R = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const S = (s, z0, z1, y0, y1) => s > 0 ? [[z1, y0], [z0, y0], [z0, y1], [z1, y1]] : [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];

// smooth strip: profile [z, y, color] pulled across the vehicle, z may follow the windscreen
function sweep(b, pts, x0, x1, n, fit) {
  const m = pts.length, N = pts.map((_, j) => { const p = pts[Math.max(0, j - 1)], q = pts[Math.min(m - 1, j + 1)], dz = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dz, dy) || 1; return [-dy / l, dz / l]; }), o = b.p.length / 3;
  for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); pts.forEach(([z, y, c], j) => b.v(x, y, fit ? fit(x, z, y) : z, 0, N[j][1], N[j][0], 0, 0, c)); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const A = o + i * m + j, B = A + m; b.i.push(A, A + 1, B + 1, A, B + 1, B); }
}
// smooth shell through rows of points, seen from the side where the rows run to the right and one row to the next comes nearer
function skin3(b, rows, cols) {
  const n = rows[0].length, m = rows.length, V = rows.map(r => r.map(p => new T.Vector3(...p))), o = b.p.length / 3;
  V.forEach((r, j) => r.forEach((p, i) => { const u = V[j][Math.min(n - 1, i + 1)].clone().sub(V[j][Math.max(0, i - 1)]), v = V[Math.min(m - 1, j + 1)][i].clone().sub(V[Math.max(0, j - 1)][i]), q = v.cross(u).normalize(); b.v(p.x, p.y, p.z, q.x, q.y, q.z, 0, 0, cols[j]); }));
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < n - 1; i++) { const A = o + j * n + i, D = A + n; b.i.push(A, D, D + 1, A, D + 1, A + 1); }
}

// The floor of the cabin from wall to wall, whatever the outline of the body: rubber with ribs, darker at the edges, a skirting along the walls, a metal strip at the door,
// round wheel arches, and in front of the driver's feet a sloping board up under the dashboard with three pedals. Nothing of the road may be seen past it
function ground(b, k, skin, car, zf, zr) {
  const Y = .5, [ex, , ez] = k.eye, tone = rgb({ dolmus: '#6a655c', midibus: '#59616a', servis: '#55585b' }[car.id]), rug = rgb({ dolmus: '#3d3b37', midibus: '#2f343a', servis: '#303336' }[car.id]), [d0, d1] = car.door, toe = ez - 1.0, edge = skin.half(skin.row(Y)).map(([x, z]) => [Math.max(0, x - .008), z]).filter((p, i, a) => !i || p[1] - a[i - 1][1] > -1e-4), LINES = [[0, 1], [.5, 1], [.8, .97], [.93, .82], [1, .5]];
  const cut = []; edge.forEach((p, i) => { const q = edge[i + 1]; if (q && p[1] < toe && q[1] > toe) cut.push([lerp(p[0], q[0], (toe - p[1]) / (q[1] - p[1])), toe]); if (p[1] >= toe) cut.push(p); });
  for (let i = 0; i < cut.length - 1; i++) { const [x0, z0] = cut[i], [x1, z1] = cut[i + 1]; for (const s of [-1, 1]) {
    for (let j = 0; j < LINES.length - 1; j++) { const [a, f] = LINES[j], [c, g] = LINES[j + 1], q = [[s * x0 * a, Y, z0], [s * x0 * c, Y, z0], [s * x1 * c, Y, z1], [s * x1 * a, Y, z1]], C = [shade(tone, f), shade(tone, g), shade(tone, g), shade(tone, f)]; if (s > 0) b.quad(q[3], q[2], q[1], q[0], [C[3], C[2], C[1], C[0]]); else b.quad(...q, C); }
    const o = s > 0 ? [[x1, z1], [x0, z0]] : [[-x0, z0], [-x1, z1]]; b.quad([o[0][0], Y - .1, o[0][1]], [o[1][0], Y - .1, o[1][1]], [o[1][0], Y, o[1][1]], [o[0][0], Y, o[0][1]], shade(tone, .45));
    if (s > 0 && (z0 + z1) / 2 > d0 - .04 && (z0 + z1) / 2 < d1 + .04) continue; const t = .05, L = Math.hypot(x1 - x0, z1 - z0); if (L < .01) continue; const e = ([x, z]) => [x - Math.sign(x) * (Math.abs(x) > .5 ? t : 0), z - (z > 3 || Math.abs(x) < .5 ? t : 0)], [A, B] = o, P = e(A), Q = e(B);   // skirting
    b.quad([Q[0], Y, Q[1]], [P[0], Y, P[1]], [P[0], Y + .13, P[1]], [Q[0], Y + .13, Q[1]], [shade(rug, .7), shade(rug, .7), shade(rug, 1.2), shade(rug, 1.2)]); b.quad([Q[0], Y + .13, Q[1]], [P[0], Y + .13, P[1]], [A[0], Y + .145, A[1]], [B[0], Y + .145, B[1]], shade(rug, 1.45));
  } }
  const end = cut[cut.length - 1][1] - .1; for (let x = -.84; x < .85; x += .07) b.quad([x - .011, Y + .002, end], [x + .011, Y + .002, end], [x + .011, Y + .002, toe], [x - .011, Y + .002, toe], shade(tone, 1.13));
  { const x = skin.row(Y)[3]; chip(b, x - .045, Y + .006, (d0 + d1) / 2, .07, .014, d1 - d0 - .02, .005, '#b9bfc2'); for (let i = 0; i < 3; i++) block(b, x - .066 + i * .018, x - .06 + i * .018, Y + .013, Y + .0155, d0 + .05, d1 - .05, '#767d81'); }
  for (const s of [-1, 1]) for (const z of [zf, zr]) { const R = k.wheel + .125, n = 20, x0 = s * .715, x1 = s * (skin.row(.6)[3] - .01), at = (a, r, x) => [x, Math.max(Y, k.wheel + Math.sin(a) * r), z + Math.cos(a) * r]; for (let i = 0; i < n; i++) { const a = Math.PI * i / n, c = Math.PI * (i + 1) / n, f = .75 + .5 * Math.sin((a + c) / 2), top = [at(a, R, x0 + s * .03), at(c, R, x0 + s * .03), at(c, R, x1), at(a, R, x1)], rim = [at(a, R - .03, x0), at(c, R - .03, x0), at(c, R, x0 + s * .03), at(a, R, x0 + s * .03)], side = [[x0, Y, z + Math.cos(a) * (R - .03)], [x0, Y, z + Math.cos(c) * (R - .03)], at(c, R - .03, x0), at(a, R - .03, x0)]; for (const [q, g] of [[top, f], [rim, f * 1.1], [side, .8]]) b.quad(...(s > 0 ? q.reverse() : q), shade(tone, g * .8)); } }
  // the board under the dashboard, a heel mat and the pedals: clutch, brake, and a long one for the gas
  const w = skin.row(.7)[3] - .012; sweep(b, [[ez - 1.16, 1.02, shade(rug, .25)], [ez - 1.14, .86, shade(rug, .55)], [ez - 1.1, .68, shade(rug, .85)], [ez - 1.05, .57, rug], [ez - .97, .502, shade(rug, 1.1)]], -w, w, 2);
  if (car.id !== 'dolmus') { chip(b, ex, Y + .01, ez - .68, .62, .018, .56, .008, '#1d2022'); for (let i = 0; i < 8; i++) block(b, ex - .27, ex + .27, Y + .018, Y + .023, ez - .9 + i * .06, ez - .885 + i * .06, '#2f3437'); }
  for (const [x, y, h, lean] of [[-.15, .66, .07, .5], [.02, .665, .07, .5], [.15, .605, .17, .72]]) { const z = ez - 1.0 + (h > .1 ? .02 : .03), m = M(ex + x, y, z, -lean), q = new Buf(); if (h < .1) tube(b, [ex + x, y, z - .01], [ex + x, .93, ez - 1.1], .009, '#8d969a', 7); chip(q, 0, 0, 0, .066, h, .016, .006, '#17191b'); for (let i = 0; i < h / .018 - 1; i++) chip(q, 0, -h / 2 + .016 + i * .018, .009, .05, .006, .004, .002, '#4b5256'); chip(q, 0, 0, -.007, .074, h + .008, .008, .003, '#a9b1b5'); b.join(q.turn(m)); }
}
// inside of a front door: card with a lighter field, soft sill, arm rest, pull handle, loudspeaker and a pocket. s: side, z0..z1: its ends
function doorCard(b, skin, s, z0, z1, { card, field, dark, metal, sill }) {
  const W = y => skin.row(y)[3], x = y => s * (W(y) - .03), L = z1 - z0, z = (z0 + z1) / 2; pad(b, s * (W(sill) - .035), sill, z, .07, .07, L, .03, dark); chip(b, x(.92), (.56 + sill - .05) / 2, z, .04, sill - .61, L - .02, .018, card); chip(b, x(1.1) - s * .018, sill - .16, z, .018, .17, L - .1, .008, field); chip(b, x(1.1) - s * .024, sill - .25, z, .012, .01, L - .1, .004, metal);
  pad(b, x(1) - s * .035, .965, z + .04, .075, .06, L * .62, .026, dark); chip(b, x(1) - s * .03, sill - .14, z - L * .3, .016, .036, .12, .007, metal); for (const e of [-.05, .05]) b.geo(new T.BoxGeometry(.03, .012, .012), M(x(1) - s * .02, sill - .14, z - L * .3 + e), rgb('#2a2e31'));
  const sp = z0 + .17; b.geo(new T.CylinderGeometry(.085, .09, .016, 24), M(x(.72) - s * .022, .73, sp, 0, 0, Math.PI / 2), rgb(dark)); for (const r of [.02, .04, .06]) b.geo(new T.TorusGeometry(r, .0035, 4, 20), M(x(.72) - s * .031, .73, sp, 0, Math.PI / 2), rgb('#565d61')); chip(b, x(.72) - s * .03, .7, sp + .12 + (z1 - sp - .14) / 2, .06, .15, z1 - sp - .16, .02, dark); chip(b, x(.72) - s * .03, .773, sp + .12 + (z1 - sp - .14) / 2, .04, .012, z1 - sp - .2, .005, '#0e1012');
}
// ceiling of padded cloth, arched from wall to wall: it covers the sheet of the roof and the feet of everything that stands on it
function headliner(b, skin, y0, y1, c, c2) {
  const e = skin.half(skin.row(y0)).map(([x, z]) => [Math.max(0, x - .004), z]), o = [...e, ...e.slice(1, -1).reverse().map(([x, z]) => [-x, z])], n = o.length, zs = e.map(p => p[1]), za = Math.min(...zs), zb = Math.max(...zs), L = [[1, 0], [.985, .1], [.95, .24], [.88, .45], [.78, .66], [.62, .84], [.4, .95], [.18, 1]], W = e.reduce((m, p) => Math.max(m, p[0]), 0), warm = [.95, 1.2, 1.8], bare = rgb(c), col = bare.map((v, i) => v * warm[i]) /* what looks down gets brown light from the road; the cloth should still look pale */, at = b.p.length / 3, V = L.map(([k, h]) => o.map(([x, z]) => { const r = W * (1 - k), y = y0 + (y1 - y0) * h, X = Math.sign(x) * Math.min(Math.abs(x * k), skin.row(y)[3] - .012 - .02 * h); return [X, y, clamp(z, Math.max(za + r, skin.frontZ(X, y) + .02 + .07 * h), Math.min(zb - r, skin.rearZ(X, y) - .02 - .05 * h))]; }));
  V.forEach((r, j) => r.forEach((p, i) => { const q = V[Math.min(L.length - 1, j + 1)][i], s = V[Math.max(0, j - 1)][i], d = new T.Vector3(q[0] - s[0], q[1] - s[1], q[2] - s[2]), h = Math.hypot(d.x, d.z) || 1e-6, N = new T.Vector3(d.x / h * d.y, -h, d.z / h * d.y).normalize(); b.v(...p, N.x, N.y, N.z, 0, 0, bare.map((v, i) => v * lerp(1, warm[i], Math.max(0, -N.y) ** 1.5) * (.8 + .2 * Math.min(1, j / 3)))); }));
  const mid = b.v(0, y1, (za + zb) / 2, 0, -1, 0, 0, 0, col), face = (A, B, C) => { const P = k => new T.Vector3(b.p[k * 3], b.p[k * 3 + 1], b.p[k * 3 + 2]), a = P(A); if (P(B).sub(a).cross(P(C).sub(a)).y > 0) b.i.push(A, C, B); else b.i.push(A, B, C); };
  for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < n; i++) { const A = at + j * n + i, B = at + j * n + (i + 1) % n; face(A, B, B + n); face(A, B + n, A + n); }
  const top = at + (L.length - 1) * n; for (let i = 0; i < n; i++) face(top + i, top + (i + 1) % n, mid);
  // seams across, each a narrow band bent like the ceiling
  for (let z = za + .75; z < zb - .5; z += .8) for (let i = 1; i < L.length; i++) for (const s of [-1, 1]) { const [k0, h0] = L[i - 1], [k1, h1] = L[i], A = [s * W * k0, y0 + (y1 - y0) * h0 - .004], B = [s * W * k1 * (i === L.length - 1 ? 0 : 1), y0 + (y1 - y0) * h1 - .004], q = [[A[0], A[1], z - .014], [A[0], A[1], z + .014], [B[0], B[1], z + .014], [B[0], B[1], z - .014]]; b.quad(...(s > 0 ? q.reverse() : q), rgb(c2).map((v, i) => v * warm[i])); }
}
// folding step below the door, with a yellow edge
const stepPlate = (b, k, z0, z1, y) => { const x = k.row(.5)[3]; pad(b, x + .03, y, (z0 + z1) / 2, .24, .035, z1 - z0, .014, '#4a5156'); pad(b, x + .145, y + .004, (z0 + z1) / 2, .02, .042, z1 - z0, .009, '#e5b02c'); };

// ---------- small parts shared by the cabins ----------
const face = (x, y, z, tilt) => m => M(x, y, z, -tilt).multiply(m);      // local +z looks at the driver
const vent = (b, x, y, z, r, ring, tilt = .15) => { const f = face(x, y, z, tilt); b.geo(new T.CylinderGeometry(r, r, .03, 18), f(M(0, 0, 0, Math.PI / 2)), rgb('#0e1012')); b.geo(new T.TorusGeometry(r, r * .13, 6, 20), f(M(0, 0, .015)), rgb(ring)); for (const k of [-.45, 0, .45]) b.geo(new T.BoxGeometry(r * 1.6 * (k ? .85 : 1), r * .1, .02), f(M(0, k * r, .02)), rgb('#33383c')); b.geo(new T.CylinderGeometry(r * .25, r * .25, .02, 10), f(M(0, 0, .028, Math.PI / 2)), rgb('#4b5156')); };
export const MIRROR = new Mirror();
const mirror = (b, x, y, z, bus) => { block(b, x - .19, x + .19, y - .06, y + .06, z - .02, z, '#202326'); block(b, x - .175, x + .175, y - .049, y + .049, z, z + .004, '#a9bcc6'); bus.mirrors.push(MIRROR.pane(bus.body, .35, .098, M(x, y, z + .008), 0)); tube(b, [x, y + .04, z - .01], [x, y + .12, z - .05], .01, '#202326'); };
function ring(b, r, t, c) { b.geo(new T.TorusGeometry(r, t, 8, 30), M(0, 0, 0), rgb(c)); }
const spoke = (b, a, r0, r1, w, c, z = 0) => b.geo(new T.BoxGeometry(w, r1 - r0, .022), M(Math.sin(a) * (r0 + r1) / 2, -Math.cos(a) * (r0 + r1) / 2, z, 0, 0, a), rgb(c));
const quadTex = (tex, w, h, m, parent, basic = true) => { const q = new T.Mesh(new T.PlaneGeometry(w, h), basic ? new T.MeshBasicMaterial({ map: tex }) : new T.MeshLambertMaterial({ map: tex })); q.applyMatrix4(m); parent.add(q); return q; };
const picture = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }, PLATE = () => picture(256, 60, (c, w, h) => { c.fillStyle = '#f5f5f3'; c.fillRect(0, 0, w, h); c.fillStyle = '#20489c'; c.fillRect(0, 0, 26, h); c.fillStyle = '#111'; c.font = `700 46px ${FONT}`; c.textAlign = 'center'; c.fillText('01 M 1909', 142, 47); });

// ---------- the three models ----------
export const MODELS = {
  // classic turquoise and white dolmuş
  dolmus: {
    rows: [[.3, -3.24, 3.24, .97, .22, .12], [.5, -3.32, 3.28, 1, .26, .14], [.78, -3.3, 3.28, 1.02, .3, .14], [1.02, -3.2, 3.28, 1.025, .32, .15], [1.18, -3.02, 3.27, 1.025, .32, .15], [1.28, -2.86, 3.27, 1.02, .3, .15], [2.1, -2.36, 3.2, .95, .26, .18], [2.34, -2.2, 3.14, .92, .28, .22], [2.52, -1.98, 3.02, .84, .32, .28], [2.62, -1.7, 2.8, .66, .3, .3], [2.66, -1.3, 2.4, .3, .2, .2]],
    ys: [.62, .94, 1.06, 1.2, 1.36, 1.92, 2.08, 2.2], zs: [-2.05, -1.98, -1.62, -1.22, -1.14, -.1, -.02, .6, 1.2, 1.28, 2.1, 2.18, 2.9, 2.98], bow: .1, wheel: .37, eye: [-.5, 1.82, -1.42], hub: '#d8dbdc', white: true, roof: 2.64, ceil: [2.35, 2.5, '#d8d0bd', '#b3aa94'],
    paint(q) {
      const t = '#1fa3ae', w = '#f5f4ef', o = '#e2922f';
      if (q.y > 2.2) return w;
      if (q.part === 'front') return q.y > 1.28 ? (q.y < 2.1 && q.k < 5 ? 'screen' : w) : q.y < .62 ? w : t;
      if (q.part === 'pillar') return q.y > 1.36 && q.y < 2.08 ? 'glass' : q.y > 1.36 ? w : q.y < .5 ? w : q.y > 1.06 ? w : t;
      if (q.part === 'rear') return q.y > 1.36 && q.y < 2.08 && q.x < .7 ? 'glass' : q.y < .5 ? w : q.y > 1.2 ? w : q.y > 1.06 ? o : t;
      if (q.s > 0 && q.z > -.02 && q.z < 1.2 && q.y > .5 && q.y < 2.2) return null;
      if (q.y > 2.08) return w; if (q.y > 1.36) { const post = q.z > -2.05 && q.z < -1.98 || q.z > -1.22 && q.z < -1.14 || q.z > -.1 && q.z < -.02 || q.z > 1.2 && q.z < 1.28 || q.z > 2.1 && q.z < 2.18 || q.z > 2.9; return q.z > 2.98 ? w : post ? K : 'glass'; }
      return q.y < .5 ? w : q.y > 1.2 ? w : q.y > 1.06 ? (q.z > -1.6 ? o : w) : t;
    },
    lining: y => y > 1.3 ? '#d9d7cf' : '#6f7275',
    seats: [[-.66, -.75], [-.22, -.75], [-.66, .05], [-.22, .05], [-.66, .85], [-.22, .85], [-.66, 1.65], [-.22, 1.65], [.66, -1.0], [.66, -.35], [-.66, 2.45], [-.25, 2.45], [.25, 2.45], [.66, 2.45]], seat: ['#274a68', '#4fa3b5'],
    outside(b, k, body, bus) {
      const c = '#c9d1d4', t = '#14747d', g = '#e4e3dc', d = '#2b3134';
      // face: chrome framed grille between twin round lamps, white bumper with fog lamps, bonnet lines
      frit(k, b, 1.28, 2.1, y => { const r = k.row(y); return r[3] - r[4] + .783 * r[4]; });
      k.patch(b, 'f', F(-.5, .5, .71, 1), c, .012); k.patch(b, 'f', F(-.478, .478, .733, .977), '#414a50', .02); for (let i = 0; i < 5; i++) k.patch(b, 'f', F(-.47, .47, .751 + i * .045, .774 + i * .045), i % 2 ? '#7f8b90' : '#98a3a8', .032, 10, 1); k.patch(b, 'f', F(-.016, .016, .733, .977), c, .036, 1, 1);
      k.pair(b, 'f', [[.965, .78], [.53, .7], [.545, 1.005], [.91, 1.045]], c, .01); k.pair(b, 'f', [[.95, .795], [.545, .72], [.56, .988], [.9, 1.025]], '#1c2226', .015); for (const s of [-1, 1]) { bowl(k, b, 'f', s * .675, .865, .092); bowl(k, b, 'f', s * .835, .895, .058); }
      k.pair(b, 'f', F(.74, .748, 1.05, 1.26), t, .005, 1, 2); k.patch(b, 'f', F(-.74, .74, 1.05, 1.058), t, .005, 10, 1); k.patch(b, 'f', F(-.3, .3, 1.16, 1.19), t, .008, 4, 1); k.patch(b, 'f', F(-.28, .28, 1.166, 1.184), '#0f2f33', .012, 4, 1);
      band(k, b, 'f', .3, .6, .085, g); band(k, b, 'f', .5, .535, .1, '#3a4145', [[0, 0], [.5, 1], [1, 0]]); k.patch(b, 'f', F(-.42, .42, .315, .38), d, .09); for (const s of [-1, 1]) { bowl(k, b, 'f', s * .66, .435, .05, c); k.disc(b, 'f', s * .66, .435, .046, '#9fb3bb', .1, '#eef4f4'); }
      // a blue bead against the evil eye in the middle of the grille
      for (const [q, e, l] of [[.05, c, .038], [.043, '#153f94', .042], [.027, '#f4f7f5', .045], [.018, '#5fb4e2', .048], [.009, '#111418', .051]]) k.disc(b, 'f', 0, .855, q, e, l);
      // sides: windows with sliding vents, doors, rubbing strip, rain rail, fuel flap
      for (const s of [-1, 1]) {
        for (const [a, z, v] of [[-1.98, -1.22], [-1.14, -.1, 1], [-.02, 1.2, 1], [1.28, 2.1, 1], [2.18, 2.9]]) if (s < 0 || a !== -.02) win(k, b, s, a, z, 1.36, 2.08, v); seam(k, b, s, -2.03, -1.2, .56, 2.1, t); handle(k, b, s, -1.32, 1.1, '#dfe4e5');
        for (const [a, z] of s > 0 ? [[-1.76, -.08], [2.2, 3.12]] : [[-1.76, 1.12], [2.2, 3.12]]) { k.patch(b, s, S(s, a, z, .6, .665), '#2c3235', .022, 2, 1); k.patch(b, s, S(s, a + .01, z - .01, .638, .65), c, .026, 2, 1); } k.patch(b, s, S(s, -1.95, 3.0, 2.15, 2.175), '#d3d2cb', .03, 6, 1); k.patch(b, s, S(s, -2.9, 3.14, 1.2, 1.212), '#c67c22', .006, 8, 1);
        for (const z of [-1.62, 1.02]) { shape(k, b, s, round(z - .055, z + .055, .78, .825, .02), '#b55f12', .016, '#ffae3a'); }
      }
      seam(k, b, -1, .2, .46, .74, .98, t);
      // a woven pattern on the stripe, fine lines under it, bare metal where hands and keys touch the doors
      const strip = ART.STRIPE(), long = (s, z0, z1) => { const n = Math.max(1, Math.round((z1 - z0) / 1.9)), L = (z1 - z0) / n; for (let i = 0; i < n; i++) bus.sheet.put(bus.boards.clear, new T.PlaneGeometry(L, .112), M(s * 1.034, 1.13, z0 + L * (i + .5), 0, s * Math.PI / 2), strip); }; long(-1, -1.12, 2.96); long(1, 1.3, 2.96); long(1, -1.12, -.06);
      for (const s of [-1, 1]) { for (const [y, h] of [[1.036, .009], [1.016, .005]]) for (const [a, z] of s > 0 ? [[-2.0, -.06], [1.26, 3.04]] : [[-2.0, 3.04]]) k.patch(b, s, S(s, a, z, y, y + h), '#f3efe2', .008, 6, 1); for (const [z, y, h] of [[-1.206, .71, .05], [-1.203, .93, .03], [-1.207, 1.0, .02], [-1.38, 1.055, .012], [-1.25, 1.062, .01], [-2.024, .6, .04], [-2.026, .82, .02]]) k.patch(b, s, S(s, z - .006, z + .006 + h * .1, y, y + h), '#93a5a6', .0075, 1, 1); pad(b, s * .86, .2, -1.83, .22, .24, .018, .007, '#1b1d1f'); }
      bus.sheet.put(bus.boards.clear, new T.PlaneGeometry(.6, .135), M(-.355, 1.965, 3.235, -.085), ART.WORDS('Yolun açık,')); bus.sheet.put(bus.boards.clear, new T.PlaneGeometry(.6, .135), M(.355, 1.965, 3.235, -.085), ART.WORDS('yüzün güler olsun'));
      // roof: hatch, sign box, marker lamps
      pad(b, 0, 2.665, 1.1, .82, .1, 1.5, .05, '#e6e5de'); pad(b, 0, 2.72, 1.1, .6, .05, .62, .025, '#cfcfc8'); pad(b, 0, 2.69, -1.69, .88, .27, .17, .04, '#f3f2ec'); bus.sign({ w: .8, h: .2, m: M(0, 2.69, -1.782, 0, Math.PI), bg: '#fbfaf5', ink: '#17191c' }); bus.sign({ w: .8, h: .2, m: M(0, 2.69, -1.598), bg: '#fbfaf5', ink: '#17191c' });
      for (const x of [-.72, -.55, .55, .72]) pad(b, x, 2.425, k.frontZ(x, 2.42) - .005, .1, .04, .05, .018, '#e58a22', 0, x > 0 ? -.35 : .35);
      // rear: two doors with a window each, hinges, lamps in a chrome frame, bumper, mud flaps, exhaust
      win(k, b, 'r', -.69, -.02, 1.36, 2.08); win(k, b, 'r', .02, .69, 1.36, 2.08); k.patch(b, 'r', R(-.005, .005, .52, 2.16), t, .008, 1, 4); k.patch(b, 'r', R(-.02, .02, 1.36, 2.08), K, .012, 1, 2); seam(k, b, 'r', -.72, .72, .53, 2.15, t, .05);
      for (const s of [-1, 1]) for (const y of [.66, 1.27, 2.0]) pad(b, s * .735, y, k.rearZ(.735, y) + .012, .05, .085, .03, .012, y > 1.1 ? '#e9e8e2' : '#1b8f99'); shape(k, b, 'r', round(.05, .22, 1.1, 1.17, .02), '#15181a', .012); pad(b, .135, 1.135, k.rearZ(.1, 1.13) + .03, .14, .025, .02, .009, '#dfe4e5');
      k.pair(b, 'r', R(.735, .935, .69, 1.06), c, .012); k.pair(b, 'r', R(.75, .92, .705, 1.045), '#3c0f0d', .018); k.patch(b, 'r', R(-.2, .2, 2.2, 2.235), '#7d1713', .02, 4, 1); k.patch(b, 'r', R(-.3, .3, .99, 1.03), '#dfe4e5', .025, 3, 1);
      band(k, b, 'r', .3, .52, .09, g); band(k, b, 'r', .43, .465, .1, '#3a4145', [[0, 0], [.5, 1], [1, 0]]); for (const s of [-1, 1]) { k.patch(b, 'r', R(s * .7 - .06, s * .7 + .06, .36, .4), '#a3211b', .1, 2, 1); pad(b, s * .84, .22, 2.16, .26, .3, .02, .008, '#1b1d1f'); } tube(b, [-.55, .24, 2.6], [-.55, .24, 3.36], .032, '#6b7276', 9); stepPlate(b, k, -.02 + .1, 1.1, .3);
      for (const s of [-1, 1]) bus.sign({ w: .86, h: .125, m: M(s * 1.045, .85, 2.7, 0, s * Math.PI / 2), ink: '#ffffff', clear: true, up: .14 });
    },
    head: [[.675, .865, .088], [.835, .895, .054]], tail: R(.76, .91, .87, 1.035), sigF: [[.955, .8], [.8, .768], [.8, .81], [.945, .845]], sigR: R(.76, .91, .715, .775), plate: [.455, .8], plateOut: .105,
    cabin(b, bus) {
      // a padded top that follows the windscreen, a turquoise line, a warm grey face; darker where parts meet, as if little light got in there
      const k = bus.skin, TOP = rgb('#3c4246'), FACE = rgb('#827c6f'), DARK = '#24282b', CARD = '#8d877a', TEAL = rgb('#23808c'), IVORY = rgb('#d8cfb8'), hug = (x, z, y) => Math.max(z, k.frontZ(x, Math.max(y, 1.28)) + .03), wide = .985;
      const roll = (pts, n = 18) => sweep(b, pts, -wide, wide, n, (x, z, y) => hug(x, z, y));
      roll([[-2.9, 1.262, shade(TOP, .4)], [-2.76, 1.284, shade(TOP, .78)], [-2.58, 1.281, TOP], [-2.44, 1.275, TOP], [-2.36, 1.264, shade(TOP, 1.08)], [-2.302, 1.245, shade(TOP, 1.16)], [-2.274, 1.222, shade(TOP, 1.05)], [-2.274, 1.206, shade(TOP, .6)], [-2.296, 1.196, shade(TOP, .25)]]);
      roll([[-2.296, 1.192, shade(TEAL, .3)], [-2.262, 1.19, shade(TEAL, .6)], [-2.228, 1.187, TEAL]], 8); roll([[-2.228, 1.187, IVORY], [-2.217, 1.183, IVORY]], 8);
      roll([[-2.217, 1.183, shade(FACE, 1.12)], [-2.206, 1.172, shade(FACE, 1.05)], [-2.2, 1.12, FACE], [-2.2, 1.02, shade(FACE, .92)], [-2.212, .96, shade(FACE, .72)], [-2.25, .915, shade(FACE, .45)], [-2.38, .88, shade(FACE, .22)]], 12);
      for (let i = 0; i < 64; i++) { const x = -.96 + i * .03; if (x > -.84 && x < -.18) continue; b.quad([x, 1.2415, -2.2955], [x + .017, 1.2415, -2.2955], [x + .017, 1.2465, -2.3015], [x, 1.2465, -2.3015], shade(IVORY, .8)); }   // seam
      for (let j = 0; j < 3; j++) for (let i = 0; i < 54; i++) { const x = -.8 + (i + (j % 2) * .5) * .03, y = 1.315 + j * .017, r = .0062 - j * .0015, z = k.frontZ(x, y) + .028; b.quad([x - r, y, z], [x, y - r, z], [x + r, y, z], [x, y + r, z], rgb('#14171a')); }   // printed dots along the lower edge of the windscreen
      // hood over the instruments: one shell with a round edge, black inside
      const H = (z, top, half, low) => { const o = [], r = .07; o.push([-half, low], [-half, top - r]); for (const a of [.4, .8, 1.2]) o.push([-half + r - Math.cos(a) * r, top - r + Math.sin(a) * r]); o.push([-half + r, top], [0, top + .004], [half - r, top]); for (const a of [1.2, .8, .4]) o.push([half - r + Math.cos(a) * r, top - r + Math.sin(a) * r]); o.push([half, top - r], [half, low]); return o.map(([x, y]) => [x - .5, y, z]); };
      skin3(b, [H(-2.5, 1.258, .34, 1.1), H(-2.42, 1.312, .33, 1.1), H(-2.32, 1.344, .322, 1.1), H(-2.235, 1.354, .318, 1.1), H(-2.212, 1.35, .312, 1.105)], [shade(TOP, .6), shade(TOP, .95), TOP, shade(TOP, 1.15), shade(TOP, 1.25)]); skin3(b, [H(-2.212, 1.35, .312, 1.105), H(-2.216, 1.338, .296, 1.12), H(-2.27, 1.332, .292, 1.12)], [shade(TOP, 1.1), shade(TOP, .5), shade(TOP, .12)]);
      chip(b, -.5, 1.214, -2.262, .585, .225, .03, .012, '#14171a', -.2); for (const x of [-.765, -.235]) b.geo(new T.CylinderGeometry(.008, .008, .006, 8), M(x, 1.15, -2.24, Math.PI / 2), rgb('#4b5156'));
      // middle: radio, rocker switches, an air grille, ashtray; right: glove box with its lock, a wooden tray for the change
      const near = (x0, x1, y0, y1, c, w = .03) => (x, y) => { const d = Math.max(x0 - x, x - x1, y0 - y, y - y1, 0); return shade(c, .5 + .5 * Math.min(1, d / w)); };
      chip(b, .13, 1.083, -2.196, .65, .185, .04, .014, near(-.16, .1, 1.1, 1.17, rgb('#353a3d'))); bus.radio(b, -.035, 1.145, -2.142);
      chip(b, -.06, 1.046, -2.172, .19, .046, .012, .005, '#2a2e31'); chip(b, -.06, 1.062, -2.163, .07, .008, .008, .003, '#8f989c');
      chip(b, .218, 1.095, -2.176, .135, .14, .012, .006, '#16191b'); for (let i = 0; i < 6; i++) { const x = .186 + (i % 2) * .064, y = 1.137 - Math.floor(i / 2) * .042; b.geo(new T.BoxGeometry(.052, .032, .014), M(x, y, -2.168, i % 3 ? .16 : -.16), rgb(i === 1 ? '#a5352a' : '#474d51')); b.quad([x - .009, y + .003, -2.1585], [x + .009, y + .003, -2.1585], [x + .009, y + .008, -2.1585], [x - .009, y + .008, -2.1585], rgb(['#8fd06a', '#f1d9c8', '#f0b64a', '#6fb7e6', '#e9ece8', '#e9ece8'][i])); }
      for (const [x, y, w, h, z] of [[.372, 1.1, .125, .115, -2.174], [-.9, 1.1, .1, .1, -2.196]]) { chip(b, x, y, z, w, h, .016, .008, DARK); chip(b, x, y, z + .004, w - .022, h - .022, .012, .003, '#0b0d0e'); for (let i = 0; i < 4; i++) b.geo(new T.BoxGeometry(w - .026, .006, .018), M(x, y + (i - 1.5) * (h - .03) / 4, z + .011, .5), rgb('#4d5458')); b.geo(new T.BoxGeometry(.008, h - .03, .01), M(x, y, z + .018), rgb('#9aa3a6')); }
      chip(b, .71, 1.082, -2.2, .455, .176, .012, .005, shade(FACE, .3)); chip(b, .71, 1.082, -2.198, .443, .164, .026, .012, shade(FACE, 1.14)); chip(b, .71, 1.146, -2.182, .07, .018, .016, .006, '#aeb6b8');
      const wood = '#8b5a33', tray = (x0, x1, y, z0, z1) => { block(b, x0, x1, y, y + .008, z0, z1, '#5e3a20'); block(b, x0, x1, y, y + .03, z1 - .009, z1, wood); for (const x of [x0, x1 - .009, x0 + .1]) block(b, x, x + .009, y, y + .027, z0, z1, '#a06c40'); }; tray(.5, .83, .962, -2.2, -2.095); for (let i = 0; i < 13; i++) b.geo(new T.CylinderGeometry(.0125, .0125, .004, 10), M(.622 + (i * 37 % 19) * .01, .975 + (i % 3) * .004, -2.178 + (i * 23 % 7) * .0095, (i % 3 - 1) * .2), rgb(i % 3 ? '#c9b063' : '#c3c9cb')); for (const [y, r] of [[.973, .1], [.976, -.08]]) b.geo(new T.BoxGeometry(.085, .0025, .045), M(.553, y, -2.15, 0, r), rgb(r > 0 ? '#9c6f86' : '#6f9a8e'));
      // steering column with its two stalks, console with a leather sleeve round the lever
      pad(b, -.5, 1.095, -2.13, .13, .11, .17, .035, '#2b2f32', .75); for (const s of [-1, 1]) { tube(b, [-.5 + s * .05, 1.115, -2.1], [-.5 + s * .2, 1.15, -2.115], .0065, '#1d2022', 6); chip(b, -.5 + s * .215, 1.154, -2.117, .045, .018, .018, .008, '#14171a', 0, 0, s * .22); }
      prism(b, [[-2.5, .5], [-2.45, .93], [-1.95, .86], [-1.55, .78], [-1.5, .5]], -.12, .32, '#4b4a46'); chip(b, .1, .865, -1.89, .4, .03, .5, .014, '#33373a', .15); for (let i = 0; i < 4; i++) b.geo(new T.CylinderGeometry(.062 - i * .012, .07 - i * .012, .02, 12), M(-.03, .885 + i * .018, -1.84 - i * .004), rgb(i % 2 ? '#1a1c1e' : '#2a2624')); chip(b, .21, .872, -1.78, .13, .02, .13, .008, '#1b1e20', .15);
      // sun visors with a seam, a photograph and a rosette tucked behind the band of the driver's one
      for (const x of [-.48, .5]) { pad(b, x, 2.13, -2.2, .62, .18, .024, .011, '#cbc4b2', .9); for (const e of [-.26, .26]) b.geo(new T.CylinderGeometry(.009, .009, .03, 6), M(x + e, 2.2, -2.26), rgb('#7f8b90')); }
      const vis = M(-.48, 2.13, -2.2, .9); bus.cloth(.105, .078, vis.clone().multiply(M(.205, -.012, .0145, 0, 0, -.07)), ART.PHOTO()); bus.cloth(.075, .085, vis.clone().multiply(M(-.215, -.01, .0145)), ART.ROSETTE());
      // doors beside the dashboard: soft sill, card with a turquoise field, arm rest, handle, window winder, pocket; a padded post
      for (const s of [-1, 1]) {
        tube(b, [s * .88, 1.42, -2.58], [s * .85, 1.78, -2.4], .018, '#6d6c66', 8); pad(b, s * .972, 1.318, -1.72, .07, .075, 1.3, .03, '#3c4246'); chip(b, s * .975, 1.0, -1.62, .03, .52, .8, .02, CARD); chip(b, s * .963, 1.155, -1.62, .016, .15, .7, .01, '#2b7f8e'); chip(b, s * .963, 1.073, -1.62, .016, .008, .7, .003, '#d8cfb8');
        chip(b, s * .935, 1.03, -1.5, .07, .055, .42, .024, '#33383b'); chip(b, s * .945, .84, -1.62, .05, .15, .6, .02, '#5e5a51'); chip(b, s * .95, 1.16, -1.86, .014, .035, .1, .006, '#c3c9cb'); b.geo(new T.CylinderGeometry(.022, .026, .022, 12), M(s * .945, 1.13, -1.42, 0, 0, Math.PI / 2), rgb('#2a2d30')); tube(b, [s * .93, 1.13, -1.42], [s * .925, 1.2, -1.48], .007, '#aeb6b8', 6); chip(b, s * .91, 1.2, -1.48, .035, .024, .024, .01, '#1a1d1f');
        chip(b, s * .962, 1.72, -2.012, .018, .78, .078, .008, (x, y) => shade(rgb('#d6cfbb'), .62 + .38 * clamp((y - 1.34) / .3, 0, 1)), 0, 0, s * .087);
      }
      chip(b, -.5, .512, -1.9, .56, .022, .6, .008, '#23272a'); for (let i = 0; i < 9; i++) block(b, -.75, -.25, .522, .529, -2.15 + i * .06, -2.13 + i * .06, '#33383b'); chip(b, .56, .512, -1.9, .56, .022, .6, .008, '#23272a'); for (let i = 0; i < 9; i++) block(b, .31, .81, .522, .529, -2.15 + i * .06, -2.13 + i * .06, '#33383b');
      mirror(b, .02, 2.0, -2.26, bus); bus.cosy(b);
      bus.cluster({ w: .5, h: .16, m: M(-.5, 1.238, -2.229, -.2), style: 'classic' });
      const gh = bus.ghost = quadTex(bus.ctex, .42, .12, M(-.56, 1.43, k.frontZ(.56, 1.43) + .045, .5, 0, 0).multiply(new T.Matrix4().makeScale(1, -1, 1)), bus.body); Object.assign(gh.material, { transparent: true, opacity: .34, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, forceSinglePass: true }); gh.visible = false;   // at night the lit dials stand faintly in the windscreen
      return { at: [-.5, 1.166, -2.015], tilt: -.72, r: .225, lever: [-.115, 1.4, -1.9], foot: [-.03, .87, -1.84], beads: true, make(s) {
        // rim bound with cord, rubbed bright where the hands lie; the binding is left open at the spokes
        const cord = rgb('#3a2519'), pale = rgb('#a47a4f'), bare = rgb('#33373a'), edge = rgb('#15100c'); s.geo(new T.TorusGeometry(.225, .0185, 7, 72), M(0, 0, 0), (x, y) => { const a = Math.atan2(y, x), i = Math.round(a / 6.2832 * 72), w = Math.max(0, Math.cos((Math.abs(a - 1.5708) - 1.05) * 2.2)) ** 3 * (y > 0 ? 1 : .2), open = Math.abs(Math.abs(Math.atan2(x, -y)) - 2.2) < .1 || Math.abs(Math.atan2(x, -y)) < .12; return open ? bare : i % 3 === 0 ? edge : cord.map((v, k) => v + (pale[k] - v) * w * .75); });
        spoke(s, 0, .03, .22, .046, '#4b4f52'); for (const a of [2.2, -2.2]) spoke(s, a, .03, .22, .038, '#4b4f52'); // horn: a soft cap with a fine chrome ring and a tulip
        const cap = [[.074, 0], [.075, .014], [.069, .026], [.055, .034], [.03, .0385], [.0001, .04]].map(p => new T.Vector2(...p)); s.geo(new T.LatheGeometry(cap, 26), M(0, 0, -.008, Math.PI / 2), (x, y, z) => shade(rgb('#33383b'), .6 + .6 * clamp((z + .01) / .04, 0, 1))); s.geo(new T.TorusGeometry(.0565, .0022, 5, 30), M(0, 0, .0255), rgb('#aeb6b8'));
        const leaf = (pts, c, z) => { const q = new T.Shape(); q.moveTo(...pts[0]); for (let i = 1; i < pts.length; i += 2) q.quadraticCurveTo(...pts[i], ...pts[i + 1]); s.geo(new T.ShapeGeometry(q, 5), M(0, -.002, z), rgb(c)); }, pair = (pts, c, z) => { leaf(pts, c, z); leaf(pts.map(([x, y]) => [-x, y]).reverse(), c, z); };
        pair([[0, -.004], [.021, .002], [.017, .031], [.008, .014], [0, -.004]], '#b5342c', .0335); leaf([[0, -.005], [.013, .006], [0, .029], [-.013, .006], [0, -.005]], '#d8493a', .0342); pair([[0, -.03], [.02, -.022], [.021, -.001], [.008, -.012], [0, -.03]], '#2a919c', .0335); leaf([[-.0012, -.03], [0, -.03], [.0012, -.03], [.0014, -.01], [.001, -.004], [0, -.004], [-.001, -.004], [-.0014, -.01], [-.0012, -.03]], '#2a919c', .0338);
      } };
    },
  },

  // light blue low city midibus
  midibus: {
    rows: [[.26, -2.84, 2.9, .96, .3, .14], [.46, -2.93, 2.94, 1, .34, .16], [.75, -2.95, 2.95, 1.02, .36, .17], [1.0, -2.92, 2.95, 1.03, .36, .17], [1.22, -2.84, 2.95, 1.03, .35, .17], [2.18, -2.42, 2.9, .985, .3, .2], [2.38, -2.3, 2.84, .95, .32, .24], [2.52, -2.1, 2.72, .86, .34, .28], [2.6, -1.8, 2.5, .68, .3, .3], [2.63, -1.4, 2.1, .3, .2, .2]],
    ys: [.36, .6, .98, 1.12, 1.26, 1.34, 1.4, 2.06, 2.14, 2.26], zs: [-2.02, -1.95, -1.42, -1.36, -1.3, -.6, .1, .16, .22, 1.2, 1.26, 2.3, 2.36, 2.6], bow: .12, wheel: .37, eye: [-.48, 1.84, -1.34], hub: '#e3e6e7', roof: 2.6, ceil: [2.38, 2.5, '#d3d9dd', '#a9b2b8'],
    paint(q) {
      const B = '#9dc6e6';
      if (q.y > 2.26) return B;
      if (q.part === 'front') return q.y > 2.14 ? (q.k < 4 ? K : B) : q.y > 1.4 ? (q.k < 5 ? 'screen' : K) : q.y > 1.22 ? K : B;
      if (q.part === 'pillar') return q.y > 1.4 && q.y < 2.06 ? 'glass' : q.y > 1.34 ? (q.y > 2.14 ? B : K) : B;
      if (q.part === 'rear') return q.y > 1.34 && q.y < 2.14 ? (q.x < .78 && q.y > 1.4 && q.y < 2.06 ? 'glass' : K) : B;
      if (q.s > 0 && q.z > -1.3 && q.z < .1 && q.y > .36 && q.y < 2.26) return null;
      if (q.y > 1.34 && q.y < 2.14) return q.z > 2.6 ? B : q.y > 1.4 && q.y < 2.06 && !(q.z > -2.02 && q.z < -1.95 || q.z > -1.42 && q.z < -1.3 || q.z > .1 && q.z < .22 || q.z > 1.2 && q.z < 1.26 || q.z > 2.3) ? 'glass' : K;
      return B;
    },
    lining: (y, w) => w === 'front' && y > 1.3 && y < 2.2 ? '#2f86d6' : y > 2.2 ? '#d5dadd' : y > 1.34 ? '#aeb6bb' : '#7f868b',
    seats: [[-.66, -.55], [-.22, -.55], [-.66, .25], [-.22, .25], [-.66, 1.05], [-.22, 1.05], [-.66, 1.85], [-.22, 1.85], [.66, .62], [.66, 1.36], [.27, 2.15], [.66, 2.15]], seat: ['#2c4d8f', '#2c4d8f'],
    outside(b, k, body, bus) {
      const B = '#86b2d4', c = '#c8d0d4', d = '#16181b';
      // face: one black mask with twin round lamps and a light strip, bonnet line, low grille, dark lip
      frit(k, b, 1.4, 2.14, y => { const r = k.row(y); return r[3] - r[4] + .783 * r[4]; }, '#101315', .05, .04, .04);
      k.pair(b, 'f', [[1.0, .7], [.42, .64], [.42, .92], [.97, 1.05]], d, .012); k.patch(b, 'f', F(-.43, .43, .64, .92), d, .012); for (let i = 0; i < 5; i++) k.patch(b, 'f', F(-.4, .4, .665 + i * .05, .684 + i * .05), i === 4 ? c : '#3a4146', .024, 10, 1);
      for (const s of [-1, 1]) { bowl(k, b, 'f', s * .84, .915, .062, '#6d777d'); bowl(k, b, 'f', s * .68, .885, .056, '#6d777d'); } k.pair(b, 'f', [[.9, .765], [.53, .715], [.53, .735], [.9, .785]], '#f2f7f8', .024, 5, 1);
      k.patch(b, 'f', F(-.78, .78, 1.085, 1.093), B, .006, 12, 1); k.pair(b, 'f', F(.772, .78, 1.09, 1.22), B, .006, 1, 1); k.patch(b, 'f', F(-.3, .3, 1.13, 1.165), '#1b2024', .01, 4, 1);
      band(k, b, 'f', .27, .58, .05, '#a6cdeb'); band(k, b, 'f', .26, .36, .065, '#22272a'); k.patch(b, 'f', [[.5, .385], [-.5, .385], [-.58, .5], [.58, .5]], d, .055); for (let i = 0; i < 2; i++) k.patch(b, 'f', F(-.5, .5, .412 + i * .035, .424 + i * .035), '#3a4146', .06, 8, 1); for (const s of [-1, 1]) { bowl(k, b, 'f', s * .74, .455, .05, '#6d777d'); k.disc(b, 'f', s * .74, .455, .045, '#9fb3bb', .068, '#eef4f4'); }
      // sides: one dark window band, seams, steps in the skirt, ramp signs
      for (const s of [-1, 1]) {
        for (const [a, z, v] of [[-1.95, -1.42], [.22, 1.2, 1], [1.26, 2.3, 1], ...(s < 0 ? [[-1.3, .1, 1]] : [])]) win(k, b, s, a, z, 1.4, 2.06, v, '#0f1214', .04); seam(k, b, s, -2.02, -1.38, .5, 2.14, B); handle(k, b, s, -1.5, 1.16, '#2a2f33'); k.patch(b, s, S(s, .2, 2.85, 1.325, 1.345), '#dfeaf2', .012, 5, 1);
        k.patch(b, s, S(s, s > 0 ? .2 : -1.5, 1.22, .36, .42), '#22272a', .016, 3, 1); k.patch(b, s, S(s, 2.35, 2.82, .36, .42), '#22272a', .016, 2, 1); k.patch(b, s, S(s, -1.42, 2.8, 2.2, 2.222), '#8fb9da', .024, 6, 1); for (const z of [1.94, 2.36]) k.patch(b, s, S(s, z, z + .007, .9, 1.33), B, .005, 1, 1); for (const z of s > 0 ? [.34, 2.72] : [-1.2, .34, 2.72]) shape(k, b, s, round(z - .05, z + .05, .8, .84, .018), '#b55f12', .014, '#ffae3a');
      }
      const sign = (z, y) => { shape(k, b, 1, round(z - .085, z + .085, y - .085, y + .085, .02), '#1f6fc2', .012); k.patch(b, 1, S(1, z - .014, z + .02, y - .012, y + .04), '#ffffff', .016, 1, 1); k.patch(b, 1, S(1, z - .05, z + .02, y - .028, y - .01), '#ffffff', .016, 1, 1); shape(k, b, 1, round(z - .02, z + .02, y + .047, y + .075, .012), '#ffffff', .016); rim(k, b, 1, round(z - .05, z + .05, y - .062, y + .02, .035), round(z - .038, z + .038, y - .05, y + .008, .03), '#ffffff', .016); }; sign(.38, 1.06); seam(k, b, -1, 2.44, 2.7, .62, .86, B);
      cooler(b, 1.5, 1.28, 1.7, .2, 2.58, '#abd0ec'); pad(b, 0, 2.63, -.5, .7, .07, .7, .03, '#9cc4e2');
      // rear: wide window, lamp towers, flap, bumper
      win(k, b, 'r', -.78, .78, 1.4, 2.06, 0, '#0f1214', .045); k.pair(b, 'r', R(.775, .975, .6, 1.24), d, .012); for (const s of [-1, 1]) { bowl(k, b, 'r', s * .872, 1.16, .05, '#4c2321'); k.disc(b, 'r', s * .872, 1.16, .046, '#5f100d', .03, '#c43129'); k.disc(b, 'r', s * .872, .665, .04, '#aab7bc', .024, '#eef3f3'); }
      seam(k, b, 'r', -.68, .68, .58, 1.3, B, .05); shape(k, b, 'r', round(-.12, .12, .96, 1.02, .02), '#15181a', .01); pad(b, 0, .99, k.rearZ(0, .99) + .025, .16, .022, .02, .008, '#c8d0d4'); band(k, b, 'r', .27, .5, .08, '#98c2e2'); band(k, b, 'r', .26, .35, .09, '#22272a'); for (const s of [-1, 1]) { k.patch(b, 'r', R(s * .7 - .06, s * .7 + .06, .4, .435), '#a3211b', .09, 2, 1); pad(b, s * .84, .22, 2.28, .24, .28, .02, .008, '#1b1d1f'); } k.patch(b, 'r', R(-.3, .3, .735, .77), '#dfe4e5', .024, 3, 1); k.patch(b, 'r', R(-.18, .18, 2.23, 2.262), '#7d1713', .018, 3, 1);
      bus.sign({ w: 1.3, h: .15, m: M(0, 2.19, -2.445, .3, Math.PI, 0), bg: '#0d0f10', ink: '#ffb02e' }); bus.sign({ w: .8, h: .13, m: M(0, 1.97, 2.935), bg: '#0d0f10', ink: '#ffb02e' });
    },
    head: [[.84, .915, .058], [.68, .885, .052]], tail: R(.822, .922, .9, 1.06), sigF: F(.56, .9, .755, .775), sigR: R(.822, .922, .74, .84), plate: [.52, .65], plateOut: .075, ramp: true,
    cabin(b, bus) {
      const g = '#2b2e31', d = '#1e2023';
      prism(b, [[-2.8, .95], [-2.76, 1.34], [-2.35, 1.3], [-2.2, 1.18], [-2.18, .95], [-2.3, .86]], -.98, .98, g); prism(b, [[-2.42, 1.28], [-2.36, 1.5], [-2.16, 1.5], [-2.14, 1.47], [-2.2, 1.2]], -.72, -.24, d);
      for (const x of [-.84, -.12]) vent(b, x, 1.24, -2.18, .07, '#4a5054', .3); block(b, -.9, -.8, 1.03, 1.11, -2.185, -2.17, d); b.geo(new T.CylinderGeometry(.028, .028, .02, 14), M(-.1, 1.1, -2.175, Math.PI / 2), rgb('#3fd07a')); b.geo(new T.CylinderGeometry(.02, .02, .03, 14), M(-.1, 1.1, -2.172, Math.PI / 2), rgb('#17191b')); block(b, -.14, -.06, .98, 1.04, -2.185, -2.165, '#15171a');
      // tower with the touch screen, turned to the driver
      const t = new T.Matrix4().makeTranslation(.33, 0, -2.12).multiply(new T.Matrix4().makeRotationY(-.22)), q = new Buf(); prism(q, [[-.18, .8], [-.18, 1.52], [-.12, 1.54], [.02, 1.13], [.16, 1.05], [.2, .92], [.1, .8]], -.24, .24, '#25282b'); prism(q, [[-.185, 1.5], [-.19, 1.56], [-.1, 1.56], [-.1, 1.5]], -.2, .2, '#8f9699'); for (let i = 0; i < 8; i++) q.geo(new T.BoxGeometry(.036, .022, .012), M(-.175 + i * .05, 1.105, .05, -.5), rgb(i === 0 || i === 2 ? '#d5392b' : '#454b4f')); q.geo(new T.CylinderGeometry(.03, .034, .03, 16), M(0, 1.07, .12, .5), rgb('#b9c0c3')); q.geo(new T.TorusGeometry(.036, .005, 5, 18), M(0, 1.065, .12, -1.1), rgb('#4aa3ff')); b.geo(q.build(), t, '#fff'); { const c = q.c, n = b.c.length - c.length; for (let i = 0; i < c.length; i++) b.c[n + i] = c[i]; }
      bus.screen({ w: .38, h: .24, m: t.clone().multiply(M(0, 1.325, -.035, -.33)), style: 'tower' }); prism(b, [[-1.9, .95], [-1.9, 1.03], [-1.45, 1.03], [-1.4, .95]], -.22, -.14, '#232629');
      for (const s of [-1, 1]) { tube(b, [s * .93, 1.55, -2.5], [s * .9, 1.95, -2.32], .02, '#b9c0c4'); } const D = { card: '#4d555c', field: '#2f74b5', dark: '#24282b', metal: '#b9c0c4', sill: 1.27 }; doorCard(b, bus.skin, -1, -2.16, -1.22, D); doorCard(b, bus.skin, 1, -2.16, -1.38, D); mirror(b, .1, 2.05, -2.3, bus);
      for (const [x, z] of [[.4, -1.3], [.4, .12], [-.02, 1.4]]) tube(b, [x, .5, z], [x, 2.5, z], .02, '#f0c31f'); for (const x of [-.02, .4]) tube(b, [x, 2.3, -1.1], [x, 2.3, 2.5], .018, '#f0c31f'); tube(b, [.4, 1.2, -1.3], [.95, 1.2, -1.34], .018, '#f0c31f'); tube(b, [.4, 1.2, .12], [.95, 1.2, .14], .018, '#f0c31f');
      bus.cluster({ w: .42, h: .18, m: M(-.48, 1.385, -2.165, -.3), style: 'digital' });
      block(b, -.245, -.115, 1.028, 1.036, -1.93, -1.74, '#15171a');
      return { at: [-.48, 1.2, -1.98], tilt: -.6, r: .215, lever: [-.13, 1.24, -1.9], foot: [-.18, 1.02, -1.84], make(s) { ring(s, .215, .021, '#1d2022'); ring(s, .2, .012, '#2b2f32'); s.geo(new T.BoxGeometry(.15, .11, .035), M(0, .005, .01), rgb('#26292c')); for (const x of [-1, 1]) { s.geo(new T.BoxGeometry(.12, .03, .02), M(x * .13, .02, .004), rgb('#aeb5b9')); s.geo(new T.BoxGeometry(.03, .16, .02), M(x * .045, -.12, .004, 0, 0, x * -.16), rgb('#aeb5b9')); } s.geo(new T.BoxGeometry(.07, .03, .02), M(0, -.19, .004), rgb('#aeb5b9')); s.geo(new T.BoxGeometry(.05, .035, .01), M(0, .012, .03), rgb('#8f979b')); s.geo(new T.BoxGeometry(.02, .046, .046), M(0, .215, 0), rgb('#2f86d6')); } };
    },
  },

  // white high-roof shuttle with a bonnet
  servis: {
    rows: [[.28, -3.3, 3.4, .95, .32, .12], [.46, -3.42, 3.44, .99, .36, .12], [.8, -3.42, 3.44, 1.01, .38, .13], [1.0, -3.34, 3.44, 1.015, .38, .13], [1.1, -3.14, 3.44, 1.015, .36, .13], [1.24, -2.62, 3.44, 1.01, .3, .14], [2.06, -1.92, 3.42, .935, .24, .15], [2.3, -1.66, 3.4, .905, .26, .17], [2.5, -1.3, 3.36, .87, .3, .2], [2.66, -.9, 3.24, .76, .3, .25], [2.74, -.4, 3.0, .5, .25, .25], [2.76, .2, 2.6, .2, .1, .1]],
    ys: [.56, .78, 1.3, 1.36, 2.02, 2.08, 2.16], zs: [-1.9, -1.82, -1.08, -1, -.4, .2, .28, 1.3, 1.36, 2.4, 2.46, 3.06, 3.14], bow: .14, wheel: .36, eye: [-.48, 1.76, -1.06], hub: '#c9cdd0', roof: 2.72, ceil: [2.4, 2.6, '#d5d6d6', '#aeb1b3'],
    paint(q) {
      const w = '#f7f7f5', d = '#3a3d40';
      if (q.y < .56) return d;
      if (q.part === 'front') return q.y > 1.24 && q.y < 2.06 ? (q.k < 5 ? 'screen' : w) : w;
      if (q.part === 'pillar') return q.y > 1.3 && q.y < 2.02 ? 'glass' : w;
      if (q.part === 'rear') return q.y > 1.3 && q.y < 2.08 && q.x < .74 && q.x > .04 ? 'glass' : w;
      if (q.s > 0 && q.z > -1 && q.z < .2 && q.y > .46 && q.y < 2.16) return null;
      if (q.z < -1.08) return q.y > 1.3 && q.y < 2.02 ? 'glass' : w;
      if (q.y > 1.3 && q.y < 2.08 && q.z < 3.06) return q.z < -1 || q.z > .2 && q.z < .28 || q.z > 1.3 && q.z < 1.36 || q.z > 2.4 && q.z < 2.46 || q.y > 2.02 || q.y < 1.36 ? K : 'glass';
      return w;
    },
    lining: y => y > 2.35 ? '#d3d8e0' : y > 2.2 ? '#d9dadb' : y > 1.3 ? '#b9bcbe' : '#63686c',
    seats: [[.27, -1.35], [.66, -1.35], [-.66, -.35], [-.22, -.35], [-.66, .45], [-.22, .45], [-.66, 1.25], [-.22, 1.25], [-.66, 2.05], [-.22, 2.05], [.66, .78], [.66, 1.6], [-.66, 2.9], [-.25, 2.9], [.25, 2.9], [.66, 2.9]], seat: ['#3c4045', '#3c4045'],
    outside(b, k, body, bus) {
      const d = '#32363a', c = '#c6ccd0', g = '#c4c6c5', w = '#f7f7f5';
      // face: slanted lamps, wide grille with three bright bars, dark bumper, bonnet lines
      frit(k, b, 1.24, 2.06, y => { const r = k.row(y); return r[3] - r[4] + .783 * r[4]; });
      k.patch(b, 'f', [[.395, .6], [-.395, .6], [-.5, 1], [.5, 1]], c, .012); k.patch(b, 'f', [[.375, .62], [-.375, .62], [-.478, .982], [.478, .982]], '#111416', .02); for (let i = 0; i < 3; i++) { const y = .68 + i * .1, x = .385 + i * .028; k.patch(b, 'f', F(-x, x, y, y + .036), '#8c979c', .034, 10, 1); k.patch(b, 'f', F(-x, x, y + .022, y + .036), '#e1e6e8', .038, 10, 1); }
      k.pair(b, 'f', [[.985, .87], [.53, .765], [.55, .955], [.93, 1.06]], c, .01); k.pair(b, 'f', [[.972, .882], [.545, .785], [.563, .942], [.92, 1.045]], '#1b2024', .016); for (const s of [-1, 1]) { bowl(k, b, 'f', s * .665, .882, .052, '#7b868c'); bowl(k, b, 'f', s * .8, .928, .05, '#7b868c'); } k.pair(b, 'f', [[.945, .9], [.57, .802], [.57, .818], [.945, .916]], '#f2f7f8', .026, 5, 1);
      k.pair(b, 'f', [[.62, 1.06], [.612, 1.06], [.5, 1.2], [.508, 1.2]], g, .006, 1, 2); band(k, b, 'f', .28, .585, .075, d); k.patch(b, 'f', F(-.5, .5, .32, .41), '#15181a', .08); for (let i = 0; i < 2; i++) k.patch(b, 'f', F(-.49, .49, .34 + i * .032, .35 + i * .032), '#454c51', .085, 8, 1); for (const s of [-1, 1]) { bowl(k, b, 'f', s * .75, .45, .048, '#7b868c'); k.disc(b, 'f', s * .75, .45, .043, '#9fb3bb', .092, '#eef4f4'); }
      // sides: tinted windows, doors, rubbing strip, rail of the sliding door, rain rail
      for (const s of [-1, 1]) {
        frame(k, b, s, [[-1.075, 2.03], [-1.62, 2.03], [-2.17, 1.29], [-1.075, 1.29]], .036, '#15181b', .07, .01); for (const [a, z, v] of [[.28, 1.3, 1], [1.36, 2.4, 1], [2.46, 3.06], ...(s < 0 ? [[-1, .2, 1]] : [])]) win(k, b, s, a, z, 1.36, 2.02, v, '#0f1214', .04); frame(k, b, s, [[-1.045, 2.1], [-1.6, 2.1], [-2.22, 1.25], [-1.9, 1.05], [-1.9, .6], [-1.045, .6]], .0065, g, .04, .005); handle(k, b, s, -1.2, 1.15, s > 0 ? w : w); k.patch(b, s, S(s, -.9, 3.2, 2.17, 2.19), '#d9dad8', .03, 6, 1);
        for (const [a, z] of s > 0 ? [[-1.86, -1.03], [.23, 1.33], [2.36, 3.28]] : [[-1.86, 1.33], [2.36, 3.28]]) k.patch(b, s, S(s, a, z, .655, .745), d, .024, 2, 1); for (const z of s > 0 ? [-1.45, .75, 2.85] : [-1.45, -.3, .75, 2.85]) shape(k, b, s, round(z - .05, z + .05, .68, .72, .018), '#b55f12', .03, '#ffae3a');
      }
      seam(k, b, -1, -1, 3.16, .6, 2.1, g); k.patch(b, 1, S(1, .26, 1.66, 1.13, 1.165), '#8f9698', .01, 3, 1); k.patch(b, 1, S(1, .27, 1.65, 1.142, 1.153), '#34393c', .014, 3, 1); seam(k, b, -1, 2.55, 2.8, .84, 1.08, g); stepPlate(b, k, -.94, .14, .3);
      cooler(b, 1.75, 1.16, 1.75, .19, 2.68, '#eeeeec'); pad(b, 0, 2.735, -.15, .62, .07, .6, .03, '#dedfdd'); tube(b, [.1, 2.3, -1.72], [.1, 2.78, -1.58], .008, '#222');
      // rear: two doors with windows, hinges, tall lamps, bumper with a step
      win(k, b, 'r', -.72, -.045, 1.33, 2.06, 0, '#0f1214', .04); win(k, b, 'r', .045, .72, 1.33, 2.06, 0, '#0f1214', .04); k.patch(b, 'r', R(-.005, .005, .5, 2.34), '#7c8183', .01, 1, 5); seam(k, b, 'r', -.79, .79, .5, 2.36, g, .05); for (const s of [-1, 1]) for (const y of [.68, 1.26, 2.16]) pad(b, s * .8, y, k.rearZ(.8, y) + .012, .05, .09, .03, .012, '#e9e9e7');
      shape(k, b, 'r', round(.04, .22, 1.02, 1.09, .02), '#15181a', .012); pad(b, .13, 1.055, k.rearZ(.1, 1.05) + .03, .15, .025, .02, .009, '#33383b'); k.pair(b, 'r', R(.845, .985, .7, 1.26), '#4d0f0d', .012); k.patch(b, 'r', R(-.3, .3, 2.225, 2.262), '#8e1c19', .02, 4, 1); for (const s of [-1, 1]) { k.disc(b, 'r', s * .915, .97, .036, '#aab7bc', .024, '#eef3f3'); k.patch(b, 'r', R(s * .68 - .06, s * .68 + .06, .5, .535), '#a3211b', .02, 2, 1); pad(b, s * .84, .22, 2.35, .24, .28, .02, .008, '#1b1d1f'); }
      band(k, b, 'r', .27, .48, .11, d); pad(b, 0, .475, 3.5, 1.1, .02, .12, .008, '#4a5156'); k.patch(b, 'r', R(-.3, .3, .675, .71), '#dfe4e5', .024, 3, 1); tube(b, [-.6, .22, 2.9], [-.6, .22, 3.52], .03, '#6b7276', 9);
      bus.sign({ w: .62, h: .13, m: M(.42, 1.42, -2.43, .7, Math.PI, 0), bg: '#16181b', ink: '#ffffff' });
    },
    head: [[.665, .882, .048], [.8, .928, .046]], tail: R(.86, .97, 1.03, 1.235), sigF: [[.9, 1.012], [.6, .926], [.6, .941], [.9, 1.029]], sigR: R(.86, .97, .72, .9), plate: [.47, .6], plateOut: .1,
    cabin(b, bus) {
      const g = '#3a3e42', d = '#26292c', c = '#c9ced1', I = 'rgb';
      prism(b, [[-2.55, .95], [-2.5, 1.25], [-2.12, 1.27], [-1.98, 1.2], [-1.93, 1.06], [-1.98, .9], [-2.2, .82]], -.94, .94, g); prism(b, [[-2.0, .88], [-1.96, 1.04], [-1.925, 1.06], [-1.93, .9]], .32, .92, '#4a4f53'); prism(b, [[-2.2, 1.24], [-2.14, 1.35], [-1.96, 1.33], [-1.94, 1.2]], -.72, -.24, d);
      // black centre piece with two round vents and the wide screen
      prism(b, [[-2.06, 1.0], [-2.06, 1.3], [-1.95, 1.3], [-1.89, 1.04], [-1.92, 1.0]], -.16, .44, '#15171a'); for (const x of [-.1, .38]) vent(b, x, 1.2, -1.9, .052, c, .22); vent(b, -.86, 1.12, -1.92, .062, c, .15); vent(b, .87, 1.14, -1.92, .055, c, .15);
      for (let i = 0; i < 7; i++) block(b, 0 + i * .042, .03 + i * .042, 1.045, 1.062, -1.885, -1.875, '#5a6064'); block(b, -.02, .3, .93, .98, -1.95, -1.91, '#1b1e20'); for (let i = 0; i < 5; i++) block(b, .01 + i * .058, .05 + i * .058, .945, .965, -1.91, -1.902, i === 2 ? '#d5392b' : '#4d5357');
      prism(b, [[-2.1, .7], [-2.0, .9], [-1.72, .84], [-1.66, .78], [-1.7, .7]], -.12, .36, '#33373a'); b.geo(new T.ConeGeometry(.085, .1, 4, 1), M(.0, .88, -1.79, .25, .785), rgb('#17191b')); for (const x of [.18, .28]) { b.geo(new T.CylinderGeometry(.042, .038, .03, 16), M(x, .862, -1.8, .2), rgb('#101214')); b.geo(new T.TorusGeometry(.042, .005, 5, 16), M(x, .878, -1.8, Math.PI / 2 + .2), rgb('#5a6064')); }
      for (const s of [-1, 1]) doorCard(b, bus.skin, s, -1.95, -1.03, { card: '#484d51', field: '#73797d', dark: '#232629', metal: c, sill: 1.27 });
      prism(b, [[-1.58, 2.42], [-1.6, 2.33], [-1.5, 2.285], [-1.28, 2.34], [-1.2, 2.53]], -.17, .21, '#8f9497'); for (const x of [-.09, .13]) { pad(b, x, 2.303, -1.41, .12, .02, .1, .009, '#f3f1e6', -.24); } chip(b, .02, 2.3, -1.42, .05, .016, .05, .005, '#33383b', -.24); mirror(b, .02, 1.87, -1.64, bus); block(b, .0, .09, 1.27, 1.32, -2.02, -1.98, '#8f979b');
      bus.cluster({ w: .44, h: .15, m: M(-.48, 1.265, -1.935, -.18), style: 'twin' }); bus.screen({ w: .33, h: .15, m: M(.14, 1.2, -1.9, -.22), style: 'wide' });
      return { at: [-.48, 1.16, -1.74], tilt: -.55, r: .205, lever: [0, 1.04, -1.76], foot: [0, .86, -1.795], make(s) { ring(s, .205, .021, '#1b1e20'); s.geo(new T.CylinderGeometry(.075, .08, .035, 20), M(0, 0, .012, Math.PI / 2), rgb('#1f2224')); s.geo(new T.TorusGeometry(.036, .005, 6, 22), M(0, 0, .034), rgb('#dfe4e6')); s.geo(new T.CylinderGeometry(.012, .012, .01, 10), M(0, 0, .034, Math.PI / 2), rgb('#dfe4e6')); for (const x of [-1, 1]) { s.geo(new T.BoxGeometry(.125, .045, .02), M(x * .128, .012, .004, 0, 0, x * .1), rgb('#202326')); s.geo(new T.BoxGeometry(.12, .009, .022), M(x * .128, -.016, .008, 0, 0, x * .1), rgb('#c9ced1')); } s.geo(new T.BoxGeometry(.05, .12, .02), M(0, -.135, .004), rgb('#b4bbbf')); s.geo(new T.BoxGeometry(.012, .1, .024), M(0, -.135, .006), rgb('#2b2f32')); } };
    },
  },
};

// ---------- dashboards drawn on small canvases ----------
function dialFace(g, x, y, r, k, top, marks, ink = '#e9eef0') {
  const a0 = Math.PI * .78, a1 = Math.PI * 2.22; g.strokeStyle = '#6a7479'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke(); g.fillStyle = ink; g.font = `600 ${r * .24}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i <= marks; i++) { const a = lerp(a0, a1, i / marks), c = Math.cos(a), s = Math.sin(a); g.strokeStyle = ink; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + c * r * .98, y + s * r * .98); g.lineTo(x + c * r * .84, y + s * r * .84); g.stroke(); if (i % 2 === 0) g.fillText(Math.round(top * i / marks), x + c * r * .64, y + s * r * .64); }
  const a = lerp(a0, a1, clamp(k, 0, 1)); g.strokeStyle = '#ff4a35'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * .84, y + Math.sin(a) * r * .84); g.stroke(); g.fillStyle = '#22272a'; g.beginPath(); g.arc(x, y, r * .13, 0, 7); g.fill();
}
// small lamps of the instrument panel; on: 1 left, 2 right, 4 lights, 8 hand brake, 16 door
const SPOTS = { classic: [[.41, .16], [.57, .16], [.92, .3], [.92, .52], [.92, .74]], digital: [[.06, .5], [.94, .5], [.1, .22], [.1, .78], [.92, .8]], twin: [[.405, .17], [.595, .17], [.42, .88], [.5, .88], [.58, .88]] };
function telltales(g, w, h, style, on) {
  const at = SPOTS[style], s = h * .075; g.lineWidth = s * .28; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 5; i++) {
    const x = at[i][0] * w, y = at[i][1] * h, lit = on & 1 << i, c = lit ? ['#35e36a', '#35e36a', '#43d17c', '#ff4433', '#ff4433'][i] : '#2b3135'; g.fillStyle = g.strokeStyle = c; g.beginPath();
    if (i < 2) { const d = i ? 1 : -1; g.moveTo(x + d * s, y); g.lineTo(x, y - s); g.lineTo(x, y - s * .4); g.lineTo(x - d * s, y - s * .4); g.lineTo(x - d * s, y + s * .4); g.lineTo(x, y + s * .4); g.lineTo(x, y + s); g.fill(); }
    else if (i === 2) { g.arc(x + s * .2, y, s * .75, -1.57, 1.57); g.fill(); g.beginPath(); for (const k of [-.5, 0, .5]) { g.moveTo(x - s * .1, y + k * s); g.lineTo(x - s, y + k * s + s * .2); } g.stroke(); }
    else if (i === 3) { g.arc(x, y, s * .85, 0, 6.3); g.stroke(); g.fillRect(x - s * .12, y - s * .5, s * .24, s * .6); g.fillRect(x - s * .12, y + s * .28, s * .24, s * .24); }
    else { g.strokeRect(x - s * .6, y - s * .9, s * 1.2, s * 1.8); g.beginPath(); g.moveTo(x, y - s * .9); g.lineTo(x, y + s * .9); g.stroke(); }
  }
}
const CLUSTER = {
  classic(g, w, h, v, gear) { g.fillStyle = '#191c1e'; g.fillRect(0, 0, w, h); const on = v.lights, ink = on ? '#ffdca0' : undefined; if (on) for (const x of [.3, .68]) { const q = g.createRadialGradient(w * x, h * .56, h * .06, w * x, h * .56, h * .5); q.addColorStop(0, 'rgba(255,170,70,.36)'); q.addColorStop(.75, 'rgba(226,112,26,.22)'); q.addColorStop(1, 'rgba(226,112,26,0)'); g.fillStyle = q; g.fillRect(w * (x - .2), 0, w * .4, h); } dialFace(g, w * .3, h * .56, h * .44, v.kmh / 140, 140, 7, ink); dialFace(g, w * .68, h * .56, h * .44, v.rpm, 6, 6, ink); g.fillStyle = '#ffb02e'; g.font = `700 30px ${FONT}`; g.fillText(gear, w * .49, h * .5); g.fillStyle = '#3e4346'; g.fillRect(w * .87, h * .15, w * .1, h * .7); },
  digital(g, w, h, v, gear) { g.fillStyle = '#05080d'; g.fillRect(0, 0, w, h); const c = (x, r, k, col) => { g.lineWidth = r * .16; g.strokeStyle = '#13283d'; g.beginPath(); g.arc(x, h * .52, r, 2.3, 7.1); g.stroke(); g.strokeStyle = col; g.beginPath(); g.arc(x, h * .52, r, 2.3, 2.3 + 4.8 * clamp(k, .01, 1)); g.stroke(); }; c(w * .4, h * .4, v.kmh / 120, '#3aa8ff'); c(w * .74, h * .27, v.rpm, v.rpm > .86 ? '#ff4a35' : '#56d3ff'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `700 64px ${FONT}`; g.fillText(Math.round(v.kmh), w * .4, h * .46); g.font = `500 22px ${FONT}`; g.fillText('km/sa', w * .4, h * .72); g.fillStyle = '#ffb02e'; g.font = `700 42px ${FONT}`; g.fillText(gear, w * .74, h * .53); },
  twin(g, w, h, v, gear) { g.fillStyle = '#101315'; g.fillRect(0, 0, w, h); dialFace(g, w * .2, h * .55, h * .43, v.kmh / 160, 160, 8); dialFace(g, w * .8, h * .55, h * .43, v.rpm, 5, 5); const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#0c1b2c'); l.addColorStop(1, '#2f6fa8'); g.fillStyle = l; g.fillRect(w * .39, h * .08, w * .22, h * .84); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 50px ${FONT}`; g.fillText(Math.round(v.kmh), w * .5, h * .4); g.font = `600 30px ${FONT}`; g.fillText(gear, w * .5, h * .74); },
};
// lamps without and with power, linear colours
const DOME = new T.Color(1, .87, .66);
const OFF = { head: [.47, .52, .55], tail: [.25, .011, .008], sign: [.39, .127, .012] }, ON = { head: [4, 3.8, 3.1], tail: [1.25, .06, .03], night: [3.2, .16, .08], sign: [1.9, .62, .03] };
// the radio of the game (radio.js), told once by main.js
export const RADIO = { set: null }; const P0 = new T.Vector3();
// ---------- the vehicle as the game uses it ----------
export class Bus {
  constructor(car) {
    const g = this.g = new T.Group(), body = this.body = new T.Group(), k = MODELS[car.id], o = new Buf(), i = new Buf(); this.car = car; this.k = k; this.signs = []; this.mirrors = []; this.t = 0; this.sheet = new Sheet(1024, 512); this.boards = { lit: new Buf(), clear: new Buf(), cloth: new Buf() }; this.weave = new Sheet(1024, 560); this.art = { back: ART.BACK(), cushion: ART.CUSHION(), doily: ART.DOILY() }; g.userData.bus = true; g.add(body);
    const mesh = (b, mat = lam, cast = true) => { const m = new T.Mesh(b.build(), mat); if (b === o) m.userData.shine = shine; m.castShadow = cast; body.add(m); return m; }, [d0, d1] = car.door, skin = this.skin = new Skin(k.rows, k.ys, k.zs, k.bow), W = y => skin.row(y)[3];
    const q = skin.build(k.paint, k.lining), pane = (b, mat, n) => { const m = mesh(b, mat, false); m.renderOrder = 60 + n; return m; };
    k.outside(o, skin, body, this);
    // wheel arches, mirrors, underside
    const zf = car.axle - car.base / 2, zr = car.axle + car.base / 2, r = k.wheel; for (const s of [-1, 1]) for (const z of [zf, zr]) { const n = 16, x = W(.6) * s; for (let a = 0; a < n; a++) { const A = a / n * Math.PI * 1.16 - .25, B = (a + 1) / n * Math.PI * 1.16 - .25, p = (u, e) => [s * (W(Math.max(.3, r + Math.sin(u) * e)) + .014), r + Math.sin(u) * e, z + Math.cos(u) * e]; const c = [s * (W(.4) + .012), r, z]; const P = [c, p(A, r + .1), p(B, r + .1)]; if (s < 0) P.reverse(); o.quad(P[0], P[s > 0 ? 2 : 1], P[s > 0 ? 1 : 2], P[s > 0 ? 1 : 2], rgb('#121416')); } { const f = rgb(car.id === 'servis' ? '#32363a' : car.id === 'midibus' ? '#98c4e6' : '#1b98a2'), n2 = 16, P = [[.09, .058], [.125, .062], [.17, 0]]; for (let a = 0; a < n2; a++) for (let q = 0; q < 2; q++) { const A = a / n2 * Math.PI, B = (a + 1) / n2 * Math.PI, p = (u, [e, l]) => { const y = r + Math.sin(u) * (r + e); return [s * (W(Math.max(.3, y)) + .006 + l), y, z + Math.cos(u) * (r + e)]; }, v = [p(A, P[q]), p(B, P[q]), p(B, P[q + 1]), p(A, P[q + 1])]; if (s > 0) v.reverse(); o.quad(...v, f); } }; }
    const mz = skin.frontZ(.9, 1.5) + .12; for (const s of [-1, 1]) { const x = s * (W(1.6) - .02), w = car.id === 'dolmus' ? .11 : .1, X = s * (W(1.6) + .2); tube(o, [x, 1.72, mz], [X, 1.74, mz - .08], .022, K); tube(o, [x, 1.42, mz], [X, 1.44, mz - .08], .022, K); pad(o, X + s * .05, 1.58, mz - .105, w * 2.1, .43, .1, .045, K, 0, s * -.18); o.geo(new T.BoxGeometry(w * 1.7, .34, .01), M(X + s * .05, 1.58, mz - .05, 0, s * -.18), rgb('#b7c9d1')); this.mirrors.push(MIRROR.pane(body, w * 1.7, .34, M(X + s * .05, 1.58, mz - .05, 0, s * -.18).multiply(M(0, 0, .008)), s)); }
    const u = new Buf(); block(u, -.9, .9, .24, .3, k.rows[0][1] + .3, k.rows[0][2] - .2, '#1b1d1f'); mesh(u, two, false); mesh(q.out, paint).receiveShadow = true; mesh(o, two).receiveShadow = true;
    // ---------- inside ----------
    ground(i, k, skin, car, zf, zr); const [c0, c1, cc, ce] = k.ceil; headliner(i, skin, c0, c1, cc, ce); this.seats = k.seats; const seat = (x, z, c) => { const e = shade(rgb(c), 1); const dim = shade(e, .6), weave = mid => q => Math.abs(q - x) > .17 ? dim : mid; const near = c === k.seat[0] && x === k.eye[0] ? 3 : z < -.5 ? 2 : 1; pad(i, x, .91, z, .42, .14, .46, .055, weave(e), 0, 0, 0, near); pad(i, x, 1.3, z + .24, .42, .64, .12, .058, weave(e), -.12, 0, 0, near); pad(i, x, 1.7, z + .29, .25, .17, .09, .043, shade(e, .75), -.12, 0, 0, near); if (car.id !== 'dolmus') { const lit = shade(e, car.id === 'servis' ? 1.5 : 1.22); for (let j = 0; j < 4; j++) chip(i, x, .981, z - .15 + j * .088, .29, .012, .08, .005, lit); for (let j = 0; j < 5; j++) { const d = -.2 + j * .097; chip(i, x, 1.2928 + d * .993, z + .1804 - d * .12, .29, .088, .014, .005, lit, -.12); } } for (const s of [-1, 1]) tube(i, [x + s * .07, 1.57, z + .275], [x + s * .07, 1.66, z + .285], .008, '#b9c0c3'); i.geo(new T.BoxGeometry(.3, .026, .03), M(x, 1.6, z + .345, -.12), rgb(car.id === 'midibus' ? '#f0c31f' : '#8f989d')); chip(i, x, .69, z + .03, .3, .3, .34, .03, '#2a2e31'); chip(i, x, .515, z + .03, .36, .03, .42, .01, '#3b4145'); if (car.id === 'dolmus') { this.cloth(.31, .52, M(x, 1.295, z + .24, -.12).multiply(M(0, 0, -.064, 0, Math.PI)), this.art.back); this.cloth(.31, .345, M(x, .983, z - .005, -Math.PI / 2), this.art.cushion); this.cloth(.235, .16, M(x, 1.705, z + .29, -.12).multiply(M(0, 0, -.049, 0, Math.PI)), this.art.doily); } };
    const ex = k.eye[0], ez = k.eye[2]; seat(ex, ez - .04, k.seat[0]); k.seats.forEach(([x, z]) => seat(x, z, k.seat[1])); if (car.id === 'dolmus') { tube(i, [.45, .5, d0], [.45, 2.5, d0], .02, '#c9ced0'); tube(i, [-.06, 2.3, -1], [-.06, 2.3, 2.6], .018, '#c9ced0'); }
    for (const z of [-.2, 1.1, 2.1]) for (const s of [-1, 1]) { const y = c0 + (c1 - c0) * .88; chip(i, s * .42, y, z, .17, .03, .64, .012, '#8f9698'); block(i, s * .42 - .068, s * .42 + .068, y - .02, y, z - .3, z + .3, '#f7f6ee'); { const n = i.c.length; for (let q = n - 72; q < n; q += 3) { i.c[q + 1] *= 1.2; i.c[q + 2] *= 1.7; } } }   // ceiling lamps
    const col = k.cabin(i, this), IN = [q.inn, i].reduce((a, b) => { const n = a.p.length / 3; for (const c of ['p', 'n', 'u', 'c']) for (const v of b[c]) a[c].push(v); for (const v of b.i) a.i.push(v + n); return a; }); this.inside = mesh(IN, lam, false); this.inside.userData.inside = true; // one mesh for everything inside
    const sw = new Buf(); col.make(sw); const hold = new T.Group(); this.wheel = new T.Mesh(sw.build(), lam); this.wheel.userData.moves = this.wheel.userData.inside = true; hold.add(this.wheel); hold.position.set(...col.at); hold.rotation.x = col.tilt; body.add(hold); const st = new Buf(); tube(st, [col.at[0], col.at[1], col.at[2]], [col.at[0], col.at[1] - .16, col.at[2] - .24], .035, '#26292c'); mesh(st, lam, false);
    // ---------- doors ----------
    const slide = car.id === 'servis', leaf = (z0, z1) => { const b = new Buf(), gl = new Buf(), y0 = k.ys.includes(.36) ? .36 : .5, y1 = slide ? 2.16 : 2.2, x = y => W(y) + .012, cell = (za, zb, ya, yb, c, to = b) => { to.quad([x(ya), ya, zb], [x(ya), ya, za], [x(yb), yb, za], [x(yb), yb, zb], rgb(c)); }, Z = [z0, z0 + .07, z1 - .07, z1];
      const strip = (ya, yb, f) => { for (let n = 0; n < 3; n++) { const c = f(n); c === 'glass' ? cell(Z[n], Z[n + 1], ya, yb, '#1a2229', gl) : cell(Z[n], Z[n + 1], ya, yb, c); } };
      if (slide) { const w = '#f7f7f5'; strip(.46, .56, () => '#3a3d40'); strip(.56, .655, () => w); strip(.655, .745, () => '#32363a'); strip(.745, 1.3, () => w); strip(1.3, 1.36, () => K); strip(1.36, 2.02, n => n === 1 ? 'glass' : K); strip(2.02, 2.08, () => K); strip(2.08, 2.16, () => w); b.geo(new T.BoxGeometry(.03, .05, .18), M(x(1.1) + .01, 1.1, z0 + .16), rgb('#2b2e31')); const zm = (z0 + z1) / 2, zl = z1 - z0; chip(b, x(1.0) - .045, 1.0, zm, .03, .5, zl - .1, .014, '#5b6064'); chip(b, x(1.0) - .062, 1.12, zm, .012, .14, zl - .2, .006, '#7d8387'); pad(b, x(1.1) - .075, .98, z0 + .2, .03, .03, .2, .012, '#232629'); chip(b, x(1.0) - .062, .84, zm + .1, .03, .12, zl - .5, .012, '#2b2f32'); }
      else if (car.id === 'midibus') { strip(.36, .44, () => K); strip(.44, 2.14, n => n === 1 ? 'glass' : K); strip(2.14, 2.28, () => K); } else { const t = '#1fa3ae'; strip(.5, .78, n => n === 1 ? t : K); strip(.78, 1.06, n => n === 1 ? t : K); strip(1.06, 1.2, n => n === 1 ? '#e2922f' : K); strip(1.2, 1.36, n => n === 1 ? '#f5f4ef' : K); strip(1.36, 2.1, n => n === 1 ? 'glass' : K); strip(2.1, 2.2, () => K); }
      return [b, gl]; };
    this.leaves = (slide ? [[d0, d1, 0]] : [[d0, (d0 + d1) / 2, -1], [(d0 + d1) / 2, d1, 1]]).map(([a, b, h]) => { const hz = h > 0 ? b : a, p = new T.Group(), px = slide ? 0 : W(1.2), [s, w] = leaf(a, b); for (const [f, m, n] of [[s, paint, 0], [w, GLASS.side, 62]]) { const e = new T.Mesh(f.build(), m === GLASS.side ? (this.doorGlass ||= new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .5, side: T.DoubleSide, depthWrite: false, forceSinglePass: true })) : m); e.position.set(-px, 0, -hz); e.renderOrder = n; e.castShadow = e.receiveShadow = !n; p.add(e); } p.position.set(px, 0, hz); p.userData.moves = true; body.add(p); return { p, h, px, hz }; }); this.glow = [0, 0, 0, 0, 0];   // how far each lamp is lit: head, tail, left, right, ceiling
    if (k.ramp) { const b = new Buf(); block(b, .5, .985, .48, .512, d0 + .08, d1 - .08, '#a83a2e'); for (let i = 0; i < 9; i++) block(b, .53 + i * .047, .548 + i * .047, .512, .516, d0 + .11, d1 - .11, '#8c2c23'); block(b, .945, .985, .512, .517, d0 + .08, d1 - .08, '#e5b02c'); mesh(b, lam, false); }
    pane(q.back, GLASS.inner, 0); pane(q.side, GLASS.side, 1); pane(q.front, GLASS.front, 2);
    // ---------- lamps, plates ----------
    const lamp = (c, f) => { const b = new Buf(); f(b); const m = new T.Mesh(b.build(), new T.MeshBasicMaterial({ color: c, vertexColors: true })); body.add(m); return m; }, mir = p => [p[1], p[0], p[3], p[2]].map(([x, y]) => [-x, y]), one = (b, f, p, s) => skin.patch(b, f, s > 0 ? p : mir(p), '#ffffff', .03, 3);
    this.head = lamp('#c3cbcc', b => { for (const [x, y, w] of k.head) for (const s of [-1, 1]) { skin.disc(b, 'f', x * s, y, w, '#ffffff', .03, '#77858d'); skin.disc(b, 'f', x * s, y, w * .34, '#dfe8ea', .036, '#ffffff'); } }); this.tail = lamp('#6b1512', b => { for (const s of [-1, 1]) one(b, 'r', k.tail, s); });
    [this.left, this.right] = [-1, 1].map(s => lamp('#7a4a12', b => { one(b, 'f', k.sigF, s); one(b, 'r', k.sigR, s); }));
    if (car.id === 'dolmus') this.strip = lamp('#8893a0', b => { const c = '#ffffff'; for (const s of [-1, 1]) block(b, s * .74 - .012, s * .74 + .012, 2.432, 2.446, -1.4, 2.35, c); block(b, -.72, .72, 2.235, 2.25, -2.155, -2.135, c); });   // blue light along the ceiling at night
    const pl = PLATE(), [pf, pr] = k.plate; for (const m of [M(0, pf, skin.frontZ(0, pf) - k.plateOut, 0, Math.PI), M(0, pr, skin.rearZ(0, pr) + .03)]) this.sheet.put(this.boards.lit, new T.PlaneGeometry(.5, .115), m, pl);
    // ---------- wheels ----------
    const geo = wheel(r, { rim: k.hub, holes: car.id === 'servis' ? 5 : 8, band: k.white && '#eceae2', cap: k.white && '#b2352c' }); this.wheels = [[-1, zf], [1, zf], [-1, zr], [1, zr]].map(([s, z]) => { const h = new T.Group(), w = new T.Mesh(geo, lam); w.castShadow = true; w.scale.x = s; h.position.set(s * (W(.5) - .1), r, z); h.add(w); h.w = w; h.userData.moves = true; h.rotation.order = 'YXZ'; g.add(h); return h; });
    this.driver = new Driver(body, k.eye, col);
    this.screenRain = new Screen(body, skin, car.id); const map = this.sheet.tex; for (const [b, m] of [[this.boards.lit, new T.MeshBasicMaterial({ map })], [this.boards.clear, new T.MeshLambertMaterial({ map, transparent: true, alphaTest: .3 })], [this.boards.cloth, this.clothes = new T.MeshLambertMaterial({ map: this.weave.tex, emissiveMap: this.weave.tex, emissive: 0, alphaTest: .4, side: T.DoubleSide })]]) if (b.size) body.add(new T.Mesh(b.build(), m));
    this.board('SERBEST'); this.rig = new Rig(g, body);
  }
  sign({ w, h, m, bg, ink, clear }) { const img = picture(Math.round(64 * w / h), 64, () => { }); this.sheet.put(this.boards[clear ? 'clear' : 'lit'], new T.PlaneGeometry(w, h), m, img); this.signs.push({ img, bg, ink, clear }); }
  // a piece of cloth or paper inside: it gets the light of the ceiling lamps too
  cloth(w, h, m, img) { this.weave.put(this.boards.cloth, new T.PlaneGeometry(w, h), m, img); }
  // what the driver has made himself at home with: lace over the windscreen, a runner on the dashboard, a blue bead, notices, straps
  cosy(b) {
    const k = this.skin, lace = this.weave.place(ART.LACE()), n = 12, X = .8, [u0, v0, u1, v1] = lace, at = (x, y, d) => [x, y, k.frontZ(x, y) + d];
    for (let i = 0; i < n; i++) { const a = i / n, e = (i + 1) / n, x0 = lerp(-X, X, a), x1 = lerp(-X, X, e), U = t => lerp(u0, u1, t); this.boards.cloth.quad(at(x0, 2.035, .035), at(x1, 2.035, .035), at(x1, 2.125, .05), at(x0, 2.125, .05), [1, 1, 1], [U(a), v0, U(e), v0, U(e), v1, U(a), v1]); }
    this.cloth(.78, .26, M(.48, 1.296, -2.57, -Math.PI / 2 + .06), ART.RUNNER());
    for (const [a, c, red, m] of [['ŞOFÖRLE', 'KONUŞMAYINIZ', 1, M(.5, 2.13, -2.2, .9).multiply(M(0, 0, .0125))], ['HOŞ GELDİNİZ', '', 0, M(-.48, 2.13, -2.2, .9).multiply(M(0, 0, .0125))], ['PARA ÜSTÜNÜZÜ', 'SAYINIZ', 0, M(.71, 1.105, -2.182)], ['KAPIYI YAVAŞ', 'KAPATINIZ', 1, M(.865, 2.265, .6, 0, -Math.PI / 2, .1)]]) this.cloth(.235, .058, m, ART.NOTE(a, c, red));
    // plate with the destination behind the windscreen
    this.sign({ w: .44, h: .094, m: M(.52, 1.347, -2.735, .25, Math.PI), bg: '#fbfaf5', ink: '#b3201d' }); pad(b, .52, 1.345, -2.726, .46, .105, .01, .004, '#3a3f42', -.25);
    for (const z of [-.6, .1, .8, 1.5, 2.2]) { b.geo(new T.BoxGeometry(.022, .15, .006), M(-.06, 2.22, z), rgb('#4a2f20')); b.geo(new T.TorusGeometry(.042, .007, 4, 12), M(-.06, 2.105, z), rgb('#d8d2c2')); }
    // fire extinguisher in its holder on the door: a cup below, a strap round the middle, a neck with its lever and hose
    { const x = .872, z = -1.72, g = (r0, r1, h, y, c, q = 20) => b.geo(new T.CylinderGeometry(r0, r1, h, q), M(x, y, z), rgb(c)); g(.043, .043, .2, .745, '#c0241f'); b.geo(new T.SphereGeometry(.043, 20, 8, 0, 6.2832, 0, 1.5708), M(x, .845, z), rgb('#c0241f')); g(.0445, .0445, .07, .76, '#eee9dc'); g(.049, .049, .05, .65, '#24282b'); g(.0465, .0465, .016, .805, '#24282b'); g(.014, .016, .035, .9, '#aeb6b8', 10); chip(b, x - .012, .928, z, .085, .016, .022, .005, '#1a1c1e', 0, 0, .12); chip(b, x - .016, .952, z, .07, .01, .018, .004, '#1a1c1e', 0, 0, .34); tube(b, [x, .91, z + .012], [x - .028, .87, z + .048], .006, '#1a1c1e', 7); tube(b, [x - .028, .87, z + .048], [x - .026, .77, z + .05], .006, '#1a1c1e', 7); chip(b, .922, .74, z, .016, .3, .07, .005, '#33383b'); }
    // blue bead on a cord under the mirror; it swings with the vehicle
    const q = new Buf(), disc = (r, z, c) => q.geo(new T.CylinderGeometry(r, r, .003, 16), M(0, -.058, z, Math.PI / 2), rgb(c)); tube(q, [0, 0, 0], [0, -.04, 0], .0012, '#c9b98f', 4); q.geo(new T.SphereGeometry(.0045, 6, 5), M(0, -.036, 0), rgb('#d9982f')); q.geo(new T.CylinderGeometry(.0205, .0205, .007, 18), M(0, -.058, 0, Math.PI / 2), rgb('#153f94')); for (const s of [-1, 1]) { disc(.0135, s * .003, '#f4f7f5'); disc(.009, s * .0038, '#5fb4e2'); disc(.0045, s * .0046, '#111418'); }
    this.bead = new T.Mesh(q.build(), lam); this.bead.position.set(.02, 1.945, -2.25); this.bead.userData.moves = this.bead.userData.inside = true; this.body.add(this.bead);
  }
  // small car radio: two knobs, five keys, amber window. x, y, z: middle of its face, turned a little to the driver
  radio(b, x, y, z) {
    const m = M(x, y, z, -.12, -.2), q = new Buf(), P = (w, h, d, r, c, X = 0, Y = 0, Z = 0) => chip(q, X, Y, Z, w, h, d, r, c); P(.285, .108, .1, .014, '#3b3f42', 0, 0, -.052); P(.25, .078, .012, .005, '#17191b', 0, 0, -.002); P(.164, .034, .006, .002, '#0b0705', 0, .014, .004);
    for (const s of [-1, 1]) { q.geo(new T.CylinderGeometry(.0155, .0175, .02, 16), M(s * .104, .002, .012, Math.PI / 2), rgb('#c3c9cb')); q.geo(new T.CylinderGeometry(.0105, .0105, .003, 14), M(s * .104, .002, .0235, Math.PI / 2), rgb('#2a2d30')); q.geo(new T.BoxGeometry(.002, .009, .001), M(s * .104, .008, .0255), rgb('#ffb648')); } for (let i = 0; i < 5; i++) P(.029, .013, .008, .003, i ? '#8d9598' : '#b3392c', -.0665 + i * .0333, -.0215, .006);
    b.join(q.turn(m)); const c = document.createElement('canvas'); c.width = 1024; c.height = 48; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.repeat.x = .235; this.led = quadTex(t, .158, .0285, m.clone().multiply(M(0, .014, .0078)), this.body); this.led.visible = false; this.radioAt = new T.Vector3(x, y, z); this.radioR = new T.Vector3(x + .16, y, z);
  }
  // is this point of the screen (-1 to 1) on the radio? a finger is wider than a radio, so there is a margin
  onRadio(cam, x, y, aspect, margin = .07) { if (!this.radioAt) return false; const a = P0.copy(this.radioAt).applyMatrix4(this.body.matrixWorld).project(cam), ax = a.x, ay = a.y; if (a.z > 1) return false; const r = Math.abs(P0.copy(this.radioR).applyMatrix4(this.body.matrixWorld).project(cam).x - ax); return Math.abs(x - ax) < r + margin / aspect && Math.abs(y - ay) < r * aspect * .45 + margin; }
  // the window of the radio is drawn again only when the song changes; it runs by shifting the picture
  tune(dt, cabin) { const r = RADIO.set, l = this.led; if (!l) return; l.visible = cabin && !!r?.on; if (!l.visible) return; const t = l.material.map; if (this.song !== r.title) { this.song = r.title; ART.led(t.image, r.title); t.needsUpdate = true; } t.offset.x = (t.offset.x + dt * .035) % 1; }
  cluster({ w, h, m, style }) { this.ctex = textTexture(512, Math.round(512 * h / w), () => { }); this.cstyle = style; quadTex(this.ctex, w, h, m, this.body); }
  screen({ w, h, m }) { const t = this.glass = textTexture(384, Math.round(384 * h / w), (g, w, h) => { g.fillStyle = '#0d1822'; g.fillRect(0, 0, w, h); }); t.generateMipmaps = false; t.minFilter = T.LinearFilter; quadTex(t, w, h, m, this.body); }   // the navigation (hud.js) draws on it
  board(s) { for (const q of this.signs) { const c = q.img, g = c.getContext('2d'); if (q.clear) g.clearRect(0, 0, c.width, c.height); else { g.fillStyle = q.bg; g.fillRect(0, 0, c.width, c.height); } g.fillStyle = q.ink; g.font = `700 46px ${FONT}`; g.textAlign = 'center'; g.fillText(q.clear ? `CEYHAN-${s}` : s, c.width / 2, 48, c.width - 14); this.sheet.paint(c); } }
  dash(v) { const s = this.told?.blink, t = (s && (v.hazard || v.signal < 0) ? 1 : 0) + (s && (v.hazard || v.signal > 0) ? 2 : 0) + (v.lights ? 4 : 0) + (v.hand ? 8 : 0) + (v.doorOpen || v.door > .05 ? 16 : 0), gear = v.gear === 'R' ? 'R' : !v.gear ? 'N' : v.auto ? 'D' : String(v.gear), k = [Math.round(v.kmh), Math.round(v.rpm * 24), gear, t].join(); if (k === this.dk) return; this.dk = k; const c = this.ctex.image; CLUSTER[this.cstyle](c.getContext('2d'), c.width, c.height, v, gear); telltales(c.getContext('2d'), c.width, c.height, this.cstyle, t); this.ctex.needsUpdate = true; }
  update(v, blink, braking, cabin, dt = .016) { this.rig.within(cabin);
    this.g.position.set(v.x, v.y, v.z); this.g.rotation.set(v.pitch, v.yaw, 0, 'YXZ'); this.body.rotation.set(v.dive, 0, v.sway); this.body.position.y = -v.bump * .06 + v.heave;
    // folding leaves start and end gently, the rear one a little later; a sliding door first comes out of the side, then runs back and settles
    const d = v.door, ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); for (const l of this.leaves) if (l.h) l.p.rotation.y = -l.h * ease(d * 1.14 - (l.h > 0 ? .14 : 0)) * 1.45; else l.p.position.set(l.px + .07 * ease(d * 5), 0, l.hz + ease((d - .1) / .9) * (this.car.door[1] - this.car.door[0] - .04));
    const turn = -(v.rim ?? wheelAngle(v.steer)); this.wheel.rotation.z = turn; this.driver.update(dt, turn, v.gear, cabin, v.signal * -.3); this.wheels.forEach((w, i) => { w.rotation.y = i < 2 ? -(v.ang || 0) : 0; w.position.y = this.k.wheel + (v.wy ? v.wy[i] : 0); w.w.rotation.x = -v.spin; });
    // lamps warm up and cool down like bulbs
    const n = U.uNight.value, L = this.glow, to = (i, on, up, down) => L[i] += (on - L[i]) * Math.min(1, dt * (on > L[i] ? up : down)), mix = (m, k, a, b) => m.material.color.setRGB(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
    mix(this.head, to(0, v.lights ? 1 : 0, 16, 10), OFF.head, ON.head); mix(this.tail, to(1, braking ? 1 : v.lights ? .3 : 0, 26, 14), OFF.tail, n > .3 ? ON.night : ON.tail);
    mix(this.left, to(2, blink && (v.hazard || v.signal < 0) ? 1 : 0, 26, 16), OFF.sign, ON.sign); mix(this.right, to(3, blink && (v.hazard || v.signal > 0) ? 1 : 0, 26, 16), OFF.sign, ON.sign);
    const open = to(4, n > .15 && v.door > .05 ? 1 : 0, 9, 1.6) * .85, blue = this.strip ? clamp((n - .1) * 2, 0, 1) * .075 : 0, all = open + blue; DOME.setRGB((open + .32 * blue) / (all || 1), (.87 * open + .6 * blue) / (all || 1), (.66 * open + 1.5 * blue) / (all || 1)); this.rig.dome(all, DOME); this.clothes.emissive.copy(DOME).multiplyScalar(all * .62); if (this.strip) this.strip.material.color.setRGB(.28 + (.16 - .28) * blue * 13, .32 + (.62 - .32) * blue * 13, .37 + (2.3 - .37) * blue * 13);   // the ceiling lamps come on with the door
    if (this.ghost) this.ghost.visible = cabin && v.lights && n > .4; this.told = { blink, braking }; this.swing(v, dt); this.tune(dt, cabin);
    if (cabin && (this.t = (this.t + 1) % 5) === 0) this.dash(v);
  }
  // how hard the vehicle is pulled forwards, sideways and shaken: what hangs in it follows like a small pendulum
  swing(v, dt) {
    const q = this.pend ||= { v: v.v, yaw: v.yaw, y: 0, ax: 0, az: 0, x: 0, z: 0, wx: 0, wz: 0 }; if (!(dt > 0)) return; const h = Math.min(dt, .04), k = Math.min(1, dt * 9); let w = v.yaw - q.yaw; if (Math.abs(w) > 1) w = 0; const y = v.heave - v.bump * .06, jolt = clamp((y - q.y) / dt, -1, 1);
    q.ax += (clamp((v.v - q.v) / dt, -9, 9) - q.ax) * k; q.az += (clamp(w / dt * v.v, -8, 8) - q.az) * k; q.v = v.v; q.yaw = v.yaw; q.y = y; const shake = jolt * 1.6 * Math.sin((this.pt = (this.pt || 0) + h) * 7.3);
    q.wx += ((-q.ax * .1 - q.x) * 74 + shake * 6 - q.wx * 2.1) * h; q.wz += ((q.az * .1 + shake * .25 - q.z) * 74 - q.wz * 2.1) * h; q.x = clamp(q.x + q.wx * h, -.75, .75); q.z = clamp(q.z + q.wz * h, -.75, .75); this.driver.sway(q.x - v.dive, q.z - v.sway, h); if (this.bead) this.bead.rotation.set(q.x - v.dive, 0, q.z - v.sway);
  }
  dispose() { this.driver.free(); this.g.removeFromParent(); const keep = new Set([lam, two, paint, ...Object.values(GLASS)]); this.g.traverse(m => { m.geometry?.dispose(); if (m.userData.mirror) return; if (m.material && !keep.has(m.material) && m.material.map) { m.material.map.dispose(); m.material.dispose(); } }); }
}
