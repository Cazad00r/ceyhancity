// The traffic on its own core (js/trafficfar.js, address ?cift): does it come, move smoothly, keep off the bus, and how much time does the picture's core save? Server on 8123. Run: node tools/beside.mjs
import { createRequire } from 'module'; const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 320, height: 160 } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500)));
for (const mode of ['tek', 'cift']) {
  await p.goto(`http://localhost:${process.env.PORT || 8123}/?duz&${mode}`); await p.waitForFunction(() => window.game, null, { timeout: 90000 });
  console.log(mode, await p.evaluate(async () => {
    const G = game, L = await import('./js/line.js'), T = G.traffic, nap = ms => new Promise(r => setTimeout(r, ms)); G.renderer.setAnimationLoop(null); G.start(G.LINES[0], false); T.level = 'yogun'; T.fill(G.v); await nap(400); const t = [], first = [T.cars.length, T.walkers.length]; let jump = 0, far = 0, was = new Map(), s = 60, moved = 0, seen = new Set(); let gaps = 0, n = 0;
    for (let i = 0; i < 900; i++) { s += .14; const q = L.pointAt(G.trip.line, s), a = performance.now(); G.v.reset(q.x - q.dz * 1.7, q.z + q.dx * 1.7, Math.atan2(-q.dx, -q.dz)); G.v.v = 8.4; const c = performance.now(); T.flow = G.trip.flow; T.step(1 / 60, G.v); t.push(performance.now() - c);
      const now = new Map(); for (const o of [...T.cars, ...T.walkers]) { const w = was.get(o); if (w) { const d = Math.hypot(o.x - w[0], o.z - w[1]), m = (o.v || 0) / 60; if (o.len) { const e = Math.abs(d - m); jump = Math.max(jump, e); if (e > .12) far++; n++; } moved += d; } now.set(o, [o.x, o.z]); seen.add(o); } was = now; await nap(Math.max(0, 16.6 - (performance.now() - a))); }
    t.sort((a, b) => a - b); return `${first} at once, ${T.cars.length} cars and ${T.walkers.length} walkers at the end, ${seen.size} different; one step: middle ${t[450].toFixed(3)} ms, 95 of 100 below ${t[855].toFixed(3)}, longest ${t[899].toFixed(2)}; a car's step differs from its speed by at most ${jump.toFixed(2)} m, more than 12 cm in ${far} of ${n}; moved ${moved.toFixed(0)} m; ${T.solo ? 'FELL BACK' : T.w ? 'beside' : 'alone'}`;
  }));
} await b.close();
