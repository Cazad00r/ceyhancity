// Choosing one's way on a bad road: who goes round a hole or slows down before a speed bump keeps the people on board happy, who rushes
// through gives them a shake. The springs themselves are in vehicle.js, the holes and bumps are laid in city.js (W.holes, W.kasis).
import { W } from './world.js';
export class Bumps {
  constructor(tell) { this.tell = tell; this.reset(); }
  reset() { this.near = new Map(); this.quiet = 0; this.last = null; }
  step(dt, v, trip) {
    this.quiet = Math.max(0, this.quiet - dt); const blow = v.blow || 0, aboard = trip && !trip.done ? trip.aboard.length : 0;
    if (blow > .25 && v.odo !== this.last) { this.last = v.odo; this.tell('thud', Math.min(1, blow)); }
    if (!aboard) return; if (blow > .42 && !this.quiet) { this.quiet = 7; this.tell('shake', this.kasis(v) ? 'kasis' : 'hole'); }
    const l = W.holes?.at(v.x, v.z); if (l) for (const h of l) { const dx = h[0] - v.x, dz = h[1] - v.z, along = dx * v.fx + dz * v.fz, side = Math.abs(dx * -v.fz + dz * v.fx), k = this.near.get(h); if (k === undefined) { if (along > 3 && along < 11 && side < 2.4 && v.kmh > 12) this.near.set(h, 0); } else if (k >= 0) { if (blow > .05) this.near.set(h, 1); if (along < -4) { this.near.set(h, -1); if (!k && v.kmh > 8) this.tell('dodged', h); } } }
    const q = this.kasis(v); if (q && !this.over) this.over = { q, top: 0 }; if (this.over) { this.over.top = Math.max(this.over.top, v.kmh); if (!q) { if (this.over.top < 24 && this.over.top > 3) this.tell('gentle'); this.over = null; } }
  }
  kasis(v) { for (const k of W.kasis || []) { const dx = k[0] - v.x, dz = k[1] - v.z; if (dx * dx + dz * dz < 12) return k; } return null; }
}
