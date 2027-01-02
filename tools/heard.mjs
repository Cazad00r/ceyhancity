// The recorded lines as they really play in the browser: 45 seconds with six passengers who keep wanting something. Every line must be found, opened and started, and no two may sound at once.
// Run: node tools/heard.mjs (PORT as for the other tools)
import { createRequire } from 'module'; const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto(`http://localhost:${process.env.PORT || 8123}/manifest.json`);
const r = await p.evaluate(async () => {
  const { Sound } = await import('/js/sound.js'), { Talk } = await import('/js/talk.js'), S = new Sound(), T = new Talk(), log = [], start = AudioBufferSourceNode.prototype.start; window.S = S;
  AudioBufferSourceNode.prototype.start = function (...a) { if ([...S.said.values()].includes(this.buffer)) { const q = { from: S.c.currentTime, to: S.c.currentTime + this.buffer.duration / this.playbackRate.value }; log.push(q); const stop = this.stop; this.stop = (...t) => { q.to = Math.min(q.to, t[0] ?? S.c.currentTime); stop.apply(this, t); }; } return start.apply(this, a); };
  S.prepare((await import('/js/voices.js')).PACK); S.start(false);
  const on = ['g1', 'a2', 'k3', 't1', 'e3', 'c1'], asked = [], none = []; let last = performance.now(), t0 = last;
  await new Promise(done => { const id = setInterval(() => { const n = performance.now(), dt = (n - last) / 1000; last = n; if (Math.random() < .02) T.hear(['ask', 'on', 'off', 'rough', 'crash'][Math.floor(Math.random() * 5)], on, {}); else T.chat(on, {}); T.rest = Math.min(T.rest, T.t + .5); const l = T.step(dt); if (l) { asked.push(l.file); S.say(l.file, s => { if (!s) none.push(l.file); T.talking(s); }); } if (n - t0 > 45000) { clearInterval(id); done(); } }, 16); });
  let over = 0, most = 0; log.sort((a, b) => a.from - b.from); for (let i = 1; i < log.length; i++) { const d = log[i - 1].to - log[i].from; if (d > .02) { over++; most = Math.max(most, d); } } return { state: S.c?.state, asked: asked.length, played: log.length, not_heard: none, over, most: +most.toFixed(2) };
});
console.log('duyulan sözler', JSON.stringify(r), r.played > 5 && !r.not_heard.length && r.most < .2 ? 'OK' : 'FAULT'); await b.close();
