// The driving screen at phone sizes, both cameras: writes pictures and reports switches that overlap or leave the screen.
// Server on 8123 first. Run: OUT=/tmp node tools/ui.mjs
import { createRequire } from 'module'; const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const OUT = process.env.OUT || '.', b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
// name, width, height, safe area left and right, bottom
const S = [['iphone13', 844, 390, 47, 21], ['iphone13-safari', 750, 342, 0, 21], ['promax', 956, 440, 62, 21], ['kucuk', 667, 375, 0, 0], ['dik', 390, 760, 0, 0], ['bilgisayar', 1280, 720, 0, 0]];
const only = process.argv[2]?.split(',');
const c = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), p = await c.newPage(); p.on('pageerror', e => { bad++; console.log('ERR', e.stack.slice(0, 500)); });
await p.goto(`http://localhost:${process.env.PORT || 8123}/`); await p.waitForFunction(() => window.game, null, { timeout: 90000 }); await p.evaluate(() => { const G = game; G.renderer.setAnimationLoop(null); G.start(G.LINES[0], false); for (let i = 0; i < 60; i++) G.step(1 / 60); });
for (const [n, w, h, sx, sb] of S) { if (only && !only.includes(n)) continue; await p.setViewportSize({ width: w, height: h });
  for (const [mode, auto] of [['chase', true], ['cabin', true], ['chase', false]]) { if (!auto && !['iphone13', 'dik', 'bilgisayar'].includes(n)) continue;
    const r = await p.evaluate(async ([mode, auto, sx, sb, desk]) => { const G = game; document.body.classList.toggle('touch', !desk); document.querySelector('#hud').style.inset = `0 ${sx}px ${sb}px ${sx}px`; G.mode = mode; const s = document.querySelector('#sGear'); s.value = auto ? 'oto' : 'duz'; s.onchange(); dispatchEvent(new Event('resize')); await new Promise(r => setTimeout(r, 60)); G.pace.reset(5); let t = performance.now(); for (let i = 0; i < 3; i++) G.frame(t += 40); document.querySelector('#msg').classList.add('show'); document.querySelector('#doorBtn').hidden = false;
      const e = [...document.querySelectorAll('#scr,#street,#info,#msg,.b,#dial,#auto,#shifter,#wheel,#gas,#brake,#doorBtn')].map(q => [q.id, q.getBoundingClientRect()]).filter(q => q[1].width), out = [];
      for (let i = 0; i < e.length; i++) { const [m, A] = e[i]; if (A.left < sx - 1 || A.top < 0 || A.right > innerWidth - sx + 1 || A.bottom > innerHeight - sb + 1) out.push(m + ' outside'); for (let j = i + 1; j < e.length; j++) { const [k, B] = e[j], x = Math.min(A.right, B.right) - Math.max(A.left, B.left), y = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top); if (x > 1.5 && y > 1.5) out.push(`${m}+${k} ${Math.round(x)}x${Math.round(y)}`); } } return out; }, [mode, auto, sx, sb, n === 'bilgisayar']);
    console.log(n, mode, auto ? 'oto' : 'düz', r.length ? r.join(', ') : 'ok'); bad += r.length; await p.screenshot({ timeout: 90000, path: `${OUT}/ui-${n}-${mode}${auto ? '' : '-duz'}.png` }); } }
await b.close(); process.exit(bad ? 1 : 0);
