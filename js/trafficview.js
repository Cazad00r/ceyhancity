// Draws cars and walkers. Each part is one instanced mesh, so a full street costs only a few draw calls.
import * as T from '../vendor/three.module.min.js';
import { Buf, rgb } from './buf.js';
import { W } from './world.js';
import { blob, pool, U } from './look.js';

const MAX = 60, tint = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), p = new T.Vector3(), one = new T.Vector3(1, 1, 1), m2 = new T.Matrix4(), m3 = new T.Matrix4();
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), one);
const HEAD = new T.Color(5, 4.6, 3.8), TAIL = new T.Color(1.6, .08, .05), WHITE = '#ffffff', GLASS = '#39444c', DARK = '#1d1f21';
// solid between two rectangles: z0..z1 by half width w at the bottom, Z0..Z1 by w2 at the top
function frustum(b, y0, y1, w, z0, z1, w2, Z0, Z1, col) {
  const c = rgb(col), L = [[-w, y0, z1], [w, y0, z1], [w, y0, z0], [-w, y0, z0]], U = [[-w2, y1, Z1], [w2, y1, Z1], [w2, y1, Z0], [-w2, y1, Z0]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.quad(L[i], L[j], U[j], U[i], c); } b.quad(...U, c);
}
const wheels = (b, x, zs, r = .32) => { for (const z of zs) for (const s of [-1, 1]) { b.geo(new T.CylinderGeometry(r, r, .22, 12), at(s * x, r, z, 0, 0, Math.PI / 2), rgb(DARK)); b.geo(new T.CylinderGeometry(r * .58, r * .58, .24, 8), at(s * x, r, z, 0, 0, Math.PI / 2), rgb('#b9bdbf')); } };
const lamps = (b, x, y, z0, z1) => { for (const s of [-1, 1]) { b.geo(new T.BoxGeometry(.34, .13, .05), at(s * x, y, z0), rgb('#f2efe0')); b.geo(new T.BoxGeometry(.3, .15, .05), at(s * x, y + .04, z1), rgb('#8d1a17')); } for (const z of [z0, z1]) b.geo(new T.BoxGeometry(.52, .12, .04), at(0, y - .2, z), rgb('#eeeeea')); };
function carGeo(k) {
  const b = new Buf();
  if (k === 0 || k === 3) { frustum(b, .24, .62, .86, -2.16, 2.18, .88, -2.2, 2.2, WHITE); frustum(b, .62, .92, .88, -2.2, 2.2, .8, -2.02, 2.1, WHITE); frustum(b, .9, 1.36, .79, -1.15, 1.5, .62, -.42, .92, GLASS); frustum(b, 1.35, 1.42, .64, -.46, .96, .58, -.38, .88, WHITE); lamps(b, .6, .68, -2.17, 2.19); wheels(b, .8, [-1.35, 1.35]); if (k === 3) b.geo(new T.BoxGeometry(.52, .16, .2), at(0, 1.5, .2), rgb('#fff3c0')); }
  if (k === 1) { frustum(b, .24, .64, .84, -1.9, 1.94, .86, -1.95, 1.95, WHITE); frustum(b, .64, .95, .86, -1.95, 1.95, .8, -1.72, 1.93, WHITE); frustum(b, .93, 1.42, .79, -.95, 1.86, .64, -.25, 1.58, GLASS); frustum(b, 1.41, 1.48, .66, -.3, 1.62, .6, -.2, 1.52, WHITE); lamps(b, .58, .72, -1.92, 1.94); wheels(b, .78, [-1.2, 1.25]); }
  if (k === 2) { frustum(b, .28, 1.05, .94, -2.48, 2.48, .96, -2.35, 2.5, WHITE); frustum(b, 1.05, 1.95, .95, -1.85, 2.5, .84, -1.05, 2.42, WHITE); frustum(b, 1.12, 1.72, .965, -1.72, -.35, .88, -1.2, -.35, GLASS); frustum(b, 1.1, 1.78, .8, -1.9, -1, .74, -1.28, -1, GLASS); lamps(b, .7, .82, -2.45, 2.5); wheels(b, .86, [-1.55, 1.6], .35); }
  if (k === 4) { frustum(b, .6, 1.3, .36, -1.7, .2, .33, -1.65, .2, WHITE); frustum(b, .5, 1.05, .5, .1, 1.3, .55, .1, 1.3, '#44484a'); b.geo(new T.CylinderGeometry(.05, .05, .9, 6), at(.25, 1.7, -1.1), rgb(DARK)); for (const s of [-1, 1]) { b.geo(new T.CylinderGeometry(.75, .75, .36, 16), at(s * .8, .75, .85, 0, 0, Math.PI / 2), rgb(DARK)); b.geo(new T.CylinderGeometry(.42, .42, .38, 10), at(s * .8, .75, .85, 0, 0, Math.PI / 2), rgb('#e0c04a')); b.geo(new T.BoxGeometry(.32, .06, 1.1), at(s * .8, 1.55, .85), rgb(WHITE)); b.geo(new T.BoxGeometry(.05, 1, .05), at(s * .5, 1.8, 1.35), rgb(DARK)); b.geo(new T.BoxGeometry(.05, 1.1, .05), at(s * .5, 1.75, .15), rgb(DARK)); } b.geo(new T.BoxGeometry(1.2, .06, 1.45), at(0, 2.32, .75), rgb(WHITE)); wheels(b, .62, [-1.25], .4); b.geo(new T.CapsuleGeometry(.2, .4, 3, 8), at(0, 1.55, .9), rgb('#5b6b7a')); b.geo(new T.SphereGeometry(.13, 8, 6), at(0, 2.03, .88), rgb('#d0a07c')); }
  return b.build();
}
export const CAR_GEO = [0, 1, 2, 3, 4].map(k => { let g; return () => g ||= carGeo(k); });
export const carMat = new T.MeshLambertMaterial({ vertexColors: true });

