// Checks the rules of the conversations. Run: node tools/talk.mjs
import assert from 'assert'; import { Talk, LINES, CAST } from '../js/talk.js';
const all = LINES.flatMap(l => l.say.map(s => s.file)), K = [0, 1, 2, 3, 4, 5]; assert.equal(new Set(all).size, all.length); for (const l of LINES) for (const s of l.say) assert(CAST[s.who] && s.text);
const play = (t, secs, len = 1.5) => { const o = []; for (let i = 0; i < secs * 60; i++) { const s = t.step(1 / 60); if (s) { o.push(s); t.talking(len); } } return o; };
assert(!new Talk(Math.random, []).hear('ask', K));                                             // nothing recorded, nothing said
let t = new Talk(() => 0, all); assert(t.hear('ask', [0])); assert.equal(play(t, 3)[0].text, 'Müsait bir yerde inecek var!'); assert(!t.hear('ask', [0]));
t = new Talk(() => 0, all); assert(t.hear('on', [2])); assert.deepEqual(play(t, 6).map(s => s.who), ['a', 's']);   // question and answer
t = new Talk(() => 0, all); assert(!t.hear('ask', [])); t.hear('chat', K, {}); t.step(.02); t.talking(9); t.hear('crash', K); assert.equal(t.step(.02).file, 'kaza1-1');   // an accident interrupts
for (const l of LINES.filter(l => l.when === 'hospital')) { t = new Talk(Math.random, l.say.map(s => s.file)); assert(!t.hear('on', K, {})); }
// an hour of driving: how much is said, and how often the same thing comes back
t = new Talk(Math.random, all); let n = 0, before = [], near = 1e9; for (let i = 0; i < 3600; i++) { for (const [e, k] of [['on', .03], ['ask', .012], ['off', .03], ['pay', .02], ['rough', .01], ['chat', .2]]) if (Math.random() < k) t.hear(e, K, {}); for (const s of play(t, 1)) { n++; const j = before.lastIndexOf(s.file); if (j >= 0) near = Math.min(near, before.length - j); before.push(s.file); } }
console.log(`konuşma: ${LINES.length} diyalog, ${all.length} replik, bir saatte ${n} replik, aynı söz en erken ${near} replik sonra`);
