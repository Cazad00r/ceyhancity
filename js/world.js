// Map data in game coordinates: 1 unit = 1 meter, x = east, z = SOUTH (so north is -z), y = up.
// The origin is the roundabout where Orhan Ekinci and İnönü Bulvarı meet.
// data/open.json holds only what belongs to the open neighbourhoods (tools/open.py); the rest of the city is never loaded
const FILE = 'data/open.json', APPROX = 1.23e6; // total bytes, only for the progress bar

// planting of the medians -> tree kind in city.js
const PLANTS = [['plane', 7], ['small', 8], ['flower', 9], ['bush', 10], ['lamp', 11], ['arrow', 12]];

export const W = {};
// Math.hypot is slow and leaves garbage behind, this is called some ten thousand times a second
export const hyp = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);

// petrol station: two islands along the long side of the canopy, { a: direction, at: [[x, z] of four pumps and posts] }
function pumps(b) {
  let L = 0, a = 0; b.p.forEach((q, i) => { const r = b.p[(i + 1) % b.p.length], l = Math.hypot(r[0] - q[0], r[1] - q[1]); if (l > L) { L = l; a = Math.atan2(-(r[1] - q[1]), r[0] - q[0]); } });
  const c = Math.cos(a), s = Math.sin(a), at = []; for (const v of [-2.7, 2.7]) for (const u of [-L * .24, L * .24]) at.push([b.x + c * u + s * v, b.z - s * u + c * v]); return { a, at };
}
export async function load(onProgress) {
  const r = await fetch(FILE + (globalThis.STAMP?.[FILE.replace('./', '')] || '')); if (!r.ok) throw new Error(`${FILE}: ${r.status}`); let raw;
  if (!r.body) raw = await r.json(); else {
    const rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress(Math.min(1, got / APPROX)); }
    raw = JSON.parse(await new Blob(parts).text());
  }
  prepare(raw); return W;
}

const ring = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i] / 10, -a[i + 1] / 10]); return o; };
const thin = r => { let A = 0, L = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; A += p[0] * q[1] - q[0] * p[1]; L += Math.hypot(p[0] - q[0], p[1] - q[1]); }); return Math.abs(A) / L; };   // about the width of a long shape
const EMPTY = [];

// cell -> list of things near it
class Grid {
  constructor(size) { this.s = size; this.m = new Map(); }
  key(i, j) { return i * 100003 + j; }
  add(x0, z0, x1, z1, v) {
    for (let i = Math.floor(x0 / this.s); i <= Math.floor(x1 / this.s); i++)
      for (let j = Math.floor(z0 / this.s); j <= Math.floor(z1 / this.s); j++) {
        const k = this.key(i, j); let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(v);
      }
  }
  at(x, z) { return this.m.get(this.key(Math.floor(x / this.s), Math.floor(z / this.s))) || EMPTY; }
}

