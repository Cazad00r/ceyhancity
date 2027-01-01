// Full city map: drag, zoom, search places, pick where to start driving.
import { W, latLon, hoodAt, openAt } from './world.js';
const COL = { city: '#e6ddcb', farm: '#dfe0b4', orchard: '#cfdca4', scrub: '#d5d9b0', forest: '#b4cc97', industry: '#d8d4cf', quarry: '#ddd0b4', yard: '#e5d8c4', grass: '#c0d99a', park: '#b2d68b', cemetery: '#bccfa5', paved: '#d2d2d0', pitch: '#8ec884', water: '#8fbfd4', pool: '#6cc3dd' };
const RD = [['track', '#c2b593', 2.5], ['path', '#c2b593', 1.5], ['footway', '#cdbfae', 1.5], ['service', '#f7f4ee', 3.5], ['residential', '#fff', 6], ['living_street', '#fff', 5.5], ['unclassified', '#fff', 6], ['tertiary', '#fbe9a5', 9], ['secondary', '#f7cf72', 11], ['primary', '#f2a85d', 13], ['trunk', '#ec8a5a', 14], ['motorway', '#e2656a', 15]];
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
  select(p) { this.pick = p; const [a, b] = latLon(p.x, p.z); const ok = openAt(p.x, p.z); this.el.querySelector('#mapn').textContent = p.name || hoodAt(p.x, p.z); this.el.querySelector('#mapc').textContent = !ok ? 'Geliştiriliyor, henüz kapalı' : `${a.toFixed(5)}° K, ${b.toFixed(5)}° D`; this.el.querySelector('#mapgo').disabled = !ok; this.draw(); }
  open(v, line) { this.el.hidden = false; this.v = v; this.line = line; this.x = v.x; this.z = v.z; this.k = line ? .13 : .25; this.select({ name: 'Aracın yeri', x: v.x, z: v.z }); }
  paths() {
    const path = (list) => { const p = new Path2D(); for (const l of list) l.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); return p; };
    this.pa = Object.keys(COL).map(k => { const p = new Path2D(); for (const a of W.areas) if (a.k === k) for (const r of a.rings) { r.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); p.closePath(); } return [COL[k], p]; });
    this.pr = RD.map(([k, c, w]) => [c, w, path(W.roads.filter(r => r.c === k || r.c === k + '_link' || k === 'footway' && (r.c === 'pedestrian' || r.c === 'steps')).map(r => r.n.map(n => [W.nx[n], W.nz[n]]))), k]);
    this.ps = path(W.streams.map(s => s.p)); this.pl = path(W.rails.map(s => s.p)); this.pb = path(W.buildings.map(b => [...b.p, b.p[0]]));
  }
  draw() {
    if (!this.pa) this.paths(); const { w, h } = this.size(), d = Math.min(2, devicePixelRatio || 1), g = this.g, k = this.k;
    if (this.cv.width !== w * d || this.cv.height !== h * d) { this.cv.width = w * d; this.cv.height = h * d; }
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#e9e7c9'; g.fillRect(0, 0, w, h); g.setTransform(d * k, 0, 0, d * k, d * (w / 2 - this.x * k), d * (h / 2 - this.z * k)); g.lineJoin = g.lineCap = 'round';
    for (const [c, p] of this.pa) { g.fillStyle = c; g.fill(p, 'evenodd'); }
    g.strokeStyle = COL.water; g.lineWidth = Math.max(5, 1 / k); g.stroke(this.ps); if (k > .35) { g.fillStyle = '#cdbfa9'; g.fill(this.pb); }
    for (const [c, m, p, n] of this.pr) { if (k < .09 && ['service', 'footway', 'path', 'track'].includes(n)) continue; const big = m > 8, lw = Math.max(m, (big ? 2.4 : .8) / k); if (k > .12 || big) { g.strokeStyle = 'rgba(110,95,75,.5)'; g.lineWidth = lw + 1.6 / k; g.stroke(p); } g.strokeStyle = c; g.lineWidth = lw; g.stroke(p); }
    g.strokeStyle = '#6a6460'; g.lineWidth = Math.max(3, 1.6 / k); g.setLineDash([12 / k, 6 / k]); g.stroke(this.pl); g.setLineDash([]);
    // closed neighbourhoods are greyed out
    const o = W.open.rings[0], sh = new Path2D(); sh.rect(-30000, -30000, 60000, 60000); o.forEach((q, i) => i ? sh.lineTo(q[0], q[1]) : sh.moveTo(q[0], q[1])); sh.closePath(); g.fillStyle = 'rgba(92,98,104,.72)'; g.fill(sh, 'evenodd');
    g.strokeStyle = '#f6b81f'; g.lineWidth = 3.5 / k; g.beginPath(); o.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.stroke();
    if (this.line) { g.strokeStyle = '#1f6fb5'; g.globalAlpha = .85; g.lineWidth = 6 / k; g.beginPath(); this.line.path.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); g.globalAlpha = 1; }
    g.setTransform(d, 0, 0, d, 0, 0); const S = (x, z) => [(x - this.x) * k + w / 2, (z - this.z) * k + h / 2], taken = [];
    const label = (t, x, y, f, c) => { g.font = f; const m = g.measureText(t).width / 2 + 4; if (x < -m || x > w + m || y < 0 || y > h || taken.some(q => Math.abs(q[0] - x) < q[2] + m && Math.abs(q[1] - y) < 17)) return; taken.push([x, y, m]); g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
    const F = '"Barlow Semi Condensed",Arial,sans-serif';
    if (this.line) for (const s of this.line.stops) { const [x, y] = S(s.px, s.pz); g.fillStyle = '#fff'; g.strokeStyle = '#1f6fb5'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.stroke(); if (k > .1) label(s.name, x, y - 10, `600 14px ${F}`, '#174a7c'); }
    for (const q of W.hoods) { const [x, y] = S(q.x, q.z), ok = openAt(q.x, q.z); if (!ok && k > .1) label('Geliştiriliyor', x, y + 17, `500 12px ${F}`, '#6b7177'); label(q.name, x, y, `600 ${k > .2 ? 16 : 13}px ${F}`, '#574a38'); }
    if (k > .45) for (const q of W.places) { if (!openAt(q.x, q.z)) continue; const [x, y] = S(q.x, q.z); label(q.name, x, y, `500 13px ${F}`, '#36566b'); }
    if (this.pick) { const [x, y] = S(this.pick.x, this.pick.z); g.fillStyle = '#c8322b'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - 16, y - 18, x - 10, y - 32, x, y - 32); g.bezierCurveTo(x + 10, y - 32, x + 16, y - 18, x, y); g.fill(); g.stroke(); }
    const [x, y] = S(this.v.x, this.v.z); g.save(); g.translate(x, y); g.rotate(-this.v.yaw); g.fillStyle = '#ffb31a'; g.strokeStyle = '#3a2c10'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -12); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
}
