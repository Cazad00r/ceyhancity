// The driver: body, head, two arms with hands that hold the rim, and the gear stick that the right hand moves.
import * as T from '../vendor/three.module.min.js';
import { Buf, rgb, shade } from './buf.js';
import { wear, give } from './people.js'; import { SKIN } from './hands.js';

const lam = new T.MeshLambertMaterial({ vertexColors: true }), v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = v3(0, 1, 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);
const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(v3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), v3(1, 1, 1));
const SHIRT = '#8fb6d9', FLESH = '#cf9a72', UPPER = .32, FORE = .275, C = Math.cos, S = Math.sin;
// The hands and the forearm are made by tools/hands.py (js/hands.js): a right hand around something round that runs along x. +y is the back of
// the hand, +z goes to the wrist, the thumb is at -x; the forearm runs along y from the elbow to the wrist, its back is +z. s -1: the left one, mirrored.
const WRIST = [0, .031, .1], dec = (t, A) => new A(Uint8Array.from(atob(t), c => c.charCodeAt(0)).buffer);
function flesh(kind, s, more) {
  const [p, n, c, t] = SKIN[kind], P = dec(p, Int16Array), N = dec(n, Int8Array), L = dec(c, Uint8Array), I = dec(t, Uint16Array), b = new Buf(), skin = rgb(FLESH), fold = rgb('#7a4630'), nail = rgb('#ecc3a6');
  for (let i = 0; i < P.length / 3; i++) { const k = L[i * 2] / 255, q = L[i * 2 + 1] > 127 ? nail : skin; b.v(s * P[i * 3] / 1e5, P[i * 3 + 1] / 1e5, P[i * 3 + 2] / 1e5, s * N[i * 3] / 127, N[i * 3 + 1] / 127, N[i * 3 + 2] / 127, 0, 0, q.map((v, j) => fold[j] + (v - fold[j]) * k)); }
  for (let i = 0; i < I.length; i += 3) b.i.push(I[i], I[s > 0 ? i + 1 : i + 2], I[s > 0 ? i + 2 : i + 1]); if (more) more(b); return b.build();
}
// the sleeve is rolled up to below the elbow: three soft folds over each other
const rolled = b => { const c = rgb(SHIRT), d = shade(c, .78); b.geo(new T.LatheGeometry([[-.05, .004], [-.045, .034], [-.02, .0545], [.01, .0575], [.03, .0585], [.034, .0575], [.037, .0605], [.046, .0625], [.0545, .0605], [.0575, .058], [.061, .061], [.07, .0625], [.079, .0605], [.0835, .0555], [.082, .049]].map(([y, r]) => new T.Vector2(r, y)), 20), M(0, 0, 0), (x, y) => y > .08 || Math.abs(y - .0355) < .003 || Math.abs(y - .0575) < .002 ? d : c); };
const limb = (rows, c, more) => { const b = new Buf(); b.geo(new T.LatheGeometry(rows.map(([y, r]) => new T.Vector2(r, y)), 18), M(0, 0, 0), rgb(c)); if (more) more(b); return b.build(); };
const box = (b, w, h, d, m, c) => b.geo(new T.BoxGeometry(w, h, d), m, rgb(c));
let parts;
// What the driver sees of himself when he looks down: shirt with collar, buttons and a pocket, belt, trousers and shoes on the pedals. Measured from his eyes; the crowd's
// figure, made to be seen from outside, had an open neck and corners there
function own({ top, leg, skin }, floor = -1.32) {
  const b = new Buf(), N = 32, shirt = rgb(top), cloth = rgb(leg), flesh = rgb(skin), P = Math.PI * 2;
  // closed rings of points, one after the other, with soft normals
  const shell = (rows, col, flip) => { const o = b.p.length / 3, m = rows.length, n = rows[0].length, q = v3(), u = v3(), w = v3(), at = (j, i) => rows[j][(i + n) % n]; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { u.copy(at(j, i + 1)).sub(at(j, i - 1)); w.copy(at(Math.min(m - 1, j + 1), i)).sub(at(Math.max(0, j - 1), i)); q.copy(w).cross(u).normalize(); if (flip) q.negate(); const p = at(j, i), c = col(j, i, p); b.v(p.x, p.y, p.z, q.x, q.y, q.z, 0, 0, c); } for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const A = o + j * n + i, B = o + j * n + (i + 1) % n, D = A + n, E = B + n; if (flip) b.i.push(A, B, E, A, E, D); else b.i.push(A, E, B, A, D, E); } };
  // [height, middle, half width, half depth]; angle 0 looks forward
  const T0 = [[-.86, .03, .17, .135], [-.8, .015, .176, .14], [-.765, .01, .174, .139], [-.74, .006, .172, .136], [-.66, .002, .18, .146], [-.56, .002, .186, .144], [-.46, .004, .197, .138], [-.38, .008, .209, .126], [-.325, .014, .212, .11], [-.285, .026, .194, .092], [-.258, .04, .15, .078], [-.24, .05, .104, .067], [-.227, .055, .077, .062], [-.222, .056, .07, .059], [-.226, .057, .064, .055], [-.25, .057, .06, .052]];
  const pw = (c, e) => Math.sign(c) * Math.abs(c) ** e, ring = ([y, z, w, d], k = 1, e = .82) => Array.from({ length: N }, (_, i) => { const a = i / N * P, f = 1 + .012 * S(a * 7 + y * 41) * clamp((-.3 - y) * 6, 0, 1); return v3(pw(S(a), e) * w * k * f, y, z - pw(C(a), e) * d * k * f); });
  shell(T0.map(r => ring(r)), (j, i, p) => { const y = T0[j][0], a = i / N * P, f = .74 + .26 * clamp((y + .86) / .2, 0, 1) + .07 * S(a * 7 + y * 41 + 1.2) * clamp((-.3 - y) * 6, 0, 1); return shade(shirt, f * (Math.abs(p.x) > .165 && y > -.56 && y < -.34 ? .88 : 1)); });
  const front = y => { let j = 1; while (j < T0.length - 1 && T0[j][0] < y) j++; const A = T0[j - 1], B = T0[j], t = (y - A[0]) / (B[0] - A[0]), q = k => A[k] + (B[k] - A[k]) * t; return [q(1) - q(3), q(2), q(3), q(1)]; }, on = (x, y, o = .003) => { const [, w, d, z] = front(y), s = clamp(Math.abs(x) / w, 0, 1) ** (1 / .82), c = Math.sqrt(1 - s * s) ** .82; return [x, y, z - d * c - o]; };
  const strip = (x0, x1, y0, y1, c, o, n = 12) => { for (let i = 0; i < n; i++) { const a = y0 + (y1 - y0) * i / n, e = y0 + (y1 - y0) * (i + 1) / n; b.quad(on(x1, a, o), on(x0, a, o), on(x0, e, o), on(x1, e, o), c); } };
  strip(-.019, .019, -.73, -.262, shade(shirt, 1.1), .003); for (const x of [-.0155, .0145]) strip(x, x + .0015, -.73, -.262, shade(shirt, .72), .0038); for (let i = 0; i < 6; i++) { const [x, y, z] = on(0, -.3 - i * .078, .0045); b.geo(new T.CylinderGeometry(.0062, .0066, .003, 12), M(x, y, z, Math.PI / 2), rgb('#f4f1e8')); b.geo(new T.CylinderGeometry(.0026, .0026, .0035, 8), M(x, y, z, Math.PI / 2), rgb('#a9b4bd')); }
  { const x0 = -.135, x1 = -.055; for (let i = 0; i < 4; i++) { const a = x0 + (x1 - x0) * i / 4, e = x0 + (x1 - x0) * (i + 1) / 4; b.quad(on(e, -.47), on(a, -.47), on(a, -.385), on(e, -.385), shade(shirt, 1.06)); b.quad(on(e, -.402, .0045), on(a, -.402, .0045), on(a, -.383, .0045), on(e, -.383, .0045), shade(shirt, 1.16)); b.quad(on(e, -.404, .0042), on(a, -.404, .0042), on(a, -.402, .0042), on(e, -.402, .0042), shade(shirt, .7)); } const [px, , pz] = on(-.075, -.385, .005); b.geo(new T.CylinderGeometry(.0042, .0042, .05, 8), M(px, -.385, pz), rgb('#1f4f9a')); b.geo(new T.BoxGeometry(.003, .03, .003), M(px, -.385, pz - .005), rgb('#d9dee2')); }   // pocket with a pen
  // neck, and the collar folded over it with its two points
  shell([.0002, .045, .058, .0605, .061].map((r, j) => ring([[-.216, -.217, -.221, -.235, -.27][j], .057, r * 1.1, r], 1, 1)), j => shade(flesh, j > 2 ? .7 : 1), true);
  for (const s of [-1, 1]) { const n = 14, row = [-.9, 0, .25, .6, 1].map(k => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = Math.PI - t * 2.86, tip = clamp((t - .62) / .38, 0, 1) ** 1.6, r = k < 0 ? -.004 : k * (.03 + .016 * tip), y = -.208 - .012 * t - (k < 0 ? .04 : 0) - k * k * (k < 0 ? 0 : 1) * (.034 + .052 * tip); return v3(s * S(a) * (.066 + r), y, .055 - C(a) * (.06 + r + (k > .5 ? .02 * tip : 0))); })); const pt = (j, i) => row[clamp(j, 0, 4)][clamp(i, 0, n)], u = v3(), w = v3(); for (const under of [0, 1]) { const o = b.p.length / 3; for (let j = 0; j < 5; j++) for (let i = 0; i <= n; i++) { u.copy(pt(j + 1, i)).sub(pt(j - 1, i)); w.copy(pt(j, i + 1)).sub(pt(j, i - 1)); u.cross(w).normalize().multiplyScalar(under ? -s : s); const p = pt(j, i), c = shade(shirt, under ? .6 : [.72, 1.0, 1.1, 1.14, 1.06][j]); b.v(p.x, p.y - under * .0015, p.z, u.x, u.y, u.z, 0, 0, c); } for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { const A = o + j * (n + 1) + i, B = A + 1, D = A + n + 1, E = D + 1; if ((s > 0) === !under) b.i.push(A, D, E, A, E, B); else b.i.push(A, E, D, A, B, E); } } }
  // belt
  const belt = [[-.768, .01, .1775, .1425], [-.765, .01, .18, .145], [-.735, .005, .178, .1415], [-.732, .005, .175, .139]]; shell(belt.map(r => ring(r)), () => rgb('#33241a')); { const [x, y, z] = [0, -.75, -.139]; b.geo(new T.BoxGeometry(.05, .036, .006), M(x, y, z), rgb('#c2c7c9')); b.geo(new T.BoxGeometry(.034, .022, .0065), M(x, y, z - .0005), rgb('#33241a')); }
  // a leg: rings across a bent line
  const line = (pts, c) => { const K = pts.map(p => v3(p[0], p[1], p[2])), rows = []; K.forEach((p, j) => { const d = K[Math.min(K.length - 1, j + 1)].clone().sub(K[Math.max(0, j - 1)]).normalize(), x = v3(1, 0, 0).addScaledVector(d, -d.x).normalize(), y = v3().crossVectors(d, x), r = pts[j][3]; rows.push(Array.from({ length: 18 }, (_, i) => { const a = i / 18 * P, f = 1 + .03 * S(a * 3 + j * 1.7); return p.clone().addScaledVector(x, C(a) * r * f).addScaledVector(y, S(a) * r * f); })); }); shell(rows, (j, i) => shade(c, .92 + .12 * S(i * 1.05 + j * 1.9) - (pts[j][4] || 0)), true); };
  for (const s of [-1, 1]) {
    const kx = s * .165, ky = -.845, kz = -.44, ax = s > 0 ? .145 : -.145, az = -.7, ay = floor + .15;
    line([[s * .07, -.775, .07, .09, .2], [s * .085, -.775, -.03, .098, .1], [s * .11, -.785, -.16, .093], [s * .14, -.805, -.3, .082], [s * .158, -.825, -.39, .075], [kx, ky + .002, kz - .035, .072], [kx, ky - .05, kz - .068, .068], [(kx * 2 + ax) / 3, ky - .13, kz - .1, .063], [(kx + ax) / 2, (ky + ay) / 2 - .03, (kz + az) / 2 - .03, .058], [ax, ay + .03, az, .055, -.03], [ax, ay - .035, az + .004, .061, .1], [ax, ay - .045, az + .004, .05, .5]], cloth);
    const up = s > 0 ? .34 : .06, q = new Buf(), dark = rgb('#1b1714'), row = (z, w, h, y) => Array.from({ length: 16 }, (_, i) => { const a = i / 16 * P; return v3(pw(S(a), .8) * w, y + Math.max(-.5, pw(C(a), .8)) * h, z); }), keep = b.p.length / 3;
    const R = [row(.075, .002, .002, .035), row(.072, .03, .03, .035), row(.05, .038, .047, .038), row(0, .04, .055, .042), row(-.06, .043, .045, .034), row(-.12, .047, .034, .026), row(-.165, .043, .027, .022), row(-.19, .028, .018, .018), row(-.197, .002, .002, .016)], m = M(ax, floor + .028, az + .01, up); for (const r of R) for (const p of r) p.applyMatrix4(m); shell(R, (j, i) => shade(dark, 1.1 + .5 * clamp(C(i / 16 * P), 0, 1)));
    b.geo(new T.BoxGeometry(.088, .014, .262), m.clone().multiply(M(0, -.004, -.06)), rgb('#0d0c0b')); for (let i = 0; i < 4; i++) b.geo(new T.BoxGeometry(.036, .003, .005), m.clone().multiply(M(0, .0785 - i * .0095, -.045 - i * .02, .45)), rgb('#5a5048'));
  }
  return b.build();
}
// places of the gears: [left-right, front-back]
const SLOT = { 1: [-1, -1], 2: [-1, 1], 3: [0, -1], 4: [0, 1], 5: [1, -1], R: [1, 1], 0: [0, 0] }, HOLD = .78, LIMIT = 1.25;

