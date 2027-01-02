// What houses in front hide. The view is divided into narrow sectors around the camera; for each of them it is known how high the houses reach that stand
// nearer than a distance. Whatever lies further away, in hidden sectors only and below that height, need not be sent to the graphics chip.
// It never hides too much: every house counts only for sectors it fills whole, with the distance of its far corner and a little less than its height.
import { W, groundAt } from './world.js';
const N = 720, TAU = Math.PI * 2, RINGS = [18, 30, 45, 62, 82, 106, 136, 175, 230, 300], K = RINGS.length, REACH = 300, NONE = -1e9;
export class Veil {
  constructor() { this.up = new Float32Array(N * K); this.x = this.y = this.z = NaN; this.list = null; this.off = false; }
  houses() { return this.list ||= W.buildings.filter(b => b.h > 4 && b.k !== 'roof' && b.p.length > 2).map(b => ({ x: b.x, z: b.z, top: groundAt(b.x, b.z).y + b.h - .6, r: Math.max(...b.p.map(p => Math.hypot(p[0] - b.x, p[1] - b.z))), p: b.p })); }
  look(x, y, z) {
    if (this.x === x && this.y === y && this.z === z) return; this.x = x; this.y = y; this.z = z; this.at = (this.at || 0) + 1; const U = this.up; U.fill(NONE);
    for (const b of this.houses()) {
      const dx = b.x - x, dz = b.z - z, d = Math.sqrt(dx * dx + dz * dz); if (d - b.r > REACH || d < b.r + .5) continue; const mid = Math.atan2(dz, dx), P = b.p; let lo = 0, hi = 0, far = 0;
      for (let i = 0; i < P.length; i++) { const px = P[i][0] - x, pz = P[i][1] - z, q = px * px + pz * pz; if (q > far) far = q; const a = Math.atan2(dx * pz - dz * px, dx * px + dz * pz); if (a < lo) lo = a; else if (a > hi) hi = a; }
      far = Math.sqrt(far); let k = 0; while (k < K && RINGS[k] < far) k++; if (k === K) continue; const h = b.top - y, e = h > 0 ? h / far : h / Math.max(.5, d - b.r), i0 = Math.ceil((mid + lo) / TAU * N + .05), i1 = Math.floor((mid + hi) / TAU * N - .05);
      for (let i = i0; i < i1; i++) { const o = ((i % N + N) % N) * K + k; if (e > U[o]) U[o] = e; }
    }
    for (let o = 0; o < N * K; o += K) for (let k = 1; k < K; k++) if (U[o + k] < U[o + k - 1]) U[o + k] = U[o + k - 1];
  }
  // a round thing: middle x z, reach r to the sides, upper end at height top
  hides(x, z, r, top) {
    if (this.off) return false; const dx = x - this.x, dz = z - this.z, d = Math.sqrt(dx * dx + dz * dz), near = d - r; if (near <= RINGS[0]) return false; let k = K - 1; while (RINGS[k] > near) k--;
    const h = top - this.y, e = h > 0 ? h / near : h / (d + r), a = Math.atan2(dz, dx), w = Math.asin(r / d), i0 = Math.floor((a - w) / TAU * N), i1 = Math.floor((a + w) / TAU * N), U = this.up;
    for (let i = i0; i <= i1; i++) if (U[((i % N + N) % N) * K + k] < e) return false; return true;
  }
}
export const veil = new Veil();
