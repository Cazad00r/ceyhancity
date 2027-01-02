// The models of the people: eleven passers-by and passengers, and body and head of the driver. people.js bends and draws them.
// Everything is a skin over rings, in three levels: near, a few metres away, far. Every vertex knows its body part and which colour of that person it takes.
// Measures in metres for somebody of 1.77 m who looks along -z; the joints (hip .9, knee .49, shoulder 1.4, elbow 1.13) are the ones of pose() in people.js.
import * as T from '../vendor/three.module.min.js';
import { Buf, rgb } from './buf.js';

const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
const BODY = 0, HEAD = 9, PHONE = 10, BAG = 11, FIX = 0, TOP = 1, LEG = 2, HAIR = 3, SKIN = 4, PI = Math.PI, H = PI / 2, ID = new T.Matrix4();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const noise = (x, y, z) => { const v = Math.sin(Math.round(x * 31) * 12.9 + Math.round(y * 29) * 78.2 + Math.round(z * 31) * 37.7) * 43758.5; return v - Math.floor(v); };
// the skull: [height, half width, to the front, to the back]
const SKULL = [[1.517, .03, .07, .005], [1.532, .05, .088, .03], [1.556, .064, .0945, .056], [1.588, .076, .0945, .08], [1.622, .084, .092, .098], [1.652, .0885, .0885, .108], [1.68, .0905, .0945, .112], [1.71, .09, .0925, .112], [1.738, .082, .081, .102], [1.76, .066, .061, .083], [1.776, .04, .037, .052], [1.782, .008, .008, .01]];
const ring = (rows, y) => { if (y <= rows[0][0]) return rows[0].slice(1); for (let i = 1; i < rows.length; i++) if (y <= rows[i][0]) { const a = rows[i - 1], b = rows[i], t = (y - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(k => mix(a[k], b[k], t)); } return rows[rows.length - 1].slice(1); };
const round = (a, e) => { const c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** (2 / e), Math.sign(s) * Math.abs(s) ** (2 / e)]; };
// the point of the head at angle a (-90 degrees: the face), out metres above the skin. The hair is fuller than the jaw below it
const skin = (a, y, out = 0, full = false) => { let [w, f, b] = ring(SKULL, y); if (full && y < 1.64) { w = Math.max(w, .0865); b = Math.max(b, .1); } const [c, s] = round(a, 2.15); return [c * (w + out), s * ((s < 0 ? f : b) + out)]; };

class Kit {
  constructor(lite) { this.b = new Buf(); this.q = []; this.lite = lite; }
  put(geo, m, part, slot, col = 1) { const n = this.b.p.length / 3, c = typeof col === 'string' ? rgb(col) : col; this.b.geo(geo, m, typeof c === 'function' ? (x, y, z) => { const k = c(x, y, z); return typeof k === 'number' ? [k, k, k] : k; } : typeof c === 'number' ? [c, c, c] : c); for (let i = n; i < this.b.p.length / 3; i++) this.q.push(part, slot); }
  // rows of points [[x, y, z]...] joined to a skin; closed: round about, ends: lids on the first and the last row. The first row is the upper one and the points run like a clock seen from below
  skin(rows, part, slot, col, closed = true, ends = true) {
    const n = rows[0].length, m = rows.length, t = [], g = new T.BufferGeometry(); for (let r = 1; r < m; r++) for (let i = 0; i < (closed ? n : n - 1); i++) { const a = (r - 1) * n + i, b = (r - 1) * n + (i + 1) % n; t.push(a, b, a + n, b, b + n, a + n); }
    if (ends) for (let i = 2; i < n; i++) { t.push(0, i, i - 1); const o = (m - 1) * n; t.push(o, o + i - 1, o + i); }
    g.setAttribute('position', new T.Float32BufferAttribute(rows.flat(2), 3)); g.setIndex(t); g.computeVertexNormals(); this.put(g, ID, part, slot, col);
  }
  thin(rows) { const l = this.lite, m = rows.length - 1; return !l || m < 3 ? rows : rows.filter((r, i) => i === 0 || i === m || i % (l + 1) === 0); }
  // oval rings [y, half width, to the front, to the back, x, z] from the top down; gap: open in front by this angle; few: how many corners the far ones have
  loft(rows, part, slot, { col = 1, n = 12, e = 2, gap = 0, few = 4, ends = true } = {}) {
    n = this.lite ? this.lite > 1 ? few : Math.max(5, Math.round(n * .55)) : n; rows = this.thin(rows); const k = gap ? n + 1 : n;
    this.skin(rows.map(([y, w, f, b = f, x = 0, z = 0]) => Array.from({ length: k }, (q, i) => { const a = gap ? -H + gap + i / n * (2 * PI - 2 * gap) : (i + .5) / n * 2 * PI, [c, s] = round(a, e); return [x + c * w, y, z + s * (s < 0 ? f : b)]; })), part, slot, col, !gap, ends && !gap);
  }
  // something that lies on the head between two heights, which depend on the angle; out: how far off the skin, from 0 above to 1 below
  shell(a0, a1, low, high, out, slot, { col = 1, n = 16, m = 5, full = true, part = HEAD } = {}) {
    if (this.lite) { n = Math.max(3, Math.round(n * (this.lite > 1 ? .35 : .5))); m = this.lite > 1 ? 2 : Math.min(m, 3); } const rows = [], all = a1 - a0 > 6.28, k = all ? n : n + 1;
    for (let j = 0; j <= m; j++) rows.push(Array.from({ length: k }, (q, i) => { const a = a0 + (a1 - a0) * i / n, t = j / m, y = mix(high(a), low(a), all ? t ** 1.55 : t), [x, z] = skin(a, y, out(t, a), full); return [x, y + (all ? (1 - t) ** 3 * .014 : 0), z]; }));
    this.skin(rows, part, slot, col, all, all);
  }
  ball(x, y, z, r, part, slot, col = 1, sx = 1, sy = 1, sz = 1, w = 8, h = 6, rx = 0, rz = 0) { if (this.lite) { if (r < .05) return; w = 5; h = 3; } this.put(new T.SphereGeometry(r, w, h), M(x, y, z, rx, 0, rz, sx, sy, sz), part, slot, col); }
  box(x, y, z, w, h, d, part, slot, col = 1, rx = 0, ry = 0, rz = 0) { this.put(new T.BoxGeometry(w, h, d), M(x, y, z, rx, ry, rz), part, slot, col); }
  // flat pieces of cloth: a collar, a lapel. Points in turn
  flap(pts, part, slot, col = 1) { const q = [], [a, b, c] = pts; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) pts = [a, ...pts.slice(1).reverse()]; for (let i = 2; i < pts.length; i++) q.push(...pts[0], ...pts[i - 1], ...pts[i]); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); this.put(g, ID, part, slot, col); }
  build() { const g = this.b.build(); g.setAttribute('part', new T.Float32BufferAttribute(this.q, 2)); g.deleteAttribute('uv'); return g; }
}

