// Cars and walkers around the player. Rules only; trafficview.js draws them.
// Everybody follows a polyline built from the real street network, one street piece at a time.
import { STEP } from './boarding.js';
import { W, hillAt, groundAt, collide, push, buildingAt, nearAt, inRing, asphaltAt, lightAhead, lightOf, hyp } from './world.js';

export const LEVELS = { yok: [0, 0], az: [16, 12], normal: [34, 28], yogun: [52, 44] };
const SPEED = { motorway: 27, motorway_link: 14, trunk: 20, trunk_link: 12, primary: 14, primary_link: 10, secondary: 13, secondary_link: 9, tertiary: 11.5, residential: 8, living_street: 6.5, unclassified: 11 };
const RANK = { motorway: 9, trunk: 8, primary: 7, secondary: 6, tertiary: 5, unclassified: 3, residential: 3, living_street: 2 };
const rank = r => RANK[r.c.replace('_link', '')] ?? 1;
const NOCAR = new Set(['service', 'track', 'road', 'footway', 'path', 'steps', 'pedestrian']);
export const KINDS = [{ n: 'sedan', len: 4.4 }, { n: 'hatch', len: 3.9 }, { n: 'van', len: 5 }, { n: 'taxi', len: 4.4 }, { n: 'tractor', len: 3.5, max: 7 }, { n: 'pickup', len: 4.8 }, { n: 'old', len: 4.3, max: 15 }, { n: 'trailer', len: 7.6, max: 6 }, { n: 'moto', len: 2, wide: .36 }, { n: 'bicycle', len: 1.8, max: 4.6, wide: .34 },
  { n: 'bus', len: 10.4, max: 13, wide: 1.26, road: 7 }, { n: 'refuse', len: 7.8, max: 9, wide: 1.22, road: 6 }, { n: 'scrap', len: 4.8, max: 6.5 }, { n: 'trike', len: 2.8, max: 10, wide: .66 }, { n: 'cotton', len: 7.6, max: 6, wide: 1 }];   // road: narrower ones it turns into only if there is no other way
