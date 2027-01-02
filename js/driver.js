// The driver: body, head, two arms with hands that hold the rim, and the gear stick that the right hand moves.
import * as T from '../vendor/three.module.min.js';
import { Buf, rgb, shade } from './buf.js';
import { wear, give } from './people.js';

const lam = new T.MeshLambertMaterial({ vertexColors: true }), v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = v3(0, 1, 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);
const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(v3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), v3(1, 1, 1));
const SHIRT = '#8fb6d9', FLESH = '#cf9a72', UPPER = .32, FORE = .275, C = Math.cos, S = Math.sin;
// a round skin along a row of points [x, y, z, half width, half thickness]; side: the direction of the width
function sweep(b, pts, side, col, n = 8) {
  const P = pts.map(p => v3(p[0], p[1], p[2])), m = P.length, rows = []; side = v3(...side);
  const ring = (c, t, w, h, k) => { const s = side.clone().addScaledVector(t, -side.dot(t)).normalize(), u = t.clone().cross(s), r = []; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, x = C(a), y = S(a), q = c.clone().addScaledVector(s, x * w).addScaledVector(u, y * h), N = s.clone().multiplyScalar(x / w).addScaledVector(u, y / h).normalize().multiplyScalar(Math.sqrt(1 - k * k)).addScaledVector(t, k); r.push(b.v(q.x, q.y, q.z, N.x, N.y, N.z, 0, 0, typeof col === 'function' ? col(q.x, q.y, q.z) : col)); } rows.push(r); };
  P.forEach((c, i) => { const t = P[Math.min(m - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), [, , , w, h] = pts[i], e = Math.min(w, h); if (i === 0) { ring(c.clone().addScaledVector(t, -e * .95), t, w * .03, h * .03, -.95); ring(c.clone().addScaledVector(t, -e * .6), t, w * .78, h * .78, -.6); } ring(c, t, w, h, 0); if (i === m - 1) { ring(c.clone().addScaledVector(t, e * .6), t, w * .78, h * .78, .6); ring(c.clone().addScaledVector(t, e * .95), t, w * .03, h * .03, .95); } });
  for (let i = 1; i < rows.length; i++) for (let k = 0; k < n; k++) { const a = rows[i - 1][k], c = rows[i - 1][k + 1], d = rows[i][k + 1], e = rows[i][k]; b.i.push(a, c, d, a, d, e); }
}
// A right (s = 1) or left hand around something round with radius r that runs along x. +y is the back of the hand, +z goes to the
// wrist, the thumb is at -x for the right hand. ball: what it holds is a knob, so the fingers lie closer together and less far round.
const WRIST = [0, .031, .1];
function hand(s, r, ball) {
  const b = new Buf(), skin = rgb(FLESH), dark = shade(skin, .84), q = ball ? .84 : 1, top = r + .0165, tone = (x, y, z) => { const k = clamp(.5 + (y - r * .6) / .05, 0, 1); return skin.map((v, i) => dark[i] + (v - dark[i]) * k); };
  sweep(b, [[0, WRIST[1], .104, .0265, .0195], [0, top + .001, .08, .029, .0185], [s * .001, top + .002, .055, .0375 * q, .0185], [s * .002, top + .002, .028, .0425 * q, .0165], [s * .002, top, .004, .0425 * q, .0135], [s * .002, top - .003, -.008, .039 * q, .0105]], [1, 0, 0], tone, 12);
  // fingers: three joints each, bent round the bar
  [[-.0315, .0094, 208], [-.0102, .0099, 216], [.0112, .0094, 210], [.0316, .0082, 192]].forEach(([x, f, end], i) => {
    x *= s * q; const R = r + f + .0005, last = (ball ? .58 : 1) * end, at = (a, k = 1) => { a *= Math.PI / 180; return [x * (ball ? 1 - .12 * a : 1), R * k * C(a) + (ball ? .004 : 0), -R * k * S(a) * (ball ? .95 : 1)]; }, J = [-14, 34, 62, 92, 122, 150, 180, 208].map(a => -14 + (last + 14) * (a + 14) / 222), fat = [1.06, 1.1, 1, 1.07, .98, 1.03, .94, .82];
    sweep(b, J.map((a, k) => [...at(a, k === 0 ? 1.12 : k === 1 ? 1.08 : k === 3 ? 1.05 : 1), f * fat[k], f * fat[k]]), [1, 0, 0], tone, 7); b.geo(new T.SphereGeometry(f * 1.12, 7, 5), M(x, top + .006, -.007), tone(0, .06, 0));
  });
  // thumb: a thick base, then along the bar on the near side
  const t = ball ? [[-.016, top - .008, .066, .017, .015], [-.034, r * .75, .045, .0155, .014], [-.04, r * .3, .022, .0122, .0115], [-.04, -.004, .003, .0115, .0105], [-.036, -.014, -.012, .01, .0088]] : [[-.014, top - .006, .068, .018, .016], [-.034, r * .7, .05, .0165, .0155], [-.05, r * .1, .0395, .0135, .013], [-.065, -r * .12, .0355, .0128, .0118], [-.078, -r * .2, .0325, .0112, .01]];
  sweep(b, t.map(p => [s * p[0], ...p.slice(1)]), ball ? [0, 0, 1] : [0, 1, 0], tone, 8); const e = t[4]; if (!ball) b.geo(new T.SphereGeometry(.0072, 7, 5).scale(1, .9, .35), M(s * e[0], e[1] + .001, e[2] + .0085), rgb('#e3b796'));
  return b.build();
}
const limb = (rows, c, more) => { const b = new Buf(); b.geo(new T.LatheGeometry(rows.map(([y, r]) => new T.Vector2(r, y)), 12), M(0, 0, 0), rgb(c)); if (more) more(b); return b.build(); };
const box = (b, w, h, d, m, c) => b.geo(new T.BoxGeometry(w, h, d), m, rgb(c));
let parts;
// places of the gears: [left-right, front-back]
const SLOT = { 1: [-1, -1], 2: [-1, 1], 3: [0, -1], 4: [0, 1], 5: [1, -1], R: [1, 1], 0: [0, 0] }, HOLD = .78, LIMIT = 1.25;