// ---------- head ----------
const front = a => -Math.sin(a), ALL = [-H - PI, -H + PI], crown = () => 1.783;
// where the hair ends: f above the forehead, s before the ear, b at the neck
const line = (f, s, b) => a => { const q = front(a); return q > .52 ? f - soft(.9, .52, q) * .012 : q > -.05 ? mix(s, f - .012, soft(.3, .52, q)) : mix(b, s, soft(-.55, -.05, q)); };
function head(k, f) {
  const fine = !k.lite, covered = f.scarf || f.cap; k.loft([[1.572, .047, .04, .05, 0, .016], [1.52, .046, .042, .05, 0, .014], [1.47, .052, .045, .056, 0, .012], [1.43, .07, .05, .06, 0, .01]], BODY, SKIN, { col: (x, y) => .74 + .16 * soft(1.53, 1.47, y), n: 9, few: 4 });
  k.loft(SKULL.map(([y, w, a, b]) => [y, w, a, b]).reverse(), HEAD, SKIN, { n: 16, e: 2.15, few: 6, col: (x, y, z) => (z < 0 ? 1 : .94) * (1 - .1 * soft(1.55, 1.515, y)) });
  if (f.scarf || f.woman) k.lips = '#b24d49'; if (fine) {
    for (const s of [-1, 1]) {
      const x = s * .0345; k.ball(x, 1.6515, -.0775, .0158, HEAD, FIX, '#f4f0ea', 1.12, .68, .72, 8, 6); k.ball(x - s * .0005, 1.651, -.0865, .0082, HEAD, FIX, f.light ? '#54422c' : '#25160f', 1, 1.06, .42, 7, 5); k.ball(x + .003, 1.6545, -.0898, .0021, HEAD, FIX, '#ffffff', 1, 1, .5, 4, 3);
      k.ball(x, 1.6585, -.0785, .0168, HEAD, SKIN, .86, 1.12, .5, .74, 8, 5); k.box(s * .035, 1.6608, -.0895, .031, .0026, .004, HEAD, FIX, f.woman ? '#1a110d' : '#3d281d', 0, s * .22, s * -.06);   // lid and lashes
      const B = covered || f.grey ? FIX : HAIR, c = f.grey ? '#8f8a82' : covered ? '#33241b' : .7; k.box(s * .0255, 1.6745, -.0945, .018, f.woman ? .0045 : .0072, .006, HEAD, B, c, 0, s * .1, s * .1); k.box(s * .0425, 1.674, -.0905, .019, f.woman ? .0035 : .0058, .006, HEAD, B, c, 0, s * .34, s * -.16);
      if (!f.scarf) { k.ball(s * .0905, 1.642, .012, .0265, HEAD, SKIN, .9, .42, 1.18, .72, 8, 6, .12, s * -.12); k.ball(s * .0985, 1.644, .009, .0145, HEAD, SKIN, .68, .32, 1.2, .7, 6, 4, .12); }
    }
    k.loft([[1.667, .0065, .006, .01, 0, -.0885], [1.64, .008, .014, .01, 0, -.0885], [1.62, .0115, .0235, .01, 0, -.0885], [1.607, .0165, .0275, .01, 0, -.0885], [1.5975, .0135, .016, .01, 0, -.0885]], HEAD, SKIN, { n: 8, col: (x, y) => y < 1.6 ? .78 : .97 });
    k.ball(0, 1.5735, -.0915, .0205, HEAD, FIX, f.woman ? '#b9524d' : '#9a5b4b', 1, f.woman ? .2 : .15, .36, 8, 4); k.ball(0, 1.5685, -.0905, .018, HEAD, FIX, f.woman ? '#c76560' : '#b0705c', 1, f.woman ? .26 : .2, .38, 8, 4); k.box(0, 1.5713, -.0985, .034, .0016, .002, HEAD, FIX, '#5a2a24');
    if (f.glasses) { for (const s of [-1, 1]) { k.put(new T.TorusGeometry(.0205, .0018, 4, 14), M(s * .034, 1.65, -.105, 0, s * .1, 0, 1.1, .88, 1), HEAD, FIX, '#1b1b1e'); k.box(s * .079, 1.653, -.05, .002, .004, .1, HEAD, FIX, '#1b1b1e', 0, s * .33); } k.box(0, 1.653, -.108, .016, .0022, .002, HEAD, FIX, '#1b1b1e'); }
  }
  if (k.lite === 1) for (const s of [-1, 1]) { k.box(s * .034, 1.653, -.084, .026, .011, .012, HEAD, FIX, '#2a1c15', 0, s * .25); if (f.moustache) k.box(s * .016, 1.584, -.096, .03, .01, .012, HEAD, f.grey ? FIX : HAIR, f.grey ? '#a8a39a' : .8, 0, s * .2); }
  const G = f.grey ? FIX : HAIR, strand = (d = .8) => (x, y, z) => { const v = d + .2 * soft(1.6, 1.77, y) - .12 * noise(Math.atan2(x, z) * .5, 0, 0); return f.grey ? rgb('#b3aea5').map(c => c * v) : v; };
  if (f.beard) { const q = [-H - 1.45, -H + 1.45]; k.shell(...q, () => 1.514, a => mix(1.64, 1.56, soft(.2, .8, front(a))), (t, a) => .001 + .0055 * Math.sin(t * 2.6) * soft(.1, .6, front(a)), G, { col: strand(.84), n: 14, m: 4, full: false }); }
  if (f.moustache && fine) for (const s of [-1, 1]) { k.ball(s * .0125, 1.586, -.097, .0155, HEAD, G, f.grey ? '#a8a39a' : .8, 1.1, .42, .55, 7, 5, 0, s * -.22); k.ball(s * .028, 1.5815, -.0905, .0105, HEAD, G, f.grey ? '#a8a39a' : .78, 1.2, .42, .5, 6, 4, 0, s * -.5); }
  if (f.hair === 'short') { k.shell(...ALL, line(1.733, 1.64, 1.578), crown, (t, a) => .004 + .011 * (1 - t) ** .5 + .003 * soft(.2, -.8, front(a)), G, { col: strand(), n: 18, m: 6, full: false }); if (fine) for (const [x, z, r] of [[-.045, -.072, .3], [-.015, -.082, .1], [.018, -.081, -.1], [.047, -.07, -.3]]) k.ball(x, 1.757, z, .026, HEAD, G, .97, 1.1, .62, .85, 6, 4, .5, r); }
  if (f.hair === 'crop') k.shell(...ALL, line(1.741, 1.66, 1.59), crown, t => .0025 + .004 * (1 - t), G, { col: strand(.72), n: 18, m: 5, full: false });
  if (f.hair === 'curly') { k.shell(...ALL, line(1.73, 1.645, 1.585), crown, (t, a) => .009 + .012 * (1 - t) ** .5, G, { col: strand(.75), n: 18, m: 6 }); if (fine) for (let i = 0; i < 22; i++) { const a = i * 2.4, y = 1.79 - (i / 22) * .085, [x, z] = skin(a, Math.min(1.775, y), .008); if (front(a) > .6 && y < 1.735) continue; k.ball(x, y, z, .025, HEAD, G, .8 + (i % 4) * .07, 1, .85, 1, 6, 4); } }
  if (f.hair === 'bald') k.shell(-H + .95, -H + 2 * PI - .95, a => mix(1.58, 1.64, soft(-.55, .3, front(a))), () => 1.712, t => .002 + .006 * Math.sin(t * 2.8), G, { col: strand(), n: 14, m: 3, full: false });
  const part = (a, t) => .006 + .013 * (1 - t) ** .6 * (1 - .8 * soft(.08, 0, Math.abs(Math.cos(a) - .28)) * soft(-.2, .5, front(a)));
  if (f.hair === 'long' || f.hair === 'bob') {
    const low = f.hair === 'long' ? 1.43 : 1.545; k.shell(...ALL, line(1.727, 1.655, 1.6), crown, (t, a) => part(a, t), HAIR, { col: strand(), n: 20, m: 6 });
    k.shell(-H + .98, -H + 2 * PI - .98, a => low + .035 * soft(-.3, .5, front(a)), () => 1.685, (t, a) => .012 + .012 * Math.sin(t * 2.7) + (f.hair === 'long' ? -.012 * t * soft(.1, .6, front(a)) : .006 * t), HAIR, { col: strand(.74), n: 16, m: 7 });
  }
  if (f.hair === 'tail') { k.shell(...ALL, line(1.731, 1.655, 1.59), crown, t => .005 + .007 * (1 - t) ** .5, HAIR, { col: strand(), n: 18, m: 6, full: false }); k.ball(0, 1.69, .122, .02, HEAD, FIX, '#b8434a', 1.1, 1.1, .7, 7, 5); k.loft([[1.705, .016, .014, .02, 0, .135], [1.68, .028, .02, .03, 0, .146], [1.6, .03, .02, .028, 0, .15], [1.51, .024, .016, .02, 0, .138], [1.45, .008, .006, .008, 0, .132]], HEAD, HAIR, { n: 8, col: .9 }); }
  if (f.cap) { const o = { n: 18, few: 6, e: 2 }; k.loft([[1.803, .03, .03, .035, 0, .004], [1.802, .078, .08, .092, 0, .002], [1.79, .104, .114, .118, 0, 0], [1.768, .112, .128, .12, 0, 0], [1.742, .101, .109, .121, 0, 0], [1.722, .0965, .101, .12, 0, 0]], HEAD, HAIR, { ...o, col: (x, y) => y < 1.73 ? .7 : .92 }); if (k.lite < 2) k.skin([Array.from({ length: 9 }, (q, i) => { const a = -H - 1.15 + i * 2.3 / 8; return [Math.cos(a) * .098, 1.737, Math.sin(a) * .1]; }), Array.from({ length: 9 }, (q, i) => { const a = -H - 1.15 + i * 2.3 / 8; return [Math.cos(a) * .096, 1.72 + .004 * Math.cos(i - 4), Math.sin(a) * .1 - .052 * Math.cos((i - 4) / 4 * 1.45)]; })], HEAD, HAIR, .7, false, false); }
  if (f.scarf) {
    const edge = a => { const q = front(a); return q > .62 ? 1.724 - soft(.95, .62, q) * .03 : mix(1.47, 1.694, soft(.4, .62, q)); };
    k.shell(...ALL, edge, crown, (t, a) => .008 + .012 * (1 - t) + .007 * Math.sin(t * 9 + Math.cos(a) * 3) * t * soft(.5, -.2, front(a)), HAIR, { col: (x, y, z) => .84 + .16 * soft(1.55, 1.77, y) + (f.print ? .2 * (noise(x, y, z) - .5) : 0), n: 20, m: 8 });
    k.loft([[1.548, .075, .088, .094, 0, .004], [1.522, .083, .1, .098, 0, .004], [1.492, .096, .1, .1, 0, .002], [1.462, .14, .1, .104, 0, 0], [1.438, .176, .108, .11, 0, 0], [1.41, .191, .126, .117, 0, 0]], BODY, HAIR, { n: 18, e: 2.3, few: 5, ends: false, col: (x, y, z) => (.72 + .2 * soft(1.5, 1.42, y)) * (1 + (f.print ? .35 * (noise(x, y, z) - .5) : 0)) }); if (fine) k.flap([[-.03, 1.495, -.106], [.035, 1.5, -.106], [.012, 1.345, -.15]], BODY, HAIR, .94);
  }
}