const PAINT = ['#e9e9e6', '#e9e9e6', '#c3c7ca', '#8d9499', '#3c4247', '#22272c', '#7d2b2b', '#2f4d73', '#d8cdb4', '#4d6650'];
const TINTS = { 3: ['#f0b91c'], 4: ['#b5392c', '#2f66a3', '#3d7a43'], 5: ['#eeeeea', '#eeeeea', '#3d6ea3', '#a9382d', '#c9ccce'], 6: ['#efe9d8', '#efe9d8', '#7d2b2b', '#33553f', '#8fb0c4', '#c9a25c'], 7: ['#b5392c', '#2f66a3'], 8: ['#b8322a', '#26292d', '#2f4d73'], 9: ['#2f66a3', '#7d2b2b', '#33553f', '#26292d'], 10: ['#1f8f95', '#2b62a8'], 11: ['#e08a24', '#2f8a55'], 12: ['#3d6ea3', '#a9382d', '#7f8a5c', '#eeeeea'], 13: ['#b8322a', '#2f66a3', '#3d7a43'], 14: ['#b5392c', '#2f66a3', '#3d7a43'] };
// where the circles lie that stand for a car: two, or four for a long one
const along = c => c.pts ||= (c.wide > 1.1 ? [-.4, -.14, .14, .4] : [-.28, .28]).map(k => k * c.len);
const R = Math.random, pick = a => a[Math.floor(R() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---------- one-time preparation ----------
export function prepareTraffic(stops) {
  const drive = new Map(), walk = new Map(), nb = new Map(), add = (m, a, e) => { let l = m.get(a); if (!l) m.set(a, l = []); l.push(e); };
  for (const r of W.roads) for (let i = 1; i < r.n.length; i++) {
    const a = r.n[i - 1], b = r.n[i], L = hyp(W.nx[a] - W.nx[b], W.nz[a] - W.nz[b]); if (L < .05 || !W.nodeOpen[a] || !W.nodeOpen[b]) continue;   // only open neighbourhoods
    if (!NOCAR.has(r.c)) { add(drive, a, { to: b, r, L }); if (!r.one) add(drive, b, { to: a, r, L }); for (const [p, q] of [[a, b], [b, a]]) { let s = nb.get(p); if (!s) nb.set(p, s = new Set()); s.add(q); } }
    if (r.city && /^(primary|secondary|tertiary|residential|living_street|unclassified)$/.test(r.c) && W.nh[a] + W.nh[b] < .1) { add(walk, a, { to: b, r, L }); add(walk, b, { to: a, r, L }); }
  }
  // drop pieces that only lead into dead ends, so that cars never have to turn round in the street
  const ok = (a, e) => { const u = [W.nx[e.to] - W.nx[a], W.nz[e.to] - W.nz[a]]; return (drive.get(e.to) || []).some(n => n.to !== a && (u[0] * (W.nx[n.to] - W.nx[e.to]) + u[1] * (W.nz[n.to] - W.nz[e.to])) / e.L / n.L > -.6); };
  for (let gone = 1; gone;) { gone = 0; for (const [a, l] of drive) { const k = l.filter(e => ok(a, e)); gone += l.length - k.length; if (k.length) drive.set(a, k); else drive.delete(a); } }
  W.drive = drive; W.walk = walk; W.cross = new Set([...nb].filter(([, s]) => s.size > 2).map(([n]) => n));
  W.crossW = new Map(); for (const [n, l] of drive) if (W.cross.has(n)) W.crossW.set(n, l.reduce((m, e) => Math.max(m, e.r.w), 0) / 2 + 1.9);   // where to wait at a crossing
  const cells = m => { const g = new Map(); for (const n of m.keys()) { const k = Math.floor(W.nx[n] / 100) + ',' + Math.floor(W.nz[n] / 100); add(g, k, n); } return g; };
  W.driveCells = cells(drive); W.walkCells = cells(walk);
  // Zebra crossings are not in OSM. They are placed on long straight pieces of the main city streets.
  W.zebras = [];
  for (const r of W.roads) if (r.city && !r.bridge && /^(primary|secondary|tertiary)$/.test(r.c)) for (let i = 1; i < r.n.length; i++) {
    const a = r.n[i - 1], b = r.n[i], dx = W.nx[b] - W.nx[a], dz = W.nz[b] - W.nz[a], L = hyp(dx, dz); if (L < 34 || !W.nodeOpen[a] || !W.nodeOpen[b] || W.nh[a] + W.nh[b] > .05 || hash(a, b) > Math.min(.75, L / 160)) continue;
    const x = (W.nx[a] + W.nx[b]) / 2, z = (W.nz[a] + W.nz[b]) / 2; if (stops.some(s => hyp(s.px - x, s.pz - z) < 22) || W.zebras.some(q => hyp(q.x - x, q.z - z) < 90)) continue;
    const q = { x, z, dx: dx / L, dz: dz / L, w: r.w, a, b }; W.zebras.push(q); (r.zebra ||= new Map()).set(Math.min(a, b) + ',' + Math.max(a, b), q);
  }
  // Parked cars stand half on the pavement, always in the same places.
  // Every corner counts here, also that of a service road or of a street behind the border.
  const arms = new Map(); for (const r of W.roads) if (!/^(footway|path|steps|pedestrian|track)$/.test(r.c)) for (let i = 1; i < r.n.length; i++) for (const [p, q] of [[r.n[i - 1], r.n[i]], [r.n[i], r.n[i - 1]]]) { let l = arms.get(p); if (!l) arms.set(p, l = new Set()); l.add(q); }
  W.parked = []; const junction = [...arms].filter(([n, l]) => l.size > 2 && W.nodeOpen[n]).map(([n]) => [W.nx[n], W.nz[n]]), jg = new Map(); for (const p of junction) add(jg, Math.floor(p[0] / 20) + ',' + Math.floor(p[1] / 20), p);
  const nearJ = (x, z) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const p of jg.get(Math.floor(x / 20 + i) + ',' + Math.floor(z / 20 + j)) || []) if (hyp(p[0] - x, p[1] - z) < 13.5) return true; return false; };
  for (const r of W.roads) if (r.city && !r.one && /^(residential|living_street|tertiary)$/.test(r.c) && r.w > 5) for (let i = 1; i < r.n.length; i++) {
    const a = r.n[i - 1], b = r.n[i], dx0 = W.nx[b] - W.nx[a], dz0 = W.nz[b] - W.nz[a], L = hyp(dx0, dz0); if (L < 9 || !nearAt(W.nx[a], W.nz[a]) || W.nh[a] + W.nh[b] > .05) continue;
    for (let s = 4, k = 0; s < L - 3; s += 6.2, k++) for (const g of [1, -1]) {
      const h = hash(a * 31 + k, b * 7 + g); if (h > .3) continue; const dx = dx0 / L * g, dz = dz0 / L * g, o = r.w / 2 + 1.08, x = W.nx[a] + dx0 * s / L - dz * o, z = W.nz[a] + dz0 * s / L + dx * o;
      if (nearJ(x, z) || stops.some(q => hyp(q.px - x, q.pz - z) < 17) || W.zebras.some(q => hyp(q.x - x, q.z - z) < 11) || W.buildings.some(q => q.k === 'mosque' && hyp(q.x - x, q.z - z) < q.r + 3)) continue;   // nobody parks in front of the door of a mosque
      if ([-1.5, 0, 1.5].some(u => collide(x + dx * u, z + dz * u, .95, 0) || groundAt(x - dz * .95 + dx * u, z + dx * .95 + dz * u, 0).road)) continue;
      if ([-1.9, 0, 1.9].some(u => asphaltAt(x + dx * u, z + dz * u)) || W.medians.some(m => Math.abs(m.p[0][0] - x) < 300 && inRing(m.p, x, z))) continue;
      const kind = h < .02 ? 2 : h < .038 ? 5 : h < .088 ? 6 : h < .165 ? 0 : h < .181 ? 8 : h < .196 ? 9 : 1, C = TINTS[kind] || PAINT; W.parked.push({ x, z, yaw: Math.atan2(-dx, -dz), kind, color: C[Math.floor(hash(a + k, g * 77 + b) * C.length)] });
      for (const u of kind > 7 ? [0] : [-1.15, 1.15]) W.post.add(x + dx * u - 3, z + dz * u - 3, x + dx * u + 3, z + dz * u + 3, [x + dx * u, z + dz * u, .86]);
    }
  }
}

