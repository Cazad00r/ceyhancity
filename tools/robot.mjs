// Test driver: drives every line in both directions at 60 steps a second without drawing, serving all stops.
// Run: npx http-server -p 8123 .   then   node tools/robot.mjs   (needs Playwright with Chromium)
import { createRequire } from 'module';
const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
// one page per line, at the same time; optional arguments: traffic level (yok, az, normal, yogun), vehicle id or -, numbers of the lines
const level = process.argv[2] || 'normal';
await Promise.all((process.argv[4] ? process.argv[4].split(',').map(Number) : [0, 1, 2, 3]).map(async nr => {
const p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600)));
await p.goto(`http://localhost:${process.env.PORT || 8123}/index.html`); await p.waitForFunction(() => window.game, null, { timeout: 60000 });
await p.evaluate(() => game.renderer.setAnimationLoop(null));
console.log(JSON.stringify(await p.evaluate(async ([nr, level, car]) => {
  const L = await import('./js/line.js'), L2 = await import('./js/world.js'), out = [];
  game.traffic.level = level; game.choose(car || ['dolmus', 'midibus', 'servis', 'midibus'][nr]);
  for (const d of [game.LINES[nr]]) for (const back of [false, true]) {
    if (d.kind === 'servis' && back) continue;
    game.start(d, back); const t = game.trip, v = game.v, c = game.ctl; let sim = 0, hits = 0, scares = 0, missed = [], stuck = 0, maxOff = 0; const upd = c.update; let inp = { s: 0, g: 0, b: 0 };
    c.update = () => { c.steer = inp.s; c.gas = inp.g; c.brake = inp.b; };
    const em = t.emit; t.emit = (k, a) => { if (k === 'crash') { hits++; out.push(['crash', v.x | 0, v.z | 0, a.toFixed(1), v.v.toFixed(1)]); } if (k === 'scare') scares++; if (k === 'missed') missed.push(a.name); if (k === 'done') return; em(k, a); };
    while (!t.done && sim < 2400) {
      const s = t.stop, dist = s.s - t.s, look = 7 + Math.abs(v.v) * .55, q = L.pointAt(t.line, t.s + look); const close = Math.max(0, 1 - Math.abs(dist - look) / 22), o = 1.7 + close * .9;
      const tx = q.x - q.dz * o - v.x, tz = q.z + q.dx * o - v.z, f = tx * v.fx + tz * v.fz, r = -tx * v.fz + tz * v.fx, a = Math.atan2(r, f);
      let bend = 0; for (let k = 5; k < 40; k += 5) { const u = L.pointAt(t.line, t.s + k), w = L.pointAt(t.line, t.s + k + 6); bend = Math.max(bend, 1 - (u.dx * w.dx + u.dz * w.dz)); }
      let want = bend > .5 ? 3.6 : bend > .1 ? 6 : 12; const serve = t.served !== s || v.doorOpen; if (serve) want = Math.min(want, Math.sqrt(Math.max(0, (dist - .5) * 2 * 1.8)));
      // keep away from whatever is in front
      for (const o of [...game.traffic.cars, ...game.traffic.walkers.filter(w => w.onRoad)]) { const ox = o.x - v.x, oz = o.z - v.z, fw = ox * v.fx + oz * v.fz, sd = -ox * v.fz + oz * v.fx, side = sd - Math.sin(a) * fw * .6; if (stuck > 9 && (fw < 1 || Math.abs(sd) > 2.15)) continue; /* after a long wait, creep past what is not really in the way */ if (fw > 2 && fw < 32 && Math.abs(side) < (o.len ? 2.1 : 1.9)) { const al = o.len ? Math.max(0, o.fx * v.fx + o.fz * v.fz) * o.v : 0; want = Math.min(want, al + Math.sqrt(Math.max(0, 2 * 1.9 * (fw - (o.len ? 7.2 : 6.2))))); } }
      const li = L2.lightAhead(v.x, v.z, v.fx, v.fz, 40); if (li && li.d > 2.6 && L2.lightOf(li.l, li.q, game.traffic.clock) < 2) { want = Math.min(want, Math.sqrt(Math.max(0, 2 * 1.9 * (li.d - 5)))); if (v.v < .3) stuck = 0; }
      if (t.at && v.v < .5 && serve && dist < 4) { want = 0; if (!v.doorOpen && t.served !== s) v.doorOpen = true; if (v.doorOpen && t.ready) v.doorOpen = false; }
      inp.s = Math.max(-1, Math.min(1, a * 2.2)); inp.g = v.v < want - .3 ? .8 : v.v < want ? .3 : 0; inp.b = v.v > want + .5 || want < .2 ? .45 : 0;
      game.step(1 / 60); sim += 1 / 60; if (t.off > maxOff) maxOff = t.off; stuck = v.v < .2 && stuck < 200 && !v.doorOpen ? stuck + 1 / 60 : 0; if (stuck > 25) { out.push(['STUCK', [...game.traffic.cars, ...game.traffic.walkers.filter(w => w.onRoad)].map(o => [((o.x - v.x) * v.fx + (o.z - v.z) * v.fz), (-(o.x - v.x) * v.fz + (o.z - v.z) * v.fx), o]).filter(q => q[0] > -6 && q[0] < 16 && Math.abs(q[1]) < 6).map(([f, r, o]) => `${o.len ? 'car' : 'ped'} f${f.toFixed(1)} r${r.toFixed(1)} v${o.v.toFixed(1)} al${(o.fx * v.fx + o.fz * v.fz).toFixed(1)} still${o.still?.toFixed(0)} halt${o.halt} y${o.yield} jt${o.jt?.toFixed(0)} end${o.path.end} wait${o.waiting} lat${o.lat?.toFixed(1)} sp${!!o.passing}`).join(' / '), d.id, back, Math.round(v.x), Math.round(v.z), s.name, dist.toFixed(1), v.gear, t.at ? 1 : 0]); break; }
    }
    c.update = upd; out.push([d.id, back ? 'back' : 'go', t.done ? 'done' : 'NO', Math.round(sim) + 's', t.carried + ' carried', t.cash + ' TL', 'comfort ' + Math.round(t.comfort), 'hits ' + hits, 'scares ' + scares, 'off ' + maxOff.toFixed(1), 'missed ' + missed.join('/'), t.line.stops.length]);
  }
  return out;
}, [nr, level, (process.argv[3] || '-').replace('-', '')]), null, 0).replaceAll('],[', ']\n['));
}));
await b.close();
