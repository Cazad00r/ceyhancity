// Test driver: drives every line in both directions at 60 steps a second without drawing, serving all stops.
// Run: npx http-server -p 8123 .   then   node tools/robot.mjs   (needs Playwright with Chromium)
import { createRequire } from 'module';
const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600)));
await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => window.game, null, { timeout: 60000 });
await p.evaluate(() => { game.renderer.setAnimationLoop(null); window.shot = (n = 2) => { for (let i = 0; i < n; i++) game.frame(performance.now()); }; });
// robot driver: follows the line, stops at stops, opens doors. Pure rules, no drawing.
console.log(JSON.stringify(await p.evaluate(async () => {
  const L = await import('./js/line.js'), out = [];
  for (const d of game.LINES) for (const back of [false, true]) {
    if (d.kind === 'servis' && back) continue;
    game.start(d, back); const t = game.trip, v = game.v, c = game.ctl; let sim = 0, hits = 0, missed = [], stuck = 0, maxOff = 0; const upd = c.update; let inp = { s: 0, g: 0, b: 0 };
    c.update = () => { c.steer = inp.s; c.gas = inp.g; c.brake = inp.b; };
    const em = t.emit; t.emit = (k, a) => { if (k === 'crash') { hits++; } if (k === 'missed') missed.push(a.name); if (k === 'done') return; em(k, a); };
    while (!t.done && sim < 2400) {
      const s = t.stop, dist = s.s - t.s, look = 7 + Math.abs(v.v) * .55, q = L.pointAt(t.line, t.s + look); const close = Math.max(0, 1 - Math.abs(dist - look) / 22), o = 1.7 + close * .9;
      const tx = q.x - q.dz * o - v.x, tz = q.z + q.dx * o - v.z, f = tx * v.fx + tz * v.fz, r = -tx * v.fz + tz * v.fx, a = Math.atan2(r, f);
      let bend = 0; for (let k = 5; k < 40; k += 5) { const u = L.pointAt(t.line, t.s + k), w = L.pointAt(t.line, t.s + k + 6); bend = Math.max(bend, 1 - (u.dx * w.dx + u.dz * w.dz)); }
      let want = bend > .5 ? 3.6 : bend > .1 ? 6 : 12; const serve = t.served !== s || v.doorOpen; if (serve) want = Math.min(want, Math.sqrt(Math.max(0, (dist - .5) * 2 * 1.8)));
      if (t.at && v.v < .5 && serve && dist < 4) { want = 0; if (!v.doorOpen && t.served !== s) v.doorOpen = true; if (v.doorOpen && t.ready) v.doorOpen = false; }
      inp.s = Math.max(-1, Math.min(1, a * 2.2)); inp.g = v.v < want - .3 ? .8 : v.v < want ? .3 : 0; inp.b = v.v > want + .5 || want < .2 ? .45 : 0;
      game.step(1 / 60); sim += 1 / 60; if (t.off > maxOff) maxOff = t.off; stuck = v.v < .2 && !v.doorOpen ? stuck + 1 / 60 : 0; if (stuck > 25) { out.push(['STUCK', d.id, back, Math.round(v.x), Math.round(v.z), s.name, dist.toFixed(1), v.gear, t.at ? 1 : 0]); break; }
    }
    c.update = upd; out.push([d.id, back ? 'back' : 'go', t.done ? 'done' : 'NO', Math.round(sim) + 's', t.carried + ' carried', t.cash + ' TL', 'comfort ' + Math.round(t.comfort), 'hits ' + hits, 'off ' + maxOff.toFixed(1), 'missed ' + missed.join('/'), t.line.stops.length]);
  }
  return out;
}), null, 0).replaceAll('],[', ']\n['));
await b.close();