// ---------- arms ----------
function arms(k, f) {
  const X = f.woman ? .166 : .183, e = f.jacket ? .005 : 0, w = f.woman ? .9 : 1, tint = (x, y) => .9 + .1 * soft(1.16, 1.4, y);
  for (const s of [-1, 1]) {
    const u = s < 0 ? 5 : 6, d = u + 2, r = (y, a, b, dx = 0, z = 0, q = e) => [y, a * w + q, b * w + q, b * w + q, s * (X + dx), z], cuff = (y, a, b, dx) => r(y, a, b, dx);
    // the sleeve begins inside the shoulder of the trunk, runs over it in one line and turns about its middle
    k.loft([r(1.456, .014, .016, -.02), r(1.449, .034, .036, -.012), r(1.43, .048, .051, -.005), r(1.4, .0545, .058), r(1.35, .0535, .0565, .002), r(1.28, .05, .053, .003), r(1.21, .047, .05, .003), ...(f.bare ? [cuff(1.165, .051, .054, .003), r(1.16, .044, .046, .003)] : [r(1.14, .045, .047, .003), r(1.1, .034, .036, .003)])], u, TOP, { n: 10, col: tint });
    if (f.bare) k.loft([r(1.2, .034, .036, .003, 0, 0), r(1.14, .037, .04, .003, 0, 0), r(1.08, .0385, .041, .003, 0, 0), r(1, .0325, .034, .003, 0, 0), r(.93, .025, .0275, .003, 0, 0), r(.9, .0215, .0265, .003, 0, 0)], d, SKIN, { n: 9 });
    else { k.loft([r(1.18, .034, .037, .003), r(1.14, .044, .047, .003), r(1.07, .0435, .047, .003), r(.99, .038, .041, .003), r(.925, .0345, .0375, .003), r(.917, .03, .033, .003)], d, TOP, { n: 9, col: .95 }); k.loft([r(.935, .0235, .027, .003, 0, 0), r(.9, .0215, .0265, .003, 0, 0)], d, f.cuff ? FIX : SKIN, { n: 7, col: f.cuff || 1 }); }
    // the hand: palm, four bent fingers, thumb to the front
    const h = (y, a, fr, b, dx, z) => [y, a, fr, b, s * (X + .003 + dx), z]; k.loft([h(.915, .0205, .026, .026, 0, 0), h(.89, .019, .034, .03, -.001, -.002), h(.862, .0165, .041, .036, -.002, -.003), h(.832, .0135, .041, .036, -.004, -.003), ...(k.lite ? [h(.77, .01, .03, .026, -.016, -.003)] : [])], d, SKIN, { n: 9 }); if (k.lite) continue;
    [[-.031, .0094, .072], [-.0112, .0098, .08], [.0095, .0094, .075], [.029, .0082, .06]].forEach(([z, q, l]) => k.loft([h(.842, q, q, q, -.004, z), h(.842 - l * .45, q * .96, q * .96, q * .96, -.007, z), h(.842 - l * .8, q * .88, q * .88, q * .88, -.016, z), h(.842 - l, q * .5, q * .5, q * .5, -.024, z)], d, SKIN, { n: 6, col: (x, y) => .96 - .1 * soft(.84, .78, y) }));
    k.loft([h(.895, .01, .012, .012, -.004, -.026), h(.868, .0125, .0135, .0135, -.009, -.043), h(.842, .0105, .0105, .0105, -.013, -.051), h(.82, .006, .006, .006, -.016, -.052)], d, SKIN, { n: 7 });
  }
  if (k.lite < 2) k.box(X - .024, .835, -.052, .009, .125, .06, PHONE, FIX, '#15171b', .3); if (!k.lite) k.box(X - .0295, .835, -.052, .002, .112, .052, PHONE, FIX, '#8fb8d6', .3);   // only in the hand of who looks at it
}

