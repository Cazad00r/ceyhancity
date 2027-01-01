// The three vehicles: outside, cabin, doors and lamps. Drawn from the reference photos in the soft style of the game.
// A body is one skin: horizontal outlines (rows) from the sill to the roof, joined by faces. A painter function
// says for every face whether it is paint, glass or open. No maker's badges are used.
import * as T from '../vendor/three.module.min.js';
import { Buf, rgb, shade } from './buf.js';
import { textTexture } from './busmodel.js';
import { person, give, Driver } from './people.js';
import { blob } from './look.js';
import { Screen, Mirror } from './weather.js';
import { wheelAngle } from './controls.js';

const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
const FONT = '"Barlow Semi Condensed",Arial', K = '#17191c', lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lam = new T.MeshLambertMaterial({ vertexColors: true }), two = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
const glassOut = o => new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: o, depthWrite: false });
const paint = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); paint.defines = { GLOSS: '.3' };
const GLASS = { side: glassOut(.68), front: glassOut(.34), inner: new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .1, depthWrite: false }) };
for (const k of ['side', 'front']) GLASS[k].defines = { GLOSS: k === 'side' ? '.85' : '.6' };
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
      const c = paint({ y, z, x, s, part: where, k }); if (!c) continue; const q = [[i, k], [i, k + 1], [i + 1, k + 1], [i + 1, k]];
      const put = (buf, col, flip) => { const v = q.map(([a, b]) => { const p = P(a, b), t = N[a][b], g = flip ? -1 : 1; return buf.v(p.x * s, p.y, p.z, t.x * s * g, t.y * g, t.z * g, 0, 0, col); }), w = (s > 0) !== !!flip; buf.i.push(...(w ? [v[0], v[2], v[1], v[0], v[3], v[2]] : [v[0], v[1], v[2], v[0], v[2], v[3]])); };
      if (c === 'glass' || c === 'screen') { put(c === 'glass' ? side : front, rgb(c === 'glass' ? '#1a2229' : '#5b7480')); put(back, rgb('#bcd3da'), true); } else { put(out, shade(rgb(c), .88 + .12 * clamp((y - .3) / 1.2, 0, 1))); const l = lining(y, where); if (l) put(inn, rgb(l), true); }
    }
    return { out, inn, side, front, back };
  }
  frontZ(x, y) { const [, f, , w, cf] = this.row(y), a = Math.min(Math.abs(x), w - .002), c = w - cf, q = f + this.bow * Math.min(a, c) ** 2; return a <= c ? q : q + cf * (1 - Math.sqrt(Math.max(0, 1 - ((a - c) / cf) ** 2))); }
  rearZ(x, y) { const [, , e, w, , cr] = this.row(y), a = Math.min(Math.abs(x), w - .002), d = w - cr; return a <= d ? e : e - cr * (1 - Math.sqrt(Math.max(0, 1 - ((a - d) / cr) ** 2))); }
  // a four-cornered piece laid on the skin. face: 'f' front (x, y), 'r' rear (x, y), 1 or -1 side (z, y)
  patch(b, face, p, c, lift = .012, n = face === 'f' ? 14 : 6) {
    const col = rgb(c), at = (u, v) => { const k = (i, j) => lerp(lerp(p[i][j], p[(i + 1) % 4][j], u), lerp(p[(i + 3) % 4][j], p[(i + 2) % 4][j], u), v); const a = k(0, 0), y = k(0, 1); return face === 'f' ? [a * (1 + lift), y, this.frontZ(a, y) - lift] : face === 'r' ? [a, y, this.rearZ(a, y) + lift] : [face * (this.row(y)[3] + lift), y, a]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const q = [at(i / n, j / 2), at((i + 1) / n, j / 2), at((i + 1) / n, (j + 1) / 2), at(i / n, (j + 1) / 2)], uv = [i / n, j / 2, (i + 1) / n, j / 2, (i + 1) / n, (j + 1) / 2, i / n, (j + 1) / 2]; b.quad(...q, col, uv); }
  }
  // the same piece on both halves
  pair(b, face, p, c, lift, n) { this.patch(b, face, p, c, lift, n); this.patch(b, face, [p[1], p[0], p[3], p[2]].map(([x, y]) => [-x, y]), c, lift, n); }
  disc(b, face, x, y, r, c, lift = .02) { const col = rgb(c), n = 14, at = (px, py) => face === 'f' ? [px, py, this.frontZ(px, py) - lift] : [px, py, this.rearZ(px, py) + lift], o = at(x, y); for (let i = 0; i < n; i++) { const A = i / n * 6.2832, B = (i + 1) / n * 6.2832, s = face === 'f' ? -1 : 1, p = at(x + Math.cos(A) * r * s, y + Math.sin(A) * r), q = at(x + Math.cos(B) * r * s, y + Math.sin(B) * r); b.quad(o, p, q, q, col); } }
}
// corner order for patches: counter-clockwise seen from outside
const F = (x0, x1, y0, y1) => [[x1, y0], [x0, y0], [x0, y1], [x1, y1]], R = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const S = (s, z0, z1, y0, y1) => s > 0 ? [[z1, y0], [z0, y0], [z0, y1], [z1, y1]] : [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];

// ---------- small parts shared by the cabins ----------
const face = (x, y, z, tilt) => m => M(x, y, z, -tilt).multiply(m);      // local +z looks at the driver
const vent = (b, x, y, z, r, ring, tilt = .15) => { const f = face(x, y, z, tilt); b.geo(new T.CylinderGeometry(r, r, .03, 18), f(M(0, 0, 0, Math.PI / 2)), rgb('#0e1012')); b.geo(new T.TorusGeometry(r, r * .13, 6, 20), f(M(0, 0, .015)), rgb(ring)); for (const k of [-.45, 0, .45]) b.geo(new T.BoxGeometry(r * 1.6 * (k ? .85 : 1), r * .1, .02), f(M(0, k * r, .02)), rgb('#33383c')); b.geo(new T.CylinderGeometry(r * .25, r * .25, .02, 10), f(M(0, 0, .028, Math.PI / 2)), rgb('#4b5156')); };
export const MIRROR = new Mirror();
const mirror = (b, x, y, z, bus) => { block(b, x - .19, x + .19, y - .06, y + .06, z - .02, z, '#202326'); block(b, x - .175, x + .175, y - .049, y + .049, z, z + .004, '#a9bcc6'); bus.mirrors.push(MIRROR.pane(bus.body, .35, .098, M(x, y, z + .008), [.68, .32], [.34, .74])); tube(b, [x, y + .04, z - .01], [x, y + .12, z - .05], .01, '#202326'); };
function ring(b, r, t, c) { b.geo(new T.TorusGeometry(r, t, 8, 30), M(0, 0, 0), rgb(c)); }
const spoke = (b, a, r0, r1, w, c, z = 0) => b.geo(new T.BoxGeometry(w, r1 - r0, .022), M(Math.sin(a) * (r0 + r1) / 2, -Math.cos(a) * (r0 + r1) / 2, z, 0, 0, a), rgb(c));
const quadTex = (tex, w, h, m, parent, basic = true) => { const q = new T.Mesh(new T.PlaneGeometry(w, h), basic ? new T.MeshBasicMaterial({ map: tex }) : new T.MeshLambertMaterial({ map: tex })); q.applyMatrix4(m); parent.add(q); return q; };
const PLATE = () => textTexture(256, 60, (c, w, h) => { c.fillStyle = '#f5f5f3'; c.fillRect(0, 0, w, h); c.fillStyle = '#20489c'; c.fillRect(0, 0, 26, h); c.fillStyle = '#111'; c.font = `700 46px ${FONT}`; c.textAlign = 'center'; c.fillText('01 M 1909', 142, 47); });

