// What the faces of the passengers show: who speaks moves the lips, hard braking and bumps make eyes wide and then sulky, getting on and off and a kept wish bring a smile, a calm ride makes some of them nod off.
// Rules only: a mood is [mouth open 0..1, startled 0..1, smile -1..1, lids 0..1]; people.js draws it.
const ease = (a, b, k) => a + (b - a) * Math.min(1, k);
export class Moods {
  constructor() { this.t = 0; this.still = 0; this.was = 0; }
  // everybody aboard jumps: k 0..1
  fright(people, k = 1) { this.still = 0; for (const p of people) if (p.b.bus) { p.shock = Math.max(p.shock || 0, k * (.75 + (p.look * 19 % 1) * .25)); p.sulk = 5 + (p.look * 23 % 1) * 5; p.glad = 0; } }
  // somebody is pleased for s seconds
  glad(p, s = 4) { if (p) { p.glad = Math.max(p.glad || 0, s); p.sulk = 0; } }
  // v: the vehicle, comfort 0..100, says: the voice that is speaking now (or nothing)
  step(dt, people, v, comfort, says) {
    this.t += dt; const hard = Math.max(Math.abs(v.acc || 0) - 5.2, (Math.abs(v.lat || 0) - 4.6) * .8), rough = hard > 0; if (rough && !this.was) this.fright(people, .55 + Math.min(.45, hard * .2)); this.was = rough; this.still += dt;
    for (const p of people) {
      const m = p.mood ||= [0, 0, 0, 0], r = p.look, t = this.t; if (!p.b.bus && !(p.does === 'goes')) { p.shock = 0; }
      if (p.does !== p.did) { if (p.does === 'enters' || p.does === 'goes') this.glad(p, 4.5); p.did = p.does; }
      p.shock = Math.max(0, (p.shock || 0) - dt * .62); p.sulk = Math.max(0, (p.sulk || 0) - dt); p.glad = Math.max(0, (p.glad || 0) - dt);
      p.mumble = Math.max(0, (p.mumble || 0) - dt); const talks = p.mumble > 0 || says && p.voice === says && p.b.bus;   // syllables: about five a second, never quite even, with small stops between the words
      const open = talks ? Math.max(0, .5 + .5 * Math.sin(t * 27 + Math.sin(t * 9.1) * 1.7)) * (.45 + .55 * Math.max(0, Math.sin(t * 7.3 + Math.sin(t * 3.7) * 2))) : Math.max(0, p.shock - .45) * 1.1;
      const sleepy = p.does === 'sits' && !talks && r * 41 % 1 < .2 && this.still > 14 + (r * 67 % 1) * 20 && v.kmh > 8 && !p.asks;
      m[0] = ease(m[0], open, dt * 22); m[1] = ease(m[1], Math.min(1, p.shock * 1.5), dt * 16);
      m[2] = ease(m[2], p.glad > 0 ? .9 : p.sulk > 0 ? -.7 : comfort < 70 ? -.35 : (r * 29 % 1) * .45 + (comfort > 95 ? .1 : 0), dt * 5); m[3] = ease(m[3], sleepy ? 1 : 0, dt * (sleepy ? 1.2 : 12));
    }
  }
}
