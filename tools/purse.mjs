// The purse over three hours of play: real trips of the robot (fare, bonus, fuel, wear), then the shop with a few ways to play.
// Run: PORT=8123 node tools/purse.mjs [seeds]
import { createRequire } from 'module'; import { Economy, UPGRADES, PRICE } from '../js/economy.js'; const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), trips = [];
await Promise.all(Array.from({ length: +process.argv[2] || 2 }, (q, i) => [0, 1].map(n => [i + 1, n])).flat().map(async ([seed, nr]) => {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.on('pageerror', e => console.log('ERR', e.message)); await p.addInitScript(n => { let a = n; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, seed);
  await p.goto(`http://localhost:${process.env.PORT || 8123}/`); await p.waitForFunction(() => window.game, null, { timeout: 90000 });
  trips.push(...await p.evaluate(async nr => {
    const G = game, L = await import('./js/line.js'), W = await import('./js/world.js'), R = await import('./tools/driver.js'), out = []; G.renderer.setAnimationLoop(null);
    for (const back of [false, true]) { G.start(G.LINES[nr], back); const t = G.trip, D = R.driver(G, L, W), c = G.ctl, up = c.update; let i = { s: 0, g: 0, b: 0 }, sim = 0, km = 0; c.update = () => { c.steer = i.s; c.gas = i.g; c.brake = i.b; }; G.save.fuel = 40; G.save.health = 100; while (!t.done && sim < 1500) { Object.assign(i, D.step(1 / 60)); G.step(1 / 60); sim += 1 / 60; km += Math.abs(G.v.v) / 60000; } c.update = up; out.push({ sec: sim, km, cash: t.cash, bonus: t.bonus, carried: t.carried, comfort: t.comfort, fuel: 40 - G.save.fuel, wear: 100 - G.save.health }); }
    return out; }, nr));
})); await b.close();
const mean = k => trips.reduce((s, t) => s + t[k], 0) / trips.length; console.log('a trip:', Object.keys(trips[0]).map(k => `${k} ${mean(k).toFixed(1)}`).join(', '));
// tip: a good hand at the cash desk a passenger, bumps: crashes in a trip, slow: longer than the robot
for (const [name, tip, bumps, slow, love] of [['careful', 3, .1, 1.15, 1], ['usual', 1.5, .5, 1.3, .8], ['clumsy', .5, 2, 1.5, .45]]) {
  const s = { total: 0, trips: 0 }, e = new Economy(s, () => new Date(2027, 0, 2)); let t = 0, i = 0, fuel = 0, fix = 0, got = 0, low = 1e9; const buys = [];
  while (t < 3 * 3600) { const q = trips[i++ % trips.length]; t += q.sec * slow + 40; s.fuel = Math.max(0, s.fuel - q.fuel * 1.1); s.health = Math.max(0, s.health - q.wear); for (let k = Math.floor(bumps * i) - Math.floor(bumps * (i - 1)); k > 0; k--) e.crash(3.5); const was = s.total; e.trip({ cash: q.cash, bonus: Math.round(q.bonus * love), tips: q.carried * tip, carried: q.carried, comfort: q.comfort * (.6 + .4 * love), crashes: bumps > i % 2 ? 1 : 0 }); got += s.total - was;
    if (s.fuel < 12) { const o = e.fuelOffer(); fuel += o.cost; e.refuel(); } if (s.health < 60) { const o = e.repairOffer(); fix += o.cost; e.repair(); } for (const u of [...UPGRADES].sort((a, b) => (e.upgradeCost(a) ?? 1e9) - (e.upgradeCost(b) ?? 1e9))) { const c = e.upgradeCost(u); if (c !== null && s.total > c + 300) { e.upgrade(u); buys.push(`${u.id}${s.up[u.id]} ${Math.round(t / 60)}'`); } } low = Math.min(low, s.health); }
  console.log(`${name}: ${i} trips, income ${Math.round(got)}, fuel ${Math.round(fuel)}, repair ${Math.round(fix)}, left ${Math.round(s.total)}, health at least ${Math.round(low)}; ${buys.join(', ')}`);
}
