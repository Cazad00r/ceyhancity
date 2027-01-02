// Builds everything you see of the map. Flat ground is painted in layers (no depth test, fixed order),
// so streets, squares and water never flicker against each other. Houses and trees load around the camera.
import * as T from '../vendor/three.module.min.js';
import { W, hillAt, inCity, nearAt, openAt, buildingAt, groundAt, asphaltAt, inRing } from './world.js';
import { breathe } from './breathe.js';
import { Buf, rgb, shade } from './buf.js';
import * as X from './textures.js';
import { LEVELS as CARS, carMat } from './trafficview.js';
import { Herd, OWN } from './herd.js';
import { Pack, facing, Faces, faces, stack } from './pack.js';
import { addDetails, streetKinds } from './details.js';
import { onClinic } from './sites.js';
import { SOFT, BULB, POOL, pool, blob, U } from './look.js';
import { Sheet } from './rig.js';
import { ANIMAL, LAMP, lampKinds, wipe } from './life.js';

const FOOT = new Set(['footway', 'path', 'steps', 'pedestrian']);
const MARKED = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);
const AREA = { city: '#b9ad97', farm: '#a9a35c', orchard: '#8a9455', scrub: '#94935f', forest: '#6f8050', industry: '#a9a59b', quarry: '#c2b28f', yard: '#bdb3a0', grass: '#7f9558', park: '#748f50', cemetery: '#8a9a66', paved: '#8b8a87', pitch: '#4f8a46', water: '#3f6d68', pool: '#58b4cf' };
const TINT = ['#f0e3c8', '#f5f0e6', '#eed9a8', '#e6c3a6', '#dcdcd6', '#cfd9dc', '#e9cfc0', '#d9d2b4', '#f2e9d2', '#c9b79b'];
const PEPPER = ['#b3241c', '#c23a1e', '#9a1a1a', '#4a2340'].map(c => rgb(c)), KILIM = [['#8f1f26', '#e9d9b6', '#1f3d5c', '#e0a63c'], ['#1f3d5c', '#e9d9b6', '#a3262a', '#2f7f78']].map(l => l.map(c => rgb(c)));
// wall and balcony colours of apartment buildings, as seen on the boulevards
const PAIR = ['#efe4c8/#c98a72', '#f0ece2/#b5543f', '#8f9183/#d08a6c', '#e9a98c/#b5332f', '#f0df9c/#e08a5a', '#ddd3bd/#a9805f', '#f1ede4/#5f86a3', '#e3b9a4/#f4eee2', '#d9dccf/#7f9a7a', '#f3e6cf/#d9a441', '#e7e3da/#8a5a4a', '#d9c3a5/#f2ead9'].map(q => q.split('/'));
// how far a plain face of a house is drawn: what would be smaller than a few dots on the picture is left out there
export const area = (buf, a, b, c, d) => { const P = buf.p, x = P[c * 3] - P[a * 3], y = P[c * 3 + 1] - P[a * 3 + 1], z = P[c * 3 + 2] - P[a * 3 + 2], u = P[d * 3] - P[b * 3], v = P[d * 3 + 1] - P[b * 3 + 1], w = P[d * 3 + 2] - P[b * 3 + 2]; return Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / 2; };
const FAR = [1e5, 480, 300], farthest = (...f) => { const s = area(...f); return s < 2.2 ? 300 : s < 5.6 ? 480 : 1e5; };
const N = 3, SOLID = ['house', 'flat', 'stone', 'metal', 'tile', 'plain'];   // a square of buildings has N x N parts; small things are only drawn in the parts near the camera
const ASPHALT = rgb('#68686c'), OLD = rgb('#706f6f'), PAVE = rgb('#c3b8a6');
const WHITE = new T.Color(1, 1, 1), LAMPTINT = new T.Color(1, 1.36, 2.5);   // the herd of lamps glows warm, this takes it back for coloured lights
const AWNING = ['#c8553f', '#3f7f6a', '#d79a3a', '#4a739c', '#b9a24a', '#8c4a5e'], LINEN = ['#f4efe4', '#c8473b', '#3f6fa5', '#e7c75a', '#7fa58a'].map(rgb), STEEL = rgb('#868d90'), CAP = rgb('#efebe2');
const BLOOM = ['#ffffff', '#ffd08a', '#ffb4a0', '#f2e2ff'];
const TILE = ['#c9704c', '#b85c40', '#d08358', '#a9573f', '#c27a5a'];
const BALL = [0, 1].map(k => new T.IcosahedronGeometry(1, k));
// those who sit on the balconies in the evening: 12 heads (the coat takes the colour of the copy) and a glass of tea
function drinkers() {
  const own = c => rgb(c).map(v => v + OWN), put = (b, k, y, z, sx, sy, sz, c) => b.geo(BALL[k], new T.Matrix4().compose(new T.Vector3(0, y, z), new T.Quaternion(), new T.Vector3(sx, sy, sz)), c);
  const l = Array.from({ length: 12 }, (_, m) => { const b = new Buf(); put(b, 0, .98, 0, .2, .32, .13, [1, 1, 1]); put(b, 1, 1.4, 0, .088, .115, .1, own(['#d9a27c', '#c98f68', '#e2b38f'][m % 3])); put(b, 1, 1.44, -.025, .1, .1, .1, own(['#2c211b', '#4a3526', '#a9a39a', '#1f1b1a'][m % 4])); return b.build(); });
  const b = new Buf(); b.box(0, .9, .99, 0, .026, .026, 0, own('#a8401c')); b.box(0, .895, .905, 0, .05, .05, 0, [1, 1, 1]); return [...l, b.build()];
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const M = (x, y, z, sx = 1, sy = sx, sz = sx, ry = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ry), new T.Vector3(sx, sy, sz));

// a picture that holds 2 x 2 tiles
const half = t => { t.repeat.set(.5, .5); return t; };
// what the tyres feel (vehicle.js): strips with a height, in a grid
const rough = (x0, z0, x1, z1, half, h) => { const m = half + .3; (W.rough ||= new W.Grid(8)).add(Math.min(x0, x1) - m, Math.min(z0, z1) - m, Math.max(x0, x1) + m, Math.max(z0, z1) + m, [x0, z0, x1, z1, half, h]); };
export class City {
  constructor(scene, opt) {
    this.scene = scene; this.opt = opt; this.chunks = new Map(); this.far = [];
    const lam = ({ defines, ...o }) => { const m = new T.MeshLambertMaterial({ vertexColors: true, ...o }); if (defines) m.defines = defines; return m; };
    const GROUND = ['earth', 'field', 'walk', 'road', 'lawn', 'rail', 'line', 'cover', 'water'], grain = X.grain(), tiles = stack([X.soil(), X.furrow(), X.paving(), X.asphalt(), X.lawn(), X.furrow(), X.paint(), X.covers()]);
    // all painted ground is one material, painted from the top layer down; the stencil keeps what lies below from being worked out at all (see pack.js): LAYERS picks the picture, how blotchy it is and how much the rain shows
    const PACKED = '1.'; this.mat = {
      ground: lam({ map: tiles.map, depthWrite: false, stencilWrite: true, stencilFunc: T.NotEqualStencilFunc, stencilRef: 1, stencilZPass: T.ReplaceStencilOp, defines: { PACKED, FLOOR: '', LAYERS: '', MACRO: 'gMac', WETS: 'gWet' } }),
      deck: lam({ map: grain, side: T.DoubleSide, defines: { PACKED } }), mark: lam({ polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, defines: { PACKED } }),
      house: lam({ map: half(X.house()), defines: { PACKED, GLASS: '1.', FIELD: '', CELL: 'vec2(2.,2.)' } }), flat: lam({ map: half(X.flat()), defines: { PACKED, GLASS: '1.', FIELD: '', CELL: 'vec2(4.,2.)' } }), shop: lam({ map: X.shops(W.shopKinds), defines: { PACKED, GLASS: '.36', SHOP: '', FIELD: '' } }), stone: lam({ map: X.stone(), defines: { PACKED, FIELD: '' } }), metal: lam({ map: X.metal(), defines: { PACKED, FIELD: '' } }), tile: lam({ map: X.tiles(), defines: { PACKED } }), plain: lam({ defines: { PACKED } }), dusk: lam({}), kerb: lam({ side: T.DoubleSide, defines: { PACKED } }),
      tree: lam({ side: T.DoubleSide, map: X.leaves(), alphaTest: .42, alphaToCoverage: true, defines: { WIND: '.055', LEAF: '' } }), ao: SOFT.clone(), poster: lam({ alphaTest: .5, defines: { PACKED } }), edge: lam({ map: X.edges(), alphaTest: .42, alphaToCoverage: true, defines: { PACKED } }), wire: new T.LineBasicMaterial({ color: '#3c4145', transparent: true, opacity: .55 }),
    };
    const m = this.mat, kinds = { ground: { mat: m.ground }, ao: { mat: m.ao, shadow: false } }; m.ao.defines = { PACKED }; GROUND.forEach((k, i) => kinds[k] = { into: 'ground', mat: m.ground, layer: i, uv: (tiles.uv[i] || 1) * (k === 'walk' ? .5 : 1) }); for (const k of ['deck', 'mark', 'house', 'flat', 'shop', 'stone', 'metal', 'tile', 'plain', 'kerb', 'sign', 'board', 'plates', 'poster', 'edge']) kinds[k] = { get mat() { return m[k]; }, solid: k !== 'mark' };
    this.pack = new Pack(scene, kinds); (scene.userData.sets ||= []).push(this.pack); this.pack.proxies({ one: new T.MeshLambertMaterial(), two: new T.MeshLambertMaterial({ side: T.DoubleSide }) });
  }
  // the town itself, step by step (see breathe.js); tell(0 to 1) moves the bar
  async build(tell = () => 0) {
    const S = [() => this.ground(), () => this.roads(), () => this.plan(), () => this.hills(), () => this.lines(), () => this.kerbs(), () => this.border(), () => this.beyond(), () => this.treeKinds(), () => this.sort(), () => this.details = addDetails(this, this.scene), () => this.lampLight(this.lamps)];
    for (let i = 0; i < S.length; i++) { S[i](); tell((i + 1) / S.length); await breathe(); } return this;
  }
  // the squares around a place, in slices; update() finds them ready. First those up to `near` metres, the others behind the menu: fill()
  async surround(x, z, near) { if (this.posters) this.hang(); this.pack.update(x, z, this.opt.view, true); for (const q of this.missing(x, z, near)) this.pack.put(await this.whole(q), true); }
  missing(x, z, near = 1e9) {
    const V = this.opt.view, S = this.S, n = Math.ceil(V / S), ci = Math.floor(x / S), cj = Math.floor(z / S), out = [];
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { const key = i + ',' + j, l = this.cells.get(key), cx = (i + .5) * S, cz = (j + .5) * S, d = Math.hypot(cx - x, cz - z); if (l && !this.chunks.has('b' + key) && d < Math.min(near, V) + S * .7) out.push({ l, i, j, key, cx, cz, d }); }
    return out.sort((a, b) => a.d - b.d);
  }
  async whole({ l, i, j, key, cx, cz }, go = () => true) {
    let B = l.B; if (!B) for (let k = 0; k < l.length || !k; k += 5) { B = this.block(l.slice(k, k + 5), B); await breathe(); if (!go()) return null; }
    const J = this.square(B, [i, j]); let r; while (!(r = J.next()).done) { await breathe(); if (!go()) return null; } this.chunks.set('b' + key, { parcel: r.value, x: cx, z: cz, tag: 'b' }); return r.value;
  }
  // the large pictures leave the phone's memory, one after the other, whenever the game rests (quiet)
  async putAway(quiet) { for (const t of [this.mat.poster.map, this.mat.board?.map]) if (t) { await quiet(); await X.file(t); } }
  // goes on as long as go() says so; update() does the rest while driving
  async fill(x, z, go, came) { this.filling = true; for (const q of this.missing(x, z)) { await breathe(true); const p = go() && await this.whole(q, go); if (!p) break; this.pack.put(p); came(); } this.filling = false; }
  // a picture that hangs somewhere: a sign, a name, a flag. near: metres from where on it is not drawn
  poster(img, geo, m, o = {}) { (this.posters ||= []).push([img, geo, m, o]); }
  hang() {
    const L = this.posters, all = [...new Set(L.map(p => p[0]))].sort((a, b) => b.height - a.height), w = 2064, s = new Sheet(w, Sheet.need(all, w)); this.posters = null; for (const i of all) s.place(i); this.mat.poster.map = X.later(s.tex);
    for (const [img, geo, m, { near = 700, both = false, cast = false }] of L) { const b = new Buf(); s.put(b, geo, m, img, both); this.add(b, 'poster', 0, near, cast); } wipe();
  }
  // hands static triangles to pack.js. order: place in the stack of painted ground
  add(buf, kind, order, near, cast = false) { return this.pack.add(kind, buf, { order, near, cast }); }
  // the same, but its small faces only up to a shorter distance: steps [[up to this many square metres, metres], ...]
  addBySize(buf, kind, order, near, cast, steps) {
    const by = new Map([...steps.map(q => q[1]), near].map(n => [n, Object.assign(new Buf(), { p: buf.p, n: buf.n, u: buf.u, c: buf.c })]));
    faces(buf, 0, buf.size, (a, b, c, d) => { const s = area(buf, a, b, c, d), q = steps.find(q => s < q[0]), I = by.get(q ? q[1] : near).i; I.push(a, b, c); if (d !== c) I.push(a, c, d); });
    for (const [n, b] of by) if (b.size) this.add(b, kind, order, n, cast);
  }

