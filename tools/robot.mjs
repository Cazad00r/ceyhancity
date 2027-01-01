// Test driver: drives every line in both directions at 60 steps a second without drawing, serving all stops.
// Run: npx http-server -p 8123 .   then   node tools/robot.mjs   (needs Playwright with Chromium)
import { createRequire } from 'module';
const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
// one page per line, at the same time; optional arguments: traffic level (yok, az, normal, yogun), vehicle id or -, numbers of the lines
const level = process.argv[2] || 'normal';
await Promise.all((process.argv[4] ? process.argv[4].split(',').map(Number) : [0, 1, 2, 3]).map(async nr => {
const p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600)));
if (process.env.SEED) await p.addInitScript(n => { let a = n; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, +process.env.SEED);   // the same trip again
await p.goto(`http://localhost:${process.env.PORT || 8123}/index.html`); await p.waitForFunction(() => window.game, null, { timeout: 60000 });
await p.evaluate(() => game.renderer.setAnimationLoop(null));
console.log(JSON.stringify(await p.evaluate(async ([nr, level, car]) => {
  const L = await import('./js/line.js'), L2 = await import('./js/world.js'), R = await import('./tools/driver.js'), out = [];
  game.traffic.level = level; game.choose(car || 'dolmus');
  for (const d of [game.LINES[nr]]) for (const back of [false, true]) {
    if (d.kind === 'servis' && back) continue;
    game.start(d, back); const t = game.trip, v = game.v, c = game.ctl; let sim = 0, hits = 0, scares = 0, missed = [], stuck = 0, maxOff = 0; const D = R.driver(game, L, L2), upd = c.update; let inp = { s: 0, g: 0, b: 0 };
    c.update = () => { c.steer = inp.s; c.gas = inp.g; c.brake = inp.b; };
    const em = t.emit; t.emit = (k, a) => { if (k === 'crash') { hits++; const near = game.traffic.cars.map(o => { const dx = o.x - v.x, dz = o.z - v.z; return { o, d: Math.hypot(dx, dz), f: dx * v.fx + dz * v.fz, r: -dx * v.fz + dz * v.fx }; }).sort((a, b) => a.d - b.d)[0]; out.push(['crash', v.x | 0, v.z | 0, a.toFixed(1), 'bus ' + v.v.toFixed(1), near && near.d < 8 ? `car f${near.f.toFixed(1)} r${near.r.toFixed(1)} v${near.o.v.toFixed(1)} a${near.o.a.toFixed(1)} al${(near.o.fx * v.fx + near.o.fz * v.fz).toFixed(1)} yield${near.o.yield} jt${(near.o.jt || 0).toFixed(0)} lat${near.o.lat.toFixed(1)} pass${!!near.o.passing}` : 'house, kerb or parked car', t.served === t.stop ? 'open' : '']); } if (k === 'scare') scares++; if (k === 'missed') missed.push(a.name); if (k === 'done') return; em(k, a); };
    while (!t.done && sim < 2400) {
      Object.assign(inp, D.step(1 / 60));
      game.step(1 / 60); sim += 1 / 60; if (t.off > maxOff) maxOff = t.off; stuck = D.stuck; if (stuck > 25) { out.push(['STUCK', [...game.traffic.cars, ...game.traffic.walkers.filter(w => w.onRoad)].map(o => [((o.x - v.x) * v.fx + (o.z - v.z) * v.fz), (-(o.x - v.x) * v.fz + (o.z - v.z) * v.fx), o]).filter(q => q[0] > -6 && q[0] < 16 && Math.abs(q[1]) < 6).map(([f, r, o]) => `${o.len ? 'car' : 'ped'} f${f.toFixed(1)} r${r.toFixed(1)} v${o.v.toFixed(1)} al${(o.fx * v.fx + o.fz * v.fz).toFixed(1)} still${o.still?.toFixed(0)} halt${o.halt} y${o.yield} jt${o.jt?.toFixed(0)} end${o.path.end} wait${o.waiting} lat${o.lat?.toFixed(1)} sp${!!o.passing}`).join(' / '), d.id, back, Math.round(v.x), Math.round(v.z), t.stop.name, (t.stop.s - t.s).toFixed(1), v.gear, t.at ? 1 : 0]); break; }
    }
    c.update = upd; out.push([d.id, back ? 'back' : 'go', t.done ? 'done' : 'NO', Math.round(sim) + 's', t.carried + ' carried', t.cash + ' TL', 'comfort ' + Math.round(t.comfort), 'hits ' + hits, 'scares ' + scares, 'off ' + maxOff.toFixed(1), 'missed ' + missed.join('/'), 'wishes ' + t.wish.kept + '/' + t.wish.asked, t.line.stops.length]);
  }
  return out;
}, [nr, level, (process.argv[3] || '-').replace('-', '')]), null, 0).replaceAll('],[', ']\n['));
}));
await b.close();
