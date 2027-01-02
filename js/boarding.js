// How people wait, get on, sit down, get up and get off. Rules only, no drawing (see busmodel.js).
// Everybody has a body: { bus: true inside (metres of the vehicle) or false outside (metres of the map), x, y, z, yaw, phase, swing, sit }.
// Nobody walks through the vehicle: the only way in or out is the doorway, one at a time, those who leave first.
import { buildingAt, groundAt, collide, push, hyp } from './world.js';
// STEP: how fast the legs swing so that the feet do not slide (see step2 in people.js)
export const STEP = 3.95; const FLOOR = .5, GAP = .56, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random;
const turnTo = (a, b, d) => { let q = (b - a) % 6.28319; if (q > 3.14159) q -= 6.28319; if (q < -3.14159) q += 6.28319; return a + clamp(q, -d, d); };
// height of the feet in the doorway: ground, step, floor
const climb = x => x > 1.3 ? 0 : x > 1.02 ? .26 * (1.3 - x) / .28 : x > .72 ? .26 + .24 * (1.02 - x) / .3 : FLOOR;

export class Flow {
  constructor(line, spec, seats) { this.line = line; this.people = []; this.passers = []; this.vehicle(spec, seats); for (const s of line.stops) { this.wait(s); } }
  vehicle(spec, seats) { this.spec = spec; this.door = (spec.door[0] + spec.door[1]) / 2; this.seats = seats.filter(q => q[1] > -1.2).map(([x, z]) => ({ x, z, p: null })); this.aisle = .22; this.count = 0; }
  // ---------- the stop ----------
  // places to wait, in the order of the queue: loosely behind each other, some on the bench
  wait(s) {
    let bench = 0; s.wait.forEach((p, k) => { const sits = k > 1 && bench < 2 && p.look * 7 % 1 < .45, along = sits ? -.15 - bench++ * .85 : 1.35 - k * .82 - (p.look * 31 % 1) * .14, side = sits ? .66 : -.1 + (p.look * 53 % 1) * .42; p.stop = s; p.home = { x: s.x + s.dx * along + s.rx * side, z: s.z + s.dz * along + s.rz * side, yaw: Math.atan2(s.rx, s.rz) + (sits ? 0 : (p.look * 17 % 1 - .6) * 1.1), sit: sits ? 1 : 0 }; p.b = { bus: false, x: p.home.x, y: sits ? -.06 : 0, z: p.home.z, yaw: p.home.yaw, phase: p.look * 6, swing: 0, sit: p.home.sit, v: 0 }; p.does = 'waits'; this.people.push(p); });
    // the second and the third stand together and talk, if neither sits
    for (let k = 1; k + 1 < s.wait.length; k += 3) { const a = s.wait[k], c = s.wait[k + 1]; if (a.home.sit || c.home.sit || a.look * 91 % 1 > .7) continue; a.pal = 1; c.pal = -1; const t = Math.atan2(s.rx, s.rz); a.home.yaw = a.b.yaw = t + 1.15; c.home.yaw = c.b.yaw = t - 1.15; }
  }
  // ---------- where things are ----------
  out(v, x, z) { const c = Math.cos(v.yaw), s = Math.sin(v.yaw); return [v.x + c * x + s * z, v.z - s * x + c * z]; }        // metres of the vehicle to metres of the map
  in(v, X, Z) { const c = Math.cos(v.yaw), s = Math.sin(v.yaw), x = X - v.x, z = Z - v.z; return [c * x - s * z, s * x + c * z]; }
  get movers() { return this.people.filter(p => p.b.bus && p.does !== 'sits'); }
  get doorway() { return this.people.some(p => p.b.bus && p.does !== 'sits' && p.b.x > .42 && Math.abs(p.b.z - this.door) < .75); }
  get leaving() { return this.people.some(p => p.b.bus && p.does === 'leaves'); }
  // ---------- seats ----------
  nearer(a, b) { return Math.sign(a.x - this.aisle) === Math.sign(b.x - this.aisle) && Math.abs(a.z - b.z) < .15 && Math.abs(a.x - this.aisle) < Math.abs(b.x - this.aisle); }
  pick(p) {
    let best = null, bs = 1e9; for (const q of this.seats) {
      if (q.p) continue; let k = R() * 2.2 + Math.abs(q.z - this.door) * .25;
      for (const o of this.seats) { if (o === q) continue; if (this.nearer(o, q) && o.p) k += 50; if (this.nearer(q, o)) k += o.p ? (o.p.to < p.to ? 9 : 1.5) : 5; }
      if (k < bs) { bs = k; best = q; }
    } return best;
  }
  // ---------- getting on and off ----------
  // who of these gets off next: the one nearest to the door, neighbours on the aisle first
  nextOff(list) { const k = p => Math.abs(p.seat.z - this.door) + Math.abs(p.seat.x - this.aisle) * .5 + (this.seats.some(o => this.nearer(o, p.seat) && o.p && o.p.to !== p.to) ? .3 : 0); return list.filter(p => p.does === 'sits').sort((a, b) => k(a) - k(b))[0]; }
  // whoever sits between this seat and the aisle gets up, steps into the aisle on the side away from the door, and sits down again after
  ask(p, q) { const row = q.z - .36, far = Math.sign(row - this.door) || 1; for (const o of this.seats) if (o.p && o.p !== p && this.nearer(o, q) && o.p.does === 'sits') { const n = o.p; n.does = 'yields'; n.for = p; n.way = [[o.x, row], [this.aisle, row], [this.aisle, row + far * .75]]; n.up = false; } }
  leave(p) {
    const q = p.seat, row = q.z - .36; this.ask(p, q);
    q.p = null; p.n = ++this.count; p.does = 'leaves'; p.way = [[q.x, row], [this.aisle, row], [this.aisle, this.door], [.72, this.door], [1.36, this.door]]; p.up = false;
  }
  enter(p, v) { const q = this.pick(p); q.p = p; p.seat = q; p.n = ++this.count; p.does = 'enters'; this.ask(p, q); const [x, z] = this.in(v, p.b.x, p.b.z), row = q.z - .36; Object.assign(p.b, { bus: true, x, z, yaw: p.b.yaw - v.yaw }); p.way = [[1.34, this.door], [.72, this.door], [this.aisle, this.door], [this.aisle, row], [q.x, row]]; }
  // first of the queue, if standing ready beside the door
  // (when every free seat has a neighbour to get up first, whoever walks in the aisle must sit down before: otherwise the one who made room stands in the way of the other for ever)
  head(s, v) { const p = s.wait.find(p => p.b.ready); if (!p) return p; if (this.people.some(o => o.does === 'enters') && this.seats.every(q => q.p || this.seats.some(o => o.p && this.nearer(o, q)))) return null; const [X, Z] = this.out(v, 1.4, this.door); return this.people.some(o => o.does === 'goes' && hyp(o.b.x - X, o.b.z - Z) < .75) ? null : p; }
  // the next one may get up: nobody is making room, nobody is still looking for a seat, and not everybody at the same time
  get calm() { let n = 0; for (const p of this.people) if (p.b.bus) { if (p.does === 'yields' || p.does === 'enters') return false; if (p.does === 'leaves') n++; } return n < 4; }
  get roomy() { return !this.people.some(p => p.does === 'yields' || p.for); }
  get still() { return !this.people.some(p => p.does === 'leaves' || p.does === 'yields'); }
  get empty() { return !this.doorway; }

