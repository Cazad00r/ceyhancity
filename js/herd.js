// Many copies of a few models: trees, posts, cars, people, dark spots below things, pools of light. All models of a herd lie in one set of
// buffers and all places of its copies in one picture, so a whole herd costs one order to the chip, however many models and copies there are.
// Every frame (or only when the camera has moved) a list says which copies are drawn: roll() in the shader reads it.
// Layers: 0 everything, 1 only the shadow picture, 2 only the driver's view, 3 only the mirrors, 4 only the picture of distances, 5 only the shadow picture of what stands still.
import * as T from '../vendor/three.module.min.js';
import { jobs, Holes } from './pack.js'; import { veil } from './veil.js';

const S = T.ShaderChunk, W = 256, R = 64;   // width of the picture with the places and of the list, both with four numbers in a pixel
S.uv_pars_vertex += `
#ifdef HERD
attribute float grp; uniform highp sampler2D tHerd, tRoll; mat4 herdM; int herdAt;
float roll(int n){ return texelFetch(tRoll,ivec2((n>>2)&${R - 1},n>>8),0)[n&3]; }
vec4 herd(int k){ int t=herdAt+k; return texelFetch(tHerd,ivec2(t&${W - 1},t>>8),0); }
#endif`;
S.uv_vertex = `#ifdef HERD
herdAt=int(roll(int(roll(int(grp)))+gl_InstanceID))*HERD; herdM=transpose(mat4(herd(0),herd(1),herd(2),vec4(0.,0.,0.,1.)));
#endif
` + S.uv_vertex;
S.color_vertex += '\n#ifdef HERD_TINT\nvColor.rgb*=mix(vec3(1.),herd(3).rgb,vColor.a); vColor.a=1.;\n#endif';
S.morphnormal_vertex += '\n#ifdef HERD\n{ mat3 im=mat3(herdM); objectNormal/=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])); objectNormal=im*objectNormal; }\n#endif';
S.morphtarget_vertex += '\n#ifdef HERD\ntransformed=(herdM*vec4(transformed,1.)).xyz;\n#ifdef LAMPS\n{ vec3 eR=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), eU=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);\nif(position.y>50.) transformed=(herdM*vec4(0.,0.,0.,1.)).xyz+(eR*position.x+eU*(position.y-100.))*length(herdM[0].xyz);   // a glow faces the eye\nelse if(position.z>50.) transformed=(herdM*vec4(0.,position.y,0.,1.)).xyz+normalize(vec3(eR.x,0.,eR.z))*position.x*length(herdM[0].xyz);\nif(position.y<0.&&transformed.y<-.05&&uWet<.02) transformed=vec3(0.); vLp=transformed; }\n#endif\n#endif';
S.color_pars_vertex += '\n#ifdef LAMPS\nuniform float uWet; varying vec3 vLp;\n#endif';
S.color_vertex += '\n#ifdef LAMPS\nif(position.y<0.&&(herdM*vec4(0.,position.y,0.,1.)).y<-.05) vColor.rgb*=uWet;\n#endif';   // mirror pictures in a wet street
// a mirror picture lies only where the ray to it meets asphalt: field.js keeps that in the lowest bit of its alpha
S.color_pars_fragment += '\n#ifdef LAMPS\nvarying vec3 vLp; uniform vec4 uField; uniform highp sampler2D tField; float tar(ivec2 i){ return float(int(texelFetch(tField,i,0).a*255.+.5)&1); }\n#endif';
S.color_fragment += '\n#ifdef LAMPS\nif(vLp.y<-.05){ vec3 g=mix(cameraPosition,vLp,cameraPosition.y/(cameraPosition.y-vLp.y)); vec2 q=(g.xz-uField.xy)*uField.zw*vec2(textureSize(tField,0))-.5; ivec2 i=ivec2(floor(q)); q=fract(q); diffuseColor.rgb*=mix(.08,1.,mix(mix(tar(i),tar(i+ivec2(1,0)),q.x),mix(tar(i+ivec2(0,1)),tar(i+ivec2(1,1)),q.x),q.y)); }\n#endif';

