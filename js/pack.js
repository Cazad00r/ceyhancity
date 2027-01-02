// Everything of the city that never moves, in one set of buffers on the graphics chip. The chip gets one order for each
// material ("draw these 90 pieces") instead of one for each piece, which is what costs a phone its time.
// All of it is made of four cornered faces, so the list of corners is always the same (0 1 2, 0 2 3, 4 5 6 …) and is sent only once.
// A parcel is a square of ground with its pieces. It is copied into the buffers a little every frame when it comes near,
// and its place is given to another one when it is far behind.
import * as T from '../vendor/three.module.min.js';
import { pass } from './textures.js';
import { groundAt, hyp } from './world.js'; import { veil } from './veil.js';

// ---------- many pieces in one order ----------
let job = null;
class List {
  constructor() { this.s = new Int32Array(64); this.c = new Int32Array(64); this.n = 0; this.of = null; this.nr = 0; }
  // the same for a part of a parcel: a few faces between two parts that are needed are sent with them, because one more order costs more than they do
  part(p, i) {
    const q = p.parts[i], n = this.n; if (n && this.of === p && i > this.nr + 1) { const gap = q.first - this.s[n - 1] - this.c[n - 1] * 4; if (gap > 0 && gap <= 480) { let j = this.nr + 1; while (j < i && p.parts[j].list === q.list) j++; if (j === i) this.c[n - 1] += gap / 4; } }
    this.of = p; this.nr = i; this.add(q.first, q.n * 6);
  }
  // pieces that lie behind each other in the buffers become one
  add(first, count) { const n = this.n; if (n && this.s[n - 1] + this.c[n - 1] * 4 === first) { this.c[n - 1] += count; return; } if (n === this.s.length) for (const k of ['s', 'c']) { const a = new Int32Array(n * 2); a.set(this[k]); this[k] = a; } this.s[n] = first; this.c[n] = count; this.n = n + 1; }
}
// three.js draws the whole set; here the order is replaced by the pieces that are needed (and, for herd.js, how many copies of each)
// while the shaders are being finished (look.js, touch) everything is one triangle
export const TINY = { on: false };
export const jobs = m => { const on = () => job = m.userData.list, off = () => job = null; m.onBeforeRender = m.onBeforeShadow = on; m.onAfterRender = m.onAfterShadow = off; m.frustumCulled = false; m.matrixAutoUpdate = false; return m; };
export function hook(r) {
  const gl = r.getContext(), one = gl.drawElements.bind(gl), get = () => gl.getExtension('WEBGL_multi_draw'); let many = get(); r.domElement.addEventListener('webglcontextrestored', () => many = get());   // what was got before the chip was taken away draws nothing any more
  // A piece of a large buffer goes through a small one and is copied by the graphics chip itself. Written straight into a buffer that is being drawn
  // from, it makes a phone copy all of it first (48 MB), which was seen as a jerk.
  const sub = gl.bufferSubData.bind(gl); let step = null; r.domElement.addEventListener('webglcontextrestored', () => step = null);
  gl.bufferSubData = (to, at, a, from = 0, n = 0) => {
    if (to !== gl.ARRAY_BUFFER || !ArrayBuffer.isView(a) || a.byteLength < 1e6 || !n) return sub(to, at, a, from, n); const B = a.BYTES_PER_ELEMENT;
    gl.bindBuffer(gl.COPY_READ_BUFFER, step ||= gl.createBuffer()); gl.bufferData(gl.COPY_READ_BUFFER, a, gl.STREAM_DRAW, from, n); gl.copyBufferSubData(gl.COPY_READ_BUFFER, to, 0, at, n * B); gl.bindBuffer(gl.COPY_READ_BUFFER, null);
  };
  const many1 = gl.drawElementsInstanced.bind(gl), plain = gl.drawArrays.bind(gl), plain1 = gl.drawArraysInstanced.bind(gl); gl.drawElementsInstanced = (mode, n, type, at, k) => TINY.on ? many1(mode, 3, type, 0, 1) : many1(mode, n, type, at, k); gl.drawArrays = (mode, a, n) => plain(mode, a, TINY.on ? Math.min(n, 3) : n); gl.drawArraysInstanced = (mode, a, n, k) => TINY.on ? plain1(mode, a, Math.min(n, 3), 1) : plain1(mode, a, n, k);
  gl.drawElements = (mode, n, type, at) => {
    const j = job; if (TINY.on) return j?.i ? gl.drawElementsInstanced(mode, 3, type, 0, 1) : one(mode, 3, type, 0); if (!j) return one(mode, n, type, at); if (!j.n) return;
    if (j.i) { if (many) many.multiDrawElementsInstancedWEBGL(mode, j.c, 0, type, j.s, 0, j.i, 0, j.n); else for (let k = 0; k < j.n; k++) gl.drawElementsInstanced(mode, j.c[k], type, j.s[k], j.i[k]); }
    else if (many) many.multiDrawElementsWEBGL(mode, j.c, 0, type, j.s, 0, j.n); else for (let k = 0; k < j.n; k++) one(mode, j.c[k], type, j.s[k]);
  };
}

