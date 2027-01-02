// What a drive costs the graphics chip, frame by frame: every frame is drawn and waited for, and the ones far above their neighbours are
// listed with what happened in them. Run: node tools/road.mjs [line] [seconds] [start metre] [WxH]
import { createRequire } from 'module'; const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const [nr = 0, sec = 20, from = 100, wh = '422x195'] = process.argv.slice(2), [w, h] = wh.split('x').map(Number);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 400)));
await p.goto(`http://localhost:${process.env.PORT || 8123}/`); await p.waitForFunction(() => window.game, null, { timeout: 90000 }); await p.waitForTimeout(3000);
console.log(await p.evaluate(async ([nr, sec, from]) => {
  const G = game, gl = G.renderer.getContext(), px = new Uint8Array(4); G.renderer.setAnimationLoop(null); G.weather.set('acik', true); G.start(G.LINES[nr], false); const line = G.trip.line, P = line.path, A = line.at;
  let bytes = 0, tex = 0, tri = 0, calls = 0; const wrap = (k, f) => { const o = gl[k].bind(gl); gl[k] = (...a) => { f(a); return o(...a); }; }; wrap('bufferData', a => bytes += a[4] ? a[4] * a[1].BYTES_PER_ELEMENT : a[1]?.byteLength || 0); wrap('bufferSubData', a => bytes += a[4] ? a[4] * a[2].BYTES_PER_ELEMENT : a[2]?.byteLength || 0); wrap('texSubImage2D', a => tex += a.length > 7 ? a[4] * a[5] * 4 : (a[6]?.width || 0) * (a[6]?.height || 0) * 4); wrap('texImage2D', a => tex += a[a.length - 1]?.byteLength || (a[5]?.width || 0) * (a[5]?.height || 0) * 4);
  const sync = () => { G.renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }, rows = []; let now = performance.now(), k = 1;
  G.renderer.info.autoReset = false;
  for (let i = 0; i < sec * 60; i++) {
    const s = from + i / 60 * 14; while (k < A.length - 1 && A[k] < s) k++; const a = P[k - 1], c = P[k], t0 = (s - A[k - 1]) / (A[k] - A[k - 1] || 1), X = a.x ?? a[0], Z = a.z ?? a[1], X2 = c.x ?? c[0], Z2 = c.z ?? c[1]; G.v.reset(X + (X2 - X) * t0, Z + (Z2 - Z) * t0, Math.atan2(X - X2, Z - Z2));
    bytes = tex = 0; G.renderer.info.reset(); const ph = G.look.phase, st = G.look.stale, rung = G.pace.rung, t = performance.now(); G.frame(now += 16.7); const code = performance.now() - t, ph2 = G.look.phase; sync(); rows.push({ i, ms: performance.now() - t, code, ph: ph2 ? (ph || 0) + 1 : ph, st, kb: bytes >> 10, tex: tex >> 10, tri: G.renderer.info.render.triangles, rung }); if (i % 30 === 0) await new Promise(r => setTimeout(r));
  }
  const R = rows.slice(20), S = R.map(r => r.ms).sort((a, b) => a - b), q = f => S[S.length * f | 0].toFixed(1), M = S[S.length >> 1], grp = {}; for (const r of R) { const g = (r.st ? 'shadow all ' : r.ph ? 'shadow ' + r.ph + ' ' : '') + (r.kb > 60 ? 'upload ' : '') + (r.tex > 300 ? 'texture ' : '') || 'plain'; (grp[g] ||= []).push(r); }
  const mid = (a, k) => { a = a.map(r => r[k]).sort((x, y) => x - y); return a[a.length >> 1]; };
  return [`frames ${R.length}, half below ${q(.5)}, 95% ${q(.95)}, 99% ${q(.99)}, longest ${S.at(-1).toFixed(1)} ms, more than 1.4x the middle: ${R.filter(r => r.ms > M * 1.4).length}`, ...Object.entries(grp).map(([g, a]) => `${g}: ${a.length}x, middle ${mid(a, 'ms').toFixed(1)} ms, code ${mid(a, 'code').toFixed(1)}, ${mid(a, 'kb')} KB, pictures ${mid(a, 'tex')} KB, longest ${Math.max(...a.map(r => r.ms)).toFixed(1)}`), 'worst: ' + [...R].sort((a, b) => b.ms - a.ms).slice(0, 12).map(r => `#${r.i} ${r.ms.toFixed(0)}ms code ${r.code.toFixed(1)} ph${r.ph}${r.st ? '!' : ''} ${r.kb}KB tex${r.tex} rung${r.rung}`).join(' | ')].join('\n');
}, [+nr, +sec, +from])); await b.close();
