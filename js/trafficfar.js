// Traffic and walkers counted on a core of its own, so that a full street cannot make the picture wait. Here is the side of the picture:
// it looks like a Traffic (cars, walkers, level, clock, fill, step), but thinking is done by the very same traffic.js in a worker
// (js/trafficwork.js, put together by tools/app.py from world.js, traffic.js and tools/trafficwork.js). Everybody goes on with their speed
// until the next answer, a picture or two later. What the bus does to them is counted here, at once, and sent over.
// Where there is no worker, or it stays silent, main.js uses Traffic itself. Tests (navigator.webdriver) too, unless the address says ?cift.
import { Traffic } from './traffic.js';
import { W } from './world.js';
export const CAR = 19, MAN = 14;   // numbers for each car and walker in an answer, see tools/trafficwork.js
export const beside = () => typeof Worker !== 'undefined' && !/[?&]tek\b/.test(location.search) && (!navigator.webdriver || /[?&]cift\b/.test(location.search));
export class FarTraffic extends Traffic {
  constructor(emit, touch, stops) {
    super(emit, touch); this.seq = 0; this.heard = 0; this.away = 0; this.sum = 0; this.hits = []; this.got = new Map(); this.men = new Map(); this.ready = false; this.silent = 0;
    this.w = new Worker(new URL('./trafficwork.js' + (window.STAMP?.['js/trafficwork.js'] || ''), import.meta.url)); this.w.onmessage = e => this.came(e.data); this.w.onerror = e => { e.preventDefault?.(); this.fail(); };
    this.w.postMessage({ k: 'start', stamp: window.STAMP, touch, city: Uint8Array.from(W.roads, r => r.city ? 1 : 0), stops: stops.map(s => ({ px: s.px, pz: s.pz })) });
  }
  // from now on everything is counted here
  fail() { if (this.solo) return; this.solo = true; this.w.terminate(); this.cars = []; this.walkers = []; if (this.last) super.fill(this.last); }
  clear() { super.clear(); if (this.solo) return; this.got?.clear(); this.men?.clear(); this.hits.length = 0; this.w.postMessage({ k: 'clear', seq: ++this.seq }); this.after = this.seq; }
  fill(v) { this.last = v; if (this.solo) return super.fill(v); super.clear(); this.got.clear(); this.men.clear(); this.hits.length = 0; this.after = ++this.seq; this.sum = 0; this.w.postMessage({ k: 'fill', seq: this.seq, level: this.level, v: this.bus(v), flow: this.crew(true) }); this.silent = 0; }
  bus(v) { return { x: v.x, y: v.y, z: v.z, yaw: v.yaw, fx: v.fx, fz: v.fz, v: v.v, turn: v.turn, signal: v.signal, hazard: v.hazard, doorOpen: v.doorOpen }; }
  // people at the stops and the stops themselves, for the walkers who go round them; the stops only when the line is new
  crew(all) { const F = this.flow; if (!F) return null; const o = { people: F.people.filter(p => !p.b.bus && p.does !== 'gone').map(p => ({ b: { x: p.b.x, z: p.b.z, fx: p.b.fx, fz: p.b.fz, v: p.b.v }, does: p.does })) }; if (all || this.line0 !== F.line) { this.line0 = F.line; o.stops = F.line.stops.map(s => ({ x: s.x, z: s.z, dx: s.dx, dz: s.dz })); } return o; }
  step(dt, v) {
    this.last = v; if (this.solo) return super.step(dt, v);
    this.clock += dt; this.signal(v); this.sum += dt; this.now = (this.now || 0) + dt;
    for (const c of this.cars) { c.x += c.fx * c.v * dt; c.z += c.fz * c.v * dt; } for (const w of this.walkers) { w.x += w.mx * dt; w.z += w.mz * dt; w.phase += w.gait * dt; }
    this.contact(v); for (const c of this.cars) if (c.ox || c.oz) { const h = { id: c.id, seq: this.seq + 1, ox: c.ox, oz: c.oz, v: c.v, halt: c.halt, knock: c.knock }; c.ox = c.oz = c.knock = 0; this.hits.push(h); }
    if (this.seq - this.heard < 2) { const pace = []; for (const w of this.walkers) if (w.pace !== w.told) pace.push([w.id, w.told = w.pace]); this.w.postMessage({ k: 'step', seq: ++this.seq, dt: this.sum, now: this.now, clock: this.clock, level: this.level, v: this.bus(v), flow: this.crew(), hits: this.hits.filter(h => !h.sent), pace }); for (const h of this.hits) h.sent = true; this.sum = 0; }
    else if (this.ready && (this.silent += dt) > 4) this.fail();
  }
  came(m) {
    if (m.k === 'fail') return this.fail(); this.ready = true; this.silent = 0; this.heard = m.seq; if (m.seq < (this.after || 0)) return; this.hits = this.hits.filter(h => h.seq > m.seq); const ahead = Math.min(.12, Math.max(0, (this.now || 0) - m.now));
    for (const b of m.newCars) this.got.set(b.id, { ...b, ox: 0, oz: 0 }); for (const b of m.newMen) this.men.set(b.id, { ...b, told: b.pace });
    const C = m.cars, cars = this.cars; cars.length = 0; for (let i = 0; i < C.length; i += CAR) {
      const c = this.got.get(C[i]); if (!c) continue; c.y = C[i + 2]; c.yaw = C[i + 4]; c.pitch = C[i + 5]; c.fx = C[i + 6]; c.fz = C[i + 7]; c.v = C[i + 8]; c.nod = C[i + 9]; c.lean = C[i + 10]; c.stop = C[i + 11] > 0; c.turn = C[i + 12]; c.halt = C[i + 13]; c.a = C[i + 14]; c.still = C[i + 15]; c.yield = C[i + 16] > 0; c.ghost = C[i + 17]; c.lat = C[i + 18]; c.seen = m.seq;
      c.x = C[i + 1] + c.fx * c.v * ahead; c.z = C[i + 3] + c.fz * c.v * ahead; for (const h of this.hits) if (h.id === c.id) { c.x += h.ox; c.z += h.oz; c.v = Math.min(c.v, h.v); c.halt = h.halt; } cars.push(c);
    }
    const P = m.men, men = this.walkers; men.length = 0; for (let i = 0; i < P.length; i += MAN) { const w = this.men.get(P[i]); if (!w) continue; w.mx = P[i + 3]; w.mz = P[i + 4]; w.x = P[i + 1] + w.mx * ahead; w.z = P[i + 2] + w.mz * ahead; w.fx = P[i + 5]; w.fz = P[i + 6]; w.yaw = P[i + 7]; w.swing = P[i + 8]; w.gait = P[i + 10]; w.phase = P[i + 9] + w.gait * ahead; w.v = P[i + 11]; w.side = P[i + 12]; w.onRoad = (P[i + 13] & 1) > 0; w.waiting = (P[i + 13] & 2) > 0; w.seen = m.seq; men.push(w); }
    for (const q of [this.got, this.men]) for (const [id, o] of q) if (o.seen !== m.seq) q.delete(id);
    for (const [k, a] of m.events) this.emit(k, k === 'scare' ? this.men.get(a) || { x: 0, z: 0 } : a);
  }
}
