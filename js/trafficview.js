// Draws cars and walkers. They share the herds (herd.js) of the parked cars, of the dark spots and of the lights, so a full street costs a few draw calls.
import * as T from '../vendor/three.module.min.js';
import { Buf, rgb } from './buf.js';
import { W } from './world.js';
import { U } from './look.js';
import { Crowd } from './people.js';
import { OWN } from './herd.js';
import { Animals, LAMP } from './life.js';

const MAX = 60, tint = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), p = new T.Vector3(), one = new T.Vector3(1, 1, 1), big = new T.Vector3(), m2 = new T.Matrix4(), m3 = new T.Matrix4();
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), one);
const HEAD = new T.Color(5, 4.6, 3.8), TAIL = new T.Color(1.6, .08, .05), RAYS = [new T.Color(1.6, 2, 3), new T.Color(1.5, .12, .12)], WHITE = '#ffffff', GLASS = '#1e2930', DARK = '#1d1f21';
// paint takes the colour of the car, everything else keeps its own
const own = (c, f = 1) => rgb(c).map(v => v * f + OWN);
// solid between two rectangles: z0..z1 by half width w at the bottom, Z0..Z1 by w2 at the top
function frustum(b, y0, y1, w, z0, z1, w2, Z0, Z1, col) {
  const c = rgb(col), L = [[-w, y0, z1], [w, y0, z1], [w, y0, z0], [-w, y0, z0]], U = [[-w2, y1, Z1], [w2, y1, Z1], [w2, y1, Z0], [-w2, y1, Z0]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.quad(L[i], L[j], U[j], U[i], c); } b.quad(...U, c);
}
let far = false;   // cars far away have simple wheels
const wheels = (b, x, zs, r = .32, w = .11) => {
  if (far) { for (const z of zs) b.geo(new T.CylinderGeometry(r, r, (x + w) * 2, 7), at(0, r, z, 0, 0, Math.PI / 2), own(DARK)); return; }
  for (const z of zs) for (const s of [-1, 1]) {
    b.geo(new T.CylinderGeometry(r, r, w * 2, 14, 1, true), at(s * x, r, z, 0, 0, Math.PI / 2), own(DARK)); b.geo(new T.CircleGeometry(r, 14), at(s * (x + w), r, z, 0, s * Math.PI / 2), own('#26282b'));
    const o = s * (x + w + .008), n = 10, R = r * .64, a = i => i / n * 6.2832, hub = [o + s * .012, r, z]; for (let i = 0; i < n; i++) { const A = [o, r + Math.sin(a(i)) * R, z + Math.cos(a(i)) * R], B = [o, r + Math.sin(a(i + 1)) * R, z + Math.cos(a(i + 1)) * R], c = own(i % 2 ? '#55595d' : '#c9cdd0'); s > 0 ? b.quad(hub, B, A, hub, c) : b.quad(hub, A, B, hub, c); }
  }
};
// the painted body: one smooth skin over cross sections [z, y and half width of the sill, of the waist, of the upper edge], front first
function shell(b, S) {
  if (far) S = S.filter((q, i) => i === 0 || i === S.length - 1 || i % 2); const v = [], t = [], c = [], low = [.34, .34, .35], one = [1, 1, 1], n = 7, g = new T.BufferGeometry();
  for (const [z, y0, w0, y1, w1, y2, w2] of S) for (const [x, y, k] of [[-w0, y0, low], [-w1, y1, one], [-w2, y2, one], [0, y2 + .025, one], [w2, y2, one], [w1, y1, one], [w0, y0, low]]) { v.push(x, y, z); c.push(k); }
  for (let r = 1; r < S.length; r++) for (let i = 1; i < n; i++) { const A = (r - 1) * n + i - 1, B = A + 1, C = A + n, D = B + n; t.push(A, C, B, B, C, D); }
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(t); g.computeVertexNormals(); const N = g.attributes.normal, k0 = b.p.length / 3; for (let i = 0; i < c.length; i++) b.v(v[i * 3], v[i * 3 + 1], v[i * 3 + 2], N.getX(i), N.getY(i), N.getZ(i), 0, 0, c[i]); for (const i of t) b.i.push(k0 + i);
  { const a = S[0], e = S[S.length - 1], w = a[2] + .08, d = own(DARK); b.quad([-w, .62, a[0] + .1], [w, .62, a[0] + .1], [w, .62, e[0] - .1], [-w, .62, e[0] - .1], d); }   // the floor, for the shadow: without it the sun shines through onto the street, and lower down it is lost in the tolerance of the shadow picture
  for (const [r, f] of [[0, -1], [S.length - 1, 1]]) { const P = i => v.slice((r * n + i) * 3, (r * n + i) * 3 + 3), C = i => c[i], q = (i, j, k, l) => f < 0 ? b.quad(P(l), P(k), P(j), P(i), [C(l), C(k), C(j), C(i)]) : b.quad(P(i), P(j), P(k), P(l), [C(i), C(j), C(k), C(l)]); q(0, 6, 5, 1); q(1, 5, 4, 2); }
}
// cabin: painted posts and roof, and panes that lie on them. lo and hi: [z front, z back, half width, y front, y back]; cuts: where the side panes begin and end, 0..1
function cabin(b, lo, hi, cuts, back = true) {
  const P = (q, x, e) => [x * q[2], e ? q[4] : q[3], e ? q[1] : q[0]], L = [P(lo, -1, 0), P(lo, 1, 0), P(lo, 1, 1), P(lo, -1, 1)], U = [P(hi, -1, 0), P(hi, 1, 0), P(hi, 1, 1), P(hi, -1, 1)], white = rgb(WHITE), glass = own(GLASS), top = own('#3d4f5a');
  const pane = (A, B, C, D, u0, u1, v0, v1) => { const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t), at = (u, w) => mix(mix(A, B, u), mix(D, C, u), w), n = new T.Vector3(...B).sub(new T.Vector3(...A)).cross(new T.Vector3(...D).sub(new T.Vector3(...A))).normalize().multiplyScalar(.012), o = p => [p[0] + n.x, p[1] + n.y, p[2] + n.z]; b.quad(o(at(u0, v0)), o(at(u1, v0)), o(at(u1, v1)), o(at(u0, v1)), [glass, glass, top, top]); };
  const F = [[L[1], L[0], U[0], U[1]], [L[3], L[2], U[2], U[3]], [L[0], L[3], U[3], U[0]], [L[2], L[1], U[1], U[2]]]; for (const f of F) b.quad(...f, white);
  pane(...F[0], .06, .94, .04, .95); if (back) pane(...F[1], .08, .92, .14, .93); for (const [u0, u1] of cuts) { pane(...F[2], u0, u1, .1, .93); pane(...F[3], 1 - u1, 1 - u0, .1, .93); }
  // the roof is a little round
  const r = .05, I = U.map(([x, y, z], i) => [x * .82, y + r, z + (i < 2 ? .14 : -.12)]); b.quad(I[3], I[2], I[1], I[0], white); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.quad(U[j], U[i], I[i], I[j], white); }
}
// what sits on the nose and the tail: lamps, grille, bumper openings, plates, mirrors
function trim(b, x, z0, z1, yh, yt, m) {
  const Q = (X, y, w, h, z, f, c) => { const a = [X - w, y - h, z], d = [X + w, y - h, z], e = [X + w, y + h, z], g = [X - w, y + h, z]; f < 0 ? b.quad(d, a, g, e, own(c)) : b.quad(a, d, e, g, own(c)); }, f = z0 - .012, r = z1 + .012;
  for (const s of [-1, 1]) { Q(s * x, yh, .17, .065, f, -1, '#f4f1e4'); Q(s * (x + .02), yt, .15, .085, r, 1, '#a3201c'); if (!far) { Q(s * (x - .1), yt - .005, .045, .06, r + .004, 1, '#e9d9cf'); b.geo(new T.BoxGeometry(.16, .11, .07), at(s * m[0], m[1], m[2]), rgb('#dddddd')); } }
  Q(0, yh - .01, x - .24, .045, f, -1, '#24272a'); Q(0, yh - .27, x + .02, .06, f, -1, '#1c1e20'); Q(0, yh - .165, .25, .055, f - .006, -1, '#eeeeea'); Q(0, yt - .02, .25, .055, r, 1, '#eeeeea'); Q(0, yt - .36, x + .05, .05, r, 1, '#2a2c2e');
}
const arches = (b, x, zs, r) => { if (!far) for (const z of zs) for (const s of [-1, 1]) b.geo(new T.CircleGeometry(r, 12, -.22, Math.PI + .44), at(s * x, .33, z, 0, s * Math.PI / 2), own('#17181a')); };
function carGeo(k) {
  const b = new Buf();
  if (k === 0 || k === 3) {
    shell(b, [[-2.2, .32, .7, .5, .75, .71, .66], [-2.08, .24, .8, .52, .845, .765, .74], [-1.6, .22, .84, .58, .88, .82, .78], [-.85, .22, .85, .6, .885, .9, .8], [1.3, .22, .85, .64, .885, .94, .8], [1.85, .23, .84, .66, .88, .95, .78], [2.1, .26, .8, .64, .85, .93, .74], [2.2, .34, .72, .6, .78, .87, .68]]);
    cabin(b, [-.98, 1.62, .765, .87, .93], [-.22, .92, .6, 1.37, 1.37], [[.13, .47], [.52, .84]]); trim(b, .56, -2.2, 2.2, .635, .76, [.93, .95, -.62]); arches(b, .876, [-1.35, 1.35], .385); wheels(b, .8, [-1.35, 1.35]);
    if (k === 3) { b.geo(new T.BoxGeometry(.56, .15, .2), at(0, 1.5, .2), own('#fff3c0')); b.geo(new T.BoxGeometry(.6, .035, .24), at(0, 1.435, .2), own(DARK)); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const z = -.75 + i * .24, q = [[s * .893, .6, z], [s * .893, .6, z + .12], [s * .886, .68, z + .12], [s * .886, .68, z]]; b.quad(...(s > 0 ? q.reverse() : q), own('#1d1f21')); } }
  }
  if (k === 1) {
    shell(b, [[-1.95, .32, .68, .5, .73, .73, .64], [-1.83, .24, .78, .53, .825, .79, .72], [-1.4, .22, .82, .6, .86, .86, .76], [-.75, .22, .83, .62, .865, .95, .78], [1.1, .22, .83, .66, .865, .98, .78], [1.65, .24, .82, .68, .86, .99, .76], [1.88, .28, .78, .66, .83, .97, .73], [1.95, .34, .72, .62, .78, .9, .69]]);
    cabin(b, [-.95, 1.84, .745, .9, .97], [-.2, 1.42, .6, 1.44, 1.42], [[.12, .45], [.5, .84]]); trim(b, .54, -1.95, 1.95, .65, .8, [.91, 1, -.56]); arches(b, .856, [-1.2, 1.25], .385); wheels(b, .78, [-1.2, 1.25]);
  }
  if (k === 2) {
    shell(b, [[-2.45, .34, .78, .6, .83, .88, .74], [-2.34, .27, .9, .62, .935, .98, .84], [-1.9, .26, .93, .68, .965, 1.1, .9], [-1.2, .26, .94, .7, .97, 1.14, .92], [1.6, .26, .94, .7, .97, 1.14, .92], [2.3, .27, .93, .7, .965, 1.14, .91], [2.48, .32, .88, .68, .93, 1.1, .88]]);
    cabin(b, [-1.95, 2.46, .9, 1.08, 1.1], [-1.05, 2.38, .8, 1.9, 1.9], [[.11, .34], [.39, .64]]); trim(b, .66, -2.45, 2.48, .78, .9, [1.04, 1.22, -1.42]); arches(b, .958, [-1.55, 1.6], .42); wheels(b, .87, [-1.55, 1.6], .35);
  }
  if (k === 4) { frustum(b, .6, 1.3, .36, -1.7, .2, .33, -1.65, .2, WHITE); frustum(b, .5, 1.05, .5, .1, 1.3, .55, .1, 1.3, '#44484a'); b.geo(new T.CylinderGeometry(.05, .05, .9, 6), at(.25, 1.7, -1.1), own(DARK)); for (const s of [-1, 1]) { b.geo(new T.CylinderGeometry(.75, .75, .36, 16), at(s * .8, .75, .85, 0, 0, Math.PI / 2), own(DARK)); b.geo(new T.CylinderGeometry(.42, .42, .38, 10), at(s * .8, .75, .85, 0, 0, Math.PI / 2), own('#e0c04a')); b.geo(new T.BoxGeometry(.32, .06, 1.1), at(s * .8, 1.55, .85), rgb(WHITE)); b.geo(new T.BoxGeometry(.05, 1, .05), at(s * .5, 1.8, 1.35), own(DARK)); b.geo(new T.BoxGeometry(.05, 1.1, .05), at(s * .5, 1.75, .15), own(DARK)); } b.geo(new T.BoxGeometry(1.2, .06, 1.45), at(0, 2.32, .75), rgb(WHITE)); wheels(b, .62, [-1.25], .4); b.geo(new T.CapsuleGeometry(.2, .4, 3, 8), at(0, 1.55, .9), own('#5b6b7a')); b.geo(new T.SphereGeometry(.13, 8, 6), at(0, 2.03, .88), own('#d0a07c')); }
  return b.build();
}
export const CAR_GEO = [0, 1, 2, 3, 4].map(k => { let g; return () => g ||= carGeo(k); });
export const CAR_FAR = [0, 1, 2].map(k => { let g; return () => { if (!g) { far = true; g = carGeo(k); far = false; } return g; }; });
export const carMat = new T.MeshLambertMaterial({ vertexColors: true }); carMat.defines = { GLOSS: '.34' };

