// What the game holds on the graphics card, and how near its shaders are to the limits of an iPhone.
// Run: PORT=8123 node tools/weight.mjs   (pixels as on an iPhone 13 Pro Max: 926 x 428, three pixels to a point)
import { createRequire } from 'module'; const { chromium } = createRequire(process.env.NODE_MODULES || import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 926, height: 428 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true })).newPage(); p.on('pageerror', e => console.log('ERR', e.message));
await p.addInitScript(() => {
  const mk = document.createElement.bind(document), all = window.__c = []; document.createElement = (k, ...a) => { const e = mk(k, ...a); if (k === 'canvas') all.push(new WeakRef(e)); return e; };
  const P = WebGL2RenderingContext.prototype, G = P, W = window.__w = { tex: new Map(), buf: new Map(), rb: new Map(), prog: new Set(), peak: 0 };
  const bpp = f => ({ [G.R8]: 1, [G.RG8]: 2, [G.RGBA8]: 4, [G.SRGB8_ALPHA8]: 4, [G.RGBA16F]: 8, [G.RGBA32F]: 16, [G.R32F]: 4, [G.RG16F]: 4, [G.R16F]: 2, [G.R11F_G11F_B10F]: 4, [G.DEPTH_COMPONENT24]: 4, [G.DEPTH_COMPONENT16]: 2, [G.DEPTH_COMPONENT32F]: 4, [G.DEPTH24_STENCIL8]: 4, [G.RGB8]: 4, [G.RGBA]: 4, [G.RED]: 1, [G.RG]: 2 })[f] ?? (console.log('format?', f), 4);
  const now = gl => { let s = 0; for (const m of [W.tex, W.buf, W.rb]) for (const v of m.values()) s += v.n ?? v; W.peak = Math.max(W.peak, s); };
  const wrap = (k, f) => { const o = P[k]; P[k] = function (...a) { const r = o.apply(this, a); f(this, a, r); now(); return r; }; };
  const bt = (gl, t) => gl.getParameter({ [G.TEXTURE_2D]: G.TEXTURE_BINDING_2D, [G.TEXTURE_2D_ARRAY]: G.TEXTURE_BINDING_2D_ARRAY, [G.TEXTURE_CUBE_MAP]: G.TEXTURE_BINDING_CUBE_MAP, [G.TEXTURE_3D]: G.TEXTURE_BINDING_3D }[t] ?? G.TEXTURE_BINDING_CUBE_MAP);
  wrap('texStorage2D', (gl, [t, l, f, w, h]) => { let n = 0; for (let i = 0; i < l; i++) n += Math.max(1, w >> i) * Math.max(1, h >> i); W.tex.set(bt(gl, t), { n: n * bpp(f) * (t === G.TEXTURE_CUBE_MAP ? 6 : 1), w, h, l, f }); });
  wrap('texStorage3D', (gl, [t, l, f, w, h, d]) => { let n = 0; for (let i = 0; i < l; i++) n += Math.max(1, w >> i) * Math.max(1, h >> i); W.tex.set(bt(gl, t), { n: n * bpp(f) * d, w, h, d, l, f }); });
  wrap('texImage2D', (gl, a) => { if (a.length < 9) return; const q = bt(gl, a[0]), v = { n: a[3] * a[4] * bpp(a[2]), w: a[3], h: a[4], f: a[2] }; if (!a[1]) W.tex.set(q, v); });
  wrap('deleteTexture', (gl, [t]) => W.tex.delete(t));
  wrap('bufferData', (gl, [t, d]) => W.buf.set(gl.getParameter(t === G.ELEMENT_ARRAY_BUFFER ? G.ELEMENT_ARRAY_BUFFER_BINDING : t === G.UNIFORM_BUFFER ? G.UNIFORM_BUFFER_BINDING : G.ARRAY_BUFFER_BINDING), typeof d === 'number' ? d : d?.byteLength || 0));
  wrap('deleteBuffer', (gl, [t]) => W.buf.delete(t));
  wrap('renderbufferStorageMultisample', (gl, [t, s, f, w, h]) => W.rb.set(gl.getParameter(G.RENDERBUFFER_BINDING), w * h * bpp(f) * Math.max(1, s)));
  wrap('renderbufferStorage', (gl, [t, f, w, h]) => W.rb.set(gl.getParameter(G.RENDERBUFFER_BINDING), w * h * bpp(f))); wrap('deleteRenderbuffer', (gl, [t]) => W.rb.delete(t));
  wrap('linkProgram', (gl, [q]) => { W.gl = gl; W.prog.add(q); }); wrap('deleteProgram', (gl, [q]) => W.prog.delete(q));
});
await p.goto(`http://localhost:${process.env.PORT || 8123}/`); await p.waitForFunction(() => window.game, null, { timeout: 90000 }); await p.waitForTimeout(5000); await p.waitForFunction(() => !game.city.mat.poster.map.image.width && !game.city.mat.board?.map?.image?.width, null, { timeout: 45000 }).catch(() => console.log('the signs are not put away yet'));   // what goes on behind the menu
const out = await p.evaluate(async () => {
  const G = game, W = __w, gl = W.gl, MB = n => +(n / 1048576).toFixed(1), sum = m => [...m.values()].reduce((s, v) => s + (v.n ?? v), 0); G.renderer.setAnimationLoop(null); G.start(G.LINES[0], false); for (const m of ['chase', 'cabin']) { G.mode = m; for (let i = 0; i < 3; i++) G.frame(performance.now() + i * 17); }
  const top = [...W.tex.values()].sort((a, b) => b.n - a.n).slice(0, 14).map(t => `${t.w}x${t.h}${t.d ? 'x' + t.d : ''} ${MB(t.n)}`);
  let sam = 0, vu = 0, at = 0; const size = { [gl.FLOAT_MAT4]: 4, [gl.FLOAT_MAT3]: 3 };
  for (const q of W.prog) { if (!gl.getProgramParameter(q, gl.LINK_STATUS)) continue; let s = 0, u = 0; for (let i = 0; i < gl.getProgramParameter(q, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(q, i); if ([gl.SAMPLER_2D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_3D, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_CUBE_SHADOW, gl.SAMPLER_2D_ARRAY_SHADOW, gl.UNSIGNED_INT_SAMPLER_2D].includes(a.type)) s += a.size; else u += a.size * (size[a.type] || 1); } sam = Math.max(sam, s); vu = Math.max(vu, u); at = Math.max(at, gl.getProgramParameter(q, gl.ACTIVE_ATTRIBUTES)); }
  const layers = Math.max(0, ...[...W.tex.values()].map(t => t.d || 0));
  return { 'graphics MB': { textures: MB(sum(W.tex)), buffers: MB(sum(W.buf)), 'render buffers': MB(sum(W.rb)), peak: MB(W.peak) }, shaders: W.prog.size, 'most samplers (limit 16)': sam, 'most uniform vectors (limit 1024)': vu, 'most attributes (limit 16)': at, 'most layers (limit 2048, 256 by the rule)': layers, biggest: top };
}); const c = await p.context().newCDPSession(p); await c.send('HeapProfiler.collectGarbage'); const u = await c.send('Runtime.getHeapUsage');
console.log(JSON.stringify({ 'script MB': Math.round(u.usedSize / 1048576), 'painted by the phone MB': await p.evaluate(() => Math.round(__c.reduce((s, r) => { const c = r.deref(); return s + (c ? c.width * c.height * 4 : 0); }, 0) / 1048576)), 'plain data MB': Math.round(u.backingStorageSize / 1048576), ...out }, null, 1)); await b.close();