  step(dt, v, trip) {
    const s = trip.stop, near = s && !trip.done && trip.near < 26 && v.kmh < 24 && trip.along(v, s) > .7 && Math.abs((v.x - s.px) * s.rx + (v.z - s.pz) * s.rz) < 4, open = trip.at === s && v.kmh < 1.5;
    this.people = this.people.filter(p => p.does !== 'gone');
    // the queue forms beside the door: at the bay while the vehicle comes in, at the real door once it stands
    if (s) s.wait.forEach((p, n) => {
      if (near) { const x = 1.68 + (p.look * 71 % 1) * .22, z = this.door + .72 + n * .7 + (p.look * 13 % 1) * .1; if (open) { const [X, Z] = this.out(v, x, z); p.goal = { x: X, z: Z, yaw: v.yaw + Math.PI / 2 }; } else p.goal = { x: s.px + s.rx * (x + .35) - s.dx * z, z: s.pz + s.rz * (x + .35) - s.dz * z, yaw: Math.atan2(s.rx, s.rz) }; p.goal.sit = 0; } else p.goal = p.home;
      const far = hyp(p.goal.x - p.b.x, p.goal.z - p.b.z); p.late = open && n === 0 && far > .3 ? (p.late || 0) + dt : 0; if (p.late > 9) { p.b.x = p.goal.x; p.b.z = p.goal.z; p.late = 0; }   // whoever cannot get to the door (something in the way) is helped
      p.b.ready = open && n === 0 && p.b.sit < .05 && far < (p.late > 5 ? .9 : .3);
    });
    if (s && !near && s.wait[0]?.hail) { const h = s.wait[0].home; s.wait[0].goal = { ...h, x: h.x - s.rx * .85 - s.dx * .3, z: h.z - s.rz * .85 - s.dz * .3, sit: 0 }; }   // one step to the kerb to be seen
    for (const o of this.line.stops) if (o !== s) for (const p of o.wait) p.goal = p.home;
    this.watch(dt, v.door > .95);
    for (const p of this.people) if (p.b.bus) this.inside(p, dt, v); else if (hyp(p.b.x - v.x, p.b.z - v.z) < 190) this.outside(p, dt, v);
  }
  // Nothing may hang: if nobody has come a step further for some seconds, those who are on their way are simply where they wanted to be
  watch(dt, open) {
    let n = 0; for (const p of this.people) if (p.b.bus && p.does !== 'sits') n += p.n * 7 + p.way.length * 3 + p.b.sit + (p.up ? 1 : 0) + p.b.x * .5 + p.b.z * .5 + p.does.length;
    if (!n || Math.abs(n - (this.mark ?? 0)) > .04) { this.mark = n; this.idle = 0; return; } if ((this.idle += dt) < 7) return; this.idle = 0; this.freed = (this.freed || 0) + 1;
    for (const p of this.people) if (p.b.bus && p.does !== 'sits') { if (p.does === 'leaves') { if (open) { p.up = true; p.way = []; p.b.x = 1.36; p.b.z = this.door; } } else { p.for = null; p.way = []; Object.assign(p.b, { x: p.seat.x, z: p.seat.z, y: FLOOR - .02, yaw: 0, sit: 1, v: 0, lean: 0 }); p.does = 'sits'; } }
  }
  // walks along p.way inside the vehicle; true when the end is reached. Keeps behind whoever is in front.
  // Who is ahead is clear between any two people, so they never wait for each other.
  rest(p) { let d = 0, x = p.b.x, z = p.b.z; for (const [a, b] of p.way) { d += hyp(a - x, b - z); x = a; z = b; } return d; }
  ahead(o, p) { const k = { yields: 0, enters: 1, leaves: 2 }; if (o.for === p) return o.way.length > 0; if (p.for === o) return false; if (o.does !== p.does) return k[o.does] < k[p.does]; if (o.does !== 'leaves') return o.n < p.n; const a = this.rest(o), b = this.rest(p); return a < b - .001 || a < b + .001 && o.n < p.n; }
  follow(p, dt, pace) {
    const b = p.b, g = p.way[0]; if (!g) { b.v = 0; return true; } const dx = g[0] - b.x, dz = g[1] - b.z, d = hyp(dx, dz); if (d < .03) { p.way.shift(); return this.follow(p, dt, pace); }
    let go = pace * (b.x > .6 && b.x < 1.4 ? .72 : 1); for (const o of this.people) if (o !== p && o.b.bus && o.does !== 'sits') { const ex = o.b.x - b.x, ez = o.b.z - b.z, e = hyp(ex, ez); if (e < GAP + .12 && ((ex * dx + ez * dz) / (e * d + 1e-6) > .35 || e < (p.does === 'leaves' ? .52 : .42) && o.does === p.does) && this.ahead(o, p)) go = 0; }
    b.v += (go - b.v) * Math.min(1, dt * 13); const k = Math.min(d, b.v * dt); b.x += dx / d * k; b.z += dz / d * k; if (b.v > .15) b.yaw = turnTo(b.yaw, Math.atan2(-dx, -dz), dt * 8); return false;
  }
  // arms and eyes: gesture g (see doing() in people.js) comes and goes softly, the eyes turn to face (1 = left, -1 = right)
  act(b, dt, g, face = 0) { if (g && (b.g === g || !(b.ga > .02))) { b.g = g; b.ga = Math.min(1, (b.ga || 0) + dt * 2.6); } else b.ga = Math.max(0, (b.ga || 0) - dt * 2.6); b.face = (b.face || 0) + (face - (b.face || 0)) * Math.min(1, dt * 2.4); }
  gait(b, dt) { b.swing += (Math.min(1, b.v * 1.1) - b.swing) * Math.min(1, dt * 9); b.phase += b.v * dt * STEP / Math.max(.3, b.swing); }
  rise(p, dt) { const b = p.b, q = p.seat; b.sit = Math.max(0, b.sit - dt * 2.3); const k = b.sit; b.z = q.z - .36 * (1 - k); b.y = FLOOR - .02 * k; b.x = q.x; return k === 0; }
  inside(p, dt, v) {
    const b = p.b; if (p.does === 'sits') {   // pays with a hand stretched forward ("uzatır mısın?"), then looks out of the window, ahead or at the neighbour, and into every bend
      b.v = 0; this.gait(b, dt); p.paid = (p.paid || 0) + dt; if (!((p.gaze = (p.gaze || 0) - dt) > 0)) { const k = R(), o = Math.sign(.05 - p.seat.x) || 1; p.gaze = 2 + R() * 5; p.view = k < .55 ? o * (.6 + R() * .35) : k < .82 ? (R() - .5) * .3 : -o * .6; }
      this.act(b, dt, p.paid > .7 && p.paid < 2.6 ? 5 : 0, clamp(p.view + (v.kmh > 8 ? clamp((v.turn || 0) * 1.6, -.8, .8) : 0), -.95, .95)); return; }
    this.act(b, dt, b.x < .6 && b.v < .3 && b.sit < .05 && (p.way?.length || p.does === 'yields') ? 2 : 0);
    if (p.does === 'enters') {
      if (!p.way.length) { b.v = 0; b.yaw = turnTo(b.yaw, 0, dt * 7); if (Math.abs(Math.sin(b.yaw / 2)) < .12) { b.yaw = 0; b.sit = Math.min(1, b.sit + dt * 2.3); const k = b.sit; b.x = p.seat.x; b.z = p.seat.z - .36 * (1 - k); b.y = FLOOR - .02 * k; if (k === 1) p.does = 'sits'; } this.gait(b, dt); return; }
      // waits at the door end until the neighbour has made room
      const q = p.seat, close = Math.abs(q.z - .36 - this.door) < .85 ? 4 : 2; if (p.way.length <= close && this.people.some(n => n.for === p && (!n.up || n.way.length))) b.v = 0; else this.follow(p, dt, 1.35);
    } else if (p.does === 'leaves') {
      if (!p.up) { if (this.people.some(n => n.for === p && n.way?.length > 0)) { b.v = 0; return; } p.up = this.rise(p, dt); return; }
      if (this.follow(p, dt, 1.4)) { const [x, z] = this.out(v, b.x, b.z); Object.assign(b, { bus: false, x, z, y: 0, yaw: b.yaw + v.yaw, lean: 0 }); p.does = 'goes'; p.clear = this.out(v, 1.95, this.door - 1.3); this.away(p, v); return; }
    } else if (p.does === 'yields') {
      if (!p.up) { p.up = this.rise(p, dt); return; }
      if (this.follow(p, dt, 1.2)) { const o = p.for, row = p.seat.z - .36, past = !o.b.bus || (o.does === 'leaves' ? o.way.length < 4 && (Math.abs(o.b.z - this.door) < Math.abs(row - this.door) - .35 || o.b.x > .7) : o.way.length < 2 && Math.abs(o.b.x - this.aisle) > Math.abs(p.seat.x - this.aisle) + .1 || o.does === 'sits'); if (!past) { b.v = 0; b.yaw = turnTo(b.yaw, Math.atan2(-(p.seat.x - b.x), -(row - b.z)), dt * 4); this.gait(b, dt); return; } p.for = null; p.does = 'enters'; p.way = [[this.aisle, row], [p.seat.x, row]]; }
    }
    b.y = climb(b.x); b.lean = clamp(1 - Math.abs(b.x - .98) / .42, 0, 1); this.gait(b, dt);
  }
  // at the stop: the first of the queue waves the dolmuş down, neighbours talk, who got off thanks with a hand on the heart
  greet(p, dt, v) {
    const b = p.b, s = p.stop, sp = b.v || 0; if (p.does === 'goes') return this.act(b, dt, p.t < 1.9 ? 3 : 0); if (b.sit) { b.ga = 0; return; }
    const ax = v.x - b.x, az = v.z - b.z, d = hyp(ax, az), come = s && s.wait[0] === p && v.kmh > 6 && d < 62 && d > 7 && (v.fx * ax + v.fz * az) / d < -.6; p.hail = come; if (come) return this.act(b, dt, 1);
    p.clock = (p.clock ?? p.look * 9) + dt; this.act(b, dt, p.pal && sp < .2 && p.goal === p.home && Math.sin(p.clock * .9 + (p.pal > 0 ? 0 : 3.14)) > .1 ? 4 : 0);
  }
  // after getting off: away along the pavement, the longer free way
  away(p, v) {
    const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), f = R() < .5 ? 1 : -1; let best = null, far = 0;
    for (const g of [f, -f]) { let d = 3; while (d < 26) { const x = p.b.x + v.fx * g * (d + 2) + rx * 1.1, z = p.b.z + v.fz * g * (d + 2) + rz * 1.1; if (buildingAt(x, z) || groundAt(x, z, 1).road) break; d += 2; } if (d > far + 4) { far = d; best = { x: p.b.x + v.fx * g * d + rx * (1 + R() * .8), z: p.b.z + v.fz * g * d + rz * (1 + R() * .8) }; } } p.goal = { ...best, yaw: 0, sit: 0 }; p.t = 0;
  }
  outside(p, dt, v) {
    const b = p.b, g = p.goal || p.home; this.greet(p, dt, v); let tx = g.x, tz = g.z; if (p.does === 'goes') { p.t += dt; if (p.clear) { [tx, tz] = p.clear; if (hyp(tx - b.x, tz - b.z) < .35) p.clear = null; } }
    // the vehicle stands between here and there: round its nearer end, never through it
    { const [ax, az] = this.in(v, b.x, b.z), [gx, gz] = this.in(v, tx, tz), e = this.spec.length / 2 + .55; if (ax < 1.2 && gx > 1.2 && Math.abs(az) < e + .5 && ax > -4 && Math.abs(gz) < e + 3) { const k = Math.sign(az) || 1; [tx, tz] = Math.abs(az) < e - .1 ? this.out(v, Math.min(ax, -1.65), k * (e + .1)) : this.out(v, 1.9, k * (e + .1)); } }
    let dx = tx - b.x, dz = tz - b.z; const d = hyp(dx, dz), up = d > .12 || !g.sit; if (up && b.sit > 0) { b.sit = Math.max(0, b.sit - dt * 1.8); b.y = -.06 * b.sit; b.v = 0; this.gait(b, dt); return; }
    const pace = p.does === 'goes' ? 1.25 + (p.look * 3 % 1) * .2 : 1.35 + (p.look * 3 % 1) * .3; let go = d > .1 ? Math.min(pace, d * 2.5 + .15) : 0, px = 0, pz = 0;
    // keep an arm's length from everybody else, and off the vehicle
    for (const q of [this.people, this.passers]) for (let o of q) { if (o === p || o.b?.bus) continue; if (!o.b) { if (Math.abs(o.x - b.x) > 1 || Math.abs(o.z - b.z) > 1) continue; o = { b: o }; } const ex = b.x - o.b.x, ez = b.z - o.b.z, e = hyp(ex, ez) || .01; if (e < GAP) { const k = (GAP - e) * 3; px += ex / e * k; pz += ez / e * k; } if (e < .95 && d > .1 && -(ex * dx + ez * dz) / (e * d) > .6) { go *= o.b.v > .3 ? .6 : .35; px += -dz / d * .5; pz += dx / d * .5; } }
    const [lx, lz] = this.in(v, b.x, b.z), half = this.spec.length / 2 + .2; if (Math.abs(lz) < half && Math.abs(lx) < 1.42) { const k = (1.42 - Math.abs(lx)) * 4 * (Math.sign(lx) || 1), c = Math.cos(v.yaw), s = Math.sin(v.yaw); px += c * k; pz -= s * k; }
    // and round the posts of the shelter, trees and lamp posts
    const s = p.stop; if (s && d > .12 && !b.sit && hyp(b.x - s.x, b.z - s.z) < 4) { const ax = b.x - s.x, az = b.z - s.z, al = ax * s.dx + az * s.dz, sd = ax * s.rx + az * s.rz; for (const [q, u] of [[-.32, 1.7], [-.32, -1.7], [.93, 1.7], [.93, -1.7], [-.55, -2.43]]) { const e1 = sd - q, e2 = al - u, e = hyp(e1, e2) || .01; if (e < .36) { const k = (.36 - e) * 6 / e; px += (s.rx * e1 + s.dx * e2) * k; pz += (s.rz * e1 + s.dz * e2) * k; } } }
    if (d > .12 && collide(b.x, b.z, .27, 0)) { px += (push.x - b.x) * 5; pz += (push.z - b.z) * 5; }
    b.v += (go - b.v) * Math.min(1, dt * 6); const mx = (d > .02 ? dx / d * b.v : 0) + px, mz = (d > .02 ? dz / d * b.v : 0) + pz; b.x += mx * dt; b.z += mz * dt; const sp = hyp(mx, mz);
    if (sp > .25 && d > .12) b.yaw = turnTo(b.yaw, Math.atan2(-mx, -mz), dt * 7); else { b.yaw = turnTo(b.yaw, g.yaw, dt * 4); if (g.sit && d < .12) { b.sit = Math.min(1, b.sit + dt * 1.5); b.y = -.06 * b.sit; } }
    const was = b.v; b.v = Math.min(pace, sp); this.gait(b, dt); b.v = was; if (p.does === 'goes' && !p.clear && (d < .4 || p.t > 40) ) p.does = 'gone';
  }
}
