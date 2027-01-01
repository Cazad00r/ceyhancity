// Full city map: drag, zoom, search places, pick where to start driving.
import { W, latLon, hoodAt, openAt } from './world.js';
import { PAL, NEXT, metres, pin } from './nav.js';
const COL = { city: ['#e6e1d5', '#17242f'], farm: ['#e6e6c6', '#1a2a2a'], orchard: ['#d6e2b4', '#182d28'], scrub: ['#dde1bd', '#1a2b2a'], forest: ['#bfd6a4', '#153026'], industry: ['#dcd9d4', '#1c2831'], quarry: ['#dfd5bb', '#22292c'], yard: ['#e4dccb', '#1c2a35'], grass: ['#c9dfae', '#173229'], park: ['#bddb9b', '#18382c'], cemetery: ['#c5d6ad', '#18302a'], paved: ['#d9d9d6', '#1f2c36'], pitch: ['#a5d29a', '#1b3d2e'], water: ['#9fcfe2', '#123a50'], pool: ['#7ccbe4', '#14475f'] };
const RD = [['track', 0, 2.5], ['path', 0, 1.5], ['footway', 0, 1.5], ['service', 1, 3.5], ['residential', 1, 6], ['living_street', 1, 5.5], ['unclassified', 1, 6], ['tertiary', 2, 9], ['secondary', 2, 11], ['primary', 3, 13], ['trunk', 3, 14], ['motorway', 3, 15]];
const norm = s => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
export class CityMap {
  constructor(el, hooks) {
    this.el = el; this.h = hooks; this.cv = el.querySelector('canvas'); this.g = this.cv.getContext('2d'); this.k = .12; this.x = 0; this.z = 0; this.pick = null; this.pts = new Map();
    const c = this.cv;
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); this.pts.set(e.pointerId, [e.offsetX, e.offsetY]); this.moved = 0; });
    c.addEventListener('pointermove', e => {
      const o = this.pts.get(e.pointerId); if (!o) return; const n = [e.offsetX, e.offsetY], other = [...this.pts].find(p => p[0] !== e.pointerId);
      if (other) { const q = other[1], d0 = Math.hypot(o[0] - q[0], o[1] - q[1]), d1 = Math.hypot(n[0] - q[0], n[1] - q[1]); this.zoom(d1 / (d0 || 1), (n[0] + q[0]) / 2, (n[1] + q[1]) / 2); this.moved = 99; } else { this.x -= (n[0] - o[0]) / this.k; this.z -= (n[1] - o[1]) / this.k; this.moved += Math.hypot(n[0] - o[0], n[1] - o[1]); }
      this.pts.set(e.pointerId, n); this.draw();
    });
    const up = e => { if (this.pts.delete(e.pointerId) && e.type === 'pointerup' && this.moved < 8) { const r = this.size(); this.select({ name: '', x: this.x + (e.offsetX - r.w / 2) / this.k, z: this.z + (e.offsetY - r.h / 2) / this.k }); } };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .0015), e.offsetX, e.offsetY); this.draw(); }, { passive: false });
    const q = el.querySelector('#mapq'), list = el.querySelector('#mapr');
    q.addEventListener('input', () => { const s = norm(q.value.trim()); list.replaceChildren(...(s.length < 2 ? [] : [...W.hoods.map(h => ({ ...h, name: h.name + ' Mah.' })), ...W.places, ...this.streets()].filter(p => norm(p.name).includes(s)).slice(0, 8)).map(p => { const b = document.createElement('button'); b.textContent = p.name; b.onclick = () => { list.replaceChildren(); q.value = p.name; this.x = p.x; this.z = p.z; this.k = Math.max(this.k, .6); this.select(p); }; return b; })); });
    el.querySelector('#mapgo').onclick = () => this.pick && hooks.go(this.pick);
    addEventListener('resize', () => !el.hidden && this.draw());
  }
  streets() { if (!this.st) { const m = new Map(); for (const r of W.roads) if (r.name && !m.has(r.name)) { const n = r.n[r.n.length >> 1]; m.set(r.name, { name: r.name, x: W.nx[n], z: W.nz[n] }); } this.st = [...m.values()]; } return this.st; }
  size() { return { w: this.cv.clientWidth, h: this.cv.clientHeight }; }
  zoom(f, px, py) { const r = this.size(), k = Math.max(.03, Math.min(4, this.k * f)); f = k / this.k; this.x += (px - r.w / 2) / this.k * (1 - 1 / f); this.z += (py - r.h / 2) / this.k * (1 - 1 / f); this.k = k; }
  select(p) { this.pick = p; const [a, b] = latLon(p.x, p.z); const ok = openAt(p.x, p.z); const own = p.x === this.v?.x && p.z === this.v?.z, hood = hoodAt(p.x, p.z); this.el.querySelector('#mapn').textContent = p.name || `${hood} Mahallesi`; this.el.querySelector('#mapc').textContent = !ok ? 'Geliştiriliyor, henüz kapalı' : `${p.name ? `${hood} Mahallesi` : `${a.toFixed(4)}° K, ${b.toFixed(4)}° D`}`; const go = this.el.querySelector('#mapgo'); go.disabled = !ok; go.hidden = own; this.draw(); }
  open(v, trip) {
    this.el.hidden = false; this.v = v; this.trip = trip; this.line = trip?.line; this.x = v.x; this.z = v.z; this.k = .25; const list = this.el.querySelector('#mapl'); list.hidden = !trip;
    if (trip) { // the whole line in the picture, the stops as a list beside it
      let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of this.line.path) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, z); d = Math.max(d, z); } const { w, h } = this.size(), side = w > h ? 262 : 0, top = w > h ? 60 : h * .44; this.k = Math.min(1, (w - side - 90) / (c - a + 1), (h - top - 110) / (d - b + 1)); this.x = (a + c) / 2 - side / 2 / this.k; this.z = (b + d) / 2 - (top - 84) / 2 / this.k;
      list.replaceChildren(...this.line.stops.map((s, i) => { const e = document.createElement('button'), n = document.createElement('i'), t = document.createElement('span'), m = document.createElement('b'); n.textContent = i + 1; t.textContent = s.name; m.textContent = i < trip.next ? 'geçildi' : trip.at === s ? 'durakta' : metres(Math.max(0, s.s - trip.s)); e.className = i < trip.next ? 'past' : i === trip.next ? 'next' : ''; e.append(n, t, m); e.onclick = () => { this.k = Math.max(this.k, .7); this.x = s.px - side / 2 / this.k; this.z = s.pz; this.select({ name: s.name, x: s.px, z: s.pz }); }; return e; }));
    }
    this.select({ name: 'Aracın yeri', x: v.x, z: v.z });
  }
  paths() {
    const path = (list) => { const p = new Path2D(); for (const l of list) l.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); return p; };
    this.pa = Object.keys(COL).map(k => { const p = new Path2D(); for (const a of W.areas) if (a.k === k) for (const r of a.rings) { r.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); p.closePath(); } return [COL[k], p]; });
    this.pr = RD.map(([k, c, w]) => [c, w, path(W.roads.filter(r => r.c === k || r.c === k + '_link' || k === 'footway' && (r.c === 'pedestrian' || r.c === 'steps')).map(r => r.n.map(n => [W.nx[n], W.nz[n]]))), k]);
    this.plan = [false, true].map(b => { const p = new Path2D(); for (const q of W.plan.road) if (q.big === b) for (const r of q.rings) { r.forEach((v, i) => i ? p.lineTo(v[0], v[1]) : p.moveTo(v[0], v[1])); p.closePath(); } return p; });
    const big = W.beyond.lines; this.pf = [1, 2, 3].map(k => [k, path(big.filter(r => (/^(motorway|trunk|primary)/.test(r.c) ? 3 : r.c === 'secondary' ? 2 : 1) === k).map(r => r.p))]);
    this.med = path(W.medians.map(m => [...m.p, m.p[0]])); this.ps = path(W.streams.map(s => s.p)); this.pl = path(W.rails.map(s => s.p)); this.pb = path(W.buildings.map(b => [...b.p, b.p[0]]));
  }
  draw() {
    if (!this.pa) this.paths(); const night = true, P = PAL.night, N = 1, R = [P.past, P.road, P.mid, P.big], { w, h } = this.size(), d = Math.min(2, devicePixelRatio || 1), g = this.g, k = this.k;
    if (this.cv.width !== w * d || this.cv.height !== h * d) { this.cv.width = w * d; this.cv.height = h * d; }
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = night ? '#16242c' : '#e6e6c6'; g.fillRect(0, 0, w, h); g.setTransform(d * k, 0, 0, d * k, d * (w / 2 - this.x * k), d * (h / 2 - this.z * k)); g.lineJoin = g.lineCap = 'round';
    for (const [c, p] of this.pa) { g.fillStyle = c[N]; g.fill(p, 'evenodd'); }
    g.strokeStyle = COL.water[N]; g.lineWidth = Math.max(5, 1 / k); g.stroke(this.ps); if (k > .35) { g.fillStyle = P.build; g.fill(this.pb); }
    for (const [c, p] of this.pf) { g.strokeStyle = R[c]; g.lineWidth = Math.max(4 + c * 2, (.6 + c * .4) / k); g.stroke(p); }   // the big streets of the closed part: lines only
    // all borders first, then the streets from the smallest to the largest: where they meet they flow into each other. Far away the two sides of a boulevard are one street.
    const seen = this.pr.filter(q => k >= .09 || !['service', 'footway', 'path', 'track'].includes(q[3])), wide = ([, m]) => Math.max(m + (m > 8 && k < .5 ? 4 : 0), (m > 8 ? 2.4 : .8) / k);
    for (const q of seen) if (q[0] && (k > .12 || q[1] > 8)) { g.strokeStyle = P.edge; g.lineWidth = wide(q) + 1.8 / k; g.stroke(q[2]); } for (const q of seen) { g.strokeStyle = R[q[0]]; g.lineWidth = wide(q); if (!q[0]) { if (k < .3) continue; g.globalAlpha = .55; } g.stroke(q[2]); g.globalAlpha = 1; }
    if (k > .5) { const C = [P.road, P.mid]; g.lineWidth = .9; this.plan.forEach((p, i) => { g.fillStyle = g.strokeStyle = C[i]; g.fill(p, 'evenodd'); g.stroke(p); }); g.fillStyle = P.edge; g.fill(this.med); }   // close up: the real outline, with the medians
    g.strokeStyle = '#6a6460'; g.lineWidth = Math.max(3, 1.6 / k); g.setLineDash([12 / k, 6 / k]); g.stroke(this.pl); g.setLineDash([]);
    // closed neighbourhoods are greyed out
    const o = W.open.rings[0], sh = new Path2D(); sh.rect(-30000, -30000, 60000, 60000); o.forEach((q, i) => i ? sh.lineTo(q[0], q[1]) : sh.moveTo(q[0], q[1])); sh.closePath(); g.fillStyle = night ? 'rgba(10,16,22,.66)' : 'rgba(120,130,138,.6)'; g.fill(sh, 'evenodd');
    g.strokeStyle = night ? '#8a6a24' : '#d99a1c'; g.lineWidth = 2.5 / k; g.beginPath(); o.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.stroke();
    if (this.line) { const way = (from, to, c, m) => { g.strokeStyle = c; g.lineWidth = m / k; g.beginPath(); let on = false; for (let i = 0; i < this.line.path.length; i++) if (this.line.at[i] >= from && this.line.at[i] <= to) { on ? g.lineTo(...this.line.path[i]) : g.moveTo(...this.line.path[i]); on = true; } g.stroke(); }, L = this.line.length, s = this.trip.s; way(0, L, P.wayEdge, 8); way(0, L, P.way, 5); let i = this.line.at.findIndex(a => a > s); if (i > 0) way(0, this.line.at[i], P.past, 5); }
    g.setTransform(d, 0, 0, d, 0, 0); const S = (x, z) => [(x - this.x) * k + w / 2, (z - this.z) * k + h / 2], taken = [];
    const label = (t, x, y, f, c) => { g.font = f; const m = g.measureText(t).width / 2 + 4; if (x < -m || x > w + m || y < 0 || y > h || taken.some(q => Math.abs(q[0] - x) < q[2] + m && Math.abs(q[1] - y) < 17)) return; taken.push([x, y, m]); g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = P.halo; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
    const F = '"Saira Extra Condensed","Arial Narrow",Arial,sans-serif';
    if (this.line) this.line.stops.map((q, i) => [q, i, i === this.trip.next ? 2 : i > this.trip.next ? 1 : 0]).sort((a, b) => a[2] - b[2]).forEach(([q, i, on]) => { const [x, y] = S(q.px, q.pz); taken.push([x, y - 8, 12]); pin(g, x, y, i + 1, on, P, on === 2 ? 1.25 : 1.2); g.textBaseline = 'alphabetic'; if (k > .1 && on) label(q.name, x, y + (on === 2 ? 17 : 24), `600 18px ${F}`, P.text); });
    for (const q of W.hoods) { const [x, y] = S(q.x, q.z), ok = openAt(q.x, q.z); if (!ok && k > .1) label('Geliştiriliyor', x, y + 17, `400 15px ${F}`, night ? '#8397a5' : '#5f6a72'); label(q.name, x, y, `600 ${k > .2 ? 21 : 17}px ${F}`, P.text); }
    if (k > .45) for (const q of W.places) { if (!openAt(q.x, q.z)) continue; const [x, y] = S(q.x, q.z); label(q.name, x, y, `400 16px ${F}`, night ? '#93b2c4' : '#36566b'); }
    if (this.pick) { const [x, y] = S(this.pick.x, this.pick.z); g.fillStyle = '#e2493b'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - 16, y - 18, x - 10, y - 32, x, y - 32); g.bezierCurveTo(x + 10, y - 32, x + 16, y - 18, x, y); g.fill(); g.stroke(); }
    const [x, y] = S(this.v.x, this.v.z); g.save(); g.translate(x, y); g.rotate(-this.v.yaw); g.fillStyle = NEXT; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -12); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
}
