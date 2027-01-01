// "Müsait bir yerde" on the road: asks, pulls in, lets out; an unsafe place; driving on. Pictures to OUT. Run: PORT=8123 OUT=/tmp node tools/wish.mjs
import { createRequire } from 'module'; const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), OUT = process.env.OUT || '/tmp'; let bad = 0; const ok = (n, x, e = '') => { if (!x) bad++; console.log(x ? 'ok' : 'FAULT', n, e); };
const p = await (await b.newContext({ viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true })).newPage(); p.on('pageerror', e => ok('error', false, e.stack.slice(0, 300)));
await p.goto(`http://localhost:${process.env.PORT || 8123}/`); await p.waitForFunction(() => window.game, null, { timeout: 60000 });
const shot = async n => { await p.evaluate(() => { let t = performance.now(); for (let i = 0; i < 3; i++) game.frame(t += 40); }); await p.screenshot({ path: `${OUT}/wish-${n}.png`, timeout: 60000 }); };
const text = () => p.evaluate(() => { const q = document.querySelector('#hint'), m = document.querySelector('#msg span'), t = game.trip; return { hint: q.hidden ? '' : q.textContent, cls: q.className, msg: m.textContent, wide: m.scrollWidth > m.clientWidth + 1, comfort: t.comfort, tips: t.tips, carried: t.carried, door: document.querySelector('#bDoor span').textContent, now: !!t.wish.now }; });
await p.evaluate(async () => {
  const L = await import('./js/line.js'), W = (await import('./js/world.js')).W; game.renderer.setAnimationLoop(null);
  // a passenger on board on the way to the next stop, the vehicle on the way at distance s from it
  window.set = (ahead, side = 1.5) => { game.start(game.LINES[0]); const t = game.trip, v = game.v, F = t.flow; for (let i = 0; i < 30; i++) game.step(1 / 60); const a = t.line.stops[0]; t.next = 1; t.served = null; const s = t.line.stops[1].s - ahead; put(s, side);
    const q = a.wait.splice(0, 2); for (const p of q) { const k = F.pick(p); k.p = p; p.seat = k; p.to = 1; p.does = 'sits'; Object.assign(p.b, { bus: true, x: k.x, z: k.z, y: .48, yaw: 0, sit: 1 }); t.aboard.push(p); p.wishes = false; } q[0].wishes = true; q[0].look = .0030; t.t = 99; return t.line.stops[1].s; };
  window.put = (s, side = 1.5) => { const t = game.trip, p = L.pointAt(t.line, s), w = Math.max(0, W && 0), v = game.v; v.reset(p.x - p.dz * side, p.z + p.dx * side, Math.atan2(-p.dx, -p.dz)); t.s = s; };
  window.run = (n, f) => { for (let i = 0; i < n * 60; i++) { f?.(); game.step(1 / 60); } };
});
// 1 asks, sign, pulled in beside the pavement, out on foot
await p.evaluate(() => { set(300); game.v.v = 9; run(1); }); let r = await text(); ok('asks', r.now, r.msg); await shot('ister');
await p.evaluate(async () => { const q = game.trip.wish.now; const z = game.trip.spot(q.s); const v = game.v; v.reset(z.px, z.pz, Math.atan2(-z.dx, -z.dz)); game.trip.s = q.s; run(.5); }); await shot('yer'); r = await text(); ok('green sign', r.cls.includes('ok') && r.door === 'Kapıyı aç', JSON.stringify(r));
await p.evaluate(() => { game.v.doorOpen = true; run(4); }); await shot('iner'); await p.evaluate(() => run(6)); await shot('indi'); r = await text(); ok('out', !r.now && r.carried === 1 && r.tips === 5 && r.comfort === 100, JSON.stringify(r)); ok('close the door', r.door === 'Kapıyı kapat', r.door);
// 2 in the middle of the road
await p.evaluate(() => { set(300, -1.2); game.v.v = 9; run(1); game.v.v = 0; put(game.trip.wish.now.s, -1.5); run(.5); }); await shot('olmaz'); r = await text(); ok('red sign', r.cls.includes('no'), JSON.stringify(r));
await p.evaluate(() => { game.v.doorOpen = true; run(8); }); r = await text(); ok('unsafe costs', r.comfort < 98 && r.tips === 0 && r.carried === 1, JSON.stringify(r)); await p.evaluate(() => {}); await shot('tehlike');
// 3 driven on: gets off at the stop
await p.evaluate(() => { for (let k = 0; k < 9 && !game.trip.wish.now; k++) { set(300); game.v.v = 9; run(1); } const s = game.trip.wish.now.s; game.v.v = 0; put(s + 72); run(.3); }); r = await text(); ok('driven on', !r.now && r.comfort >= 97.5, JSON.stringify(r)); await shot('gecti');
// 4 the longest texts
await p.evaluate(() => { document.querySelector('#msg span').textContent = 'Nine: Evladım, müsait bir yerde iniver beni.'; }); ok('fits', !(await text()).wide); await b.close(); process.exit(bad ? 1 : 0);