// which copies are drawn in one pass, sorted by model
class Roll {
  constructor(groups) { this.groups = groups; this.g = new Uint8Array(256); this.id = new Uint32Array(256); this.n = 0; this.fixed = 0; this.at = new Int32Array(groups + 1); this.list = { s: new Int32Array(groups), c: new Int32Array(groups), i: new Int32Array(groups), n: 0 }; this.size(4); }
  size(rows) { this.tex?.dispose(); this.rows = rows; this.data = new Float32Array(R * 4 * rows); const t = this.tex = new T.DataTexture(this.data, R, rows, T.RGBAFormat, T.FloatType); t.needsUpdate = true; if (this.u) this.u.value = t; }
  add(g, id) { const n = this.n++; if (n === this.g.length) { const a = new Uint8Array(n * 2), b = new Uint32Array(n * 2); a.set(this.g); b.set(this.id); this.g = a; this.id = b; } this.g[n] = g; this.id[n] = id; }
  done(first, count) {
    const { n, g, id, at, groups, list: L } = this; while (256 + n > this.data.length) this.size(this.rows * 2); const D = this.data; at.fill(0); for (let i = 0; i < n; i++) at[g[i] + 1]++; let k = 0; for (let i = 0; i < groups; i++) { const c = at[i + 1]; if (c) { L.s[k] = first[i]; L.c[k] = count[i]; L.i[k++] = c; } at[i + 1] += at[i]; D[i] = 256 + at[i]; }
    L.n = k; for (let i = 0; i < n; i++) D[256 + at[g[i]]++] = id[i]; this.tex.needsUpdate = true;
  }
}

