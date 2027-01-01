// The speed test: draws the same picture many times, each time without one part, and shows how long every part takes on this device.
// After each group of pictures one pixel is read back, which waits until the graphics chip is really done.
const $ = s => document.querySelector(s), ms = v => v.toFixed(1).replace('.', ',');
export function bindSpeed({ look, cam, city, scene, renderer, sheet, menu, logic, stop, go, focus, version }) {
  const gl = renderer.getContext(), px = new Uint8Array(4), wait = () => new Promise(r => setTimeout(r, 30)); let busy = false, text = '';
  const draw = n => { for (let i = 0; i < n; i++) look.render(cam, .016, focus); }, sync = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  async function time() { draw(2); sync(); await wait(); const all = [], code = []; for (let k = 0; k < 3; k++) { const t = performance.now(); draw(5); const c = performance.now(); sync(); all.push((performance.now() - t) / 5); code.push((c - t) / 5); await wait(); } all.sort((a, b) => a - b); code.sort((a, b) => a - b); return [all[1], code[1]]; }
  const hide = test => { const off = []; scene.traverse(m => { if ((m.isMesh || m.isLine) && m.visible && m !== look.dome && m !== look.floor && test(m)) { m.visible = false; off.push(m); } }); return () => off.forEach(m => m.visible = true); };
  const mats = new Map(Object.entries(city.mat).map(([k, m]) => [m, k])), kind = m => mats.get(m.material), tree = m => kind(m) === 'tree', solid = m => ['house', 'flat', 'stone', 'metal', 'tile', 'plain', 'shop', 'board', 'sign', 'kerb', 'deck'].includes(kind(m)), flat = m => m.renderOrder < 0 && m.renderOrder > -200, rest = m => !tree(m) && !solid(m) && !flat(m);
  const fx = () => { const o = [look.dof, look.glow, look.ao]; look.dof = 0; look.glow = look.ao = false; return () => { [look.dof, look.glow, look.ao] = o; }; }, size = f => { const o = [look.w, look.h, look.part]; look.size(look.w * f, look.h * f, look.part * f); return () => look.size(...o); }, rt = k => { const o = { msaa: look.msaa, plain: look.plain }; Object.assign(look, k); look.renew(); return () => { Object.assign(look, o); look.renew(); }; };
  const PARTS = [
    ['Gölge çizimi', () => { const s = renderer.shadowMap, o = s.autoUpdate; s.autoUpdate = false; return () => s.autoUpdate = o; }], ['Işık efektleri', fx], ['Kenar yumuşatma', () => rt({ msaa: 0 })], ['Derinlik resmi', () => { const a = fx(), b = rt({ plain: true }); return () => { b(); a(); }; }, 1], ['Boşa bellek yazımı', () => { look.drop = false; return () => look.drop = true; }], ['Yarım çözünürlük', () => size(.707)],
    ['Ağaç ve çimen', () => hide(tree)], ['Binalar', () => hide(solid)], ['Yol ve zemin', () => hide(flat)], ['Araç, insan ve kalanı', () => hide(rest)], ['Hepsi (yalnız gökyüzü)', () => hide(() => true)],
  ];
  async function run() {
    if (busy) return; busy = true; sheet('speed'); stop(); const rows = []; $('#spGo').disabled = $('#spCopy').disabled = true; const show = () => $('#spList').replaceChildren(...rows.flatMap(([a, b]) => { const d = document.createElement('dt'), e = document.createElement('dd'); d.textContent = a; e.textContent = b; return [d, e]; }));
    try {
      const gaps = []; await new Promise(r => { let last = 0, n = 0; const f = t => { if (last) gaps.push(t - last); last = t; if (n++ < 40) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); }); gaps.sort((a, b) => a - b); const hz = Math.round(1000 / gaps[gaps.length >> 1]);
      const own = []; for (let i = 0; i < 30; i++) { const t = performance.now(); logic(); own.push(performance.now() - t); } const game = own.reduce((a, b) => a + b) / own.length; const [all, code] = await time(); let fxOnly = all;
      rows.push(['Ekran', `${innerWidth}×${innerHeight}, ${devicePixelRatio} kat, ${hz} Hz`], ['Çizilen resim', `${look.w}×${look.h}${look.small ? ', 32 bit' : ''}`], ['Bir kare', `${ms(all + game)} ms (hedef 16,6)`], ['Oyun hesabı', `${ms(game)} ms`], ['Çizim komutları', `${ms(code)} ms`]); show();
      for (const [name, off, after] of PARTS) { const back = off(); let t; try { [t] = await time(); } finally { back(); } const from = after ? fxOnly : all; if (off === fx) fxOnly = t; rows.push([name, `${ms(from - t)} ms`]); show(); }
      const again = (await time())[0]; rows.push(['Bellekteki parça', `${renderer.info.memory.geometries} model, ${renderer.info.memory.textures} resim`], ['Tekrar ölçüm', `${ms(again + game)} ms`]); show();
    } catch (e) { rows.push(['Hata', String(e.message).slice(0, 80)]); show(); }
    text = `${version}, hız testi\n` + rows.map(r => r.join(': ')).join('\n') + '\n' + navigator.userAgent; $('#spGo').disabled = $('#spCopy').disabled = false; $('#spNote').textContent = 'Bitti. Ekran görüntüsü alıp bana gönder veya Kopyala düğmesine dokun.'; busy = false; go(); return rows;
  }
  $('#speedOpen').onclick = run; $('#spGo').onclick = run; $('#spBack').onclick = () => { if (!busy) menu(); }; $('#spCopy').onclick = async () => { try { await navigator.clipboard.writeText(text); $('#spNote').textContent = 'Kopyalandı.'; } catch { $('#spNote').textContent = 'Kopyalanamadı, ekran görüntüsü alabilirsin.'; } }; return run;
}
