// The minibus: engine, clutch, gearbox, steering, brakes, springs, doors, body contact. No drawing here (see busbody.js).
import { carOf } from './fleet.js';
import { groundAt, collide, push, inWater, W, openAt } from './world.js';

// top speed (m/s) and pull (m/s²) of each gear; index 0 is neutral, 'R' is reverse
const GEAR = { R: [5, 2.3], 1: [6.5, 2.9], 2: [11.5, 2.1], 3: [17.5, 1.5], 4: [24, 1.1], 5: [31, .8] };
const CREEP = 1.45;   // m/s, walking pace
const go = (x, to, d) => x + Math.max(-d, Math.min(d, to - x));
// what the tyres feel of the road itself: kerb stones, lids, mended holes, rails. Every entry is a strip (ends, half width, height);
// a tyre climbs onto it over some centimetres, as it is round
export function bumpAt(x, z) {
  const l = W.rough?.at(x, z); if (!l) return 0; let h = 0;
  for (let i = 0; i < l.length; i++) { const s = l[i], dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))), ex = x - s[0] - dx * t, ez = z - s[1] - dz * t, d = Math.sqrt(ex * ex + ez * ez) - s[4]; if (d >= .2) continue; const k = d <= 0 ? 1 : 1 - d / .2, q = s[5] * k * k * (3 - 2 * k); if (Math.abs(q) > Math.abs(h)) h = q; }
  return h;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Vehicle {
  constructor() { this.spec = carOf(); this.auto = true; this.gear = 1; this.v = 0; this.lights = false; this.wipers = false; this.hazard = false; this.signal = 0; this.horn = false; this.load = 0; }
  reset(x, z, yaw) {
    Object.assign(this, { x, z, yaw, v: 0, vy: 0, steer: 0, gear: 1, rpm: .15, hand: false, door: 0, doorOpen: false, pitch: 0, roll: 0, sway: 0, dive: 0, spin: 0, acc: 0, road: null, bump: 0, hop: 0, hopV: 0, ux: [0, 0, 0, 0], odo: 0, shiftT: 0, rest: 0, thr: 0, press: 0, clutch: 1, turn: 0, slide: 0, kx: 0, kz: 0, kw: 0, shock: 0, ang: 0, heave: 0, rv: 0, pv: 0, hv: 0, t: 0, off: undefined, hold: 0, calm: 0, jerk: 0, lean: 0, nod: 0, lv: 0, nv: 0, slip: 0, hit: 0, wy: this.wy || [0, 0, 0, 0] }); this.wy.fill(0);
    const g = groundAt(x, z, 50); this.y = g.y; this.road = g.road;
  }
  // yaw 0 looks north (-z); positive yaw turns left
  get fx() { return -Math.sin(this.yaw); }
  get fz() { return -Math.cos(this.yaw); }
  get kmh() { return Math.abs(this.v) * 3.6; }
  setGear(g) { if (g === this.gear) return; if (g === 'R' && this.v > 1.5 || g !== 'R' && this.v < -1.5) return false; this.gear = g; this.shiftT = this.auto ? .36 : .3; this.rest = .9; return true; }
  shift(d) { const o = ['R', 0, 1, 2, 3, 4, 5], i = clamp(o.indexOf(this.gear) + d, 0, 6); return this.setGear(o[i]); }

  // input: { steer -1..1 (right is +), gas 0..1, brake 0..1 }
  step(dt, input) {
    const v0 = this.v, sp = Math.abs(this.v), pr0 = this.press; this.bump = Math.max(0, this.bump - dt * 3); this.shiftT = Math.max(0, this.shiftT - dt); this.rest = Math.max(0, this.rest - dt);
    const gr = groundAt(this.x, this.z, this.y), wasOff = this.off; this.road = gr.road;
    const off = this.off = !gr.road, g = GEAR[this.gear], dir = this.gear === 'R' ? -1 : 1, mass = 1 + this.load * .016;   // every passenger weighs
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
      // rolling in D without a pedal: the idling engine keeps a walking pace, so that the last metres to a stop are done with the brake alone. Once it stands, it stands
      if (this.auto && !open && low === 1 && thr < .06 && pr0 < .04 && !this.hand && !this.doorOpen && sp > .3 && sp < CREEP) a += dir * (Math.min(1, (CREEP - sp) * 2) * .5 + .32);
      if (this.auto && !open && this.gear > 1 && sp < 1.5) this.setGear(1); else if (this.auto && !open && this.gear !== 'R' && !(this.rest > (pr0 > .2 ? .45 : 0))) {
        if (n > .6 + .28 * thr + (this.pitch > .03 ? .08 : 0) && this.gear < 5 && thr > .05 && Math.abs(this.lat || 0) < 2.6) this.setGear(this.gear + 1);   // not in the middle of a bend, later on a slope
        else if (this.gear > 1 && n < .24 + .2 * thr && this.v < GEAR[this.gear - 1][0] * .84) this.setGear(this.gear - 1);
      }
    } else { this.clutch = 0; this.rpm += (.14 + thr * .84 - this.rpm) * Math.min(1, dt * (thr > .05 ? 4.5 : 2.6)); }
    a -= Math.sin(this.pitch) * 9.8 * .55;                        // slopes
    const drag = .1 * Math.sign(this.v) + this.v * sp * .0011 + (off ? this.v * .16 : 0);
    // the pedal is gentle at first and bites deeper down; full buses need longer
    this.press = go(this.press, input.brake, dt * (input.brake > this.press ? 5.5 : 9)); const pr = this.press; let stop = pr * (.52 + .48 * pr) * 7.8 / (1 + this.load * .007) * (1 - .2 * (this.slick || 0));
    // a practised foot: just before a halt it lets go a little, so nobody nods; and braking gently towards a stop, it ends at the sign and not two metres beside it
    if (pr > .04 && pr < .8) { if (this.aim > .4 && sp > 1.5) { const d = sp * sp / (2 * stop + .01), q = d / this.aim; if (q > .75 && q < 1.3) stop *= clamp(q, .84, 1.16); } stop *= .5 + .5 * Math.min(1, sp / 1.3); } if (this.hand) stop += 5;
    // standing on a slope: the brakes stay on for a moment after the pedal is let go, until the engine pulls
    if (this.v === 0 && pr > .15) this.hold = 1.7; else if (this.hold > 0) this.hold = thr > .12 && a * dir > .35 ? 0 : this.hold - dt; if (this.hold > 0) stop += 3;
    this.v += a * dt;
    const dv = (Math.abs(drag) + stop) * dt; this.v = Math.abs(this.v) <= dv && (Math.abs(a) < stop + .35) ? 0 : this.v - Math.sign(this.v) * dv;

    // steering: the road wheels follow the hand within a picture or two; they push wide when the turn is too fast
    const k = (input.steer - this.steer) * (1 - Math.exp(-dt * 45)), most = 9 * dt; this.steer += clamp(k, -most, most);
    // The faster, the less the front wheels turn: at full lock the tyres are then just past their limit, so the wheel feels the same at every speed
    const reach = Math.min(this.spec.lock, Math.atan(this.spec.grip * 1.25 * this.spec.base * (1 + sp * sp * .0016) / (sp * sp + .1)) + .015), ang = this.ang = this.steer * reach;
    let w = -this.v * Math.tan(ang) / (this.spec.base * (1 + sp * sp * .0016)); const grip = this.spec.grip * (1 - .18 * (this.slick || 0)) * Math.sqrt(1 - Math.min(.6, (stop / 12) ** 2)) * (off ? .8 : 1) / Math.max(1, sp), ask = Math.abs(w) / grip; this.slide = Math.max(0, ask - 1); w = Math.sign(w) * grip * (ask < .7 ? ask : .7 + .3 * Math.tanh((ask - .7) / .3));
    // hands at rest on a wheel that is nearly straight: the vehicle follows the street by itself, a few degrees and no more. Any turn of the wheel ends it at once
    const g1 = gr.seg, easy = this.help !== false && g1 && !off && sp > 4 && Math.abs(input.steer) < .022 && !this.signal; this.rested = easy ? Math.min(1, (this.rested || 0) + dt * 1.6) : 0;
    if (this.rested > .5) { const dx = W.nx[g1.b] - W.nx[g1.a], dz = W.nz[g1.b] - W.nz[g1.a], l = Math.hypot(dx, dz) || 1, c = (this.fx * dx + this.fz * dz) / l, s = (this.fx * dz - this.fz * dx) / l * Math.sign(c); if (Math.abs(s) < .16 && l > 8) w -= clamp(s * 1.1, -.07, .07) * (this.rested * 2 - 1); }
    this.turn += (w - this.turn) * Math.min(1, dt * (sp < 3 ? 30 : 17 + Math.min(5, sp * .4))); w = this.turn;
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
    // Four wheels on the road. Each follows kerbs, lids and patches; the body hangs on springs between them: it leans out of bends, nods when
    // braking, is lifted at the corner that meets a bump and settles after a stop.
    const wy = this.wy, zf = h - this.spec.axle, zr = -h - this.spec.axle, fx = this.fx, fz = this.fz, ux = this.ux; let blow = 0; for (let i = 0; i < 4; i++) { const s = i & 1 ? .8 : -.8, q = i < 2 ? zf : zr, u = this.y > t + .25 ? 0 : bumpAt(this.x + fx * q - fz * s, this.z + fz * q + fx * s); { const d = u - ux[i]; ux[i] = u; if (d > 0 && sp > 1) blow += Math.min(d, .1) * Math.min(sp, 16); } wy[i] += clamp(u - wy[i], -dt * 2.4, dt * 3.4); }
    const full = clamp(this.load / 15, 0, 1), soft = (this.spec.soft || 1) * (.88 + .34 * full), up = (wy[0] + wy[1] + wy[2] + wy[3]) / 4, tip = (wy[0] + wy[1] - wy[2] - wy[3]) / 2 / this.spec.base, tilt = (wy[1] + wy[3] - wy[0] - wy[2]) / 2 / 1.6, spring = (x, v, to, k, c) => v + ((to - x) * k - v * c) * dt;
    this.rv = spring(this.sway, this.rv, clamp(-this.lat * .0165 * soft, -.085, .085) + tilt, 48 - 12 * full, 5.6 + 1.6 * full); this.sway = clamp(this.sway + this.rv * dt, -.12, .12);
    this.pv = spring(this.dive, this.pv, clamp(this.acc * .0098 * soft, -.055, .034) + tip, 55 - 14 * full, 5.3 + 2 * full); this.dive = clamp(this.dive + this.pv * dt, -.08, .055);
    this.blow = blow; const kick = blow * (1.25 - .5 * full) * (this.spec.soft ? 1.1 : 1), h0 = this.hv;   // the far edge of a hole hits the tyre, the faster the harder; an empty dolmuş hops, a full one wallows
    this.hv = spring(this.heave, this.hv + kick + (Math.sin(this.odo * 1.9) + Math.sin(this.odo * 3.3 + 1)) * Math.min(1, sp / 14) * (off ? .02 : .005) * (1.25 - .5 * full), up - .03 * full, 108 - 50 * full, 6.4 + 2.2 * full); this.heave = clamp(this.heave + this.hv * dt, -.11, .13);
    this.hopV = spring(this.hop || 0, (this.hopV || 0) - (this.hv - h0) * 1.1, 0, 150, 11); this.hop = clamp((this.hop || 0) + this.hopV * dt, -.02, .06);   // who sits is pressed into the seat and leaves it for a moment
    // what the people on board feel: the jerk (how suddenly the pull changes), and their own swaying, slower than the body's
    const was = this.calm; this.calm += (this.acc - was) * Math.min(1, dt * 9); this.jerk = (this.calm - was) / dt; this.nv = spring(this.nod, this.nv, clamp(this.acc * .017, -.1, .06), 34, 4.6); this.nod = clamp(this.nod + this.nv * dt, -.12, .09); this.lv = spring(this.lean, this.lv, clamp(-this.lat * .02, -.1, .1), 30, 4.8); this.lean = clamp(this.lean + this.lv * dt, -.12, .12);
    this.spin += this.v * dt / .42; this.odo += Math.abs(this.v) * dt;
    this.door += clamp((this.doorOpen ? 1 : 0) - this.door, -dt * (this.spec.doorV || 1.6), dt * (this.spec.doorV || 1.6));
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
  knock(into, nf, side) { const k = Math.min(7, into); this.shock = Math.max(this.shock, k / 7); this.pv += nf * k * .09; this.rv -= side * k * .11; this.hv += k * .07; this.bump = Math.max(this.bump, Math.min(1, into / 9)); }
}
