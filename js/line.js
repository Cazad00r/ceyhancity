// Lines, stops, passengers and the cash box. Pure rules; people and shelters are drawn by stopview.js.
import { look as bodyOf } from './people.js';
import { Flow } from './boarding.js'; import { Wish, wishes } from './wish.js';
import { W, route, groundAt, buildingAt, hoodAt, openAt } from './world.js';

const FARE = 25, PUPIL = 17.5;   // TL
// Each line is a list of real places; the way between them is found on the real streets.
// A line with a place in a closed neighbourhood shows up as "Geliştiriliyor" until that neighbourhood opens.
export const LINES = [
  { id: 'cumhuriyet', name: 'Orhan Ekinci Bulvarı – 113. Sokak – Devlet Hastanesi', via: [[165, 215], [340, 520], [440, 510], [500, 520], [620, 430], [590, 380], [745, 288], [740, 400], [850, 378], [950, 392], [1000, 280], [1480, 262]], viaBack: [[1480, 262], [1000, 280], [960, 400], [850, 375], [745, 330], [620, 430], [500, 520], [440, 510], [375, 395], [300, 300], [230, 265], [165, 215]], kind: 'dolmus' },
  { id: 'namikkemal', name: 'Bakü Sokak – Aşık Sefai – Uğur Mumcu Bulvarı', via: [[90, 130], [75, 367], [10, 390], [0, 500], [-20, 580], [-190, 680], [-300, 690], [-250, 830], [-370, 870], [-345, 980], [-510, 975], [-515, 700], [-300, 590], [-400, 480], [-560, 330]], viaBack: [[-560, 330], [-400, 480], [-300, 590], [-300, 690], [-190, 680], [-175, 560], [-20, 590], [0, 500], [10, 390], [15, 310], [75, 205], [-15, 95], [45, 75], [165, 215]], kind: 'dolmus' },
  { id: 'ikimahalle', name: 'Uğur Mumcu Bulvarı – Şehitler – Devlet Hastanesi', via: [[-560, 330], [-300, 690], [-190, 685], [-175, 560], [-20, 590], [60, 590], [375, 590], [500, 520], [620, 430], [590, 380], [745, 288], [740, 400], [850, 378], [950, 392], [1000, 280], [1480, 262]], viaBack: [[1480, 262], [1000, 280], [960, 400], [850, 375], [745, 330], [620, 430], [500, 520], [390, 590], [390, 705], [250, 770], [95, 830], [-60, 905], [-190, 985], [-250, 830], [-300, 690], [-560, 330]], kind: 'dolmus' },
  { id: 'ortaokul', name: 'Öğrenci servisi – Ş. H. Birimen Ortaokulu', via: [[-400, 1380], [-400, 560], [100, 300], [880, 450], [483, 705]], kind: 'servis', time: 600 },
  { id: 'silistre', name: 'Silistre Sokak – Elçibey Parkı – Orhan Ekinci', via: [[-560, 330], [-440, 312], [-250, 272], [-125, 240], [-90, 237], [-70, 178], [15, 140], [-15, 95], [45, 75], [165, 215], [340, 520], [440, 510], [500, 520], [375, 580], [480, 745]], viaBack: [[500, 770], [380, 590], [450, 510], [340, 330], [300, 300], [255, 190], [150, 195], [45, 60], [-190, 150], [-250, 272], [-440, 312], [-560, 330]], kind: 'dolmus' },
  { id: 'ziyapasa', name: 'Muhammed Salih Sokak – Ziya Paşa Caddesi', via: [[165, 215], [60, 590], [95, 830], [250, 770], [320, 880], [160, 945], [185, 1005], [370, 915], [430, 1000], [490, 1015], [640, 950], [790, 920]], viaBack: [[790, 920], [640, 950], [490, 1015], [430, 1000], [370, 915], [185, 1005], [160, 945], [320, 880], [250, 770], [95, 830], [60, 590], [165, 215]], kind: 'dolmus' },
  { id: 'kemaldal', name: 'Prof. Dr. Kemal Dal Caddesi – Devlet Hastanesi', via: [[90, 130], [255, 190], [255, 105], [330, 70], [450, 15], [690, 45], [1040, 100], [1000, 200], [980, 290], [1110, 210], [1480, 262]], viaBack: [[1480, 262], [1110, 210], [980, 290], [1000, 200], [1040, 100], [690, 45], [450, 15], [330, 70], [255, 105], [255, 190], [165, 215]], kind: 'dolmus' },
  { id: 'sokak47', name: '47. Sokak – 50. Sokak – Fahrettin Paşa Camii', via: [[-560, 330], [-400, 390], [-310, 475], [-145, 420], [-190, 685], [-300, 690], [-250, 830], [-370, 870], [-450, 980], [-200, 985], [-290, 1040], [-280, 1200], [-140, 1180], [75, 1065], [180, 1010], [95, 830], [60, 590], [165, 215]], kind: 'dolmus' },
  { id: 'sokak137', name: '137. Sokak – Orhan Ekinci Bulvarı', via: [[1480, 262], [1100, 210], [1060, 360], [950, 390], [930, 540], [1000, 575], [960, 760], [830, 780], [790, 870], [750, 915], [530, 815], [380, 590], [165, 215]], viaBack: [[165, 215], [380, 590], [530, 815], [710, 905], [790, 870], [830, 780], [960, 760], [1000, 575], [930, 540], [950, 390], [1060, 360], [1100, 210], [1480, 262]], kind: 'dolmus' },
  { id: 'otogar', name: 'Otogar – Meydan – Gar', via: [[1470, -800], [0, 18], [-400, 160]], kind: 'dolmus' },
  { id: 'hastane', name: 'Stadyum – Çarşı – Devlet Hastanesi', via: [[-800, -3180], [-330, -1400], [-270, -790], [0, 18], [1470, 170]], kind: 'dolmus' },
  { id: 'mangit', name: 'Çarşı – Büyükmangıt köy hattı', via: [[-270, -790], [-1490, -1400], [-4811, -2110]], kind: 'dolmus' },
  { id: 'okul', name: 'Öğrenci servisi – Altı Ocak Lisesi', via: [[1300, -3000], [900, -2250], [620, -1500], [115, -1900]], kind: 'servis', time: 560 },
];
const rnd = (a, b) => a + Math.random() * (b - a);

