// The careful driver of the tests (robot.mjs, fuzz.mjs): runs in the page, decides steering, gas and brake, serves the stops and lets
// two out of three out where they ask to be. const D = driver(game, line.js, world.js); each step: const inp = D.step(1 / 60) -> { s, g, b }
export function driver(game, L, L2) {
  const v = game.v, D = { stuck: 0, free: -1, sim: 0, inp: { s: 0, g: 0, b: 0 } }, inp = D.inp; let stuck = 0, free = -1, sim = 0;
  D.step = dt => { const t = game.trip; if (!t || t.done) { inp.s = inp.g = 0; inp.b = 1; return inp; } sim = D.sim += dt; stuck = D.stuck; free = D.free;
    const s = t.stop, W = t.wish.now, M = W && !t.at && W.p.look < .65 ? W : null, dist = (M ? Math.min(M.s, s.s) : s.s) - t.s;   // two out of three are let out where they want
    // like a careful driver: swing wide before a bend, do not cut a bend to the left, keep right when somebody comes the other way
    let right = 0, left = 0; for (let k = -2; k < 16; k += 3) { const u = L.pointAt(t.line, t.s + k), w = L.pointAt(t.line, t.s + k + 7); right = Math.max(right, u.dx * w.dz - u.dz * w.dx); left = Math.max(left, u.dz * w.dx - u.dx * w.dz); }
    const look = (6.5 + Math.abs(v.v) * .5) * (1 - .25 * Math.min(1, left * 1.5)), q = L.pointAt(t.line, t.s + look), close = Math.max(0, 1 - Math.abs(dist - look) / 22);
    const meet = game.traffic.cars.some(c => { const dx = c.x - v.x, dz = c.z - v.z, f = dx * v.fx + dz * v.fz; return f > -3 && f < 18 && Math.abs(-dx * v.fz + dz * v.fx) < 5 && c.fx * v.fx + c.fz * v.fz < -.2; }), o = Math.max(.9, 1.7 + close * .9 - Math.min(.8, right * 1.1) + Math.max(meet ? .35 : 0, Math.min(.6, left * .8)));
    const tx = q.x - q.dz * o - v.x, tz = q.z + q.dx * o - v.z, f = tx * v.fx + tz * v.fz, r = -tx * v.fz + tz * v.fx, a = Math.atan2(r, f);
    let bend = 0; for (let k = -4; k < 40; k += 4) { const u = L.pointAt(t.line, t.s + k), w = L.pointAt(t.line, t.s + k + 6); bend = Math.max(bend, 1 - (u.dx * w.dx + u.dz * w.dz)); }
    let want = bend > .5 ? 3.6 : bend > .1 ? 6 : 12; const serve = M || t.served !== s && dist > -11 || v.doorOpen;   // too far past it: drive on, the game counts it as missed
    if (serve) want = Math.min(want, Math.sqrt(Math.max(0, (dist - .5) * 2 * 1.8)));
    // keep away from whatever is in front
    for (const o of [...game.traffic.cars, ...game.traffic.walkers.filter(w => w.onRoad)]) { const ox = o.x - v.x, oz = o.z - v.z, fw = ox * v.fx + oz * v.fz, sd = -ox * v.fz + oz * v.fx, side = sd - Math.sin(a) * fw * .6; if (sim < free && (fw < 1 || Math.abs(sd) > 2.15)) continue; /* after a long wait, creep past what is not really in the way */ if (fw > 2 && fw < 32 && Math.abs(side) < (o.len ? 2.1 : 1.9)) { const al = o.len ? Math.max(0, o.fx * v.fx + o.fz * v.fz) * o.v : 0; want = Math.min(want, al + Math.sqrt(Math.max(0, 2 * 1.9 * (fw - (o.len ? 7.2 : 6.2))))); } }
    if (stuck > 9) free = sim + 5; if (sim < free) want = Math.min(want, 1.6); else for (let k = 3; k < 8 + v.v * 2.4; k += 2) { const u = L.pointAt(t.line, t.s + k), x = u.x - u.dz * o, z = u.z + u.dx * o, T = k / Math.max(2.5, v.v); if (game.traffic.cars.some(c => { const d = c.v * T * (Math.abs(c.fx * u.dx + c.fz * u.dz) < .75 ? 1 : 0); return [0, d].some(q => [1.2, -1.2].some(e => Math.hypot(c.x + c.fx * (q + e) - x, c.z + c.fz * (q + e) - z) < 2.25)); })) { want = Math.min(want, Math.sqrt(Math.max(0, 2 * 1.9 * (k - 5)))); break; } }   // the way round the corner has to be free too
    const li = L2.lightAhead(v.x, v.z, v.fx, v.fz, 40); if (li && li.d > 2.6 && L2.lightOf(li.l, li.q, game.traffic.clock) < 2) { want = Math.min(want, Math.sqrt(Math.max(0, 2 * 1.9 * (li.d - 5)))); if (v.v < .3) stuck = D.stuck = 0; }
    if (M && v.v < .5 && dist < 5) { want = 0; if (!M.off) v.doorOpen = true; } else if (!M && !t.at && v.doorOpen && t.flow.empty) v.doorOpen = false;
    if (t.at && v.v < .5 && serve && dist < 4) { want = 0; if (!v.doorOpen && t.served !== s) v.doorOpen = true; if (v.doorOpen && t.ready) v.doorOpen = false; }
    inp.s = Math.max(-1, Math.min(1, a * 2.2)); inp.g = v.v < want - .3 ? .8 : v.v < want ? .3 : 0; inp.b = v.v > want + .5 || want < .2 ? .45 : 0;
    if (!v.hazard) v.signal = v.doorOpen ? 0 : left > .3 && left > right ? -1 : right > .3 ? 1 : v.v < 6 && a < -.03 && !serve ? -1 : 0;   // indicates as a good driver does
    D.free = free; D.stuck = Math.abs(v.v) < .2 && stuck < 200 && !v.doorOpen ? stuck + dt : 0; return inp; };
  return D;
}