// ---------- faces ----------
// Goes through the triangles of a Buf and hands out four corners at a time; two triangles that share an edge become one face.
export function faces(b, from, to, out) {
  const I = b.i; for (let t = from; t < to;) {
    const a = I[t], c1 = I[t + 1], c2 = I[t + 2]; if (t + 3 < to) {
      const d = I[t + 3], e = I[t + 4], f = I[t + 5]; let q = -1, p0 = a, p1 = c1, p2 = c2;
      for (let r = 0; r < 3 && q < 0; r++) { if (r === 1) { p0 = c1; p1 = c2; p2 = a; } else if (r === 2) { p0 = c2; p1 = a; p2 = c1; } q = d === p0 && e === p2 ? f : e === p0 && f === p2 ? d : f === p0 && d === p2 ? e : -1; }
      if (q >= 0) { out(p0, p1, p2, q); t += 6; continue; }
    }
    out(a, c1, c2, c2); t += 3;
  }
}
// Which way a face looks: 0 up or down or every way, 1 to 4 a quarter of the compass. Walls that all look away from the driver need not be sent at all.
export const facing = (b, i) => { const x = b.n[i * 3], z = b.n[i * 3 + 2]; return x * x + z * z < .8 ? 0 : 1 + (Math.floor(Math.atan2(z, x) / (Math.PI / 2) + 4.25) & 3); };
const clamp8 = v => v <= 0 ? 0 : v >= 1 ? 255 : Math.round(Math.sqrt(v) * 255);   // colours are kept as square roots: 8 bits are then as fine in the dark as in the light
// room for n faces
export class Faces {
  constructor(n) { this.n = n; this.p = new Float32Array(n * 12); this.m = new Int8Array(n * 16); this.u = new Float32Array(n * 8); this.c = new Uint8Array(n * 16); }
  // k: number of the face, v: corner 0..3, j: corner in the Buf, a: what goes into the fourth colour
  put(k, v, b, j, a, uv) {
    const o = k * 4 + v, j3 = j * 3, p = o * 3, q = o * 4, u = o * 2; this.p[p] = b.p[j3]; this.p[p + 1] = b.p[j3 + 1]; this.p[p + 2] = b.p[j3 + 2]; this.m[q] = Math.round(b.n[j3] * 127); this.m[q + 1] = Math.round(b.n[j3 + 1] * 127); this.m[q + 2] = Math.round(b.n[j3 + 2] * 127);
    this.u[u] = b.u[j * 2] * uv; this.u[u + 1] = b.u[j * 2 + 1] * uv; this.c[q] = clamp8(b.c[j3]); this.c[q + 1] = clamp8(b.c[j3 + 1]); this.c[q + 2] = clamp8(b.c[j3 + 2]); this.c[q + 3] = a;
  }
  // the middle of the directions the faces look in (level), and the sine of the widest angle to it; null when they look all around
  cone(a, n) {
    const m = this.m; let x = 0, z = 0; for (let i = a * 16; i < (a + n) * 16; i += 16) { x += m[i]; z += m[i + 2]; } const l = Math.hypot(x, z); if (l < n * 30) return null; x /= l; z /= l; let w = 1;
    for (let i = a * 16; i < (a + n) * 16; i += 16) w = Math.min(w, (m[i] * x + m[i + 2] * z) / (Math.hypot(m[i], m[i + 1], m[i + 2]) || 1)); return w < .3 ? null : [x, z, Math.sqrt(1 - w * w) + .02];
  }
  ball(a, n) { const p = this.p; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = a * 12; i < (a + n) * 12; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, top: y1, w: Math.hypot(x1 - x0, z1 - z0) / 2, r: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 }; }
}