W.Grid = Grid;
function prepare(raw) {
  const meta = raw.meta[0], nd = raw.nodes.flat(), n = nd.length / 2;
  W.meta = meta;
  W.nx = new Float32Array(n); W.nz = new Float32Array(n); W.nh = new Float32Array(n);
  for (let i = 0; i < n; i++) { W.nx[i] = nd[2 * i] / 10; W.nz[i] = -nd[2 * i + 1] / 10; }
  for (let i = 0; i < meta.heights.length; i += 2) W.nh[meta.heights[i]] = meta.heights[i + 1] / 10;
  const [a, b, c, d] = meta.bounds;
  W.bounds = { x0: a / 10, x1: c / 10, z0: -d / 10, z1: -b / 10 };
  W.hills = meta.hills.map(h => ({ x: h[0] / 10, z: -h[1] / 10, h: h[2] / 10, r: h[3] / 10 }));

  W.areas = raw.areas.map(q => ({ k: meta.areas[q[0]], rings: q.slice(1).map(ring) }));
  const dt = raw.details[0];                              // what was seen in street photos, see tools/details.py
  W.roads = raw.roads.map((r, i) => ({ c: meta.classes[r[0]], w: (dt.widths[i] || r[1]) / 10, name: r[2] < 0 ? dt.names[i] || '' : meta.names[r[2]], one: !!(r[3] & 1), bridge: !!(r[3] & 2), round: !!(r[3] & 4), n: r[4] }));
  W.streams = raw.streams.map(s => ({ w: s[0] / 10, p: ring(s[1]) }));
  W.rails = raw.rails.map(s => ({ building: s[0] === 1, p: ring(s[1]) }));
  W.walls = raw.walls.map(s => ({ k: s[0], p: ring(s[1]) }));
  W.wires = raw.wires.map(s => ({ minor: s[0] === 1, p: ring(s[1]) }));
  W.places = raw.places.map(p => ({ name: p[0], k: p[1], x: p[2] / 10, z: -p[3] / 10 }));
  W.places.unshift({ name: 'Orhan Ekinci Bulvarı Meydanı', k: 'square', x: 0, z: 0 });
  // behind the fence: a fixed row of houses (x, z, half sizes, angle, height) and the big streets, only as lines for the city map
  W.beyond = { houses: raw.beyond.houses.map(q => ({ x: q[0] / 10, z: -q[1] / 10, w: q[2] / 20, d: q[3] / 20, a: q[4] / 1000, h: q[5] / 10 })), lines: raw.beyond.lines.map(q => ({ c: meta.classes[q[0]], p: ring(q[1]) })) };
  W.hoods = raw.hoods.map(p => ({ name: p[0], x: p[1] / 10, z: -p[2] / 10 }));
  W.trees = raw.trees.map(t => { const o = []; for (let i = 1; i < t.length; i += 2) o.push([t[i] / 10, -t[i + 1] / 10]); return o; });
  for (let i = dt.noTrees.length - 2; i >= 0; i -= 2) W.trees[dt.noTrees[i]].splice(dt.noTrees[i + 1], 1);
  PLANTS.forEach(([k, kind]) => { const l = W.trees[kind] ||= []; for (const p of dt.plants[k]) l.push([p[0] / 10, -p[1] / 10, p[2] / 100]); });
  for (const [k, kind] of [['plane', 7], ['small', 8], ['flower', 9], ['cypress', 4], ['orange', 2], ['broad', 0]]) for (const p of dt.trees[k]) (W.trees[kind] ||= []).push([p[0] / 10, -p[1] / 10, p[2] / 100]);
  W.blocks = dt.ground.map(q => ({ k: q[0], rings: q.slice(1).map(ring) })); for (const q of W.blocks) if (q.k !== 2 && thin(q.rings[0]) < 1.5) q.k = 2;   // a strip too narrow for a garden is paved
  // the ground plan made by tools/streets.py: shapes that fit each other, as steps of a centimetre
  const walkd = a => { const o = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) o.push([(x += a[i]) / 100, -(y += a[i + 1]) / 100]); return o; }, st = dt.street, at3 = q => ({ x: q[0] / 100, z: -q[1] / 100, a: q[2] / 1000, k: q[3] || 0 });
  W.plan = { road: st.road.map(q => ({ big: q[0] === 1, rings: q.slice(1).map(walkd) })), walk: st.walk.map(q => q.map(walkd)), paint: st.paint.map(q => q.map((v, i) => (i % 2 && i < 4 ? -v : v) / 100)), give: st.give.map(at3), arrow: st.arrow.map(at3), drops: st.drops.map(walkd), drive: st.drive.map(walkd) };
  W.carriage = new Grid(20); for (const q of W.plan.road) { const o = box(q.rings); W.carriage.add(o.x0, o.z0, o.x1, o.z1, o); }
  W.kerbs = st.kerbs.map(walkd); W.medians = st.medians.map(m => ({ red: m[0] === 1, paved: m[1] === 1, p: ring(m.slice(2)) }));
  W.lights = dt.lights.map(l => ({ x: l[0] / 10, z: -l[1] / 10, r: l[2] / 10, ins: l[4].map(q => { const a = q[4] / 1000, dx = Math.cos(a), dz = -Math.sin(a); return { x: q[0] / 10, z: -q[1] / 10, px: q[2] / 10, pz: -q[3] / 10, dx, dz, w: q[5] / 10, g: Math.abs(Math.cos(a - l[3] / 1000)) > .7 ? 0 : 1 }; }) }));
  W.things = dt.things.map(t => ({ k: t[0], x: t[1] / 10, z: -t[2] / 10, a: t[3] / 1000, w: t[4] / 10, d: t[5] / 10 }));

  W.buildings = raw.buildings.map(q => ({ k: meta.kinds[q[0]], h: q[1] / 10, name: q[2] < 0 ? '' : meta.names[q[2]], p: ring(q[3]) }));
  // schools, kindergartens and parks: gate and entrance as { x, z, nx, nz } (looking outwards), fence line, equipment
  const door = q => q.length ? { x: q[0] / 10, z: -q[1] / 10, a: q[2] / 1000, nx: Math.cos(q[2] / 1000), nz: -Math.sin(q[2] / 1000), L: (q[3] || 0) / 10 } : null;
  W.sites = dt.sites.map(q => ({ k: q[0], name: q[1], gate: door(q[2]), ent: door(q[3]), p: ring(q[4]), items: q[5].map(t => ({ k: t[0], x: t[1] / 10, z: -t[2] / 10, a: t[3] / 1000, r: t[4] / 10, d: (t[5] || 0) / 10 })), b: [] }));
  const gone = new Set(dt.gone), colors = dt.colors.map(c => c.split('/'));
  for (const i in dt.realLook) { const [fl, c, shed] = dt.realLook[i], b = W.buildings[i]; if (fl) { b.fl = fl; b.h = fl * 3.1 + .5; } if (c >= 0) b.look = colors[c]; if (shed === 1) { b.k = 'shed'; b.h = 5.5; } if (shed === 2) { b.k = 'roof'; b.h = 5.2; b.fuel = true; } }
  const settle = (b, key) => { const n = dt.siteOf[key]; if (n !== undefined) { b.k = 'school'; b.site = W.sites[n]; W.sites[n].b.push(b); } return b; };
  W.buildings.forEach((b, i) => settle(b, 'b' + i));
  raw.fills.forEach((f, i) => {
    if (gone.has(i)) return; const k = dt.look[i], n = k ? k[0] : f[5], fuel = k?.[2] === 2;
    const x = f[0] / 10, z = -f[1] / 10, w = f[2] / 20, dd = f[3] / 20, ang = f[4] / 1000, co = Math.cos(ang), s = Math.sin(ang);
    const pt = (u, v) => [x + co * u - s * v, z - (s * u + co * v)], shed = f[6] === 2 && dt.siteOf['f' + i] === undefined;
    W.buildings.push(settle({ k: fuel ? 'roof' : shed ? 'shed' : 'fill', fuel, h: fuel ? 5.2 : shed ? 6.5 : n * 3.1 + (f[6] ? .7 : .4), fl: n, look: k && colors[k[1]], p: f[7] ? ring(f[7]) : [pt(-w, -dd), pt(w, -dd), pt(w, dd), pt(-w, dd)], rect: f[7] ? null : { x, z, w, d: dd, a: ang } }, 'f' + i));
  });
  // shop fronts: a strip along a wall, with one kind of shop per slot; garden walls; street objects; name boards
  W.shopKinds = dt.shopKinds; W.shops = dt.shops.map(q => ({ a: [q[0] / 10, -q[1] / 10], b: [q[2] / 10, -q[3] / 10], k: q.slice(4) }));
  { const mix = ['FIRIN', 'BERBER', 'KASAP', 'TELEFON', 'KIRTASİYE', 'ÇEYİZ', 'MANAV', 'ECZANE', 'PASTANE', 'GİYİM'].map(n => W.shopKinds.indexOf(n)).filter(n => n >= 0), flat = new Set(['KEPENK', 'GARAJ', 'BANKA', 'OTO', 'YIKAMA']); W.shops.forEach((q, j) => { for (let i = 1; i < q.k.length; i++) if (q.k[i] === q.k[i - 1] && !flat.has(W.shopKinds[q.k[i]])) { let n = j * 7 + i * 3; while (q.k.includes(mix[n % mix.length]) && n < j * 7 + i * 3 + mix.length) n++; q.k[i] = mix[n % mix.length]; } }); }   // no street has the same shop twice side by side
  W.yards = dt.yards.map(q => ({ p: ring(q.slice(0, 8)), big: q[8] === 2 })); W.boards = dt.boards.map(q => ({ x: q[0] / 10, z: -q[1] / 10, a: q[2] / 1000, name: q[3], k: q[4], up: q[5] ? .95 : 0 }));
  W.plates = (dt.plates || []).map(q => ({ x: q[0] / 10, z: -q[1] / 10, on: q.slice(2).map(([name, a]) => ({ name, a: a / 1000 })) }));
  W.posts = dt.posts.map(q => ({ k: dt.postKinds[q[0]], x: q[1] / 10, z: -q[2] / 10, a: q[3] / 1000 }));

  // solid things for collisions
  W.solid = new Grid(25); W.fence = new Grid(25); W.trunk = new Grid(25); W.post = new Grid(25);   // post: parked cars, filled by traffic.js
  W.buildings.forEach((q, id) => {
    const o = box([q.p]); q.x = (o.x0 + o.x1) / 2; q.z = (o.z0 + o.z1) / 2; q.id = id; if (!q.site) q.h += id % 7 * .025;      // houses that share a wall never have roofs at exactly the same height
    if (q.k !== 'roof') W.solid.add(o.x0 - 3, o.z0 - 3, o.x1 + 3, o.z1 + 3, q);
  });
  for (const s of W.sites) if (s.k !== 'park') s.p.forEach((a, i) => { const b = s.p[(i + 1) % s.p.length]; W.fence.add(Math.min(a[0], b[0]) - 3, Math.min(a[1], b[1]) - 3, Math.max(a[0], b[0]) + 3, Math.max(a[1], b[1]) + 3, [a[0], a[1], b[0], b[1]]); });
  for (const w of W.walls) for (let i = 1; i < w.p.length; i++) {
    const [ax, az] = w.p[i - 1], [bx, bz] = w.p[i];
    W.fence.add(Math.min(ax, bx) - 3, Math.min(az, bz) - 3, Math.max(ax, bx) + 3, Math.max(az, bz) + 3, [ax, az, bx, bz]);
  }
  const post = (x, z, r) => W.post.add(x - 3, z - 3, x + 3, z + 3, [x, z, r]);
  for (const t of W.things) { const co = Math.cos(t.a), s = -Math.sin(t.a), row = t.k === 'ceyhan' ? [-4, -2, 0, 2, 4] : t.k === 'cafe' ? [-6, -2, 2, 6] : [0]; for (const u of row) post(t.x + co * u, t.z + s * u, t.k === 'cabin' ? 1.3 : t.k === 'cafe' ? 1.5 : t.k === 'ceyhan' ? .8 : .3); }
  for (const b of W.buildings) if (b.fuel) { b.pumps = pumps(b); for (const [x, z] of b.pumps.at) post(x, z, .75); }
  for (const l of W.lights) for (const q of l.ins) post(q.px, q.pz, .15);
  for (const q of W.posts) post(q.x, q.z, q.k === 'box' ? .4 : .15); for (const q of W.boards) post(q.x, q.z, .3);
  for (const y of W.yards) for (let i = 1; i < 4; i++) { const [ax, az] = y.p[i - 1], [bx, bz] = y.p[i]; W.fence.add(Math.min(ax, bx) - 3, Math.min(az, bz) - 3, Math.max(ax, bx) + 3, Math.max(az, bz) + 3, [ax, az, bx, bz]); }
  // no tree stands in the way of a vehicle that turns at a crossing
  { const deg = new Map(), at = new Grid(20); for (const r of W.roads) if (!/^(service|track|footway|path|steps|pedestrian)$/.test(r.c)) r.n.forEach((n, i) => { const k = (i ? 1 : 0) + (i < r.n.length - 1 ? 1 : 0), q = deg.get(n); if (q) { q.k += k; q.w = Math.max(q.w, r.w); } else deg.set(n, { k, w: r.w }); });
    for (const [n, q] of deg) if (q.k > 2) { const d = q.w * .71 + 1.8; at.add(W.nx[n] - d, W.nz[n] - d, W.nx[n] + d, W.nz[n] + d, [W.nx[n], W.nz[n], d]); }
    W.trees = W.trees.map(t => t.filter(p => !at.at(p[0], p[1]).some(q => hyp(p[0] - q[0], p[1] - q[1]) < q[2]))); }
  for (const t of W.trees) for (const p of t) W.trunk.add(p[0] - 2, p[1] - 2, p[0] + 2, p[1] + 2, p);

  // Neighbourhoods are opened one by one (tools/zones.json). A site fence stands around the open part.
  const zn = raw.zones[0]; W.open = box([ring(zn.ground)]); W.near = box([ring(zn.near)]); W.zones = zn.open.map((name, i) => ({ name, ...box([ring(zn.rings[i])]) }));
  W.gates = zn.gates.map(g => ({ x: g[0] / 10, z: -g[1] / 10, dx: Math.cos(g[2] / 1000), dz: -Math.sin(g[2] / 1000), w: g[3] / 10 }));
  W.border = []; { const r = W.open.rings[0]; r.forEach((p, i) => { const q = r[(i + 1) % r.length], n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 6)); for (let k = 0; k < n; k++) { const at = t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], s = [...at(k / n), ...at((k + 1) / n)]; W.border.push(s); W.fence.add(Math.min(s[0], s[2]) - 3, Math.min(s[1], s[3]) - 3, Math.max(s[0], s[2]) + 3, Math.max(s[1], s[3]) + 3, s); } }); }
  W.nodeOpen = new Uint8Array(n); for (let i = 0; i < n; i++) W.nodeOpen[i] = openAt(W.nx[i], W.nz[i]) ? 1 : 0;

  // street pieces, and the network used for directions
  W.seg = new Grid(30); W.adj = new Map();
  for (const r of W.roads) for (let i = 1; i < r.n.length; i++) {
    const p = r.n[i - 1], q = r.n[i], h = r.w / 2 + 1;
    W.seg.add(Math.min(W.nx[p], W.nx[q]) - h, Math.min(W.nz[p], W.nz[q]) - h, Math.max(W.nx[p], W.nx[q]) + h, Math.max(W.nz[p], W.nz[q]) + h, { a: p, b: q, r });
    if (['footway', 'path', 'steps', 'pedestrian'].includes(r.c) || !W.nodeOpen[p] || !W.nodeOpen[q]) continue;
    const L = Math.hypot(W.nx[p] - W.nx[q], W.nz[p] - W.nz[q]);
    link(p, q, L, r); if (!r.one) link(q, p, L, r);
  }
  W.water = W.areas.filter(q => q.k === 'water').map(q => box(q.rings));
  W.cityPolys = W.areas.filter(q => q.k === 'city').map(q => box(q.rings));
}
function link(a, b, L, r) {
  let l = W.adj.get(a); if (!l) W.adj.set(a, l = []);
  l.push({ to: b, L, r }); if (!W.adj.has(b)) W.adj.set(b, []);
}
function box(rings) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const [x, z] of rings[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { rings, x0, z0, x1, z1 };
}
export function inRing(r, x, z) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
export const asphaltAt = (x, z) => inBoxes(W.carriage.at(x, z), x, z);   // on a carriageway of the open neighbourhoods
export const openAt = (x, z) => inBox(W.open, x, z);   // can be driven
export const nearAt = (x, z) => inBox(W.near, x, z);   // gets full detail
const inBox = (p, x, z) => { if (!(x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1 && inRing(p.rings[0], x, z))) return false; for (let i = 1; i < p.rings.length; i++) if (inRing(p.rings[i], x, z)) return false; return true; }, inBoxes = (l, x, z) => { for (const p of l) if (inBox(p, x, z)) return true; return false; };
export const inWater = (x, z) => inBoxes(W.water, x, z);
export const inCity = (x, z) => inBoxes(W.cityPolys, x, z);

