// Pictures of a place. Server on 8123 first. Run: OUT=/tmp node tools/shot.mjs '[["name",x,y,heading,height]]' [gunduz|aksam|gece]
// x, y are map metres (y north), heading is a compass angle. Writes OUT/name.png
import { createRequire } from 'module'; const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const OUT = process.env.OUT || '.';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 844, height: 390 } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 700))); p.on('console', m => m.type() === 'error' && !/ERR_/.test(m.text()) && console.log(m.text().slice(0, 500)));
await p.goto(`http://localhost:${process.env.PORT || 8123}/`); await p.waitForFunction(() => window.game, null, { timeout: 40000 });
await p.evaluate(() => { game.renderer.setAnimationLoop(null); document.querySelector('#hud').style.visibility = 'hidden'; game.cam.userData = 0; });
// camera at map (x,y), compass heading a, height h
if (process.argv[3]) await p.evaluate(t => game.look.set(t), process.argv[3]); const list = JSON.parse(process.argv[2]);
await p.evaluate(() => game.free());
for (const [n, x, y, a, h = 2] of list) { await p.evaluate(([x, y, a, h]) => { game.v.reset(x, -y, -a * Math.PI / 180); game.traffic.fill(game.v); for (let i = 0; i < 100; i++) game.traffic.step(1 / 60, game.v); game.frame(performance.now()); game.city.update(x, -y, true); const k = a * Math.PI / 180; game.cam.position.set(x, h, -y); game.cam.lookAt(x + Math.sin(k) * 10, h + .3, -y - Math.cos(k) * 10); game.cam.fov = 68; game.cam.updateProjectionMatrix(); game.city.update(x, -y, true); document.querySelector('.sheet:not([hidden])')?.setAttribute('hidden', ''); game.scene.children.forEach(() => 0); game.scene.traverse(o => { if (o.userData.bus) o.visible = false; }); game.city.look?.(game.cam, x, -y); game.look.render(game.cam, .016, [3,130,620,1]); }, [x, y, a, h]); await p.screenshot({ path: `${OUT}/${n}.png` }); }
await b.close();