export class TrafficView {
  constructor(scene) {
    const inst = (g, n, mat = carMat, color = true) => { const i = new T.InstancedMesh(g, mat, n); i.frustumCulled = false; i.castShadow = true; i.count = 0; if (color) i.setColorAt(0, tint.set(WHITE)); scene.add(i); return i; };
    this.cars = CAR_GEO.map(g => inst(g(), MAX)); const lamp = new T.PlaneGeometry(1, 1); this.lamp = inst(lamp, MAX * 4, new T.MeshBasicMaterial(), true); this.lamp.castShadow = false;
    const mk = f => { const b = new Buf(); f(b); return b.build(); }, w = rgb(WHITE), skin = rgb('#d3a27c'), s = (r, a, b2) => new T.SphereGeometry(r, a, b2), N = 60;
    // body parts hang from their joint, so that legs and arms can swing
    this.torso = inst(mk(b => { b.geo(new T.CapsuleGeometry(.185, .36, 3, 9), at(0, 1.17, 0), w); b.geo(s(.1, 7, 5), at(-.2, 1.38, 0), w); b.geo(s(.1, 7, 5), at(.2, 1.38, 0), w); }), N);
    const face = b => { b.geo(s(.115, 10, 8), at(0, 1.64, -.01), skin); b.geo(new T.CylinderGeometry(.055, .06, .12, 7), at(0, 1.5, 0), skin); };
    this.heads = ['#2a211b', '#8b8884'].map(h => inst(mk(b => { face(b); b.geo(new T.SphereGeometry(.126, 10, 6, 0, 6.3, 0, 1.5), at(0, 1.655, .02, .35), rgb(h)); }), N)); this.scarf = inst(mk(b => { face(b); }), N); this.cloth = inst(mk(b => { b.geo(new T.SphereGeometry(.148, 10, 8, 0, 6.3, 0, 2.1), at(0, 1.645, .03, .45), w); b.geo(new T.ConeGeometry(.2, .22, 9, 1, true), at(0, 1.48, .02), w); }), N);
    this.leg = inst(mk(b => { b.geo(new T.CapsuleGeometry(.082, .66, 2, 7), at(0, -.42, 0), w); b.geo(new T.BoxGeometry(.1, .08, .25), at(0, -.83, -.04), rgb('#4a4643')); }), N * 2); this.arm = inst(mk(b => { b.geo(new T.CapsuleGeometry(.053, .46, 2, 6), at(0, -.26, 0), w); b.geo(s(.055, 6, 5), at(0, -.57, 0), skin); }), N * 2);
    this.blobs = blob(MAX + N); this.blobs.frustumCulled = false; this.blobs.count = 0; this.beams = pool(MAX * 2); this.beams.frustumCulled = false; this.beams.count = 0; scene.add(this.blobs, this.beams); this.zebra(scene);
  }
  zebra(scene) {
    const b = new Buf(), c = rgb('#eceae2'); for (const z of W.zebras) for (let o = -z.w / 2 + .5; o < z.w / 2 - .3; o += 1) { const P = (u, v) => [z.x + z.dx * u - z.dz * v, 0, z.z + z.dz * u + z.dx * v]; b.quad(P(-1.6, o), P(-1.6, o + .5), P(1.6, o + .5), P(1.6, o), c); }
    const me = new T.Mesh(b.build(), new T.MeshLambertMaterial({ vertexColors: true, depthTest: false, depthWrite: false })); me.renderOrder = -87; me.receiveShadow = true; scene.add(me);
  }
  set(i, mat, c) { const n = i.count; if (n >= i.instanceMatrix.count) return; i.setMatrixAt(n, mat); if (c) i.setColorAt(n, tint.set(c)); i.count = n + 1; }
  update(tr, blink) {
    const all = [...this.cars, this.lamp, this.torso, ...this.heads, this.scarf, this.cloth, this.leg, this.arm, this.blobs, this.beams], night = U.uNight.value > .3; for (const i of all) i.count = 0;
    for (const c of tr.cars) {
      e.set(c.pitch || 0, c.yaw, 0); m.compose(p.set(c.x, c.y + .01, c.z), q.setFromEuler(e), one); this.set(this.cars[c.kind], m, c.color); if (c.kind === 4) continue;
      if (c.y < 1) this.set(this.blobs, m3.multiplyMatrices(m, m2.makeScale(1.25, 1, c.len * .62).setPosition(0, .03, 0)));
      const L = c.len / 2, lamp = (x, y, z, w, h, col, front) => { m2.compose(p.set(x, y, z), q.setFromEuler(e.set(0, front ? Math.PI : 0, 0)), new T.Vector3(w, h, 1)); this.set(this.lamp, m3.multiplyMatrices(m, m2), col); }, X = c.kind === 2 ? .7 : .6, Y = c.kind === 2 ? .86 : c.kind === 1 ? .76 : .72;
      if (night) for (const s of [-1, 1]) { lamp(s * X, Y, -L - .05, .3, .14, HEAD, true); if (!(c.a < -.8 || c.v < .2)) lamp(s * X, Y, L + .05, .26, .12, TAIL); this.set(this.beams, m3.multiplyMatrices(m, m2.makeScale(1.7, 1, 5.5).setPosition(s * .7, .06, -L - 5.5))); }
      if (c.a < -.8 || c.v < .2) for (const s of [-1, 1]) lamp(s * X, Y, L + .05, .28, .13, '#ff3422'); if (blink && (c.halt > 0 || c.turn)) for (const s of [-1, 1]) if (c.halt > 0 || c.turn === s) { lamp(s * (X + .2), Y - .1, L + .06, .13, .13, '#ffa51f'); lamp(s * (X + .2), Y - .1, -L - .06, .13, .13, '#ffa51f', true); }
    }
    const TOP = ['#7a2f35', '#33506e', '#e4dfd2', '#4c6b4a', '#3a3f45', '#b98a3e', '#8596a3', '#6a4a72'], LEG = ['#3a4049', '#55677f', '#6b5b4a', '#2c3035'];
    for (const w of tr.walkers) {
      const top = TOP[Math.floor(w.seed * 8)], leg = LEG[Math.floor(w.seed * 97 % 4)], h = .92 + (w.seed * 31 % 1) * .14, k = Math.min(1, w.v), sw = Math.sin(w.phase) * .52 * k; e.set(0, Math.atan2(-w.fx, -w.fz), 0); m.compose(p.set(w.x, .03 + Math.abs(Math.cos(w.phase)) * .035 * k, w.z), q.setFromEuler(e), new T.Vector3(h, h, h));
      this.set(this.blobs, m3.multiplyMatrices(m, m2.makeScale(.42, 1, .42))); this.set(this.torso, m, top); const r = w.seed * 53 % 1; if (r < .3) { this.set(this.scarf, m); this.set(this.cloth, m, TOP[Math.floor(w.seed * 71 % 8)]); } else this.set(this.heads[r > .82 ? 1 : 0], m);
      for (const s of [-1, 1]) { m2.compose(p.set(s * .1, .9, 0), q.setFromEuler(e.set(s * sw, 0, 0)), one); this.set(this.leg, m3.multiplyMatrices(m, m2), leg); m2.compose(p.set(s * .25, 1.4, 0), q.setFromEuler(e.set(-s * sw * .8, 0, s * .07)), one); this.set(this.arm, m3.multiplyMatrices(m, m2), top); }
    }
    for (const i of all) { i.visible = i.count > 0; i.instanceMatrix.needsUpdate = true; if (i.instanceColor) i.instanceColor.needsUpdate = true; }
  }
}
