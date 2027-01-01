// Checks the rules of the cash desk. Run: node tools/change.mjs
import assert from 'assert'; import { Desk, MONEY, handed, sum, lira, FULL, PUPIL } from '../js/change.js';
const seed = s => () => (s = s * 16807 % 2147483647) / 2147483647, r = seed(7);
const pay = m => { let n = m.back; const o = []; for (const v of [...MONEY].reverse()) while (n >= v) { o.push(v); n -= v; } assert.equal(n, 0); return o; };
assert.equal(lira(1750), '17,50'); assert.equal(lira(2500), '25');
for (let i = 0; i < 5000; i++) for (const f of [FULL, PUPIL, FULL + PUPIL, 3 * FULL]) { const g = handed(f, r); assert(!g.length || sum(g) > f && g.length < 3); }
// everybody served right and quickly: no mistakes, every change fits into the hand, tips grow with the series
let d = new Desk(r), n = 0, most = 0; for (let i = 0; i < 4000; i++) { d.add(r() < .3); while (d.list.length > 3 || i === 3999 && d.now) { const p = pay(d.now); most = Math.max(most, p.length); for (const v of p) assert(d.put(v)); const o = d.give(); assert.equal(o.kind, 'right'); assert.equal(o.tip, d.row >= 3 ? 500 : 100); assert.equal(d.put(50), false); assert.equal(d.step(2), 'next'); n++; } }
assert.equal(d.wrong, 0); assert.equal(d.row, n); assert(most <= 9, 'hand ' + most);
// too little: stays and may be put right; too much; too late; driving off
d = new Desk(() => .5); d.add(false); d.add(true); assert.equal(d.list.length, 2); let t = d.now.t; assert.deepEqual(d.give(), { kind: 'short', by: d.now.back, tip: 0 }); assert(d.now.t < t); for (const v of pay(d.now)) d.put(v); d.put(50); assert.equal(d.held - d.now.back, 50); d.take(d.hand.length - 1); assert.equal(d.give().kind, 'right'); d.step(1);
d.put(10000); d.put(10000); assert.equal(d.give().kind, 'back'); assert.equal(d.row, 0); d.step(2); assert(!d.now); assert.equal(d.step(1), null);
d.add(false); assert.equal(d.step(99), 'late'); assert.equal(d.step(2), 'next'); d.add(false); d.add(false); assert.equal(d.settle(), d.list.length + 2); assert(!d.now && d.give() === null);
console.log(`kasa: ${n} ödeme tamam, avuçta en çok ${most} para`);