export function buildLine(def, back) {
  const via = back ? def.viaBack || def.via.slice().reverse() : def.via; let path = []; if (!via.every(p => openAt(...p))) return null;
  for (let i = 1; i < via.length; i++) { const r = route(...via[i - 1], ...via[i]); if (!r) return null; path = path.concat(path.length ? r.slice(1) : r); }
  // drop out-and-back spurs at the waypoints
  for (let i = 1; i < path.length - 1; i++) if (Math.hypot(path[i - 1][0] - path[i + 1][0], path[i - 1][1] - path[i + 1][1]) < .5) { path.splice(i, 2); i = Math.max(0, i - 2); }
  const at = [0]; for (let i = 1; i < path.length; i++) at.push(at[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const L = at[at.length - 1], line = { def, back, path, at, length: L, stops: [] };
  const n = Math.max(2, Math.round(L / (def.kind === 'servis' ? 480 : L > 5000 ? 620 : 430)));
  const used = new Set();
  for (let i = 0; i <= n; i++) {
    const want = 30 + (L - 60) * i / n; let s = null;
    for (const [far, free] of [[50, [-9, -4, 0, 4, 8]], [180, [-4, 0, 4]]]) for (let d = 0; d < far && !s; d = d <= 0 ? -d + 12 : -d) { const q = want + d; if (q > 15 && q < L - 10) s = spot(line, q, free); }   // first a place with a whole pavement, not the tip between two streets
    if (!s || line.stops.length && s.s - line.stops[line.stops.length - 1].s < 120) continue;
    s.name = nameFor(s, used); used.add(s.name); s.i = line.stops.length; line.stops.push(s);
  }
  return line;
}
export function pointAt(line, s) {
  const { at, path } = line; let lo = 0, hi = at.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (at[m] <= s) lo = m; else hi = m; }
  const a = path[lo], b = path[hi], l = at[hi] - at[lo] || 1, t = Math.max(0, Math.min(1, (s - at[lo]) / l));
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l };
}
// A stop needs a straight piece of flat road and free pavement on the right-hand side.
function spot(line, s, free = [-4, 0, 4]) {
  const p = pointAt(line, s), a = pointAt(line, s - 14), b = pointAt(line, s + 14);
  if (a.dx * b.dx + a.dz * b.dz < .96) return null;
  const { road, y } = groundAt(p.x, p.z, 1); if (!road || y > .1 || road.w < 5.5) return null; // groundAt reuses one result object
  const w = road.w / 2, rx = -p.dz, rz = p.dx, o = { x: p.x + rx * (w + 2), z: p.z + rz * (w + 2) };
  for (const k of free) { const x = o.x + p.dx * k, z = o.z + p.dz * k; if (buildingAt(x, z) || groundAt(x, z, 1).road) return null; }
  return { s, px: p.x + rx * Math.max(0, w - 1.3), pz: p.z + rz * Math.max(0, w - 1.3), x: o.x, z: o.z, dx: p.dx, dz: p.dz, rx, rz, road: road.name, wait: [] };
}
const GOOD = { square: 9, hospital: 8, station: 8, train_station: 8, bus_station: 8, stadium: 7, park: 7, school: 6, place_of_worship: 6, courthouse: 6, community_centre: 7, clinic: 5, pharmacy: 4, bakery: 3, social_facility: 5 };
const short = n => n.replace(/ (İlkokulu|Ortaokulu|Anaokulu|Mesleki ve Teknik Anadolu Lisesi|Anadolu Lisesi)$/, ' Okulu').replace(/^Ceyhan (?=.{9})/, '').replace(/^Ceyhan$/, 'Ceyhan Garı').replace('Saglıgı', 'Sağlığı').replace('Camlıyol', 'Çamlıyol');
function nameFor(s, used) {
  let best = null, bs = 0;
  for (const p of W.places) { const q = GOOD[p.k]; if (!q) continue; const d = Math.hypot(p.x - s.x, p.z - s.z), v = q - d / 40, n = short(p.name); if (d < 200 && v > bs && !used.has(n) && n.length < 27) { bs = v; best = n; } }
  if (best) return best;
  if (s.road && !used.has(s.road)) return s.road;
  // a street without a name on the map: the named street at the next corner tells where it is, as people would say it
  let cn = null, cd = 260; for (const r of W.roads) if (r.name && r.name !== s.road && !/Bulvarı/.test(r.name) && !used.has(r.name + ' Köşesi')) for (const k of r.n) { const d = Math.hypot(W.nx[k] - s.x, W.nz[k] - s.z); if (d < cd) { cd = d; cn = r.name; } }
  if (cn) return cn + ' Köşesi'; const hood = hoodAt(s.x, s.z) + ' Mah.'; if (!used.has(hood)) return hood;
  for (let i = 2; ; i++) { const n = `${s.road || hoodAt(s.x, s.z)} ${i}`; if (!used.has(n)) return n; }
}

