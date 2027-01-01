// Navigation: the moving map, the way ahead, the turns and the distances. Used by the card on the screen, the vehicle's
// own screen and the full map. The streets are drawn once into square pictures (tiles) and then only moved and turned,
// so a redraw costs a handful of image copies and one line.
import { W, route, groundAt, nearAt } from './world.js';
import { pointAt } from './line.js';

export const PAL = {
  day: { land: '#e9e6dc', city: '#e6e1d5', green: '#c9dfae', water: '#9fcfe2', build: '#d6d0c3', edge: '#c3bcad', road: '#ffffff', mid: '#fdeeb4', big: '#f9cf74', text: '#3c4650', halo: 'rgba(255,255,255,.92)', way: '#0a8fa3', wayEdge: '#ffffff', past: '#a3abb0', pin: '#ffffff', pinText: '#0a6f80' },
  night: { land: '#14202c', city: '#17242f', green: '#173229', water: '#123a50', build: '#1e2e3b', edge: '#101a24', road: '#3b4f61', mid: '#4f6679', big: '#6d7f8c', text: '#c4d2dc', halo: 'rgba(15,24,33,.9)', way: '#35cfe0', wayEdge: '#0d2b38', past: '#5c6a75', pin: '#12303d', pinText: '#a8f0f8' },
};
export const NEXT = '#ffb01f', INK = '#241a05';
const GREEN = new Set(['park', 'grass', 'forest', 'pitch', 'orchard', 'cemetery', 'scrub']), SKIP = new Set(['footway', 'path', 'steps', 'pedestrian', 'track']);
const rank = c => /^(motorway|trunk|primary)/.test(c) ? 3 : /^(secondary|tertiary)/.test(c) ? 2 : 1;
const TAU = Math.PI * 2, FONT = '"Saira Extra Condensed","Arial Narrow",Arial,sans-serif', clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turnOf = a => a - TAU * Math.round(a / TAU);
// metres as a navigation speaks them: coarse far away, fine nearby
export const metres = m => m >= 950 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${m > 250 ? Math.round(m / 50) * 50 : Math.round(m / 10) * 10} m`;

// ---------- street pictures ----------
const SIDE = 256, PX = 512, EDGE = 1, MAX = 20;
class Tiles {
  constructor() {
    this.have = new Map(); this.cells = new Map(); const put = (k, x0, z0, x1, z1, v) => { for (let i = Math.floor(x0 / SIDE); i <= Math.floor(x1 / SIDE); i++) for (let j = Math.floor(z0 / SIDE); j <= Math.floor(z1 / SIDE); j++) { const q = i * 1000 + j; let c = this.cells.get(q); if (!c) this.cells.set(q, c = { roads: [], plan: [], build: [], area: [], names: [] }); c[k].push(v); } };
    const box = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of p) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } return [a, b, c, d]; };
    for (const a of W.areas) if (GREEN.has(a.k) || a.k === 'water' || a.k === 'pool' || a.k === 'city') put('area', ...box(a.rings[0]), a);
    for (const b of W.buildings) put('build', ...box(b.p), b.p);
    for (const q of W.plan.road) { const b = box(q.rings[0]); put('plan', b[0] - 3, b[1] - 3, b[2] + 3, b[3] + 3, q); }   // the real outline of the streets one can drive on
    for (const r of W.roads) { if (SKIP.has(r.c)) continue; const p = r.n.map(n => [W.nx[n], W.nz[n]]), b = box(p); if (!p.every(q => nearAt(q[0], q[1]))) put('roads', b[0] - 8, b[1] - 8, b[2] + 8, b[3] + 8, { p, w: Math.max(5.4, r.w) * 1.12, k: rank(r.c) }); if (r.name) this.names(r, p, put); }
    for (const r of W.beyond.lines) for (let i = 1; i < r.p.length; i++) { const p = [r.p[i - 1], r.p[i]], b = box(p); if (Math.hypot(p[0][0], p[0][1]) < 3500) put('roads', b[0] - 8, b[1] - 8, b[2] + 8, b[3] + 8, { p, w: 11, k: rank(r.c) }); }   // behind the fence: the big streets only
    for (const c of this.cells.values()) c.roads.sort((a, b) => a.k - b.k);
  }
  // one place for a street's name every 170 m
  names(r, p, put) { let want = 60; for (let i = 1, s = 0; i < p.length; i++) { const [x0, z0] = p[i - 1], [x1, z1] = p[i], L = Math.hypot(x1 - x0, z1 - z0); while (want < s + L) { const t = (want - s) / L, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; put('names', x, z, x, z, { n: r.name, x, z, k: rank(r.c) }); want += 170; } s += L; } }
  cell(i, j) { return this.cells.get(i * 1000 + j); }
  get(i, j) { return this.have.get(i * 1000 + j); }
  // Painting a square takes long enough to be seen as a jerk. So it is done a little at a time, on a spare canvas, and before the square comes into the picture.
  work(x, z, night, all) {
    const end = performance.now() + 1.1; if (!this.job) { let best = null, bd = 1e9; for (let i = Math.floor((x - 330) / SIDE); i <= Math.floor((x + 330) / SIDE); i++) for (let j = Math.floor((z - 330) / SIDE); j <= Math.floor((z + 330) / SIDE); j++) { const key = i * 1000 + j, t = this.have.get(key); if (t && t.night === night || !this.cells.has(key)) continue; const d = Math.hypot((i + .5) * SIDE - x, (j + .5) * SIDE - z); if (d < bd) { bd = d; best = [i, j, key]; } } if (!best) return false; this.begin(...best, night, x, z); }
    let r; do r = this.job.next(); while (!r.done && (all || performance.now() < end)); if (!r.done) return true; const t = this.spare; this.job = null; this.spare = this.have.get(t.key) || null; this.have.set(t.key, t); return true;
  }
  begin(i, j, key, night, x, z) {
    let t = this.spare; if (!t && this.have.size >= MAX) { let far = -1, fk = 0; for (const [k, q] of this.have) { const d = Math.hypot((q.i + .5) * SIDE - x, (q.j + .5) * SIDE - z); if (d > far) { far = d; fk = k; } } t = this.have.get(fk); this.have.delete(fk); } if (!t) { t = { c: document.createElement('canvas') }; t.c.width = t.c.height = PX; t.g = t.c.getContext('2d', { alpha: false }); }
    Object.assign(t, { i, j, key, night }); this.spare = t; this.job = this.paint(t, this.cell(i, j), PAL[night ? 'night' : 'day']);
  }
  *paint({ g, i, j }, c, P) {
    const k = PX / (SIDE + 2 * EDGE); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = P.land; g.fillRect(0, 0, PX, PX); g.setTransform(k, 0, 0, k, -(i * SIDE - EDGE) * k, -(j * SIDE - EDGE) * k); g.lineJoin = g.lineCap = 'round';
    const line = (p, shut) => { g.moveTo(p[0][0], p[0][1]); for (let n = 1; n < p.length; n++) g.lineTo(p[n][0], p[n][1]); if (shut) g.closePath(); };
    for (const city of [true, false]) for (const a of c.area) if ((a.k === 'city') === city) { g.fillStyle = city ? P.city : GREEN.has(a.k) ? P.green : P.water; g.beginPath(); for (const r of a.rings) line(r, true); g.fill('evenodd'); yield; }
    g.fillStyle = P.build; for (let n = 0; n < c.build.length; n += 24) { g.beginPath(); for (const b of c.build.slice(n, n + 24)) line(b, true); g.fill(); yield; }
    const shapes = function* (big) { for (let n = 0, l = big === undefined ? c.plan : c.plan.filter(q => q.big === big); n < l.length; n += 8) { g.beginPath(); for (const q of l.slice(n, n + 8)) for (const r of q.rings) line(r, true); if (big !== undefined) g.fill('evenodd'); g.stroke(); yield; } };
    let n = 0; g.strokeStyle = P.edge; g.lineWidth = 3; yield* shapes(); for (const r of c.roads) { g.lineWidth = r.w + 2.2; g.beginPath(); line(r.p); g.stroke(); if (n++ % 6 === 5) yield; }
    for (const r of c.roads) { g.strokeStyle = r.k === 3 ? P.big : r.k === 2 ? P.mid : P.road; g.lineWidth = r.w; g.beginPath(); line(r.p); g.stroke(); if (n++ % 6 === 5) yield; }
    g.lineWidth = .9; for (const big of [false, true]) { g.fillStyle = g.strokeStyle = big ? P.mid : P.road; yield* shapes(big); }
  }
}

// ---------- the turns of a way ----------
// way: { path: [[x, z]], at: [metres], length }. Each turn: where, how sharp (+ right), the street after it.
export function turns(way) {
  const { path, at, length: L } = way, out = [], n = path.length, head = path.map((p, i) => { const a = path[Math.min(i, n - 2)], b = path[Math.min(i, n - 2) + 1]; return Math.atan2(b[0] - a[0], a[1] - b[1]); }), dir = s => { const p = pointAt(way, clamp(s, .5, L - .5)); return Math.atan2(p.dx, -p.dz); };
  const aim = (a, b) => { const p = pointAt(way, clamp(a, 0, L)), q = pointAt(way, clamp(b, 0, L)); return Math.atan2(q.x - p.x, p.z - q.z); }, bend = (a, b) => { let t = 0; for (let i = 1; i < n - 1; i++) if (at[i] > a && at[i] < b) t += turnOf(head[i] - head[i - 1]); return t; };   // all bends between two distances, so that a U-turn is a full half circle
  // streets that meet at a point of the way: sides, and the ones that can be entered from it
  const meet = p => { const all = new Set(), exit = new Set(); let round = false; for (const s of W.seg.at(...p)) for (const [a, b] of [[s.a, s.b], [s.b, s.a]]) if (!SKIP.has(s.r.c) && Math.hypot(W.nx[a] - p[0], W.nz[a] - p[1]) < .3) { if (s.r.round) round = true; else { all.add(b); if (!s.r.one || a === s.a) exit.add(b); } } return { all: all.size, exit: exit.size, round }; }, info = path.map(meet);
  const name = s => { for (const d of [18, 30, 10]) { const p = pointAt(way, Math.min(L, s + d)), r = groundAt(p.x, p.z, 1).road; if (r?.name) return r.name; } return ''; };
  for (let i = 1; i < n - 1; i++) {
    if (info[i].round && info[i + 1].round) { let e = i; while (e + 1 < n - 1 && info[e + 1].round) e++; let exit = 0; for (let k = i + 1; k <= e; k++) if (info[k].exit) exit++; out.push({ s: at[i], end: at[e], a: turnOf(dir(at[e] + 9) - dir(at[i] - 9)), exit: Math.max(1, exit), name: name(at[e]), kind: 'round' }); i = e; continue; }
    if (Math.abs(turnOf(aim(at[i], at[i] + 13) - aim(at[i] - 13, at[i]))) < .45) continue; const last = out[out.length - 1];
    if (last && last.kind !== 'round' && at[i] - last.end < 26) { last.end = at[i]; last.cross = Math.max(last.cross, info[i].all); last.name = name(at[i]); } else out.push({ s: at[i], end: at[i], cross: info[i].all, name: name(at[i]), kind: '' });
  }
  return out.filter(t => { if (t.kind) return true; t.a = bend(t.s - 13, t.end + 13); if (Math.abs(t.a) > 3.7) t.a = turnOf(t.a); const b = Math.abs(t.a); t.kind = b > 2.6 ? 'back' : b > 2.15 ? 'sharp' : b > .9 ? 'turn' : 'slight'; return t.cross > 2 && b > .5; });
}
const wayOf = path => { const at = [0]; for (let i = 1; i < path.length; i++) at.push(at[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])); const w = { path, at, length: at[at.length - 1] }; w.turns = turns(w); return w; };
// closest point of a way between two distances: writes { s, off } into out
function project(w, x, z, from, to, out) {
  out.off = 1e9; for (let i = 1; i < w.path.length; i++) { if (w.at[i] < from) continue; if (w.at[i - 1] > to) break; const a = w.path[i - 1], b = w.path[i], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (d < out.off) { out.off = d; out.s = w.at[i - 1] + (w.at[i] - w.at[i - 1]) * t; out.dir = dx * 1; out.dx = dx / (Math.hypot(dx, dz) || 1); out.dz = dz / (Math.hypot(dx, dz) || 1); } } return out;
}

const people = t => t.next === t.line.stops.length - 1 ? 'Son durak' : t.stop.wait.length ? `${t.stop.wait.length} yolcu bekliyor` : 'Bekleyen yolcu yok';
export class Nav {
  constructor() { this.hit = { s: 0, off: 0, dx: 0, dz: 0 }; this.yaw = null; this.ahead = 120; this.wrong = 0; this.wait = 0; this.labels = new Map(); this.info = { kind: 'free', dist: 0, name: '', stop: 0, left: 0, min: 0 }; }
  ready() { if (W.roads) this.tiles ||= new Tiles(); }
  // the first street pictures are painted while the game loads, not in the first moment of the ride
  first(x, z) { this.ready(); for (let n = 0; n < 9 && this.tiles.work(x, z, true, true); n++); }
  // where we are on the way and what to say; called a few times a second
  think(dt, v, trip) {
    const o = this.info, H = this.hit; this.trip = trip; o.road = v.road?.name || (v.road ? 'Adsız sokak' : 'Yol dışı'); if (!trip) { this.way = this.back = null; o.kind = 'free'; return o; }
    const line = trip.line; line.turns ||= turns(line); const stop = trip.stop; project(line, v.x, v.z, trip.s - 70, trip.s + 90, H); const lost = H.off > (this.back ? 22 : 42);
    if (lost) { this.wait -= dt; const b = this.back; if (b) project(b, v.x, v.z, 0, 1e9, H); if (!b || b.stop !== stop || H.off > 40 && this.wait <= 0) { const p = route(v.x, v.z, stop.px, stop.pz); this.wait = 3; if (p && p.length > 1) { p.push([stop.px, stop.pz]); this.back = wayOf(p); this.back.stop = stop; project(this.back, v.x, v.z, 0, 1e9, H); } } } else this.back = null;
    const w = this.way = this.back || line, s = this.s = H.s, end = this.back ? w.length : stop.s; o.lost = !!this.back; o.stop = trip.at ? 0 : Math.max(0, end - s); o.left = (this.back ? w.length - s + line.length - stop.s : Math.max(0, line.length - s)); o.min = Math.max(1, Math.ceil((o.left / 6.2 + (line.stops.length - trip.next) * 18) / 60));
    this.wrong = v.fx * H.dx + v.fz * H.dz < -.4 ? this.wrong + dt : 0; let t = null; for (const q of w.turns) if (q.end > s + 2) { t = q; break; } this.turn = t; const d = t ? Math.max(0, t.s - s) : 1e9;
    if (trip.at) { o.kind = 'here'; o.dist = 0; o.name = people(trip); } else if (this.wrong > 1.2 && o.stop > 25) { o.kind = 'wrong'; o.a = -1; o.dist = 0; o.name = 'Uygun yerde geri dön'; }
    else if (o.stop < 160 && o.stop < d) { o.kind = 'stop'; o.dist = o.stop; o.name = people(trip); } else if (t && d < 600) { o.kind = t.kind; o.a = t.a; o.dist = d; o.name = t.kind === 'round' ? `Göbekten ${t.exit}. çıkış` : t.name || 'Ara sokak'; } else { o.kind = 'on'; o.dist = Math.min(d, o.stop); o.name = o.road; }
    return o;
  }
  // g: canvas context, size in points, d: pixels per point, mini: fewer things for a small screen
  draw(g, w, h, d, v, mini) {
    this.ready(); const night = true, P = PAL.night, trip = this.trip, near = this.info;
    if (!mini) { const now = performance.now(), dt = Math.min(.2, (now - (this.time || now)) / 1000); this.time = now; if (this.yaw === null || Math.hypot(v.x - this.vx, v.z - this.vz) > 60) { this.yaw = v.yaw; } else this.yaw += turnOf(v.yaw - this.yaw) * (1 - Math.exp(-dt * 5)); this.vx = v.x; this.vz = v.z;
      let want = clamp(95 + v.kmh * 3.6, 105, 300); if (trip) { const t = Math.min(near.stop || 1e9, this.turn ? Math.max(0, this.turn.s - this.s) : 1e9); if (t < 340) want = Math.max(want * .8, t * 1.25, 95); } this.ahead += (want - this.ahead) * (1 - Math.exp(-dt * 1.4)); }
    const T = .84, cx = w / 2, cy = mini || h < 80 ? h * .74 : Math.min(h * .8, h - 34), k = cy / this.ahead / T, fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), a = -k * fz, b = -k * T * fx, c = k * fx, e = -k * T * fz, X = (x, z) => cx + a * (x - v.x) + c * (z - v.z), Y = (x, z) => cy + b * (x - v.x) + e * (z - v.z);
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = P.land; g.fillRect(0, 0, w, h); const world = () => g.setTransform(d * a, d * b, d * c, d * e, d * (cx - a * v.x - c * v.z), d * (cy - b * v.x - e * v.z)); world();
    // tiles under the picture: its four corners in the world
    const inv = (sx, sy) => { const r = (sx - cx) / k, f = (cy - sy) / (k * T); return [v.x + f * fx - r * fz, v.z + f * fz + r * fx]; }, q = [inv(0, 0), inv(w, 0), inv(0, h), inv(w, h)], x0 = Math.min(...q.map(p => p[0])), x1 = Math.max(...q.map(p => p[0])), z0 = Math.min(...q.map(p => p[1])), z1 = Math.max(...q.map(p => p[1]));
    if (!mini || !this.tiles.have.size) { if (!this.tiles.have.size) for (let n = 0; n < 9 && this.tiles.work(v.x, v.z, night, true); n++); else this.tiles.work(v.x + fx * 90, v.z + fz * 90, night); } for (let i = Math.floor(x0 / SIDE); i <= Math.floor(x1 / SIDE); i++) for (let j = Math.floor(z0 / SIDE); j <= Math.floor(z1 / SIDE); j++) { const t = this.tiles.get(i, j); if (t) g.drawImage(t.c, i * SIDE - EDGE, j * SIDE - EDGE, SIDE + 2 * EDGE, SIDE + 2 * EDGE); }
    if (trip) this.road(g, k, P);
    g.setTransform(d, 0, 0, d, 0, 0);
    this.cy = cy; if (!mini) this.streets(g, w, h, d, P, X, Y, x0, z0, x1, z1); if (trip) this.pins(g, w, h, trip, P, X, Y, mini ? .9 : 1);
    // the vehicle
    const r = mini ? 9 : 10; g.save(); g.translate(cx, cy); g.rotate(-turnOf(v.yaw - this.yaw)); g.beginPath(); g.moveTo(0, -r * 1.2); g.lineTo(r * .88, r * .9); g.lineTo(0, r * .45); g.lineTo(-r * .88, r * .9); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = 'rgba(13,24,34,.35)'; g.stroke(); g.lineWidth = 2.6; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = NEXT; g.fill(); g.restore();
  }
  road(g, k, P) {
    const line = this.trip.line, w = this.way || line, s = this.s ?? this.trip.s, wide = Math.max(6.5, 5.5 / k); g.lineJoin = g.lineCap = 'round';
    const part = (w, from, to, col, width) => { if (to <= from) return; const p = pointAt(w, from), q = pointAt(w, to); g.beginPath(); g.moveTo(p.x, p.z); let i = 0, e = w.at.length; while (i < e) { const m = i + e >> 1; if (w.at[m] > from) e = m; else i = m + 1; } for (; i < w.path.length && w.at[i] < to; i++) g.lineTo(w.path[i][0], w.path[i][1]); g.lineTo(q.x, q.z); g.strokeStyle = col; g.lineWidth = width; g.stroke(); };
    if (w !== line) { part(line, 0, line.length, P.past, wide * .7); g.setLineDash([wide * 1.1, wide * 1.3]); part(w, s, w.length, P.way, wide); g.setLineDash([]); return; }
    part(line, Math.max(0, s - 500), s, P.past, wide); part(line, Math.min(line.length, s + 800), line.length, P.past, wide * .8); const to = Math.min(line.length, s + 800); part(line, s, to, P.wayEdge, wide * 1.45); part(line, s, to, P.way, wide);
    const t = this.turn; if (t && t.s - s < 420) { const e = t.end + 20, tip = pointAt(line, Math.min(line.length, e)), n = wide * .95; part(line, Math.max(s, t.s - 20), e, '#fff', wide * .42); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(tip.x + tip.dx * n, tip.z + tip.dz * n); g.lineTo(tip.x - tip.dz * n * .62, tip.z + tip.dx * n * .62); g.lineTo(tip.x + tip.dz * n * .62, tip.z - tip.dx * n * .62); g.fill(); }
  }
  pins(g, w, h, trip, P, X, Y, m) { const L = trip.line.stops; for (let i = L.length - 1; i >= 0; i--) { const s = L[i], x = X(s.x, s.z), y = Y(s.x, s.z); if (x < -14 || x > w + 14 || y < -4 || y > h + 30) continue; pin(g, x, y, i + 1, i === trip.next ? 2 : i > trip.next ? 1 : 0, P, m); } const q = trip.wish.now; if (q && !q.off) pin(g, X(q.x, q.z), Y(q.x, q.z), '', 3, P, m * .85); }
  // a street's name is drawn once into its own little picture
  streets(g, w, h, d, P, X, Y, x0, z0, x1, z1) {
    const box = this.taken ||= []; box.length = 0; let n = 0; box.push({ x: w / 2, y: this.cy, w: 13, h: 20 }, { x: w - 45, y: 12, w: 46, h: 20 }); if (this.trip) { const s = this.trip.stop; box.push({ x: X(s.x, s.z), y: Y(s.x, s.z) - 14, w: 13, h: 25 }); } for (let k = 3; k > 0 && n < 4; k--) for (let i = Math.floor(x0 / SIDE); i <= Math.floor(x1 / SIDE); i++) for (let j = Math.floor(z0 / SIDE); j <= Math.floor(z1 / SIDE); j++) { const c = this.tiles.cell(i, j); if (c) for (const q of c.names) { if (q.k !== k || n > 3 || q.n === this.info.road) continue; const x = X(q.x, q.z), y = Y(q.x, q.z); if (y < 8 || y > h * .68) continue; const t = this.label(q.n, d, P), W2 = t.w / 2; if (x < W2 + 3 || x > w - W2 - 3 || box.some(b => b.n === q.n || Math.abs(b.x - x) < b.w + W2 && Math.abs(b.y - y) < b.h)) continue; box.push({ n: q.n, x, y, w: W2, h: 14 }); g.drawImage(t.c, x - W2, y - 7.5, t.w, 15); n++; } }
  }
  label(s, d, P) { let t = this.labels.get(s); if (t && t.P === P && t.d === d) return t; if (this.labels.size > 60) this.labels.clear(); const c = document.createElement('canvas'); let g = c.getContext('2d'); const f = `600 13.5px ${FONT}`, text = s.replace(/ (Caddesi|Cd\.?)$/, ' Cd.').replace(/ Bulvarı$/, ' Blv.').replace(/ (Sokak|Sokağı)$/, ' Sk.'); g.font = f; const w = Math.ceil(g.measureText(text).width) + 6; c.width = Math.round(w * d); c.height = Math.round(15 * d); g = c.getContext('2d'); g.scale(d, d); g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = P.halo; g.strokeText(text, w / 2, 8); g.fillStyle = P.text; g.fillText(text, w / 2, 8); t = { c, w, P, d }; this.labels.set(s, t); return t; }
}
// numbered stop: 3 somebody gets off here, 2 the next one, 1 still to come, 0 done
export function pin(g, x, y, n, state, P, m = 1) {
  g.textAlign = 'center'; g.textBaseline = 'middle'; if (state < 2) { const r = (state ? 7.5 : 5) * m; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = state ? P.pin : P.past; g.fill(); g.lineWidth = 2 * m; g.strokeStyle = state ? P.way : P.wayEdge; g.stroke(); if (state) { g.fillStyle = P.pinText; g.font = `600 ${13 * m}px ${FONT}`; g.fillText(n, x, y + .5); } return; }
  const r = 10.5 * m, c = y - r * 1.75; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - r * .3, c + r * 1.15, x - r * .8, c + r * .6); g.arc(x, c, r, Math.PI * .8, Math.PI * .2); g.quadraticCurveTo(x + r * .3, c + r * 1.15, x, y); g.closePath(); g.fillStyle = state === 3 ? '#3fd07e' : NEXT; g.fill(); g.lineWidth = 2 * m; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = INK; if (state === 3) { g.beginPath(); g.arc(x, c - r * .3, r * .28, 0, TAU); g.arc(x, c + r * .62, r * .52, Math.PI, 0); g.fill(); return; } g.font = `600 ${17 * m}px ${FONT}`; g.fillText(n, x, c + .5);
}