export class Driver {
  // eye: place of the driver's eyes; col: { at, tilt, r } of the steering wheel, lever: knob of the gear stick, foot: where it comes out
  constructor(body, eye, col) {
    parts ||= {
      up: limb([[-.055, .006], [-.04, .034], [0, .058], [.06, .059], [.17, .054], [UPPER - .03, .052], [UPPER - .004, .0545], [UPPER + .002, .05], [UPPER - .01, .043]], SHIRT, b => b.geo(new T.SphereGeometry(.046, 10, 8), M(0, UPPER, 0), rgb(FLESH))),
      fore: limb([[-.03, .012], [-.015, .038], [.03, .0465], [.08, .046], [.16, .036], [FORE - .03, .0285], [FORE + .012, .0255], [FORE + .024, .012]], FLESH),
      watch: (() => { const b = new Buf(), y = FORE - .035; b.geo(new T.CylinderGeometry(.0305, .032, .022, 14, 1, true), M(0, y, 0), rgb('#3a2a20')); b.geo(new T.CylinderGeometry(.0185, .0185, .01, 16), M(0, y, .031, Math.PI / 2), rgb('#b9bec0')); b.geo(new T.CylinderGeometry(.0155, .0155, .011, 16), M(0, y, .0315, Math.PI / 2), rgb('#f2f3ef')); box(b, .002, .011, .002, M(0, y + .004, .0375), '#22262a'); box(b, .009, .002, .002, M(.004, y, .0375), '#22262a'); return b.build(); })(),
      grip: { '-1': hand(-1, .0205), 1: hand(1, .0205) }, open: { '-1': hand(-1, .034, true), 1: hand(1, .034, true) },
    };
    const l = { seed: .4, skin: FLESH, top: SHIRT, leg: '#2f3742', hair: '#2a1d15', h: 1 }; this.body = wear({ ...l, kind: 6 }, true); this.head = wear({ ...l, kind: 7 }, true); const y = eye[1] - 1.665 + .32 - .02;
    this.body.position.set(eye[0], y, eye[2] - .1); this.head.position.set(eye[0], y, eye[2] - .03); body.add(this.body, this.head); this.w = col; this.q0 = new T.Quaternion().setFromEuler(new T.Euler(col.tilt, 0, 0)); this.at = v3(...col.at); this.n = v3(0, 0, 1).applyQuaternion(this.q0);
    // the gear stick turns about its foot
    const k = v3(...col.lever).sub(v3(...col.foot)), L = k.length(), b = new Buf(); b.geo(new T.CylinderGeometry(.0085, .0115, L, 9), M(0, L / 2, 0), rgb('#9aa1a5')); b.geo(new T.CylinderGeometry(.013, .034, .05, 12), M(0, .02, 0), rgb('#17191b')); b.geo(new T.CylinderGeometry(.016, .0135, .02, 12), M(0, L - .036, 0), rgb('#3a3e41')); b.geo(new T.SphereGeometry(.0335, 14, 10).scale(1, 1.02, 1), M(0, L, 0), rgb('#16181a')); b.geo(new T.CylinderGeometry(.019, .019, .004, 14), M(0, L + .0325, 0), rgb('#c9cdcf'));
    const st = this.stick = new T.Mesh(b.build(), lam); st.position.set(...col.foot); st.userData.moves = st.userData.inside = true; body.add(st); if (col.beads) this.beads(st, L); this.len = L; this.lean = new T.Quaternion().setFromUnitVectors(UP, k.normalize()); this.slot = [0, 0]; this.knob = v3(); this.reach = 0; this.task = 0; this.place();
    this.arms = [-1, 1].map(s => { const g = new T.Group(), mk = q => { const m = new T.Mesh(q, lam); m.shared = true; m.userData.inside = true; g.add(m); return m; }, base = s < 0 ? 2.66 : .48, a = { s, g, up: mk(parts.up), fore: mk(parts.fore), hand: mk(parts.grip[s]), sh: v3(eye[0] + s * .185, y + 1.385 - .32, eye[2] - .12), base, grip: base, t: 1, from: 0, to: 0, el: null }; g.userData.moves = true; a.hand.userData.also = [parts.open[s]]; if (s < 0) a.fore.add(mk(parts.watch)); body.add(g); return a; });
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
  move(dt, to) { const p = this.slot, go = (i, v) => { p[i] += clamp(v - p[i], -dt * 13, dt * 13); }; if (Math.abs(p[0] - to[0]) > .02) { if (Math.abs(p[1]) > .02) go(1, 0); else { p[1] = 0; go(0, to[0]); } } else { p[0] = to[0]; go(1, to[1]); } this.place(); return p[0] === to[0] && Math.abs(p[1] - to[1]) < .01; }
  // turn: angle of the wheel, seen from the driver, left is +
  update(dt, turn, gear, cabin, lookAt = 0) {
    this.head.only = cabin; /* only the mirrors see it */ this.body.position.z = this.head.position.z + (cabin ? .03 : -.06); /* out of his own sight */ this.head.rotation.y += (clamp(turn * .16 + lookAt, -.6, .6) - this.head.rotation.y) * Math.min(1, dt * 5);
    // the faster the wheel turns, the quicker the hands change their hold
    this.haste = (this.haste || 0) + (Math.min(12, Math.abs(turn - (this.last ?? turn)) / Math.max(dt, .004)) - (this.haste || 0)) * Math.min(1, dt * 12); this.last = turn;
    const [lh, rh] = this.arms, to = SLOT[gear] || SLOT[0]; if (this.gear === undefined) { this.slot = [...to]; this.place(); this.gear = gear; } if (gear !== this.gear) { this.gear = gear; this.task = .07; }
    // the right hand: to the knob, move the stick, a moment there, back to the rim
    if (this.task > 0 && lh.t >= 1) this.reach = Math.min(1, this.reach + dt / .27); else if (this.task <= 0 && this.reach > 0) { if (this.reach === 1) rh.grip = rh.base - turn; this.reach = Math.max(0, this.reach - dt / .3); }
    if (this.reach === 1 && this.task > 0 && this.move(dt, to)) this.task -= dt;
    const e = v3(), t = v3(), p = v3(), d = v3(), X = v3(), Y = v3(), Z = v3(), z = this.n, m = new T.Matrix4(), q = new T.Quaternion();
    this.arms.forEach((a, i) => {
      const o = this.arms[1 - i], away = a.s > 0 && this.reach > 0;
      // hold the rim while it turns; when the arm is at its end, let go and take a fresh hold, one hand after the other
      let ang = a.grip + turn, lift = 0; const off = ang - a.base; if (Math.abs(off) > LIMIT) { ang = a.base + Math.sign(off) * LIMIT; if (a.t >= 1) a.grip = ang - turn; }
      if (a.t >= 1 && !away && Math.abs(off) > HOLD && o.t >= 1 && this.reach === 0) { a.t = 0; a.from = ang; a.to = a.base - Math.sign(off) * .42 - turn; }
      if (a.t < 1) { a.t = Math.min(1, a.t + dt / (.24 / (1 + this.haste * .22))); ang = a.from + (a.to + turn - a.from) * ease(a.t); lift = S(a.t * Math.PI) * .04; if (a.t >= 1) a.grip = a.to; }
      e.set(C(ang), S(ang), 0).applyQuaternion(this.q0); t.set(-S(ang), C(ang), 0).applyQuaternion(this.q0); p.copy(this.at).addScaledVector(e, this.w.r + lift * .5).addScaledVector(z, lift);
      // the hand rolls round the rim until the wrist points at the elbow
      if (!a.el) a.el = v3(a.sh.x + a.s * .08, a.sh.y - .27, a.sh.z - .1); d.copy(a.el).sub(p).normalize(); const f = clamp(Math.atan2(-d.dot(e), Math.max(.05, d.dot(z))), -.6, 1.25), g = clamp(Math.asin(clamp(d.dot(t), -1, 1)), -.45, .45);
      Y.copy(e).multiplyScalar(C(f)).addScaledVector(z, S(f)); Z.copy(e).multiplyScalar(-S(f)).addScaledVector(z, C(f)).multiplyScalar(C(g)).addScaledVector(t, S(g)); X.crossVectors(Y, Z); a.hand.quaternion.setFromRotationMatrix(m.makeBasis(X, Y, Z)); a.hand.position.copy(p);
      if (away) { const k = ease(this.reach); d.copy(a.el).sub(this.knob); d.y = clamp(d.y, .0, .1); d.normalize(); Z.copy(d); X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X); q.setFromRotationMatrix(m.makeBasis(X, Y, Z)); a.hand.quaternion.slerp(q, k); a.hand.position.lerp(d.copy(this.knob).addScaledVector(UP, S(k * Math.PI) * .07), k).addScaledVector(z, S(k * Math.PI) * .045); }
      const geo = a.t < .88 && a.t > .1 || away && this.reach > .12 ? parts.open[a.s] : parts.grip[a.s]; if (a.hand.geometry !== geo) a.hand.geometry = geo;
      // shoulder, elbow, wrist
      const wr = v3(...WRIST).applyQuaternion(a.hand.quaternion).add(a.hand.position); d.copy(wr).sub(a.sh); let L = d.length(); const max = (UPPER + FORE) * .975, lean = clamp(L - max, 0, .15), sh = a.sh.clone().addScaledVector(d, lean / L); L -= lean; d.copy(wr).sub(sh); const st = Math.max(1, L / max) /* the shoulder comes forward for what is far */, A = UPPER * st, B = FORE * st; d.divideScalar(L);
      const k = clamp((A * A + L * L - B * B) / (2 * A * L), -1, 1), pole = v3(a.s * .55, -1, .1); pole.addScaledVector(d, -pole.dot(d)).normalize(); a.el.copy(sh).addScaledVector(d, A * k).addScaledVector(pole, A * Math.sqrt(1 - k * k));
      const set = (o, f, t, sc) => { o.position.copy(f); o.scale.set(1, sc, 1); o.quaternion.setFromUnitVectors(UP, d.copy(t).sub(f).normalize()); }; set(a.up, sh, a.el, st); set(a.fore, a.el, wr, st);
    });
  }
  // the crowd draws body and head, so a picture of the vehicle alone is taken without him
  show(on) { for (const a of this.arms) a.g.visible = on; }
  free() { give(this.body); give(this.head); this.stick.geometry.dispose(); for (const a of this.arms) a.g.removeFromParent(); }
}
