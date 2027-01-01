// Builds everything you see of the map. Flat ground is painted in layers (no depth test, fixed order),
// so streets, squares and water never flicker against each other. Houses and trees load around the camera.
import * as T from '../vendor/three.module.min.js';
import { W, hillAt, inCity, nearAt, buildingAt } from './world.js';
import { Buf, rgb, shade } from './buf.js';
import * as X from './textures.js';
import { CAR_GEO, carMat } from './trafficview.js';
import { addDetails, streetKinds } from './details.js';
import { SOFT, BULB, blob, pool } from './look.js';

const FOOT = new Set(['footway', 'path', 'steps', 'pedestrian']);
const MARKED = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);
const AREA = { city: '#b9ad97', farm: '#a9a35c', orchard: '#8a9455', scrub: '#94935f', forest: '#6f8050', industry: '#a9a59b', quarry: '#c2b28f', yard: '#bdb3a0', grass: '#7f9a52', park: '#759549', cemetery: '#8a9a66', paved: '#8b8a87', pitch: '#4f8a46', water: '#5f8f93', pool: '#58b4cf' };
const TINT = ['#f0e3c8', '#f5f0e6', '#eed9a8', '#e6c3a6', '#dcdcd6', '#cfd9dc', '#e9cfc0', '#d9d2b4', '#f2e9d2', '#c9b79b'];
// wall and balcony colours of apartment buildings, as seen on the boulevards
const PAIR = ['#efe4c8/#c98a72', '#f0ece2/#b5543f', '#8f9183/#d08a6c', '#e9a98c/#b5332f', '#f0df9c/#e08a5a', '#ddd3bd/#a9805f', '#f1ede4/#5f86a3', '#e3b9a4/#f4eee2', '#d9dccf/#7f9a7a', '#f3e6cf/#d9a441', '#e7e3da/#8a5a4a', '#d9c3a5/#f2ead9'].map(q => q.split('/'));
const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const M = (x, y, z, sx = 1, sy = sx, sz = sx, ry = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ry), new T.Vector3(sx, sy, sz));

