// Keeps the game at the wanted number of frames a second. No drawing in here, only decisions.
// A rung is one step of the ladder: [part of the full resolution, level of detail]. Late frames go down a rung within a second,
// a long calm stretch tries one rung up, and the rung that was too much is left alone for the rest of the day's play (main.js forgets it after three days): a picture that
// keeps trying to get sharper is late for some seconds every time, and that is what the player feels. When going all the way down does not help, the picture is not what is slow
// (a phone in low power mode draws 30 times a second whatever we do), so the sharp picture comes back and stays.
// The first rung is sharper than the chosen level: a phone that has time to spare gets there by itself after a calm stretch.
// .8 is 1520 points across on an iPhone: below that it looks blurred, so first everything else gives way (settings.js, LESS), and sharpness last of all.
const LADDER = [[1.17, 0], [1, 0], [.89, 0], [.8, 0], [.8, 1], [.8, 2], [.8, 3], [.68, 3], [.57, 3]];
export class Pace {
  constructor(apply) { this.apply = apply; this.may = true;   /* false on the road: a sharper picture is tried only while the bus stands, its change would be seen as a jerk */ this.target = 60; this.hz = 60; this.gaps = []; this.shown = 0; this.seen = 0; this.fps = 0; this.top = 0; this.bad = -1; this.reset(1); }
  get steps() { return LADDER; }
  reset(rung) { this.rung = Math.max(this.top, Math.min(rung | 0, this.steps.length - 1)); this.hold = LADDER.map(() => 0); this.wait = LADDER.map(() => 3600); if (this.bad > this.top) for (let i = 0; i <= this.bad && i < LADDER.length; i++) this.hold[i] = 1e9;   // what was too much last time is not tried again
    this.late = this.calm = this.t = 0; this.first = null; this.stuck = 0; this.low = false; this.rest(); }
  rest(s = 1.5) { this.skip = s; this.w = []; this.sum = 0; }      // after a load, a menu or a change the next moments do not count
  // hz only grows: a phone that is late also refreshes late, and that must not be taken for a slow screen (it would then never get a lighter picture).
  // true when this screen refresh should be drawn. A 120 Hz screen draws every second one for 60.
  due(now, want = this.target) {
    const g = now - this.seen; this.seen = now; if (g > 2 && g < 60) { this.gaps.push(g); if (this.gaps.length > 40) { const s = this.gaps.sort((a, b) => a - b); this.hz = Math.max(this.hz, Math.min(240, 1000 / s[10])); this.gaps = []; } }
    const every = Math.max(1, Math.floor(this.hz / want + .15)); if (every > 1 && now - this.shown < (every - .5) * 1000 / this.hz) return false; this.shown = now; return true;
  }
  tick(dt) {
    this.t += dt; if (this.skip > 0) { this.skip -= dt; return; } if (dt > .25) return; this.w.push(dt); this.sum += dt; const trial = this.tried === this.rung; if (this.sum < (trial && this.calm < 1 ? .35 : .45) || this.w.length < 9) return;
    const s = this.w.sort((a, b) => a - b), n = Math.ceil(s.length * .92); let m = 0; for (let i = 0; i < n; i++) m += s[i]; m /= n; this.fps = s.length / this.sum; const even = s[n - 1] - s[s.length >> 3] < .006; this.w = []; this.sum = 0;
    const goal = 1 / Math.min(this.target, this.hz), last = this.steps.length - 1;
    if (this.stuck) { if (m < goal * 1.06 || m > this.stuck * 1.25) { this.stuck = 0; this.low = false; } return; }
    if (m > goal * 1.06) {
      this.calm = 0; if (++this.late < (m < goal * 1.2 ? 3 : 2) && m < goal * 1.45 && !trial) return; this.late = 0;
      this.tried = null; this.hold[this.rung] = this.t + this.wait[this.rung]; this.wait[this.rung] = 1e9; if (this.first) this.bad = Math.max(this.bad, this.rung); 
      if (!this.first) { this.first = { m, rung: this.rung }; this.was = this.bad; this.bad = this.rung; }
      if (this.rung < last) return this.go(Math.min(last, this.rung + (m > goal * 1.6 && !trial ? 2 : 1)));
      if (m > this.first.m * .92) { this.stuck = m; this.low = even && Math.abs(m - 1 / 30) < .0015; this.bad = this.was; const r = this.first.rung; this.first = null; this.go(this.low ? Math.max(1, Math.min(r, 2)) : Math.min(last, Math.max(r, 3))); }
    } else { this.late = 0; if (++this.calm < 12) return; this.first = null; this.tried = null; if (this.calm >= (this.hold[this.rung - 1] ? 26 : 15) && this.may && this.rung > this.top && this.t > this.hold[this.rung - 1]) { this.calm = 0; this.tried = this.rung - 1; this.go(this.rung - 1); } }
  }
  go(r) { this.rung = r; this.rest(.4); this.apply(); }
  get scale() { return this.steps[this.rung][0]; }
  get level() { return this.steps[this.rung][1]; }
}