// ---------- legs ----------
const fold = (x, y) => 1 - .14 * soft(.06, .0, Math.abs(x)) * soft(.6, .8, y) - .05 * soft(.56, .49, y) * soft(.42, .49, y);
function shoe(k, x, d, f) {
  const c = f.shoe || '#2b2420'; if (k.lite) { k.loft([[.1, .04, .05, .05, x, .01], [.05, .045, .13, .055, x, 0], [0, .046, .15, .056, x, 0]], d, FIX, { n: 8, col: c }); return; }
  k.loft([[.115, .034, .036, .04, x, .012], [.088, .04, .055, .05, x, .008], [.066, .043, .095, .055, x, .004], [.045, .045, .132, .058, x, 0], [.024, .0465, .149, .059, x, 0], [.022, .044, .146, .057, x, 0]], d, FIX, { n: 12, e: 2.2, col: c }); k.loft([[.025, .0485, .154, .0615, x, 0], [.0, .0475, .15, .0605, x, 0]], d, FIX, { n: 12, e: 2.2, col: f.sole || '#15110f' });
}
function legs(k, f) {
  const w = f.woman ? .96 : 1, slim = f.slim ? .9 : 1, pat = f.print && f.salvar ? (x, y, z) => { const q = noise(x, y, z); return q < .16 ? [1.9, 1.15, 1.2] : q < .28 ? [1.5, 1.6, .8] : q < .36 ? [.7, 1.5, 1.1] : .8 + q * .15; } : fold;
  if (f.salvar) {
    k.loft([[.98, .15 * w, .11, .1], [.9, .178, .13, .135], [.78, .2, .135, .145], [.64, .205, .13, .14], [.55, .19, .11, .12], [.53, .12, .06, .07]], BODY, LEG, { n: 20, few: 6, col: pat });
    for (const s of [-1, 1]) { const d = s < 0 ? 3 : 4, x = s * .096; k.loft([[.62, .08, .08, .085, x], [.52, .098, .1, .1, x], [.38, .1, .1, .1, x], [.24, .088, .085, .09, x], [.13, .062, .06, .068, x, .006], [.1, .045, .045, .05, x, .008]], d, LEG, { n: 13, few: 5, col: pat }); k.loft([[.12, .034, .036, .04, x, .01], [.08, .03, .034, .04, x, .01]], d, FIX, { n: 6, col: '#e8dfd0' }); shoe(k, x, d, f); } return;
  }
  k.loft([[.985, .15 * w, .104, .094], [.93, .158, .108, .104], [.87, .164, .104, .112], [.82, .15, .09, .1], [.785, .07, .05, .05]], BODY, LEG, { n: 14, e: 2.3, few: 6, col: f.jeans ? .96 : 1 });
  for (const s of [-1, 1]) {
    const u = s < 0 ? 1 : 2, d = u + 2, x = s * .084; k.loft([[.91, .05, .06, .07, x], [.87, .078 * slim, .088, .1, x], [.79, .079 * slim, .088, .094, x], [.66, .07 * slim, .078, .078, x], [.53, .06 * slim, .066, .062, x], [.46, .05, .055, .05, x]], u, LEG, { n: 12, col: fold });
    if (f.skirt) { k.loft([[.54, .046, .05, .05, x], [.47, .045, .048, .05, x], [.34, .047, .045, .062, x], [.2, .035, .035, .04, x], [.09, .029, .034, .036, x, .01]], d, FIX, { n: 9, col: f.skirt }); shoe(k, x, d, f); continue; }
    k.loft([[.55, .048, .052, .052, x], [.5, .0575 * slim, .063, .06, x], [.36, .0565 * slim, .058, .068, x], [.2, .052 * slim, .056, .06, x], [.085, .0535 * slim, .062, .061, x, .004], [.066, .05 * slim, .057, .057, x, .004], [.07, .04, .045, .045, x, .004]], d, LEG, { n: 12, col: (x, y) => (f.jeans ? .92 + .22 * soft(.2, .0, Math.abs(y - .55)) : .96) * (1 - .16 * soft(.14, .07, y)) }); shoe(k, x, d, f);
  }
}

