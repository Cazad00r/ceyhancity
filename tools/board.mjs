// Checks how people get on and off, by numbers: no drawing, a vehicle that stops exactly at every stop.
// Run: PORT=8123 node tools/board.mjs [vehicle id] [number of the line]
import { createRequire } from 'module'; const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const b = await chromium.launch(); const only = process.argv[2];
await Promise.all([['dolmus', 0], ['midibus', 1], ['servis', 3], ['servis', 0]].filter(q => !only || q[0] === only).map(async ([car, nr]) => {
  const p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600))); await p.route('**/blank', r => r.fulfill({ contentType: 'text/html', body: '<canvas id=c></canvas>' })); await p.goto(`http://localhost:${process.env.PORT || 8123}/blank`);
  console.log(car, nr, await p.evaluate(async ([car, nr]) => {
    const W = await import('/js/world.js'), L = await import('/js/line.js'), F = await import('/js/fleet.js'), B = await import('/js/busbody.js'); await W.load(() => 0, '/'); const spec = F.carOf(car), seats = B.MODELS[car].seats, out = [], bad = {}, count = (k, t) => { const q = bad[k] ||= [0, t]; q[0]++; };
    for (const back of [false, true]) {
      const line = L.buildLine(L.LINES[nr], back); if (!line) continue; const t = new L.Trip(line, () => 0, spec, seats); t.s = 0; const F = t.flow, mid = (spec.door[0] + spec.door[1]) / 2;
      for (const s of line.stops) {
        // comes in over 24 m, stands, opens, waits until everybody is done, drives off
        const on = s.wait.length, off = t.aboard.filter(p => p.to === s.i).length, v = { spec, yaw: Math.atan2(-s.dx, -s.dz), fx: s.dx, fz: s.dz, v: 5, kmh: 18, door: 0, acc: 0, lat: 0, doorOpen: false }; const put = d => { v.x = s.px + s.dx * d; v.z = s.pz + s.dz * d; };
        const check = () => {
          const A = F.people.filter(p => p.does !== 'gone' && (p.b.bus || Math.hypot(p.b.x - v.x, p.b.z - v.z) < 25)), at = A.map(p => { const [x, z] = p.b.bus ? [p.b.x, p.b.z] : F.in(v, p.b.x, p.b.z); return { p, x, z, sit: p.b.sit }; });
          for (const a of at) { if (a.p.does !== 'sits' && Math.abs(a.x) > .8 && Math.abs(a.x) < 1.25 && Math.abs(a.z) < spec.length / 2 && Math.abs(a.z - mid) > .35) count('wall', `${s.name} ${a.p.does} ${a.x.toFixed(2)} ${a.z.toFixed(2)}`); if (isNaN(a.x + a.z + a.p.b.yaw)) count('NaN', a.p.does); }
          for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) { const a = at[i], c = at[j], d = Math.hypot(a.x - c.x, a.z - c.z); if (d < (a.sit > .5 || c.sit > .5 ? .33 : .38)) count(a.sit > .5 || c.sit > .5 ? 'near a seat' : 'near', `${s.name} ${a.p.does}/${c.p.does} ${d.toFixed(2)} at ${a.x.toFixed(2)} ${a.z.toFixed(2)}`); }
          const taken = F.people.filter(p => p.seat && p.b.bus && p.does !== 'leaves').map(p => p.seat); if (new Set(taken).size !== taken.length) count('same seat', s.name);
        };
        let n = 0; for (let d = -24; d < 0; d += 5 / 60) { put(d); t.step(1 / 60, v); if (++n % 3 === 0) check(); } put(0); v.v = v.kmh = 0; v.doorOpen = true; let T = 0; while (!t.ready && !t.done && T < 90) { v.door = Math.min(1, v.door + .027); t.step(1 / 60, v); T += 1 / 60; if (++n % 3 === 0) check(); }
        const late = T >= 90 ? ' STUCK ' + F.people.filter(p => p.b.bus && p.does !== 'sits' || s.wait.includes(p)).map(p => `${p.does}${p.for ? '(for)' : ''} ${p.b.bus} ${p.b.x.toFixed(2)},${p.b.z.toFixed(2)} sit${p.b.sit.toFixed(1)} way${JSON.stringify(p.way?.map(w => w.map(q => +q.toFixed(2))))} ready${p.b.ready} goal${p.goal && Math.hypot(p.goal.x - p.b.x, p.goal.z - p.b.z).toFixed(2)}`).join(' | ') : ''; out.push(`${on}+${off}:${T.toFixed(0)}s${late}`); if (late) break;
        for (const p of F.people) if (p.b.bus && p.does !== 'sits' && p.b.x > .42 && Math.abs(p.b.z - mid) < .7) count('door closed on', p.does); v.doorOpen = false; while (v.door > 0) { v.door -= .027; t.step(1 / 60, v); } v.door = 0; v.v = 5; v.kmh = 18; for (let d = 0; d < 45; d += 5 / 60) { put(d); t.step(1 / 60, v); if (++n % 3 === 0) check(); }
      }
      out.push(t.done ? 'done' : 'NO', t.carried + ' carried');
    } return [out.join(' '), JSON.stringify(bad)].join('\n  ');
  }, [car, nr]));
}));
await b.close();