export function hillAt(x, z) {
  let y = 0;
  for (const h of W.hills) {
    const d = ((x - h.x) ** 2 + (z - h.z) ** 2) / (h.r * h.r);
    if (d < 1) y += h.h * (1 - d) ** 2;
  }
  return y;
}

// What is under (x, z) for something at height y: surface height, and the street there, if any.
const hit = { y: 0, road: null, seg: null, rank: 0 };
export function groundAt(x, z, y) {
  const base = hillAt(x, z);
  hit.y = base; hit.road = null; hit.seg = null; hit.rank = 1e9;
  for (const s of W.seg.at(x, z)) {
    const ax = W.nx[s.a], az = W.nz[s.a], dx = W.nx[s.b] - ax, dz = W.nz[s.b] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const d = hyp(x - ax - dx * t, z - az - dz * t), h = W.nh[s.a] * (1 - t) + W.nh[s.b] * t;
    if (d > s.r.w / 2 + .6) continue;
    if (s.r.bridge && h + base > y + 1.6) continue;         // we are under this bridge
    const top = base + h + (base > .3 ? .35 : 0);
    if (top > hit.y) hit.y = top;
    const rank = d - (s.r.name ? 2 : 0) - (Math.abs(top - y) < 1.5 ? 20 : 0);
    if (rank < hit.rank) { hit.rank = rank; hit.road = s.r; hit.seg = s; }
  }
  return hit;
}

