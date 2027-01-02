// The light that stands still, worked out once when the game loads: one small picture of the town from above, two metres a dot.
// red: how much of the sky the ground sees between the houses, green: how warm the light is that the walls throw back,
// blue: up to which height the houses keep the sun away (HIGH metres are 1), alpha: soft blotches of the ground.
// look.js reads it once for every dot of ground and wall. It takes the place of the corner shadows that were worked out anew in every picture,
// and it shows the shadows of houses beyond the reach of the shadow picture.
import * as T from '../vendor/three.module.min.js';
import { W } from './world.js';
import { Work, cast } from './fieldwork.js';
export const HIGH = 40, CELL = 2;
const plain = d => ({ x: d.x, y: d.y, z: d.z });
export class Field {
  // suns: the directions that are wanted first, the light of the menu and that of the road
  constructor(noise, size, suns) {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const r of W.near.rings || []) for (const [x, z] of r) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    this.x = x0 - 70; this.z = z0 - 70; this.w = Math.ceil((x1 - x0 + 140) / CELL); this.h = Math.ceil((z1 - z0 + 140) / CELL); this.noise = noise; this.N = size; this.suns = suns.map(plain); this.known = []; this.at = new T.Vector4(this.x, this.z, 1 / (this.w * CELL), 1 / (this.h * CELL));
    const town = this.town = { x: this.x, z: this.z, w: this.w, h: this.h, houses: W.buildings.map(b => ({ p: b.p, h: b.h })), trees: W.trees.flat().map(t => [t[0], t[1]]), roads: (W.plan?.road || []).map(r => r.rings) };
    this.beside = new Promise((done, fail) => { const w = this.worker = new Worker(new URL('./fieldwork.js' + (window.STAMP?.['js/fieldwork.js'] || ''), import.meta.url), { type: 'module' }); w.onmessage = e => done(e.data); w.onerror = e => { e.preventDefault?.(); fail(new Error('worker')); }; w.postMessage({ town, noise, N: size, suns: this.suns }); }).catch(() => null);
  }
  // ready when the worker is; without one it is done here, in slices (breathe.js)
  async make(through) {
    const r = await this.beside; this.worker?.terminate(); this.worker = this.beside = null;
    if (r) { this.px = r.px; this.high = r.high; r.suns.forEach((to, i) => this.known.push({ d: this.suns[i], to })); }
    else { const f = new Work(this.town); await through(f.make(this.noise, this.N)); this.px = f.px; this.high = f.high; for (const d of this.suns) { const to = new Uint8Array(this.w * this.h); await through(cast(this, d, to)); this.known.push({ d, to }); } }
    this.town = this.noise = null; const t = this.tex = new T.DataTexture(this.px, this.w, this.h); t.magFilter = t.minFilter = T.LinearFilter; t.wrapS = t.wrapT = T.RepeatWrapping; const { d, to } = this.known[0]; for (let o = 0; o < to.length; o++) this.px[o * 4 + 2] = to[o]; t.needsUpdate = true; this.was = d; return this;
  }
  // Shadows for a sun in this direction, a few rows at a time (step). The last two suns are kept: the menu stands in the evening, the road in its own light.
  // jump: the light has changed as a whole (the menu, the settings), so it should not take long
  sun(d, jump) {
    const W = this.was; if (W.x * d.x + W.y * d.y + W.z * d.z > (jump ? .99999 : .9965)) return; if (this.job && !jump) return; this.was = plain(d); this.quick = jump; this.job = this.change(this.was, jump);
  }
  *change(d, keep) {
    let k = this.known.find(q => q.d.x * d.x + q.d.y * d.y + q.d.z * d.z > .99999); if (!k) { if (this.known.length < 2) k = { to: new Uint8Array(this.w * this.h) }; else k = keep ? this.known.shift() : this.known.pop(); k.d = { x: 0, y: 0, z: 0 }; this.known.push(k); yield* cast(this, d, k.to); k.d = d; } else this.known.push(...this.known.splice(this.known.indexOf(k), 1));
    // the whole picture is some megabytes: it is handed over in strips, one in each frame
    const { w, h, px } = this, to = k.to; for (let j = 0; j < h; j += 64) { const e = Math.min(h, j + 64) * w; for (let o = j * w; o < e; o++) px[o * 4 + 2] = to[o]; for (let o = j * w; o < e; o += w) this.tex.addUpdateRange(o * 4, w * 4); this.tex.needsUpdate = true; yield true; }
  }
  step(ms) { if (!this.job) return; const t = performance.now() + (this.quick ? ms * 4 : ms); do { const q = this.job.next(); if (q.done) { this.job = null; return; } if (q.value) return; } while (performance.now() < t); }   // one strip for the chip a frame
}