export class TrafficView {
  constructor(scene, city) {
    this.city = city; const l = this.lamp = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial(), MAX * 4); l.frustumCulled = false; l.count = 0; l.setColorAt(0, tint.set(WHITE)); scene.add(l); this.crowd = new Crowd(scene, 60); this.wild = city.wild = new Animals(CAR_GEO.length);
  }
  set(i, mat, c) { const n = i.count; if (n >= i.instanceMatrix.count) return; i.setMatrixAt(n, mat); if (c) i.setColorAt(n, tint.set(c)); i.count = n + 1; }
  update(tr, blink) {
    const { cars, spots, pools, bulbs } = this.city, K = cars.kinds, wet = U.uWet.value > .02, streak = (x, y, z, col) => { p.set(x, y, z).applyMatrix4(m); const id = bulbs.put(LAMP.streak, m3.makeScale(.5, p.y * 1.3, .5).setPosition(p.x, 0, p.z).elements); if (id >= 0) bulbs.extra(id, 3, col.r, col.g, col.b, 1); }, l = this.lamp, night = U.uNight.value > .3, eye = this.crowd.eye; l.count = 0; cars.begin(); spots.begin(); pools.begin(); bulbs.begin();
    for (const c of tr.cars) {
      e.set((c.pitch || 0) + c.nod, c.yaw, c.lean); m.compose(p.set(c.x, c.y + .01, c.z), q.setFromEuler(e), one); const id = cars.put(((c.x - eye.x) ** 2 + (c.z - eye.z) ** 2 < 3600 ? 0 : K) + c.kind, m.elements); if (id >= 0) { tint.set(c.color); cars.extra(id, 3, tint.r, tint.g, tint.b, 1); } if (c.kind === 4) continue;
      if (c.y < 1) spots.put(0, m3.multiplyMatrices(m, m2.makeScale(1.25, 1, c.len * .62).setPosition(0, .03, 0)).elements);
      const L = c.len / 2, lamp = (x, y, z, w, h, col, front) => { m2.compose(p.set(x, y, z), q.setFromEuler(e.set(0, front ? Math.PI : 0, 0)), big.set(w, h, 1)); this.set(l, m3.multiplyMatrices(m, m2), col); }, X = c.kind === 2 ? .7 : .6, Y = c.kind === 2 ? .86 : c.kind === 1 ? .76 : .72;
      if (night) for (const s of [-1, 1]) { lamp(s * X, Y, -L - .05, .3, .14, HEAD, true); if (!c.stop) lamp(s * X, Y, L + .05, .26, .12, TAIL); pools.put(0, m3.multiplyMatrices(m, m2.makeScale(1.7, 1, 5.5).setPosition(s * .7, .06, -L - 5.5)).elements); }
      if (night && wet) for (const s of [-1, 1]) { streak(s * X, Y, -L - .1, RAYS[0]); streak(s * X, Y, L + .1, RAYS[1]); }
      if (c.stop) for (const s of [-1, 1]) lamp(s * X, Y, L + .05, .28, .13, '#ff3422'); if (blink && (c.halt > 0 || c.turn)) for (const s of [-1, 1]) if (c.halt > 0 || c.turn === s) { lamp(s * (X + .2), Y - .1, L + .06, .13, .13, '#ffa51f'); lamp(s * (X + .2), Y - .1, -L - .06, .13, .13, '#ffa51f', true); }
    }
    this.crowd.begin();
    for (const w of tr.walkers) {
      const h = this.crowd.look(w).h, k = w.swing; e.set(0, w.yaw, 0); m.compose(p.set(w.x, .02, w.z), q.setFromEuler(e), big.setScalar(h));
      spots.put(0, m3.multiplyMatrices(m, m2.makeScale(.42, 1, .42)).elements); this.crowd.add(w, m, w.phase, k);
    }
    this.wild.update(cars, spots, eye, this.bus); this.crowd.end(); cars.finish(); spots.finish(); pools.finish(); bulbs.finish(); l.visible = l.count > 0; if (l.visible) for (const [a, n] of [[l.instanceMatrix, 16], [l.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, l.count * n); a.needsUpdate = true; }
  }
}
