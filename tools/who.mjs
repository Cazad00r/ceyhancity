// Lists the heaviest objects of one picture, with where they come from. Run: node tools/who.mjs [x y angle]
import { createRequire } from 'module'; const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), at = process.argv.slice(2).map(Number);
const p = await (await b.newContext({ viewport: { width: 422, height: 195 }, hasTouch: true, isMobile: true })).newPage(); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 400)));
await p.goto(`http://localhost:${process.env.PORT || 8123}/`); await p.waitForFunction(() => window.game, null, { timeout: 90000 });
console.log(await p.evaluate(([x = 170, y = -214, a = 143]) => {
  const G = game, out = new Map(), names = new Map(Object.entries(G.city.mat).map(([k, m]) => [m, k])); G.renderer.setAnimationLoop(null); G.weather.set('acik', true); G.start(G.LINES[0], false); G.v.reset(x, -y, -a * Math.PI / 180); G.traffic.fill(G.v); G.city.update(x, -y, true); G.frame(performance.now());
  const real = G.renderer.renderBufferDirect; G.renderer.renderBufferDirect = function (c, s, g, m, o, gr) {
    const n = (g.drawRange.count < 1e9 ? g.drawRange.count : g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); let q = o, way = []; while (q) { if (q.userData.bus) way.push('bus'); if (q.name) way.push(q.name); q = q.parent; }
    const k = [m.type === 'MeshDepthMaterial' ? 'gölge' : 'resim', names.get(o.material) || o.material.type, o.isInstancedMesh ? 'x' + o.count : '', way.join('/'), 'sıra ' + o.renderOrder, o.people !== undefined ? 'insan' + o.people : '', o.geometry.type === 'BufferGeometry' ? '' : o.geometry.type].join(' '); const e = out.get(k) || [0, 0]; e[0]++; e[1] += n; out.set(k, e); return real.call(this, c, s, g, m, o, gr); };
  G.frame(performance.now()); return [...out].sort((a, b) => b[1][1] - a[1][1] || b[1][0] - a[1][0]).slice(0, 60).map(([k, v]) => `${v[0]}\t${Math.round(v[1])}\t${k}`).join('\n'); }, at)); await b.close();