// Push a circle out of buildings, walls and tree trunks. True when it touched something; (nx, nz) = push direction.
export const push = { x: 0, z: 0, nx: 0, nz: 0 };
function edge(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((push.x - ax) * dx + (push.z - az) * dz) / (dx * dx + dz * dz || 1)));
  const ex = push.x - ax - dx * t, ez = push.z - az - dz * t;
  E.x = ex; E.z = ez; return E.l = hyp(ex, ez);
}
const E = { l: 0, x: 0, z: 0 };
function shove(nx, nz, m) { push.x += nx * m; push.z += nz * m; push.nx += nx; push.nz += nz; }
export function collide(x, z, rad, lift) {
  push.x = x; push.z = z; push.nx = push.nz = 0;
  if (lift > 4) return false;                                // up on a viaduct
  let any = false;
  for (const b of W.solid.at(x, z)) {
    const inside = inRing(b.p, push.x, push.z); let bl = 1e9, bx = 0, bz = 0;
    for (let i = 0, j = b.p.length - 1; i < b.p.length; j = i++) {
      if (edge(b.p[j][0], b.p[j][1], b.p[i][0], b.p[i][1]) < bl) { bl = E.l; bx = E.x; bz = E.z; }
    }
    if (!inside && bl >= rad) continue;
    const l = bl || 1e-3, s = inside ? -1 : 1;
    shove(bx / l * s, bz / l * s, inside ? rad + l : rad - l); any = true;
  }
  for (const s of W.fence.at(x, z)) {
    const l = edge(s[0], s[1], s[2], s[3]), r = rad + .15;
    if (l < r && l > 1e-4) { shove(E.x / l, E.z / l, r - l); any = true; }
  }
  for (const p of W.trunk.at(x, z)) {
    const ex = push.x - p[0], ez = push.z - p[1], l = hyp(ex, ez), r = rad + .18;
    if (l < r && l > 1e-4) { shove(ex / l, ez / l, r - l); any = true; }
  }
  for (const p of W.post.at(x, z)) {
    const ex = push.x - p[0], ez = push.z - p[1], l = hyp(ex, ez), r = rad + p[2];
    if (l < r && l > 1e-4) { shove(ex / l, ez / l, r - l); any = true; }
  }
  const q = hyp(push.nx, push.nz); if (q > 1e-6) { push.nx /= q; push.nz /= q; }
  return any;
}
// Traffic lights: both directions of one street share a phase. 0 red, 1 yellow, 2 green
const CYCLE = [14, 3, 2, 12, 3, 2], ALONG = [2, 1, 0, 0, 0, 0], ACROSS = [0, 0, 0, 2, 1, 0];
export function lightOf(l, q, t) { let s = (t + l.x) % 36; if (s < 0) s += 36; let i = 0; while (s >= CYCLE[i]) s -= CYCLE[i++]; return (q.g ? ACROSS : ALONG)[i]; }
// the light ahead of something at (x, z) that looks along (fx, fz): { l, q, d } with d = meters to the line
export function lightAhead(x, z, fx, fz, reach) {
  for (const l of W.lights) { if (hyp(l.x - x, l.z - z) > reach + l.r) continue; for (const q of l.ins) { if (q.dx * fx + q.dz * fz < .72) continue; const ex = q.x - x, ez = q.z - z, d = ex * q.dx + ez * q.dz; if (d > -1 && d < reach && Math.abs(-ex * q.dz + ez * q.dx) < q.w / 2 + 1) return { l, q, d }; } }
  return null;
}
export function buildingAt(x, z) { for (const b of W.solid.at(x, z)) if (inRing(b.p, x, z)) return b; return null; }