// ---------- the three models ----------
const MODELS = {
  // classic turquoise and white dolmuş
  dolmus: {
    rows: [[.3, -3.24, 3.24, .97, .22, .12], [.5, -3.32, 3.28, 1, .26, .14], [.78, -3.3, 3.28, 1.02, .3, .14], [1.02, -3.2, 3.28, 1.025, .32, .15], [1.18, -3.02, 3.27, 1.025, .32, .15], [1.28, -2.86, 3.27, 1.02, .3, .15], [2.1, -2.36, 3.2, .95, .26, .18], [2.34, -2.2, 3.14, .92, .28, .22], [2.52, -1.98, 3.02, .84, .32, .28], [2.62, -1.7, 2.8, .66, .3, .3], [2.66, -1.3, 2.4, .3, .2, .2]],
    ys: [.62, .94, 1.06, 1.2, 1.36, 1.92, 2.08, 2.2], zs: [-2.05, -1.98, -1.62, -1.22, -1.14, -.1, -.02, .6, 1.2, 1.28, 2.1, 2.18, 2.9, 2.98], bow: .1, wheel: .37, eye: [-.5, 1.82, -1.42], hub: '#d8dbdc', white: true, roof: 2.64,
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
    lining: y => y > 2.3 ? '#77746d' : y > 1.3 ? '#d9d7cf' : '#6f7275',
    seats: [[-.66, -.75], [-.22, -.75], [-.66, .05], [-.22, .05], [-.66, .85], [-.22, .85], [-.66, 1.65], [-.22, 1.65], [.66, -1.0], [.66, -.35], [-.66, 2.45], [-.25, 2.45], [.25, 2.45], [.66, 2.45]], seat: ['#39429a', '#4fa3b5'],
    outside(b, k, body, bus) {
      // face: teardrop lamps, barred grille, white bumper with fog lamps
      k.patch(b, 'f', F(-.5, .5, .72, 1), '#14181a'); for (let i = 0; i < 4; i++) k.patch(b, 'f', F(-.47, .47, .755 + i * .062, .778 + i * .062), '#8b9699', .03); k.disc(b, 'f', 0, .87, .1, '#d7dcde', .045); k.disc(b, 'f', 0, .87, .078, '#14181a', .05);
      k.pair(b, 'f', [[.95, .8], [.54, .7], [.56, 1], [.9, 1.02]], '#b9c6c9', .01); k.pair(b, 'f', F(.5, .8, .4, .54), '#e0dfd8', .01); for (const s of [-1, 1]) { k.disc(b, 'f', s * .64, .47, .065, '#dfe7e6', .03); k.disc(b, 'f', s * .8, .87, .07, '#5f6d72', .025); }
      k.patch(b, 'f', F(-.45, .45, .335, .4), '#3a3e40');
      for (const s of [-1, 1]) { for (const z of [-2.3, -1.4, 1.35]) k.patch(b, s, S(s, z, z + .09, .86, .9), '#e8841c'); k.patch(b, s, S(s, -1.2, -1.19, .5, 1.36), '#14747d'); k.patch(b, s, S(s, -2.04, -2.03, .8, 1.36), '#14747d'); k.patch(b, s, S(s, -1.36, -1.24, 1.14, 1.18), K, .03); }
      block(b, -.5, .5, 2.64, 2.72, .2, 2.1, '#e9e8e2'); block(b, -.4, .4, 2.72, 2.76, .4, 1.9, '#d4d4ce');
      k.pair(b, 'r', R(.72, .93, .7, 1.05), '#8e1c19', .015); k.patch(b, 'r', R(-.62, .62, .86, .9), '#14747d'); k.patch(b, 'r', R(-.01, .01, .5, 1.36), '#14747d'); block(b, -.94, .94, .34, .48, 3.24, 3.35, '#ecebe5');
      // sign on the roof and the line's name along the side, as on every dolmuş
      block(b, -.42, .42, 2.56, 2.82, -1.78, -1.6, '#f3f2ec'); bus.sign({ w: .8, h: .2, m: M(0, 2.69, -1.785, 0, Math.PI), bg: '#fbfaf5', ink: '#17191c' }); bus.sign({ w: .8, h: .2, m: M(0, 2.69, -1.595), bg: '#fbfaf5', ink: '#17191c' });
      for (const s of [-1, 1]) bus.sign({ w: 1.1, h: .15, m: M(s * 1.036, .82, s > 0 ? 2.28 - .12 : 2.16, 0, s * Math.PI / 2), ink: '#ffffff', clear: true, up: .14 });
    },
    head: [[.72, .87, .09]], tail: R(.74, .91, .86, 1.03), sigF: [[.72, .78], [.82, .78], [.82, .745], [.72, .745]], sigR: R(.74, .91, .73, .8), plate: [.46, .9],
    cabin(b, bus) {
      const g = '#5d6164', d = '#4a4e51', l = '#6b7073';
      prism(b, [[-2.9, 1.0], [-2.84, 1.3], [-2.34, 1.27], [-2.22, 1.2], [-2.2, .98], [-2.3, .9]], -.95, .95, g); prism(b, [[-2.5, 1.27], [-2.44, 1.36], [-2.3, 1.35], [-2.24, 1.26]], -.86, -.14, d);
      prism(b, [[-2.21, .98], [-2.19, 1.2], [-2.17, 1.19], [-2.17, .99]], .02, .46, l); block(b, .04, .44, 1.06, 1.068, -2.175, -2.16, '#3d4143'); block(b, .5, .92, 1.0, 1.17, -2.205, -2.185, '#26292b'); block(b, .52, .78, 1.0, 1.04, -2.19, -2.12, '#c9c08a'); block(b, .84, .92, 1.04, 1.17, -2.19, -2.17, '#15171a'); for (let i = 0; i < 4; i++) block(b, .85, .91, 1.055 + i * .03, 1.065 + i * .03, -2.17, -2.165, '#4a4e51');
      block(b, -.16, -.02, 1.03, 1.18, -2.2, -2.18, '#1c1f21'); for (let i = 0; i < 6; i++) block(b, -.15 + (i % 2) * .065, -.095 + (i % 2) * .065, 1.05 + Math.floor(i / 2) * .042, 1.08 + Math.floor(i / 2) * .042, -2.18, -2.172, i === 3 ? '#b23a2c' : '#3e4346');
      prism(b, [[-2.5, .5], [-2.45, .93], [-1.95, .86], [-1.55, .78], [-1.5, .5]], -.12, .32, '#54585b'); prism(b, [[-2.1, .885], [-2.1, .9], [-1.65, .815], [-1.65, .8]], -.06, .26, '#3f4346'); tube(b, [.02, .8, -1.68], [.0, 1.08, -1.72], .013, '#2b2e30'); b.geo(new T.SphereGeometry(.035, 10, 8), M(0, 1.09, -1.72), rgb('#17191b'));
      for (const x of [-.48, .5]) b.geo(new T.BoxGeometry(.6, .17, .02), M(x, 2.13, -2.2, .9), rgb('#bdbab0'));
      for (const s of [-1, 1]) { tube(b, [s * .88, 1.42, -2.58], [s * .85, 1.78, -2.4], .016, '#222527'); block(b, s > 0 ? .93 : -.97, s > 0 ? .97 : -.93, .75, 1.2, -1.9, -1.3, '#4d5154'); }
      mirror(b, .02, 2.0, -2.26, bus); for (let k = 0; k < 15; k++) b.geo(new T.ConeGeometry(.018, .06, 5), M(-.8 + k * .114, 2.15, -2.3, Math.PI), rgb('#a8242a')); for (let k = 0; k < 16; k++) { const a = k / 16 * 6.28; b.geo(new T.SphereGeometry(.011, 5, 4), M(.02 + Math.sin(a) * .035, 1.83 + Math.cos(a) * .1, -2.25), rgb('#7a3b1e')); }
      bus.cluster({ w: .5, h: .16, m: M(-.5, 1.235, -2.2, -.12), style: 'classic' });
      return { at: [-.5, 1.18, -2.02], tilt: -.72, r: .225, lever: [0, 1.09, -1.72], make(s) { ring(s, .225, .018, '#4b4f52'); spoke(s, 0, .03, .22, .05, '#54585b'); for (const a of [2.2, -2.2]) spoke(s, a, .03, .22, .042, '#54585b'); s.geo(new T.BoxGeometry(.13, .1, .03), M(0, 0, .01), rgb('#5b5f62')); } };
    },
  },

  // light blue low city midibus
  midibus: {
    rows: [[.26, -2.84, 2.9, .96, .3, .14], [.46, -2.93, 2.94, 1, .34, .16], [.75, -2.95, 2.95, 1.02, .36, .17], [1.0, -2.92, 2.95, 1.03, .36, .17], [1.22, -2.84, 2.95, 1.03, .35, .17], [2.18, -2.42, 2.9, .985, .3, .2], [2.38, -2.3, 2.84, .95, .32, .24], [2.52, -2.1, 2.72, .86, .34, .28], [2.6, -1.8, 2.5, .68, .3, .3], [2.63, -1.4, 2.1, .3, .2, .2]],
    ys: [.36, .6, .98, 1.12, 1.26, 1.34, 1.4, 2.06, 2.14, 2.26], zs: [-2.02, -1.95, -1.42, -1.36, -1.3, -.6, .1, .16, .22, 1.2, 1.26, 2.3, 2.36, 2.6], bow: .12, wheel: .37, eye: [-.48, 1.84, -1.34], hub: '#e3e6e7', roof: 2.6,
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
      // face: one black mask with round lamps, blue bonnet strip, low grille
      k.pair(b, 'f', [[1.0, .7], [.42, .62], [.42, .9], [.97, 1.04]], '#16181b', .012); k.patch(b, 'f', [[.43, .6], [-.43, .6], [-.43, .92], [.43, .92]], '#1b1e21', .012); for (let i = 0; i < 4; i++) k.patch(b, 'f', F(-.38, .38, .65 + i * .065, .668 + i * .065), '#33383c', .02);
      k.patch(b, 'f', [[.5, .34], [-.5, .34], [-.6, .5], [.6, .5]], '#1b1e21', .012); k.patch(b, 'f', F(-.13, .13, .69, .84), '#c8ced1', .028); k.patch(b, 'f', F(-.1, .1, .715, .815), '#b2352c', .034); for (const s of [-1, 1]) { k.disc(b, 'f', s * .73, .88, .05, '#cfd9dc', .03); k.disc(b, 'f', s * .74, .42, .055, '#e5ecec', .025); for (let i = 0; i < 4; i++) k.disc(b, 'f', s * (.58 + i * .07), .715 + i * .008, .016, '#dfe9ec', .03); }
      k.patch(b, 'f', F(-.28, .28, 1.07, 1.1), '#7895a8', .02);
      for (const s of [-1, 1]) { k.patch(b, s, S(s, 1.95, 2.0, .6, 1.34), '#87afcf', .006); k.patch(b, s, S(s, -1.28, -1.2, .8, .84), s > 0 ? '#9dc6e6' : '#e8841c'); k.patch(b, s, S(s, 1.3, 1.39, .8, .84), '#e8841c'); } k.patch(b, 1, S(1, .26, .38, 1.02, 1.14), '#2f7fd0', .01); k.patch(b, 1, S(1, .26, .38, .88, 1.0), '#2f7fd0', .01);
      prism(b, [[.6, 2.56], [1.0, 2.8], [2.1, 2.82], [2.3, 2.56]], -.62, .62, '#a9cdea'); block(b, -.45, .45, 2.8, 2.84, 1.15, 1.95, '#8fb4d2');
      k.pair(b, 'r', R(.78, .97, .62, 1.2), '#16181b', .012); for (const s of [-1, 1]) { k.disc(b, 'r', s * .87, 1.08, .065, '#7a1714', .02); } k.patch(b, 'r', R(-.7, .7, .95, .97), '#87afcf'); block(b, -.92, .92, .3, .44, 2.9, 3.0, '#8fb7d6');
      bus.sign({ w: 1.3, h: .15, m: M(0, 2.19, -2.43, .3, Math.PI, 0), bg: '#0d0f10', ink: '#ffb02e' }); bus.sign({ w: .8, h: .13, m: M(0, 1.97, 2.93), bg: '#0d0f10', ink: '#ffb02e' });
    },
    head: [[.86, .92, .055]], tail: R(.82, .92, .84, .98), sigF: F(.55, .8, .775, .8), sigR: R(.82, .92, .7, .78), plate: [.42, .62], ramp: true,
    cabin(b, bus) {
      const g = '#2b2e31', d = '#1e2023';
      prism(b, [[-2.8, .95], [-2.76, 1.34], [-2.35, 1.3], [-2.2, 1.18], [-2.18, .95], [-2.3, .86]], -.98, .98, g); prism(b, [[-2.42, 1.28], [-2.36, 1.5], [-2.16, 1.5], [-2.14, 1.47], [-2.2, 1.2]], -.72, -.24, d);
      for (const x of [-.84, -.12]) vent(b, x, 1.24, -2.18, .07, '#4a5054', .3); block(b, -.9, -.8, 1.03, 1.11, -2.185, -2.17, d); b.geo(new T.CylinderGeometry(.028, .028, .02, 14), M(-.1, 1.1, -2.175, Math.PI / 2), rgb('#3fd07a')); b.geo(new T.CylinderGeometry(.02, .02, .03, 14), M(-.1, 1.1, -2.172, Math.PI / 2), rgb('#17191b')); block(b, -.14, -.06, .98, 1.04, -2.185, -2.165, '#15171a');
      // tower with the touch screen, turned to the driver
      const t = new T.Matrix4().makeTranslation(.33, 0, -2.12).multiply(new T.Matrix4().makeRotationY(-.22)), q = new Buf(); prism(q, [[-.18, .8], [-.18, 1.52], [-.12, 1.54], [.02, 1.13], [.16, 1.05], [.2, .92], [.1, .8]], -.24, .24, '#25282b'); prism(q, [[-.185, 1.5], [-.19, 1.56], [-.1, 1.56], [-.1, 1.5]], -.2, .2, '#8f9699'); for (let i = 0; i < 8; i++) q.geo(new T.BoxGeometry(.036, .022, .012), M(-.175 + i * .05, 1.105, .05, -.5), rgb(i === 0 || i === 2 ? '#d5392b' : '#454b4f')); q.geo(new T.CylinderGeometry(.03, .034, .03, 16), M(0, 1.07, .12, .5), rgb('#b9c0c3')); q.geo(new T.TorusGeometry(.036, .005, 5, 18), M(0, 1.065, .12, -1.1), rgb('#4aa3ff')); b.geo(q.build(), t, '#fff'); { const c = q.c, n = b.c.length - c.length; for (let i = 0; i < c.length; i++) b.c[n + i] = c[i]; }
      bus.screen({ w: .38, h: .24, m: t.clone().multiply(M(0, 1.325, -.035, -.33)), style: 'tower' }); prism(b, [[-1.9, .95], [-1.9, 1.03], [-1.45, 1.03], [-1.4, .95]], -.22, -.14, '#232629');
      for (const s of [-1, 1]) { tube(b, [s * .93, 1.55, -2.5], [s * .9, 1.95, -2.32], .02, '#b9c0c4'); } block(b, -1.0, -.95, .7, 1.3, -1.95, -1.42, '#232629'); mirror(b, .1, 2.05, -2.3, bus);
      for (const [x, z] of [[.4, -1.3], [.4, .12], [-.02, 1.4]]) tube(b, [x, .5, z], [x, 2.5, z], .02, '#f0c31f'); for (const x of [-.02, .4]) tube(b, [x, 2.3, -1.1], [x, 2.3, 2.5], .018, '#f0c31f'); tube(b, [.4, 1.2, -1.3], [.95, 1.2, -1.34], .018, '#f0c31f'); tube(b, [.4, 1.2, .12], [.95, 1.2, .14], .018, '#f0c31f');
      bus.cluster({ w: .42, h: .18, m: M(-.48, 1.385, -2.165, -.3), style: 'digital' });
      tube(b, [-.18, 1.02, -1.68], [-.18, 1.11, -1.7], .012, '#15171a'); b.geo(new T.SphereGeometry(.03, 10, 8), M(-.18, 1.125, -1.7), rgb('#101214'));
      return { at: [-.48, 1.2, -1.98], tilt: -.6, r: .215, lever: [-.18, 1.125, -1.7], make(s) { ring(s, .215, .021, '#1d2022'); ring(s, .2, .012, '#2b2f32'); s.geo(new T.BoxGeometry(.15, .11, .035), M(0, .005, .01), rgb('#26292c')); for (const x of [-1, 1]) { s.geo(new T.BoxGeometry(.12, .03, .02), M(x * .13, .02, .004), rgb('#aeb5b9')); s.geo(new T.BoxGeometry(.03, .16, .02), M(x * .045, -.12, .004, 0, 0, x * -.16), rgb('#aeb5b9')); } s.geo(new T.BoxGeometry(.07, .03, .02), M(0, -.19, .004), rgb('#aeb5b9')); s.geo(new T.BoxGeometry(.05, .035, .01), M(0, .012, .03), rgb('#8f979b')); s.geo(new T.BoxGeometry(.02, .046, .046), M(0, .215, 0), rgb('#2f86d6')); } };
    },
  },

  // white high-roof shuttle with a bonnet
  servis: {
    rows: [[.28, -3.3, 3.4, .95, .32, .12], [.46, -3.42, 3.44, .99, .36, .12], [.8, -3.42, 3.44, 1.01, .38, .13], [1.0, -3.34, 3.44, 1.015, .38, .13], [1.1, -3.14, 3.44, 1.015, .36, .13], [1.24, -2.62, 3.44, 1.01, .3, .14], [2.06, -1.92, 3.42, .935, .24, .15], [2.3, -1.66, 3.4, .905, .26, .17], [2.5, -1.3, 3.36, .87, .3, .2], [2.66, -.9, 3.24, .76, .3, .25], [2.74, -.4, 3.0, .5, .25, .25], [2.76, .2, 2.6, .2, .1, .1]],
    ys: [.56, .78, 1.3, 1.36, 2.02, 2.08, 2.16], zs: [-1.9, -1.82, -1.08, -1, -.4, .2, .28, 1.3, 1.36, 2.4, 2.46, 3.06, 3.14], bow: .14, wheel: .36, eye: [-.48, 1.76, -1.06], hub: '#c9cdd0', roof: 2.72,
    paint(q) {
      const w = '#f7f7f5', d = '#3a3d40';
      if (q.y < .46) return d;
      if (q.part === 'front') return q.y > 1.24 && q.y < 2.06 ? (q.k < 5 ? 'screen' : w) : q.y < .78 && q.k > 3 && q.y < .56 ? d : w;
      if (q.part === 'pillar') return q.y > 1.3 && q.y < 2.02 ? 'glass' : q.y < .56 ? d : w;
      if (q.part === 'rear') return q.y > 1.3 && q.y < 2.08 && q.x < .74 && q.x > .04 ? 'glass' : w;
      if (q.s > 0 && q.z > -1 && q.z < .2 && q.y > .46 && q.y < 2.16) return null;
      if (q.y > .56 && q.y < .78) return q.z > -1.9 ? d : w;
      if (q.z < -1.08) return q.y > 1.3 && q.y < 2.02 ? 'glass' : w;
      if (q.y > 1.3 && q.y < 2.08 && q.z < 3.06) return q.z < -1 || q.z > .2 && q.z < .28 || q.z > 1.3 && q.z < 1.36 || q.z > 2.4 && q.z < 2.46 || q.y > 2.02 || q.y < 1.36 ? K : 'glass';
      return w;
    },
    lining: y => y > 2.2 ? '#d9dadb' : y > 1.3 ? '#b9bcbe' : '#63686c',
    seats: [[.27, -1.35], [.66, -1.35], [-.66, -.35], [-.22, -.35], [-.66, .45], [-.22, .45], [-.66, 1.25], [-.22, 1.25], [-.66, 2.05], [-.22, 2.05], [.66, .78], [.66, 1.6], [-.66, 2.9], [-.25, 2.9], [.25, 2.9], [.66, 2.9]], seat: ['#3c4045', '#3c4045'],
    outside(b, k, body, bus) {
      const d = '#3a3d40';
      k.patch(b, 'f', [[.5, .3], [-.5, .3], [-.6, .5], [.6, .5]], d, .012); k.pair(b, 'f', [[.98, .4], [.5, .32], [.52, .54], [.99, .58]], d, .012); k.patch(b, 'f', [[.37, .6], [-.37, .6], [-.47, .98], [.47, .98]], '#1a1d1f', .014); for (let i = 0; i < 3; i++) k.patch(b, 'f', [[.38 + i * .03, .68 + i * .09], [-.38 - i * .03, .68 + i * .09], [-.39 - i * .03, .705 + i * .09], [.39 + i * .03, .705 + i * .09]], '#c3c9cc', .03);
      k.disc(b, 'f', 0, .81, .125, '#d9dddf', .045); k.disc(b, 'f', 0, .81, .1, '#24282b', .05); k.disc(b, 'f', 0, .81, .035, '#d9dddf', .055); k.pair(b, 'f', [[.97, .88], [.55, .78], [.56, .93], [.92, 1.04]], '#2a2e31', .012); k.pair(b, 'f', [[.95, .91], [.58, .81], [.59, .9], [.9, 1.01]], '#c9d4d9', .02); for (const s of [-1, 1]) k.disc(b, 'f', s * .74, .45, .05, '#dfe7e9', .03);
      for (const s of [-1, 1]) { k.patch(b, s, S(s, -1.06, -1.05, .5, 2.1), '#c9cac8', .006); k.patch(b, s, S(s, -1.9, -1.89, .8, 1.3), '#c9cac8', .006); k.patch(b, s, S(s, -1.24, -1.12, 1.12, 1.16), '#2b2e31', .03); for (const z of [-1.7, .45, 1.1, 2.7]) k.patch(b, s, S(s, z, z + .09, .65, .7), '#ef8a1e', .012); } k.patch(b, -1, S(-1, -1, 3, 1.14, 1.16), '#dcdcd9', .008); k.patch(b, 1, S(1, .3, 1.6, 1.14, 1.17), '#cfd0ce', .01);
      k.patch(b, 1, S(1, .36, .48, .96, 1.08), '#b6342d', .012); k.patch(b, 1, S(1, .62, .76, .98, 1.06), '#2f8b4a', .012); k.patch(b, 1, S(1, 2.2, 2.32, 1.7, 1.82), '#2f8b4a', .012); block(b, 1.0, 1.14, .3, .34, -.9, .1, '#c98a2c');
      prism(b, [[.7, 2.7], [1.0, 2.86], [2.5, 2.88], [2.8, 2.7]], -.6, .6, '#f2f2f0'); tube(b, [.1, 2.3, -1.72], [.1, 2.78, -1.58], .008, '#222');
      k.pair(b, 'r', R(.84, .99, .7, 1.24), '#8e1c19', .012); k.patch(b, 'r', R(-.012, .012, .46, 2.3), '#8a8d8e'); k.patch(b, 'r', R(.06, .16, 1.0, 1.06), '#2b2e31', .03); k.patch(b, 'r', R(-.35, .35, 2.22, 2.27), '#8e1c19', .02); block(b, -.93, .93, .32, .45, 3.4, 3.52, d);
      bus.sign({ w: .62, h: .13, m: M(.42, 1.42, -2.43, .7, Math.PI, 0), bg: '#16181b', ink: '#ffffff' });
    },
    head: [[.74, .9, .05]], tail: R(.86, .97, 1.0, 1.2), sigF: [[.92, .955], [.62, .875], [.63, .89], [.9, .98]], sigR: R(.86, .97, .76, .86), plate: [.42, .56],
    cabin(b, bus) {
      const g = '#3a3e42', d = '#26292c', c = '#c9ced1', I = 'rgb';
      prism(b, [[-2.55, .95], [-2.5, 1.25], [-2.12, 1.27], [-1.98, 1.2], [-1.93, 1.06], [-1.98, .9], [-2.2, .82]], -.94, .94, g); prism(b, [[-2.0, .88], [-1.96, 1.04], [-1.925, 1.06], [-1.93, .9]], .32, .92, '#4a4f53'); prism(b, [[-2.2, 1.24], [-2.14, 1.35], [-1.96, 1.33], [-1.94, 1.2]], -.72, -.24, d);
      // black centre piece with two round vents and the wide screen
      prism(b, [[-2.06, 1.0], [-2.06, 1.3], [-1.95, 1.3], [-1.89, 1.04], [-1.92, 1.0]], -.16, .44, '#15171a'); for (const x of [-.1, .38]) vent(b, x, 1.2, -1.9, .052, c, .22); vent(b, -.86, 1.12, -1.92, .062, c, .15); vent(b, .87, 1.14, -1.92, .055, c, .15);
      for (let i = 0; i < 7; i++) block(b, 0 + i * .042, .03 + i * .042, 1.045, 1.062, -1.885, -1.875, '#5a6064'); block(b, -.02, .3, .93, .98, -1.95, -1.91, '#1b1e20'); for (let i = 0; i < 5; i++) block(b, .01 + i * .058, .05 + i * .058, .945, .965, -1.91, -1.902, i === 2 ? '#d5392b' : '#4d5357');
      prism(b, [[-2.1, .7], [-2.0, .9], [-1.72, .84], [-1.66, .78], [-1.7, .7]], -.12, .36, '#33373a'); b.geo(new T.ConeGeometry(.085, .1, 4, 1), M(.0, .88, -1.79, .25, .785), rgb('#17191b')); tube(b, [0, .9, -1.79], [0, 1.0, -1.765], .015, '#1b1d1f'); b.geo(new T.SphereGeometry(.036, 12, 9), M(0, 1.02, -1.76), rgb('#101214')); for (const x of [.18, .28]) { b.geo(new T.CylinderGeometry(.042, .038, .03, 16), M(x, .862, -1.8, .2), rgb('#101214')); b.geo(new T.TorusGeometry(.042, .005, 5, 16), M(x, .878, -1.8, Math.PI / 2 + .2), rgb('#5a6064')); }
      for (const s of [-1, 1]) { block(b, s > 0 ? .93 : -.97, s > 0 ? .97 : -.93, .6, 1.25, -1.8, -1.1, '#33373a'); block(b, s > 0 ? .9 : -.94, s > 0 ? .94 : -.9, .95, 1.0, -1.6, -1.25, '#1f2225'); tube(b, [s * .91, 1.08, -1.66], [s * .91, 1.12, -1.55], .012, c); }
      prism(b, [[-1.66, 2.2], [-1.6, 2.08], [-1.5, 2.1], [-1.45, 2.32]], -.14, .18, '#2c2f32'); mirror(b, .02, 1.97, -1.64, bus); block(b, .0, .09, 1.27, 1.32, -2.02, -1.98, '#8f979b');
      bus.cluster({ w: .44, h: .15, m: M(-.48, 1.265, -1.935, -.18), style: 'twin' }); bus.screen({ w: .33, h: .15, m: M(.14, 1.2, -1.9, -.22), style: 'wide' });
      return { at: [-.48, 1.16, -1.74], tilt: -.55, r: .205, lever: [0, 1.02, -1.76], make(s) { ring(s, .205, .021, '#1b1e20'); s.geo(new T.CylinderGeometry(.075, .08, .035, 20), M(0, 0, .012, Math.PI / 2), rgb('#1f2224')); s.geo(new T.TorusGeometry(.036, .005, 6, 22), M(0, 0, .034), rgb('#dfe4e6')); s.geo(new T.CylinderGeometry(.012, .012, .01, 10), M(0, 0, .034, Math.PI / 2), rgb('#dfe4e6')); for (const x of [-1, 1]) { s.geo(new T.BoxGeometry(.125, .045, .02), M(x * .128, .012, .004, 0, 0, x * .1), rgb('#202326')); s.geo(new T.BoxGeometry(.12, .009, .022), M(x * .128, -.016, .008, 0, 0, x * .1), rgb('#c9ced1')); } s.geo(new T.BoxGeometry(.05, .12, .02), M(0, -.135, .004), rgb('#b4bbbf')); s.geo(new T.BoxGeometry(.012, .1, .024), M(0, -.135, .006), rgb('#2b2f32')); } };
    },
  },
};