export class Driver {
  // eye: place of the driver's eyes; col: { at, tilt, r } of the steering wheel, lever: knob of the gear stick, foot: where it comes out
  constructor(body, eye, col) {
    parts ||= {
      up: limb([[-.063, .0002], [-.0621, .0108], [-.0593, .0213], [-.0525, .0348], [-.0428, .0462], [-.0285, .0562], [-.0143, .0614], [0, .063], [.06, .0635], [.17, .0585], [UPPER - .04, .0565], [UPPER, .0555], [UPPER + .005, .054]], SHIRT, b => b.geo(new T.SphereGeometry(.0615, 20, 14), M(0, UPPER, 0), rgb(SHIRT))), fore: { '-1': flesh('fore', -1, rolled), 1: flesh('fore', 1, rolled) },
      watch: (() => { let b = new Buf(); const y = FORE - .032; b.geo(new T.CylinderGeometry(1, 1.03, .02, 20, 1, true).scale(.0292, 1, .0218), M(0, y, 0), rgb('#4a3323')); b.geo(new T.CylinderGeometry(1.06, 1, .0025, 20, 1, true).scale(.0285, 1, .0212), M(0, y + .0105, 0), rgb('#2c1e15')); const w = b, turn = new Buf(); b = turn; b.geo(new T.CylinderGeometry(.0185, .0185, .01, 16), M(0, y, .0235, Math.PI / 2), rgb('#b9bec0')); b.geo(new T.CylinderGeometry(.0155, .0155, .011, 16), M(0, y, .02355, Math.PI / 2), rgb('#f2f3ef')); box(b, .002, .011, .002, M(0, y + .004, .0303), '#22262a'); box(b, .009, .002, .002, M(.004, y, .0303), '#22262a'); w.join(b.turn(M(0, 0, 0, 0, .95, 0))); return w.build(); })(),
      grip: { '-1': flesh('grip', -1), 1: flesh('grip', 1) }, loose: { '-1': flesh('loose', -1), 1: flesh('loose', 1) }, knob: flesh('knob', 1),
    };
    const l = { seed: .4, skin: FLESH, top: SHIRT, leg: '#2f3742', hair: '#2a1d15', h: 1 }; this.body = wear({ ...l, kind: 6 }, true); this.head = wear({ ...l, kind: 7 }, true); const y = eye[1] - 1.665 + .32 - .02;
    this.body.position.set(eye[0], y, eye[2] - .1); this.head.position.set(eye[0], y, eye[2] - .03); body.add(this.body, this.head); this.w = col; this.q0 = new T.Quaternion().setFromEuler(new T.Euler(col.tilt, 0, 0)); this.at = v3(...col.at); this.n = v3(0, 0, 1).applyQuaternion(this.q0);
    this.mine = new T.Group(); this.mine.userData.moves = true; { const m = new T.Mesh(own(l), lam); m.userData.inside = true; this.mine.add(m); } this.mine.position.set(eye[0], eye[1], eye[2]); body.add(this.mine); this.mine.scale.set(1, 1, 1);
    // the gear stick turns about its foot
    const k = v3(...col.lever).sub(v3(...col.foot)), L = k.length(), b = new Buf(); b.geo(new T.CylinderGeometry(.0085, .0115, L, 9), M(0, L / 2, 0), rgb('#9aa1a5')); b.geo(new T.CylinderGeometry(.013, .034, .05, 12), M(0, .02, 0), rgb('#17191b')); b.geo(new T.CylinderGeometry(.016, .0135, .02, 12), M(0, L - .036, 0), rgb('#3a3e41')); b.geo(new T.SphereGeometry(.0335, 14, 10).scale(1, 1.02, 1), M(0, L, 0), rgb('#16181a')); b.geo(new T.CylinderGeometry(.019, .019, .004, 14), M(0, L + .0325, 0), rgb('#c9cdcf'));
    const st = this.stick = new T.Mesh(b.build(), lam); st.position.set(...col.foot); st.userData.moves = st.userData.inside = true; body.add(st); if (col.beads) this.beads(st, L); this.len = L; this.lean = new T.Quaternion().setFromUnitVectors(UP, k.normalize()); this.slot = [0, 0]; this.knob = v3(); this.reach = 0; this.task = 0; this.place();
    this.arms = [-1, 1].map(s => { const g = new T.Group(), mk = q => { const m = new T.Mesh(q, lam); m.shared = true; m.userData.inside = true; g.add(m); return m; }, base = s < 0 ? 2.66 : .48, a = { s, g, up: mk(parts.up), fore: mk(parts.fore[s]), hand: mk(parts.grip[s]), sh: v3(eye[0] + s * .185, y + 1.385 - .32, eye[2] - .05), base, grip: base, t: 1, from: 0, to: 0, el: null }; g.userData.moves = true; a.hand.userData.also = s < 0 ? [parts.loose[s]] : [parts.loose[s], parts.knob]; if (s < 0) a.fore.add(mk(parts.watch)); body.add(g); return a; });
  }
  // a string of 33 amber beads laid over the gear stick: a part that lies round its neck, a part that hangs and swings, and the tassel
  beads(st, L) {
    const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); mat.defines = { GLOSS: '.22' }; const ball = new T.SphereGeometry(.0053, 7, 5), dark = rgb('#8a3a0c'), lit = rgb('#f0a437'), silver = rgb('#cfd5d8'), bead = (b, x, y, z) => b.geo(ball, M(x, y, z), (a, c) => { const k = clamp(.55 - (c - y) / .0106, 0, 1); return dark.map((v, i) => v + (lit[i] - v) * k); });
    const on = new Buf(), low = new Buf(), end = new Buf(), y = L - .062, ux = -.42, uz = .907, mk = (b, to, x, Y, z) => { const m = new T.Mesh(b.build(), mat); m.position.set(x, Y, z); m.userData.moves = m.userData.inside = true; to.add(m); return m; };
    for (let i = 0; i < 11; i++) { const a = (i - 5) / 5 * 2.35, c = C(a), s = S(a), r = .0215; bead(on, (-ux * c + uz * s) * r, -.012 * (1 - c), (-uz * c - ux * s) * r); }   // round the far side of the neck
    for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const t = (i + .5) / 11, w = .0135 * (1 - t) ** .6 + .0135 * S(t * 3.14) + .003; bead(low, uz * s * w, -.005 - i * .0099, -ux * s * w); }
    const e = -.118; low.geo(new T.CylinderGeometry(.0032, .0062, .02, 8), M(0, e, 0), lit); low.geo(new T.TorusGeometry(.0058, .0014, 4, 10), M(0, e - .01, 0, Math.PI / 2), silver); low.geo(new T.SphereGeometry(.0042, 7, 5), M(0, e - .015, 0), silver);
    end.geo(new T.CylinderGeometry(.0022, .0068, .012, 8), M(0, -.006, 0), silver); for (let i = 0; i < 8; i++) { const a = i * .785, k = .0042; end.geo(new T.CylinderGeometry(.0011, .0016, .04, 4), M(C(a) * k * 1.3, -.031, S(a) * k * 1.3, S(a) * .07, 0, -C(a) * -.07), i % 2 ? silver : rgb('#a9b1b5')); }
    mk(on, st, 0, y, 0); this.hang = mk(low, st, ux * .0205, y - .02, uz * .0205); this.tassel = mk(end, this.hang, 0, e - .018, 0); this.tip = { x: 0, z: 0, wx: 0, wz: 0 }; this.qs = new T.Quaternion(); this.es = new T.Euler();
  }
  // x, z: how far a small pendulum hangs away from upright (in the vehicle); it leans on the stick and does not go through it
  sway(x, z, h) {
    if (!this.hang) return; const t = this.tip, a = Math.min(.16, x * .907 + z * .42), c = x * -.42 + z * .907; x = a * .907 - c * .42; z = a * .42 + c * .907;
    this.hang.quaternion.copy(this.stick.quaternion).invert().multiply(this.qs.setFromEuler(this.es.set(x, 0, z))); t.wx += ((x - t.x) * 190 - t.wx * 5) * h; t.wz += ((z - t.z) * 190 - t.wz * 5) * h; t.x += t.wx * h; t.z += t.wz * h; this.tassel.rotation.set(clamp(t.x - x, -.6, .6), 0, clamp(t.z - z, -.6, .6));
  }
  place() { const [x, z] = this.slot, k = .047 / this.len; this.stick.quaternion.setFromEuler(new T.Euler(z * k, 0, -x * k * .8)).multiply(this.lean); this.knob.set(0, this.len, 0).applyQuaternion(this.stick.quaternion).add(this.stick.position); }
  // the stick goes through neutral from gear to gear; true when it is there
  move(dt, to) { const p = this.slot, go = (i, v) => { p[i] += clamp(v - p[i], -dt * 9.5, dt * 9.5); }; if (Math.abs(p[0] - to[0]) > .02) { if (Math.abs(p[1]) > .02) go(1, 0); else { p[1] = 0; go(0, to[0]); } } else { p[0] = to[0]; go(1, to[1]); } this.place(); return p[0] === to[0] && Math.abs(p[1] - to[1]) < .01; }
  // turn: angle of the wheel, seen from the driver, left is +
  update(dt, turn, gear, cabin, lookAt = 0) {
    this.head.only = this.body.only = cabin; /* only the mirrors see them */ this.mine.visible = cabin; this.body.position.z = this.head.position.z + (cabin ? .03 : -.06); /* out of his own sight */ this.head.rotation.y += (clamp(turn * .16 + lookAt, -.6, .6) - this.head.rotation.y) * Math.min(1, dt * 5);
    // the faster the wheel turns, the quicker the hands change their hold
    this.haste = (this.haste || 0) + (Math.min(12, Math.abs(turn - (this.last ?? turn)) / Math.max(dt, .004)) - (this.haste || 0)) * Math.min(1, dt * 12); this.quiet = this.haste > .25 ? 0 : (this.quiet || 0) + dt; this.last = turn;
    const [lh, rh] = this.arms, to = SLOT[gear] || SLOT[0]; if (this.gear === undefined) { this.slot = [...to]; this.place(); this.gear = gear; } if (gear !== this.gear) { this.gear = gear; this.task = .07; }
    // the right hand: to the knob, move the stick, a moment there, back to the rim
    if (this.task > 0 && lh.t >= 1) this.reach = Math.min(1, this.reach + dt / .32); else if (this.task <= 0 && this.reach > 0) { if (this.reach === 1) rh.grip = rh.base - turn; this.reach = Math.max(0, this.reach - dt / .36); }
    const was = this.slot[1]; if (this.reach === 1 && this.task > 0 && this.move(dt, to)) this.task -= dt;
    this.push = (this.push || 0) + (clamp((this.slot[1] - was) / Math.max(dt, .004) * .035, -.3, .3) - (this.push || 0)) * Math.min(1, dt * 14);   // the wrist gives way when the stick is pushed or pulled
    const e = v3(), t = v3(), p = v3(), d = v3(), X = v3(), Y = v3(), Z = v3(), z = this.n, m = new T.Matrix4(), q = new T.Quaternion();
    this.arms.forEach((a, i) => {
      const o = this.arms[1 - i], away = a.s > 0 && this.reach > 0;
      // hold the rim while it turns; when the arm is at its end, let go and take a fresh hold, one hand after the other
      let ang = a.grip + turn, lift = 0; const off = ang - a.base; if (Math.abs(off) > LIMIT) { ang = a.base + Math.sign(off) * LIMIT; if (a.t >= 1) a.grip = ang - turn; }
      const calm = this.quiet > .7 && Math.abs(off) > .22; if (a.t >= 1 && !away && (Math.abs(off) > HOLD || calm) && o.t >= 1 && this.reach === 0) { a.t = 0; a.from = ang; a.to = a.base - (calm ? 0 : Math.sign(off) * .42) - turn; if (calm) this.quiet = .35; }   // on a straight road they go back to their places, one after the other
      if (a.t < 1) { a.t = Math.min(1, a.t + dt / (.24 / (1 + this.haste * .22))); ang = a.from + (a.to + turn - a.from) * ease(a.t); lift = S(a.t * Math.PI) * .04; if (a.t >= 1) a.grip = a.to; }
      e.set(C(ang), S(ang), 0).applyQuaternion(this.q0); t.set(-S(ang), C(ang), 0).applyQuaternion(this.q0); p.copy(this.at).addScaledVector(e, this.w.r + lift * .5).addScaledVector(z, lift);
      // the hand rolls round the rim until the wrist points at the elbow
      if (!a.el) a.el = v3(a.sh.x + a.s * .08, a.sh.y - .27, a.sh.z - .1); d.copy(a.el).sub(p).normalize(); const f = clamp(Math.atan2(-d.dot(e), Math.max(.05, d.dot(z))), -.6, 1.25), g = clamp(Math.asin(clamp(d.dot(t), -1, 1)), -.45, .45);
      Y.copy(e).multiplyScalar(C(f)).addScaledVector(z, S(f)); Z.copy(e).multiplyScalar(-S(f)).addScaledVector(z, C(f)).multiplyScalar(C(g)).addScaledVector(t, S(g)); X.crossVectors(Y, Z); a.hand.quaternion.setFromRotationMatrix(m.makeBasis(X, Y, Z)); a.hand.position.copy(p);
      if (away) { const k = ease(this.reach); d.copy(a.el).sub(this.knob); d.y = clamp(d.y, -.13, .1); d.normalize(); Z.copy(d); X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X); d.copy(Y); Y.multiplyScalar(C(this.push)).addScaledVector(Z, S(this.push)); Z.multiplyScalar(C(this.push)).addScaledVector(d, -S(this.push)); q.setFromRotationMatrix(m.makeBasis(X, Y, Z)); a.hand.quaternion.slerp(q, k); a.hand.position.lerp(d.copy(this.knob).addScaledVector(UP, S(k * Math.PI) * .07), k).addScaledVector(z, S(k * Math.PI) * .045); }
      const geo = away && this.reach > .86 ? parts.knob : a.t < .84 && a.t > .12 || away && this.reach > .12 ? parts.loose[a.s] : parts.grip[a.s]; if (a.hand.geometry !== geo) a.hand.geometry = geo;
      // shoulder, elbow, wrist
      const wr = v3(...WRIST).applyQuaternion(a.hand.quaternion).add(a.hand.position); d.copy(wr).sub(a.sh); let L = d.length(); const max = (UPPER + FORE) * .975, lean = clamp(L - max, 0, .15), sh = a.sh.clone().addScaledVector(d, lean / L); L -= lean; d.copy(wr).sub(sh); const st = Math.max(1, L / max) /* the shoulder comes forward for what is far */, A = UPPER * st, B = FORE * st; d.divideScalar(L);
      const k = clamp((A * A + L * L - B * B) / (2 * A * L), -1, 1), pole = v3(a.s * .55, -1, .1); pole.addScaledVector(d, -pole.dot(d)).normalize(); a.el.copy(sh).addScaledVector(d, A * k).addScaledVector(pole, A * Math.sqrt(1 - k * k));
      a.up.position.copy(sh); a.up.scale.set(1, st, 1); a.up.quaternion.setFromUnitVectors(UP, d.copy(a.el).sub(sh).normalize());
      // the forearm turns with the hand, so that the wrist stays in one piece
      Y.copy(wr).sub(a.el).normalize(); X.set(1, 0, 0).applyQuaternion(a.hand.quaternion); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); a.fore.position.copy(a.el); a.fore.scale.set(1, st, 1); a.fore.quaternion.setFromRotationMatrix(m.makeBasis(X, Y, Z));
    });
  }
  // the crowd draws body and head, so a picture of the vehicle alone is taken without him
  show(on) { for (const a of this.arms) a.g.visible = on; }
  free() { give(this.body); give(this.head); this.stick.geometry.dispose(); for (const a of this.arms) a.g.removeFromParent(); }
}