// a colour with 10 added keeps its own shade: it does not take the colour of the single copy (lamps, glass and tyres of a red car)
export const OWN = 10;
const byte = v => v <= 0 ? 0 : v >= 2 ? 255 : Math.round(Math.sqrt(v / 2) * 255);
// one set of buffers for all models
function join(models) {
  let n = 0, t = 0; for (const g of models) { n += g.attributes.position.count; t += g.index.count; } const P = new Float32Array(n * 3), N = new Int8Array(n * 4), V = new Float32Array(n * 2), K = new Uint8Array(n * 4), G = new Float32Array(n), Q = new Uint8Array(n * 4), I = new (n > 65000 ? Uint32Array : Uint16Array)(t), first = [], count = []; n = t = 0;
  models.forEach((m, k) => { const { position: p, normal: q, uv, color: c, part } = m.attributes, i = m.index.array, b = I.BYTES_PER_ELEMENT; P.set(p.array, n * 3); for (let v = 0; v < p.count; v++) { const o = (n + v) * 4; G[n + v] = k; const own = !!c && c.array[v * 3] >= OWN; for (let j = 0; j < 3; j++) { N[o + j] = Math.round((q ? q.array[v * 3 + j] : j === 1) * 127); K[o + j] = byte(c ? c.array[v * 3 + j] - (own ? OWN : 0) : 1); } K[o + 3] = own ? 0 : 255; if (uv) { V[(n + v) * 2] = uv.array[v * 2]; V[(n + v) * 2 + 1] = uv.array[v * 2 + 1]; } if (part) { Q[o] = part.array[v * 2]; Q[o + 1] = part.array[v * 2 + 1]; } } first.push(t * b); count.push(i.length); for (let j = 0; j < i.length; j++) I[t + j] = i[j] + n; n += p.count; t += i.length; });
  const g = new T.BufferGeometry(), set = (k, ...a) => g.setAttribute(k, new T.BufferAttribute(...a)); set('position', P, 3); set('normal', N, 4, true); set('color', K, 4, true); set('grp', G, 1); if (models.some(m => m.attributes.uv)) set('uv', V, 2); if (models.some(m => m.attributes.part)) set('part', Q, 4); g.setIndex(new T.BufferAttribute(I, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e5); return { g, first, count };
}

const ROLLS = ['view', 'dark', 'run', 'back'], PV = new T.Matrix4(), F = new T.Frustum(), B = new T.Sphere();
export class Herd {
  // models: [level][kind], all kinds in every level. items (they stay where they are): { k, x, y, z, m: Matrix4, c: Color }
  // steps: metres where the next level starts, size: radius of a copy, flat: it lies on the ground, room: how many moving copies, cells: pixels for each copy (3 place, 1 colour, more)
  constructor(scene, { models, items = [], mat, steps = [], size = 5, room = 0, cells = 3, defines = {}, casts = null, shade = 1, mirror = true, receive = false, order = 0, cell = 100, plants = 0, flat = false }) {
    const kinds = this.kinds = models[0].length, all = join(models.flat()); this.levels = models.length; this.first = all.first; this.count = all.count; this.scene = scene; this.steps = steps; this.size = size; this.sizes = null; this.K = cells; this.room = room; this.C = cell; this.shade = Math.min(shade, models.length - 1); this.cast = models[0].map((q, k) => !!casts && casts(k)); this.ball = flat ? 0 : size * .8;
    const n = room + items.length + plants, H = Math.max(1, Math.ceil(n * cells / W)); this.data = new Float32Array(W * 4 * H); this.tex = new T.DataTexture(this.data, W, H, T.RGBAFormat, T.FloatType); this.tex.needsUpdate = true; this.tex.onUpdate = () => { this.sent = true; }; this.move = new Uint8Array(room); this.place = new Float32Array(room * 4); this.n = 0; this.cells = new Map(); if (plants) { this.holes = new Holes(); this.holes.give(room + items.length, plants); } const C = cell;
    items.forEach((t, i) => { const id = room + i; this.matrix(id, t.m.elements); if (t.c) this.extra(id, 3, t.c.r, t.c.g, t.c.b, 1); const key = (Math.floor(t.x / C) + 500) * 1000 + Math.floor(t.z / C) + 500; let c = this.cells.get(key); if (!c) this.cells.set(key, c = { l: [] }); c.l.push([id, t]); });
    for (const c of this.cells.values()) { const q = c.l; c.n = q.length; c.id = Uint32Array.from(q, e => e[0]); c.k = Uint8Array.from(q, e => e[1].k); c.p = Float32Array.from(q.flatMap(e => [e[1].x, e[1].m.elements[13], e[1].z])); c.l = null; }
    const groups = kinds * models.length, D = { PACKED: '2.', HERD: cells, ...defines }, own = m0 => { const m = m0.clone(); m0.twins?.push(m); m.visible = m0.visible; m.defines = { ...m0.defines, ...D }; m.own = { tHerd: { value: this.tex }, tRoll: { value: null } }; return m; }, mk = (key, layer, m, castShadow) => { const r = new Roll(groups), o = jobs(new T.Mesh(all.g, own(m))); r.u = o.material.own.tRoll; r.u.value = r.tex; o.layers.set(layer); o.renderOrder = order; o.receiveShadow = receive; o.visible = false; o.userData.list = r.list; o.castShadow = castShadow; if (castShadow) { const d = new T.MeshDepthMaterial(); d.defines = { ...mat.defines, ...D }; d.colorWrite = false; delete d.defines.PACKED; delete d.defines.WIND; d.own = o.material.own; o.customDepthMaterial = d; } r.o = o; scene.add(o); this[key] = r; return o; };
    this.mat = mk('view', 2, mat).material; if (casts) { mk('dark', 6, mat, true); if (room) mk('run', 1, mat, true); } if (mirror) mk('back', 3, mat); (scene.userData.sets ||= []).push(this);
  }
  matrix(id, e) { const D = this.data, o = id * this.K * 4; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) D[o + r * 4 + c] = e[c * 4 + r]; }
  extra(id, k, a, b, c, d) { const D = this.data, o = (id * this.K + k) * 4; D[o] = a; D[o + 1] = b; D[o + 2] = c; D[o + 3] = d; }
  again() { this.tex.clearUpdateRanges(); this.tex.needsUpdate = true; this.sent = false; }
  end(r) { r.done(this.first, this.count); const on = r.list.n > 0; r.o.visible = on; }
  // ---------- what comes and goes with the camera: a square full of copies [{ x, y, z, m, c }], false when there is no room ----------
  plant(i, j, list) {
    const n = list.length, at = n ? this.holes.take(n) : 0; if (at < 0) return false; const key = (i + 500) * 1000 + j + 500, c = { n, at, id: new Uint32Array(n), k: new Uint8Array(n), p: new Float32Array(n * 3) }; list.forEach((t, q) => { const id = at + q; this.matrix(id, t.m.elements); if (t.c) this.extra(id, 3, t.c.r, t.c.g, t.c.b, 1); c.id[q] = id; c.k[q] = t.k || 0; c.p.set([t.x, t.m.elements[13], t.z], q * 3); });
    this.cells.set(key, c); if (n) { if (this.sent) { const K = this.K * 4; for (let r = Math.floor(at * K / (W * 4)); r * W * 4 < (at + n) * K; r++) this.tex.addUpdateRange(r * W * 4, W * 4); } this.tex.needsUpdate = true; } if (this.seen) this.seen.p.x = 1e9; return true;
  }
  clear(i, j) { const key = (i + 500) * 1000 + j + 500, c = this.cells.get(key); if (!c) return; if (c.n) this.holes.give(c.at, c.n); this.cells.delete(key); if (this.seen) this.seen.p.x = 1e9; }
  // ---------- what moves: begin, put each, finish ----------
  begin() { this.n = 0; }
  // returns the number of the copy, or -1 when there is no room; group: level * kinds + kind; cast: 1 throws a shadow, 2 is seen in the mirrors only
  put(group, e, cast = 1) { const id = this.n; if (id >= this.room) return -1; this.n++; this.matrix(id, e); const p = this.place, o = id * 4; p[o] = e[12]; p[o + 1] = e[13]; p[o + 2] = e[14]; p[o + 3] = cast; this.move[id] = group; return id; }
  finish() { const t = this.tex, rows = Math.ceil(this.n * this.K / W); if (!this.n && !this.was) return; this.was = this.n; if (this.sent) { t.clearUpdateRanges(); for (let r = 0; r < rows; r++) t.addUpdateRange(r * W * 4, W * 4); } if (rows) t.needsUpdate = true; this.moved = true; }
  // ---------- which copies ----------
  around(x, z, r, f) { const C = this.C, a = Math.floor((x - r) / C), b = Math.floor((x + r) / C), c = Math.floor((z - r) / C), d = Math.floor((z + r) / C); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const q = this.cells.get((i + 500) * 1000 + j + 500); if (q) f(q); } }
  movers(r, look, level, least = 0) { for (let i = 0; i < this.n; i++) { const p = this.place, o = i * 4; const c = p[o + 3]; if (c === 2 && r !== this.back) continue; if (look) { B.center.set(p[o], p[o + 1] + this.ball, p[o + 2]); const R = this.sizes ? this.sizes[this.move[i] % this.kinds] : this.size; B.radius = R; if (!F.intersectsSphere(B) || veil.hides(p[o], p[o + 2], R, p[o + 1] + this.ball + R)) continue; } else if (!c) continue; r.add(level === undefined ? this.move[i] : level * this.kinds + this.move[i] % this.kinds, i); if (least && r.g[r.n - 1] < least * this.kinds) r.g[r.n - 1] += least * this.kinds; } }
  // the driver's view; the ones that stay are picked a little wider than the picture, so that it has to be done again only after a few metres or degrees
  pick(cam, far, more, rear) {
    if (!this.mat.visible) return; cam.updateMatrixWorld(); PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); F.setFromProjectionMatrix(PV); const { x, y, z } = cam.position; veil.look(x, y, z); const reach = this.reach ?? 1e4;
    if (rear) { const r = this.back, l = this.levels - 1, K = this.kinds; if (!r) return; r.n = 0; const Q = Math.min(130, reach); this.around(x, z, Q, c => { const p = c.p; for (let i = 0; i < c.n; i++) { if ((p[i * 3] - x) ** 2 + (p[i * 3 + 2] - z) ** 2 > Q * Q) continue; B.center.set(p[i * 3], p[i * 3 + 1] + this.ball, p[i * 3 + 2]); B.radius = this.size; if (F.intersectsSphere(B)) r.add(l * K + c.k[i], c.id[i]); } }); this.movers(r, true, undefined, this.least); this.end(r); return; }
    const r = this.view, P = this.seen ||= { p: new T.Vector3(1e9), d: new T.Vector3(), q: new T.Vector3(), R: 0, f: 0 }; cam.getWorldDirection(P.q); let fresh = false;
    if (this.cells.size && (P.p.distanceToSquared(cam.position) > 6 || P.q.dot(P.d) < .9985 || P.R !== reach || Math.abs(P.f - cam.fov) > .5 || P.a !== cam.aspect)) {
      fresh = true; P.p.copy(cam.position); P.d.copy(P.q); P.R = reach; P.f = cam.fov; P.a = cam.aspect; let n = 0; const Z0 = this.near ||= { g: [], id: [], p: [], n: 0 }; const [s1 = 1e9, s2 = 1e9, s3 = 1e9] = this.steps, K = this.kinds, top = this.levels - 1, RR = reach * reach;
      this.around(x, z, reach, c => { const p = c.p; for (let i = 0; i < c.n; i++) { const X = p[i * 3], Z = p[i * 3 + 2], d = (X - x) ** 2 + (Z - z) ** 2; if (d > RR) continue; const D = Math.sqrt(d); B.center.set(X, p[i * 3 + 1] + this.ball, Z); B.radius = this.size + 3 + D * .07; if (F.intersectsSphere(B)) { Z0.g[n] = Math.min(top, D < s1 ? 0 : D < s2 ? 1 : D < s3 ? 2 : 3) * K + c.k[i]; Z0.id[n] = c.id[i]; Z0.p[n * 3] = X; Z0.p[n * 3 + 1] = p[i * 3 + 1]; Z0.p[n++ * 3 + 2] = Z; } } }); Z0.n = n;
    }
    // behind a house: asked anew whenever the camera has moved
    const L = this.near; if (L && (fresh || veil.at !== this.asked)) { this.asked = veil.at; let h = L.n, n = 0; for (let i = 0; i < L.n; i++) { const q = i * 3, hide = veil.hides(L.p[q], L.p[q + 2], this.size, L.p[q + 1] + this.ball + this.size); if (hide) h = (h * 31 + i) | 0; else n++; L.h ||= []; L.h[i] = hide; } if (fresh || h !== L.key) { L.key = h; fresh = true; r.n = 0; for (let i = 0; i < L.n; i++) if (!L.h[i]) r.add(L.g[i], L.id[i]); r.fixed = r.n; } }
    if (fresh || this.room) { r.n = r.fixed; this.movers(r, true); this.end(r); }
  }
  // everything whose shadow can fall near the middle t of the shadow picture; also behind the camera
  shadows(t, h) {   // only what stands still; called again when the shadow picture has moved
    const r = this.dark, Q = h * 1.44, l = this.shade * this.kinds; if (!r) return; r.n = 0; this.around(t.x, t.z, Q, c => { const p = c.p; for (let i = 0; i < c.n; i++) if (this.cast[c.k[i]] && (p[i * 3] - t.x) ** 2 + (p[i * 3 + 2] - t.z) ** 2 < Q * Q) r.add(l + c.k[i], c.id[i]); }); this.end(r);
  }
  // only the k-th of n parts of them, with about as many triangles as the others; k 0 comes right after shadows()
  slice(k, n) {
    const r = this.dark; if (!r || (k && !this.many)) return; if (!k) { const N = this.many = r.n, a = this.dark2 ||= { g: new Uint8Array(0), id: new Uint32Array(0) }; if (a.g.length < N) { a.g = new Uint8Array(N * 2); a.id = new Uint32Array(N * 2); } a.g.set(r.g.subarray(0, N)); a.id.set(r.id.subarray(0, N)); let t = 0; for (let i = 0; i < N; i++) t += this.count[a.g[i]]; this.work = t; }
    const a = this.dark2, lo = this.work * k / n, hi = this.work * (k + 1) / n; r.n = 0; for (let i = 0, at = 0; i < this.many; i++) { if (at >= lo && at < hi) r.add(a.g[i], a.id[i]); at += this.count[a.g[i]]; } this.end(r);
  }
  // the moving ones, every frame
  casts() { const r = this.run; if (!r) return; r.n = 0; this.movers(r, false, this.levels > 1 ? this.shade : undefined); this.end(r); }
  // sends what has changed, before anything is drawn
  ready(r) { r.initTexture(this.tex); for (const k of ROLLS) { const q = this[k]; if (q && q.o.visible) r.initTexture(q.tex); }  }
}