export class City {
  constructor(scene, opt) {
    this.scene = scene; this.opt = opt; this.chunks = new Map(); this.far = [];
    const lam = ({ defines, ...o }) => { const m = new T.MeshLambertMaterial({ vertexColors: true, ...o }); if (defines) m.defines = defines; return m; };
    const grain = X.grain(), ground = (map, o) => lam({ map, depthTest: false, depthWrite: false, ...o });
    this.mat = {
      earth: ground(grain, { defines: { MACRO: .5 } }), field: ground(X.furrow(), { defines: { MACRO: .5 } }), walk: ground(X.paving(), { defines: { MACRO: .3 } }), road: ground(grain, { defines: { MACRO: .34 } }), line: ground(null), rail: ground(X.furrow()),
      deck: lam({ map: grain, side: T.DoubleSide }), mark: lam({ polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
      house: lam({ map: X.house(), defines: { GLASS: '1.', GROUNDED: '' } }), flat: lam({ map: X.flat(), defines: { GLASS: '1.', GROUNDED: '' } }), shop: lam({ map: X.shops(W.shopKinds), defines: { GLASS: '.55', SHOP: '' } }), stone: lam({ map: X.stone(), defines: { GROUNDED: '' } }), metal: lam({ map: X.metal(), defines: { GROUNDED: '' } }), tile: lam({ map: X.tiles() }), plain: lam({}),
      tree: lam({ side: T.DoubleSide }), ao: SOFT, wire: new T.LineBasicMaterial({ color: '#3c4145', transparent: true, opacity: .55 }),
    };
    this.ground(); this.roads(); this.hills(); this.lines(); this.border(); this.treeKinds(); this.sort(); this.details = addDetails(this, scene);
  }
  add(buf, mat, order, shadow = true, parent = this.scene) {
    if (!buf.size) return null;
    const m = new T.Mesh(buf.build(), this.mat[mat]);
    m.renderOrder = this.mat[mat].depthTest ? 0 : order - 100; /* the ground goes first, then everything solid */ m.receiveShadow = shadow; m.matrixAutoUpdate = false; parent.add(m); return m;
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
    this.add(base, 'earth', 0); this.add(field, 'field', 1);
    const order = this.opt.order; const by = new Map();
    for (const a of W.areas) { let f = by.get(a.k); if (!f) by.set(a.k, f = new Buf()); this.poly(f, a.rings, 0, rgb(AREA[a.k]), 12); }
    for (const [k, f] of by) this.add(f, k === 'farm' || k === 'orchard' ? 'earth' : k === 'paved' ? 'road' : 'earth', 2 + order.indexOf(k) * .1);
    // open blocks: gardens, dry lots, paving around the buildings
    const gb = new Buf(), pb = new Buf(), G = ['#8fa65e', '#98ab66', '#879f58', '#a0a865'], D = ['#b5a873', '#aba269', '#bcae80'];
    W.blocks.forEach((q, i) => { const h = hash(i, 7); if (q.k === 2) this.poly(pb, q.rings, 0, rgb(['#bdb6a8', '#b3ada1', '#c4baa6'][Math.floor(h * 3)]), 3.2); else this.poly(gb, q.rings, 0, rgb(q.k ? D[Math.floor(h * 3)] : G[Math.floor(h * 4)]), 9); });
    this.add(gb, 'earth', 6.3); this.add(pb, 'walk', 6.5);
    const s = new Buf(); for (const r of W.streams) this.ribbon(s, r.p.map(p => [p[0], 0, p[1]]), r.w / 2 + 1.2, rgb('#9a9478'), 12);
    this.add(s, 'earth', 5);
    const w = new Buf(); for (const r of W.streams) this.ribbon(w, r.p.map(p => [p[0], 0, p[1]]), r.w / 2, rgb(AREA.water), 12);
    this.add(w, 'earth', 6);
    const rb = new Buf(), rs = new Buf();
    for (const r of W.rails) {
      const p = r.p.map(q => [q[0], 0, q[1]]); this.ribbon(rb, p, 2.4, rgb(r.building ? '#a08f74' : '#857b6d'), 1.2, true);
      if (!r.building) for (const o of [-.75, .75]) this.ribbon(rs, p, .07, rgb('#55504b'), 1, false, o);
    }
    this.add(rb, 'rail', 20); this.add(rs, 'line', 21);
  }
  poly(buf, rings, y, c, uv) {
    const v = rings.map(r => r.map(p => new T.Vector2(p[0], -p[1])));
    if (T.ShapeUtils.isClockWise(v[0])) v[0].reverse();
    for (let i = 1; i < v.length; i++) if (!T.ShapeUtils.isClockWise(v[i])) v[i].reverse();
    const all = v.flat(), k0 = buf.p.length / 3;
    for (const p of all) buf.v(p.x, y, -p.y, 0, 1, 0, p.x / uv, p.y / uv, c);
    for (const t of T.ShapeUtils.triangulateShape(v[0], v.slice(1))) buf.i.push(k0 + t[0], k0 + t[1], k0 + t[2]);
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
    const S = 800, cells = new Map(), deg = new Map();
    const cell = (x, z) => { const k = Math.floor(x / S) + ',' + Math.floor(z / S); let c = cells.get(k); if (!c) cells.set(k, c = { x: (Math.floor(x / S) + .5) * S, z: (Math.floor(z / S) + .5) * S, rural: new Buf(), walk: new Buf(), kerb: new Buf(), road: new Buf(), line: new Buf(), deck: new Buf(), mark: new Buf() }); return c; };
    for (const r of W.roads) if (!FOOT.has(r.c) && r.c !== 'service' && r.c !== 'track') r.n.forEach((n, i) => deg.set(n, (deg.get(n) || 0) + (i && i < r.n.length - 1 ? 2 : 1)));
    const asphalt = rgb('#77767a'), old = rgb('#8a8883'), dirt = rgb('#a8926b'), pave = rgb('#c3b8a6'), dust = rgb('#a69a7c'), white = rgb('#eceae2'), earth = rgb('#8f8a5c'), curb = rgb('#dcd7cb'), concrete = rgb('#b5b1a8');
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
      const flat = (a, b) => a[1] < .06 && b[1] < .06, none = new Buf(), pick = k => (a, b) => flat(a, b) ? cell(a[0], a[2])[k] : none;
      const side = foot || r.c === 'track' ? 0 : r.city ? 2.3 : .8;
      if (side) {
        this.ribbon(null, pts, h + side, r.city ? pave : dust, r.city ? 2.4 : 12, false, 0, pick(r.city ? 'walk' : 'rural'));
        if (r.city && r.w > 4.5) this.ribbon(null, pts, h + .22, curb, 2, false, 0, pick('kerb'));
        for (const p of [pts[0], pts[pts.length - 1]]) if (p[1] < .06) this.disc(cell(p[0], p[2])[r.city ? 'walk' : 'rural'], p[0], 0, p[2], h + side, r.city ? pave : dust, r.city ? 2.4 : 12);
      }
      const layer = foot ? 'walk' : 'road', uv = foot ? 2.4 : 9;
      this.ribbon(null, pts, h, c, uv, false, 0, pick(layer));
      for (const p of [pts[0], pts[pts.length - 1]]) if (p[1] < .06) this.disc(cell(p[0], p[2])[layer], p[0], 0, p[2], h, c, uv);
      // raised parts: ramps with earth banks, bridges with a slab, railings and piers
      const s = this.sides(pts); let run = 0;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], len = Math.hypot(a[0] - b[0], a[2] - b[2]); if (len < .01) continue;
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
    }
    for (const c of cells.values()) {
      const g = new T.Group(); g.matrixAutoUpdate = false;
      this.add(c.rural, 'earth', 7, true, g); this.add(c.walk, 'walk', 8, true, g); this.add(c.kerb, 'line', 9, true, g); this.add(c.road, 'road', 10, true, g); this.add(c.line, 'line', 12, true, g);
      const d = this.add(c.deck, 'deck', 30, true, g); if (d) d.castShadow = true; this.add(c.mark, 'mark', 31, true, g);
      this.scene.add(g); this.far.push({ g, x: c.x, z: c.z, r: S * .75 });
    }
  }
  paint(r, pts, deg, white, cell) {
    const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
    const L = at[at.length - 1], J = []; pts.forEach((p, i) => { if (p[3] >= 0 && (deg.get(p[3]) || 0) > 2) J.push(at[i]); });
    let k = 1;
    const P = s => { while (k > 1 && at[k - 1] > s) k--; while (k < at.length - 1 && at[k] < s) k++; const a = pts[k - 1], b = pts[k], t = (s - at[k - 1]) / (at[k] - at[k - 1] || 1), l = at[k] - at[k - 1] || 1; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, -(b[2] - a[2]) / l, (b[0] - a[0]) / l]; };
    const bar = (s0, s1, o, h) => {
      if (s1 > L || J.some(j => s0 < j + 9 && s1 > j - 9)) return;
      const a = P(s0), b = P(s1), up = Math.max(a[1], b[1]) > .06, q = (p, d) => [p[0] + p[3] * d, p[1] + (up ? .02 : 0), p[2] + p[4] * d];
      cell(a[0], a[2])[up ? 'mark' : 'line'].quad(q(a, o - h), q(a, o + h), q(b, o + h), q(b, o - h), white);
    };
    for (let s = 2; s < L; s += 8) bar(s, s + 3, 0, .08);
    if (r.c !== 'tertiary') for (let s = 0; s < L; s += 8) for (const o of [-1, 1]) bar(s, Math.min(L, s + 8), o * (r.w / 2 - .4), .07);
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
    this.add(b, 'deck', 28);
    const w = new Buf(), col = ['#c9c0ae', '#8d9296', '#b8a684', '#5d7a42'].map(rgb), H = [1.7, 1.3, 9, 1.2];
    for (const f of W.walls) for (let i = 1; i < f.p.length; i++) {
      const [ax, az] = f.p[i - 1], [bx, bz] = f.p[i], x = (ax + bx) / 2, z = (az + bz) / 2, y = hillAt(x, z), L = Math.hypot(ax - bx, az - bz) / 2;
      w.box(x, y - (y > 1 ? 7 : 0), y + H[f.k], z, L, f.k === 2 ? 1 : f.k === 3 ? .4 : .1, Math.atan2(az - bz, bx - ax), col[f.k]);
      if (f.k === 2 && L > 4) w.geo(new T.CylinderGeometry(4.5, 5, 24, 10), M(ax, hillAt(ax, az) + 1, az), col[2]);
    }
    const m = this.add(w, 'plain', 32); if (m) m.castShadow = true;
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
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); this.scene.add(new T.LineSegments(g, this.mat.wire));
    for (const [list, geo] of [[big, tower(30, 3.4)], [small, tower(10, .5)]]) { const m = new T.InstancedMesh(geo, this.mat.tree, list.length); list.forEach((p, i) => m.setMatrixAt(i, M(p[0], hillAt(p[0], p[1]), p[1], 1, 1, 1, p[2]))); m.computeBoundingSphere(); this.scene.add(m); }
  }

  // ---------- site fence around the open neighbourhoods ----------
  border() {
    const f = new Buf(), p = new Buf(), s = new Buf(), blue = rgb('#5f8299'), rim = rgb('#e4e2da'), red = rgb('#c23a2e'), white = rgb('#f2f0ea'), grey = rgb('#8d9297');
    for (const [ax, az, bx, bz] of W.border) {
      const x = (ax + bx) / 2, z = (az + bz) / 2; if (buildingAt(x, z)) continue; const L = Math.hypot(bx - ax, bz - az), a = Math.atan2(az - bz, bx - ax), n = L / 2;
      for (const g of [1, -1]) { const u = g > 0 ? [ax, az, bx, bz] : [bx, bz, ax, az]; f.quad([u[0], .1, u[1]], [u[2], .1, u[3]], [u[2], 2.1, u[3]], [u[0], 2.1, u[1]], blue, [0, 0, n, 0, n, 1, 0, 1]); }
      p.box(x, 2.1, 2.2, z, L / 2, .05, a, rim); p.box(ax, 0, 2.3, az, .05, .05, a, grey);
    }
    const used = []; for (const g of W.gates) {
      if (used.some(q => Math.hypot(q.x - g.x, q.z - g.z) < 9)) continue; used.push(g); const a = Math.atan2(-g.dz, g.dx) + Math.PI / 2, rx = -g.dz, rz = g.dx, w = Math.min(g.w / 2, 6), px = g.x - g.dx * 1.5, pz = g.z - g.dz * 1.5;
      for (let o = -w + 1; o <= w - .9; o += 2) { for (let k = 0; k < 4; k++) p.box(px + rx * (o - .68 + k * .45), .62, .92, pz + rz * (o - .68 + k * .45), .225, .05, a, k % 2 ? white : red); for (const e of [-.8, .8]) p.box(px + rx * (o + e), 0, .95, pz + rz * (o + e), .05, .2, a, grey); }
      const at = (o, y, d) => [g.x - g.dx * d + rx * o, y, g.z - g.dz * d + rz * o]; s.quad(at(-2.3, 2.3, .25), at(2.3, 2.3, .25), at(2.3, 3.5, .25), at(-2.3, 3.5, .25), white); p.quad(at(2.3, 2.3, .2), at(-2.3, 2.3, .2), at(-2.3, 3.5, .2), at(2.3, 3.5, .2), grey);
      for (const o of [-2, 2]) { const q = at(o, 0, .1); p.box(q[0], 0, 3.5, q[2], .06, .06, a, grey); }
    }
    this.mat.sign = new T.MeshLambertMaterial({ vertexColors: true, map: X.soon() }); this.add(f, 'metal', 32); this.add(p, 'plain', 32); this.add(s, 'sign', 32);
  }

  // ---------- trees ----------
  treeKinds() {
    const ico = new T.IcosahedronGeometry(1, 1), P = ico.attributes.position;
    for (let i = 0; i < P.count; i++) { const f = .84 + .3 * hash(Math.round(P.getX(i) * 50), Math.round(P.getY(i) * 50 + P.getZ(i) * 977)); P.setXYZ(i, P.getX(i) * f, P.getY(i) * f, P.getZ(i) * f); }
    ico.computeVertexNormals();
    const bark = rgb('#6d5a45'), trunk = (b, r, h) => b.geo(new T.CylinderGeometry(r * .7, r, h, 5, 1, true), M(0, h / 2, 0), bark);
    const leaf = (hex, y0, y1) => { const c = rgb(hex); return (x, y) => shade(c, .62 + .5 * Math.max(0, Math.min(1, (y - y0) / (y1 - y0)))); };
    const mk = f => { const b = new Buf(); f(b); return b.build(); };
    const all = ico => [
      mk(b => { trunk(b, .22, 3); const c = leaf('#6b8f3e', 2.4, 7); b.geo(ico, M(0, 4.4, 0, 2.3, 1.9, 2.3), c); b.geo(ico, M(1, 5.6, .5, 1.6, 1.4, 1.6, 1), c); b.geo(ico, M(-.9, 5.4, -.6, 1.7, 1.4, 1.7, 2), c); }),
      mk(b => { b.geo(new T.CylinderGeometry(.2, .3, 7, 6, 1, true), M(0, 3.5, 0), rgb('#8b7558')); const c = rgb('#6c8a3c');
        for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + (i % 2) * .2, r = i % 2 ? 2.5 : 2.9, u = Math.cos(a), w = Math.sin(a), dy = i % 2 ? .9 : .2, px = -w * .38, pz = u * .38; b.quad([-px, 7, -pz], [px, 7, pz], [u * r * .55 + px, 7.5 + dy * .5, w * r * .55 + pz], [u * r * .55 - px, 7.5 + dy * .5, w * r * .55 - pz], c); b.quad([u * r * .55 - px, 7.5 + dy * .5, w * r * .55 - pz], [u * r * .55 + px, 7.5 + dy * .5, w * r * .55 + pz], [u * r + px * .2, 5.9 + dy, w * r + pz * .2], [u * r - px * .2, 5.9 + dy, w * r - pz * .2], shade(c, .8)); } }),
      mk(b => { trunk(b, .13, 1.2); b.geo(ico, M(0, 2.1, 0, 1.55, 1.4, 1.55), leaf('#4f7a35', .8, 3.4)); for (let i = 0; i < 7; i++) b.geo(new T.OctahedronGeometry(.13), M(Math.cos(i * 2.4) * 1.45, 1.5 + (i % 4) * .4, Math.sin(i * 2.4) * 1.45), rgb('#e58a1f')); }),
      mk(b => { trunk(b, .2, 3); for (const [y, r] of [[3.6, 1.9], [5, 1.5], [6.4, 1]]) b.geo(new T.ConeGeometry(r, 2.6, 7), M(0, y, 0), leaf('#4b6b3c', 2, 7.5)); }),
      mk(b => { trunk(b, .15, 1); b.geo(ico, M(0, 4, 0, .85, 3.7, .85), leaf('#47663c', 0, 7.5)); }),
      mk(b => { const c = rgb('#70787c'); b.box(0, 0, 7.5, 0, .07, .07, 0, c); b.box(0, 7.4, 7.55, 0, 1.3, .06, 0, c); for (const s of [-1.2, 1.2]) b.box(s, 7.3, 7.42, 0, .35, .13, 0, rgb('#e8e6da'), true); }),
      mk(b => { trunk(b, .2, 3); b.geo(ico, M(0, 7, 0, 1.3, 5.4, 1.3), leaf('#7f9a4c', 2, 12)); }),
      ...streetKinds(mk, trunk, leaf, ico, M),
    ];
    this.kinds = all(ico); this.low = all(new T.IcosahedronGeometry(1.06, 0));   // the simple shape is used far away
  }
  sort() {
    const S = 400, C = 200; this.S = S; this.C = C; this.cells = new Map(); this.tcells = new Map();
    for (const b of W.buildings) { const k = Math.floor(b.x / S) + ',' + Math.floor(b.z / S); let l = this.cells.get(k); if (!l) this.cells.set(k, l = []); l.push(b); }
    W.trees.forEach((t, kind) => t.forEach(p => { if (!nearAt(p[0], p[1])) return; const k = Math.floor(p[0] / C) + ',' + Math.floor(p[1] / C); let l = this.tcells.get(k); if (!l) this.tcells.set(k, l = []); l.push([kind, p[0], p[1], p[2]]); }));
  }

  // ---------- buildings ----------
  wall(buf, b, y0, y1, tw, c, rows) {
    for (let i = 0; i < b.p.length; i++) {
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
    const B = into || { house: new Buf(), flat: new Buf(), stone: new Buf(), metal: new Buf(), tile: new Buf(), plain: new Buf(), ao: new Buf() }, P = B.plain, roofC = rgb('#b9b4aa'), W2 = rgb('#f3f1ec');
    for (const b of list) {
      const r = hash(b.id, 1), r2 = hash(b.id, 2), pair = b.look || (b.h > 9.5 ? PAIR[Math.floor(r * PAIR.length)] : null), c = rgb(pair?.[0] || TINT[Math.floor(r * TINT.length)]), bal = rgb(pair?.[1] || '#f3f1ec'), y = hillAt(b.x, b.z), top = y + b.h;
      if (nearAt(b.x, b.z) && y < 1) this.corner(B.ao, b.p, 1.7, b.k === 'roof' ? .8 : .5);
      const roof = (k = roofC) => this.poly(P, [b.p], top, k, 4);
      const e = b.p[0], f = b.p[1], ang = b.rect ? b.rect.a : Math.atan2(-(f[1] - e[1]), f[0] - e[0]);
      if (!nearAt(b.x, b.z)) { const g = rgb(r < .5 ? '#c6c3bb' : '#bcbab4'); this.wall(P, b, y, top, 9, g, 1); this.poly(P, [b.p], top, shade(g, .93), 4); continue; } // closed neighbourhood: a plain mass
      if (b.k === 'roof') { P.box(b.x, 4.6, 5.2, b.z, 1, 1, ang, W2); this.poly(P, [b.p], 5.2, W2, 4); this.poly(P, [b.p.slice().reverse()], 5.2, W2, 4); this.wall(P, b, 4.6, 5.2, 9, rgb('#b5433a'), 1); P.box(b.x, 0, 4.6, b.z, .25, .25, ang, W2); continue; }
      if (b.k === 'shed' || b.k === 'industrial') {
        const k = b.look ? c : rgb(['#d9dcdb', '#b9c7cf', '#d8cdb8', '#c6cfc4'][Math.floor(r * 4)]); this.wall(B.metal, b, y, top, 4, k, 1);
        if (b.rect) this.gable(B.metal, b.rect, top, 2.2, shade(k, .85)); else roof(rgb('#a7aaa8')); continue;
      }
      if (b.k === 'greenhouse') { this.wall(P, b, y, top, 4, rgb('#dfe9e6'), 1); roof(rgb('#e9f1ee')); continue; }
      if (b.k === 'mosque') { this.mosque(B, b, y); continue; }
      const fl = Math.max(1, b.fl || Math.round((b.h - .5) / 3.1)), big = fl > 2;
      this.wall(big ? B.flat : B.house, b, y, top, big ? 6.6 : 3.3, b.k === 'school' || b.k === 'hospital' ? rgb(r < .5 ? '#f0dcb0' : '#f4f1ea') : c, fl);
      if (b.rect && fl < 3 && r2 < .42 && !b.look) { this.hip(B.tile, P, b.rect, top); continue; }
      roof(r2 > .8 ? rgb('#a9776a') : roofC);
      if (fl > 2 && b.k !== 'school' && b.k !== 'hospital' && b.k !== 'station') this.balconies(P, b, y, fl, bal, c);
      // parapet, and the solar water heater found on almost every roof in Çukurova
      const cx = b.x, cz = b.z;
      if (b.rect) {
        const { w, d, a } = b.rect, co = Math.cos(a), si = Math.sin(a), at = (u, v) => [cx + co * u - si * v, cz - (si * u + co * v)];
        for (const [u, v, hw, hd] of [[0, d - .1, w, .1], [0, -d + .1, w, .1], [w - .1, 0, .1, d], [-w + .1, 0, .1, d]]) { const q = at(u, v); P.box(q[0], top, top + .55, q[1], hw, hd, a, shade(c, .97)); }
        if (fl > 2) { const q = at(w * .3, -d * .2); P.box(q[0], top, top + 2.3, q[1], 1.5, 1.8, a, shade(c, .92)); }
        if (r2 > .5) this.solar(P, ...at(-w * .35, 0), top);
      } else if (r2 > .5 && b.k !== 'station') this.solar(P, cx, cz, top);
    }
    return B;
  }
  // stacks of balconies on the two long walls
  balconies(P, b, y, fl, bal, c) {
    const E = b.p.map((p, i) => { const q = b.p[(i + 1) % b.p.length]; return { p, q, L: Math.hypot(q[0] - p[0], q[1] - p[1]) }; }), pick = b.rect ? [E[2], E[0]] : E.slice().sort((m, n) => n.L - m.L).slice(0, 2);
    for (const e of pick) {
      if (e.L < 7) continue; const ux = (e.q[0] - e.p[0]) / e.L, uz = (e.q[1] - e.p[1]) / e.L, n = Math.max(1, Math.round(e.L / 6.6)), a = Math.atan2(-uz, ux), t = e.L / n, dark = shade(c, .8);
      for (let i = n > 2 ? hash(b.id, 9) < .5 ? 0 : 1 : 0; i < n; i += n > 3 ? 2 : 1) { const s = (i + .5) * t, x = e.p[0] + ux * s - uz * .6, z = e.p[1] + uz * s + ux * .6, w = Math.min(1.75, t * .42); for (let k = 1; k < fl; k++) { const h = y + k * 3.1; P.box(x, h - .12, h + .92, z, w, .6, a, bal, k < 4); } P.box(x, y + fl * 3.1 - .05, y + fl * 3.1 + .12, z, w, .6, a, dark, true); }
    }
  }
  solar(P, x, z, y) { P.box(x, y + 1.25, y + 1.7, z - .8, .75, .24, 0, rgb('#eef0f0')); P.quad([x - .95, y + .15, z + .7], [x + .95, y + .15, z + .7], [x + .95, y + 1.2, z - .5], [x - .95, y + 1.2, z - .5], rgb('#26384d')); P.box(x, y, y + 1.25, z - .8, .6, .05, 0, rgb('#8a8f92')); }
  gable(buf, r, y, h, c) {
    const { x, z, w, d, a } = r, co = Math.cos(a), s = Math.sin(a), P = (u, v, e) => [x + co * u - s * v, y + e, z - (s * u + co * v)];
    buf.quad(P(-w, -d, 0), P(w, -d, 0), P(w, 0, h), P(-w, 0, h), c, [0, 0, w / 2, 0, w / 2, 1, 0, 1]); buf.quad(P(w, d, 0), P(-w, d, 0), P(-w, 0, h), P(w, 0, h), c, [0, 0, w / 2, 0, w / 2, 1, 0, 1]);
    for (const g of [1, -1]) buf.quad(P(g * w, -g * d, 0), P(g * w, g * d, 0), P(g * w, 0, h), P(g * w, 0, h), c);
  }
  hip(buf, plain, r, y) {
    const o = .5, { x, z, a } = r, w = r.w + o, d = r.d + o, co = Math.cos(a), s = Math.sin(a), h = Math.min(w, d) * .5, P = (u, v, e) => [x + co * u - s * v, y + e, z - (s * u + co * v)], c = rgb('#c9704c');
    const k = w > d ? [w - d, 0] : [0, d - w], A = P(-k[0], -k[1], h), B = P(k[0], k[1], h), q = [P(-w, -d, 0), P(w, -d, 0), P(w, d, 0), P(-w, d, 0)], f = (m, n, t, v) => { const L = Math.hypot(m[0] - n[0], m[2] - n[2]) / 2.5; buf.quad(m, n, t, v, c, [0, 0, L, 0, L * .7, 2, L * .3, 2]); };
    if (w > d) { f(q[0], q[1], B, A); f(q[2], q[3], A, B); f(q[1], q[2], B, B); f(q[3], q[0], A, A); } else { f(q[0], q[1], A, A); f(q[1], q[2], B, A); f(q[2], q[3], B, B); f(q[3], q[0], A, B); }
    plain.quad(q[3], q[2], q[1], q[0], rgb('#8e7f6f'));
  }
  mosque(B, b, y) {
    const c = rgb('#efe8da'), lead = rgb('#8fa0a6'), P = B.plain; this.wall(B.stone, b, y, y + b.h, 4, c, 2); this.poly(P, [b.p], y + b.h, rgb('#cfc8ba'), 4);
    let m = 1e9; for (let i = 0; i < b.p.length; i++) { const p = b.p[i], q = b.p[(i + 1) % b.p.length], L = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; m = Math.min(m, Math.abs((q[0] - p[0]) * (b.z - p[1]) - (q[1] - p[1]) * (b.x - p[0])) / L || 1e9); }
    const R = Math.max(2.5, Math.min(m * .85, 11)), t = y + b.h;
    P.geo(new T.CylinderGeometry(R, R, 2, 20, 1, true), M(b.x, t + 1, b.z), c); P.geo(new T.SphereGeometry(R * 1.02, 20, 8, 0, 6.2832, 0, Math.PI / 2), M(b.x, t + 2, b.z, 1, .85, 1), lead); P.geo(new T.ConeGeometry(.18, 1.8, 6), M(b.x, t + 2.6 + R * .87, b.z), rgb('#c9a24a'));
    const two = b.name.startsWith('Çifte') ? 2 : 1, H = 20 + Math.min(12, R * 1.4);
    for (let i = 0; i < two; i++) {
      const p = b.p[i], x = p[0] + (b.x - p[0]) * .1, z = p[1] + (b.z - p[1]) * .1;
      P.geo(new T.CylinderGeometry(.95, 1.15, H, 10, 1, true), M(x, y + H / 2, z), c); P.geo(new T.CylinderGeometry(1.75, 1.1, 1.1, 10), M(x, y + H * .74, z), shade(c, .94)); P.geo(new T.ConeGeometry(1.15, 5, 10), M(x, y + H + 2.5, z), lead);
    }
  }

  // ---------- loading around the camera ----------
  update(x, z, all) {
    const V = this.opt.view;
    for (const c of this.far) c.g.visible = Math.hypot(c.x - x, c.z - z) < V + c.r;
    // a block of the city is built over several frames, so that driving never stutters
    const J = this.job; if (J) { if (all) this.job = null; else if (J.i < J.l.length) { J.B = this.block(J.l.slice(J.i, J.i + 45), J.B); J.i += 45; } }
    this.near(this.cells, this.S, x, z, V, 'b', all, (l, key) => {
      if (!all) { const j = this.job; if (j?.key !== key) { if (!j || j.i >= j.l.length) this.job = { key, l, i: 0 }; return null; } if (j.i < l.length) return null; this.job = null; l = j; }
      const g = new T.Group(); g.matrixAutoUpdate = false; const B = l.B || this.block(l);
      for (const k in B) { const m = this.add(B[k], k, 40, true, g); if (m) m.castShadow = k !== 'ao'; } return g;
    });
    if (this.pcells) this.near(this.pcells, this.C, x, z, this.opt.trees * .7, 'p', all, l => {
      const g = new T.Group(), c = new T.Color(); g.matrixAutoUpdate = false;
      for (let k = 0; k < 3; k++) { const q = l.filter(t => t.kind === k); if (!q.length) continue; const m = new T.InstancedMesh(CAR_GEO[k](), carMat, q.length); q.forEach((t, i) => { m.setMatrixAt(i, M(t.x, .06, t.z, 1, 1, 1, t.yaw)); m.setColorAt(i, c.set(t.color)); }); m.castShadow = true; m.computeBoundingSphere(); g.add(m); }
      const s = blob(l.length); l.forEach((t, i) => s.setMatrixAt(i, M(t.x, .035, t.z, 1.25, 1, 2.75, t.yaw))); s.computeBoundingSphere(); g.add(s); return g;
    });
    this.near(this.tcells, this.C, x, z, this.opt.trees, 't', all, l => {
      const g = new T.Group(); g.matrixAutoUpdate = false;
      for (let k = 0; k < this.kinds.length; k++) {
        const q = l.filter(t => t[0] === k); if (!q.length) continue;
        const m = new T.InstancedMesh(this.kinds[k], this.mat.tree, q.length);
        q.forEach((t, i) => { const h = hash(t[1] * 10, t[2] * 10), post = k === 5 || k > 10, s = post ? 1 : .8 + h * .45; m.setMatrixAt(i, M(t[1], hillAt(t[1], t[2]), t[2], s, s * (post ? 1 : .9 + h * .2), s, t[3] !== undefined && post ? t[3] : k === 5 ? 0 : h * 6.28)); });
        m.userData.k = k; m.userData.cast = m.castShadow = k !== 5 && k < 11; m.matrixAutoUpdate = false; m.computeBoundingSphere(); g.add(m);
      }
      const q = l.filter(t => t[0] !== 5 && t[0] < 11 && hillAt(t[1], t[2]) < .1); if (q.length) { const s = blob(q.length); q.forEach((t, i) => { const r = [2.2, 1.5, 1.5, 1.7, 1.1, 1, 1.5, 2.4, 1, 1.2, 1][t[0]]; s.setMatrixAt(i, M(t[1], .035, t[2], r, 1, r)); }); s.computeBoundingSphere(); g.add(s); }
      this.lampLight(g, l); return g;
    });
  }
  // at night every lamp throws a round light on the street
  lampLight(g, l) {
    const a = []; for (const t of l) { const k = t[0]; if (k !== 5 && k !== 11) continue; const r = t[3] !== undefined ? t[3] : 0, c = Math.cos(r), s = Math.sin(r); for (const e of [-1, 1]) { const u = k === 5 ? e * 1.2 : 0, v = k === 5 ? 0 : e * 2; a.push([t[1] + c * u + s * v, k === 5 ? 7.28 : 8.88, t[2] - s * u + c * v]); } }
    if (!a.length) return; const p = pool(a.length), b = new T.InstancedMesh(new T.SphereGeometry(.16, 8, 6), BULB, a.length); a.forEach((q, i) => { p.setMatrixAt(i, M(q[0], hillAt(q[0], q[2]) + .05, q[2], 9.5, 1, 9.5)); b.setMatrixAt(i, M(q[0], hillAt(q[0], q[2]) + q[1], q[2], 1.5, .7, 1.5)); }); p.computeBoundingSphere(); b.computeBoundingSphere(); g.add(p, b);
  }
  parked(list) {
    this.pcells = new Map(); for (const c of list) { const k = Math.floor(c.x / this.C) + ',' + Math.floor(c.z / this.C); let l = this.pcells.get(k); if (!l) this.pcells.set(k, l = []); l.push(c); }
  }
  near(cells, S, x, z, R, tag, all, make) {
    const n = Math.ceil(R / S), ci = Math.floor(x / S), cj = Math.floor(z / S); let best = null, bd = 1e9;
    for (const [k, c] of this.chunks) if (c.tag === tag) { const d = Math.hypot(c.x - x, c.z - z); c.g.visible = d < R + S * .7; if (tag === 't') { const far = Math.max(Math.abs(c.x - x), Math.abs(c.z - z)) - S / 2 > 45; if (c.far !== far) { c.far = far; for (const m of c.g.children) if (m.isInstancedMesh && m.userData.k !== undefined) { m.geometry = (far ? this.low : this.kinds)[m.userData.k]; m.castShadow = !far && m.userData.cast; } } } else if (tag === 'b') { const far = Math.max(Math.abs(c.x - x), Math.abs(c.z - z)) - S / 2 > 110; if (c.far !== far) { c.far = far; for (const m of c.g.children) m.castShadow = !far && m.material !== SOFT; } } if (d > R + S * 3) { this.scene.remove(c.g); c.g.traverse(m => { if (m.isInstancedMesh) m.dispose(); else if (m.geometry) m.geometry.dispose(); }); this.chunks.delete(k); } }
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
      const key = i + ',' + j, l = cells.get(key); if (!l || this.chunks.has(tag + key)) continue;
      const cx = (i + .5) * S, cz = (j + .5) * S, d = Math.hypot(cx - x, cz - z); if (d > R + S * .7) continue;
      const go = () => { const g = make(l, key); if (!g) return; this.scene.add(g); this.chunks.set(tag + key, { g, x: cx, z: cz, tag }); };
      if (all) go(); else if (d < bd) { bd = d; best = go; }
    }
    if (best) best();
  }
}