export function nearestNode(x, z, flatOnly) {
  let best = -1, bd = 1e18;
  for (const [i, l] of W.adj) {
    if (!l.length || flatOnly && W.nh[i] > .1) continue;
    const d = (W.nx[i] - x) ** 2 + (W.nz[i] - z) ** 2; if (d < bd) { bd = d; best = i; }
  }
  return best;
}
const FAST = { motorway: 30, motorway_link: 16, trunk: 24, trunk_link: 15, primary: 18, primary_link: 13, secondary: 16, secondary_link: 12, tertiary: 14, track: 5, service: 6 };
// A* over the real streets, respecting one-way traffic. Returns [[x, z], ...] or null.
export function route(x0, z0, x1, z1) {
  const s = nearestNode(x0, z0), g = nearestNode(x1, z1); if (s < 0 || g < 0) return null;
  const est = i => Math.hypot(W.nx[i] - W.nx[g], W.nz[i] - W.nz[g]) / 30;
  const cost = new Map([[s, 0]]), from = new Map(), done = new Set(), heap = [[est(s), s]];
  const swap = (i, j) => { const t = heap[i]; heap[i] = heap[j]; heap[j] = t; };
  while (heap.length) {
    const i = heap[0][1], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let k = 0; ;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[k][0] <= heap[c][0]) break; swap(k, c); k = c; }
    }
    if (done.has(i)) continue;
    done.add(i);
    if (i === g) { const o = []; for (let k = g; k !== undefined; k = from.get(k)) o.push([W.nx[k], W.nz[k]]); return o.reverse(); }
    for (const e of W.adj.get(i)) {
      const c = cost.get(i) + e.L / (FAST[e.r.c] || 9);
      if (c >= (cost.get(e.to) ?? Infinity)) continue;
      cost.set(e.to, c); from.set(e.to, i); heap.push([c + est(e.to), e.to]);
      for (let k = heap.length - 1; k > 0;) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; swap(p, k); k = p; }
    }
  }
  return null;
}
export function hoodAt(x, z) {
  const own = W.zones.find(q => inBox(q, x, z)); if (own) return own.name;
  let b = null, bd = 1e18; const open = openAt(x, z);
  for (const h of W.hoods) { if (W.zones.some(q => q.name === h.name) !== open) continue; const d = (h.x - x) ** 2 + (h.z - z) ** 2; if (d < bd) { bd = d; b = h; } }
  return bd < 1600 ** 2 ? b.name : 'Çukurova';
}
// meters -> latitude / longitude (inverse of the projection used in map-meters/osm_to_meters.py)
export function latLon(x, z) {
  const { lat, lon } = W.meta.origin, y = -z, a = 6378137, e2 = .00669438, f = lat * Math.PI / 180;
  const mer = p => a * (1 - e2) / (1 - e2 * Math.sin(p) ** 2) ** 1.5;
  const f1 = f + y / mer(f + y / mer(f) / 2), N = a / Math.sqrt(1 - e2 * Math.sin(f1) ** 2);
  return [(f1 - x * x * Math.tan(f1) / (2 * mer(f1) * N)) * 180 / Math.PI, lon + x / (N * Math.cos(f1)) * 180 / Math.PI];
}