// what somebody looks like is one number (people.js, look): the school service carries schoolchildren only, and who looks like one pays like one
const schoolchild = r => (r * 48.83 + .31) % 1 >= .86, LAST = [], someone = pupils => { let r, m, n = 0; do { r = Math.random(); m = bodyOf(r).model; } while (pupils && !schoolchild(r) || n++ < 30 && LAST.includes(m)); LAST.push(m); if (LAST.length > (pupils ? 4 : 13)) LAST.splice(0, LAST.length - (pupils ? 4 : 13)); return r; };   // nobody meets the same body twice in a row
// One trip along a line.
const SILK = 3.3;   // m/s², a halt softer than this is not felt
export class Trip {
  constructor(line, emit, spec, places) {
    const seats = this.seats = spec.seats; for (const s of line.stops) s.wait = []; let sum = 0;
    Object.assign(this, { line, emit, next: 0, aboard: [], cash: 0, tips: 0, carried: 0, missed: 0, comfort: 100, t: 0, at: null, done: false, s: 0, off: 0, near: 1e9 });
    const last = line.stops.length - 1;
    for (const s of line.stops) {
      const n = s.i === last ? 0 : line.def.kind === 'servis' ? Math.min(2, seats - sum) : s.i === 0 ? 4 : Math.floor(rnd(0, 4.6));
      sum += n; for (let k = 0; k < n; k++) { const look = someone(line.def.kind === 'servis'); s.wait.push({ id: Math.random(), to: line.def.kind === 'servis' ? last : Math.min(last, s.i + 1 + Math.floor(rnd(1, Math.max(2, last - s.i)))), look, pupil: line.def.kind !== 'servis' && (schoolchild(look) || Math.random() < .14), wishes: line.def.kind !== 'servis' && wishes() }); }
    }
    this.flow = new Flow(line, spec, places); this.wish = new Wish(this);
  }
  // one more passenger for a stop, before the trip begins
  join(s, p) { s.wait.push(p); this.flow.people = this.flow.people.filter(q => q.stop !== s); this.flow.wait(s); }
  spot(s) { return spot(this.line, s); }
  get stop() { return this.line.stops[this.next]; }
  get left() { return this.line.def.time ? this.line.def.time - this.t : null; }
  step(dt, v) {
    if (this.done) { this.flow.step(dt, v, this); return; }
    this.t += dt; const s = this.stop, dx = v.x - s.px, dz = v.z - s.pz;
    this.track(v);
    const along = dx * s.dx + dz * s.dz, side = Math.abs(dx * s.rx + dz * s.rz); this.near = Math.hypot(dx, dz);
    const here = Math.abs(along) < 11 && side < 3.6 && this.along(v, s) > .7;
    this.at = here ? s : null; this.flow.step(dt, v, this); this.wish.step(dt, v);
    // comfort: hard braking, hard turns and crashes
    const rough = Math.min(5, Math.max(0, Math.abs(v.acc) - 4.4)) + Math.max(0, Math.abs(v.lat) - 3.6) + Math.min(3, Math.max(0, Math.abs(v.jerk) - 16) * .07) + Math.min(4, Math.max(0, Math.abs(v.hv) - .3) * 13);   // also sudden changes, and kerbs taken too fast
    if (this.aboard.length) { const k = Math.min(this.comfort, rough * dt * 2.2 * (this.soft ?? 1)); this.comfort -= k; this.sore = (this.sore || 0) + k; if (!rough && this.sore > 0 && v.kmh > 8) { const h = Math.min(this.sore, dt * .09); this.sore -= h; this.comfort = Math.min(100, this.comfort + h); } }   // calm driving makes up for a rough moment, slowly (5 points a minute); never for a blow or a fright
    if (v.hit) { this.crashes = (this.crashes || 0) + 1; if (this.aboard.length) this.comfort = Math.max(0, this.comfort - v.hit * 2); this.emit('crash', v.hit); v.hit = 0; }
    // "yağ gibi durdun": a halt at a stop that nobody on board felt. Several in a row are worth a tip (main.js)
    if (v.kmh > 14) this.rolling = true; this.peak = v.calm < -.4 ? Math.max(this.peak || 0, -v.calm) : v.v ? (this.peak || 0) * Math.exp(-dt) : this.peak || 0;
    if (this.rolling && v.v === 0) { this.rolling = false; if (here && this.aboard.length && this.felt !== s) { this.felt = s; this.silk = this.peak < SILK ? (this.silk || 0) + 1 : 0; this.silkBest = Math.max(this.silkBest || 0, this.silk); this.emit('silk', this.silk); } }
    if (here && v.door > .95 && v.kmh < 1) {
      // one at a time through the door: first everybody who leaves, then the queue
      this.served = s; const F = this.flow, off = this.aboard.filter(p => p.to === s.i); this.ready = false;
      if (F.empty || off.length) {
        const p = off.length && F.calm && F.nextOff(off);
        if (p) { this.aboard.splice(this.aboard.indexOf(p), 1); this.carried++; F.leave(p); this.emit('off', p); }
        else if (off.length || !F.still) { /* somebody is still on the way to the door */ }
        else if (s.wait.length && this.aboard.length < this.seats) { const q = F.roomy && F.head(s, v); if (q) { s.wait.splice(s.wait.indexOf(q), 1); this.aboard.push(q); if (this.line.def.kind !== 'servis') this.cash += q.pupil ? PUPIL : FARE; F.enter(q, v); this.emit('on', q); } }
        else this.ready = true;
      }
    } else this.ready = false;
    if (this.ready && this.next === this.line.stops.length - 1 && !this.aboard.length) return this.finish();
    // the stop is behind us: served, or driven past
    if (!here && (this.served === s && v.door < .05 || this.s > s.s + 45 && this.near > 40)) {
      if (this.served !== s) { this.missed += s.wait.length; const o = this.aboard.filter(p => p.to === s.i); o.forEach(p => p.to = Math.min(s.i + 1, this.line.stops.length - 1)); this.comfort = Math.max(0, this.comfort - o.length * 4); this.emit('missed', s); }
      if (this.next < this.line.stops.length - 1) { this.next++; this.emit('next', this.stop); }
    }
  }
  scare() { if (this.aboard.length) this.comfort = Math.max(0, this.comfort - 4); }
  along(v, s) { return v.fx * s.dx + v.fz * s.dz; }
  // progress along the line: closest point, searched near the last one
  track(v) {
    let best = 1e9, bs = this.s;
    const scan = (a, b, st) => { for (let s = Math.max(0, a); s <= Math.min(this.line.length, b); s += st) { const p = pointAt(this.line, s), d = Math.hypot(p.x - v.x, p.z - v.z); if (d < best) { best = d; bs = s; } } };
    scan(this.s - 40, this.s + 60, 4); if (best > 45 && Math.random() < .05) scan(0, this.line.length, 15);
    this.s = bs; this.off = best;
  }
  get distance() { return Math.max(0, this.off > 60 ? this.near : Math.abs(this.stop.s - this.s)); }
  get direction() { return this.near < 25 ? 0 : this.stop.s - this.s; }
  finish() {
    this.done = true; const k = this.comfort / 100;
    if (this.line.def.kind === 'servis') this.cash += Math.round((this.left >= 0 ? 900 : 450) * (this.carried / Math.max(1, this.carried + this.missed)) / 10) * 10;
    this.cash = Math.ceil(this.cash); this.bonus = Math.round(this.cash * .25 * k * k / 5) * 5; this.stars = Math.max(1, Math.round(k * 5 - Math.min(2, this.missed * .25))); this.emit('done', this);
  }
}