// free places in a long row: take n in a line (-1: there is no such place), give them back
export class Holes {
  constructor() { this.l = []; }
  take(n) { const H = this.l; let b = -1; for (let i = 0; i < H.length; i++) if (H[i].n >= n && (b < 0 || H[i].n < H[b].n)) b = i; if (b < 0) return -1; const a = H[b].a; H[b].a += n; H[b].n -= n; if (!H[b].n) H.splice(b, 1); return a; }   // the tightest place: the wide ones stay whole for the large parcels
  give(a, n) { const H = this.l; let i = 0; while (i < H.length && H[i].a < a) i++; H.splice(i, 0, { a, n }); for (const j of [i, i - 1]) if (j >= 0 && H[j + 1] && H[j].a + H[j].n === H[j + 1].a) { H[j].n += H[j + 1].n; H.splice(j + 1, 1); } }
}

// faces that are near at the same time, for a view of so many metres, and a little more
const ROOM = v => v > 1100 ? 490000 : v > 900 ? 470000 : v > 600 ? 455000 : 340000;
const NONE = new Uint32Array(0), PV = new T.Matrix4(), CELL = 200, BIG = 150, PIECE = 5000;   // PIECE: faces sent to the chip in one frame
export class Pack {
  // kinds: name -> { mat, layer (place in the picture stack of the ground), uv, solid: throws shadows and hides things }
  constructor(scene, kinds) { this.scene = scene; this.def = kinds; this.kinds = new Map(); this.wait = []; this.parcels = []; this.live = []; this.cap = 0; this.mark = 0; this.holes = new Holes(); this.queue = []; this.geo = null; this.at = null; this.shade = new List(); this.shade2 = new List(); this.deep = new List(); }
  // static things, given as a Buf. near: metres from where on it is not drawn (1e5: as far as one can see, Infinity: always)
  add(kind, buf, { order = 0, near = 1e5, cast = false } = {}) { if (!buf.size) return null; const o = { kind, buf, order: this.def[kind].into ? order : 0, near, castShadow: cast }; this.wait.push(o); return o; }
  kind(name) { let k = this.kinds.get(name); if (!k) { const d = this.def[name], m = jobs(new T.Mesh(this.geo || undefined, d.mat)); m.receiveShadow = d.shadow !== false; m.renderOrder = d.mat.stencilWrite ? .8 : d.mat.alphaTest ? .5 : 0; m.userData.list = new List(); m.userData.kind = name; this.kinds.set(name, k = { name, mesh: m, lists: [], solid: !!d.solid, two: d.mat.side === T.DoubleSide }); this.scene.add(m); } return k; }
  // the list of one painting order. The ground has no depth: what lies on top is painted first, and every point takes paint only once (the stencil of
  // the material in city.js). Painted from the bottom up, each point of it was worked out four times over, a third of the whole picture's time.
  // It comes after everything solid and lies as far away as can be (FLOOR in look.js), so it fills only what the houses have left free; the sky comes last.
  list(name, order) { const k = this.kind(name); let l = k.lists.find(q => q.order === order); if (!l) { l = new List(); l.order = order; l.k = k; k.lists.push(l); k.lists.sort((a, b) => b.order - a.order); } return l; }
  // cuts what was added into parcels, and each of them into smaller parts: the smaller a part, the less of it lies outside the picture or too far away
  seal() {
    const cells = new Map(), W = this.wait, made = []; this.wait = []; if (!W.length) return made;
    for (const w of W) {
      const b = w.buf, P = b.p, d = this.def[w.kind], name = d.into || w.kind; let last = null, lk = NaN, sk = 0;
      faces(b, 0, b.i.length, (a, c, e, f) => {
        const xa = P[a * 3], xe = P[e * 3], za = P[a * 3 + 2], ze = P[e * 3 + 2], big = Math.abs(xa - xe) > BIG || Math.abs(za - ze) > BIG || Math.abs(P[c * 3] - P[f * 3]) > BIG || Math.abs(P[c * 3 + 2] - P[f * 3 + 2]) > BIG, S = big ? 1600 : w.near < 1e4 ? CELL / 2 : CELL, i = Math.floor((xa + xe) / 2 / S), j = Math.floor((za + ze) / 2 / S), id = (i + 500) * 4000 + (j + 500) * 2 + big;
        const t = big ? 1 : w.near < 1e4 || name === 'ground' ? 2 : 3, sub = big ? 0 : (Math.floor((xa + xe) / 2 / S * t) * 7 + Math.floor((za + ze) / 2 / S * t)) * 8 + (d.solid && name !== 'deck' ? facing(b, a) : 0); if (id !== lk || sub !== sk) { lk = id; sk = sub; const key = w.near + ':' + id; let cell = cells.get(key); if (!cell) cells.set(key, cell = { near: w.near, parts: new Map() }); const pk = `${name}|${w.order}|${w.castShadow}|${sub}`; last = cell.parts.get(pk); if (!last) cell.parts.set(pk, last = { name, order: w.order, cast: w.castShadow, from: [] }); }
        const g = last.from; let r = g[g.length - 1]; if (!r || r.w !== w) g.push(r = { w, d, q: [] }); r.q.push(a, c, e, f);
      });
    }
    for (const c of cells.values()) { let n = 0; for (const p of c.parts.values()) for (const g of p.from) n += g.q.length / 4; const F = new Faces(n), parts = []; n = 0; for (const p of c.parts.values()) { const a = n, top = p.name === 'ground'; if (top) { p.from.reverse(); for (const g of p.from) { const q = []; for (let i = g.q.length - 4; i >= 0; i -= 4) q.push(g.q[i], g.q[i + 1], g.q[i + 2], g.q[i + 3]); g.q = q; } } for (const g of p.from) for (let i = 0; i < g.q.length; i += 4, n++) for (let v = 0; v < 4; v++) F.put(n, v, g.w.buf, g.q[i + v], g.d.layer ?? 255, g.d.uv || 1); parts.push(this.part(F, a, n - a, p.name, p.order, c.near, p.cast)); } made.push(this.parcel(F, parts, c.near)); }
    for (const w of W) { const b = w.buf; b.p = []; b.n = []; b.u = []; b.c = []; b.i = []; }   // whoever filled it may still hold it: 65 MB of plain numbers
    this.parcels.push(...made); this.at = null; return made;
  }
  part(F, a, n, name, order, near, cast) { const list = this.list(name, order); return { ...F.ball(a, n), a, n, near, cast, list, c: list.k.solid && !list.k.two ? F.cone(a, n) : null }; }
  // all that pick() has to know about the parts, as plain numbers in one row: it asks some thousands of them every frame, and objects would leave a heap of rubbish behind
  box(p) { const B = new Float32Array(p.parts.length * 11); p.parts.forEach((q, i) => { const k = q.list.k, c = q.c; B.set([q.x, q.y, q.z, q.r, q.near, k.solid ? 1 : k.name === 'ground' ? -1 : 0, c ? c[0] : 0, c ? c[1] : 0, c ? c[2] : -9, q.w + .2, q.top + .2], i * 11); }); return B; }
  parcel(F, parts, near) { const b = F.ball(0, F.n); return { ...b, F, parts, near, on: false, at: -1, keep: true }; }
  // ---------- room in the buffers ----------
  // no place: what is out of sight leaves first, because larger buffers have to be sent again as a whole, which is seen as a jerk
  room(n) {
    let a = this.holes.take(n); if (a >= 0) return a; const W = this.at; if (W?.v) { const far = this.live.filter(p => p.keep && p.near < Infinity).map(p => [hyp(p.x - W.x, p.z - W.z) - p.r - Math.min(W.v, p.near), p]).filter(q => q[0] > 45).sort((p, q) => q[0] - p[0]); for (const [, p] of far) { this.drop(p); a = this.holes.take(n); if (a >= 0) return a; } }
    this.grow(Math.max(this.cap + n, Math.ceil(this.cap * 1.1))); return this.holes.take(n);
  }
  // the corners of every face in their order; the chip has them, so the phone's memory forgets them again
  order(cap) { const I = new Uint32Array(cap * 6); for (let i = 0, k = 0, v = 0; i < cap; i++, v += 4) { I[k++] = v; I[k++] = v + 1; I[k++] = v + 2; I[k++] = v; I[k++] = v + 2; I[k++] = v + 3; } return I; }
  again() { if (this.geo) this.geo.index.array = this.order(this.cap); this.mark++; }
  grow(cap) {
    const old = this.all, F = new Faces(cap), G = new T.BufferGeometry();
    if (old) for (const k of ['p', 'm', 'u', 'c']) F[k].set(old[k]); this.holes.give(this.cap, cap - this.cap); this.cap = cap; this.all = F;
    const A = { position: [F.p, 3], normal: [F.m, 4, true], uv: [F.u, 2], color: [F.c, 4, true] }; for (const k in A) { const a = new T.BufferAttribute(...A[k]); a.setUsage(T.DynamicDrawUsage); a.onUploadCallback = () => { this.sent = true; }; G.setAttribute(k, a); } this.sent = false; const I = new T.BufferAttribute(this.order(cap), 1); I.onUploadCallback = () => { I.array = NONE; }; G.setIndex(I); G.boundingSphere = new T.Sphere(new T.Vector3(), 1e5);
    this.geo?.dispose(); this.geo = G; for (const k of this.kinds.values()) k.mesh.geometry = G; for (const m of this.extra || []) m.geometry = G; this.queue = []; for (const p of this.live) p.sent = p.F.n;
  }
  load(p, all) { const n = p.F.n, a = p.at = this.room(n), F = p.F, B = this.all; B.p.set(F.p, a * 12); B.m.set(F.m, a * 16); B.u.set(F.u, a * 8); B.c.set(F.c, a * 16); p.on = true; p.sent = all ? n : 0; if (!all) this.queue.push(p); this.live.push(p); this.far = null; for (const q of p.parts) q.first = (a + q.a) * 24; p.F = { n }; }   // never two copies: a parcel that leaves takes its corners with it
  drop(p) { if (!p.on) return; p.on = false; if (p.keep) { const n = p.F.n, a = p.at, F = p.F = new Faces(n), B = this.all; F.p.set(B.p.subarray(a * 12, (a + n) * 12)); F.m.set(B.m.subarray(a * 16, (a + n) * 16)); F.u.set(B.u.subarray(a * 8, (a + n) * 8)); F.c.set(B.c.subarray(a * 16, (a + n) * 16)); } this.holes.give(p.at, p.F.n); p.at = -1; const i = this.live.indexOf(p); this.live[i] = this.live[this.live.length - 1]; this.live.pop(); const q = this.queue.indexOf(p); if (q >= 0) this.queue.splice(q, 1); }
  put(p, all) { this.parcels.push(p); this.load(p, all); }
  remove(p) { this.drop(p); this.parcels.splice(this.parcels.indexOf(p), 1); }
  // what is near comes in, what is far behind goes out
  update(x, z, view, all) {
    this.seal(); const V = view * 1.02, W = this.at ||= { x: 1e9, z: 0, v: 0 }; if (all || Math.hypot(W.x - x, W.z - z) > 8 || W.v !== V) {
      W.x = x; W.z = z; W.v = V; const come = []; let n = 0; for (const p of this.parcels) { if (!p.keep) continue; const d = Math.hypot(p.x - x, p.z - z) - p.r, lim = p.near === Infinity ? 1e9 : Math.min(V, p.near); if (!p.on && d < lim + 40) { come.push(p); n += p.F.n; p.d = d; } else if (p.on && d > lim + 160) this.drop(p); }
      if (all) { const need = this.live.reduce((s, p) => s + p.F.n, 0) + n; if (this.cap < need) this.grow(Math.max(ROOM(view), Math.ceil(need * 1.12))); for (const p of come) this.load(p, true); this.come = []; } else this.come = come.sort((a, b) => b.d - a.d);
      this.live.sort((a, b) => hyp(a.x - x, a.z - z) - a.r - hyp(b.x - x, b.z - z) + b.r);
    }
    if (all) { this.whole(); return; } if (!this.queue.length && this.come?.length) { const p = this.come.pop(); if (!p.on) this.load(p); } this.send();
  }
  whole() { const A = this.geo.attributes; for (const k in A) { A[k].clearUpdateRanges(); A[k].needsUpdate = true; } this.sent = false; this.queue = []; this.mark++; for (const p of this.live) p.sent = p.F.n; }
  send() {
    if (!this.queue.length) return; if (!this.sent) { this.whole(); return; }   // everything is on its way already: a range would cut it short
    let left = PIECE; const A = this.geo.attributes; while (left > 0 && this.queue.length) { const p = this.queue[0], n = Math.min(left, p.F.n - p.sent), a = p.at + p.sent; for (const [k, w] of [['position', 12], ['normal', 16], ['uv', 8], ['color', 16]]) { A[k].addUpdateRange(a * w, n * w); A[k].needsUpdate = true; } p.sent += n; left -= n; if (p.sent >= p.F.n) { this.queue.shift(); const l = this.last; if (!l || hyp(p.x - l.x, p.y - l.y, p.z - l.z) < l.h * 2 + p.r) this.mark++; } }
  }
  // ---------- what is in the picture ----------
  // far: where the haze has swallowed the ground; buildings still stand out as pale shapes for another `more` metres
  pick(cam, far = Infinity, more = 0, rear = false) {
    cam.updateMatrixWorld(); PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const e = PV.elements, L = this.planes ||= new Float64Array(16), X = cam.position.x, Y = cam.position.y, Z = cam.position.z; if (!this.geo) return;
    for (let i = 0; i < 4; i++) { const s = i & 1 ? -1 : 1, r = i >> 1, a = e[3] + s * e[r], b = e[7] + s * e[4 + r], c = e[11] + s * e[8 + r], d = e[15] + s * e[12 + r], l = Math.hypot(a, b, c); L[i * 4] = a / l; L[i * 4 + 1] = b / l; L[i * 4 + 2] = c / l; L[i * 4 + 3] = d / l; }
    for (const k of this.kinds.values()) for (const l of k.lists) l.n = 0;
    const flat = Math.max(280, (Y - groundAt(X, Z).y) * 110);
    veil.look(X, Y, Z);
    for (const p of this.live) {
      if (p.sent < p.F.n) continue; const d = hyp(p.x - X, p.y - Y, p.z - Z) - p.r; if (d > far + more && p.near < Infinity || d > p.near) continue; let all = true, out = false; for (let i = 0; i < 16; i += 4) { const s = L[i] * p.x + L[i + 1] * p.y + L[i + 2] * p.z + L[i + 3]; if (s < -p.r) { out = true; break; } if (s < p.r) all = false; } if (out) continue;
      const B = p.box ||= this.box(p);
      for (let i = 0, o = 0; i < p.parts.length; i++, o += 11) { const x = B[o] - X, y = B[o + 1] - Y, z = B[o + 2] - Z, r = B[o + 3], near = B[o + 4], kind = B[o + 5], w = Math.sqrt(x * x + y * y + z * z);
        if (near < Infinity && (w - r > (kind > 0 ? far + more : far) || w - r > near)) continue; if (!all) { let k = 0; for (; k < 16; k += 4) if (L[k] * B[o] + L[k + 1] * B[o + 1] + L[k + 2] * B[o + 2] + L[k + 3] < -r) break; if (k < 16) continue; }
        if (kind < 0 && near < Infinity && w - r > flat) continue;   // painted ground that is a line of a few points at the horizon
        if (B[o + 8] > -2 && B[o + 6] * x + B[o + 7] * z > B[o + 8] * w + r) continue;   // all of it looks away
        if (veil.hides(B[o], B[o + 2], B[o + 9], B[o + 10])) continue;   // houses in front
        p.parts[i].list.part(p, i);
      }
    }
    for (const k of this.kinds.values()) { let l = k.lists[0]; if (k.lists.length > 1) { l = k.all ||= new List(); l.n = 0; for (const q of k.lists) for (let i = 0; i < q.n; i++) l.add(q.s[i], q.c[i]); } k.mesh.userData.list = l; k.mesh.visible = l.n > 0; }
  }
  // only the k-th of n parts of that, with about as many faces as the others
  get solid() { return true; }
  slice(k, n) {
    for (const m of this.extra || []) if (m.castShadow) { const L = m.userData.full, Q = m.userData.list = m.userData.part ||= new List(); Q.n = 0; let all = 0, at = 0; for (let i = 0; i < L.n; i++) all += L.c[i]; const a = all * k / n, b = all * (k + 1) / n; for (let i = 0; i < L.n; i++) { if (at >= a && at < b) Q.add(L.s[i], L.c[i]); at += L.c[i]; } m.visible = Q.n > 0; }
  }
  // what throws a shadow into the square of the shadow picture: middle t, half side h, its two directions R and P
  shadows(t, h, R, P) {
    const A = this.shade, B = this.shade2; this.last = { x: t.x, y: t.y, z: t.z, h }; A.n = B.n = 0; if (!this.geo) return; const a = t.dot(R), b = t.dot(P), hit = q => Math.abs(q.x * R.x + q.y * R.y + q.z * R.z - a) < h + q.r && Math.abs(q.x * P.x + q.y * P.y + q.z * P.z - b) < h + q.r;
    for (const p of this.live) { if (p.sent < p.F.n || !hit(p)) continue; for (const q of p.parts) if (q.cast && hit(q)) (q.list.k.two ? B : A).add(q.first, q.n * 6); } for (const m of this.extra || []) if (m.castShadow) { m.userData.list = m.userData.full; m.visible = m.userData.list.n > 0; }
  }
  // stand-ins without colour: layer 5 throws the shadows
  proxies(mats) { const mk = (list, mat, layer, cast) => { const m = jobs(new T.Mesh(this.geo || undefined, mat)); m.userData.list = m.userData.full = list; m.layers.set(layer); m.castShadow = cast; if (cast) { m.customDepthMaterial = new T.MeshDepthMaterial(); m.customDepthMaterial.colorWrite = false; } this.scene.add(m); return m; }; this.extra = [mk(this.shade, mats.one, 5, true), mk(this.shade2, mats.two, 5, true)]; }
}

// several pictures in one: every kind of ground takes its own layer. Small ones are repeated, so their corners have to be scaled by the returned factor.
export function stack(list, size = 512) {
  const uv = list.map(t => t.image.width / size), make = pics => {
    const data = new Uint8Array(size * size * 4 * list.length), c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true });
    pics.forEach((q, i) => { const n = size / q.width; for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) g.drawImage(q, x * q.width, y * q.height); const d = g.getImageData(0, 0, size, size).data, o = size * size * 4 * i, w = size * 4; for (let y = 0; y < size; y++) data.set(d.subarray((size - 1 - y) * w, (size - y) * w), o + y * w); q.width = q.height = 0; }); return data;
  };
  const again = list.map(t => t.again), t = new T.DataArrayTexture(make(list.map(t => t.image)), size, size, list.length); for (const q of list) q.dispose(); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return { map: pass(t, () => ({ data: make(again.map(f => f())), width: size, height: size, depth: list.length })), uv };
}