// ---------- trunk ----------
// half width, front and back of a man from the collar to the seat; the shoulders fall gently and end inside the sleeves
const MAN = [[1.5, .056, .05, .056, 0, .01], [1.482, .084, .062, .07, 0, .008], [1.462, .132, .076, .084, 0, .004], [1.44, .176, .088, .094], [1.4, .198, .104, .102], [1.34, .195, .118, .106], [1.25, .181, .121, .104], [1.15, .17, .113, .097], [1.05, .165, .111, .094], [.95, .168, .114, .102], [.865, .172, .114, .11], [.85, .15, .1, .1]];
const WOMAN = [[1.49, .05, .046, .052, 0, .01], [1.472, .078, .058, .066, 0, .007], [1.452, .122, .07, .078, 0, .003], [1.43, .16, .082, .088], [1.39, .178, .1, .094], [1.33, .171, .122, .096], [1.27, .158, .126, .092], [1.17, .14, .1, .084], [1.08, .134, .096, .08], [.98, .156, .106, .1], [.88, .172, .11, .118], [.86, .15, .1, .1]];
const grow = (rows, d, to = -1) => rows.filter(r => r[0] > to).map(([y, w, f, b, x = 0, z = 0]) => [y, w + d, f + d, b + d, x, z]);
const cloth = (x, y, z) => .9 + .1 * soft(1.2, 1.4, y) - .1 * soft(.1, .17, Math.abs(x)) * soft(1.36, 1.28, y) * soft(1.05, 1.2, y) - .06 * soft(1, .88, y);
const trunk = (k, rows, o = {}) => k.loft(rows, BODY, o.slot ?? TOP, { n: 18, e: 2.45, few: 6, col: cloth, ...o });
const buttons = (k, x, z, ys, c) => { for (const y of ys) k.ball(x, y, z, .0085, BODY, FIX, c, 1, 1, .5, 6, 4); };
const crew = k => { if (!k.lite) k.put(new T.TorusGeometry(.062, .0085, 5, 16), M(0, 1.491, .006, 1.42, 0, 0, 1, 1.0, 1), BODY, TOP, .8); };
const belt = k => k.loft([[.9, .176, .118, .112], [.868, .177, .118, .114]], BODY, FIX, { n: 16, e: 2.45, few: 6, ends: false, col: '#2e241c' });
// an open jacket over a shirt: gap narrow above, wide below
function jacket(k, low, gap, col = 1) {
  trunk(k, [...grow(MAN, .014, 1.43), ...grow(MAN, .02, .9).filter(r => r[0] < 1.43), [low, .19, .13, .128], [low - .004, .176, .118, .118]], { gap, col: (x, y, z) => cloth(x, y, z) * col });
  if (!k.lite) for (const s of [-1, 1]) { k.flap(s > 0 ? [[.02, 1.5, -.03], [.066, 1.505, -.02], [.1, 1.36, -.126], [.035, 1.2, -.146]] : [[-.02, 1.5, -.03], [-.035, 1.2, -.146], [-.1, 1.36, -.126], [-.066, 1.505, -.02]], BODY, TOP, .74 * col); k.box(s * .118, 1.0, -.127, .085, .014, .006, BODY, TOP, .68 * col, 0, s * -.3); }
  k.loft([[1.518, .066, .05, .068, 0, .012], [1.475, .078, .062, .08, 0, .01]], BODY, TOP, { n: 12, few: 4, gap: .6, col: .84 * col });
}
const shirt = (k, c) => { k.loft(grow(MAN, -.004, 1.0), BODY, FIX, { n: 12, e: 2.3, few: 4, col: c }); k.loft([[1.522, .057, .05, .06, 0, .012], [1.482, .066, .058, .068, 0, .01]], BODY, FIX, { n: 11, few: 4, gap: .28, col: c }); };
// a walking stick in the right hand: the shader lets it stand on the ground (part 12)
const stick = k => { if (k.lite > 1) return; const c = '#5b3a22'; k.box(.215, .44, -.02, .022, .88, .022, 12, FIX, c); k.box(.215, .885, -.035, .026, .026, .13, 12, FIX, '#7a5230'); if (!k.lite) k.box(.215, .012, -.02, .03, .024, .03, 12, FIX, '#22201e'); };
// bags
const strap = (k, c, x0 = .15, x1 = -.17) => { if (k.lite > 1) return; for (const s of [-1, 1]) k.skin([0, 1, 2, 3, 4, 5].map(i => { const t = i / 5, x = mix(x0, x1, t), y = mix(1.452, 1.0, t), b = ring(MAN.slice().reverse().map(r => r.slice(0, 4)), y), z = (s < 0 ? -b[1] : b[2]) * Math.sqrt(Math.max(.05, 1 - (Math.abs(x) / (b[0] + .035)) ** 2.45)) + s * .012; return [[x - .014, y - .01, z], [x + .014, y + .01, z]]; }), BODY, FIX, c, false, false); };
const net = (k, d = BAG, s = -1) => { const x = s * .186; if (k.lite > 1) return; const A = [[0, .69, 0], [-.045, .655, .02], [.045, .655, -.02], [0, .65, -.05], [0, .65, .05], [-.03, .6, -.03], [.03, .6, .03], [.0, .595, 0]]; for (const [a, y, z] of A) k.put(new T.SphereGeometry(.037, k.lite ? 4 : 7, k.lite ? 3 : 5), M(x + a, y, z), d, FIX, '#ee8a1e'); if (!k.lite) { k.loft([[.79, .004, .012], [.74, .03, .04], [.69, .07, .08], [.64, .082, .088], [.59, .066, .07], [.555, .02, .02]].map(r => [r[0], r[1], r[2], r[2], x]), d, FIX, { n: 7, ends: false, col: (X, y, z) => y > .73 ? rgb('#3f7f52') : rgb('#e58a28') }); } };

