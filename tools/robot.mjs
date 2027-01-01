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
  game.traffic.level = level; game.choose(car || 'dolmus');
  for (const d of [game.LINES[nr]]) for (const back of [false, true]) {
    if (d.kind === 'servis' && back) continue;
    game.start(d, back); const t = game.trip, v = game.v, c = game.ctl; let sim = 0, hits = 0, scares = 0, missed = [], stuck = 0, free = -1, maxOff = 0; const upd = c.update; let inp = { s: 0, g: 0, b: 0 };
    c.update = () => { c.steer = inp.s; c.gas = inp.g; c.brake = inp.b; };
    const em = t.emit; t.emit = (k, a) => { if (k === 'crash') { hits++; const near = game.traffic.cars.map(o => { const dx = o.x - v.x, dz = o.z - v.z; return { o, d: Math.hypot(dx, dz), f: dx * v.fx + dz * v.fz, r: -dx * v.fz + dz * v.fx }; }).sort((a, b) => a.d - b.d)[0]; out.push(['crash', v.x | 0, v.z | 0, a.toFixed(1), 'bus ' + v.v.toFixed(1), near && near.d < 8 ? `car f${near.f.toFixed(1)} r${near.r.toFixed(1)} v${near.o.v.toFixed(1)} a${near.o.a.toFixed(1)} al${(near.o.fx * v.fx + near.o.fz * v.fz).toFixed(1)} yield${near.o.yield} jt${(near.o.jt || 0).toFixed(0)} lat${near.o.lat.toFixed(1)} pass${!!near.o.passing}` : 'house, kerb or parked car', t.served === t.stop ? 'open' : '']); } if (k === 'scare') scares++; if (k === 'missed') missed.push(a.name); if (k === 'done') return; em(k, a); };
    while (!t.done && sim < 2400) {
      const s = t.stop, W = t.wish.now, M = W && !t.at && W.p.look < .65 ? W : null, dist = (M ? Math.min(M.s, s.s) : s.s) - t.s;   // two out of three are let out where they want
      // like a careful driver: swing wide before a bend, do not cut a bend to the left, keep right when somebody comes the other way
      let right = 0, left = 0; for (let k = -2; k < 16; k += 3) { const u = L.pointAt(t.line, t.s + k), w = L.pointAt(t.line, t.s + k + 7); right = Math.max(right, u.dx * w.dz - u.dz * w.dx); left = Math.max(left, u.dz * w.dx - u.dx * w.dz); }
      const look = (6.5 + Math.abs(v.v) * .5) * (1 - .25 * Math.min(1, left * 1.5)), q = L.pointAt(t.line, t.s + look), close = Math.max(0, 1 - Math.abs(dist - look) / 22);
      const meet = game.traffic.cars.some(c => { const dx = c.x - v.x, dz = c.z - v.z, f = dx * v.fx + dz * v.fz; return f > -3 && f < 18 && Math.abs(-dx * v.fz + dz * v.fx) < 5 && c.fx * v.fx + c.fz * v.fz < -.2; }), o = Math.max(.9, 1.7 + close * .9 - Math.min(.8, right * 1.1) + Math.max(meet ? .35 : 0, Math.min(.6, left * .8)));
      const tx = q.x - q.dz * o - v.x, tz = q.z + q.dx * o - v.z, f = tx * v.fx + tz * v.fz, r = -tx * v.fz + tz * v.fx, a = Math.atan2(r, f);
      let bend = 0; for (let k = -4; k < 40; k += 4) { const u = L.pointAt(t.line, t.s + k), w = L.pointAt(t.line, t.s + k + 6); bend = Math.max(bend, 1 - (u.dx * w.dx + u.dz * w.dz)); }
      let want = bend > .5 ? 3.6 : bend > .1 ? 6 : 12; const serve = M || t.served !== s || v.doorOpen; if (serve) want = Math.min(want, Math.sqrt(Math.max(0, (dist - .5) * 2 * 1.8)));
      // keep away from whatever is in front
      for (const o of [...game.traffic.cars, ...game.traffic.walkers.filter(w => w.onRoad)]) { const ox = o.x - v.x, oz = o.z - v.z, fw = ox * v.fx + oz * v.fz, sd = -ox * v.fz + oz * v.fx, side = sd - Math.sin(a) * fw * .6; if (sim < free && (fw < 1 || Math.abs(sd) > 2.15)) continue; /* after a long wait, creep past what is not really in the way */ if (fw > 2 && fw < 32 && Math.abs(side) < (o.len ? 2.1 : 1.9)) { const al = o.len ? Math.max(0, o.fx * v.fx + o.fz * v.fz) * o.v : 0; want = Math.min(want, al + Math.sqrt(Math.max(0, 2 * 1.9 * (fw - (o.len ? 7.2 : 6.2))))); } }
      if (stuck > 9) free = sim + 5; if (sim < free) want = Math.min(want, 1.6); else for (let k = 3; k < 8 + v.v * 2.4; k += 2) { const u = L.pointAt(t.line, t.s + k), x = u.x - u.dz * o, z = u.z + u.dx * o, T = k / Math.max(2.5, v.v); if (game.traffic.cars.some(c => { const d = c.v * T * (Math.abs(c.fx * u.dx + c.fz * u.dz) < .75 ? 1 : 0); return [0, d].some(q => [1.2, -1.2].some(e => Math.hypot(c.x + c.fx * (q + e) - x, c.z + c.fz * (q + e) - z) < 2.25)); })) { want = Math.min(want, Math.sqrt(Math.max(0, 2 * 1.9 * (k - 5)))); break; } }   // the way round the corner has to be free too
      const li = L2.lightAhead(v.x, v.z, v.fx, v.fz, 40); if (li && li.d > 2.6 && L2.lightOf(li.l, li.q, game.traffic.clock) < 2) { want = Math.min(want, Math.sqrt(Math.max(0, 2 * 1.9 * (li.d - 5)))); if (v.v < .3) stuck = 0; }
      if (M && v.v < .5 && dist < 5) { want = 0; if (!M.off) v.doorOpen = true; } else if (!M && !t.at && v.doorOpen && t.flow.empty) v.doorOpen = false;
      if (t.at && v.v < .5 && serve && dist < 4) { want = 0; if (!v.doorOpen && t.served !== s) v.doorOpen = true; if (v.doorOpen && t.ready) v.doorOpen = false; }
      inp.s = Math.max(-1, Math.min(1, a * 2.2)); inp.g = v.v < want - .3 ? .8 : v.v < want ? .3 : 0; inp.b = v.v > want + .5 || want < .2 ? .45 : 0;
      game.step(1 / 60); sim += 1 / 60; if (t.off > maxOff) maxOff = t.off; stuck = v.v < .2 && stuck < 200 && !v.doorOpen ? stuck + 1 / 60 : 0; if (stuck > 25) { out.push(['STUCK', [...game.traffic.cars, ...game.traffic.walkers.filter(w => w.onRoad)].map(o => [((o.x - v.x) * v.fx + (o.z - v.z) * v.fz), (-(o.x - v.x) * v.fz + (o.z - v.z) * v.fx), o]).filter(q => q[0] > -6 && q[0] < 16 && Math.abs(q[1]) < 6).map(([f, r, o]) => `${o.len ? 'car' : 'ped'} f${f.toFixed(1)} r${r.toFixed(1)} v${o.v.toFixed(1)} al${(o.fx * v.fx + o.fz * v.fz).toFixed(1)} still${o.still?.toFixed(0)} halt${o.halt} y${o.yield} jt${o.jt?.toFixed(0)} end${o.path.end} wait${o.waiting} lat${o.lat?.toFixed(1)} sp${!!o.passing}`).join(' / '), d.id, back, Math.round(v.x), Math.round(v.z), s.name, dist.toFixed(1), v.gear, t.at ? 1 : 0]); break; }
    }
    c.update = upd; out.push([d.id, back ? 'back' : 'go', t.done ? 'done' : 'NO', Math.round(sim) + 's', t.carried + ' carried', t.cash + ' TL', 'comfort ' + Math.round(t.comfort), 'hits ' + hits, 'scares ' + scares, 'off ' + maxOff.toFixed(1), 'missed ' + missed.join('/'), 'wishes ' + t.wish.kept + '/' + t.wish.asked, t.line.stops.length]);
  }
  return out;
}, [nr, level, (process.argv[3] || '-').replace('-', '')]), null, 0).replaceAll('],[', ']\n['));
}));
await b.close();
