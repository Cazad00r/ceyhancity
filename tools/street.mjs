// What is heard in the streets (js/sound.js street, hear; js/main.js around): the call to prayer, the melon seller and the wedding sound from their place outside and never have
// anything to do with the radio. Run: node tools/street.mjs (PORT as for the other tools)
import { createRequire } from 'module'; const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), url = `http://localhost:${process.env.PORT || 8123}/`; let bad = 0; const is = (ok, what, more = '') => { if (!ok) bad++; console.log(ok ? 'ok   ' : 'FAULT', what, more); };
{
  const p = await b.newPage(); p.on('pageerror', e => is(false, e.message)); await p.goto(url + 'manifest.json');
  const r = await p.evaluate(async () => {
    const { Sound } = await import('/js/sound.js'), S = new Sound(), wait = s => new Promise(ok => setTimeout(ok, s * 1000)), ear = (x, z) => ({ x, z, fx: 0, fz: -1 }), o = {}, until = async f => { for (let i = 0; i < 100 && !f(); i++) await wait(.1); return f(); }, at = async (x, z) => { for (let i = 0; i < 12; i++) { S.hear(ear(x, z)); await wait(.1); } return [+S.call.g.gain.value.toFixed(2), +(S.call.p.pan.value).toFixed(2), +S.room.gain.value.toFixed(2)]; };
    S.prepare({}); S.start(false); await until(() => S.c.state === 'running'); S.hear(ear(0, 0)); o.began = S.street('ezan', { x: 60, z: 0 }); S.hear(ear(0, 0)); await until(() => S.call?.s);
    await wait(1.5); o.right = await at(0, 0); o.left = await at(120, 0); o.src0 = S.radio.p.a.src; S.radio.toggle(); S.wake(); await until(() => !S.radio.p.a.paused && S.radio.p.a.currentTime > .2); o.radio = [S.radio.p.a.src, S.radio.tracks[S.radio.i].file, S.radio.p.a.paused]; o.still = S.call?.n; o.near = await at(0, 0); o.far = await at(-700, 0); o.second = S.street('karpuz', { x: 0, z: 0 });
    S.rest(true); o.menu = S.call; S.rest(false); S.wake(); await wait(1); o.after = S.call; S.busy = 0; S.street('karpuz', { x: 9, z: 9, vx: 1, vz: 0 }); await until(() => S.call?.s); o.seller = !!S.call?.s; S.silence(); S.busy = 0; const n = S.c; await n.suspend(); o.asleep = S.street('davul', { x: 0, z: 0 }); return o;
  });
  is(r.began && r.right[0] > .5 && r.right[1] > .5 && r.left[1] < -.5, 'ezan kendi yerinden, sağdan ve soldan', JSON.stringify([r.right, r.left])); is(r.far[0] < .02 && r.far[2] > .9, 'uzaklaşınca susuyor', JSON.stringify(r.far)); is(!r.radio[2] && r.still === 'ezan', 'radyo açılınca şarkı çalıyor, ezan dışarıda sürüyor', r.radio[1]); is(r.near[2] > .5, 'ezanda radyo duyuluyor', r.near[2]); is(!r.second, 'iki sokak sesi üst üste binmiyor'); is(!r.menu && !r.after, 'menüden dönünce ya da dokununca kendiliğinden başlamıyor'); is(r.seller && !r.asleep, 'ses kapalıyken hiçbir şey beklemeye alınmıyor'); await p.close();
}
{
  const p = await b.newPage({ viewport: { width: 500, height: 260 } }); p.on('pageerror', e => is(false, e.message)); await p.goto(url + '?tek'); await p.waitForFunction(() => window.game, null, { timeout: 90000 });
  const r = await p.evaluate(() => {
    const G = game, S = G.sound, out = []; G.renderer.setAnimationLoop(null); document.querySelectorAll('.sheet').forEach(s => s.hidden = true); G.start(G.LINES[0], false); G.look.render = () => 0; let n = performance.now(), t = 0; const m = G.W.buildings.filter(q => q.k === 'mosque'); S.street = (k, at) => { out.push([Math.round(t), k, Math.round(Math.hypot(at.x - G.v.x, at.z - G.v.z)), !!at.vx]); return true; };
    G.weather.set('acik', true); const places = [[634, 500], [-320, 430], [300, -40], [-100, 940], [900, 300]], end = performance.now() + 45000; for (let i = 0; i < 1500 * 4 && performance.now() < end; i++) { if (i % 1200 === 0) { const q = places[i / 1200 % 5]; G.v.reset(q[0], q[1], 0); } G.frame(n += 250); t += .25; } return { out, t, mosques: m.map(q => [q.name, !!q.call, Math.round(q.tall || 0)]) };
  });
  console.log(JSON.stringify(r)); is(r.out.length > 2, 'gezerken ara ara sokak sesi'); is(r.out.every(q => q[2] < (q[1] === 'ezan' ? 440 : 330)), 'hepsi duyulacak yakınlıkta'); is(r.out.some(q => q[1] === 'ezan'), 'ezan camiden'); await p.close();
}
await b.close(); console.log(bad ? bad + ' FAULT' : 'OK'); process.exit(bad ? 1 : 0);
