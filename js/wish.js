// "Müsait bir yerde": now and then somebody wants to get off before the stop. The player decides: pull in where it is safe and open
// the door, or drive on to the stop. Rules only; main.js lets the people talk, hud.js shows the sign, nav.js the pin.
import { W, hyp, asphaltAt, buildingAt, groundAt } from './world.js';
const TIP = 5, LATE = 70;   // TL; metres behind the wished place until the passenger gives up
export const wishes = () => Math.random() < .27;   // who is somebody like that, settled when they wait
// Can people get off here? '' or what is wrong. door: metres from the middle of the vehicle to the door, forwards is minus
export function unsafe(v, door) {
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw), at = (x, z) => [v.x + c * x + s * z, v.z - s * x + c * z];
  for (const q of W.seg.at(v.x, v.z)) for (const n of [q.a, q.b]) if (W.cross?.has(n) && hyp(W.nx[n] - v.x, W.nz[n] - v.z) < W.crossW.get(n) + 4) return 'Kavşak';
  for (const z of W.zebras || []) if (hyp(z.x - v.x, z.z - v.z) < 7.5) return 'Yaya geçidi';
  const g = groundAt(v.x, v.z, v.y || 0); if (g.y > .3 || g.road?.bridge) return 'Köprü'; if (v.v < -.3 || v.gear === 'R') return 'Geri gitme';
  let gap = 0; for (gap = .95; gap < 4.4; gap += .15) if (!asphaltAt(...at(gap, door))) break;
  if (gap > 2.5) return 'Sağa yanaş'; for (const x of [gap + .5, gap + 1.4]) { const p = at(x, door); if (asphaltAt(...p)) return 'Sağa yanaş'; if (buildingAt(...p)) return 'Yer dar'; } return '';
}
export class Wish {
  constructor(trip) { this.trip = trip; this.now = null; this.leg = -1; this.asked = this.kept = 0; }
  // the sign on the screen: [text, 1 good, -1 bad, 0 neutral]
  get sign() { const q = this.now; if (!q) return null; const m = Math.round((q.s - this.trip.s) / 10) * 10; return q.off ? ['Yolcu iniyor', 1] : q.why === undefined ? [m > 15 ? `İnecek var, ${m} m` : 'İnecek var', 0] : q.why ? [q.why, -1] : ['Uygun yer', 1]; }
  step(dt, v) {
    const t = this.trip, s = t.stop, q = this.now;
    if (!q) {
      if (this.leg === t.next || t.t < 60 || t.at || v.kmh < 8 || t.off > 12) return; const left = s.s - t.s; if (left < 60 || left > 330) return;
      const p = t.aboard.find(p => p.wishes && p.to === s.i && p.does === 'sits'); if (!p) return; this.leg = t.next;
      // half of them only remind of the stop in this way
      const off = left > 190 && p.look * 97 % 1 < .6, z = off && this.place(t.s + 85 + Math.random() * Math.min(150, left - 175), s.s - 75); if (!z) return t.emit('wish', { p, off: false });
      this.now = { p, s: z.s, x: z.x, z: z.z, off: false, wait: 0 }; this.asked++; t.emit('wish', { p, off: true }); return;
    }
    if (q.off) { if (!q.p.b.bus && t.flow.empty) this.now = null; return; }
    if (!t.aboard.includes(q.p)) { this.now = null; return; }   // got off at a stop after all: nothing lost
    q.wait -= dt; if (v.kmh > 24) q.why = undefined; else if (q.wait <= 0) { q.wait = .15; q.why = unsafe(v, t.flow.door); }
    if (t.at) return;
    if (v.door > .95 && v.kmh < 1) {
      const F = t.flow; if (!F.empty || !F.calm || !F.nextOff([q.p])) return; const why = unsafe(v, F.door); t.aboard.splice(t.aboard.indexOf(q.p), 1); t.carried++; F.leave(q.p); q.off = true;
      if (why) t.comfort = Math.max(0, t.comfort - 3); else { this.kept++; t.tips += TIP; t.comfort = Math.min(100, t.comfort + 3); } t.emit('off', q.p); t.emit('wished', { p: q.p, why });
    } else if (t.s > q.s + LATE) { this.now = null; t.comfort = Math.max(0, t.comfort - 2); t.emit('unwished', q.p); }
  }
  place(from, to) { for (let s = from; s < to; s += 9) { const q = this.trip.spot(s); if (q && !(W.zebras || []).some(z => hyp(z.x - q.px, z.z - q.pz) < 11) && !W.seg.at(q.px, q.pz).some(g => [g.a, g.b].some(n => W.cross?.has(n) && hyp(W.nx[n] - q.px, W.nz[n] - q.pz) < W.crossW.get(n) + 7))) return q; } return null; }
}
