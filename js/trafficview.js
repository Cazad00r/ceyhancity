// Draws cars and walkers. They share the herds (herd.js) of the parked cars, of the dark spots and of the lights, so a full street costs a few draw calls.
import * as T from '../vendor/three.module.min.js';
import { U } from './look.js';
import { Crowd } from './people.js';
import { LEVELS, COUNT, TRAILER, RIDER, GLASS, LAMPS } from './cars.js';
export { LEVELS };
import { Animals, LAMP } from './life.js';

const MAX = 60, tint = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), p = new T.Vector3(), one = new T.Vector3(1, 1, 1), big = new T.Vector3(), m2 = new T.Matrix4(), m3 = new T.Matrix4();
const SIDES = [-1, 1], ONE = [0], HEAD = new T.Color(5, 4.6, 3.8), TAIL = new T.Color(1.6, .08, .05), RAYS = [new T.Color(1.6, 2, 3), new T.Color(1.5, .12, .12)], WHITE = '#ffffff';
export const carMat = new T.MeshLambertMaterial({ vertexColors: true }); carMat.defines = { GLOSS: '.34' };

const HUES = new Map(), hue = c => { let t = HUES.get(c); if (!t) HUES.set(c, t = new T.Color(c)); return t; };   // a colour's name is read once, not for every car in every frame
export class TrafficView {
  constructor(scene, city) {
    this.city = city; const l = this.lamp = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial(), MAX * 4); l.frustumCulled = false; l.count = 0; l.setColorAt(0, tint.set(WHITE)); scene.add(l); this.crowd = new Crowd(scene, 60); this.wild = city.wild = new Animals(COUNT);
  }
  set(i, mat, c) { const n = i.count; if (n >= i.instanceMatrix.count) return; i.setMatrixAt(n, mat); if (c) i.setColorAt(n, hue(c)); i.count = n + 1; }
  update(tr, blink) {
    const { cars, spots, pools, bulbs } = this.city, K = cars.kinds, wet = U.uWet.value > .02, streak = (x, y, z, col) => { p.set(x, y, z).applyMatrix4(m); const id = bulbs.put(LAMP.streak, m3.makeScale(.5, p.y * 1.3, .5).setPosition(p.x, 0, p.z).elements); if (id >= 0) bulbs.extra(id, 3, col.r, col.g, col.b, 1); }, l = this.lamp, night = U.uNight.value > .3, eye = this.crowd.eye; l.count = 0; cars.begin(); spots.begin(); pools.begin(); bulbs.begin();
    for (const c of tr.cars) {
      const two = c.kind === 8 || c.kind === 9, d = (c.x - eye.x) ** 2 + (c.z - eye.z) ** 2, lv = (d < 484 ? 0 : d < 3600 ? 1 : 2) * K, show = k => { const id = cars.put(lv + k, m.elements); if (id >= 0) { const t = hue(c.color); cars.extra(id, 3, t.r, t.g, t.b, 1); } };
      const cart = TRAILER[c.kind]; if (cart) {   // the trailer follows its hitch
        const hx = c.x + c.fx * .25, hz = c.z + c.fz * .25, t = c.cart ||= { x: 1e9, z: 0 }; let dx = hx - t.x, dz = hz - t.z, l = Math.hypot(dx, dz); if (l > 6 || l < .1) { dx = c.fx; dz = c.fz; l = 1; } dx /= l; dz /= l; t.x = hx - dx * 2.6; t.z = hz - dz * 2.6;
        e.set(c.pitch || 0, Math.atan2(-dx, -dz), 0); m.compose(p.set(t.x, c.y + .01, t.z), q.setFromEuler(e), one); show(cart); if (c.y < 1) spots.put(0, m3.multiplyMatrices(m, m2.makeScale(1.2, 1, 1.9).setPosition(0, .03, 0)).elements);
      }
      e.set((c.pitch || 0) + c.nod, c.yaw, two ? Math.max(-.3, Math.min(.3, c.lean * -6)) : c.lean); m.compose(p.set(c.x, c.y + .01, c.z), q.setFromEuler(e), one); show(c.kind); if (RIDER[c.kind]) show(RIDER[c.kind]); else if (!lv && GLASS[c.kind]) show(GLASS[c.kind]);
      if (c.y < 1) spots.put(0, m3.multiplyMatrices(m, m2.makeScale(two ? .42 : c.wide > 1.1 ? 1.6 : 1.25, 1, cart ? 2.1 : c.len * .62).setPosition(0, .03, cart ? -2 : 0)).elements);
      const P = LAMPS[c.kind]; if (!P) continue; const L = c.len / 2, B = cart ? 0 : L, pair = P.x ? SIDES : ONE, lamp = (x, y, z, w, h, col, front) => { m2.compose(p.set(x, y, z), q.setFromEuler(e.set(0, front ? Math.PI : 0, 0)), big.set(w * P.w, h, 1)); this.set(l, m3.multiplyMatrices(m, m2), col); };
      if (night) for (const s of pair) { lamp(s * P.x, P.y, -L - .05, .3, .14, HEAD, true); if (!c.stop && B) lamp(s * P.tx, P.t, L + .05, .26, .12, TAIL); pools.put(0, m3.multiplyMatrices(m, m2.makeScale(1.7, 1, 5.5).setPosition(s * .7, .06, -L - 5.5)).elements); }
      if (night && wet) for (const s of pair) { streak(s * P.x, P.y, -L - .1, RAYS[0]); if (B) streak(s * P.tx, P.t, L + .1, RAYS[1]); }
      if (!B) continue; if (c.stop) for (const s of pair) lamp(s * P.tx, P.t, L + .05, .28, .13, '#ff3422'); if (!two && blink && (c.halt > 0 || c.turn)) for (const s of SIDES) if (c.halt > 0 || c.turn === s) { lamp(s * (P.tx + .16), P.t - .1, L + .06, .13, .13, '#ffa51f'); lamp(s * (P.x + .2), P.y - .08, -L - .06, .13, .13, '#ffa51f', true); }
    }
    this.crowd.begin();
    for (const w of tr.walkers) {
      const h = this.crowd.look(w).h, k = w.swing; e.set(0, w.yaw, 0); m.compose(p.set(w.x, .02, w.z), q.setFromEuler(e), big.setScalar(h));
      spots.put(0, m3.multiplyMatrices(m, m2.makeScale(.42, 1, .42)).elements); this.crowd.add(w, m, w.phase, k);
      const small = this.crowd.child(w); if (small) { const o = .46 * w.side, a = -Math.sin(w.yaw), b = -Math.cos(w.yaw); m.compose(p.set(w.x - b * o - a * .12, .02, w.z + a * o - b * .12), q, big.setScalar(small.h)); this.crowd.lead(w, small, m); }
    }
    this.wild.update(cars, spots, eye, this.bus); this.crowd.end(); cars.finish(); spots.finish(); pools.finish(); bulbs.finish(); l.visible = l.count > 0; if (l.visible) for (const [a, n] of [[l.instanceMatrix, 16], [l.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, l.count * n); a.needsUpdate = true; }
  }
}
