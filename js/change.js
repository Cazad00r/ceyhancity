// The cash desk ("Bozukluk Kasası"): who owes what, the change put together, tips and the series. Pure rules, no drawing (till.js).
// Money is counted in kuruş here, so that 17,50 stays exact.
export const FULL = 2500, PUPIL = 1750, MONEY = [50, 100, 500, 1000, 2000, 5000, 10000];
export const sum = l => l.reduce((a, b) => a + b, 0), lira = v => v % 100 ? (v / 100).toFixed(2).replace('.', ',') : String(v / 100);
// what people really hand over for a fare: the next round sums, sometimes more, sometimes a small note on top; now and then it is exact
export function handed(fare, r = Math.random) {
  if (r() < .16) return []; if (fare === FULL && r() < .25) return [2000, 1000];
  const l = [2000, 5000, 10000, 20000].filter(v => v > fare).slice(0, 2); return [l.length > 1 && r() < .35 ? l[1] : l[0]];
}
export class Desk {
  constructor(r = Math.random) { this.r = r; this.list = []; this.hand = []; this.row = this.best = this.wrong = this.done = this.tips = 0; this.rest = 0; this.last = null; this.rev = 0; }
  get now() { return this.list[0]; }
  get held() { return sum(this.hand); }
  get patience() { return this.now ? Math.max(0, this.now.t / this.now.time) : 1; }
  // a passenger has boarded; people who belong together pay as one (never the one who is being served). true: change is due
  add(pupil) {
    const q = this.list.at(-1), with_ = q && q !== this.now && q.full + q.pupil < 3 && this.r() < .45 ? q : null, m = with_ || { full: 0, pupil: 0, look: Math.floor(this.r() * 1e6) };
    if (pupil) m.pupil++; else m.full++; m.fare = m.full * FULL + m.pupil * PUPIL; m.gave = handed(m.fare, this.r); if (with_ && !m.gave.length) m.gave = [20000];
    m.back = sum(m.gave) - m.fare; if (!m.gave.length) return false; if (!with_) this.list.push(m); this.start(); this.rev++; return true;
  }
  start() { const m = this.now; if (m && !m.time) m.time = m.t = Math.max(9, 16 - this.done * .5); }   // quicker people later in the trip
  put(v) { if (!this.now || this.last || this.hand.length > 8) return false; this.hand.push(v); this.rev++; return true; }
  take(i) { if (this.last || !(i in this.hand)) return false; this.hand.splice(i, 1); this.rev++; return true; }
  // right: thanks, and a tip when it was quick. short: noticed at once, waits on with less patience. much: honest people give it back, otherwise it is gone
  give() {
    const m = this.now; if (!m || this.last) return null; const d = this.held - m.back; this.rev++;
    if (d < 0) { this.wrong++; this.row = 0; m.t = Math.max(1.5, m.t - 2); return { kind: 'short', by: -d, tip: 0 }; }
    let tip = 0, kind = 'right'; if (d > 0) { kind = this.r() < .6 ? 'back' : 'much'; this.wrong++; this.row = 0; } else { this.row++; this.best = Math.max(this.best, this.row); if (this.patience > .45) tip = this.row >= 3 ? 500 : 100; }
    this.tips += tip; this.done++; this.rest = kind === 'right' ? .75 : 1.3; return this.last = { kind, by: d, tip };
  }
  // only runs while the desk is in sight. 'late': lost patience; 'next': the next one is served
  step(dt) {
    const m = this.now; if (!m) return null; if (this.last) { if ((this.rest -= dt) > 0) return null; this.list.shift(); this.hand = []; this.last = null; this.start(); this.rev++; return 'next'; }
    if ((m.t -= dt) > 0) return null; this.row = 0; this.wrong++; this.done++; this.rest = 1.3; this.last = { kind: 'late', by: 0, tip: 0 }; this.rev++; return 'late';
  }
  // driving off: whoever still waits gets the change on the way, without a tip
  settle() { const n = this.list.length - (this.last ? 1 : 0); this.list = []; this.hand = []; this.last = null; this.rev++; return n; }
}