export const NAMES = ['ceket', 'saglik', 'bıyık', 'usta', 'amca', 'dede', 'kadin', 'kiz', 'teyze', 'salvar', 'ogrenci', 'ogrenci2', 'sofor', 'bas', 'oglan', 'kizcocuk'];
const MAKE = [
  k => { const f = { hair: 'short', jacket: 1, glasses: 1, cuff: '#efe9de' }; head(k, f); legs(k, f); arms(k, f); shirt(k, '#efe9de'); jacket(k, .83, .42); if (!k.lite) k.flap([[-.016, 1.478, -.062], [-.024, 1.24, -.124], [0, 1.21, -.126], [.024, 1.24, -.124], [.016, 1.478, -.062]], BODY, LEG, .8); },
  // somebody from the hospital, in a green suit with a badge
  k => { const f = { hair: 'crop', bare: 1, beard: 1, shoe: '#f0efea', sole: '#cfcdc6' }; head(k, f); legs(k, f); arms(k, f); trunk(k, [...grow(MAN, .003, .9), [.84, .182, .122, .118], [.8, .184, .124, .12], [.796, .17, .11, .11]]); if (!k.lite) { k.flap([[-.05, 1.497, -.066], [0, 1.39, -.116], [.05, 1.497, -.066]], BODY, SKIN, .9); k.box(-.085, 1.3, -.124, .07, .075, .006, BODY, TOP, .84, .06, .3); k.box(.08, 1.305, -.126, .042, .056, .005, BODY, FIX, '#f5f5f2', .05, -.3); k.box(.08, 1.318, -.129, .03, .014, .004, BODY, FIX, '#3b7fb5', .05, -.3); } },
  k => { const f = { hair: 'short', moustache: 1, bare: 1, jeans: 1 }; head(k, f); legs(k, f); arms(k, f); trunk(k, grow(MAN, .003, .88)); belt(k); if (!k.lite) { for (const s of [-1, 1]) k.flap(s > 0 ? [[.008, 1.462, -.085], [.06, 1.505, -.03], [.085, 1.462, -.072], [.05, 1.43, -.108]] : [[-.008, 1.462, -.085], [-.05, 1.43, -.108], [-.085, 1.462, -.072], [-.06, 1.505, -.03]], BODY, TOP, .8); k.box(0, 1.39, -.118, .018, .13, .008, BODY, TOP, .84, .11); buttons(k, 0, -.1215, [1.35, 1.4], '#f2ede2'); } },
  // a craftsman with his tool bag
  k => { const f = { hair: 'curly', beard: 1, jacket: 1, shoe: '#6b4a2c' }; head(k, f); legs(k, f); arms(k, f); shirt(k, '#c9bba0'); jacket(k, .88, .3, .95); if (k.lite < 2) { k.box(-.186, .69, 0, .15, .17, .33, BAG, FIX, '#4d4a3a'); k.box(-.186, .785, 0, .1, .02, .3, BAG, FIX, '#3a382c'); } if (!k.lite) { k.box(-.186, .815, 0, .012, .045, .012, BAG, FIX, '#2a2822'); for (const [z, c] of [[-.1, '#c8452f'], [-.03, '#d9a52e'], [.07, '#8c9296']]) k.box(-.2, .83, z, .018, .11, .02, BAG, FIX, c, .1); } },
  k => { const f = { hair: 'bald', grey: 1, cap: 1, moustache: 1, jacket: 1, shoe: '#3a2c22', cuff: '#d9d2c2' }; head(k, f); legs(k, f); arms(k, f); shirt(k, '#d9d2c2'); k.loft(grow(MAN, .006, .95).filter(r => r[0] < 1.45), BODY, FIX, { n: 12, e: 2.45, gap: .2, few: 5, ends: false, col: '#5f4a3a' }); stick(k); jacket(k, .8, .5); if (!k.lite) buttons(k, .018, -.13, [1.0, 1.08, 1.16, 1.24], '#d8c9a8'); },
  // grandfather: white beard, knitted cardigan, beads in the hand
  k => { const f = { hair: 'bald', grey: 1, beard: 1, cap: 1, glasses: 1, jacket: 1, shoe: '#2f2620' }; head(k, f); legs(k, f); stick(k); arms(k, f); shirt(k, '#e8e3d6'); trunk(k, [...grow(MAN, .012, 1.43), ...grow(MAN, .02, .9).filter(r => r[0] < 1.43), [.85, .186, .13, .126], [.846, .17, .11, .11]], { gap: .24, n: 20, col: (x, y, z) => cloth(x, y, z) * (Math.round(Math.atan2(z, x) * 6.4) % 2 ? .86 : 1.02) }); if (!k.lite) { buttons(k, .045, -.144, [.95, 1.04, 1.13, 1.22], '#4a382b'); for (let i = 0; i < 9; i++) k.ball(-.18 + Math.sin(i * .7) * .014, .825 - i * .012, -.045 + Math.cos(i * .7) * .012, .006, 7, FIX, '#c8741c', 1, 1, 1, 5, 4); } },
  k => { const f = { woman: 1, hair: 'long', light: 1, slim: 1, shoe: '#e9e4dc', sole: '#c9c2b8' }; head(k, f); legs(k, f); arms(k, f); trunk(k, [...grow(WOMAN, .004, .95), [.84, .188, .124, .13], [.78, .19, .126, .13], [.776, .17, .1, .11]]); if (!k.lite) k.flap([[-.048, 1.485, -.062], [0, 1.4, -.107], [.048, 1.485, -.062]], BODY, SKIN, .92); k.box(.225, .93, .02, .075, .18, .23, BODY, FIX, '#7b4a2e'); if (!k.lite) { k.box(.266, .97, .02, .008, .09, .2, BODY, FIX, '#8f5a39'); k.ball(.271, .93, .02, .011, BODY, FIX, '#d8b25a'); } strap(k, '#5d3620', -.13, .2); },
  k => { const f = { woman: 1, hair: 'tail', bare: 1, skirt: '#c98f6c', shoe: '#b5433f', sole: '#8d302d' }; head(k, f); legs(k, f); arms(k, f); trunk(k, [...grow(WOMAN, .003, 1.0)]); k.loft([[1.06, .139, .101, .085], [.98, .162, .112, .106], [.86, .19, .13, .135], [.7, .212, .15, .155], [.55, .236, .172, .176], [.546, .22, .16, .165]], BODY, LEG, { n: 22, few: 6, e: 2.1, ends: false, col: (x, y, z) => 1 - .14 * (Math.round(Math.atan2(z, x) * 7) % 2 ? soft(1, .7, y) : 0) }); if (!k.lite) { crew(k); k.loft([[1.065, .142, .104, .088], [1.035, .148, .107, .093]], BODY, FIX, { n: 16, ends: false, col: '#7a3d2c' }); } },
  k => { const f = { woman: 1, scarf: 1, jacket: 1, glasses: 1, shoe: '#2a2320' }; head(k, f); legs(k, f); arms(k, f); trunk(k, [...grow(WOMAN, .016, 1.0), [.98, .176, .126, .118], [.85, .194, .134, .142], [.72, .2, .14, .148], [.5, .212, .15, .158], [.28, .224, .16, .168], [.275, .21, .145, .15]], { n: 18, ends: true }); if (!k.lite) { k.loft([[1.1, .153, .115, .099], [1.065, .153, .115, .1]], BODY, TOP, { n: 16, ends: false, col: .68 }); buttons(k, 0, -.146, [.62, .76, .9], '#efe8d8'); buttons(k, 0, -.128, [1.0], '#efe8d8'); k.box(0, .66, -.143, .004, .74, .004, BODY, TOP, .6, .03); } if (k.lite < 2) { k.box(-.186, .7, 0, .09, .2, .25, BAG, FIX, '#3b3a3f'); if (!k.lite) k.put(new T.TorusGeometry(.055, .006, 4, 10, PI), M(-.186, .8, 0, 0, H), BAG, FIX, '#2b2a2f'); } },
  // a woman from the village: şalvar with flowers, knitted waistcoat, white scarf with a printed edge, a net of oranges
  k => { const f = { woman: 1, scarf: 1, print: 1, salvar: 1, shoe: '#1f1b1a' }; head(k, f); legs(k, f); arms(k, f); trunk(k, [...grow(WOMAN, .008, .95), [.88, .194, .142, .148], [.835, .21, .153, .16], [.83, .18, .12, .12]], { col: (x, y, z) => cloth(x, y, z) * (Math.round(y * 42) % 2 ? .9 : 1.04) }); net(k); },
  k => { const f = { hair: 'curly', jacket: 1, jeans: 1, shoe: '#f1efe9', sole: '#d9d5cc' }; head(k, f); legs(k, f); arms(k, f); hood(k); pack(k, '#30455f', '#253549'); },
  k => { const f = { hair: 'crop', jacket: 1, slim: 1, shoe: '#2f4f86', sole: '#e9e7e0' }; head(k, f); legs(k, f); arms(k, f); hood(k); pack(k, '#9c3b34', '#74292a'); },
  // the driver: no arms and no head, those are separate
  k => { const f = { shoe: '#26201c' }; legs(k, f); k.loft([[1.572, .047, .04, .05, 0, .016], [1.47, .052, .045, .056, 0, .012], [1.43, .07, .05, .06, 0, .01]], BODY, SKIN, { col: .8, n: 9 }); trunk(k, grow(MAN, .004, .88)); for (const s of [-1, 1]) k.ball(s * .182, 1.392, 0, .066, BODY, TOP, .97, 1, .92, 1); k.loft([[1.522, .06, .052, .063, 0, .012], [1.482, .074, .062, .074, 0, .01]], BODY, TOP, { n: 12, gap: .3, col: 1.06 }); k.box(-.09, 1.3, -.124, .055, .006, .02, BODY, TOP, .75); belt(k); },
  k => { head(k, { hair: 'short', moustache: 1 }); },
  // small children, drawn at two thirds: their heads are larger for it (KID)
  k => { const f = { hair: 'short', bare: 1, jeans: 1, slim: 1, shoe: '#d8432f', sole: '#f4f1ea' }; head(k, f); legs(k, f); arms(k, f); trunk(k, [...grow(MAN, .006, .9), [.85, .184, .126, .12], [.84, .172, .112, .11]], { col: (x, y, z) => cloth(x, y, z) * (Math.round(y * 17) % 2 ? .74 : 1.06) }); },
  k => { const f = { woman: 1, hair: 'tail', bare: 1, skirt: '#e8607f', shoe: '#f4f1ea', sole: '#d98aa4' }; head(k, f); legs(k, f); arms(k, f); trunk(k, grow(WOMAN, .004, 1.0)); k.loft([[1.06, .141, .103, .087], [.96, .172, .12, .116], [.84, .216, .15, .155], [.7, .252, .18, .186], [.695, .23, .165, .17]], BODY, TOP, { n: 18, few: 6, e: 2.1, ends: false, col: (x, y, z) => y < .73 ? 1.25 : 1 - .1 * (Math.round(Math.atan2(z, x) * 7) % 2) }); },
];
function hood(k) { trunk(k, [...grow(MAN, .012, .93), [.9, .184, .128, .122], [.855, .176, .12, .116], [.85, .16, .1, .1]]); k.loft([[1.53, .07, .055, .085, 0, .03], [1.512, .09, .066, .115, 0, .034], [1.48, .102, .076, .128, 0, .03], [1.45, .1, .08, .11, 0, .02]], BODY, TOP, { n: 14, few: 5, col: (x, y) => y > 1.52 ? .6 : .88 }); if (k.lite) return; k.loft([[1.06, .1, .129, 0], [1.02, .125, .13, 0], [.95, .135, .131, 0], [.94, .13, .129, 0]], BODY, TOP, { n: 12, e: 3, col: .86 }); for (const s of [-1, 1]) k.box(s * .028, 1.4, -.128, .006, .14, .006, BODY, FIX, '#f0eee8', .1); }
function pack(k, a, c) { k.loft([[1.43, .09, .05, .05, 0, .175], [1.4, .125, .075, .08, 0, .18], [1.25, .14, .08, .1, 0, .185], [1.05, .142, .08, .105, 0, .185], [1.01, .12, .07, .08, 0, .18]], BODY, FIX, { n: 12, e: 3.4, few: 4, col: a }); if (k.lite > 1) return; k.loft([[1.22, .1, .01, .03, 0, .265], [1.19, .112, .01, .05, 0, .265], [1.07, .112, .01, .05, 0, .265], [1.05, .1, .01, .035, 0, .265]], BODY, FIX, { n: 9, e: 3.4, col: c }); for (const s of [-1, 1]) k.skin([[1.462, .09, .03], [1.45, .1, -.07], [1.38, .115, -.125], [1.27, .13, -.128], [1.16, .155, -.075], [1.1, .18, .03]].map(([y, x, z]) => [[s * x - .018, y, z], [s * x + .018, y, z]]), BODY, FIX, c, false, false); }
export const MODELS = MAKE.length, DRIVER = 12, KID = 14;
export const model = (i, lite) => { const k = new Kit(lite); MAKE[i](k); if (i >= KID) { const p = k.b.p; for (let n = 0; n < k.q.length / 2; n++) if (k.q[n * 2] === HEAD) { p[n * 3] *= 1.3; p[n * 3 + 1] = 1.5 + (p[n * 3 + 1] - 1.5) * 1.3; p[n * 3 + 2] *= 1.3; } } return k.build(); };
// the models of each kind (kinds and voices: talk.js)
export const OF = [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9], [10, 11], [12], [13]];
