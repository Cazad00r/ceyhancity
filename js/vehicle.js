// The minibus: engine, clutch, gearbox, steering, brakes, springs, doors, body contact. No drawing here (see busbody.js).
import { carOf } from './fleet.js';
import { groundAt, collide, push, inWater, W, openAt } from './world.js';

// top speed (m/s) and pull (m/s²) of each gear; index 0 is neutral, 'R' is reverse
const GEAR = { R: [5, 2.3], 1: [6.5, 2.9], 2: [11.5, 2.1], 3: [17.5, 1.5], 4: [24, 1.1], 5: [31, .8] };
const go = (x, to, d) => x + Math.max(-d, Math.min(d, to - x));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Vehicle {
  constructor() { this.spec = carOf(); this.auto = true; this.gear = 1; this.v = 0; this.lights = false; this.wipers = false; this.hazard = false; this.signal = 0; this.horn = false; this.load = 0; }
  reset(x, z, yaw) {
    Object.assign(this, { x, z, yaw, v: 0, vy: 0, steer: 0, gear: 1, rpm: .15, hand: false, door: 0, doorOpen: false, pitch: 0, roll: 0, sway: 0, dive: 0, spin: 0, acc: 0, road: null, bump: 0, odo: 0, shiftT: 0, rest: 0, thr: 0, press: 0, clutch: 1, turn: 0, slide: 0, kx: 0, kz: 0, kw: 0, shock: 0, ang: 0, heave: 0, rv: 0, pv: 0, hv: 0, t: 0, off: undefined });
    const g = groundAt(x, z, 50); this.y = g.y; this.road = g.road;
  }
  // yaw 0 looks north (-z); positive yaw turns left
  get fx() { return -Math.sin(this.yaw); }
  get fz() { return -Math.cos(this.yaw); }
  get kmh() { return Math.abs(this.v) * 3.6; }
  setGear(g) { if (g === this.gear) return; if (g === 'R' && this.v > 1.5 || g !== 'R' && this.v < -1.5) return false; this.gear = g; this.shiftT = this.auto ? .42 : .3; this.rest = .9; return true; }
  shift(d) { const o = ['R', 0, 1, 2, 3, 4, 5], i = clamp(o.indexOf(this.gear) + d, 0, 6); return this.setGear(o[i]); }

  // input: { steer -1..1 (right is +), gas 0..1, brake 0..1 }
  step(dt, input) {
    const v0 = this.v, sp = Math.abs(this.v), pr0 = this.press; this.bump = Math.max(0, this.bump - dt * 3); this.shiftT = Math.max(0, this.shiftT - dt); this.rest = Math.max(0, this.rest - dt);
    const gr = groundAt(this.x, this.z, this.y), wasOff = this.off; this.road = gr.road;
    const off = this.off = !gr.road, g = GEAR[this.gear], dir = this.gear === 'R' ? -1 : 1, mass = 1 + this.load * .016;   // every passenger weighs
    if (wasOff !== undefined && off !== wasOff && sp > .8) this.hv += Math.min(.5, .12 + sp * .03) * (off ? 1 : -1);                                 // over the kerb
    let a = 0;
    const gas = this.doorOpen || this.limp && this.kmh > 18 ? 0 : input.gas;                    // the doors block the throttle
    this.thr = go(this.thr, gas, dt * (gas > this.thr ? 3.4 : 9)); const thr = this.thr;        // the engine answers a little late
    if (g) {
      // n: speed of the wheels seen from the engine. The clutch is open during a shift and slips while moving off
      const n = Math.max(0, this.v * dir) / g[0], open = this.shiftT > 0; this.clutch = open ? 0 : Math.min(1, this.clutch + dt * 4.5);
      const want = open ? .16 + thr * .25 : Math.max(.14 + thr * .22 * Math.max(0, 1 - n * 3), n), d = want - this.rpm; this.rpm += d * Math.min(1, dt * (open ? 5 : 4 + this.clutch * 9));
      const e = Math.max(n, .24), low = this.gear === 1 || this.gear === 'R' ? 1 : clamp(.16 + n * 2.9, .16, 1), torque = n > 1.02 ? 0 : low * (1 - ((e - .5) / .68) ** 2) * (n > .92 ? (1.02 - n) * 10 : 1);
      if (!open) {
        a += dir * g[1] * 1.08 * thr * torque * this.clutch * (this.pull || 1) * this.spec.pull / mass;
        if (this.rpm > n + .06 && sp > 1 && this.clutch < .7) this.pv -= dir * (this.rpm - n) * .05;                        // a small jerk as the clutch bites
        if (low < .45 && thr > .4 && sp > .5) this.hv += Math.sin(this.t * 60) * .012;                                       // too high a gear: the body shudders
      }
      if (sp > .3) a -= Math.sign(this.v) * (1 - Math.min(1, thr * 4)) * this.clutch * (.16 + (1.5 - (this.gear === 'R' ? 0 : this.gear) * .17) * Math.min(1.2, n)) / mass; else if (n > 1) a -= dir;
      if (n > 1.02) a -= Math.sign(this.v) * (n - 1) * 9;
      if (this.auto && !open && this.gear > 1 && sp < 1.5) this.setGear(1); else if (this.auto && !open && this.gear !== 'R' && !(this.rest > (pr0 > .2 ? .45 : 0))) {
        if (n > .6 + .28 * thr && this.gear < 5 && thr > .05) this.setGear(this.gear + 1);
        else if (this.gear > 1 && n < .24 + .2 * thr && this.v < GEAR[this.gear - 1][0] * .84) this.setGear(this.gear - 1);
      }
    } else { this.clutch = 0; this.rpm += (.14 + thr * .84 - this.rpm) * Math.min(1, dt * (thr > .05 ? 4.5 : 2.6)); }
    a -= Math.sin(this.pitch) * 9.8 * .55;                        // slopes
    const drag = .1 * Math.sign(this.v) + this.v * sp * .0011 + (off ? this.v * .16 : 0);
    // the pedal is gentle at first and bites deeper down; full buses need longer
    this.press = go(this.press, input.brake, dt * (input.brake > this.press ? 5.5 : 9)); const pr = this.press; let stop = pr * (.52 + .48 * pr) * 7.8 / (1 + this.load * .007) * (1 - .16 * (this.slick || 0)) + (this.hand ? 5 : 0);
    this.v += a * dt;
    const dv = (Math.abs(drag) + stop) * dt; this.v = Math.abs(this.v) <= dv && (Math.abs(a) < stop + .35) ? 0 : this.v - Math.sign(this.v) * dv;

    // steering: heavy while standing, lighter when rolling; the front wheels push wide when the turn is too fast
    const k = (input.steer - this.steer) * Math.min(1, dt * 14), most = (2.4 + Math.min(2.6, sp * .9)) * dt; this.steer += clamp(k, -most, most);
    // The faster, the less the front wheels turn: at full lock the tyres are then just past their limit, so the wheel feels the same at every speed
    const reach = Math.min(this.spec.lock, Math.atan(this.spec.grip * 1.25 * this.spec.base * (1 + sp * sp * .0016) / (sp * sp + .1)) + .015), ang = this.ang = this.steer * reach;
    let w = -this.v * Math.tan(ang) / (this.spec.base * (1 + sp * sp * .0016)); const grip = this.spec.grip * (1 - .12 * (this.slick || 0)) * Math.sqrt(1 - Math.min(.6, (stop / 12) ** 2)) * (off ? .8 : 1) / Math.max(1, sp), ask = Math.abs(w) / grip; this.slide = Math.max(0, ask - 1); w = Math.sign(w) * grip * (ask < .7 ? ask : .7 + .3 * Math.tanh((ask - .7) / .3));
    this.turn += (w - this.turn) * Math.min(1, dt * (sp < 3 ? 30 : 15)); w = this.turn;
    this.yaw += w * dt;
    // the yaw point is the rear axle
    const back = this.spec.base * .5; this.x += this.fx * this.v * dt - Math.cos(this.yaw) * w * back * dt; this.z += this.fz * this.v * dt + Math.sin(this.yaw) * w * back * dt;
    // what is left of a knock: the body slides and turns a little further
    this.x += this.kx * dt; this.z += this.kz * dt; this.yaw += this.kw * dt; const calm = Math.exp(-dt * 5.5); this.kx *= calm; this.kz *= calm; this.kw *= calm; this.shock *= Math.exp(-dt * 7);
    this.contact(dt);

    const b = W.bounds; this.edge = false;
    if (this.x < b.x0 + 15 || this.x > b.x1 - 15 || this.z < b.z0 + 15 || this.z > b.z1 - 15) { this.x = clamp(this.x, b.x0 + 15, b.x1 - 15); this.z = clamp(this.z, b.z0 + 15, b.z1 - 15); this.v *= .9; this.edge = true; }
    // the site fence stops the bus; should it ever slip through, it goes back to where it last stood
    if (openAt(this.x, this.z)) { this.okx = this.x; this.okz = this.z; } else if (this.okx !== undefined) { this.x = this.okx; this.z = this.okz; this.v = 0; }
    const d = this.v < 0 ? -4.4 : 4.4; if (!openAt(this.x + this.fx * d, this.z + this.fz * d)) this.edge = true;
    this.wet = off && this.y < 1 && inWater(this.x, this.z);

    // height and slope from the ground under both axles
    const h = this.spec.base * .5, yf = groundAt(this.x + this.fx * h, this.z + this.fz * h, this.y).y, yr = groundAt(this.x - this.fx * h, this.z - this.fz * h, this.y).y, t = (yf + yr) / 2;
    if (this.y > t + .25) { this.vy -= 14 * dt; this.y = Math.max(t, this.y + this.vy * dt); if (this.y === t) { this.bump = Math.min(1, -this.vy / 8); this.vy = 0; } } else { this.y += (t - this.y) * Math.min(1, dt * 14); this.vy = 0; }
    this.pitch += (Math.atan2(yf - yr, this.spec.base) - this.pitch) * Math.min(1, dt * 8);
    this.acc = (this.v - v0) / dt; this.lat = w * this.v; this.t += dt;
    // the body hangs on springs: it leans out of bends, nods when braking and settles after a stop
    const soft = this.spec.soft || 1, spring = (x, v, to, k, c) => v + ((to - x) * k - v * c) * dt;
    this.rv = spring(this.sway, this.rv, clamp(this.lat * .0165 * soft, -.085, .085), 46, 6.2); this.sway = clamp(this.sway + this.rv * dt, -.11, .11);
    this.pv = spring(this.dive, this.pv, clamp(this.acc * .0098 * soft, -.055, .034), 52, 6); this.dive = clamp(this.dive + this.pv * dt, -.075, .05);
    this.hv = spring(this.heave, this.hv + (Math.sin(this.odo * 1.9) + Math.sin(this.odo * 3.3 + 1)) * Math.min(1, sp / 14) * (off ? .02 : .006), 0, 90, 7); this.heave = clamp(this.heave + this.hv * dt, -.09, .09);
    this.spin += this.v * dt / .42; this.odo += Math.abs(this.v) * dt;
    this.door += clamp((this.doorOpen ? 1 : 0) - this.door, -dt * 1.6, dt * 1.6);
  }
  contact() {
    const e = this.spec.length / 2 - 1.1; for (const o of [e, 0, -e]) {
      const x = this.x + this.fx * o, z = this.z + this.fz * o;
      if (!collide(x, z, 1.08, this.y - 0)) continue;
      const dx = push.x - x, dz = push.z - z; this.x += dx; this.z += dz;
      // the blow splits: the part against the wall bounces back a little, the part along it slides on
      const nx = push.nx, nz = push.nz, nf = this.fx * nx + this.fz * nz, into = -(nf * this.v + nx * this.kx + nz * this.kz); if (into <= .05) continue;
      const J = into * 1.12, side = this.fz * nx - this.fx * nz; this.v += J * nf; this.v *= 1 - Math.min(.3, into * .035) * (1 - nf * nf); this.kx += (nx - this.fx * nf) * J * .55; this.kz += (nz - this.fz * nf) * J * .55; this.kw = clamp(this.kw + side * o * J * .045, -1.6, 1.6);
      if (into > .4) this.knock(into, nf, side); if (into > 1.5) this.hit = Math.max(this.hit || 0, into);
    }
  }
  // body and camera feel a blow: nf < 0 from the front, side > 0 from one side
  knock(into, nf, side) { const k = Math.min(7, into); this.shock = Math.max(this.shock, k / 7); this.pv += nf * k * .09; this.rv += side * k * .11; this.hv += k * .07; this.bump = Math.max(this.bump, Math.min(1, into / 9)); }
}