// How far from the middle of the street people walk on piece e, right (0) and left (1): on the pavement, not on the asphalt, in a planted median or in a house.
// 0 = there is no pavement on that side.
function pavement(a, e) {
  if (e.pave) return e.pave; const x = W.nx[a], z = W.nz[a], u = (W.nx[e.to] - x) / e.L, v = (W.nz[e.to] - z) / e.L, M = W.medians.filter(m => m.p.some(q => hyp(q[0] - x, q[1] - z) < e.L + 60)), T = [.03, .18, .35, .5, .65, .82, .97];
  const bad = o => { let n = 0; for (const t of T) { const X = x + u * e.L * t - v * o, Z = z + v * e.L * t + u * o; if (asphaltAt(X, Z) || buildingAt(X, Z) || M.some(m => inRing(m.p, X, Z) || inRing(m.p, X - v * .6, Z + u * .6) || inRing(m.p, X + v * .6, Z - u * .6))) n++; } return n; };
  return e.pave = [1, -1].map(s => { let best = 0, bn = 3; for (const o of [2, 2.6, 1.5, 3.3, 4.1, 5]) { const n = bad(s * (e.r.w / 2 + o)); if (n < bn) { bn = n; best = e.r.w / 2 + o; if (!n) break; } } return best; });
}
// ---------- a path that grows while it is followed ----------
// off(r) = distance to the right of the street's middle line
class Path {
  constructor(a, e, off) { this.p = []; this.off = off; this.a = a; this.e = e; this.end = false; const u = this.dir(a, e), o = off(e.r, this, e); this.put(W.nx[a] - u[1] * o, W.nz[a] + u[0] * o, W.nh[a], 99, -1, e.r); }
  dir(a, e) { return [(W.nx[e.to] - W.nx[a]) / e.L, (W.nz[e.to] - W.nz[a]) / e.L]; }
  put(x, z, h, cap, node, r) { const q = this.p[this.p.length - 1], d = q ? hyp(x - q.x, z - q.z) : 0; if (q && d < .05) return; const g = hillAt(x, z); this.p.push({ x, z, y: h + (g > .05 ? g + .35 : 0), s: q ? q.s + d : 0, cap, node, r }); }
  get last() { return this.p[this.p.length - 1].s; }
  // add the corner at the far end of the current piece, then move on to piece n (or stop there)
  next(n) {
    const u = this.dir(this.a, this.e), t = this.e.to, x = W.nx[t], z = W.nz[t], h = W.nh[t], r = this.e.r, o = this.off(r, this, this.e), J = W.cross.has(t) ? t : -1;
    if (!n) { this.put(x - u[1] * o, z + u[0] * o, h, 99, J, r); this.end = true; return; }
    const v = this.dir(t, n), o2 = this.off(n.r, this, n), c = clamp(u[0] * v[0] + u[1] * v[1], -1, 1), ang = Math.acos(c), k = Math.max(.55, Math.cos(ang / 2)), cap = ang < .2 ? 99 : clamp(12 * (1 - ang / 2), 3.1, 12);
    let mx = -u[1] - v[1], mz = u[0] + v[0]; const l = hyp(mx, mz) || 1, m = (o + o2) / 2 / k; mx = x + mx / l * m; mz = z + mz / l * m;
    if (ang > .3) { const q = Math.min(4, this.e.L * .4), w = Math.min(4, n.L * .4); this.put(mx - u[0] * q, mz - u[1] * q, h, cap, J, r); this.put(mx + (v[0] * w - u[0] * q) * .27, mz + (v[1] * w - u[1] * q) * .27, h, cap, -1, n.r); this.put(mx + v[0] * w, mz + v[1] * w, h, cap, -1, n.r); } else this.put(mx, mz, h, cap, J, n.r);
    this.a = t; this.e = n;
  }
  trim(s) { while (this.p.length > 3 && this.p[1].s < s) this.p.shift(); }
  at(s, o) {
    const p = this.p; let i = 1; while (i < p.length - 1 && p[i].s < s) i++; const a = p[i - 1], b = p[i] || a, l = b.s - a.s || 1, t = (s - a.s) / l, k = clamp(t, -3, 1);
    o.x = a.x + (b.x - a.x) * k; o.z = a.z + (b.z - a.z) * k; o.y = a.y + (b.y - a.y) * clamp(t, 0, 1); o.dx = (b.x - a.x) / l; o.dz = (b.z - a.z) / l; o.r = b.r; return o;
  }
}
const A = {}, B = {}, C = {};
// where the bus will be in a moment: cars wait for the room it needs in a corner
const SOON = { x: 0, z: 0, fx: 0, fz: 1 }, SPAN = [-2.2, 1, 3];

const COME = Array.from({ length: 9 }, () => ({ x: 0, z: 0 }));   // the way of the bus over the next three seconds
const NEAR = [], BUS = [-2.5, 0, 2.5], MAN = [0];   // what may be in the way of the car that is thinking, and where along its length it is tested
export class Traffic {
  constructor(emit, touch) { this.emit = emit; this.cars = []; this.walkers = []; this.level = 'normal'; this.radius = touch ? 270 : 400; this.scale = touch ? .75 : 1; this.tick = 0; this.wait = 0; this.clock = 0; }
  clear() { this.cars.length = this.walkers.length = 0; }
  fill(v) { this.clear(); for (let i = 0; i < 260; i++) this.populate(v, true); }

  // ---------- who is around ----------
  spot(cells, v, r0, r1) { const a = R() * 6.283, d = Math.sqrt(r0 * r0 + R() * (r1 * r1 - r0 * r0)), l = cells.get(Math.floor((v.x + Math.cos(a) * d) / 100) + ',' + Math.floor((v.z + Math.sin(a) * d) / 100)); return l ? pick(l) : -1; }
  hidden(v, x, z, first) { const dx = x - v.x, dz = z - v.z, d = hyp(dx, dz); return first ? d > 24 : d > this.radius * .62 || d > 65 && (dx * v.fx + dz * v.fz) / d < -.35; }
  populate(v, first) {
    const [nc, nw] = LEVELS[this.level] || LEVELS.normal;
    if (this.cars.length < nc * this.scale) {
      const n = this.spot(W.driveCells, v, 20, this.radius), e = n >= 0 && pick(W.drive.get(n)), big = e && rank(e.r);
      if (e && R() < .25 + big * .1 && this.hidden(v, W.nx[n], W.nz[n], first) && !this.cars.some(c => hyp(c.x - W.nx[n], c.z - W.nz[n]) < 16)) this.addCar(n, e);
    }
    if (this.walkers.length < nw * this.scale) {
      const n = this.spot(W.walkCells, v, 12, 130); if (n >= 0 && (first || hyp(W.nx[n] - v.x, W.nz[n] - v.z) > 75 || this.hidden(v, W.nx[n], W.nz[n]))) this.addWalker(n, pick(W.walk.get(n)));
    }
  }
  addCar(n, e) {
    const rural = !e.r.city && /tertiary|unclassified|residential/.test(e.r.c), h = R(), wide = e.r.w >= 7, sole = k => !this.cars.some(c => c.kind === k), rare = (k, ok, or) => ok && sole(k) ? k : or, kind = rural && R() < .22 ? h < .33 ? 7 : h < .66 ? 14 : 4 : h > .965 ? rare(10, e.r.city && wide && rank(e.r) < 8, 0) : h > .945 ? rare(11, e.r.city && e.r.w >= 6 && rank(e.r) < 8, 1) : h > .92 ? rare(12, e.r.city && rank(e.r) < 7, 5) : h > .89 ? rare(13, rank(e.r) < 7, 8) : h < .12 ? 3 : h < .25 ? 2 : h < .34 ? 5 : h < .46 ? 6 : h < .53 ? 8 : h < .56 && e.r.city && e.r.w >= 7 && rank(e.r) < 7 ? 9 : h < .78 ? 0 : 1, K = KINDS[kind], lane = R() < .5 ? 1 : -1;
    const off = r => kind === 9 ? r.w / 2 - .6 : kind === 4 || kind === 7 || kind === 14 ? Math.max(r.one ? 0 : r.w / 4, r.w / 2 - 1.2) : r.one ? (r.w >= 8 ? (r.round ? 1 : lane) * r.w / 4 : 0) : r.w / 4;   // on a roundabout everybody keeps to the outer lane: who left it from the inner one cut across the bus
    const c = { kind, len: K.len, max: K.max || 99, wide: K.wide || .92, need: K.road || 0, color: pick(TINTS[kind] || PAINT), path: new Path(n, e, off), s: K.len * .6, v: 0, a: 0, lat: 0, latT: 0, style: .85 + R() * .3, hug: 0, nod: 0, lean: 0, stop: false, halt: 0, still: 0, ghost: 0, jt: 0, ox: 0, oz: 0, spin: 0, passing: null, honk: 0, seed: R() };
    this.grow(c); c.v = (SPEED[e.r.c] || 8) * .6; if (c.path.last < 14) return; this.pose(c); this.cars.push(c);
  }
  exits(a, e) { return (W.drive.get(e.to) || []).filter(n => n.to !== a); }
  grow(c) {
    const P = c.path;
    while (!P.end && P.last < c.s + 75) {
      const u = P.dir(P.a, P.e), o = this.exits(P.a, P.e).map(n => { const v = P.dir(P.e.to, n), d = u[0] * v[0] + u[1] * v[1]; return { n, w: d < -.6 ? 0 : (1 + Math.max(0, d) * 3) * (1 + rank(n.r)) * (n.r === P.e.r || n.r.name && n.r.name === P.e.r.name ? 2 : 1) * (this.exits(P.e.to, n).length ? 1 : .02) * (n.r.w < c.need ? .0005 : 1) * (c.need ? Math.max(.01, d ** 3) : 1) }; }).filter(q => q.w > 0);
      let k = R() * o.reduce((s, q) => s + q.w, 0), t = null; for (const q of o) { t = q.n; if ((k -= q.w) <= 0) break; } P.next(t);
    }
  }
  pose(c) {
    const h = c.len * .3; c.path.at(c.s + h, A); c.path.at(c.s - h, B); const dx = A.x - B.x, dz = A.z - B.z, l = hyp(dx, dz) || 1; c.fx = dx / l; c.fz = dz / l; c.yaw = Math.atan2(-c.fx, -c.fz);
    c.x = (A.x + B.x) / 2 - c.fz * c.lat + c.ox; c.z = (A.z + B.z) / 2 + c.fx * c.lat + c.oz; c.y = (A.y + B.y) / 2; c.pitch = Math.atan2(A.y - B.y, l); c.road = A.r;
  }

