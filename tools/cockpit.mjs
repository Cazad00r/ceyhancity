// The cabin as the driver can see it: for each vehicle one sheet of pictures in every direction the finger can turn the view, up to its ends.
// Run: node tools/cockpit.mjs OUTFOLDER [dolmus,midibus,servis] [time] [upright]   (PORT as for the other tools).
// time "delik": nothing but the vehicle before a magenta ground, its glass painted green. Whatever is still magenta is a hole in the cabin; tells how many dots per vehicle.
// Look for: road through the floor, open edges, faces that are missing or cross each other
import { createRequire } from 'module'; import fs from 'fs'; const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const [out = '.', cars = 'dolmus,midibus,servis', time = 'gunduz', up] = process.argv.slice(2), W = up ? 300 : 560, H = up ? 640 : 300;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto(`http://localhost:${process.env.PORT || 8123}/?tek`); await p.waitForFunction(() => window.game, null, { timeout: 45000 }); fs.mkdirSync(out, { recursive: true });
for (const car of cars.split(',')) {
  const d = await p.evaluate(async ([car, time, W, H]) => {
    const G = game; (await import('/js/fleet.js')).FLEET.forEach(f => f.soon = false); G.renderer.setAnimationLoop(null); document.querySelectorAll('.sheet,#hud').forEach(e => e.style.display = 'none'); G.save.car = car; G.choose(car); G.save.time = time === 'delik' ? 'gunduz' : time; G.look.set(G.save.time); G.weather.set('acik', true); G.start(G.LINES[0], false); G.mode = 'cabin'; let n = performance.now(); for (let k = 0; k < 4; k++) G.frame(n += 33); let holes = 0; const hunt = time === 'delik', T = G.scene.constructor && await import('/vendor/three.module.min.js'), keep = new Set();
    if (hunt) { const draw = G.look.render.bind(G.look); G.look.render = (cam, dt) => { let o = G.bus.g; keep.clear(); while (o) { keep.add(o); o = o.parent; } const off = G.scene.children.filter(q => !keep.has(q) && !q.isLight && q.visible), was = new Map(), bg = G.scene.background; off.forEach(q => q.visible = false); G.scene.background = new T.Color(1, 0, 1);
      G.bus.g.traverse(q => { if (q.material && [q.material].flat()[0].transparent && !q.material.alphaTest) { was.set(q, q.material); q.material = window.GL ||= new T.MeshBasicMaterial({ color: '#00ff00', side: 2, fog: false }); } }); draw(cam, 0, [.1, 1e4, 2e4, 0]); was.forEach((m, q) => q.material = m); off.forEach(q => q.visible = true); G.scene.background = bg; }; }
    const c = document.createElement('canvas'), X = [-2.6, -1.5, -.7, 0, .7, 1.5, 2.6], Y = [-.6, 0, .45, .9]; c.width = X.length * W; c.height = Y.length * H; const g = c.getContext('2d');
    Y.forEach((y, j) => X.forEach((x, i) => { Object.assign(G.ctl.look, { x, y, z: 1 }); G.frame(n += 16); g.drawImage(G.renderer.domElement, i * W, j * H, W, H); })); if (hunt) { const q = g.getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < q.length; i += 4) if (q[i] > 150 && q[i + 1] < 90 && q[i + 2] > 150) holes++; } return [G.bus.car.id + (hunt ? ' holes ' + holes : ''), c.toDataURL('image/jpeg', .9)];
  }, [car, time, W, H]); console.log(car, d[0]); fs.writeFileSync(`${out}/kokpit-${car}-${time}${up ? '-dik' : ''}.jpg`, Buffer.from(d[1].split(',')[1], 'base64'));
}
await b.close();
