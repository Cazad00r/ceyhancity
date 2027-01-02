// Looks for black pictures, and checks the settings and the automatic quality with a made-up clock. Server on 8123 first.
// Run: node tools/screen.mjs
import { createRequire } from 'module'; const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const c = await b.newContext({ viewport: { width: 240, height: 112 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }), p = await c.newPage(); let bad = 0;
p.on('pageerror', e => { bad++; console.log('ERR', e.stack.slice(0, 600)); }); p.on('console', m => m.type() === 'error' && !/ERR_|404/.test(m.text()) && (bad++, console.log(m.text().slice(0, 900))));
await p.goto(`http://localhost:${process.env.PORT || 8123}/`); await p.waitForFunction(() => window.game, null, { timeout: 90000 });
const r = await p.evaluate(async () => {
  const G = game; G.renderer.setAnimationLoop(null); G.start(G.LINES[0], false); const k = document.createElement('canvas'); k.width = 32; k.height = 16; const x = k.getContext('2d', { willReadFrequently: true }); let now = performance.now();
  const dark = () => { x.fillStyle = '#000'; x.fillRect(0, 0, 32, 16); x.drawImage(G.renderer.domElement, 0, 0, 32, 16); const d = x.getImageData(0, 0, 32, 16).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / 1536 < 8; };
  const out = {}, real = G.look.render.bind(G.look), state = () => [G.pace.rung, G.look.w + 'x' + G.look.h, G.renderer.domElement.width].join(' '), sizes = new Set();
  // the software renderer here is slow: only frames in which the quality can change, and the one after, are really drawn
  const run = (name, sec, ms) => { let black = 0, seen = 0, after = 0; const until = now + sec * 1000; while (now < until) { const draw = after || G.pace.sum + .04 >= .45, was = state(); G.look.render = draw ? real : () => 0; G.v.v = 0; G.frame(now += ms(G)); if (draw) { seen++; if (dark()) black++; } after = !draw ? 0 : state() !== was ? 1 : 0; sizes.add(state()); } out[name] = { black, seen, end: state(), stuck: !!G.pace.stuck, low: G.pace.low }; };
  run('slow picture', 20, G => G.look.w > 420 ? 24 : 16.7); run('calm', 42, () => 16.7); run('30 Hz phone', 22, () => 33.4);
  out.sizes = [...sizes]; G.look.render = real; return out; });
console.log(JSON.stringify(r)); for (const k in r) if (r[k].black) bad++;
// every setting once, each must draw a picture
console.log(JSON.stringify(await p.evaluate(async () => { const G = game, o = {}; let now = performance.now(); const k = document.createElement('canvas'); k.width = 8; k.height = 8; const x = k.getContext('2d', { willReadFrequently: true });
  for (const id of ['gShadow', 'gView', 'gDof', 'gLight', 'gRes', 'gPreset']) { const s = document.getElementById(id); for (const v of [...s.options].map(q => q.value)) { s.value = v; s.dispatchEvent(new Event('change')); G.frame(now += 16); x.drawImage(G.renderer.domElement, 0, 0, 8, 8); const d = x.getImageData(4, 1, 1, 1).data; o[id + ' ' + v] = d[0] + d[1] + d[2] > 30 ? G.look.w : 'BLACK'; } } document.getElementById('gReset').click(); return o; })));
// the phone takes the graphics memory away and gives it back
const lost = await p.evaluate(async () => { const G = game, e = G.renderer.getContext().getExtension('WEBGL_lose_context'), q = ms => new Promise(r => setTimeout(r, ms)); e.loseContext(); await q(300); const shown = !document.querySelector('#lost').hidden; e.restoreContext(); await q(800); let now = performance.now(); for (let i = 0; i < 3; i++) G.frame(now += 16); const k = document.createElement('canvas'); k.width = k.height = 8; const x = k.getContext('2d'); x.drawImage(G.renderer.domElement, 0, 0, 8, 8); const d = x.getImageData(4, 1, 1, 1).data; return { shown, back: document.querySelector('#lost').hidden, pixel: [...d] }; });
console.log(JSON.stringify(lost)); if (!lost.shown || !lost.back || lost.pixel[0] + lost.pixel[1] + lost.pixel[2] < 30) bad++; await b.close(); console.log(bad ? `${bad} PROBLEMS` : 'OK'); process.exit(bad ? 1 : 0);
