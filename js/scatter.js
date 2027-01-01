// Many copies of a few models (trees, posts, parked cars). Every copy has its own level of detail and only those in the
// picture are handed to the graphics chip: one draw call for each model and level, however many copies there are.
// Layers: 0 everything, 1 only the shadow picture, 2 only the driver's view, 3 only the mirrors.
import * as T from '../vendor/three.module.min.js';
import { blob } from './look.js';

const C = 100, F = new T.Frustum(), PV = new T.Matrix4(), S = new T.Sphere(), up = a => Math.max(32, 2 ** Math.ceil(Math.log2(a)));
// a list of copies that is filled again and again
class Set {
  constructor(scene, geo, mat, layer, cast, color) { Object.assign(this, { scene, geo, mat, layer, cast, color, n: 0, m: null }); }
  room(n) {
    if (this.m && this.m.instanceMatrix.count >= n) return; const old = this.m, k = up(n), m = this.mat ? new T.InstancedMesh(this.geo, this.mat, k) : blob(k);
    if (this.color) m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(k * 3), 3); for (const a of [m.instanceMatrix, m.instanceColor]) a?.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = this.cast; m.receiveShadow = false; m.layers.set(this.layer); m.userData.copies = true;
    if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); if (this.color) m.instanceColor.array.set(old.instanceColor.array); this.scene.remove(old); old.dispose(); } this.m = m; this.scene.add(m);
  }
  add(M, i, K) { const n = this.n++; this.room(n + 1); const a = this.m.instanceMatrix.array; for (let k = 0; k < 16; k++) a[n * 16 + k] = M[i * 16 + k]; if (this.color) { const c = this.m.instanceColor.array; c[n * 3] = K[i * 3]; c[n * 3 + 1] = K[i * 3 + 1]; c[n * 3 + 2] = K[i * 3 + 2]; } }
  done() { const m = this.m; if (!m) return; m.count = this.n; m.visible = this.n > 0; for (const a of this.n ? [m.instanceMatrix, m.instanceColor] : []) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } this.n = 0; }
}
export class Scatter {
  // items: { k: model, x, z, m: Matrix4, c: Color, b: Matrix4 of the dark spot below }, models: [level][k], steps: metres where the next level starts
  constructor(scene, items, models, mat, { steps, casts = () => true, size = 5, color = false, shade = 1, soft = 150 }) {
    this.cells = new Map(); this.steps = steps; this.size = size; this.models = models; this.shade = shade; this.soft = soft; this.cast = models[0].map((q, k) => casts(k)); this.far = this.old = null;
    for (const t of items) { const key = (Math.floor(t.x / C) + 500) * 1000 + Math.floor(t.z / C) + 500; let c = this.cells.get(key); if (!c) this.cells.set(key, c = { l: [] }); c.l.push(t); }
    for (const c of this.cells.values()) { const n = c.l.length; c.n = n; c.m = new Float32Array(n * 16); c.b = new Float32Array(n * 16); c.p = new Float32Array(n * 3); c.k = new Uint8Array(n); c.soft = new Uint8Array(n); c.c = color ? new Float32Array(n * 3) : null; c.l.forEach((t, i) => { t.m.toArray(c.m, i * 16); c.p.set([t.x, t.m.elements[13], t.z], i * 3); c.k[i] = t.k; if (t.b) { t.b.toArray(c.b, i * 16); c.soft[i] = 1; } if (color) t.c.toArray(c.c, i * 3); }); c.l = null; }
    const row = (l, layer, cast) => models[0].map((q, k) => new Set(scene, models[l][k], mat, layer, cast && this.cast[k], color));
    this.view = models.map((q, l) => row(l, 2, false)); this.dark = row(shade, 1, true); this.back = row(models.length - 1, 3, false); this.spots = new Set(scene, null, null, 2, false, false);
  }
  around(x, z, R, f) { const a = Math.floor((x - R) / C), b = Math.floor((x + R) / C), c = Math.floor((z - R) / C), d = Math.floor((z + R) / C); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const q = this.cells.get((i + 500) * 1000 + j + 500); if (q) f(q); } }
  // the driver's view; a little wider than the picture, so that it only has to be picked again after a few metres or degrees
  pick(cam, R, margin = 3) {
    PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); F.setFromProjectionMatrix(PV); const { x, y, z } = cam.position, [s1, s2 = 1e9] = this.steps, RR = R * R, v = this.view;
    this.around(x, z, R, c => {
      const p = c.p; S.center.set(0, 0, 0); for (let i = 0; i < c.n; i++) {
        const X = p[i * 3], Z = p[i * 3 + 2], d = (X - x) ** 2 + (Z - z) ** 2; if (d > RR) continue; const D = Math.sqrt(d); S.center.set(X, p[i * 3 + 1] + this.size * .8, Z); S.radius = this.size + margin + D * .07; if (!F.intersectsSphere(S)) continue;
        v[D < s1 ? 0 : D < s2 || v.length < 3 ? 1 : 2][c.k[i]].add(c.m, i, c.c); if (c.soft[i] && D < this.soft) this.spots.add(c.b, i);
      }
    });
    for (const l of v) for (const s of l) s.done(); this.spots.done();
  }
  // everything whose shadow can fall near (x, z); also behind the camera
  shadows(x, z, R) { const RR = R * R; this.around(x, z, R, c => { for (let i = 0; i < c.n; i++) if (this.cast[c.k[i]] && (c.p[i * 3] - x) ** 2 + (c.p[i * 3 + 2] - z) ** 2 < RR) this.dark[c.k[i]].add(c.m, i, c.c); }); for (const s of this.dark) s.done(); }
  mirror(cam, R) { const { x, z } = cam.position; PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); F.setFromProjectionMatrix(PV); this.around(x, z, R, c => { const p = c.p; for (let i = 0; i < c.n; i++) { if ((p[i * 3] - x) ** 2 + (p[i * 3 + 2] - z) ** 2 > R * R) continue; S.center.set(p[i * 3], p[i * 3 + 1] + this.size * .8, p[i * 3 + 2]); S.radius = this.size; if (F.intersectsSphere(S)) this.back[c.k[i]].add(c.m, i, c.c); } }); for (const s of this.back) s.done(); }
}