// ---------- dashboards drawn on small canvases ----------
function dialFace(g, x, y, r, k, top, marks, ink = '#e9eef0') {
  const a0 = Math.PI * .78, a1 = Math.PI * 2.22; g.strokeStyle = '#6a7479'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke(); g.fillStyle = ink; g.font = `600 ${r * .24}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i <= marks; i++) { const a = lerp(a0, a1, i / marks), c = Math.cos(a), s = Math.sin(a); g.strokeStyle = ink; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + c * r * .98, y + s * r * .98); g.lineTo(x + c * r * .84, y + s * r * .84); g.stroke(); if (i % 2 === 0) g.fillText(Math.round(top * i / marks), x + c * r * .64, y + s * r * .64); }
  const a = lerp(a0, a1, clamp(k, 0, 1)); g.strokeStyle = '#ff4a35'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * .84, y + Math.sin(a) * r * .84); g.stroke(); g.fillStyle = '#22272a'; g.beginPath(); g.arc(x, y, r * .13, 0, 7); g.fill();
}
const CLUSTER = {
  classic(g, w, h, v, gear) { g.fillStyle = '#191c1e'; g.fillRect(0, 0, w, h); dialFace(g, w * .3, h * .56, h * .44, v.kmh / 140, 140, 7); dialFace(g, w * .68, h * .56, h * .44, v.rpm, 6, 6); g.fillStyle = '#ffb02e'; g.font = `700 30px ${FONT}`; g.fillText(gear, w * .49, h * .5); g.fillStyle = '#3e4346'; g.fillRect(w * .87, h * .15, w * .1, h * .7); },
  digital(g, w, h, v, gear) { g.fillStyle = '#05080d'; g.fillRect(0, 0, w, h); const c = (x, r, k, col) => { g.lineWidth = r * .16; g.strokeStyle = '#13283d'; g.beginPath(); g.arc(x, h * .52, r, 2.3, 7.1); g.stroke(); g.strokeStyle = col; g.beginPath(); g.arc(x, h * .52, r, 2.3, 2.3 + 4.8 * clamp(k, .01, 1)); g.stroke(); }; c(w * .4, h * .4, v.kmh / 120, '#3aa8ff'); c(w * .74, h * .27, v.rpm, v.rpm > .86 ? '#ff4a35' : '#56d3ff'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `700 64px ${FONT}`; g.fillText(Math.round(v.kmh), w * .4, h * .46); g.font = `500 22px ${FONT}`; g.fillText('km/sa', w * .4, h * .72); g.fillStyle = '#ffb02e'; g.font = `700 42px ${FONT}`; g.fillText(gear, w * .74, h * .53); g.fillStyle = '#e0392c'; for (const [x, y] of [[.1, .2], [.1, .75], [.92, .2], [.92, .78]]) g.fillRect(w * x - 9, h * y - 7, 18, 14); },
  twin(g, w, h, v, gear) { g.fillStyle = '#101315'; g.fillRect(0, 0, w, h); dialFace(g, w * .2, h * .55, h * .43, v.kmh / 160, 160, 8); dialFace(g, w * .8, h * .55, h * .43, v.rpm, 5, 5); const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#0c1b2c'); l.addColorStop(1, '#2f6fa8'); g.fillStyle = l; g.fillRect(w * .39, h * .08, w * .22, h * .84); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 50px ${FONT}`; g.fillText(Math.round(v.kmh), w * .5, h * .4); g.font = `600 30px ${FONT}`; g.fillText(gear, w * .5, h * .74); },
};
const SCREEN = {
  wide: () => textTexture(512, 232, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#0a1220'); l.addColorStop(.6, '#14528c'); l.addColorStop(1, '#0c2340'); g.fillStyle = l; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = `500 26px ${FONT}`; [['Navigasyon', 95], ['Telefon', 256], ['Radyo', 417]].forEach(([s, x], i) => { g.fillStyle = '#fff'; g.fillText(s, x, 165); g.fillStyle = ['#e8483a', '#7fd0ff', '#ffd257'][i]; g.beginPath(); if (!i) { g.moveTo(x, 68); g.lineTo(x + 24, 126); g.lineTo(x, 112); g.lineTo(x - 24, 126); } else if (i === 1) g.rect(x - 16, 68, 32, 58); else { g.moveTo(x - 5, 126); g.lineTo(x + 5, 126); g.lineTo(x + 3, 84); g.lineTo(x - 3, 84); g.arc(x, 78, 11, 0, 7); } g.fill(); }); g.fillStyle = 'rgba(255,255,255,.75)'; g.font = `500 20px ${FONT}`; g.fillText('Ceyhan', 256, 34); }),
  tower: () => textTexture(384, 242, (g, w, h) => { g.fillStyle = '#0b1016'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9d6df'; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(40 + i * 43, 24, 7, 0, 7); g.fill(); } g.fillStyle = '#9dc6e6'; g.beginPath(); g.roundRect(40, 88, 130, 78, 14); g.fill(); g.fillStyle = '#16202a'; g.fillRect(50, 98, 110, 34); g.fillStyle = '#e9f2f6'; g.beginPath(); g.arc(70, 168, 12, 0, 7); g.arc(140, 168, 12, 0, 7); g.fill(); [['#3aa8ff', 230, 95], ['#49c98a', 285, 95], ['#9fb2bd', 340, 95], ['#9fb2bd', 230, 150], ['#3aa8ff', 285, 150], ['#e0a52c', 340, 150]].forEach(([c, x, y]) => { g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 17, 0, 7); g.stroke(); }); g.fillStyle = '#7f919c'; g.font = `500 20px ${FONT}`; g.textAlign = 'center'; g.fillText('Ceyhan', w / 2, 222); }),
};

// ---------- the vehicle as the game uses it ----------
export class Bus {
  constructor(car) {
    const g = this.g = new T.Group(), body = this.body = new T.Group(), k = MODELS[car.id], o = new Buf(), i = new Buf(); this.car = car; this.k = k; this.signs = []; this.mirrors = []; this.t = 0; g.userData.bus = true; g.add(body);
    const mesh = (b, mat = lam, cast = true) => { const m = new T.Mesh(b.build(), mat); m.castShadow = cast; body.add(m); return m; }, [d0, d1] = car.door, skin = new Skin(k.rows, k.ys, k.zs, k.bow), W = y => skin.row(y)[3];
    const q = skin.build(k.paint, k.lining), pane = (b, mat, n) => { const m = mesh(b, mat, false); m.renderOrder = 60 + n; return m; };
    k.outside(o, skin, body, this);
    // wheel arches, mirrors, underside
    const zf = car.axle - car.base / 2, zr = car.axle + car.base / 2, r = k.wheel; for (const s of [-1, 1]) for (const z of [zf, zr]) { const n = 16, x = W(.6) * s; for (let a = 0; a < n; a++) { const A = a / n * Math.PI * 1.16 - .25, B = (a + 1) / n * Math.PI * 1.16 - .25, p = (u, e) => [s * (W(Math.max(.3, r + Math.sin(u) * e)) + .014), r + Math.sin(u) * e, z + Math.cos(u) * e]; const c = [s * (W(.4) + .012), r, z]; const P = [c, p(A, r + .1), p(B, r + .1)]; if (s < 0) P.reverse(); o.quad(P[0], P[s > 0 ? 2 : 1], P[s > 0 ? 1 : 2], P[s > 0 ? 1 : 2], rgb('#121416')); } o.geo(new T.TorusGeometry(r + .11, .022, 5, 18, Math.PI), M(s * (W(.7) + .008), r, z, 0, Math.PI / 2), rgb(car.id === 'servis' ? '#3a3d40' : car.id === 'midibus' ? '#8fb7d6' : '#1b8f99')); }
    const mz = skin.frontZ(.9, 1.5) + .12; for (const s of [-1, 1]) { const x = s * (W(1.6) - .02), w = car.id === 'dolmus' ? .11 : .1, X = s * (W(1.6) + .2); tube(o, [x, 1.72, mz], [X, 1.74, mz - .08], .022, K); tube(o, [x, 1.42, mz], [X, 1.44, mz - .08], .022, K); o.geo(new T.BoxGeometry(w * 2, .4, .09), M(X + s * .05, 1.58, mz - .1, 0, s * -.18), rgb(K)); o.geo(new T.BoxGeometry(w * 1.7, .34, .01), M(X + s * .05, 1.58, mz - .05, 0, s * -.18), rgb('#b7c9d1')); this.mirrors.push(MIRROR.pane(body, w * 1.7, .34, M(X + s * .05, 1.58, mz - .05, 0, s * -.18).multiply(M(0, 0, .008)), s < 0 ? [.88, .88 - w * 1.18] : [.12 + w * 1.18, .12], [.02, .98])); }
    const u = new Buf(); block(u, -.9, .9, .24, .3, k.rows[0][1] + .3, k.rows[0][2] - .2, '#1b1d1f'); mesh(u, two, false); mesh(q.out, paint); mesh(o, two);
    // ---------- inside ----------
    const back = k.rows[2][2] - .12, fl = '#7c8084'; block(i, -.96, .96, .44, .5, zf - .2, back, fl); this.seats = k.seats; const seat = (x, z, c) => { const e = shade(rgb(c), 1); i.geo(new T.BoxGeometry(.41, .13, .44), M(x, .91, z), e); i.geo(new T.BoxGeometry(.41, .62, .11), M(x, 1.3, z + .24, -.12), e); i.geo(new T.BoxGeometry(.26, .17, .09), M(x, 1.7, z + .29, -.12), shade(e, .82)); i.geo(new T.BoxGeometry(.09, .36, .09), M(x, .68, z + .05), rgb('#2a2d30')); };
    const ex = k.eye[0], ez = k.eye[2]; seat(ex, ez - .04, k.seat[0]); k.seats.forEach(([x, z]) => seat(x, z, k.seat[1])); if (car.id === 'dolmus') { tube(i, [.45, .5, d0], [.45, 2.5, d0], .02, '#c9ced0'); tube(i, [.2, 2.3, -1], [.2, 2.3, 2.6], .018, '#c9ced0'); }
    for (const s of [-1, 1]) for (const z of [zf, zr]) i.geo(new T.BoxGeometry(.24, .34, .9), M(s * .84, .66, z), rgb(fl));
    const col = k.cabin(i, this), IN = [q.inn, i].reduce((a, b) => { const n = a.p.length / 3; for (const c of ['p', 'n', 'u', 'c']) for (const v of b[c]) a[c].push(v); for (const v of b.i) a.i.push(v + n); return a; }); this.inside = mesh(IN, lam, false); // one mesh for everything inside
    const sw = new Buf(); col.make(sw); const hold = new T.Group(); this.wheel = new T.Mesh(sw.build(), lam); hold.add(this.wheel); hold.position.set(...col.at); hold.rotation.x = col.tilt; body.add(hold); const st = new Buf(); tube(st, [col.at[0], col.at[1], col.at[2]], [col.at[0], col.at[1] - .16, col.at[2] - .24], .035, '#26292c'); mesh(st, lam, false);
    // ---------- doors ----------
    const slide = car.id === 'servis', leaf = (z0, z1) => { const b = new Buf(), gl = new Buf(), y0 = k.ys.includes(.36) ? .36 : .5, y1 = slide ? 2.16 : 2.2, x = y => W(y) + .012, cell = (za, zb, ya, yb, c, to = b) => { to.quad([x(ya), ya, zb], [x(ya), ya, za], [x(yb), yb, za], [x(yb), yb, zb], rgb(c)); }, Z = [z0, z0 + .07, z1 - .07, z1];
      const strip = (ya, yb, f) => { for (let n = 0; n < 3; n++) { const c = f(n); c === 'glass' ? cell(Z[n], Z[n + 1], ya, yb, '#1a2229', gl) : cell(Z[n], Z[n + 1], ya, yb, c); } };
      if (slide) { const w = '#f7f7f5'; strip(.46, .56, () => '#3a3d40'); strip(.56, .78, () => '#3a3d40'); strip(.78, 1.3, () => w); strip(1.3, 1.36, () => K); strip(1.36, 2.02, n => n === 1 ? 'glass' : K); strip(2.02, 2.08, () => K); strip(2.08, 2.16, () => w); b.geo(new T.BoxGeometry(.03, .05, .18), M(x(1.1) + .01, 1.1, z0 + .16), rgb('#2b2e31')); }
      else if (car.id === 'midibus') { strip(.36, .44, () => K); strip(.44, 2.14, n => n === 1 ? 'glass' : K); strip(2.14, 2.26, () => K); } else { const t = '#1fa3ae'; strip(.5, .78, n => n === 1 ? t : K); strip(.78, 1.06, n => n === 1 ? t : K); strip(1.06, 1.2, n => n === 1 ? '#e2922f' : K); strip(1.2, 1.36, n => n === 1 ? '#f5f4ef' : K); strip(1.36, 2.1, n => n === 1 ? 'glass' : K); strip(2.1, 2.2, () => K); }
      return [b, gl]; };
    this.leaves = (slide ? [[d0, d1, 0]] : [[d0, (d0 + d1) / 2, -1], [(d0 + d1) / 2, d1, 1]]).map(([a, b, h]) => { const hz = h > 0 ? b : a, p = new T.Group(), px = slide ? 0 : W(1.2), [s, w] = leaf(a, b); for (const [f, m, n] of [[s, paint, 0], [w, GLASS.side, 62]]) { const e = new T.Mesh(f.build(), m === GLASS.side ? (this.doorGlass ||= new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .5, side: T.DoubleSide, depthWrite: false })) : m); e.position.set(-px, 0, -hz); e.renderOrder = n; e.castShadow = !n; p.add(e); } p.position.set(px, 0, hz); body.add(p); return { p, h, px, hz }; });
    if (k.ramp) { const b = new Buf(); block(b, .5, .99, .48, .52, d0 + .08, d1 - .08, '#b53a2c'); mesh(b, lam, false); }
    pane(q.back, GLASS.inner, 0); pane(q.side, GLASS.side, 1); pane(q.front, GLASS.front, 2);
    // ---------- lamps, plates ----------
    const lamp = (c, f) => { const b = new Buf(); f(b); const m = new T.Mesh(b.build(), new T.MeshBasicMaterial({ color: c })); body.add(m); return m; }, mir = p => [p[1], p[0], p[3], p[2]].map(([x, y]) => [-x, y]), one = (b, f, p, s) => skin.patch(b, f, s > 0 ? p : mir(p), '#ffffff', .03, 3);
    this.head = lamp('#c3cbcc', b => { for (const [x, y, w] of k.head) for (const s of [-1, 1]) skin.disc(b, 'f', x * s, y, w, '#ffffff', .032); }); this.tail = lamp('#6b1512', b => { for (const s of [-1, 1]) one(b, 'r', k.tail, s); });
    [this.left, this.right] = [-1, 1].map(s => lamp('#7a4a12', b => { one(b, 'f', k.sigF, s); one(b, 'r', k.sigR, s); }));
    const pl = PLATE(), [pf, pr] = k.plate; quadTex(pl, .5, .115, M(0, pf, skin.frontZ(0, pf) - .06, 0, Math.PI), body); quadTex(pl, .5, .115, M(0, pr, skin.rearZ(0, pr) + .03), body);
    // ---------- wheels ----------
    const ty = new Buf(); ty.geo(new T.CylinderGeometry(r, r, .22, 22), M(0, 0, 0, 0, 0, Math.PI / 2), rgb('#1a1b1c')); if (k.white) ty.geo(new T.CylinderGeometry(r * .78, r * .78, .226, 22), M(0, 0, 0, 0, 0, Math.PI / 2), rgb('#f1efe8')); ty.geo(new T.CylinderGeometry(r * .66, r * .66, .232, 18), M(0, 0, 0, 0, 0, Math.PI / 2), rgb(k.hub)); ty.geo(new T.CylinderGeometry(r * .5, r * .5, .236, 18), M(0, 0, 0, 0, 0, Math.PI / 2), shade(rgb(k.hub), .55));
    for (let a = 0; a < 6; a++) ty.geo(new T.BoxGeometry(.24, r * .6, r * .15), M(0, Math.cos(a * 1.0472) * r * .32, Math.sin(a * 1.0472) * r * .32, a * 1.0472), rgb(k.hub)); ty.geo(new T.CylinderGeometry(r * .17, r * .17, .25, 12), M(0, 0, 0, 0, 0, Math.PI / 2), rgb(k.white ? '#b2352c' : '#8d9497'));
    const geo = ty.build(); this.wheels = [[-1, zf], [1, zf], [-1, zr], [1, zr]].map(([s, z]) => { const h = new T.Group(), w = new T.Mesh(geo, lam); w.castShadow = true; h.position.set(s * (W(.5) - .1), r, z); h.add(w); h.w = w; h.rotation.order = 'YXZ'; g.add(h); return h; });
    this.riders = k.seats.map(([x, z], n) => { const m = person((n * .377 + .13) % 1, true); m.position.set(x, .48, z); m.visible = false; body.add(m); return m; }); this.driver = new Driver(body, k.eye, col, col.lever);
    this.screenRain = new Screen(body, skin, car.id); this.board('SERBEST');
  }
  sign({ w, h, m, bg, ink, clear, up = 0 }) { const H = 64, tex = textTexture(Math.round(H * w / h), H, () => { }), q = new T.Mesh(new T.PlaneGeometry(w, h), clear ? new T.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: .3 }) : new T.MeshBasicMaterial({ map: tex })); q.applyMatrix4(m); this.body.add(q); this.signs.push({ tex, bg, ink, clear }); }
  cluster({ w, h, m, style }) { this.ctex = textTexture(512, Math.round(512 * h / w), () => { }); this.cstyle = style; quadTex(this.ctex, w, h, m, this.body); }
  screen({ w, h, m, style }) { quadTex(SCREEN[style](), w, h, m, this.body); }
  board(s) { for (const q of this.signs) { const c = q.tex.image, g = c.getContext('2d'); if (q.clear) g.clearRect(0, 0, c.width, c.height); else { g.fillStyle = q.bg; g.fillRect(0, 0, c.width, c.height); } g.fillStyle = q.ink; g.font = `700 46px ${FONT}`; g.textAlign = 'center'; g.fillText(q.clear ? `CEYHAN-${s}` : s, c.width / 2, 48, c.width - 14); q.tex.needsUpdate = true; } }
  dash(v) { const gear = v.gear === 'R' ? 'G' : String(v.gear || 'B'), k = [Math.round(v.kmh), Math.round(v.rpm * 24), gear].join(); if (k === this.dk) return; this.dk = k; const c = this.ctex.image; CLUSTER[this.cstyle](c.getContext('2d'), c.width, c.height, v, gear); this.ctex.needsUpdate = true; }
  update(v, blink, riders, braking, cabin, dt = .016) {
    this.g.position.set(v.x, v.y, v.z); this.g.rotation.set(v.pitch, v.yaw, 0, 'YXZ'); this.body.rotation.set(v.dive, 0, v.sway); this.body.position.y = -v.bump * .06 + v.heave;
    const d = v.door; for (const l of this.leaves) if (l.h) l.p.rotation.y = -l.h * d * 1.45; else l.p.position.set(l.px + .07 * Math.min(1, d * 4), 0, l.hz + d * (this.car.door[1] - this.car.door[0] - .04));
    const turn = -wheelAngle(v.steer); this.wheel.rotation.z = turn; this.driver.update(dt, turn, v.gear, cabin, v.signal * -.3); this.wheels.forEach((w, i) => { w.rotation.y = i < 2 ? -v.steer * .5 : 0; w.w.rotation.x = -v.spin; });
    if (v.lights) this.head.material.color.setRGB(4, 3.8, 3.1); else this.head.material.color.set('#dfe6e6'); this.tail.material.color.set(braking ? '#ff3020' : v.lights ? '#c3241c' : '#8a1a16');
    this.left.material.color.set(blink && (v.hazard || v.signal < 0) ? '#ffa51f' : '#a8641c'); this.right.material.color.set(blink && (v.hazard || v.signal > 0) ? '#ffa51f' : '#a8641c');
    this.riders.forEach((r, i) => { r.visible = i < riders; r.near(cabin); }); if (cabin && (this.t = (this.t + 1) % 5) === 0) this.dash(v);
  }
  dispose() { this.riders.forEach(give); this.driver.free(); this.g.removeFromParent(); const keep = new Set([lam, two, paint, ...Object.values(GLASS)]); this.g.traverse(m => { m.geometry?.dispose(); if (m.userData.mirror) return; if (m.material && !keep.has(m.material) && m.material.map) { m.material.map.dispose(); m.material.dispose(); } }); }
}
