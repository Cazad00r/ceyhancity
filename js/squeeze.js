// Pictures in the chip's own packed format (ASTC on phones, BC7 on computers): a quarter of the memory and of the traffic between memory
// and chip, so the phone stays cooler, with no difference to see. The packing runs beside the game (squeezework.js); until a picture is
// ready its plain version is drawn. Chips that know neither format keep the plain one.
import * as T from '../vendor/three.module.min.js';
let kind = null, worker = null, next = 0; const open = new Map(), ready = [];
export const PACKED = { n: 0, plain: 0, size: 0, get left() { return open.size + ready.length; } };   // for the speed test and the tests: pictures, bytes before, bytes now
// which format this chip knows; before the first take()
export function squeezer(renderer) {
  const x = renderer.extensions; const ask = location.search.match(/[?&](duz|bc7)\b/)?.[1]; if (ask === 'duz' || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;
  kind = ask !== 'bc7' && x.has('WEBGL_compressed_texture_astc') ? 'astc' : x.has('EXT_texture_compression_bptc') ? 'bc7' : null; return kind;
}
const stop = () => { kind = null; for (const [t] of open.values()) t.taken = false; open.clear(); worker?.terminate(); worker = null; };
// a picture that stays as it is: call it while it is still in the phone's memory. Sizes of 4 points each, large ones only
export function take(t) {
  const c = t?.image; if (!kind || !c?.width || t.taken || c.width % 4 || c.height % 4 || c.width * c.height * (c.depth || 1) < 250000) return t; t.taken = true;
  if (!worker) { worker = new Worker(new URL('./squeezework.js' + (window.STAMP?.['js/squeezework.js'] || ''), import.meta.url)); worker.onmessage = e => came(e.data); worker.onerror = e => { e.preventDefault?.(); stop(); }; }
  const id = ++next, job = { id, kind, flip: t.flipY }; open.set(id, [t, { width: c.width, height: c.height, depth: c.depth || 1 }]);
  if (c.data) { const d = c.data.slice(); worker.postMessage({ ...job, pic: { data: d, width: c.width, height: c.height, depth: c.depth || 1 } }, [d.buffer]); }
  else createImageBitmap(c).then(pic => worker ? worker.postMessage({ ...job, pic }, [pic]) : pic.close(), () => { open.delete(id); t.taken = false; }); return t;
}
function came({ id, mips, error }) { const q = open.get(id); if (!q) return; open.delete(id); if (error) { q[0].taken = false; return; } ready.push([...q, mips]); if (!open.size) { worker?.terminate(); worker = null; } swap(t => !t.seen); }
// puts packed pictures in the place of the plain ones. which: only these
export function swap(which = () => true, most = 1e9) { for (let i = 0; i < ready.length && most > 0;) { const [t, size, mips] = ready[i]; if (!which(t)) { i++; continue; } ready.splice(i, 1); most--; put(t, size, mips); } return ready.length; }
function put(t, size, mips) {
  const deep = size.depth > 1, was = { again: t.again, update: t.onUpdate, format: t.format, mipmaps: t.generateMipmaps, flip: t.flipY }; t.dispose();
  const c = t.image; if (c?.getContext) c.width = c.height = 0;
  Object.assign(t, { isCompressedTexture: true, format: kind === 'astc' ? T.RGBA_ASTC_4x4_Format : T.RGBA_BPTC_Format, generateMipmaps: false, mipmaps: mips, flipY: false }); if (deep) { t.isDataArrayTexture = false; t.isCompressedArrayTexture = true; } t.image = size; t.needsUpdate = true;
  PACKED.n++; PACKED.plain += size.width * size.height * size.depth * 16 / 3; PACKED.size += mips.reduce((s, m) => s + m.data.length, 0);
  // once the chip has it the phone lets go of it; only after the chip was taken away (reborn in textures.js) the plain one is painted again
  t.onUpdate = null; if (was.again) { const back = () => { Object.assign(t, { isCompressedTexture: false, format: was.format, generateMipmaps: was.mipmaps, mipmaps: [], flipY: was.flip, again: was.again, onUpdate: was.update }); if (deep) { t.isDataArrayTexture = true; t.isCompressedArrayTexture = false; } }; gone(t, () => { back(); return was.again(); }); }
}
let gone = () => 0; export const giveUp = f => gone = f;   // textures.js keeps the list of what has to be made again