  // ---------- driving ----------
  think(c, v, dt) {
    const P = c.path, half = c.len / 2, reach = Math.min(48, 9 + c.v * 2.6); let goal = Math.min(c.max, (SPEED[c.road?.c] || 8) * c.style), gap = 1e9, lead = 0, who = null;
    for (const q of P.p) if (q.s > c.s && q.s < c.s + 60 && q.cap < 99) goal = Math.min(goal, Math.sqrt(q.cap * q.cap + 2 * 1.9 * Math.max(0, q.s - c.s - 2)));
    if (P.end) { const d = P.last - c.s - half - 1; goal = Math.min(goal, Math.sqrt(2 * 1.6 * Math.max(0, d))); if (d < 16) c.latT = (c.road?.w || 6) / 2 + .8 - (c.road?.one ? 0 : (c.road?.w || 6) / 4); }   // a dead end: park at the kerb
    // things in the way, tested along the path this car is going to take
    NEAR.n = 0; const far = (reach + 9) ** 2, see = (o, r, pts, fx, fz, sp) => { const ex = o.x - c.x, ez = o.z - c.z; if (ex * ex + ez * ez >= far) return; const q = NEAR[NEAR.n] ||= {}; NEAR.n++; q.o = o; q.r = r; q.pts = pts; q.sp = sp * (fx * c.fx + fz * c.fz); };
    c.hug = 0;
    if (Math.abs(v.y - c.y) < 3) {
      const dx = v.x - c.x, dz = v.z - c.z, f = dx * c.fx + dz * c.fz, al = v.fx * c.fx + v.fz * c.fz, w = c.road?.w || 6;
      const left = v.signal < 0, out = v.v > .3 && v.v < (left ? 9 : 7) && al > .8 && f - half - 3.5 > Math.max(0, c.v - v.v) ** 2 / 10;   // the bus pulls out from the kerb: who can still brake does not squeeze past a hand's breadth away, and keeps behind its left indicator
      see(v, out ? left ? 2 : 1.5 : 1.15, BUS, v.fx, v.fz, v.v);
      const F = -dx * v.fx - dz * v.fz, S = dx * v.fz - dz * v.fx;   // where this car is, seen from the bus; one that is already before it drives on and does not stop there
      if (v.v > .5 && v.v < 7 && al < .8 && (al > -.8 || Math.abs(v.turn) > .12) && !(F > 2 && Math.abs(S) < 2.8)) see(SOON, 1.25, SPAN, SOON.fx, SOON.fz, 0);
      // the bus comes the other way: keep well to the right, and slowly where the street is narrow
      if (al < -.3 && f > -6 && f < 42 && Math.abs(-dx * c.fz + dz * c.fx) < 7 && !c.road?.one) { c.hug = clamp(w / 4 - .97, 0, .9); if (w < 7.5 && f > 0 && f < 24) goal = Math.min(goal, 6.5); }
      // side by side with the standing bus and nobody gets on: after a while move over and leave it room
      const aside = -dx * c.fz + dz * c.fx; c.pin = !v.doorOpen && Math.abs(v.v) < .5 && c.v < .3 && al > .7 && Math.abs(f) < 7 && Math.abs(aside) > .9 && Math.abs(aside) < 2.7 ? (c.pin || 0) + dt : 0; if (c.pin > 5) c.hug = aside < 0 ? .9 : -.9;
    }
    for (const d of this.cars) if (d !== c && Math.abs(d.y - c.y) < 3 && !(c.ghost > 0)) see(d, d.wide, along(d), d.fx, d.fz, d.v);
    for (const w of this.walkers) if (w.onRoad || w.waiting && (w.x - c.x) * c.fx + (w.z - c.z) * c.fz > 4 + c.v * c.v / 6) see(w, w.waiting ? 1.5 : .55, MAN, 0, 0, 0);
    if (NEAR.n) scan: for (let d = half * .6; d < reach; d += 1.6) {
      P.at(c.s + d, C); const x = C.x - C.dz * c.lat, z = C.z + C.dx * c.lat;
      for (let i = 0; i < NEAR.n; i++) for (const k of NEAR[i].pts) { const q = NEAR[i]; const f = q.o.fx || 0, g = q.o.fz || 0; if (hyp(q.o.x + f * k - x, q.o.z + g * k - z) < q.r + c.wide + .06) { gap = Math.max(.05, d - half - .6); lead = Math.max(0, q.sp); who = q.o === SOON ? v : q.o; break scan; } }
    }
    // giving way at junctions
    const J = P.p.find(q => q.node >= 0 && q.s > c.s - 2 && q.s < c.s + 26); c.yield = false;
    if (J && J.s - c.s > half + 2) {
      const jx = W.nx[J.node], jz = W.nz[J.node], mine = rank(c.road || J.r); c.jt = c.v < 1 ? c.jt + dt : Math.max(0, c.jt - dt * .5);
      const clash = o => { const ring = o.road?.round; if (c.road?.round && !ring) return false; const dx = jx - o.x, dz = jz - o.z, d = hyp(dx, dz), dir = o.fx * c.fx + o.fz * c.fz, al = dir > .75 && o.road !== c.road && Math.abs(-(o.x - c.x) * c.fz + (o.z - c.z) * c.fx) > 2.2 ? 0 : Math.abs(dir); /* two streets that run together at a sharp angle cross too */ const sp = Math.abs(o.v); if (ring && !c.road?.round && d < 17 && sp > .4) return c.jt < 14; if (al > .75) return false; if (d < 8 && sp > .4) return c.jt < 9; if (c.jt > 6) return false; const to = (dx * o.fx + dz * o.fz) / (d || 1); if (to < .6 || d > 10 + sp * 2.6 || sp < .6) return false; if (o === v && (sp > 5.5 || (c.road?.w || 6) < 7.5)) return true; /* in a narrow side street the two do not fit round one corner: the bus goes first */ const his = rank(o.road || J.r); return his > mine || his === mine && o.fx * -c.fz + o.fz * c.fx < 0; };   // equal streets: the right goes first
      const vx = jx - v.x, vz = jz - v.z, vd = hyp(vx, vz), wide = vd < 17 && v.v > .5 && (Math.abs(v.turn) > .1 || v.signal) && v.fx * c.fx + v.fz * c.fz < .75 && (vx * v.fx + vz * v.fz > -3) && c.jt < 10;   // the bus turns here
      if (wide || clash(v) || this.cars.some(o => o !== c && hyp(o.x - jx, o.z - jz) < 60 && clash(o))) { const stop = J.s - c.s - half - Math.max(wide ? 7.5 : 5, W.crossW.get(J.node) || 0, vd < 45 ? Math.min(8, 4.6 / Math.sqrt(Math.max(.1, 1 - (v.fx * c.fx + v.fz * c.fz) ** 2))) : 0); if (stop > -3) { c.yield = true; goal = Math.min(goal, Math.sqrt(2 * 2.2 * Math.max(0, stop))); } }
    } else c.jt = 0;
    // The bus comes the other way and my way leads across its own (a turn to the left, two streets that meet at a sharp angle): it goes first, as long as I can still stop before its lane
    if (v.v > 2 && c.jt < 9 && Math.abs(v.y - c.y) < 3 && v.fx * c.fx + v.fz * c.fz < -.5 && P.p.some(q => q.node >= 0 && q.s > c.s - 6 && q.s < c.s + 28)) {
      const f = (c.x - v.x) * v.fx + (c.z - v.z) * v.fz, R2 = (1.3 + c.wide) ** 2; if (f > 3 && f < 50) cut: for (let d = half * .6; d < reach; d += 1.6) {
        P.at(c.s + d, C); const x = C.x - C.dz * c.lat, z = C.z + C.dx * c.lat, T = d / Math.max(2.5, c.v); for (let i = 1; i < COME.length; i++) { const a = COME[i - 1], b = COME[i], ex = b.x - a.x, ez = b.z - a.z, k = clamp(((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1), 0, 1), gx = x - a.x - ex * k, gz = z - a.z - ez * k; if (gx * gx + gz * gz > R2 || T + 1.6 < (i - 1 + k) * .4) continue; const stop = d - half - 1; if (stop > -1 || c.v < 4) { c.yield = true; c.jt = c.v < 1 ? c.jt + dt : c.jt; goal = Math.min(goal, Math.sqrt(2 * 2.6 * Math.max(0, stop))); } break cut; }
      }
    }
    // traffic lights: stop at the line, and do not lose patience in the queue
    const T = lightAhead(c.x, c.z, c.fx, c.fz, 55), lit = T ? lightOf(T.l, T.q, this.clock) : 2; c.lit = !!T;
    if (T && T.d > half - 1 && (lit === 0 || lit === 1 && T.d - half > c.v * c.v / 6)) { goal = Math.min(goal, Math.sqrt(2 * 2.2 * Math.max(0, T.d - half - 1.4))); c.still = 0; }
    // pass something that is standing still, if nobody is coming the other way
    if (who && !c.passing && (!T || lit === 2 && c.still > 3) && gap < 13 && Math.abs(who.v ?? 9) < .4 && !(who.len && (who.yield || who.v > 0 && !who.halt)) && (who === v ? v.doorOpen && v.signal >= 0 || v.hazard || c.still > 14 : who.halt > 0) && !J && who.fx * c.fx + who.fz * c.fz > .2) {
      const side = -(who.x - c.x) * c.fz + (who.z - c.z) * c.fx + c.lat, need = side - (who === v ? 1.15 : .95) - .98 - .35, r = c.road, lane = r.one ? 0 : r.w / 4;
      const clear = ![...this.cars, v].some(o => { const f = (o.x - c.x) * c.fx + (o.z - c.z) * c.fz; return o !== c && o !== who && f > 0 && f < 62 && o.fx * c.fx + o.fz * c.fz < -.3 && hyp(o.x - c.x, o.z - c.z) < 64; });
      if (clear && need + lane > -(r.w / 2 - .7)) { c.passing = who; c.latT = Math.min(0, need); }
    }
    if (c.passing) { const f = (c.passing.x - c.x) * c.fx + (c.passing.z - c.z) * c.fz; if (f < -(half + 4.5) || Math.abs(f) > 40) { c.passing = null; c.latT = 0; } else if (who === c.passing && f > half + 4 && gap < 3 && Math.abs(c.lat - c.latT) > .3) { gap = Math.max(gap, 1.2); goal = Math.min(goal, 2); lead = 1.5; } }
    // met the bus head-on while passing: give up, back off and return to the lane
    if (c.passing && c.passing !== v && c.still > 2 && !c.back && v.fx * c.fx + v.fz * c.fz < -.3) { const f = (v.x - c.x) * c.fx + (v.z - c.z) * c.fz; if (f > 0 && f < 16) { c.passing = null; c.latT = 0; c.back = 3; c.hold = 8; } }
    if (c.halt > 0 || c.hold > 0) goal = 0;
    c.hold = Math.max(0, (c.hold || 0) - dt);
    // nose to nose with the bus: back up a little and let it through
    if (who === v && c.still > 5 && gap < 4 && Math.abs(v.v) < .5 && (v.fx * c.fx + v.fz * c.fz < .7 || (v.x - c.x) * c.fx + (v.z - c.z) * c.fz < 5.2) && !c.back && !c.path.end) { c.back = 2.6; c.hold = 7; }
    const want = 2 + c.v * 1.15 + c.v * (c.v - lead) / 4, free = goal > .1 ? 1 - (c.v / goal) ** 4 : -3; c.a = clamp(1.9 * (free - (gap < 1e8 ? (Math.max(1.2, want) / gap) ** 2 : 0)), gap < 2 + c.v * c.v / 9 ? -7.5 : -4.2, 1.9); if (gap < 1.3 && lead < .5) c.a = Math.min(c.a, -5);
    if (who?.len && who !== v && who.back > 0 && gap < 6 && !c.back && !P.end && who.fx * c.fx + who.fz * c.fz > .3) { c.back = who.back + 1.2; c.hold = 6; }   // make room for the one in front
    c.still = P.end || c.back || c.v > 1 ? 0 : c.v < .3 ? c.still + dt : Math.max(0, c.still - dt * 3);   /* creeping a little is still standing */ c.ghost = c.still > 11 && who !== v && who?.len ? 3 : Math.max(0, c.ghost - dt);
    c.honk -= dt; if (who === v && c.still > (v.doorOpen ? 18 : 8) && c.honk < 0 && !v.hazard) { c.honk = 16 + R() * 14; this.emit('honk', hyp(c.x - v.x, c.z - v.z)); }
    c.turn = 0; for (const q of P.p) if (q.s > c.s && q.s < c.s + 24 && q.cap < 8 && q.node >= 0) { P.at(q.s + 7, C); const t = (C.x - c.x) * -c.fz + (C.z - c.z) * c.fx; c.turn = Math.abs(t) > 3 ? Math.sign(t) : 0; }
  }

  // ---------- walkers ----------
  addWalker(n, e) {
    { const c = pavement(n, e); if (!c[0] && !c[1]) return; }   // a street without pavement
    const w = { side: R() < .5 ? 1 : -1, s: 0, pace: 1.05 + R() * .55, v: 0, swing: 0, phase: R() * 6, seed: R(), onRoad: false, waiting: false, fx: 0, fz: 1, dodge: 0, px: 0, pz: 0, t: 0, lane: (R() - .5) * .8, lat: 0, latT: 0, slow: 9 }; w.lat = w.latT = w.lane; w.path = new Path(n, e, (r, P, q) => { const c = pavement(q === e && P.p.length === 0 ? n : P.e === q ? P.a : P.e.to, q); if (!c[w.side > 0 ? 0 : 1] && c[w.side > 0 ? 1 : 0]) w.side *= -1; return w.side * (c[w.side > 0 ? 0 : 1] || r.w / 2 + 2); }); this.stroll(w); w.s = R() * Math.min(e.L, 30); this.place(w, 0); if (!buildingAt(w.x, w.z) && !this.walkers.some(o => hyp(o.x - w.x, o.z - w.z) < 1.2)) this.walkers.push(w);
  }
  stroll(w) {
    const P = w.path; while (!P.end && P.last < w.s + 30) {
      const e = P.e, z = e.r.zebra?.get(Math.min(P.a, e.to) + ',' + Math.max(P.a, e.to)); if (z && !e.r.one && R() < .55) { const u = P.dir(P.a, e), o = e.r.w / 2 + 2; P.put(z.x - u[1] * o * w.side, z.z + u[0] * o * w.side, 0, 99, -1, e.r); w.side *= -1; P.put(z.x - u[1] * o * w.side, z.z + u[0] * o * w.side, 0, 99, -1, e.r); }
      const u = P.dir(P.a, e), o = W.walk.get(e.to).filter(n => n.to !== P.a), ok = o.filter(n => { const c = pavement(e.to, n); if (!c[0] && !c[1]) return false; const v = P.dir(e.to, n), k = u[0] * v[0] + u[1] * v[1], r = -u[1] * v[0] + u[0] * v[1]; return k > .5 || r * w.side > .3; }); P.next(pick(ok.length ? ok : o.filter(n => pavement(e.to, n).some(Boolean))) || null);
    }
  }
  place(w, dt) {
    const t = 1 - Math.exp(-dt * 4.5); w.path.at(w.s, A); w.fx += (A.dx - w.fx) * (dt ? t : 1); w.fz += (A.dz - w.fz) * (dt ? t : 1); const ox = w.x, oz = w.z, X = A.x - w.fz * w.lat, Z = A.z + w.fx * w.lat; collide(X, Z, .32, 0); const ex = push.x - X, ez = push.z - Z, l = hyp(ex, ez), m = l > 2.4 ? 2.4 / l : 1, ux = ex * m - w.px, uz = ez * m - w.pz, k = dt ? Math.min(1, dt * 6, dt * 2 / (hyp(ux, uz) || 1)) : 1; w.px += ux * k; w.pz += uz * k;
    w.x = X + w.px + (w.dx || 0); w.z = Z + w.pz + (w.dz || 0); const mx = (w.x - ox) / dt, mz = (w.z - oz) / dt, sp = hyp(mx, mz); if (!dt || w.yaw === undefined) w.yaw = Math.atan2(-w.fx, -w.fz); else if (sp > .25 && sp < 6) { let q = (Math.atan2(-mx, -mz) - w.yaw) % 6.28319; if (q > 3.14159) q -= 6.28319; if (q < -3.14159) q += 6.28319; w.yaw += clamp(q * Math.min(1, dt * 9), -dt * 4.5, dt * 4.5); }
  }
  // which line on the pavement is free: round other people, the queue and the shelter; slower when there is no room
  plan(w) {
    const B = [], far = 5.5, lat = w.lat; w.slow = 9;
    const see = (o, r, sp) => { const dx = o.x - w.x, dz = o.z - w.z; if (dx * dx + dz * dz > 36) return; const f = dx * w.fx + dz * w.fz, side = -dx * w.fz + dz * w.fx; if (f < -.45 || f > far || Math.abs(side) > 3 || sp > .2 && f > 1.2 && w.pace - sp < .12) return; B.push([lat + side - r, lat + side + r]); if (f > .05 && f < 1.05 && Math.abs(side) < .42) w.slow = Math.min(w.slow, f < .55 ? Math.max(0, sp) * .8 : Math.max(.25, sp)); };
    for (const o of this.walkers) if (o !== w) see(o, .6, (o.fx * w.fx + o.fz * w.fz) * o.v);
    const F = this.flow; if (F) {
      for (const p of F.people) if (!p.b.bus && p.does !== 'gone') see(p.b, .62, 0);
      for (const s of F.line.stops) { const dx = s.x - w.x, dz = s.z - w.z; if (dx * dx + dz * dz > 90) continue; const f = dx * w.fx + dz * w.fz, al = s.dx * w.fx + s.dz * w.fz; if (Math.abs(al) < .7 || f < -2.4 || f > 8.5) continue; const r = lat - dx * w.fz + dz * w.fx; B.push(al > 0 ? [r - .95, r + 1.42] : [r - 1.42, r + .95]); }
    }
    const g = w.waiting ? 0 : 1, free = c => !B.some(b => c > b[0] + .01 && c < b[1] - .01) && Math.abs(c) < 2.1 && (Math.abs(c) < .5 || w.onRoad || !this.road(w.x - w.fz * (c - lat) + w.fx * g, w.z + w.fx * (c - lat) + w.fz * g));
    let best = null, bs = 1e9; for (const c of [w.lane, ...B.flat()]) { const k = Math.abs(c - w.lane) * .4 + Math.abs(c - lat) + (c < lat ? .02 : 0); if (k < bs && free(c)) { bs = k; best = c; } } w.latT = best ?? lat;
  }
  // the end of the pavement: turn round and walk back
  back(w) { const P = w.path, x = w.x, z = w.z, side = w.side; w.side = -side; const Q = new Path(P.e.to, { to: P.a, r: P.e.r, L: P.e.L }, P.off); Q.at(0, A); if (hyp(A.x - P.p.at(-1).x, A.z - P.p.at(-1).z) > .6) { w.side = side; return false; } w.s = Math.max(0, P.last - w.s); w.path = Q; w.fx *= -1; w.fz *= -1; w.lat *= -1; w.latT *= -1; w.lane *= -1; this.stroll(w); return true; }
  road(x, z) { const g = groundAt(x, z, 0); if (!g.seg || NOCAR.has(g.road.c)) return false; const s = g.seg, ax = W.nx[s.a], az = W.nz[s.a], dx = W.nx[s.b] - ax, dz = W.nz[s.b] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return hyp(x - ax - dx * t, z - az - dz * t) < g.road.w / 2; }
  mind(w, v) {
    w.onRoad = this.road(w.x, w.z); w.path.at(w.s + 1.1, C); w.waiting = false;
    if (!w.onRoad && this.road(C.x + w.px, C.z + w.pz)) { const risk = o => { const dx = C.x - o.x, dz = C.z - o.z, d = hyp(dx, dz), sp = Math.abs(o.v); return d < 5.5 && sp > .3 || sp > .8 && d < 5 + sp * 3.4 && (dx * o.fx + dz * o.fz) * Math.sign(o.v || 1) / (d || 1) > .55; }; w.waiting = risk(v) || this.cars.some(risk); }
  }

  // ---------- one physics step ----------
  step(dt, v) {
    { const t = .9, y = v.yaw + v.turn * t * .6, d = v.v * t; SOON.fx = -Math.sin(v.yaw + v.turn * t); SOON.fz = -Math.cos(v.yaw + v.turn * t); SOON.x = v.x - Math.sin(y) * d; SOON.z = v.z - Math.cos(y) * d; SPAN[2] = 3 + Math.min(4, Math.max(0, v.v) * .7); let a = v.yaw, x = v.x + v.fx * 2.6, z = v.z + v.fz * 2.6; for (const q of COME) { q.x = x; q.z = z; x -= Math.sin(a) * v.v * .4; z -= Math.cos(a) * v.v * .4; a += v.turn * .32; } }
    this.tick++; this.clock += dt; this.signal(v); if ((this.wait -= dt) <= 0) { this.wait = .12; this.populate(v, false); }
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i]; if ((this.tick + i) % 4 === 0) { this.grow(c); this.think(c, v, dt * 4); c.path.trim(c.s - 12); }
      c.halt = Math.max(0, c.halt - dt); c.v = Math.max(0, c.v + c.a * dt); c.s += c.v * dt; if (c.back > 0) { c.back = Math.max(0, c.back - dt); const bx = c.x - c.fx * (c.len / 2 + 2), bz = c.z - c.fz * (c.len / 2 + 2); if (c.s > c.path.p[0].s + c.len && !this.cars.some(o => o !== c && hyp(o.x - bx, o.z - bz) < 3)) c.s -= 1.7 * dt; } c.spin += c.v * dt / .32; const dl = c.latT + (c.passing ? 0 : c.hug) - c.lat; c.lat += clamp(dl, -1, 1) * Math.min(1, c.v * .3 + (c.hug > c.lat || c.pin > 5 ? .12 : 0) + (c.path.end ? .3 : 0) + (c.back ? .9 : 0)) * dt * 1.9; if (!c.halt) { c.ox *= 1 - dt * .6 * Math.min(1, c.v); c.oz *= 1 - dt * .6 * Math.min(1, c.v); } const yaw = c.yaw; this.pose(c); let tw = c.yaw - yaw; if (tw > 3.14) tw -= 6.28319; else if (tw < -3.14) tw += 6.28319; const q5 = Math.min(1, dt * 5); c.nod += (clamp(c.v < .05 ? 0 : c.a * .0045, -.022, .01) - c.nod) * q5; c.lean += (clamp(-tw / dt * c.v * .007, -.03, .03) - c.lean) * q5;
      if (c.a < -1 || c.v < .15) c.stop = true; else if (c.a > -.35) c.stop = false;   // brake lamps do not flicker
      const d = hyp(c.x - v.x, c.z - v.z); if (d > this.radius + 50 || (c.path.end && c.path.last - c.s < 8 || c.still > 30 && c.still < 1e9) && d > 60 && this.hidden(v, c.x, c.z, false)) this.cars.splice(i, 1);
    }
    for (let i = this.walkers.length - 1; i >= 0; i--) {
      const w = this.walkers[i]; if ((this.tick + i) % 8 === 0) { this.stroll(w); this.mind(w, v); w.path.trim(w.s - 3); } if ((this.tick + i) % 4 === 0) this.plan(w);
      const halt = w.waiting || w.dodge > 0 && Math.abs(v.v) > .3; w.held = !halt && w.v < .12 && w.slow < .2 ? (w.held || 0) + dt : 0; if (w.held > 1.2) w.squeeze = 2.2; else if (w.squeeze > 0) w.squeeze -= dt;   // two who face each other on a narrow pavement: after a moment they pass shoulder to shoulder
      const go = halt ? 0 : Math.min(w.squeeze > 0 ? Math.max(.6, w.slow) : w.slow, w.pace * (w.onRoad ? 1.35 : 1)); w.lat += clamp(w.latT - w.lat, -1, 1) * Math.min(1, dt * 2.5) * (.5 + .5 * Math.min(1, w.v)); w.v += (go - w.v) * Math.min(1, dt * 6); w.s += w.v * dt; w.swing += (Math.min(1, w.v * 1.1) - w.swing) * Math.min(1, dt * 9); w.phase += w.v * dt * STEP / Math.max(.3, w.swing); w.dodge = Math.max(0, w.dodge - dt); if (!w.dodge) { w.dx = (w.dx || 0) * (1 - dt * 1.5); w.dz = (w.dz || 0) * (1 - dt * 1.5); } this.place(w, dt); this.dodge(w, v, dt);
      const d = hyp(w.x - v.x, w.z - v.z); if (d > 165 || w.path.end && w.path.last - w.s < .5 && !this.back(w)) this.walkers.splice(i, 1);
    }
    this.contact(v);
  }
  // the bus drove over the line at red
  signal(v) { const q = lightAhead(v.x + v.fx * 3.2, v.z + v.fz * 3.2, v.fx, v.fz, 9), was = this.line; if (was && v.v > 1 && !was.done) { const d = (was.q.x - v.x - v.fx * 3.2) * was.q.dx + (was.q.z - v.z - v.fz * 3.2) * was.q.dz; if (d < 0) { was.done = true; if (lightOf(was.l, was.q, this.clock) === 0) this.emit('red'); } } if (q && q.d > .3) this.line = q; else if (!q) this.line = null; }
  // people always jump clear of the bus; who only stands at the kerb takes a step back and is not frightened
  dodge(w, v, dt) {
    if (v.y > 2) return; const rx = w.x - v.x, rz = w.z - v.z, f = rx * v.fx + rz * v.fz, r = -rx * v.fz + rz * v.fx, sp = Math.abs(v.v), ahead = sp > 1 ? sp * .55 : .2; if (f * Math.sign(v.v || 1) > 3.6 + ahead || f * Math.sign(v.v || 1) < -3.7 || Math.abs(r) > 1.75) return;
    const s = Math.sign(r) || 1, m = Math.min(1.8 - Math.abs(r), dt * (3.5 + sp * .5)); w.dx = (w.dx || 0) - v.fz * s * m; w.dz = (w.dz || 0) + v.fx * s * m; if (sp > 2.2 && !w.dodge && (w.onRoad || Math.abs(r) < 1.25)) this.emit('scare', w); w.dodge = 1.1;
  }
  contact(v) {
    for (const c of this.cars) {
      if (Math.abs(c.x - v.x) > 10 || Math.abs(c.z - v.z) > 10 || Math.abs(c.y - v.y) > 2) continue;
      const e = v.spec.length / 2 - 1.1; for (const o of [e, 0, -e]) for (const k of along(c)) {
        const dx = v.x + v.fx * o - c.x - c.fx * k, dz = v.z + v.fz * o - c.z - c.fz * k, d = hyp(dx, dz) || .01, m = 1.08 + c.wide - d; if (m <= 0) continue; const nx = dx / d, nz = dz / d;
        v.x += nx * m * .45; v.z += nz * m * .45; c.ox -= nx * m * .55; c.oz -= nz * m * .55; c.x -= nx * m * .55; c.z -= nz * m * .55;
        const into = (c.fx * c.v - v.fx * v.v) * nx + (c.fz * c.v - v.fz * v.v) * nz; if (into > .3) { const fwd = -(v.fx * nx + v.fz * nz) * Math.sign(v.v || 1); if (fwd > 0) v.v -= Math.sign(v.v) * Math.min(Math.abs(v.v), into * .6 * fwd); c.v *= .2; if (into > 1.2) { const again = c.halt > 0; c.halt = 3; if (!again && (Math.abs(v.v) > .8 || c.v > 2)) { v.hit = Math.max(v.hit || 0, into); const nf = v.fx * nx + v.fz * nz, side = v.fz * nx - v.fx * nz; v.kx += (nx - v.fx * nf) * into * .3; v.kz += (nz - v.fz * nf) * into * .3; v.kw += side * o * into * .03; v.knock(into, nf, side); c.knock = into * (k > 0 ? 1 : -1); } } }
      }
    }
  }
}
