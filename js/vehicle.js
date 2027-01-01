// The minibus: engine, gearbox, steering, brakes, doors, body contact. No drawing here (see busbody.js).
import { carOf } from './fleet.js';
import { groundAt, collide, push, inWater, W, openAt } from './world.js';

// top speed (m/s) and pull (m/s²) of each gear; index 0 is neutral, 'R' is reverse
const GEAR = { R: [5, 2.3], 1: [6.5, 2.9], 2: [11.5, 2.1], 3: [17.5, 1.5], 4: [24, 1.1], 5: [31, .8] };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Vehicle {
  constructor() { this.spec = carOf(); this.auto = true; this.gear = 1; this.v = 0; this.lights = false; this.wipers = false; this.hazard = false; this.signal = 0; this.horn = false; }
  reset(x, z, yaw) {
    Object.assign(this, { x, z, yaw, v: 0, vy: 0, steer: 0, gear: 1, rpm: .15, hand: false, door: 0, doorOpen: false, pitch: 0, roll: 0, sway: 0, dive: 0, spin: 0, acc: 0, road: null, bump: 0, odo: 0, shiftT: 0 });
    const g = groundAt(x, z, 50); this.y = g.y; this.road = g.road;
  }
  // yaw 0 looks north (-z); positive yaw turns left
  get fx() { return -Math.sin(this.yaw); }
  get fz() { return -Math.cos(this.yaw); }
  get kmh() { return Math.abs(this.v) * 3.6; }
  setGear(g) { if (g === this.gear) return; if (g === 'R' && this.v > 1.5 || g !== 'R' && this.v < -1.5) return false; this.gear = g; this.shiftT = .28; return true; }
  shift(d) { const o = ['R', 0, 1, 2, 3, 4, 5], i = clamp(o.indexOf(this.gear) + d, 0, 6); return this.setGear(o[i]); }

  // input: { steer -1..1 (right is +), gas 0..1, brake 0..1 }
  step(dt, input) {
    const v0 = this.v; this.bump = Math.max(0, this.bump - dt * 3); this.shiftT = Math.max(0, this.shiftT - dt);
    const gr = groundAt(this.x, this.z, this.y); this.road = gr.road;
    const off = !gr.road, g = GEAR[this.gear], dir = this.gear === 'R' ? -1 : 1;
    let a = 0;
    const gas = this.doorOpen || this.limp && this.kmh > 18 ? 0 : input.gas;                    // the doors block the throttle
    if (g) {
      const r = Math.max(0, this.v * dir) / g[0]; this.rpm += ((this.shiftT ? .2 : clamp(.14 + r * .86 + (r < .1 ? gas * .2 : 0), .14, 1.05)) - this.rpm) * Math.min(1, dt * 9);
      const low = this.gear === 1 || this.gear === 'R' ? 1 : clamp(.12 + r * 2.4, .12, 1);   // high gear at low speed pulls badly
      const torque = r > 1 ? 0 : low * (1 - Math.max(0, r - .75) * 3.2);
      if (!this.shiftT) a += dir * g[1] * gas * torque * (this.pull || 1) * this.spec.pull;
      if (gas < .05 || r > 1) a -= Math.sign(this.v) * (.25 + .9 * r) * (Math.abs(this.v) > .3 ? 1 : 0);
      if (this.auto && !this.shiftT && this.gear !== 'R') {
        if (r > .88 && this.gear < 5 && gas > .1) this.setGear(this.gear + 1);
        else if (this.gear > 1 && this.v < GEAR[this.gear - 1][0] * (gas > .8 ? .62 : .5)) this.setGear(this.gear - 1);
      }
    } else this.rpm += (.14 + gas * .8 - this.rpm) * Math.min(1, dt * 5);
    a -= Math.sin(this.pitch) * 9.8 * .55;                        // slopes
    const drag = .1 * Math.sign(this.v) + this.v * Math.abs(this.v) * .0011 + (off ? this.v * .16 : 0);
    let stop = input.brake * 7.2 + (this.hand ? 5 : 0);
    this.v += a * dt;
    const dv = (Math.abs(drag) + stop) * dt; this.v = Math.abs(this.v) <= dv && (Math.abs(a) < stop + .35) ? 0 : this.v - Math.sign(this.v) * dv;

    // steering: the wheel follows the hand, the turn is limited by grip so the bus does not spin
    this.steer += (input.steer - this.steer) * Math.min(1, dt * 9);
    const ang = this.steer * this.spec.lock / (1 + Math.abs(this.v) * .045);
    let w = -this.v * Math.tan(ang) / this.spec.base; const grip = this.spec.grip / Math.max(1, Math.abs(this.v)); w = clamp(w, -grip, grip);
    this.yaw += w * dt;
    // the yaw point is the rear axle
    const back = this.spec.base * .5; this.x += this.fx * this.v * dt - Math.cos(this.yaw) * w * back * dt; this.z += this.fz * this.v * dt + Math.sin(this.yaw) * w * back * dt;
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
    this.acc = (this.v - v0) / dt; this.lat = w * this.v;
    this.sway += (clamp(this.lat * .014, -.07, .07) - this.sway) * Math.min(1, dt * 5);
    this.dive += (clamp(this.acc * .009, -.05, .03) - this.dive) * Math.min(1, dt * 6);
    this.spin += this.v * dt / .42; this.odo += Math.abs(this.v) * dt;
    this.door += clamp((this.doorOpen ? 1 : 0) - this.door, -dt * 1.6, dt * 1.6);
  }
  contact() {
    const e = this.spec.length / 2 - 1.1; for (const o of [e, 0, -e]) {
      const x = this.x + this.fx * o, z = this.z + this.fz * o;
      if (!collide(x, z, 1.08, this.y - 0)) continue;
      const dx = push.x - x, dz = push.z - z; this.x += dx; this.z += dz;
      const side = -(this.fx * push.nz - this.fz * push.nx); this.yaw += side * o * .004 * Math.min(6, Math.abs(this.v));
      const into = -(this.fx * push.nx + this.fz * push.nz) * this.v;
      if (into > .4) { if (into > 1.5) { this.bump = Math.min(1, into / 6); this.hit = Math.max(this.hit || 0, into); } this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), into * 1.15); }
    }
  }
}
