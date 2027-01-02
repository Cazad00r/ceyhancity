// Written by tools/app.py, do not change it here: js/world.js + js/traffic.js + tools/trafficwork.js
const WORLD = (() => {
// Map data in game coordinates: 1 unit = 1 meter, x = east, z = SOUTH (so north is -z), y = up.
// The origin is the roundabout where Orhan Ekinci and İnönü Bulvarı meet.
// data/open.json holds only what belongs to the open neighbourhoods (tools/open.py); the rest of the city is never loaded
const FILE = 'data/open.json', APPROX = 1.23e6; // total bytes, only for the progress bar

// planting of the medians -> tree kind in city.js
const PLANTS = [['plane', 7], ['small', 8], ['flower', 9], ['bush', 10], ['lamp', 11], ['arrow', 12]];

const W = {};
// Math.hypot is slow and leaves garbage behind, this is called some ten thousand times a second
const hyp = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);

// petrol station: two islands along the long side of the canopy, { a: direction, at: [[x, z] of four pumps and posts] }
function pumps(b) {
  let L = 0, a = 0; b.p.forEach((q, i) => { const r = b.p[(i + 1) % b.p.length], l = Math.hypot(r[0] - q[0], r[1] - q[1]); if (l > L) { L = l; a = Math.atan2(-(r[1] - q[1]), r[0] - q[0]); } });
  const c = Math.cos(a), s = Math.sin(a), at = []; for (const v of [-2.7, 2.7]) for (const u of [-L * .24, L * .24]) at.push([b.x + c * u + s * v, b.z - s * u + c * v]); return { a, at };
}
async function load(onProgress) {
  const r = await fetch('../' + FILE + (globalThis.STAMP?.[FILE.replace('./', '')] || '')); if (!r.ok) throw new Error(`${FILE}: ${r.status}`); let raw;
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
function inRing(r, x, z) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
const asphaltAt = (x, z) => inBoxes(W.carriage.at(x, z), x, z);   // on a carriageway of the open neighbourhoods
const openAt = (x, z) => inBox(W.open, x, z);   // can be driven
const nearAt = (x, z) => inBox(W.near, x, z);   // gets full detail
const inBox = (p, x, z) => { if (!(x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1 && inRing(p.rings[0], x, z))) return false; for (let i = 1; i < p.rings.length; i++) if (inRing(p.rings[i], x, z)) return false; return true; }, inBoxes = (l, x, z) => { for (const p of l) if (inBox(p, x, z)) return true; return false; };
const inWater = (x, z) => inBoxes(W.water, x, z);
const inCity = (x, z) => inBoxes(W.cityPolys, x, z);

function hillAt(x, z) {
  let y = 0;
  for (const h of W.hills) {
    const d = ((x - h.x) ** 2 + (z - h.z) ** 2) / (h.r * h.r);
    if (d < 1) y += h.h * (1 - d) ** 2;
  }
  return y;
}

// What is under (x, z) for something at height y: surface height, and the street there, if any.
const hit = { y: 0, road: null, seg: null, rank: 0 };
function groundAt(x, z, y) {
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
const push = { x: 0, z: 0, nx: 0, nz: 0 };
function edge(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((push.x - ax) * dx + (push.z - az) * dz) / (dx * dx + dz * dz || 1)));
  const ex = push.x - ax - dx * t, ez = push.z - az - dz * t;
  E.x = ex; E.z = ez; return E.l = hyp(ex, ez);
}
const E = { l: 0, x: 0, z: 0 };
function shove(nx, nz, m) { push.x += nx * m; push.z += nz * m; push.nx += nx; push.nz += nz; }
function collide(x, z, rad, lift) {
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
function lightOf(l, q, t) { let s = (t + l.x) % 36; if (s < 0) s += 36; let i = 0; while (s >= CYCLE[i]) s -= CYCLE[i++]; return (q.g ? ACROSS : ALONG)[i]; }
// the light ahead of something at (x, z) that looks along (fx, fz): { l, q, d } with d = meters to the line
function lightAhead(x, z, fx, fz, reach) {
  for (const l of W.lights) { if (hyp(l.x - x, l.z - z) > reach + l.r) continue; for (const q of l.ins) { if (q.dx * fx + q.dz * fz < .72) continue; const ex = q.x - x, ez = q.z - z, d = ex * q.dx + ez * q.dz; if (d > -1 && d < reach && Math.abs(-ex * q.dz + ez * q.dx) < q.w / 2 + 1) return { l, q, d }; } }
  return null;
}
function buildingAt(x, z) { for (const b of W.solid.at(x, z)) if (inRing(b.p, x, z)) return b; return null; }

function nearestNode(x, z, flatOnly) {
  let best = -1, bd = 1e18;
  for (const [i, l] of W.adj) {
    if (!l.length || flatOnly && W.nh[i] > .1) continue;
    const d = (W.nx[i] - x) ** 2 + (W.nz[i] - z) ** 2; if (d < bd) { bd = d; best = i; }
  }
  return best;
}
const FAST = { motorway: 30, motorway_link: 16, trunk: 24, trunk_link: 15, primary: 18, primary_link: 13, secondary: 16, secondary_link: 12, tertiary: 14, track: 5, service: 6 };
// A* over the real streets, respecting one-way traffic. Returns [[x, z], ...] or null.
function route(x0, z0, x1, z1) {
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
function hoodAt(x, z) {
  const own = W.zones.find(q => inBox(q, x, z)); if (own) return own.name;
  let b = null, bd = 1e18; const open = openAt(x, z);
  for (const h of W.hoods) { if (W.zones.some(q => q.name === h.name) !== open) continue; const d = (h.x - x) ** 2 + (h.z - z) ** 2; if (d < bd) { bd = d; b = h; } }
  return bd < 1600 ** 2 ? b.name : 'Çukurova';
}
// meters -> latitude / longitude (inverse of the projection used in map-meters/osm_to_meters.py)
function latLon(x, z) {
  const { lat, lon } = W.meta.origin, y = -z, a = 6378137, e2 = .00669438, f = lat * Math.PI / 180;
  const mer = p => a * (1 - e2) / (1 - e2 * Math.sin(p) ** 2) ** 1.5;
  const f1 = f + y / mer(f + y / mer(f) / 2), N = a / Math.sqrt(1 - e2 * Math.sin(f1) ** 2);
  return [(f1 - x * x * Math.tan(f1) / (2 * mer(f1) * N)) * 180 / Math.PI, lon + x / (N * Math.cos(f1)) * 180 / Math.PI];
}

return { W, load, hillAt, groundAt, collide, push, buildingAt, nearAt, inRing, asphaltAt, lightAhead, lightOf, hyp };
})();
const TRAFFIC = (() => {
const STEP = 3.95, { W, load, hillAt, groundAt, collide, push, buildingAt, nearAt, inRing, asphaltAt, lightAhead, lightOf, hyp } = WORLD;
// Cars and walkers around the player. Rules only; trafficview.js draws them.
// Everybody follows a polyline built from the real street network, one street piece at a time.



const LEVELS = { yok: [0, 0], az: [16, 12], normal: [34, 28], yogun: [52, 44] };
const SPEED = { motorway: 27, motorway_link: 14, trunk: 20, trunk_link: 12, primary: 14, primary_link: 10, secondary: 13, secondary_link: 9, tertiary: 11.5, residential: 8, living_street: 6.5, unclassified: 11 };
const RANK = { motorway: 9, trunk: 8, primary: 7, secondary: 6, tertiary: 5, unclassified: 3, residential: 3, living_street: 2 };
const rank = r => RANK[r.c.replace('_link', '')] ?? 1;
const NOCAR = new Set(['service', 'track', 'road', 'footway', 'path', 'steps', 'pedestrian']);
const KINDS = [{ n: 'sedan', len: 4.4 }, { n: 'hatch', len: 3.9 }, { n: 'van', len: 5 }, { n: 'taxi', len: 4.4 }, { n: 'tractor', len: 3.5, max: 7 }, { n: 'pickup', len: 4.8 }, { n: 'old', len: 4.3, max: 15 }, { n: 'trailer', len: 7.6, max: 6 }, { n: 'moto', len: 2, wide: .36 }, { n: 'bicycle', len: 1.8, max: 4.6, wide: .34 },
  { n: 'bus', len: 10.4, max: 13, wide: 1.26, road: 7 }, { n: 'refuse', len: 7.8, max: 9, wide: 1.22, road: 6 }, { n: 'scrap', len: 4.8, max: 6.5 }, { n: 'trike', len: 2.8, max: 10, wide: .66 }, { n: 'cotton', len: 7.6, max: 6, wide: 1 }];   // road: narrower ones it turns into only if there is no other way
const PAINT = ['#e9e9e6', '#e9e9e6', '#c3c7ca', '#8d9499', '#3c4247', '#22272c', '#7d2b2b', '#2f4d73', '#d8cdb4', '#4d6650'];
const TINTS = { 3: ['#f0b91c'], 4: ['#b5392c', '#2f66a3', '#3d7a43'], 5: ['#eeeeea', '#eeeeea', '#3d6ea3', '#a9382d', '#c9ccce'], 6: ['#efe9d8', '#efe9d8', '#7d2b2b', '#33553f', '#8fb0c4', '#c9a25c'], 7: ['#b5392c', '#2f66a3'], 8: ['#b8322a', '#26292d', '#2f4d73'], 9: ['#2f66a3', '#7d2b2b', '#33553f', '#26292d'], 10: ['#1f8f95', '#2b62a8'], 11: ['#e08a24', '#2f8a55'], 12: ['#3d6ea3', '#a9382d', '#7f8a5c', '#eeeeea'], 13: ['#b8322a', '#2f66a3', '#3d7a43'], 14: ['#b5392c', '#2f66a3', '#3d7a43'] };
// where the circles lie that stand for a car: two, or four for a long one
const along = c => c.pts ||= (c.wide > 1.1 ? [-.4, -.14, .14, .4] : [-.28, .28]).map(k => k * c.len);
const R = Math.random, pick = a => a[Math.floor(R() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---------- one-time preparation ----------
function prepareTraffic(stops) {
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
class Traffic {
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

return { Traffic, prepareTraffic };
})();
// The far side of js/trafficfar.js: world.js and traffic.js stand above (tools/app.py puts the three together as js/trafficwork.js).
const { Traffic, prepareTraffic } = TRAFFIC; let T = null, next = 0, ids = new Map(), stops = null, queue = [], busy = true;
const told = [], spec = { length: 7 }, CAR = 19, MAN = 14, id = o => { let n = ids.get(o); if (!n) ids.set(o, n = ++next); return n; }, known = new Set();
function answer(m) {
  const C = new Float32Array(T.cars.length * CAR), P = new Float32Array(T.walkers.length * MAN), newCars = [], newMen = [], now = new Set();
  T.cars.forEach((c, i) => { const n = id(c); now.add(c); if (!known.has(c)) newCars.push({ id: n, kind: c.kind, len: c.len, wide: c.wide, color: c.color, max: c.max }); C.set([n, c.x, c.y, c.z, c.yaw, c.pitch || 0, c.fx, c.fz, c.v, c.nod, c.lean, c.stop ? 1 : 0, c.turn || 0, c.halt, c.a, Math.min(c.still, 1e6), c.yield ? 1 : 0, c.ghost, c.lat], i * CAR); });
  T.walkers.forEach((w, i) => { const n = id(w); now.add(w); if (!known.has(w)) newMen.push({ id: n, seed: w.seed, pace: w.pace }); const q = Math.min(3, w.v) / (Math.hypot(w.fx, w.fz) || 1); P.set([n, w.x, w.z, w.fx * q, w.fz * q, w.fx, w.fz, w.yaw, w.swing, w.phase, w.v * 3.95 / Math.max(.3, w.swing), w.v, w.side, (w.onRoad ? 1 : 0) + (w.waiting ? 2 : 0)], i * MAN); });
  known.clear(); for (const o of now) known.add(o); for (const o of ids.keys()) if (!now.has(o)) ids.delete(o);
  self.postMessage({ k: 'state', seq: m.seq, now: m.now || 0, cars: C, men: P, newCars, newMen, events: told.splice(0) }, [C.buffer, P.buffer]);
}
function crew(f) { if (!f) { T.flow = null; return; } if (f.stops) stops = f.stops; T.flow = { people: f.people, line: { stops: stops || [] } }; }
function run(m) {
  if (m.k === 'clear') { T.clear(); known.clear(); ids.clear(); return answer(m); } m.v.spec = spec; T.level = m.level; crew(m.flow);
  if (m.k === 'fill') { known.clear(); ids.clear(); T.fill(m.v); told.length = 0; return answer(m); }
  for (const h of m.hits) for (const [o, n] of ids) if (n === h.id) { if (!T.cars.includes(o)) break; o.ox += h.ox; o.oz += h.oz; o.x += h.ox; o.z += h.oz; o.v = Math.min(o.v, h.v); o.halt = Math.max(o.halt, h.halt); if (h.knock) o.knock = h.knock; }
  for (const [n, p] of m.pace) for (const [o, k] of ids) if (k === n) o.pace = p;
  const dt = Math.min(.25, m.dt), n = Math.max(1, Math.ceil(dt * 60 - .1)); T.clock = m.clock - dt; for (let i = 0; i < n; i++) T.step(dt / n, m.v); answer(m);
}
self.onmessage = async e => {
  const m = e.data; if (m.k !== 'start') { if (busy) { if (m.k === 'step') queue = queue.filter(q => q.k !== 'step'); queue.push(m); } else try { run(m); } catch (x) { self.postMessage({ k: 'fail', why: String(x?.stack || x) }); } return; }
  try { globalThis.STAMP = m.stamp; await WORLD.load(() => 0); WORLD.W.roads.forEach((r, i) => { r.city = m.city[i] > 0; }); prepareTraffic(m.stops); T = new Traffic((k, a) => told.push([k, k === 'scare' ? id(a) : a]), m.touch); T.contact = () => 0; T.signal = () => 0; busy = false; for (const q of queue.splice(0)) run(q); } catch (x) { self.postMessage({ k: 'fail', why: String(x?.stack || x) }); }
};
