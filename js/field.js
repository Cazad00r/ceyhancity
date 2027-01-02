// The light that stands still, worked out once when the game loads: one small picture of the town from above, two metres a dot.
// red: how much of the sky the ground sees between the houses, green: how warm the light is that the walls throw back,
// blue: up to which height the houses keep the sun away (HIGH metres are 1), alpha: soft blotches of the ground.
// look.js reads it once for every dot of ground and wall. It takes the place of the corner shadows that were worked out anew in every picture,
// and it shows the shadows of houses beyond the reach of the shadow picture.
import * as T from '../vendor/three.module.min.js';
import { W } from './world.js';
export const HIGH = 40, CELL = 2;
const DIRS = Array.from({ length: 8 }, (_, i) => [Math.cos(i * .7854 + .2), Math.sin(i * .7854 + .2)]), FAR = [1.5, 4, 8, 15, 27];
export class Field {
  constructor(noise, noiseSize) {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const r of W.near.rings || []) for (const [x, z] of r) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    this.x = x0 - 70; this.z = z0 - 70; const w = this.w = Math.ceil((x1 - x0 + 140) / CELL), h = this.h = Math.ceil((z1 - z0 + 140) / CELL); this.high = new Float32Array(w * h); this.px = new Uint8Array(w * h * 4); this.low = new Uint8Array(w * h);
    this.noise = noise; this.N = noiseSize;
  }
  // in slices: see breathe.js
  *make() {
    const { w, h, noise, N } = this; this.houses(); yield; yield* this.sky(); const k = CELL * .0105 * N;   // the same blotches as before, no second picture needed for them
    for (let j = 0, o = 3; j < h; j++, j % 64 || (yield)) for (let i = 0; i < w; i++, o += 4) { const u = (this.x / CELL + i) * k, v = (this.z / CELL + j) * k, a = ((Math.floor(u) % N + N) % N), b = ((Math.floor(v) % N + N) % N), q = (b * N + a) * 4; this.px[o] = noise[q] * .62 + noise[q + 1] * .38; }
    yield; this.tar(); const t = this.tex = new T.DataTexture(this.px, w, h); t.magFilter = t.minFilter = T.LinearFilter; t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true;
    this.at = new T.Vector4(this.x, this.z, 1 / (w * CELL), 1 / (h * CELL));
  }
  // where there is asphalt: the lowest bit of alpha (mirror pictures of lamps in the wet, see herd.js)
  tar() {
    const { w, h, px } = this; for (let o = 3; o < px.length; o += 4) px[o] &= 254;
    for (const { rings } of W.plan?.road || []) { const R = rings.map(r => r.map(([x, z]) => [(x - this.x) / CELL, (z - this.z) / CELL])); let a = 1e9, c = -1e9; for (const q of R[0]) { a = Math.min(a, q[1]); c = Math.max(c, q[1]); }
      for (let j = Math.max(0, Math.ceil(a - .5)); j <= Math.min(h - 1, c - .5); j++) { const y = j + .5, cut = []; for (const p of R) for (let i = 0, n = p.length; i < n; i++) { const s = p[i], e = p[(i + 1) % n]; if (s[1] <= y !== e[1] <= y) cut.push(s[0] + (y - s[1]) / (e[1] - s[1]) * (e[0] - s[0])); } cut.sort((q, r) => q - r); for (let k = 0; k + 1 < cut.length; k += 2) for (let i = Math.max(0, Math.ceil(cut[k] - .5)), e = Math.min(w - 1, cut[k + 1] - .5); i <= e; i++) px[(j * w + i) * 4 + 3] |= 1; } }
  }
  // the houses as a map of heights
  houses() {
    const { w, h, high } = this; for (const b of W.buildings) {
      const p = b.p.map(([x, z]) => [(x - this.x) / CELL, (z - this.z) / CELL]); let a = 1e9, c = -1e9; for (const q of p) { a = Math.min(a, q[1]); c = Math.max(c, q[1]); }
      for (let j = Math.max(0, Math.ceil(a - .5)); j <= Math.min(h - 1, c - .5); j++) { const y = j + .5, cut = []; for (let i = 0, n = p.length; i < n; i++) { const s = p[i], e = p[(i + 1) % n]; if (s[1] <= y !== e[1] <= y) cut.push(s[0] + (y - s[1]) / (e[1] - s[1]) * (e[0] - s[0])); } cut.sort((q, r) => q - r);
        for (let k = 0; k + 1 < cut.length; k += 2) for (let i = Math.max(0, Math.ceil(cut[k] - .5)), e = Math.min(w - 1, cut[k + 1] - .5); i <= e; i++) high[j * w + i] = Math.max(high[j * w + i], b.h); }
    }
    for (const t of W.trees.flat()) { const i = Math.floor((t[0] - this.x) / CELL), j = Math.floor((t[1] - this.z) / CELL); if (i > 1 && j > 1 && i < w - 2 && j < h - 2) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) this.low[(j + b) * w + i + a] = a || b ? 60 : 105; }
  }
  *sky() {
    const { w, h, high, px } = this, near = new Uint8Array(Math.ceil(w / 8) * Math.ceil(h / 8)), W8 = Math.ceil(w / 8), H8 = Math.ceil(h / 8);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (high[j * w + i]) near[(j >> 3) * W8 + (i >> 3)] = 1;
    const some = new Uint8Array(near.length); for (let j = 0; j < H8; j++) for (let i = 0; i < W8; i++) { let q = 0; for (let b = -2; b < 3 && !q; b++) for (let a = -2; a < 3; a++) if (near[Math.max(0, Math.min(H8 - 1, j + b)) * W8 + Math.max(0, Math.min(W8 - 1, i + a))]) { q = 1; break; } some[j * W8 + i] = q; }
    const steps = []; DIRS.forEach(([x, z], d) => FAR.forEach((f, n) => steps.push([Math.round(x * f / CELL), Math.round(z * f / CELL), 1 / f, n === 0])));
    const open = new Float32Array(w * h).fill(1);
    for (let j = 0; j < h; j++, j % 16 || (yield)) for (let i = 0; i < w; i++) { if (!some[(j >> 3) * W8 + (i >> 3)]) continue; const o = j * w + i; if (high[o]) { open[o] = -1; continue; } let sum = 0, top = 0; for (const [x, z, f, first] of steps) { if (first) { sum += top * top / (1 + top * top); top = 0; } const a = i + x, b = j + z; if (a < 0 || b < 0 || a >= w || b >= h) continue; const s = high[b * w + a] * f; if (s > top) top = s; } sum += top * top / (1 + top * top); open[o] = 1 - sum / 8; }
    // the foot of a wall reads a little way into the house: give that the light from outside. Then smooth everything
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const o = j * w + i; if (open[o] >= 0) continue; let s = 0, n = 0; for (const q of [o - 1, o + 1, o - w, o + w, o - w - 1, o - w + 1, o + w - 1, o + w + 1]) if (open[q] > 0) { s += open[q]; n++; } open[o] = n ? -2 - s / n : -2.6; } for (let o = 0; o < open.length; o++) if (open[o] < 0) open[o] = Math.min(1, Math.max(0, -open[o] - 2));
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const o = j * w + i, v = some[(j >> 3) * W8 + (i >> 3)] ? (open[o] * 4 + (open[o - 1] + open[o + 1] + open[o - w] + open[o + w]) * 2 + open[o - w - 1] + open[o - w + 1] + open[o + w - 1] + open[o + w + 1]) / 16 : 1, c = 1 - this.low[o] / 255; px[o * 4] = 255 * v * c; px[o * 4 + 1] = 255 * (1 - v); }
    for (let i = 0; i < w; i++) for (const o of [i, (h - 1) * w + i]) px[o * 4] = 255; for (let j = 0; j < h; j++) for (const o of [j * w, j * w + w - 1]) px[o * 4] = 255;
  }
  // shadows for a sun in this direction. All at once while nothing is moving, otherwise a few rows at a time (step)
  sun(d, now) { if (this.was && this.was.dot(d) > (now ? .99999 : .9965)) return; if (this.job && !now) return; this.was = d.clone(); this.job = this.cast(d.clone()); if (now) { while (!this.job.next().done); this.job = null; this.tex.clearUpdateRanges(); this.tex.needsUpdate = true; } }
  // the first time, in slices (breathe.js)
  *begin(d) { this.was = d.clone(); yield* this.cast(d.clone()); this.tex.clearUpdateRanges(); this.tex.needsUpdate = true; }
  step(ms) { if (!this.job) return; const t = performance.now() + ms; do { const q = this.job.next(); if (q.done) { this.job = null; return; } if (q.value) return; } while (performance.now() < t); }   // one strip for the chip a frame
  *cast(d) {
    const { w, h, high, px } = this, L = Math.hypot(d.x, d.z) || 1, tan = d.y / L, dx = d.x / L, dz = d.z / L, n = Math.min(40, Math.ceil(36 / tan / 2.6)), off = [], drop = [], s = 36 / tan / n; for (let k = 1; k <= n; k++) { off.push([Math.round(dx * s * k / CELL), Math.round(dz * s * k / CELL)]); drop.push(s * k * tan); }
    const to = this.to ||= new Uint8Array(w * h);
    for (let j = 0; j < h; j++) { for (let i = 0; i < w; i++) { let top = 0; for (let k = 0; k < n; k++) { const a = i + off[k][0], b = j + off[k][1]; if (a < 0 || b < 0 || a >= w || b >= h) break; const y = high[b * w + a] - drop[k]; if (y > top) top = y; } to[j * w + i] = Math.min(255, top * 255 / HIGH); } if (j & 1) yield; }
    // the whole picture is some megabytes: it is handed over in strips, one in each frame
    for (let j = 0; j < h; j += 64) { const e = Math.min(h, j + 64) * w; for (let o = j * w; o < e; o++) px[o * 4 + 2] = to[o]; for (let o = j * w; o < e; o += w) this.tex.addUpdateRange(o * 4, w * 4); this.tex.needsUpdate = true; yield true; }
  }
}
