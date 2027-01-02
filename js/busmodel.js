// People and stops. The vehicles are in busbody.js.
import * as T from '../vendor/three.module.min.js';
import { Buf, rgb } from './buf.js';
import { person, give, doing } from './people.js';
import { Sheet } from './rig.js';

const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
const block = (b, x0, x1, y0, y1, z0, z1, c) => b.geo(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), M((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), rgb(c));
const picture = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
export function textTexture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }

// the medal of tiles on which the vehicle stands in the garage
export function medal() {
  const t = textTexture(512, 512, (g, w) => { g.translate(w / 2, w / 2); g.scale(.5, .5); const ring = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }, star = (r, n, k, c, a = 0) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n * 2; i++) { const q = a + i * Math.PI / n, e = i % 2 ? r * k : r; g.lineTo(Math.cos(q) * e, Math.sin(q) * e); } g.fill(); }, round = (r, n, f) => { for (let i = 0; i < n; i++) { g.save(); g.rotate(i * 2 * Math.PI / n); g.translate(r, 0); f(i); g.restore(); } }, dia = (a, b, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(-a, 0); g.lineTo(0, -b); g.lineTo(a, 0); g.lineTo(0, b); g.fill(); };
    ring(508, '#3a2a20'); ring(500, '#e9dcc0'); ring(488, '#1f6f86'); round(452, 36, i => { dia(24, 30, i % 2 ? '#f6efdd' : '#e0b04a'); dia(11, 14, '#b5322b'); }); ring(416, '#f6efdd'); ring(406, '#23384f'); star(400, 16, .8, '#2f8a99'); star(330, 16, .74, '#f6efdd', .196); star(300, 16, .74, '#b5322b', .196); ring(200, '#f6efdd'); ring(190, '#1f6f86'); star(186, 8, .66, '#f6efdd'); star(150, 8, .6, '#e0b04a', .39); ring(60, '#b5322b'); round(360, 16, () => dia(18, 9, '#e0b04a')); });
  const m = new T.Mesh(new T.CircleGeometry(4.5, 48), new T.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.visible = false; return m;
}
// shelters and waiting people of the current line
export class StopView {
  constructor(scene, pack) {
    this.scene = scene; this.pack = pack; this.parcels = []; this.who = new Map(); this.seen = new Set();
    const c = textTexture(128, 512, (g, w, h) => { g.strokeStyle = '#ffd257'; g.lineWidth = 9; g.strokeRect(6, 6, w - 12, h - 12); g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.fillStyle = '#ffd257'; g.font = '700 74px "Barlow Semi Condensed",Arial'; g.textAlign = 'center'; g.fillText('DOLMUŞ', 0, 26); g.restore(); });
    this.bay = new T.Mesh(new T.PlaneGeometry(2.6, 16), new T.MeshBasicMaterial({ map: c, alphaTest: .4, depthWrite: false })); this.bay.material.defines = { FLOOR: '' }; this.bay.rotation.order = 'YXZ'; this.bay.renderOrder = .85; this.bay.visible = false; scene.add(this.bay);
  }
  show(line) {
    this.clear();
    for (const p of this.parcels) this.pack.remove(p); this.parcels = []; if (this.names) { this.names.removeFromParent(); this.names.geometry.dispose(); this.names.material.map.dispose(); this.names.material.dispose(); this.names = null; } this.bay.visible = false; this.line = line; if (!line) return;
    const all = new Buf(), signs = new Buf(), sheet = new Sheet(1456, 80 * Math.ceil(line.stops.length / 2) + 216), D = picture(128, 128, (c, w) => { c.fillStyle = '#22406e'; c.fillRect(0, 0, w, w); c.fillStyle = '#fff'; c.font = '700 104px "Barlow Semi Condensed",Arial'; c.textAlign = 'center'; c.fillText('D', 64, 100); }), chart = new T.PlaneGeometry(1.06, 1.06), long = new T.PlaneGeometry(3.6, .36), square = new T.PlaneGeometry(.6, .6);
    // the map of the line in its belt of tiles, on the glass of every shelter
    const plan = picture(200, 200, (c, w) => { c.fillStyle = '#f6efdd'; c.fillRect(0, 0, w, w); c.fillStyle = '#1f6f86'; for (const q of [0, w - 18]) { c.fillRect(0, q, w, 18); c.fillRect(q, 0, 18, w); } for (let i = 0; i < 11; i++) for (const [x, y] of [[9 + i * 18.2, 9], [9 + i * 18.2, w - 9], [9, 9 + i * 18.2], [w - 9, 9 + i * 18.2]]) { c.save(); c.translate(x, y); c.rotate(.785); c.fillStyle = i % 2 ? '#f6efdd' : '#e0b04a'; c.fillRect(-4.4, -4.4, 8.8, 8.8); c.fillStyle = '#b5322b'; c.fillRect(-1.8, -1.8, 3.6, 3.6); c.restore(); }
      const P = line.stops, X = P.map(s => s.x), Z = P.map(s => s.z), x0 = Math.min(...X), z0 = Math.min(...Z), k = 118 / Math.max(Math.max(...X) - x0, Math.max(...Z) - z0, 1); c.fillStyle = '#22406e'; c.font = '700 20px "Barlow Semi Condensed",Arial'; c.textAlign = 'center'; c.fillText('DOLMUŞ HATTI', w / 2, 41); c.strokeStyle = '#d9a23c'; c.lineWidth = 6; c.lineJoin = 'round'; c.beginPath(); for (const s of P) c.lineTo(41 + (s.x - x0) * k, 54 + (s.z - z0) * k); c.stroke(); for (const s of P) { c.fillStyle = '#b5322b'; c.beginPath(); c.arc(41 + (s.x - x0) * k, 54 + (s.z - z0) * k, 4.5, 0, 7); c.fill(); } });
    for (const s of line.stops) {
      const m = M(s.x, 0, s.z, 0, Math.atan2(-s.dx, -s.dz)); // local -z along the street, +x away from it
      const b = new Buf(), N = '#1f5f72', O = '#9a6a3c'; for (const z of [-1.7, 1.7]) { block(b, .9, .98, 0, 2.4, z - .04, z + .04, N); block(b, -.35, -.27, 0, 2.4, z - .04, z + .04, N); block(b, -.35, .98, 2.2, 2.28, z - .03, z + .03, N); }
      block(b, -.6, 1.1, 2.4, 2.47, -1.95, 1.95, O); block(b, -.5, 1, 2.47, 2.56, -1.85, 1.85, '#b9674a'); block(b, -.61, 1.11, 2.34, 2.4, -1.96, 1.96, '#e9dcc0'); block(b, .92, .95, .25, 2.1, -1.65, -.52, '#a9c4c8'); block(b, .92, .95, .25, 2.1, -.45, 1.65, '#a9c4c8'); block(b, -.58, -.53, 0, 2.49, 2.4, 2.46, N);
      for (const x of [.44, .58, .72]) block(b, x, x + .11, .44, .49, -1.4, 1.05, O); for (const y of [.66, .82]) block(b, .84, .88, y, y + .1, -1.4, 1.05, O); for (const z of [-1.1, .75]) block(b, .5, .86, 0, .44, z - .04, z + .04, N);
      block(b, .52, .7, .49, .5, -.22, -.04, '#e6e9ea'); block(b, .58, .64, .5, .6, -.16, -.1, '#b4541e'); block(b, .5, .82, 0, .34, 1.24, 1.56, '#d8a23a'); block(b, .5, .82, .34, .38, 1.24, 1.56, '#5b4030'); for (const [x, z, y, c] of [[.6, 1.34, .62, '#4d7a34'], [.73, 1.45, .7, '#5b8a3c'], [.62, 1.48, .56, '#d8322c'], [.72, 1.33, .6, '#d8322c']]) b.geo(new T.IcosahedronGeometry(c[1] === 'd' ? .09 : .15, 0), M(x, y - .06, z), rgb(c));   // a glass of tea, geraniums in an oil tin
      block(b, -.28, .06, .1, .78, -1.66, -1.42, '#2f6f58'); all.join(b.turn(m));
      sheet.put(signs, chart, m.clone().multiply(M(.91, 1.45, -1.08, 0, -Math.PI / 2)), plan, true);
      sheet.put(signs, long, m.clone().multiply(M(-.63, 2.6, 0, 0, -Math.PI / 2)), picture(720, 72, (c, w, q) => { c.fillStyle = '#22406e'; c.fillRect(0, 0, w, q); c.fillStyle = '#fff'; c.font = '600 48px "Barlow Semi Condensed",Arial'; c.textAlign = 'center'; c.fillText(s.name, w / 2, 53, w - 30); }), true); sheet.put(signs, square, m.clone().multiply(M(-.55, 2.75, 2.43)), D, true);
    }
    this.names = new T.Mesh(signs.build(), new T.MeshBasicMaterial({ map: sheet.tex })); this.names.frustumCulled = false; this.scene.add(this.names); this.pack.seal(); this.pack.add('plain', all, { near: 420, cast: true }); this.parcels = this.pack.seal();
  }
  target(s) { this.bay.visible = !!s; if (s) { this.bay.position.set(s.px, 0, s.pz); this.bay.rotation.set(-Math.PI / 2, Math.atan2(-s.dx, -s.dz), 0); } }
  clear() { for (const m of this.who.values()) give(m); this.who.clear(); }
  // draws everybody where boarding.js says they are: at the stops, in the doorway, on the seats
  update(trip, bus, v, cam, cabin) {
    const x = cam.x, z = cam.z;
    const all = trip?.flow.people || [], seen = this.seen; seen.clear(); const lean = v.lean || 0, nod = v.nod || 0;
    for (const p of all) {
      const b = p.b, d = b.bus ? 0 : Math.hypot(b.x - x, b.z - z); if (d > 170 || p.does === 'gone') continue; let m = this.who.get(p); if (!m) this.who.set(p, m = person(p.look)); seen.add(p);
      const home = b.bus ? bus.body : this.scene; if (m.parent !== home) home.add(m); m.position.set(b.x, b.y + (b.bus ? (v.hop || 0) * (b.sit ? .8 + .25 * Math.max(0, b.z / 3) + .35 * (p.look || 0) : .4) : 0) + (m.l.h < .85 ? (b.sit || 0) * .58 * (.96 - m.l.h) : 0), b.z); m.rotation.set(0, b.yaw, 0, 'YXZ'); if (b.bus) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), k = (b.sit ? .7 : 1) * (.75 + (p.look || 0) * .5); m.rotation.x = (nod * c - lean * s) * k; m.rotation.z = (nod * s + lean * c) * k; } m.castShadow = !b.bus || b.x > .5; m.near(b.bus ? cabin || b.x > .5 && Math.hypot(v.x - x, v.z - z) < 16 : d < 16); m.mood = p.mood; m.pose(b.phase, b.swing, doing(b.sit, b.face, b.g, b.ga, b.lean));
    }
    for (const [p, m] of this.who) if (!seen.has(p)) { give(m); this.who.delete(p); }
  }
}