  // ---------- flat ground ----------
  ground() {
    const b = W.bounds, base = new Buf(), field = new Buf(), E = 2500, c = rgb('#a89c6c');
    const X0 = b.x0 - E, X1 = b.x1 + E, Z0 = b.z0 - E, Z1 = b.z1 + E;
    base.quad([X0, 0, Z1], [X1, 0, Z1], [X1, 0, Z0], [X0, 0, Z0], c, [0, 0, (X1 - X0) / 14, 0, (X1 - X0) / 14, (Z1 - Z0) / 14, 0, (Z1 - Z0) / 14]);
    // field parcels of the plain: not in OSM, drawn as a calm patchwork under everything else
    const crops = ['#a9a05a', '#b8a868', '#8f9a52', '#9c8a62', '#c0b070', '#7f9150', '#a08c66'], A = .35, ca = Math.cos(A), sa = Math.sin(A), R = 17000;
    for (let i = -55; i < 55; i++) for (let j = -130; j < 130; j++) {
      const u0 = i * 310 + (j % 2) * 90, v0 = j * 132, P = (u, v) => [u * ca - v * sa, 0, u * sa + v * ca], m = P(u0 + 155, v0 + 66);
      if (m[0] < X0 || m[0] > X1 || m[2] < Z0 || m[2] > Z1) continue;
      const k = rgb(crops[Math.floor(hash(i, j) * crops.length)]), g = 2.5;
      field.quad(P(u0 + g, v0 + 132 - g), P(u0 + 310 - g, v0 + 132 - g), P(u0 + 310 - g, v0 + g), P(u0 + g, v0 + g), k, [0, 0, 0, 40, 18, 40, 18, 0]);
    }
    this.add(base, 'earth', 0, Infinity); this.add(field, 'field', 1);
    const order = this.opt.order; const by = new Map();
    for (const a of W.areas) { let f = by.get(a.k); if (!f) by.set(a.k, f = new Buf()); this.poly(f, a.rings, 0, rgb(AREA[a.k]), 12); }
    for (const [k, f] of by) this.add(f, k === 'park' || k === 'grass' || k === 'cemetery' || k === 'pitch' ? 'lawn' : k === 'farm' || k === 'orchard' ? 'earth' : k === 'paved' ? 'road' : 'earth', 2 + order.indexOf(k) * .1);
    // open blocks: gardens, dry lots, paving around the buildings
    const lb = new Buf(), gb = new Buf(), pb = new Buf(), G = ['#8a9c63', '#95a46c', '#7f955a', '#a2a56b'], D = ['#b3a47a', '#a99d70', '#bbab84'];
    W.blocks.forEach((q, i) => { const h = hash(i, 7); if (q.k === 2) this.poly(pb, q.rings, 0, rgb(['#bdb6a8', '#b3ada1', '#c4baa6'][Math.floor(h * 3)]), 3.2, .8); else this.poly(q.k ? gb : lb, q.rings, 0, rgb(q.k ? D[Math.floor(h * 3)] : G[Math.floor(h * 4)]), q.k ? 9 : 5, .5); });
    this.add(gb, 'earth', 6.3); this.add(lb, 'lawn', 6.3); this.add(pb, 'walk', 6.5);
    const s = new Buf(); for (const r of W.streams) this.ribbon(s, r.p.map(p => [p[0], 0, p[1]]), r.w / 2 + 1.5, rgb('#b7b1a2'), 12);
    this.add(s, 'earth', 5);
    const e5 = new Buf(); for (const r of W.streams) this.ribbon(e5, r.p.map(p => [p[0], 0, p[1]]), r.w / 2 + .28, rgb('#5d5c4e'), 12);
    this.add(e5, 'line', 5.5);   // wet edge of the concrete bank
    const w = new Buf(); for (const r of W.streams) this.ribbon(w, r.p.map(p => [p[0], 0, p[1]]), r.w / 2, rgb(AREA.water), 12);
    this.add(w, 'water', 6);
    const rb = new Buf(), rs = new Buf();
    for (const r of W.rails) {
      const p = r.p.map(q => [q[0], 0, q[1]]); this.ribbon(rb, p, 2.4, rgb(r.building ? '#a08f74' : '#857b6d'), 1.2, true);
      if (!r.building) for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.ceil(L / 8), ux = (b[0] - a[0]) / L, uz = (b[2] - a[2]) / L; if (L > .1) for (let k = 0; k < n; k++) { const at = t => [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t], A = at(k / n), B = at((k + 1) / n); if (nearAt(A[0], A[1])) for (const o of [-.75, .75]) rough(A[0] - uz * o, A[1] + ux * o, B[0] - uz * o, B[1] + ux * o, .04, .03); } }
      if (!r.building) for (const o of [-.75, .75]) this.ribbon(rs, p, .07, rgb('#55504b'), 1, false, o);
    }
    this.add(rb, 'rail', 20); this.add(rs, 'line', 21);
  }
  // out: the edge moves outwards by so many metres, under the neighbour that is painted later; closes thin gaps between two outlines
  poly(buf, rings, y, c, uv, out = 0) {
    const v = rings.map(r => r.map(p => new T.Vector2(p[0], -p[1])));
    if (T.ShapeUtils.isClockWise(v[0])) v[0].reverse();
    for (let i = 1; i < v.length; i++) if (!T.ShapeUtils.isClockWise(v[i])) v[i].reverse();
    const k0 = buf.p.length / 3, tri = T.ShapeUtils.triangulateShape(v[0], v.slice(1)), all = (out ? v.map(r => r.map((p, i) => { const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length], u = p.clone().sub(a).normalize(), w = b.clone().sub(p).normalize(), k = out / Math.max(.5, 1 + u.dot(w)); return new T.Vector2(p.x + (u.y + w.y) * k, p.y - (u.x + w.x) * k); })) : v).flat();
    for (const p of all) buf.v(p.x, y, -p.y, 0, 1, 0, p.x / uv, p.y / uv, c);
    for (const t of tri) buf.i.push(k0 + t[0], k0 + t[1], k0 + t[2]);
  }
  // the streets of the open neighbourhoods: one even surface without overlaps (tools/streets.py), pavement up to its edge, road paint
  plan() {
    const walk = new Buf(), side = new Buf(), road = new Buf(), line = new Buf(), white = rgb('#eceae2'), P = W.plan;
    for (const q of P.walk) this.poly(walk, q, 0, PAVE, 2.4); for (const q of P.road) this.poly(q.big ? road : side, q.rings, 0, q.big ? ASPHALT : OLD, 9);
    for (const [x0, z0, x1, z1, w] of P.paint) { const L = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / L * w / 2, nz = (x1 - x0) / L * w / 2, u = (x0 + z0) % 7; line.quad([x0 - nx, 0, z0 - nz], [x0 + nx, 0, z0 + nz], [x1 + nx, 0, z1 + nz], [x1 - nx, 0, z1 - nz], white, [0, u, w, u, w, u + L / 2, 0, u + L / 2]); }
    const shape = (q, l, flip = 1) => { const c = Math.cos(q.a), s = Math.sin(q.a), p = l.map(([u, v]) => [q.x + c * u + s * v * flip, q.z - s * u + c * v * flip]); this.poly(line, [p], 0, white, 2); };      // u ahead, v to the right
    for (const q of P.give) shape(q, [[-.55, 0], [.1, -.27], [.1, .27]]);
    const head = (u, v, a) => [[-.05, -.45], [1, 0], [-.05, .45]].map(([x, y]) => [u + x * Math.cos(a) - y * Math.sin(a), v + x * Math.sin(a) + y * Math.cos(a)]);
    for (const q of P.arrow) { shape(q, [[-1.9, -.09], [1, -.09], [1, .09], [-1.9, .09]]); shape(q, head(.95, 0, 0)); if (q.k) { const f = q.k === 1 ? 1 : -1; shape(q, [[-1, .05], [-.35, .62], [-.35, .84], [-1.25, .05]], f); shape(q, head(-.38, .7, 1.1), f); } }
    this.add(walk, 'walk', 8.2); this.add(side, 'road', 10.1); this.add(road, 'road', 10.2); this.add(line, 'line', 12);
  }
  // raised kerb stones of the open neighbourhoods, lowered where people cross
  kerbs() {
    for (const q of W.plan.drops) q.low = true;
    const c = { b: new Buf(), a: new Buf() }, a1 = rgb('#d3cec2'), a2 = rgb('#c2bcb0'), W1 = .24; let H = .14;
    for (const q of [...W.kerbs, ...W.plan.drops]) {
      H = q.low ? .03 : .14;
      const p = q.map(k => [k[0], 0, k[1]]), s = this.sides(p); let run = 0;
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1], b = p[i], L = Math.hypot(a[0] - b[0], a[2] - b[2]); if (L < .05) continue; if (!q.low) rough(a[0] + s[i - 1][0] * .12, a[2] + s[i - 1][1] * .12, b[0] + s[i][0] * .12, b[2] + s[i][1] * .12, .1, .13);
        const at = (n, m, o, y) => [n[0] + m[0] * o, y, n[2] + m[1] * o], A = s[i - 1], B = s[i], col = run++ % 2 ? a1 : a2, lo = shade(col, .62);
        c.b.quad(at(a, A, .03, H), at(a, A, W1, H), at(b, B, W1, H), at(b, B, .03, H), col); c.b.quad(at(a, A, 0, 0), at(a, A, .03, H), at(b, B, .03, H), at(b, B, 0, 0), [lo, col, col, lo]); c.b.quad(at(b, B, W1, 0), at(b, B, W1, H), at(a, A, W1, H), at(a, A, W1, 0), shade(col, .85));
        const e = [.68, .61, .53], o = [1, 1, 1], f = .5 + .38 * (1 + Math.sin(a[0] * .31 + a[2] * .23)) / 2; c.a.quad(at(b, B, -f, .02), at(a, A, -f, .02), at(a, A, 0, .02), at(b, B, 0, .02), [o, o, e, e]);   // dust gathers at the kerb
      }
    }
    this.puddles(); this.add(c.b, 'kerb', 32, 330); this.add(c.a, 'ao', 33, 110);
  }
  // After rain water stands in the gutter. A puddle is a piece of the road itself, laid over it with the same picture: as long as it is dry nobody sees it, and it costs no second layer.
  // How deep it is goes into the length of the normals (1 = none), look.js reads it
  puddles() {
    const small = new Buf(), big = new Buf(), N = 7, wide = new Set(W.plan.road.filter(q => q.big).map(q => q.rings)); for (const k of W.kerbs) { const p = k.map(q => [q[0], 0, q[1]]), s = this.sides(p); let run = 20 * hash(p[0][0] * 10, p[0][2] * 10);
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1], b = p[i], L = Math.hypot(b[0] - a[0], b[2] - a[2]); run += L; if (L < 3.4 || run < 17 || !nearAt(a[0], a[2])) continue; const h = hash(a[0] * 10 + 3, a[2] * 10), h2 = hash(a[2] * 10, a[0] * 10 + 5); run = h2 * -14;
        const l = Math.min(L * .9, 3.2 + h * 5), w = .75 + h2 * .95, m = l / 2 + .05 * L + (L * .9 - l) * h2, O = (t, o) => { const u = Math.min(1, Math.max(0, (m + (t - .5) * l) / L)), A = s[i - 1], B = s[i]; return [a[0] + (b[0] - a[0]) * u - (A[0] + (B[0] - A[0]) * u) * o, a[2] + (b[2] - a[2]) * u - (A[1] + (B[1] - A[1]) * u) * o]; };
        const road = [[0, .15], [.5, .15], [1, .15], [.25, w], [.75, w], [.5, w]].map(q => { const [x, z] = O(...q); return W.carriage.at(x, z).filter(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && r.rings.reduce((o, g) => o !== inRing(g, x, z), false)); }); if (road.some(r => r.length !== 1 || wide.has(r[0].rings) !== wide.has(road[0][0].rings))) continue;
        const on = wide.has(road[0][0].rings), buf = on ? big : small, c = on ? ASPHALT : OLD, k0 = buf.p.length / 3, v = (t, o, d) => { const [x, z] = O(t, o); buf.v(x, 0, z, 0, 1 - d, 0, x / 9, -z / 9, c); };
        for (let j = 0; j < N; j++) { const t = j / (N - 1), f = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)), e = w * (.25 + .75 * f) * (.8 + .4 * hash(i * 7 + j, k.length)); v(t, 0, .95 * f); v(t, e * .5, .62 * f); v(t, e, 0); }
        const turn = (b[2] - a[2]) * -s[i - 1][0] - (b[0] - a[0]) * -s[i - 1][1] > 0; for (let j = 0; j < N - 1; j++) for (const r of [0, 1]) { const q = k0 + j * 3 + r, f = turn ? [q, q + 3, q + 4, q + 1] : [q, q + 1, q + 4, q + 3]; buf.i.push(f[0], f[1], f[2], f[0], f[2], f[3]); }
      } }
    this.add(small, 'road', 10.3, 110); this.add(big, 'road', 10.4, 110);
  }
  // left and right offset of every point of a line, mitred at corners
  sides(p, o = 0, h = 1) {
    return p.map((q, i) => {
      const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)];
      let ux = q[0] - a[0], uz = q[2] - a[2], vx = c[0] - q[0], vz = c[2] - q[2];
      const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
      if (lu) { ux /= lu; uz /= lu; } if (lv) { vx /= lv; vz /= lv; }
      let mx = ux + vx, mz = uz + vz; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
      const cs = lu && lv ? Math.max(.5, Math.sqrt(Math.max(0, (1 + ux * vx + uz * vz) / 2))) : 1;
      return [-mz / cs, mx / cs];      // points to the right of travel
    });
  }
  ribbon(buf, p, h, c, uv, along = false, off = 0, each) {
    const s = this.sides(p); let L = 0;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], len = Math.hypot(a[0] - b[0], a[2] - b[2]); if (len < .01) continue;
      const q = [[a, s[i - 1], off - h], [a, s[i - 1], off + h], [b, s[i], off + h], [b, s[i], off - h]].map(([n, d, o]) => [n[0] + d[0] * o, n[1], n[2] + d[1] * o]);
      const t = along ? [L / uv, 0, L / uv, 1, (L + len) / uv, 1, (L + len) / uv, 0] : q.flatMap(k => [k[0] / uv, k[2] / uv]);
      (each ? each(a, b) : buf).quad(...q, c, t); L += len;
    }
  }
  disc(buf, x, y, z, r, c, uv) {
    const k = buf.v(x, y, z, 0, 1, 0, x / uv, z / uv, c), n = 14;
    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, px = x + Math.cos(a) * r, pz = z - Math.sin(a) * r; buf.v(px, y, pz, 0, 1, 0, px / uv, pz / uv, c); }
    for (let i = 0; i < n; i++) buf.i.push(k, k + 1 + i, k + 1 + (i + 1) % n);
  }

  // ---------- streets ----------
  roads() {
    const schools = W.buildings.filter(b => b.k === 'school' || b.k === 'kindergarten').map(b => ({ x: b.x, z: b.z })), deg = new Map(), all = { rural: new Buf(), walk: new Buf(), kerb: new Buf(), side: new Buf(), road: new Buf(), line: new Buf(), deck: new Buf(), mark: new Buf(), cover: new Buf(), dirt: new Buf(), worn: new Buf(), cut: new Buf(), kerb2: new Buf() }, cell = () => all;
    for (const r of W.roads) if (!FOOT.has(r.c) && r.c !== 'service' && r.c !== 'track') r.n.forEach((n, i) => deg.set(n, (deg.get(n) || 0) + (i && i < r.n.length - 1 ? 2 : 1)));
    const asphalt = ASPHALT, old = OLD, dirt = rgb('#a8926b'), pave = PAVE, dust = rgb('#a69a7c'), white = rgb('#eceae2'), earth = rgb('#8f8a5c'), curb = rgb('#dcd7cb'), concrete = rgb('#b5b1a8');
    for (const r of W.roads) {
      const foot = FOOT.has(r.c), pts = [];
      r.n.forEach((n, i) => {                        // cut long pieces that climb a hill
        const x = W.nx[n], z = W.nz[n];
        if (i) {
          const q = pts[pts.length - 1], L = Math.hypot(x - q[0], z - q[2]);
          if (hillAt(x, z) > .05 || hillAt(q[0], q[2]) > .05) { const k = Math.ceil(L / 7); for (let j = 1; j < k; j++) { const px = q[0] + (x - q[0]) * j / k, pz = q[2] + (z - q[2]) * j / k, h = hillAt(px, pz); pts.push([px, h ? h + .35 : 0, pz, -1, h]); } }
        }
        const h = hillAt(x, z); pts.push([x, W.nh[n] + (h > .05 ? h + .35 : 0), z, n, h]);
      });
      r.city = inCity(pts[pts.length >> 1][0], pts[pts.length >> 1][2]);
      const c = r.c === 'track' || r.c === 'path' ? dirt : foot ? pave : r.c === 'residential' || r.c === 'living_street' || r.c === 'service' || r.c === 'unclassified' ? old : asphalt, h = r.w / 2;
      const flat = (a, b) => a[1] < .06 && b[1] < .06, none = new Buf(), plan = p => nearAt(p[0], p[2]), street = !foot && r.c !== 'track', pick = k => (a, b) => flat(a, b) && !(street && plan(a) && plan(b)) ? cell(a[0], a[2])[k] : none;   // inside the open neighbourhoods plan() draws the streets
      const side = foot || r.c === 'track' ? 0 : r.city ? 2.3 : .8;
      if (side) {
        this.ribbon(null, pts, h + side, r.city ? pave : dust, r.city ? 2.4 : 12, false, 0, pick(r.city ? 'walk' : 'rural'));
        if (r.city && r.w > 4.5 && !nearAt(pts[pts.length >> 1][0], pts[pts.length >> 1][2])) this.ribbon(null, pts, h + .22, curb, 2, false, 0, pick('kerb'));
        for (const p of [pts[0], pts[pts.length - 1]]) if (p[1] < .06 && !plan(p)) this.disc(cell(p[0], p[2])[r.city ? 'walk' : 'rural'], p[0], 0, p[2], h + side, r.city ? pave : dust, r.city ? 2.4 : 12);
      }
      const layer = foot ? 'walk' : r.c === 'track' ? 'dirt' : c === asphalt ? 'road' : 'side', uv = foot ? 2.4 : 9;
      this.ribbon(null, pts, h, c, uv, false, 0, pick(layer));
      for (const p of [pts[0], pts[pts.length - 1]]) if (p[1] < .06 && !(street && plan(p))) this.disc(cell(p[0], p[2])[layer], p[0], 0, p[2], h, c, uv);
      // raised parts: ramps with earth banks, bridges with a slab, railings and piers
      const s = this.sides(pts); let run = 0;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], len = Math.hypot(a[0] - b[0], a[2] - b[2]); if (len < .01) continue;
        if (r.bridge && !foot && nearAt(a[0], a[2]) && flat(a, b)) for (const g of [-1, 1]) { const o = h + 2.3, m = [(a[0] + b[0]) / 2 + (s[i - 1][0] + s[i][0]) / 2 * g * o, (a[2] + b[2]) / 2 + (s[i - 1][1] + s[i][1]) / 2 * g * o], t = Math.atan2(a[2] - b[2], b[0] - a[0]); cell(a[0], a[2]).deck.box(m[0], 0, .85, m[1], len / 2 + .05, .12, t, concrete); cell(a[0], a[2]).deck.box(m[0], .85, .95, m[1], len / 2 + .08, .18, t, shade(concrete, 1.1)); }
        if (!flat(a, b)) {
          const d = cell(a[0], a[2]).deck, e = h + (foot ? .1 : .5), at = (p, m, o, y) => [p[0] + m[0] * o, y, p[2] + m[1] * o], sa = s[i - 1], sb = s[i];
          d.quad(at(a, sa, -e, a[1]), at(a, sa, e, a[1]), at(b, sb, e, b[1]), at(b, sb, -e, b[1]), c, [a, a, b, b].flatMap((p, k) => [(p[0] + (k % 3 ? e : -e)) / 9, p[2] / 9]));
          for (const g of [-1, 1]) {
            const q = (p, m, o, y) => at(p, m, g * o, y);
            if (r.bridge) {
              d.quad(q(a, sa, e, a[1] - .9), q(b, sb, e, b[1] - .9), q(b, sb, e, b[1] + .75), q(a, sa, e, a[1] + .75), concrete);
              d.quad(q(a, sa, e - .22, a[1] + .75), q(b, sb, e - .22, b[1] + .75), q(b, sb, e, b[1] + .75), q(a, sa, e, a[1] + .75), shade(concrete, 1.1));
              d.quad(q(a, sa, e - .22, a[1]), q(b, sb, e - .22, b[1]), q(b, sb, e - .22, b[1] + .75), q(a, sa, e - .22, a[1] + .75), concrete);
            } else {
              const ya = a[4], yb = b[4], wa = e + (a[1] - ya) * 1.3, wb = e + (b[1] - yb) * 1.3;
              d.quad(q(a, sa, e, a[1]), q(b, sb, e, b[1]), q(b, sb, wb, yb - .2), q(a, sa, wa, ya - .2), earth);
            }
          }
          if (r.bridge) {
            d.quad(at(a, sa, e, a[1] - .9), at(a, sa, -e, a[1] - .9), at(b, sb, -e, b[1] - .9), at(b, sb, e, b[1] - .9), shade(concrete, .6));
            run += len; if (run > 26 && a[1] > 4) { run = 0; d.box(a[0], 0, a[1] - .9, a[2], h * .7, .6, Math.atan2(-sa[1], sa[0]), shade(concrete, .9)); }
          }
        }
      }
      if (MARKED.has(r.c) && !(r.n[0] === r.n[r.n.length - 1]) && r.w > 7) this.paint(r, pts, deg, white, cell);
      if (!foot && r.city && c !== dirt && r.w > 4 && nearAt(pts[pts.length >> 1][0], pts[pts.length >> 1][2])) this.mend(r, pts, deg, c, all);
      // a speed bump on the small street that passes closest to a school
      if (!foot && r.city && c === old && r.w > 4) { const { L, J, P } = this.trace(pts, deg); if (L > 30) for (const b of schools) for (let s = 12; s < L - 12; s += 3) { const p = P(s), d = Math.hypot(p[0] - b.x, p[2] - b.z); if (d < (b.near?.d ?? 75) && p[1] < .05 && nearAt(p[0], p[2]) && !J.some(j => Math.abs(s - j) < 13)) b.near = { d, p, w: r.w / 2 - .12 }; } }
    }
    { const b = all.kerb2, prof = [[-.26, .004], [-.12, .052], [.12, .052], [.26, .004]], col = [rgb('#2b2b2e'), rgb('#e8b92c')]; W.kasis = []; for (const { near: q } of schools) if (q && !W.kasis.some(k => Math.hypot(k[0] - q.p[0], k[1] - q.p[2]) < 40)) { const [x, , z, ax, az] = q.p, n = Math.round(q.w * 2 / .5), at = (o, e, y) => [x + ax * o + az * e, y, z + az * o - ax * e]; W.kasis.push([x, z]); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const o = -q.w + i * q.w * 2 / n, t = o + q.w * 2 / n; b.quad(at(o, prof[k][0], prof[k][1]), at(t, prof[k][0], prof[k][1]), at(t, prof[k + 1][0], prof[k + 1][1]), at(o, prof[k + 1][0], prof[k + 1][1]), col[i % 2]); } rough(x - ax * q.w, z - az * q.w, x + ax * q.w, z + az * q.w, .1, .055); } }
    const c = all; this.add(c.rural, 'earth', 7); this.add(c.dirt, 'road', 8.1); this.add(c.walk, 'walk', 8); this.add(c.cover, 'cover', 10.7); this.add(c.worn, 'road', 10.5, 260); this.add(c.cut, 'road', 12.5, 420); this.add(c.kerb, 'line', 9); this.add(c.kerb2, 'kerb', 32, 260); this.add(c.side, 'road', 9.9); this.add(c.road, 'road', 10); this.add(c.line, 'line', 12); this.add(c.deck, 'deck', 30, undefined, true); this.add(c.mark, 'mark', 31);
  }
  // where a street runs: its length, the crossings on it, and the point at a distance with the direction across
  trace(pts, deg) {
    const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
    const L = at[at.length - 1], J = []; pts.forEach((p, i) => { if (p[3] >= 0 && (deg.get(p[3]) || 0) > 2) J.push(at[i]); });
    let k = 1;
    const P = s => { while (k > 1 && at[k - 1] > s) k--; while (k < at.length - 1 && at[k] < s) k++; const a = pts[k - 1], b = pts[k], t = (s - at[k - 1]) / (at[k] - at[k - 1] || 1), l = at[k] - at[k - 1] || 1; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, -(b[2] - a[2]) / l, (b[0] - a[0]) / l]; };
    return { L, J, P };
  }
  paint(r, pts, deg, white, cell) {
    const { L, J, P } = this.trace(pts, deg), id = r.n[0], pale = (s, o) => { const k = Math.floor(s / 8), t = s / 8 - k, n = hash(id + 77 + o * 5, k) * (1 - t) + hash(id + 77 + o * 5, k + 1) * t; return mix(white, ASPHALT, Math.max(0, n - .42) * 1.25); };   // the tyres have taken some of it away
    const bar = (s0, s1, o, h) => {
      if (s1 > L || J.some(j => s0 < j + 9 && s1 > j - 9)) return;
      const a = P(s0), b = P(s1), up = Math.max(a[1], b[1]) > .06; if (!up && nearAt(a[0], a[2]) && nearAt(b[0], b[2])) return; const q = (p, d) => [p[0] + p[3] * d, p[1] + (up ? .02 : 0), p[2] + p[4] * d], ca = pale(s0, Math.sign(o)), cb = pale(s1, Math.sign(o));
      cell(a[0], a[2])[up ? 'mark' : 'line'].quad(q(a, o - h), q(a, o + h), q(b, o + h), q(b, o - h), [ca, ca, cb, cb], up ? undefined : [0, s0 / 2, h, s0 / 2, h, s1 / 2, 0, s1 / 2]);
    };
    for (let s = 2, i = 0; s < L; s += 8, i++) { const h = hash(id + 91, i); if (h < .1) { bar(s, s + .9, 0, .08); bar(s + 1.5, s + 3, 0, .07); } else bar(s, s + 3, 0, .08); }
    if (r.c !== 'tertiary') for (let s = 0; s < L; s += 8) for (const o of [-1, 1]) bar(s, Math.min(L, s + 8), o * (r.w / 2 - .4), .07);
  }

  // lids, gratings and patches of the streets one can drive on
  mend(r, pts, deg, c, { cover: buf, worn, cut }) {
    const { L, J, P } = this.trace(pts, deg), w = r.w / 2, e = .006, free = (s, d) => s > d && s < L - d && !J.some(j => Math.abs(s - j) < 7 + d);
    const put = ([i, j], s, o, len, wide, turn = false) => { const a = P(s - len / 2), b = P(s + len / 2); if (a[1] > .05 || b[1] > .05) return; { const k = len / 2 - Math.min(len, wide) / 2, x = (a[0] + b[0]) / 2 + (a[3] + b[3]) / 2 * o, z = (a[2] + b[2]) / 2 + (a[4] + b[4]) / 2 * o, dx = a[4], dz = -a[3], m = Math.min(len, wide) / 2, l = Math.hypot(dx, dz) || 1, K = wide > len ? [-dz / l, dx / l, (wide - len) / 2] : [dx / l, dz / l, k]; rough(x - K[0] * K[2], z - K[1] * K[2], x + K[0] * K[2], z + K[1] * K[2], m - .1, i === X.COVER.lid[0] && j === X.COVER.lid[1] ? -.02 : turn ? -.025 : .016); } const q = (p, d) => [p[0] + p[3] * d, 0, p[2] + p[4] * d], u0 = i / 2 + e, u1 = i / 2 + .5 - e, v0 = j / 2 + e, v1 = j / 2 + .5 - e; buf.quad(q(a, o - wide / 2), q(a, o + wide / 2), q(b, o + wide / 2), q(b, o - wide / 2), c, turn ? [u0, v0, u0, v1, u1, v1, u1, v0] : [u0, v0, u1, v0, u1, v1, u0, v1]); };
    for (let s = 6, i = 0; s < L - 2; i++) {
      const a = hash(r.n[0] + 11, i), b = hash(r.n[0] + 29, i), d = hash(r.n[0] + 53, i), g = b < .5 ? -1 : 1;
      if (a < .30) { if (free(s, .6)) put(X.COVER.lid, s, (b - .5) * w * .9, 1.15, 1.15); }
      else if (a < .44) { if (free(s, .4)) put(X.COVER.grate, s, g * (w - .34), .62, .44, true); }
      else if (a < .60) { const len = 1.4 + d * 3; if (free(s, len / 2)) put(d < .5 ? X.COVER.patch : X.COVER.old, s, (b - .5) * (w - 1), len, 1 + b * 1.1); }
      else if (a < .68 && w < 6) { if (free(s, .5)) put(X.COVER.patch, s, 0, .55 + d * .3, r.w - .5); }
      s += 7 + d * 15;
    }
    // what years have done to it: trenches that were opened for a pipe and closed again, squares laid anew, cracks sealed with bitumen, holes in the back streets
    const main = MARKED.has(r.c), id = r.n[0], at = (s, o) => { const p = P(Math.max(.01, Math.min(L - .01, s))); return [p[0] + p[3] * o, 0, p[2] + p[4] * o]; }, flat = (s, d) => free(s, d) && P(s - d)[1] < .05 && P(s + d)[1] < .05;
    const v = (b, p, k, wet = 0) => b.v(p[0], 0, p[2], 0, 1 - wet, 0, p[0] / 9, -p[2] / 9, shade(c, k));
    // a shape with an uneven edge around (s, o): rings = [[how far out, brightness, wetness], ...] from the middle to the rim
    const blob = (b, s, o, l, w, n, seed, rings, sq = 1, slant = 0) => { const k0 = v(b, at(s, o), rings[0][1], rings[0][2]); rings.slice(1).forEach(([f, k, wet]) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a), m = sq ? 1 / Math.max(Math.abs(x), Math.abs(z)) : 1, j = (1 + (hash(seed, i) - .5) * (sq ? .07 : .5)) * f, q = o + z * m * w / 2 * j; v(b, at(s + x * m * l / 2 * j + q * slant, q), k, wet); } });
      for (let g = 0; g < rings.length - 1; g++) for (let i = 0; i < n; i++) { const a = k0 + 1 + g * n + i, d = k0 + 1 + g * n + (i + 1) % n; if (!g) b.i.push(k0, d, a); else b.i.push(a - n, d, a, a - n, d - n, d); } };
    const seam = (s, o, a, n, w, k) => { let p = [s, o], was = null; for (let i = 0; i <= n; i++) { const t = w * (i === 0 || i === n ? .3 : .75 + .5 * hash(i, Math.round(s * 7))), nx = -Math.sin(a), ny = Math.cos(a), e = [at(p[0] - nx * t, p[1] - ny * t), at(p[0] + nx * t, p[1] + ny * t)]; if (was) worn.quad(was[0], was[1], e[1], e[0], shade(c, k), [was[0], was[1], e[1], e[0]].flatMap(q => [q[0] / 9, -q[2] / 9])); was = e; a += (hash(Math.round(s * 9) + i, id) - .5) * 1.1; p = [p[0] + Math.cos(a) * .75, Math.max(-w0, Math.min(w0, p[1] + Math.sin(a) * .75))]; } }, w0 = w - .5;
    for (let s = 11 + 20 * hash(id, 3), i = 0; s < L - 4; i++) {
      const a = hash(id + 101, i), b = hash(id + 113, i), d = hash(id + 127, i), g = b < .5 ? -1 : 1;
      if (a < .2) { const m = .75 + b * .6; if (flat(s, 2)) { blob(cut, s, 0, m, r.w - .24, 24, id + i, [[0, .74], [.84, .74], [.86, .52], [1, .55]], 1, (d - .5) * .3); const p = at(s, -w + .5), q = at(s, w - .5); rough(p[0], p[2], q[0], q[2], m / 2 - .1, main ? -.008 : -.014); } }
      else if (a < .36) { const l = 2.5 + d * 5, m = Math.min(w - .5, 1.6 + b * 1.6); if (flat(s, l / 2 + 1)) blob(d < .4 ? cut : worn, s, g * (w / 2 - .1), l, m, 16, id + i, [[0, d < .5 ? .78 : 1.1], [.96, d < .5 ? .78 : 1.1], [1, .66]]); }
      else if (a < .66) { if (flat(s, 7)) { seam(s, (b - .5) * w, d * 6.3, 7 + Math.floor(b * 8), .035, .56); if (d > .4) seam(s, (b - .5) * w, d * 6.3 + 1.9, 4 + Math.floor(d * 5), .028, .6); } }
      else if (a < .82 && !main) { const z = .5 + d * .55, o = (b - .5) * (w * 1.3); if (flat(s, 1)) { blob(worn, s, o, z * 1.25, z, 11, id + i, [[0, .5, .9], [.5, .5, .9], [.72, .74, .5], [.86, 1.16, 0], [1.05, .95, 0]], 0); const p = at(s - .1, o), q = at(s + .1, o); (W.holes ||= new W.Grid(16)).add(p[0] - 12, p[2] - 12, p[0] + 12, p[2] + 12, [(p[0] + q[0]) / 2, (p[2] + q[2]) / 2, z]); rough(p[0], p[2], q[0], q[2], z / 2 - .12, -.035 - d * .03); } }
      s += (main ? 13 : 9) + d * (main ? 24 : 17);
    }
  }

  // ---------- hills, walls, power lines ----------
  hills() {
    const b = new Buf(), g1 = rgb('#8f8d57'), g2 = rgb('#a59a78'), g3 = rgb('#75824c');
    for (const h of W.hills) {
      const NR = 44, NA = 72, k0 = b.p.length / 3;
      for (let i = 0; i <= NR; i++) for (let j = 0; j < NA; j++) {
        const r = h.r * i / NR, a = j / NA * 2 * Math.PI, x = h.x + Math.cos(a) * r, z = h.z - Math.sin(a) * r, e = 2;
        const nx = hillAt(x - e, z) - hillAt(x + e, z), nz = hillAt(x, z - e) - hillAt(x, z + e), l = Math.hypot(nx, 2 * e, nz), t = hash(Math.round(x / 9), Math.round(z / 9)), c = t < .3 ? g2 : t < .65 ? g1 : g3;
        b.v(x, hillAt(x, z) - .05, z, nx / l, 2 * e / l, nz / l, x / 14, z / 14, c);
      }
      for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const p = k0 + i * NA + j, q = k0 + i * NA + (j + 1) % NA; b.i.push(p, p + NA, q + NA, p, q + NA, q); }
    }
    this.add(b, 'deck', 28, Infinity);
    const w = new Buf(), col = ['#c9c0ae', '#8d9296', '#b8a684', '#5d7a42'].map(rgb), H = [1.7, 1.3, 9, 1.2];
    for (const f of W.walls) for (let i = 1; i < f.p.length; i++) {
      const [ax, az] = f.p[i - 1], [bx, bz] = f.p[i], x = (ax + bx) / 2, z = (az + bz) / 2, y = hillAt(x, z), L = Math.hypot(ax - bx, az - bz) / 2;
      w.box(x, y - (y > 1 ? 7 : 0), y + H[f.k], z, L, f.k === 2 ? 1 : f.k === 3 ? .4 : .1, Math.atan2(az - bz, bx - ax), col[f.k]);
      if (f.k === 2 && L > 4) w.geo(new T.CylinderGeometry(4.5, 5, 24, 10), M(ax, hillAt(ax, az) + 1, az), col[2]);
    }
    this.add(w, 'plain', 32, 840, true);
  }
  lines() {
    const t = new Buf(), c = rgb('#8d9497'), v = [];
    const tower = (h, w) => { const b = new Buf(); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const a = [x * w, 0, z * w], k = [x * w * .22, h, z * w * .22]; for (const o of [[.16, 0], [0, .16]]) { b.quad(a, [a[0] + o[0], 0, a[2] + o[1]], [k[0] + o[0], h, k[2] + o[1]], k, c); } } for (const y of [.72, .85, .97]) b.box(0, h * y, h * y + .3, 0, w * 1.9, .14, 0, c); for (const y of [.2, .42, .6]) b.box(0, h * y, h * y + .15, 0, w * (1 - y * .78), w * (1 - y * .78), 0, c); return b.build(); };
    const big = [], small = [];
    for (const l of W.wires) {
      const h = l.minor ? 10 : 30;
      l.p.forEach((p, i) => {
        const q = l.p[Math.min(i + 1, l.p.length - 1)], o = l.p[Math.max(0, i - 1)], a = Math.atan2(-(q[1] - o[1]), q[0] - o[0]);
        (l.minor ? small : big).push([p[0], p[1], a + Math.PI / 2]);
        if (!i) return;
        const ex = l.p[i - 1], dx = p[0] - ex[0], dz = p[1] - ex[1], L = Math.hypot(dx, dz) || 1, ya = hillAt(ex[0], ex[1]) + h, yb = hillAt(p[0], p[1]) + h;
        for (const s of l.minor ? [-1, 1] : [-6.5, 6.5, 0]) for (let k = 0; k < 6; k++) for (const u of [k / 6, (k + 1) / 6]) v.push(ex[0] + dx * u - dz / L * s, (ya + (yb - ya) * u) * (s ? .9 : 1) - 4 * u * (1 - u) * L * .025, ex[1] + dz * u + dx / L * s);
      });
    }
    // the street poles: wires hang in bows to the next pole, and from the last one to a house
    const P = W.posts.filter(q => q.k === 'pole' && nearAt(q.x, q.z)), done = new Set(), span = (x0, y0, z0, x1, y1, z1, o, sag) => { const L = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / L * o, nz = (x1 - x0) / L * o; for (let k = 0; k < 8; k++) for (const u of [k / 8, (k + 1) / 8]) v.push(x0 + nx + (x1 - x0) * u, y0 + (y1 - y0) * u - 4 * u * (1 - u) * sag, z0 + nz + (z1 - z0) * u); };
    const clear = (a, b) => { for (let t = .1; t < .95; t += .05) if (buildingAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false; return true; };
    P.forEach((q, i) => { P.map((o, j) => [Math.hypot(o.x - q.x, o.z - q.z), o, j]).filter(o => o[2] !== i && o[0] < 72).sort((a, b) => a[0] - b[0]).slice(0, 2).forEach(([L, o, j]) => { const k = Math.min(i, j) + ',' + Math.max(i, j); if (done.has(k) || !clear([q.x, q.z], [o.x, o.z])) return; done.add(k); for (const s of [-.7, 0, .7]) span(q.x, 7.84, q.z, o.x, 7.84, o.z, s, L * .02 + Math.abs(s) * .1); });
      const houses = W.buildings.filter(b => b.h < 7.5 && b.h > 3 && Math.hypot(b.x - q.x, b.z - q.z) < 32).sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z)).slice(0, 2); for (const b of houses) { const c = b.p.reduce((m, p) => Math.hypot(p[0] - q.x, p[1] - q.z) < Math.hypot(m[0] - q.x, m[1] - q.z) ? p : m); if (clear([q.x, q.z], [q.x + (c[0] - q.x) * .9, q.z + (c[1] - q.z) * .9])) span(q.x, 7.75, q.z, c[0], b.h - .4, c[1], 0, .5); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); this.scene.add(new T.LineSegments(g, this.mat.wire));
    this.towers = new Herd(this.scene, { models: [[tower(30, 3.4), tower(10, .5)]], items: [big, small].flatMap((l, k) => l.map(p => ({ k, x: p[0], z: p[1], m: M(p[0], hillAt(p[0], p[1]), p[1], 1, 1, 1, p[2]) }))), mat: this.mat.kerb, size: 18, mirror: false });
  }

  // ---------- site fence around the open neighbourhoods ----------
  border() {
    // walls of stone and of plaster with a belt of tiles, hedges, rails with climbers, reeds at the water; it changes every sixty metres or so. Poplars and billboards stand behind it
    const f = new Buf(), p = new Buf(), s = new Buf(), red = rgb('#c23a2e'), white = rgb('#f2f0ea'), grey = rgb('#8d9297'), pier = rgb('#d9cfba'), E = X.EDGE, water = W.streams.flatMap(r => r.p), R = W.beyond.houses;
    const KIND = [[E.rubble, 1.45], [E.white, 1.6], [E.hedge, 1.75], [E.rubble, 1.45], [E.rail, 1.9], [E.white, 1.6], [E.hedge, 1.75]]; let run = 0, last = null, was = -1, n = 0;
    for (const [ax, az, bx, bz] of W.border) {
      const x = (ax + bx) / 2, z = (az + bz) / 2, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; if (!last || Math.hypot(last[0] - ax, last[1] - az) > .5) run = 0; last = [bx, bz]; if (buildingAt(x, z) || L < .05) continue;
      const wet = water.some(q => Math.hypot(q[0] - x, q[1] - z) < 22), cell = Math.floor(hash(Math.floor(x / 62), Math.floor(z / 62) + 9) * 7), [k, h] = wet ? [E.reed, 2.5] : KIND[cell], r0 = run / 12, r1 = (run + L) / 12; run += L; n++; this.strip(f, [ax, az], [bx, bz], 0, h, k, r0, r1);
      if (k === E.hedge) { const d = .32; this.strip(f, [ax - uz * d, az + ux * d], [bx - uz * d, bz + ux * d], 0, h * .97, k, r0 + .37, r1 + .37); } if (k !== was) { if (!wet) { p.box(ax, 0, 1.95, az, .2, .2, Math.atan2(-uz, ux), pier); p.box(ax, 1.95, 2.05, az, .26, .26, Math.atan2(-uz, ux), rgb('#b9674a')); } was = k; }
      if (k === E.white && hash(n >> 2, 31) < .5 || k === E.rubble && hash(n >> 2, 32) < .3) for (const g of [1, -1]) { const d = .06 * g, A = [ax - uz * d, az + ux * d], B = [bx - uz * d, bz + ux * d]; this.strip(f, A, B, .55, h + .12, E.hang, r0, r1); }
      // behind it: the side without open ground
      const side = [1, -1].find(g => !openAt(x - uz * g * 4, z + ux * g * 4)), free = (a, b) => !openAt(a, b) && !buildingAt(a, b) && !asphaltAt(a, b); if (!side) continue; const nx = -uz * side, nz = ux * side;
      if (n % 4 === 0) { const d = 22 + hash(n, 5) * 130, l = 26, t = (hash(n, 6) - .5) * .5, c = Math.cos(t), q = Math.sin(t), vx = ux * c - uz * q, vz = ux * q + uz * c, at = e => [x + nx * d + vx * e * l, z + nz * d + vz * e * l]; if (![-1, -.75, -.5, -.25, 0, .25, .5, .75, 1].some(e => { const o = at(e); return !free(...o) || R.some(y => Math.hypot(y.x - o[0], y.z - o[1]) < 16 + y.w); })) { const u = hash(n, 8); this.strip(f, at(-1), at(1), 0, 13, E.poplar, u, u + .5); } }
      if (n % 29 === 20) { const d = 5, o = e => [x + nx * d + ux * e, z + nz * d + uz * e], [A, B] = side > 0 ? [o(3), o(-3)] : [o(-3), o(3)], u = Math.floor(hash(n, 12) * 4) / 4; if (free(...A) && free(...B) && free(...o(0))) { const v = [1 - (E.ads + 1) / 8 + .004, 1 - E.ads / 8 - .004]; f.quad([A[0], 2.6, A[1]], [B[0], 2.6, B[1]], [B[0], 5.6, B[1]], [A[0], 5.6, A[1]], [1, 1, 1], [u + .002, v[0], u + .248, v[0], u + .248, v[1], u + .002, v[1]]); const m = o(0), w = Math.atan2(-uz, ux); p.box(m[0] + nx * .12, 2.5, 5.7, m[1] + nz * .12, 3.1, .08, w, grey, true); for (const e of [-2, 2]) { const q = o(e); p.box(q[0] + nx * .2, 0, 2.6, q[1] + nz * .2, .09, .09, w, grey); } } }
    }
    const used = []; for (const g of W.gates) {
      if (used.some(q => Math.hypot(q.x - g.x, q.z - g.z) < 9)) continue; used.push(g); const a = Math.atan2(-g.dz, g.dx) + Math.PI / 2, rx = -g.dz, rz = g.dx, w = Math.min(g.w / 2, 6), px = g.x - g.dx * 1.5, pz = g.z - g.dz * 1.5;
      for (let o = -w + 1; o <= w - .9; o += 2) { for (let k = 0; k < 4; k++) p.box(px + rx * (o - .68 + k * .45), .62, .92, pz + rz * (o - .68 + k * .45), .225, .05, a, k % 2 ? white : red); for (const e of [-.8, .8]) p.box(px + rx * (o + e), 0, .95, pz + rz * (o + e), .05, .2, a, grey); }
      const at = (o, y, d) => [g.x - g.dx * d + rx * o, y, g.z - g.dz * d + rz * o]; s.quad(at(-2.3, 2.3, .25), at(2.3, 2.3, .25), at(2.3, 3.5, .25), at(-2.3, 3.5, .25), white); p.quad(at(2.3, 2.3, .2), at(-2.3, 2.3, .2), at(-2.3, 3.5, .2), at(2.3, 3.5, .2), grey);
      for (const o of [-2, 2]) { const q = at(o, 0, .1); p.box(q[0], 0, 3.5, q[2], .06, .06, a, grey); }
    }
    this.mat.sign = new T.MeshLambertMaterial({ vertexColors: true, map: X.soon() }); this.mat.sign.defines = { PACKED: '1.' }; this.add(f, 'edge', 32, 840); this.add(p, 'plain', 32, 400); this.add(s, 'sign', 32);
  }

  // a piece of a strip of the picture with edges (EDGE), seen from both sides; what grows is lit from above
  strip(b, p, q, y0, y1, k, u0, u1) {
    const v0 = 1 - (k + 1) / 8 + .003, v1 = 1 - k / 8 - .003, L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, wall = k < 2, nx = -(q[1] - p[1]) / L, nz = (q[0] - p[0]) / L;
    for (const g of [1, -1]) { const [a, c, s, t] = g > 0 ? [p, q, u0, u1] : [q, p, u1, u0], N = wall ? [nx * g, 0, nz * g] : [nx * g * .45, .89, nz * g * .45], lo = wall ? [1, 1, 1] : [.72, .72, .72], hi = [1, 1, 1], m = b.v(a[0], y0, a[1], ...N, s, v0, lo); b.v(c[0], y0, c[1], ...N, t, v0, lo); b.v(c[0], y1, c[1], ...N, t, v1, hi); b.v(a[0], y1, a[1], ...N, s, v1, hi); b.i.push(m, m + 1, m + 2, m, m + 2, m + 3); }
  }

  // What is seen over the fence: a row of plain houses that never changes, in one piece. The closed neighbourhoods themselves are not loaded
  beyond() {
    const f = new Buf(), p = new Buf(), roof = ['#b9b4aa', '#c27a5a', '#a9a59b', '#b0705a'].map(rgb);
    W.beyond.houses.forEach((q, i) => { const co = Math.cos(q.a), s = Math.sin(q.a), b = { p: [[-q.w, -q.d], [q.w, -q.d], [q.w, q.d], [-q.w, q.d]].map(([u, v]) => [q.x + co * u - s * v, q.z - (s * u + co * v)]) }, r = hash(i, 77), pair = q.h > 9.5 ? PAIR[Math.floor(r * PAIR.length)][0] : TINT[Math.floor(r * TINT.length)]; this.wall(f, b, 0, q.h, 6.6, rgb(pair), Math.max(1, Math.round((q.h - .5) / 3.1))); this.poly(p, [b.p], q.h, roof[i % 4], 4); });
    this.add(f, 'flat', 32, Infinity); this.add(p, 'plain', 32, Infinity);
  }

  // ---------- trees ----------
  treeKinds() {
    // A crown is a dark core with leaf pictures around it. Their normals point away from the middle, so the crown is lit like a ball.
    const bark = rgb('#7a6650'), core = new T.IcosahedronGeometry(1, 1), rough = new T.IcosahedronGeometry(1, 0), lump = new T.OctahedronGeometry(1, 0), mk = f => { const b = new Buf(); f(b); return b.build(); };
    const pic = k => { const u = (k % 4) / 4, v = k < 4 ? 0 : .5; return [u + .004, v + .008, u + .246, v + .008, u + .246, v + .492, u + .004, v + .492]; };
    // a trunk that leans and bends a little; patch: second colour of a flaking bark; lime: painted white to this height, as the town does along its streets
    const stem = (b, r, h, lean = 0, c = bark, o = {}) => { const n = thin < .2 ? 4 : 7, m = thin === 1 ? 4 : 1, X = y => lean * h * (Math.max(0, y / h) ** 1.6), g = new T.CylinderGeometry(r * .62, r, h, n, m, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + h / 2; p.setXYZ(i, p.getX(i) + X(y), y, p.getZ(i)); }
      b.geo(g, M(0, 0, 0), o.patch && thin === 1 ? (x, y, z) => hash(Math.round(x * 90) + Math.round(y * 7), Math.round(z * 90)) > .52 ? rgb(o.patch) : c : c); if (thin > .2) b.geo(new T.ConeGeometry(r * 1.7, .5, 7, 1, true), M(0, .25, 0), shade(c, .8)); if (o.lime && thin > .2) b.geo(new T.CylinderGeometry(r * .99, r * 1.1, o.lime, n, 1, true), M(X(o.lime) * .3, o.lime / 2, 0), rgb('#d9d6c9')); };
    // boughs from the fork to the middle of each cloud of leaves, seen through the gaps
    const boughs = (b, y, list, r, c = bark, x = 0) => list.slice(0, thin < .5 ? 2 : 9).forEach((q, i) => limb(b, [x, y + (i % 3) * .25, 0], [q[0] * 1.14, q[1] + q[4] * .2, q[2] * 1.14], r * (.75 + .25 * (i % 2)), c));
    const limb = (b, p, q, r, c = bark) => { if (thin < .2) return; const a = new T.Vector3(...p), d = new T.Vector3(...q).sub(a), L = d.length(); b.geo(new T.CylinderGeometry(r * .5, r, L, 5, 1, true), new T.Matrix4().compose(a.addScaledVector(d, .5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), new T.Vector3(1, 1, 1)), c); };
    const crown = (b, list, hex, kind, o = {}) => {
      const own = kind === Lf.flower || kind === Lf.fruit, c = own ? [.8, .8, .8] : rgb(hex), warm = own ? [1, 1, .92] : rgb(o.warm || '#a9bd55'), y0 = Math.min(...list.map(q => q[1] - q[4])), y1 = Math.max(...list.map(q => q[1] + q[4])), mid = list.reduce((a, q) => [a[0] + q[0] / list.length, a[1] + q[1] / list.length, a[2] + q[2] / list.length], [0, 0, 0]), uv = pic(kind); let id = 0; if (list.length > 4) list = list.map(([x, y, z, r, h = r]) => [x * 1.14, y, z * 1.14, r, h]);
      // beyond 250 metres a tree is a few dots high: two or three large clouds in the same outline and shade
      if (thin < .1 && list.length > 2) { const l = [...list].sort((p, q) => p[1] - q[1]), n = list.length > 5 ? 3 : 2, out = []; for (let i = 0; i < n; i++) { const g = l.slice(Math.floor(i * l.length / n), Math.floor((i + 1) * l.length / n)), lo = m => Math.min(...g.map(q => q[m] - (m === 1 ? q[4] ?? q[3] : q[3]))), hi = m => Math.max(...g.map(q => q[m] + (m === 1 ? q[4] ?? q[3] : q[3]))), a = [0, 1, 2].map(lo), e = [0, 1, 2].map(hi); out.push([(a[0] + e[0]) / 2, (a[1] + e[1]) / 2, (a[2] + e[2]) / 2, (e[0] - a[0] + e[2] - a[2]) / 4 * .92, (e[1] - a[1]) / 2 * .92]); } list = out; }
      for (const [x, y, z, r, h = r] of list) {
        const many = list.length > 4; b.geo(many && thin < .5 ? lump : thin < .5 || many ? rough : core, M(x, y, z, ...[r, h, r].map(q => q * (many ? (thin < .2 ? 1.08 : thin < 1 ? .88 : .57) : thin < .2 ? .92 : .74)), id), shade(rgb(hex), thin < .2 ? .78 : own ? .66 : thin < 1 ? .72 : .58)); const n = thin < .1 ? 3 : Math.max(thin < .2 ? (many ? 3 : 5) : 6, Math.round((o.n || 30) * thin));
        for (let i = 0; i < n; i++) {
          const k = id++, v = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - v * v), a = i * 2.39996 + x * 3, d = [Math.cos(a) * q, v, Math.sin(a) * q], s = r * (o.s || .62) * (.82 + hash(k, 5) * .4) * (thin < .2 ? 2.05 : thin < 1 ? 1.55 : 1), p = [x + d[0] * r * .86, y + d[1] * h * .86, z + d[2] * r * .86];
          // a slanted square that looks outwards, turned at random
          const t = hash(k, 6) * 6.283, e = new T.Vector3(d[0] + (hash(k, 7) - .5) * .9, d[1] + (hash(k, 8) - .5) * .9, d[2] + (hash(k, 9) - .5) * .9).normalize(), A = new T.Vector3(-e.z, .001, e.x).normalize(), B = new T.Vector3().crossVectors(e, A), ca = Math.cos(t) * s, sa = Math.sin(t) * s;
          const f = Math.max(0, Math.min(1, (p[1] - y0) / (y1 - y0))), g = (thin < 1 ? .7 + .36 * f : .64 + .42 * f) * (.9 + hash(k, 3) * .2) * (thin < 1 ? .96 + .1 * v : .92 + .16 * v), w = f * f * .42, l = [0, 1, 2].map(m => (c[m] * (1 - w) + warm[m] * w) * g), N = new T.Vector3(p[0] - mid[0], (p[1] - mid[1]) * 1.1 + r * .35, p[2] - mid[2]).normalize().multiplyScalar(.75).addScaledVector(new T.Vector3(...d), .6).normalize(), m0 = b.p.length / 3;
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i2, j2], m) => { const X = i2 * ca - j2 * sa, Y = i2 * sa + j2 * ca; b.v(p[0] + A.x * X + B.x * Y, p[1] + A.y * X + B.y * Y, p[2] + A.z * X + B.z * Y, N.x, N.y, N.z, uv[m * 2], uv[m * 2 + 1], l); }); b.i.push(m0, m0 + 1, m0 + 2, m0, m0 + 2, m0 + 3);
        }
      }
    };
    let thin = 1; const Lf = X.LEAF, all = () => [
      // mulberry: a short trunk, a wide crown of separate clouds
      mk(b => { const l = [[.2, 4.5, .9, 1.35, 1], [1.5, 4.9, -.2, 1.25, .95], [-1.3, 4.6, .2, 1.3, .95], [-.2, 4.9, -1.35, 1.25, .95], [.75, 6.1, .5, 1.15, .9], [-.75, 6.0, -.3, 1.2, .95], [.15, 6.95, -.1, .9, .7]]; stem(b, .24, 2.7, .05); boughs(b, 2.35, l, .12, bark, .12); crown(b, l, '#5f8f35', Lf.broad, { n: 19, s: .72 }); }),
      mk(b => { const h = 7; for (let i = 0; i < 7; i++) b.geo(new T.CylinderGeometry(.19, .26, 1.02, 7, 1, true), M(Math.sin(i * .35) * .12, i + .5, 0), rgb(i % 2 ? '#93795a' : '#846b4e')); b.geo(core, M(.1, h, 0, .42, .5, .42), rgb('#7b6a3c')); const uv = pic(Lf.palm), n = Math.round(22 * (thin < 1 ? .6 : 1)), S = thin < .2 ? 2 : 3;
        // fronds: a rib that bends down, the leaflets hang from it to both sides like a roof
        for (let i = 0; i < n; i++) { const a = i * 2.4, up = 1.05 - 1.5 * i / n, R = 3.1 - .5 * (i / n), ca = Math.cos(a), sa = Math.sin(a), wd = .6 * (thin < 1 ? 1.3 : 1), P = t => [.1 + ca * R * t * Math.cos(up * .6), h + .3 + Math.sin(up) * R * t - 1.45 * t * t, sa * R * t * Math.cos(up * .6)], c = shade(rgb(up > .1 ? '#6f9a3f' : up > -.25 ? '#557d35' : '#a08c52'), .9 + hash(i, 2) * .25), vm = (uv[1] + uv[5]) / 2;
          for (const s of [-1, 1]) { const m0 = b.p.length / 3; for (let j = 0; j <= S; j++) { const p = P(j / S), u = uv[0] + j / S * .242, l = shade(c, .8 + .3 * j / S); b.v(p[0], p[1], p[2], ca * .35, .9, sa * .35, u, vm, l); b.v(p[0] + sa * wd * s, p[1] - .24, p[2] - ca * wd * s, ca * .3 + sa * s * .45, .8, sa * .3 - ca * s * .45, u, s > 0 ? uv[1] : uv[5], l); } for (let j = 0; j < S; j++) { const q = m0 + j * 2; b.i.push(q, q + 1, q + 3, q, q + 3, q + 2); } } } }),
      // bitter orange of the streets: low dense crown, lime on the trunk
      mk(b => { const l = [[.1, 2.0, .55, .8, .65], [.65, 2.25, -.25, .78, .66], [-.62, 2.15, -.1, .8, .66], [0, 2.3, -.68, .7, .6], [.1, 2.95, .05, .82, .66]]; stem(b, .13, 1.5, .03, bark, { lime: 1 }); boughs(b, 1.3, l, .06); crown(b, l, '#3f7a2c', Lf.fruit, { n: 20, s: .76, warm: '#86a83c' }); }),
      // red pine: flat clouds of needles on a bare upper trunk
      mk(b => { const c = rgb('#8a5d42'), l = [[.9, 3.1, .3, 1.2, .5], [-.8, 3.7, .5, 1.15, .5], [.1, 4.3, -.9, 1.1, .5], [.6, 5.2, .4, 1.05, .5], [-.5, 5.9, -.1, .95, .48], [.15, 6.9, .1, .8, .55], [.1, 7.7, 0, .45, .5]]; stem(b, .2, 7.5, .03, c); for (const q of l.slice(0, thin < .5 ? 2 : 6)) limb(b, [q[0] * .12, q[1] - .5, q[2] * .12], [q[0], q[1], q[2]], .07, c); crown(b, l, '#5f8a48', Lf.needle, { n: 17, s: .9, warm: '#93ad58' }); }),
      mk(b => { stem(b, .15, 1); crown(b, [[0, 1.7, 0, .72, 1.1], [0, 3.4, 0, .82, 1.3], [0, 5.2, 0, .68, 1.3], [0, 6.9, 0, .4, 1.1]], '#3f6a38', Lf.needle, { n: 24, s: .8, warm: '#7c9a4a' }); }),
      mk(b => { const c = rgb('#70787c'), bar = (x, y, w, h, d, k) => b.geo(new T.BoxGeometry(w, h, d), M(x, y, 0), k); b.geo(new T.CylinderGeometry(.055, .1, 7.5, 7, 1, true), M(0, 3.75, 0), c); bar(0, 7.48, 2.6, .1, .1, c); for (const s of [-1.2, 1.2]) bar(s, 7.36, .7, .12, .26, rgb('#e8e6da')); }),
      // eucalyptus: a tall pale trunk with peeling bark, airy hanging clouds of grey-green leaves
      mk(b => { const c = rgb('#c3b49a'), l = [[.9, 6.2, .5, 1.1, 1], [-.6, 7.1, -.7, 1.15, 1.05], [1.1, 8.1, -.6, 1.05, 1], [-.5, 8.9, .6, 1.1, 1.05], [.7, 10, .1, 1.05, 1], [.1, 11.2, -.1, .8, .9]]; stem(b, .27, 7.2, .08, c, { patch: '#8f7a60' }); boughs(b, 4.6, l, .12, c, .25); crown(b, l, '#6f8f58', Lf.broad, { n: 17, s: .74, warm: '#aebd7c' }); }),
      ...streetKinds(mk, stem, crown, boughs, Lf, M),
    ];
    this.kinds = all(); thin = .36; this.low = all(); thin = .13; this.mini = all(); thin = .05; this.dot = all();   // fewer and larger leaves far away
    // grass around the camera on everything green
    this.tuft = mk(b => { const uv = pic(Lf.grass), N = [0, 1, 0]; for (let i = 0; i < 3; i++) { const a = i * 1.047, x = Math.cos(a) * .42, z = Math.sin(a) * .42, k = b.p.length / 3, d = [.62, .62, .62], t = [1.1, 1.1, 1.0]; [[-x, 0, -z, d], [x, 0, z, d], [x, .5, z, t], [-x, .5, -z, t]].forEach((p, m) => b.v(p[0], p[1], p[2], ...N, uv[m * 2], uv[m * 2 + 1], p[3])); b.i.push(k, k + 1, k + 2, k, k + 2, k + 3); } });
    this.bloom = mk(b => { const uv = pic(Lf.flower), N = [0, 1, 0]; for (let i = 0; i < 3; i++) { const a = i * 1.047 + .5, x = Math.cos(a) * .5, z = Math.sin(a) * .5, k = b.p.length / 3, d = [1.05, 1.05, 1.05], t = [1.3, 1.3, 1.3]; [[-x, 0, -z, d], [x, 0, z, d], [x, .62, z, t], [-x, .62, -z, t]].forEach((p, m) => b.v(p[0], p[1], p[2], ...N, uv[m * 2], uv[m * 2 + 1], p[3])); b.i.push(k, k + 1, k + 2, k, k + 2, k + 3); } });
    const G = 40; this.gcells = new Map(); const add = (rings, dense, color) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of rings[0]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } for (let i = Math.floor(x0 / G); i <= x1 / G; i++) for (let j = Math.floor(z0 / G); j <= z1 / G; j++) { const k = i + ',' + j; let l = this.gcells.get(k); if (!l) this.gcells.set(k, l = []); l.i = i; l.j = j; l.push({ rings, dense, color, b: [x0, z0, x1, z1] }); } };
    for (const m of W.medians) add([m.p], .75, '#7fa645'); for (const y of W.yards) add([y.p], .95, '#83a24c'); W.blocks.forEach(q => { if (q.k !== 2) add(q.rings, q.k ? 1.9 : 1.25, q.k ? '#a9a25c' : '#88a550'); }); for (const q of W.areas || []) if (q.k === 'yard') add(q.rings || [q.p], 2.3, '');
  }
  // planted a few rows at a time: a yield ends the work of this frame
  *grassCell(l) {
    let end = performance.now() + 1.2;
    const G = 40, X0 = l.i * G, Z0 = l.j * G, pts = [], c = new T.Color(), inside = (r, x, z) => { let o = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if (a[1] > z !== b[1] > z && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) o = !o; } return o; };
    const stone = [...W.plan.drive, ...W.blocks.filter(q => q.k === 2).map(q => q.rings[0])].filter(r => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of r) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } return x1 > X0 - 1 && x0 < X0 + G + 1 && z1 > Z0 - 1 && z0 < Z0 + G + 1; }), paved = (x, z) => stone.some(r => inside(r, x, z) || inside(r, x + .8, z) || inside(r, x - .8, z) || inside(r, x, z + .8) || inside(r, x, z - .8));   // the paving is painted a little over the lawn, see ground()
    for (const q of l) { const x1 = Math.min(X0 + G, q.b[2]), z1 = Math.min(Z0 + G, q.b[3]), s = q.dense; for (let x = Math.max(X0, Math.ceil(q.b[0] / s) * s); x < x1; x += s) { if (performance.now() > end) { yield; end = performance.now() + 1.2; } for (let z = Math.max(Z0, Math.ceil(q.b[1] / s) * s); z < z1; z += s) { const h = hash(x * 20, z * 20), px = x + (h - .5) * s, pz = z + (hash(z * 20, x * 20) - .5) * s; if (h > .8 || !inside(q.rings[0], px, pz) || q.rings.slice(1).some(r => inside(r, px, pz)) || buildingAt(px, pz) || onClinic(this, px, pz) || s !== .75 && (paved(px, pz) || [[2.1, 0], [-2.1, 0], [0, 2.1], [0, -2.1], [0, 0]].some(o => groundAt(px + o[0], pz + o[1], 1).road))) continue; if (s === 2.3 && l.some(o => o !== q && inside(o.rings[0], px, pz))) continue; if (s > 1.8) {   // open ground: fresh weeds, straw, poppies, daisies and mustard in patches, with bare earth between
            const u = hash(Math.floor((px + Math.sin(pz * .21) * 4) / 8), Math.floor((pz + Math.sin(px * .17) * 4) / 8) + 7), v = hash(Math.floor(px / 3.5), Math.floor(pz / 3.5) + 3); if (u < .3 && h > .2) continue; pts.push([px, pz, h, u < .3 ? '#b9ae6c' : u < .55 ? '#8fa64a' : u < .72 ? '#c9b672' : '#98a352', false, u > .72 && v < .55 ? u < .86 ? '#d8321f' : u < .93 ? '#f2e9cf' : '#ecc02c' : '', u > .3 ? u > .55 && u < .72 ? 1.55 : 1.15 : .9]); continue; }
          pts.push([px, pz, h, q.color, s === .75 && hash(Math.floor(px / 22), Math.floor(pz / 22)) < .42 && hash(Math.floor(px / 3.2), Math.floor(pz / 3.2)) < .6]); } } }
    return pts.map(p => { const s = (.55 + p[2] * .55) * (p[6] || 1); if (p[5]) return { k: 1, x: p[0], z: p[1], m: M(p[0], -.06, p[1], s * .8, s * .72, s * .8, p[2] * 40), c: c.set(p[5]).clone() }; if (p[4]) return { k: 1, x: p[0], z: p[1], m: M(p[0], -.03, p[1], s, s * .95, s, p[2] * 40), c: c.set(BLOOM[Math.floor(hash(Math.floor(p[0] / 22), Math.floor(p[1] / 22) + 5) * 4)]).clone() }; return { x: p[0], z: p[1], m: M(p[0], 0, p[1], s, s * (.7 + p[2] * .5), s, p[2] * 40), c: c.set(p[3]).multiplyScalar(.8 + p[2] * .42).clone() }; });
  }
  sort() {
    const S = 400, C = 200; this.S = S; this.C = C; this.cells = new Map(); 
    for (const b of W.buildings) { const k = Math.floor(b.x / S) + ',' + Math.floor(b.z / S); let l = this.cells.get(k); if (!l) this.cells.set(k, l = []); l.push(b); b.sub = Math.floor((b.x / S - Math.floor(b.x / S)) * N) + N * Math.floor((b.z / S - Math.floor(b.z / S)) * N); }
    for (const l of this.cells.values()) l.sort((a, b) => a.sub - b.sub);
    const all = [], lamps = [], R = [2.2, 1.5, 1.5, 1.7, 1.1, 1, 1.5, 2.4, 1, 1.2, 1];
    W.trees.forEach((t, k0) => t.forEach(p => {
      if (!nearAt(p[0], p[1]) || onClinic(this, p[0], p[1], 1)) return; const h = hash(p[0] * 10, p[1] * 10), k = k0 === 0 && hash(p[1] * 7, p[0] * 3) < .2 ? 6 : k0, post = k === 5 || k > 10, s = post ? 1 : .74 + h * .54, h2 = hash(p[1] * 10, p[0] * 10 + 3), y = hillAt(p[0], p[1]), turn = p[2] !== undefined && post ? p[2] : k === 5 ? 0 : h * 6.28;
      all.push({ k, x: p[0], z: p[1], m: M(p[0], y, p[1], s, s * (post ? 1 : .84 + h2 * .42), s * (post ? 1 : 1.1 - h2 * .2), turn), c: post ? WHITE : new T.Color().setRGB(.84 + hash(h * 1e4, 1) * .5, .88 + hash(h * 1e4, 2) * .26, .62 + hash(h * 1e4, 3) * .5), b: !post && y < .1 ? M(p[0], .035, p[1], R[k], 1, R[k]) : null }); if (k === 5 || k === 11) lamps.push([k, p[0], p[1], p[2]]);
    }));
    this.trees = new Herd(this.scene, { models: [this.kinds, this.low, this.mini, this.dot], shade: 2, items: all, mat: this.mat.tree, cells: 4, defines: { HERD_TINT: '', KINDS: this.kinds.length, GIVE: `vec2[${this.kinds.length}](${this.kinds.map(g => { g.computeBoundingBox(); const b = g.boundingBox; return `vec2(${(Math.min(b.max.x, -b.min.x) * .8).toFixed(2)},${b.max.y.toFixed(2)})`; }).join()})` }, steps: [55, 150, 250], casts: k => k !== 5 && k < 11, size: 6, order: 1 }); this.dots = all.filter(t => t.b).map(t => ({ k: 0, x: t.x, z: t.z, m: t.b }));
    this.tea = new Herd(this.scene, { models: [drinkers()], mat: this.mat.dusk, cells: 4, defines: { HERD_TINT: '', DUSK: '' }, size: 1.6, plants: 6144, cell: S, mirror: false });
    this.grass = new Herd(this.scene, { models: [[this.tuft, this.bloom]], mat: this.mat.tree, cells: 4, defines: { HERD_TINT: '' }, size: .6, plants: 16384, cell: 40, mirror: false, receive: true, order: 1 });
    this.lamps = lamps;
  }

  // ---------- buildings ----------
  wall(buf, b, y0, y1, tw, c, rows) {
    for (let i = 0; i < b.p.length; i++) { if (i === b.blind) continue;
      const p = b.p[i], q = b.p[(i + 1) % b.p.length], L = Math.hypot(p[0] - q[0], p[1] - q[1]), n = Math.round(L / tw), u = n ? [0, n] : [.02, .03];
      buf.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], c, [u[0], 0, u[1], 0, u[1], rows, u[0], rows]);
    }
  }
  // soft dark edge on the ground around a wall
  corner(buf, p, w, dark) {
    let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } const g = s < 0 ? 1 : -1, D = [dark, dark, dark], L = [1, 1, 1];
    const N = p.map((q, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], n = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-(v[1] - u[1]) / l * g, (v[0] - u[0]) / l * g]; }, m = n(a, q), k = n(q, c), x = m[0] + k[0], z = m[1] + k[1], l = Math.max(.7, (x * x + z * z) / 2); return [x / l * w, z / l * w]; });
    for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length, a = p[i], b = p[j]; buf.quad([a[0], .03, a[1]], [a[0] + N[i][0], .03, a[1] + N[i][1]], [b[0] + N[j][0], .03, b[1] + N[j][1]], [b[0], .03, b[1]], [D, L, L, D]); }
  }
  block(list, into) {
    const B = into || { sub: [] }, P = B.plain ||= new Buf(); let F = null, A = null; if (!into) for (const k of SOLID) B[k] ||= new Buf();
    const roofC = rgb('#b9b4aa'), W2 = rgb('#f3f1ec');
    for (const b of list) {
      const q = B.sub[b.sub] ||= { fine: new Buf(), doors: new Buf(), ao: new Buf(), dusk: [], from: SOLID.map(k => B[k].size) }; F = q.fine; A = q.ao; this.sitters = q.dusk; B.last = b.sub;
      const rich = !this.route || this.route.has(Math.floor(b.x / 60) * 4096 + Math.floor(b.z / 60)), r = hash(b.id, 1), r2 = hash(b.id, 2), pair = b.look || (b.h > 9.5 ? PAIR[Math.floor(r * PAIR.length)] : null), c = rgb(pair?.[0] || TINT[Math.floor(r * TINT.length)]), bal = rgb(pair?.[1] || '#f3f1ec'), y = hillAt(b.x, b.z), top = y + b.h;
      if (nearAt(b.x, b.z) && y < 1) this.corner(A, b.p, 1.7, b.k === 'roof' ? .8 : .5);
      const roof = (k = roofC) => this.poly(P, [b.p], top, k, 4);
      const e = b.p[0], f = b.p[1], ang = b.rect ? b.rect.a : Math.atan2(-(f[1] - e[1]), f[0] - e[0]);
      if (b.k === 'mosque') { this.mosque(B, F, b, y); continue; }
      if (!nearAt(b.x, b.z)) { const g = rgb(r < .5 ? '#c6c3bb' : '#bcbab4'); this.wall(P, b, y, top, 9, g, 1); this.poly(P, [b.p], top, shade(g, .93), 4); continue; } // closed neighbourhood: a plain mass
      if (b.fuel) { this.station(P, F, b, c, bal); continue; }
      if (b.k === 'roof') { P.box(b.x, 4.6, 5.2, b.z, 1, 1, ang, W2); this.poly(P, [b.p], 5.2, W2, 4); this.poly(P, [b.p.slice().reverse()], 5.2, W2, 4); this.wall(P, b, 4.6, 5.2, 9, rgb('#b5433a'), 1); P.box(b.x, 0, 4.6, b.z, .25, .25, ang, W2); continue; }
      if (b.k === 'shed' || b.k === 'industrial') {
        const k = b.look ? c : rgb(['#d9dcdb', '#b9c7cf', '#d8cdb8', '#c6cfc4'][Math.floor(r * 4)]); this.wall(B.metal, b, y, top, 4, k, 1);
        if (b.rect) this.gable(B.metal, b.rect, top, 2.2, shade(k, .85)); else roof(rgb('#a7aaa8')); this.hall(P, F, b, y, top, k); continue;
      }
      if (b.k === 'greenhouse') { this.wall(P, b, y, top, 4, rgb('#dfe9e6'), 1); roof(rgb('#e9f1ee')); continue; }
      const fl = Math.max(1, b.fl || Math.round((b.h - .5) / 3.1)), big = fl > 2;
      const wc = !b.site && (b.k === 'school' || b.k === 'hospital') ? rgb(r < .5 ? '#f0dcb0' : '#f4f1ea') : c, r3 = hash(b.id, 31), two = big && r3 < .7, y1 = y + b.h / fl;
      if (two) this.wall(B.flat, b, y, y1, 6.6, wc.map((v, i) => (v * .6 + bal[i] * .4) * (r3 < .35 ? .8 : .95)), 1);
      this.wall(big ? B.flat : B.house, b, two ? y1 : y, top, big ? 6.6 : 3.3, wc, two ? fl - 1 : fl);
      if (b.blind !== undefined) this.blind(B.flat, b, y, top, wc, fl);
      if (!b.site && b.k !== 'station') this.entrance(P, F, b, y, fl, bal, c);
      if (b.rect && fl < 3 && r2 < .42 && !b.look) { this.hip(B.tile, P, b.rect, top); continue; }
      const tiled = b.rect && fl > 2 && r2 < .38 && !b.site && b.k !== 'school' && b.k !== 'hospital' && b.k !== 'station';
      if (tiled) this.hip(B.tile, P, b.rect, top, .3, TILE[Math.floor(r3 * TILE.length)]); else roof(r2 > .8 ? rgb('#a9776a') : roofC);
      if (fl > 2 && b.k !== 'school' && b.k !== 'hospital' && b.k !== 'station') this.balconies(P, F, b, y, fl, bal, c, rich && B.flat, q.doors);
      if (tiled) continue;
      // parapet, and the solar water heater found on almost every roof in Çukurova
      const cx = b.x, cz = b.z;
      if (b.rect) {
        const { w, d, a } = b.rect, co = Math.cos(a), si = Math.sin(a), at = (u, v) => [cx + co * u - si * v, cz - (si * u + co * v)];
        for (const [u, v, hw, hd] of [[0, d - .1, w, .1], [0, -d + .1, w, .1], [w - .1, 0, .1, d], [-w + .1, 0, .1, d]]) { const q = at(u, v); F.box(q[0], top, top + .55, q[1], hw, hd, a, shade(c, .97)); }
        { const e = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => at(u, v)); for (let i = 0; i < 4; i++) { const m = e[i], n = e[(i + 1) % 4]; P.quad([m[0], top, m[1]], [n[0], top, n[1]], [n[0], top + .55, n[1]], [m[0], top + .55, m[1]], shade(c, .97)); } }
        if (fl > 2) { const q = at(w * .3, -d * .2); P.box(q[0], top, top + 2.3, q[1], 1.5, 1.8, a, shade(c, .92)); }
        if (r2 > .5) this.solar(P, F, ...at(-w * .35, 0), top);
        if (big && rich) this.roofing(F, b, at, w, d, a, top);
      } else if (r2 > .5 && b.k !== 'station') this.solar(P, F, cx, cz, top);
    }
    return B;
  }
  // the walls of a house with their outward side, the one towards the nearest street first; walls that stand against a neighbour are left out
  fronts(b) {
    let s = 0; const n = b.p.length, out = []; b.p.forEach((a, i) => { const q = b.p[(i + 1) % n]; s += a[0] * q[1] - q[0] * a[1]; }); const g = s < 0 ? 1 : -1;
    b.p.forEach((p, i) => {
      const q = b.p[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 2.4) return; const ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, nx = -uz * g, nz = ux * g, x = (p[0] + q[0]) / 2 + nx * 3, z = (p[1] + q[1]) / 2 + nz * 3; let d = 60;
      for (const e of W.seg.at(x, z)) { const ax = W.nx[e.a], az = W.nz[e.a], dx = W.nx[e.b] - ax, dz = W.nz[e.b] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), ex = ax + dx * t - x, ez = az + dz * t - z; d = Math.min(d, Math.hypot(ex, ez) + (ex * nx + ez * nz < 0 ? 25 : 0)); }
      out.push({ i, p, L, ux, uz, nx, nz, d, a: Math.atan2(-uz * g, ux * g), g });
    });
    return out.sort((m, n) => m.d - n.d);
  }
  // free: nothing built in front of this place on the wall, and no shop there
  free(e, s, w) {
    const x = e.p[0] + e.ux * s, z = e.p[1] + e.uz * s; if (buildingAt(x + e.nx * 1.3, z + e.nz * 1.3)) return false;
    return !this.shopBy(x, z, w);
  }
  // is there a shop front at this place on a wall?
  shopBy(x, z, w) {
    this.shopAt ||= W.shops.reduce((m, q) => { const k = Math.floor((q.a[0] + q.b[0]) / 80) + ',' + Math.floor((q.a[1] + q.b[1]) / 80); (m.get(k) || m.set(k, []).get(k)).push(q); return m; }, new Map());
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of this.shopAt.get((Math.floor(x / 40) + i) + ',' + (Math.floor(z / 40) + j)) || []) { const dx = q.b[0] - q.a[0], dz = q.b[1] - q.a[1], l = Math.hypot(dx, dz), t = ((x - q.a[0]) * dx + (z - q.a[1]) * dz) / l; if (t > -w && t < l + w && Math.abs((x - q.a[0]) * dz - (z - q.a[1]) * dx) / l < .8) return true; }
    return false;
  }
  // a flat picture on a wall: from s - w to s + w along it, o in front of it
  plate(buf, e, s, w, y0, y1, o, col) { const P = (u, y) => [e.p[0] + e.ux * u + e.nx * o, y, e.p[1] + e.uz * u + e.nz * o], a = s - w * e.g, c = s + w * e.g; buf.quad(P(a, y0), P(c, y0), P(c, y1), P(a, y1), col); }
  // an end wall without windows: only plaster, from the part of the picture beside the windows
  blind(buf, b, y0, y1, c, rows) { const n = b.p.length, p = b.p[b.blind], q = b.p[(b.blind + 1) % n], k = shade(c, .97); buf.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], k, [.94, 0, .945, 0, .945, rows, .94, rows]); }
  // stone foot of the house, the street door with its canopy and, in a block of flats, the staircase above it
  entrance(P, F, b, y, fl, bal, c) {
    const E = this.fronts(b), big = fl > 2, h = hash(b.id, 21), foot = shade(rgb(['#9d9488', '#8c8a86', '#a58f7a', '#77736e'][Math.floor(h * 4)]), .95);
    for (const e of E) this.plate(F, e, e.L / 2, e.L / 2 + .05, y, y + .62, .05, foot);
    const tw = big ? 6.6 : 3.3, N = b.p.length, far = b.rect ? [0, 2] : b.p.map((p, i) => [Math.hypot(b.p[(i + 1) % N][0] - p[0], b.p[(i + 1) % N][1] - p[1]), i]).sort((m, n) => n[0] - m[0]).slice(0, 2).map(q => q[1]);
    for (const e of E) {
      if (e.i === b.blind) continue; const n = Math.max(1, Math.round(e.L / tw)), t = e.L / n, w = big ? .95 : .74, from = n > 2 && hash(b.id, 9) >= .5 ? 1 : 0, trays = big && far.includes(e.i) && e.L >= 7 && b.k !== 'school' && b.k !== 'hospital'; let at = null;
      for (let k = 0; k < n && !at; k++) { const i = (k + Math.floor(h * n)) % n, s = (i + (big ? .722 : .5)) * t, open = !trays || i < from || (n > 3 && (i - from) % 2 === 1); if ((open || e === E[E.length - 1] || n < 3) && s > w + .1 && s < e.L - w - .1 && this.free(e, s, w)) at = { s, open }; }
      if (!at) continue;
      const { s, open } = at, H = big ? 2.62 : 2.4, trim = big ? shade(bal, .94) : rgb(['#efeae0', '#d8cdbb', '#b9ae9e'][Math.floor(h * 3)]), leaf = rgb(['#3b2f28', '#2f3b42', '#5a3d2b', '#40463f', '#6b4a33', '#39414a'][Math.floor(hash(b.id, 22) * 6)]), glass = rgb('#9fb6bd'), X = (u, o) => [e.p[0] + e.ux * u + e.nx * o, e.p[1] + e.uz * u + e.nz * o], m = X(s, .05), k = X(s, .5), f = X(s, .3);
      F.box(m[0], y, y + H, m[1], w, .07, e.a, trim); this.plate(F, e, s, w - .16, y + .1, y + H - .2, .15, leaf);
      if (big) { for (const u of [-1, 1]) this.plate(F, e, s + u * (w - .16) * .5, (w - .16) * .36, y + .75, y + H - .36, .18, glass); } else this.plate(F, e, s, .2, y + 1.35, y + 1.95, .18, glass);
      F.box(f[0], y, y + .1, f[1], w + .1, .32, e.a, rgb('#b9b2a6')); F.box(k[0], y + H, y + H + .14, k[1], w + .15, .5, e.a, big ? shade(bal, .8) : trim, true);
      if (big && open) { const top = y + fl * 3.1 + .35; this.plate(P, e, s, .92, y + H + .1, top, .06, bal.map((v, i) => v * .75 + c[i] * .25)); 
        // the stairs: one tall strip of glass in a pale frame, darker towards the foot of each landing, with a parapet on every floor
        const g0 = y + 3.45, g1 = y + (fl - 1) * 3.1 + 2.15, lit = rgb('#c2d7de'), dim = rgb('#7d96a1'); this.plate(F, e, s, .56, g0 - .1, g1 + .1, .08, rgb('#ece8df')); this.plate(F, e, s, .46, g0, g1, .1, [dim, dim, lit, lit]); for (let j = 2; j < fl; j++) this.plate(F, e, s, .56, y + j * 3.1 - .95, y + j * 3.1 + .35, .12, bal); }
      return;
    }
  }
  // a workshop or store: concrete foot, a row of windows under the roof, a rolling gate to the street
  hall(P, F, b, y, top, c) {
    const E = this.fronts(b), dark = rgb('#52626b'), gate = rgb(['#5b7486', '#7c5a48', '#6f7d6a', '#8a8f92'][Math.floor(hash(b.id, 5) * 4)]); let done = false;
    for (const e of E) {
      this.plate(F, e, e.L / 2, e.L / 2 + .06, y, y + .9, .06, rgb('#a9a59c')); this.plate(F, e, e.L / 2, e.L / 2 + .07, top - .42, top + .02, .1, gate); this.plate(F, e, e.L / 2, e.L / 2 + .05, 1.5, 1.95, .05, gate); for (const s of [.12, e.L - .12]) this.plate(F, e, s, .14, y, top, .08, shade(c, .72));
      const n = Math.floor(e.L / 4.5); for (let k = 0; k < n; k++) this.plate(F, e, (k + .5) * e.L / n, 1.35, top - 1.5, top - .55, .07, dark);
      if (done || e.L < 5.5) continue; const w = Math.min(2.1, e.L * .3), H = Math.min(4, top - y - 1.7), s = e.L * .5; if (!this.free(e, s, w)) continue; done = true;
      this.plate(F, e, s, w + .2, y, y + H + .2, .1, rgb('#e7e4dc')); for (let k = 0; k < 6; k++) this.plate(F, e, s, w, y + .05 + k * (H - .05) / 6, y + (k + 1) * (H - .05) / 6, .13, shade(gate, k % 2 ? 1 : .88));
      if (e.L > 9) { const d = s + w + 1.3; this.plate(F, e, d, .5, y, y + 2.1, .1, shade(gate, .7)); }
    }
  }
  // stacks of balconies on the two long walls
  balconies(P, F, b, y, fl, bal, c, win, doors) {
    const kind = hash(b.id, 33), cloth = rgb(AWNING[Math.floor(hash(b.id, 34) * AWNING.length)]);
    const E = b.p.map((p, i) => { const q = b.p[(i + 1) % b.p.length]; return { p, q, L: Math.hypot(q[0] - p[0], q[1] - p[1]) }; }), pick = b.rect ? [E[2], E[0]] : E.slice().sort((m, n) => n.L - m.L).slice(0, 2);
    for (const e of pick) {
      if (e.L < 7) continue; const ux = (e.q[0] - e.p[0]) / e.L, uz = (e.q[1] - e.p[1]) / e.L, n = Math.max(1, Math.round(e.L / 6.6)), a = Math.atan2(-uz, ux), t = e.L / n, dark = shade(c, .8);
      for (let i = n > 2 ? hash(b.id, 9) < .5 ? 0 : 1 : 0; i < n; i += n > 3 ? 2 : 1) { const s = (i + .5) * t, x = e.p[0] + ux * s - uz * .6, z = e.p[1] + uz * s + ux * .6, w = Math.min(1.75, t * .42); for (let k = this.shopBy(e.p[0] + ux * s, e.p[1] + uz * s, w) ? 2 : 1; k < fl; k++) { const h = y + k * 3.1; const q = hash(b.id + k * 7, 35 + i); this.tray(P, F, x, h - .12, h + .92, z, w, a, bal, k < 4, kind < .34, win, q < (kind > .66 ? .5 : .12), q > .84 ? cloth : null, k, q > .7 && q < .84, doors); if (q > (kind > .66 ? .5 : .12) && q < .7 && hash(b.id + k * 5, 61 + i) < .3) this.sitter(x, h + .02, z, a, w, Math.floor(q * 9973)); } this.tray(P, F, x, y + fl * 3.1 - .05, y + fl * 3.1 + .12, z, w, a, dark, true); }
    }
  }
  // petrol station: a canopy on four posts, two islands with pumps, no name on it
  station(P, F, b, c, trim) {
    const { a, at } = b.pumps, ca = Math.cos(a), sa = Math.sin(a), q = (i, u, v) => [at[i][0] + ca * u + sa * v, at[i][1] - sa * u + ca * v], grey = rgb('#c9c6bd'), dark = rgb('#2b3136');
    this.poly(P, [b.p], 5.5, rgb('#dfe3df'), 4); this.poly(P, [b.p.slice().reverse()], 4.7, trim, 4); this.wall(P, b, 4.95, 5.5, 9, c, 1); this.wall(P, b, 4.7, 4.95, 9, trim, 1);
    for (let i = 0; i < 4; i++) {
      const [x, z] = at[i], [px, pz] = q(i, i % 2 ? -1.15 : 1.15, 0); P.box(px, .16, 4.7, pz, .17, .17, a, trim); P.box(px, .16, 1.1, pz, .2, .2, a, c); F.box(x, 0, .16, z, 2.1, .62, a, grey, false);
      P.box(x, .16, 1.75, z, .42, .25, a, trim); P.box(x, 1.75, 2.05, z, .46, .28, a, c);
      for (const g of [-1, 1]) { const [sx, sz] = q(i, 0, g * .255); F.box(sx, 1.22, 1.58, sz, .28, .012, a, dark); for (const u of [-.3, .3]) { const [hx, hz] = q(i, u, g * .29); F.box(hx, .72, 1.08, hz, .05, .05, a, u < 0 ? c : dark); } }
      const [bx, bz] = q(i, i % 2 ? .95 : -.95, 0); F.geo(new T.CylinderGeometry(.19, .17, .55, 9), M(bx, .43, bz), rgb('#3f7f6a'));
    }
  }
  // somebody sits on the balcony in the evening: only what shows above the wall, and a glass of tea on it
  sitter(x, y, z, a, w, n) {
    if (!nearAt(x, z) || this.route && !this.route.has(Math.floor(x / 60) * 4096 + Math.floor(z / 60))) return; const S = this.sitters, c = Math.cos(a), s = Math.sin(a), up = new T.Vector3(0, 1, 0), one = new T.Vector3(1, 1, 1), put = (k, X, Y, Z, r, col) => S.push({ k, x: X, z: Z, m: new T.Matrix4().compose(new T.Vector3(X, Y, Z), new T.Quaternion().setFromAxisAngle(up, r), one), c: new T.Color(...col) }), two = n % 3 === 0 && w > 1.3;
    for (let k = 0; k < (two ? 2 : 1); k++) {
      const m = n + k * 7, u = two ? (k ? .55 : -.55) * w : (m % 11 / 10 - .5) * w, v = -.02, at = (U, V) => [x + c * (u + U) - s * (v + V), z - (s * (u + U) + c * (v + V))], [X, Z] = at(0, 0), coat = rgb(['#b5483d', '#3f6f8f', '#d8c9a8', '#5f7d4c', '#7a5578', '#e6e2d8'][m % 6]), turn = a + (two ? (k ? .5 : -.5) : (m % 5 - 2) * .2);
      put(m % 12, X, y, Z, turn, coat); if (!k) { const [tx, tz] = at(two ? 0 : .3, -.53); put(12, tx, y, tz, a, CAP); }
    }
  }
  // One balcony. Front, door and glazing can be seen from far away; sides, floor and inside only from near.
  // rails: a low wall with a handrail. win: the pictures of windows, for the door and for a glazed balcony (closed). cloth: an awning above it. wash: washing on the line
  tray(P, F, x, y0, y1, z, w, a, col, under, rails, win, closed, cloth, n = 0, wash, doors) {
    const c = Math.cos(a), s = Math.sin(a), at = (u, v, y) => [x + c * u - s * v, y, z - (s * u + c * v)], up = (b, u0, u1, v, p, q, k, t) => b.quad(at(u0, v, p), at(u1, v, p), at(u1, v, q), at(u0, v, q), k, t), side = (b, g, p, q, k, t) => b.quad(at(g * w, -.6 * g, p), at(g * w, .6 * g, p), at(g * w, .6 * g, q), at(g * w, -.6 * g, q), k, t);
    if (under) F.quad(at(-w, .6, y0), at(w, .6, y0), at(w, -.6, y0), at(-w, -.6, y0), shade(col, .7));
    if (!win) { up(P, -w, w, -.6, y0, y1, col); side(F, 1, y0, y1, col); side(F, -1, y0, y1, col); F.quad(at(-w, -.6, y1), at(w, -.6, y1), at(w, .6, y1), at(-w, .6, y1), col); return; }
    const m = rails ? y0 + .5 : y1, k = n % 2 + (n * 3 % 4 > 1 ? 1 : 0), U0 = k % 2 + 2 * Math.floor(hash(x * 9, z * 9 + n) * 30), T4 = [.105 + U0, .315, .355 + U0, .315, .355 + U0, .76, .105 + U0, .76], T5 = T4.map((v, i) => i % 2 ? v : v + 1);
    up(P, -w, w, -.6, y0, m, col); side(F, 1, y0, m, col); side(F, -1, y0, m, shade(col, .94));
    if (closed) { up(win, -w, 0, -.56, m, y0 + 3.1, col, T4); up(win, 0, w, -.56, m, y0 + 3.1, col, T5); side(win, 1, m, y0 + 3.1, col, T4); side(win, -1, m, y0 + 3.1, col, T4); return; }
    up(doors, -.95, .75, .54, y0 + .12, y0 + 2.45, col, T4); F.quad(at(-w, -.6, y0 + .14), at(w, -.6, y0 + .14), at(w, .6, y0 + .14), at(-w, .6, y0 + .14), shade(col, .62));
    F.quad(at(-w, -.66, m + .01), at(w, -.66, m + .01), at(w, -.46, m + .01), at(-w, -.46, m + .01), CAP);
    if (rails) { up(P, -w, w, -.6, y1 - .07, y1, STEEL); for (const u of [-.5, .5]) up(F, u * w - .03, u * w + .03, -.6, m, y1, STEEL); }
    if (cloth) { const p = [at(-w, -.95, y0 + 2.2), at(w, -.95, y0 + 2.2), at(w, .58, y0 + 2.85), at(-w, .58, y0 + 2.85)]; F.quad(...p, cloth); F.quad(p[3], p[2], p[1], p[0], shade(cloth, .7)); up(F, -w, w, -.96, y0 + 1.98, y0 + 2.2, CAP); }
    if (wash) for (let i = 0; i < 4; i++) { const u = -w * .8 + i * w * .42, l = .45 + (i * 7 + n) % 3 * .12; up(F, u, u + w * .32, -.72, y1 - l, y1 - .02, LINEN[(i * 2 + n) % 5]); }
    else if (under && n < 5) { const r = hash(x * 7 + n * 5, z * 7), f = -.67;   // a kilim aired over the rail (three wide diamonds with a dark heart: small light squares looked like a white cross from afar), or peppers and aubergines threaded to dry
      if (r < .09) { const u0 = -w * .6 + r * 9 * w * .7, R = KILIM[Math.floor(r * 1e3) % 2], a = y1 + .03, rect = (d, x, y, Y, c) => F.quad(at(u0 - x, f - d, y), at(u0 + x, f - d, y), at(u0 + x, f - d, Y), at(u0 - x, f - d, Y), c), rhomb = (d, y, x, h, c) => F.quad(at(u0, f - d, y - h), at(u0 + x, f - d, y), at(u0, f - d, y + h), at(u0 - x, f - d, y), c);
        rect(0, .5, a - .96, a, R[0]); rect(.006, .5, a - .96, a - .9, R[1]); rect(.006, .5, a - .07, a - .03, R[1]); for (const k of [0, 1, 2]) { const y = a - .215 - k * .27; rhomb(.006, y, .47, .132, R[1]); rhomb(.012, y, .39, .109, R[2]); rhomb(.018, y, .2, .056, R[3]); } F.quad(at(u0 - .5, f, a), at(u0 + .5, f, a), at(u0 + .5, -.44, a), at(u0 - .5, -.44, a), R[0]); }
      else if (r < .2) for (let i = 0; i < 6; i++) { const u = -w * .75 + i * .17 + (r - .09) * 5 * w, c = PEPPER[(i + (r * 300 | 0)) % 4], l = .17 + (i * 5 + n) % 3 * .025; for (let j = 0; j < 3; j++) { const d = [.032, .058, .04][j], e = [.058, .05, .016][j]; F.quad(at(u - e, f, y1 - .02 - (j + 1) * l), at(u + e, f, y1 - .02 - (j + 1) * l), at(u + d, f, y1 - .02 - j * l), at(u - d, f, y1 - .02 - j * l), shade(c, 1 - j * .12)); } } }
  }
  solar(P, F, x, z, y) { P.box(x, y + 1.25, y + 1.7, z - .8, .75, .24, 0, rgb('#eef0f0')); P.quad([x - .95, y + .15, z + .7], [x + .95, y + .15, z + .7], [x + .95, y + 1.2, z - .5], [x - .95, y + 1.2, z - .5], rgb('#26384d')); P.quad([x + .95, y + .15, z + .68], [x - .95, y + .15, z + .68], [x - .95, y + 1.25, z - .56], [x + .95, y + 1.25, z - .56], rgb('#9aa0a4')); F.box(x, y, y + 1.25, z - .8, .6, .05, 0, rgb('#8a8f92')); }
  gable(buf, r, y, h, c) {
    const { x, z, w, d, a } = r, co = Math.cos(a), s = Math.sin(a), P = (u, v, e) => [x + co * u - s * v, y + e, z - (s * u + co * v)];
    buf.quad(P(-w, -d, 0), P(w, -d, 0), P(w, 0, h), P(-w, 0, h), c, [0, 0, w / 2, 0, w / 2, 1, 0, 1]); buf.quad(P(w, d, 0), P(-w, d, 0), P(-w, 0, h), P(w, 0, h), c, [0, 0, w / 2, 0, w / 2, 1, 0, 1]);
    for (const g of [1, -1]) buf.quad(P(g * w, -g * d, 0), P(g * w, g * d, 0), P(g * w, 0, h), P(g * w, 0, h), c);
  }
  // the places our lines pass: only houses near them get the small things, the others would only fill the memory
  along(points) { const R = this.route = new Set(); for (const q of points) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) R.add((Math.floor(q.x / 60) + i) * 4096 + Math.floor(q.z / 60) + j); }
  // what stands on a flat roof: more heaters, a water tank, chimneys, dishes. Only drawn near.
  roofing(F, b, at, w, d, a, y) {
    const H = k => hash(b.id, 40 + k), n = Math.min(3, 1 + Math.floor(w * d / 60)), W2 = rgb('#eceae4');
    for (let k = 0; k < n; k++) this.solar(F, F, ...at(-w * .75 + 1.5 * (k % 2 ? 1 : 0) + k * w * .32, d * (k % 2 ? .5 : -.5)), y);
    { const q = at(w * .62, d * .35), c = rgb(['#3f78a8', '#d8d8d2', '#aab4ba'][Math.floor(H(1) * 3)]); F.box(q[0], y, y + 1.4, q[1], .6, .6, a, c); }
    for (let k = 0; k < 2; k++) { const q = at(w * (k ? .1 : -.1) + (H(2 + k) - .5) * w, (k ? 1 : -1) * d * .55); F.box(q[0], y, y + 1.3, q[1], .28, .42, a, rgb('#c5a58c')); }
    for (let k = 0; k < 2 + Math.floor(H(4) * 4); k++) { const q = at((H(5 + k) - .5) * 1.7 * w, (H(8 + k) - .5) * 1.5 * d), s = .42, P = (u, v) => [q[0] + u * s, y + 1.05 + v * s, q[1] + .12 - v * .28]; F.box(q[0], y, y + 1, q[1], .03, .03, a, rgb('#8f9496')); F.quad(P(-.9, -.9), P(.9, -.9), P(.9, .9), P(-.9, .9), W2); }
  }
  hip(buf, plain, r, y, steep = .5, tone = '#c9704c') {
    const o = .5, { x, z, a } = r, w = r.w + o, d = r.d + o, co = Math.cos(a), s = Math.sin(a), h = Math.min(w, d) * steep, P = (u, v, e) => [x + co * u - s * v, y + e, z - (s * u + co * v)], c = rgb(tone);
    const k = w > d ? [w - d, 0] : [0, d - w], A = P(-k[0], -k[1], h), B = P(k[0], k[1], h), q = [P(-w, -d, 0), P(w, -d, 0), P(w, d, 0), P(-w, d, 0)], f = (m, n, t, v) => { const L = Math.hypot(m[0] - n[0], m[2] - n[2]) / 2.5; buf.quad(m, n, t, v, c, [0, 0, L, 0, L * .7, 2, L * .3, 2]); };
    if (w > d) { f(q[0], q[1], B, A); f(q[2], q[3], A, B); f(q[1], q[2], B, B); f(q[3], q[0], A, A); } else { f(q[0], q[1], A, A); f(q[1], q[2], B, A); f(q[2], q[3], B, B); f(q[3], q[0], A, B); }
    plain.quad(q[3], q[2], q[1], q[0], rgb('#8e7f6f'));
  }
  // Dome on a drum with windows, a small dome at every corner, a porch with arches in front, and the minaret: base, shaft, balcony with railing and loudspeakers, cone and crescent
  mosque(B, F, b, y) {
    const white = b.name.startsWith('Bahçelievler'), c = rgb(white ? '#f4f1ea' : '#efe8da'), lead = white ? rgb('#eceae4') : rgb('#8fa0a6'), gold = rgb('#d0a53e'), dark = rgb('#3d5563'), P = B.plain, t = y + b.h; this.wall(B.stone, b, y, t, 4, c, 2); this.poly(P, [b.p], t, rgb('#cfc8ba'), 4);
    let m = 1e9; for (let i = 0; i < b.p.length; i++) { const p = b.p[i], q = b.p[(i + 1) % b.p.length], L = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; m = Math.min(m, Math.abs((q[0] - p[0]) * (b.z - p[1]) - (q[1] - p[1]) * (b.x - p[0])) / L || 1e9); }
    const R = Math.max(2.5, Math.min(m * .78, 11)), E = this.fronts(b), a0 = E[0]?.a || 0, cyl = (r0, r1, h, n, x, yy, z, col, B2 = P, open = true) => B2.geo(new T.CylinderGeometry(r0, r1, h, n, 1, open), M(x, yy + h / 2, z, 1, 1, 1, a0), col), dome = (r, x, yy, z, k = .85) => P.geo(new T.SphereGeometry(r, r > 3 ? 24 : 12, r > 3 ? 9 : 5, 0, 6.2832, 0, Math.PI / 2), M(x, yy, z, 1, k, 1), lead);
    // the ball, the stem and the crescent on top
    const alem = (x, yy, z, k) => { F.geo(new T.SphereGeometry(.2, 8, 6), M(x, yy + .2 * k, z, k), gold); F.geo(new T.CylinderGeometry(.05, .07, .9, 6, 1, true), M(x, yy + .7 * k, z, k), gold); F.geo(new T.SphereGeometry(.13, 8, 6), M(x, yy + .78 * k, z, k), gold); F.geo(new T.TorusGeometry(.26, .055, 5, 14, 4.5), new T.Matrix4().compose(new T.Vector3(x, yy + 1.42 * k, z), new T.Quaternion().setFromEuler(new T.Euler(0, a0, Math.PI / 2 + .9)), new T.Vector3(k, k, k)), gold); };
    cyl(R * 1.08, R * 1.14, .5, 24, b.x, t, b.z, shade(c, .93), P, false); cyl(R, R, 2, 24, b.x, t + .4, b.z, c); cyl(R * 1.06, R * 1.02, .3, 24, b.x, t + 2.2, b.z, shade(c, .95), P, false); dome(R * 1.01, b.x, t + 2.5, b.z); alem(b.x, t + 2.45 + R * .86, b.z, 1.5);
    for (let k = 0; k < 12; k++) { const a = k * .5236 + a0, x = b.x + Math.sin(a) * (R + .03), z = b.z + Math.cos(a) * (R + .03); F.box(x, t + .85, t + 1.75, z, .34, .05, a, dark); F.geo(new T.CircleGeometry(.34, 8, 0, Math.PI), M(x + Math.sin(a) * .05, t + 1.75, z + Math.cos(a) * .05, 1, 1, 1, a), dark); }
    if (b.p.length === 4) for (const p of b.p) { const r = Math.min(2.1, R * .26), x = p[0] + (b.x - p[0]) * .2, z = p[1] + (b.z - p[1]) * .2; if (Math.hypot(x - b.x, z - b.z) < R * 1.1 + r || p === b.p[0]) continue; cyl(r, r, .7, 12, x, t, z, c); dome(r * 1.04, x, t + .7, z); alem(x, t + .65 + r * .88, z, .6); }
    // the porch: arches on slim columns, a small dome over every bay, the door with its tiles behind it
    const e = E[0]; if (e && e.L > 9) {
      const n = e.L > 16 ? 3 : 1, w = n * 3.1, s0 = e.L / 2, at = (u, o) => [e.p[0] + e.ux * (s0 + u) + e.nx * o, e.p[1] + e.uz * (s0 + u) + e.nz * o], [dx, dz] = at(0, .06); F.box(dx, y, y + 2.6, dz, 1, .05, e.a, rgb('#6b4428')); F.box(dx, y + 2.6, y + 3.15, dz, 1.15, .06, e.a, rgb('#2f7f8f')); for (const u of [-.5, .5]) { const [kx, kz] = at(u, .13); F.box(kx, y + .25, y + 2.35, kz, .36, .02, e.a, rgb('#85583a')); }
      if ([-w / 2, 0, w / 2].every(u => { const q = at(u, 3.2); return !groundAt(...q, 1).road && !buildingAt(...q); })) {
        const [fx, fz] = at(0, 1.45); P.box(fx, y, y + .14, fz, w / 2 + .25, 1.55, e.a, rgb('#d8d1c2')); P.box(fx, y + 3.75, y + 4.1, fz, w / 2 + .2, 1.5, e.a, c, true);
        for (let k = 0; k <= n; k++) { const [x, z] = at(k * 3.1 - w / 2, 2.72); cyl(.15, .17, 2.6, 8, x, y + .14, z, rgb('#e9e4d8')); F.box(x, y + 2.74, y + 3, z, .24, .24, e.a, c); P.box(x, y + 3, y + 3.75, z, .2, .17, e.a, c); W.post.add(x - 3, z - 3, x + 3, z + 3, [x, z, .25]); }
        for (let k = 0; k < n; k++) { const u = k * 3.1 - w / 2 + 1.55, [x, z] = at(u, 1.45), A = [], H = y + 3.75; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; A.push([u - Math.cos(a) * 1.36, y + 3 + Math.sin(a) * .62]); }
          for (let i = 0; i < 8; i++) for (const o of [2.87, 2.57]) { const p = at(A[i][0], o), q = at(A[i + 1][0], o), f = [[p[0], A[i][1], p[1]], [q[0], A[i + 1][1], q[1]], [q[0], H, q[1]], [p[0], H, p[1]]]; P.quad(...(o > 2.7 === e.g > 0 ? f : f.reverse()), c); }
          cyl(1.25, 1.25, .25, 14, x, y + 4.1, z, c); dome(1.28, x, y + 4.35, z, .8); alem(x, y + 5.3, z, .5); }
      }
    }
    const two = b.name.startsWith('Çifte') ? 2 : 1, H = b.tall ??= 20 + Math.min(12, R * 1.4), grey = rgb('#7f8688');
    for (let i = 0; i < two; i++) {
      const p = b.p[i], x = p[0] + (b.x - p[0]) * .1, z = p[1] + (b.z - p[1]) * .1, up = y + H * .74, balcony = (h, r) => { cyl(r, r * .62, 1, 14, x, h - .8, z, shade(c, .94), P, false); cyl(r + .06, r + .06, .1, 14, x, h + .2, z, c, P, false); cyl(r, r, .85, 14, x, h + .2, z, white ? c : rgb('#dfe5e2')); cyl(r - .09, r - .09, .85, 14, x, h + .2, z, shade(c, .8)); cyl(r + .05, r + .05, .08, 14, x, h + 1.02, z, c, P, false); };
      P.box(x, y, t + 1.6, z, 1.35, 1.35, a0, c); cyl(1.05, 1.75, 1.5, 12, x, t + 1.6, z, shade(c, .95)); cyl(.95, 1.05, up - t - 3.1, 12, x, t + 3.1, z, c); cyl(.78, .84, y + H - up, 12, x, up, z, c); balcony(up, 1.72); if (white) balcony(up - 6.2, 1.8); cyl(.95, .84, .35, 12, x, y + H - .3, z, shade(c, .93), P, false); cyl(.05, 1.02, 5.2, 14, x, y + H, z, lead); alem(x, y + H + 5.1, z, 1);
      { const q = E[0], a = q ? Math.atan2(q.nx, q.nz) : 0; F.box(x + Math.sin(a) * .8, up + .2, up + 1.9, z + Math.cos(a) * .8, .3, .06, a, dark); }
      for (let k = 0; k < 4; k++) { const a = a0 + k * 1.5708 + .78, X = x + Math.sin(a) * 1.95, Z = z + Math.cos(a) * 1.95; F.geo(new T.CylinderGeometry(.34, .09, .6, 10, 1, true), new T.Matrix4().compose(new T.Vector3(X, up + 1.3, Z), new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, a, 0, 'YXZ')), new T.Vector3(1, 1, 1)), grey); F.geo(new T.CircleGeometry(.33, 10), M(X + Math.sin(a) * .28, up + 1.3, Z + Math.cos(a) * .28, 1, 1, 1, a), shade(grey, .55)); }   // the loudspeakers the call comes from
    }
  }

  // ---------- loading around the camera ----------
  // lim: houses only up to there, the others are on their way (fill)
  update(x, z, all, lim = 1e9) {
    this.tea.mat.visible = U.uEve.value >= .3;   // in js/look.js the shader has the same line
    if (this.posters) this.hang(); const L = this.at ||= [1e9, 1e9, 0], o = this.opt; this.pack.update(x, z, o.view, all); if (this.filling && !all) return; if (!all && !this.busy && !this.job && L[2] === o.view && Math.hypot(L[0] - x, L[1] - z) < 4) return; L[0] = x; L[1] = z; L[2] = o.view;
    const V = o.view; this.busy = false;
    // what is left far behind gives its graphics memory back; three.js loads it again should we return
    for (const c of this.far) { const d = Math.hypot(c.x - x, c.z - z) - Math.min(V, c.near || V) - c.r; c.g.visible = d < 0; if (d < 0) c.used = true; else if (c.used && d > 350) { c.used = false; c.g.traverse(m => m.geometry?.dispose()); } }
    // a block of the city is built over several frames, so that driving never stutters
    const J = this.job; if (J) { if (all) this.job = null; else if (J.i < J.l.length) { const end = performance.now() + 1; do { J.B = this.block(J.l.slice(J.i, J.i + 5), J.B); J.i += 5; } while (J.i < J.l.length && performance.now() < end); } }
    this.near(this.cells, this.S, x, z, Math.min(V, lim), 'b', all, (l, key) => {
      if (all) { const j = this.square(l.B || this.block(l), key.split(',')); let r; do r = j.next(); while (!r.done); this.pack.put(r.value, true); return { parcel: r.value }; }
      const j = this.job; if (j?.key !== key) { if (!j || j.i >= j.l.length) this.job = { key, l, i: 0 }; return null; } if (j.i < l.length) return null;
      j.j ||= this.square(j.B, key.split(',')); const end = performance.now() + 1.2; let r; do r = j.j.next(); while (!r.done && performance.now() < end); if (!r.done) return null; this.job = null; this.pack.put(r.value); return { parcel: r.value };
    });
    if (o.grass) this.near(this.gcells, 40, x, z, o.grass, 'g', all, (l, key) => {
      const put = list => this.grass.plant(l.i, l.j, list) ? { g: l } : null; if (all) { const j = this.grassCell(l); let r; do r = j.next(); while (!r.done); return put(r.value); }
      if (this.green?.key !== key) this.green = { key, j: this.grassCell(l) }; const r = this.green.j.next(); if (!r.done) return null; this.green = null; return put(r.value);
    });
    if (all) this.pack.whole();
  }
  // turns the collected triangles into pieces: of every part of the square walls, roofs and, drawn only near the camera, the small things. A yield ends the work of this frame.
  *square(B, [i, j]) {
    const S = this.S, subs = B.sub.filter(Boolean), want = [], take = (buf, from, to, kind, near, cast, size) => { if (to <= from) return; const P = buf.p, H = near < 1e4 ? 50 : 100, by = new Map(); faces(buf, from, to, (a, b, c, d) => { if (size && size(buf, a, b, c, d) !== near) return; const k = kind === 'ao' ? 0 : (Math.floor((P[a * 3] + P[c * 3]) / 2 / H) * 1000 + Math.floor((P[a * 3 + 2] + P[c * 3 + 2]) / 2 / H)) * 8 + facing(buf, a); let q = by.get(k); if (!q) by.set(k, q = []); q.push(a, b, c, d); }); for (const k of [...by.keys()].sort((a, b) => a - b)) want.push({ buf, q: by.get(k), kind, near, cast }); };   // small parts that look one way: what is out of sight or turned away is left out
    for (const k of SOLID) { const n = SOLID.indexOf(k); for (let e = 0; e < subs.length; e++) { const to = e + 1 < subs.length ? subs[e + 1].from[n] : B[k].size; if (k === 'plain') for (const near of FAR) take(B[k], subs[e].from[n], to, k, near, true, farthest); else take(B[k], subs[e].from[n], to, k, 1e5, true); yield; } }
    for (const q of subs) { take(q.fine, 0, q.fine.size, 'plain', 150, true); take(q.doors, 0, q.doors.size, 'flat', 150, false); take(q.ao, 0, q.ao.size, 'ao', 215, false); yield; }
    let n = 0; for (const w of want) n += w.q.length / 4; const F = new Faces(n), parts = []; n = 0;
    for (const w of want) { const a = n; for (let t = 0; t < w.q.length; t += 4, n++) { for (let v = 0; v < 4; v++) F.put(n, v, w.buf, w.q[t + v], 255, 1); if (n % 400 === 399) yield; } parts.push(this.pack.part(F, a, n - a, w.kind, 0, w.near, w.cast)); }
    this.tea.clear(+i, +j); this.tea.plant(+i, +j, subs.flatMap(q => q.dusk)); const p = this.pack.parcel(F, parts, 1e5); p.keep = false; return p;
  }
  // how far everything can be seen with these settings
  look() { const o = this.opt; this.trees.reach = this.towers.reach = o.trees; this.towers.reach = o.view * 1.25; if (this.cars) this.cars.reach = o.trees * .7; this.spots.reach = 150; this.grass.reach = o.grass * 1.7; this.tea.reach = 85; this.pools.reach = this.bulbs.reach = 560; }
  // at night every lamp throws a round light on the street
  lampLight(list) {
    const a = [], b = [], col = new T.Color(); for (const t of list) { const r = t[3] || 0, co = Math.cos(r), s = Math.sin(r); for (const e of [-1, 1]) { const u = t[0] === 5 ? e * 1.2 : 0, v = t[0] === 5 ? 0 : e * 2, x = t[1] + co * u + s * v, z = t[2] - s * u + co * v, y = hillAt(x, z); a.push({ k: 0, x, z, m: M(x, y + .05, z, 9.5, 1, 9.5) }); const h = t[0] === 5 ? 7.28 : 8.88; b.push({ k: 0, x, z, m: M(x, y + h, z, 1.5, .7, 1.5) }, { k: LAMP.halo, x, z, m: M(x, y + h - .05, z, 1.9, 1, 1) }); if (y < .1) b.push({ k: LAMP.streak, x, z, m: M(x, 0, z, 1, h, 1) }); } } for (const [k, x, y, z, r, sx, sy, c] of this.lights || []) b.push({ k, x, z, m: M(x, y, z, sx, sy, k === LAMP.dot ? sx : 1, r), c: col.set(c).multiply(LAMPTINT).clone() });
    this.pools = new Herd(this.scene, { models: [[pool()]], items: a, mat: POOL, size: 9.5, flat: true, room: 130, order: 3 }); this.bulbs = new Herd(this.scene, { models: [lampKinds()], items: b.map(q => ({ c: WHITE, ...q })), mat: BULB, cells: 4, defines: { HERD_TINT: '', LAMPS: '' }, size: 9, order: 4, room: 130 });
  }
  // room: for the cars that drive, see trafficview.js
  parked(list) {
    const c = new T.Color(), wild = ANIMAL.map(f => f()), levels = CARS.map(f => [...f(), ...wild]); this.cars = new Herd(this.scene, { models: levels, shade: 2, items: list.map(t => ({ k: t.kind, x: t.x, z: t.z, m: M(t.x, .06, t.z, 1, 1, 1, t.yaw), c: c.set(t.color).clone() })), mat: carMat, cells: 4, defines: { HERD_TINT: '' }, steps: [22, 60], casts: () => true, size: 2.6, room: 190 }); this.cars.sizes = levels[0].map(g => { g.computeBoundingBox(); const b = g.boundingBox; return Math.max(2.6, -b.min.z, b.max.z); });   // a bus is still in the picture when its middle is not
    this.spots = new Herd(this.scene, { models: [[blob()]], items: [...this.dots, ...list.map(t => ({ k: 0, x: t.x, z: t.z, m: M(t.x, .035, t.z, 1.25, 1, 2.75, t.yaw) }))], mat: SOFT, size: 2.6, flat: true, room: 230, order: 2 }); this.dots = null;
  }
  near(cells, S, x, z, R, tag, all, make) {
    const n = Math.ceil(R / S), ci = Math.floor(x / S), cj = Math.floor(z / S); let best = null, bd = 1e9;
    for (const [k, c] of this.chunks) if (c.tag === tag) {
      const d = Math.hypot(c.x - x, c.z - z); if (d > R + S * (tag === 'b' ? 1.3 : 2.5)) { if (c.parcel) { this.pack.remove(c.parcel); this.tea.clear(Math.floor(c.x / this.S), Math.floor(c.z / this.S)); } else this.grass.clear(c.g.i, c.g.j); this.chunks.delete(k); }
    }
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
      const key = i + ',' + j, l = cells.get(key); if (!l || this.chunks.has(tag + key)) continue;
      const cx = (i + .5) * S, cz = (j + .5) * S, d = Math.hypot(cx - x, cz - z); if (d > R + S * .7) continue;
      const go = () => { const c = make(l, key); if (!c) return; this.chunks.set(tag + key, { ...c, x: cx, z: cz, tag }); };
      if (all) go(); else if (!this.busy && d < bd) { bd = d; best = go; }
    }
    if (best) { best(); this.busy = true; }      // at most one new square a frame, whatever its kind
  }
}
