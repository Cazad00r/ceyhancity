// Is everything there while driving? Drives a line at 50 km/h in real steps (40 a second, nothing waits for the town) and looks at every frame for what
// is missing: parcels near the bus that are not on the chip yet, houses that are not built, pictures (textures) that are empty, models with broken numbers.
// Takes a picture every so many metres. Run: OUT=/tmp node tools/whole.mjs [line] [from] [metres] [picture every m] [chase|cabin] [time]
import { createRequire } from 'module'; const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const [nr = 0, from = 50, far = 900, every = 150, mode = 'chase', time = 'gunduz', speed = 14] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage(); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 400))); p.on('console', m => m.type() === 'error' || /GL_INVALID|WebGL: /.test(m.text()) ? console.log('CONSOLE', m.text().slice(0, 200)) : 0); p.on('requestfailed', r => /localhost/.test(r.url()) && console.log('REQUEST', r.url())); p.on('response', r => r.status() >= 400 && console.log('REQUEST', r.status(), r.url()));
await p.goto(`http://localhost:${process.env.PORT || 8123}/`); await p.waitForFunction(() => window.game, null, { timeout: 90000 });
await p.evaluate(([nr, mode, time]) => { const G = game; G.renderer.setAnimationLoop(null); document.querySelectorAll('.sheet').forEach(s => s.hidden = true); G.save.time = time; G.look.set(time); G.weather.set('acik', true); G.start(G.LINES[nr], false); G.mode = mode; window.D = { k: 1, s: 0, now: performance.now(), late: 0, worst: 0, holes: 0 }; }, [+nr, mode, time]);
const go = async (to, shot) => p.evaluate(([to, speed, shot]) => {
  const G = game, D = window.D, P = G.trip?.line.path || D.P, A = G.trip?.line.at || D.A; D.P = P; D.A = A; const n = Math.max(1, Math.ceil((to - D.s) / speed * 60)), from = D.s, L = G.look, draw = L.render;
  for (let i = 1; i <= n; i++) {
    const s = from + (to - from) * i / n; if (s >= A[A.length - 1] - 5) return false; while (D.k < A.length - 1 && A[D.k] < s) D.k++; const k = D.k, a = P[k - 1], c = P[k], t = (s - A[k - 1]) / (A[k] - A[k - 1] || 1), X = a.x ?? a[0], Z = a.z ?? a[1], X2 = c.x ?? c[0], Z2 = c.z ?? c[1]; G.v.reset(X + (X2 - X) * t, Z + (Z2 - Z) * t, Math.atan2(X - X2, Z - Z2)); D.s = s;
    if (i % 12 && i < n) { const pick = L.sets.map(q => q.pick); L.render = function (cam, dt) { }; G.frame(D.now += 16.7); L.render = draw; } else G.frame(D.now += 16.7);
    const K = G.city.pack; if (K?.at) { let w = 0; for (const q of K.parcels) { if (!q.keep || q.on && q.sent >= (q.F.n || 0)) continue; const d = Math.hypot(q.x - G.v.x, q.z - G.v.z) - q.r, lim = q.near === Infinity ? 1e9 : Math.min(K.at.v, q.near); if (d < lim - 15) { w++; D.worst = Math.max(D.worst, lim - d); } } if (w) D.late++; D.most = Math.max(D.most || 0, w); }
  } return true;
}, [to, +speed, shot]);
for (let s = +from, i = 0; s <= +from + +far; s += +every, i++) { if (!await go(s)) break; await p.screenshot({ path: `${process.env.OUT || '.'}/w${nr}_${i}.png` }); }
console.log(nr, await p.evaluate(() => {
  const G = game, out = [], seen = new Set(); G.scene.traverse(o => { if (!o.geometry) return; for (const m of [o.material].flat()) for (const k of ['map', 'alphaMap', 'emissiveMap', 'normalMap']) { const t = m?.[k]; if (!t || seen.has(t)) continue; seen.add(t); const im = t.image, d = im?.data; if (!im || !(im.width > 0)) { const q = G.renderer.properties.get(t); if (!q.__webglTexture) out.push(`empty picture ${o.userData.kind || o.name || o.type} ${k}`); } else if (d && d.length > 4 && d.every(v => !v)) out.push(`black picture ${o.userData.kind || o.name}`); }
    const a = o.geometry.attributes.position?.array; if (a && !seen.has(o.geometry)) { seen.add(o.geometry); let bad = 0; for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) bad++; if (bad) out.push(`broken model ${o.userData.kind || o.name} ${bad}`); } });
  const D = window.D; return { frames_with_late_parcels: D.late, most_at_once: D.most, metres_late: Math.round(D.worst), pictures: seen.size, faults: out };
})); await b.close();
