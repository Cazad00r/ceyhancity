// People and stops. The vehicles are in busbody.js.
import * as T from '../vendor/three.module.min.js';
import { Buf, rgb } from './buf.js';
import { person, give } from './people.js';
import { Sheet } from './rig.js';

const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
const block = (b, x0, x1, y0, y1, z0, z1, c) => b.geo(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), M((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), rgb(c));
const picture = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
export function textTexture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }

// shelters and waiting people of the current line
export class StopView {
  constructor(scene, pack) {
    this.scene = scene; this.pack = pack; this.parcels = []; this.who = new Map(); this.seen = new Set();
    const c = textTexture(128, 512, (g, w, h) => { g.strokeStyle = '#ffd257'; g.lineWidth = 9; g.strokeRect(6, 6, w - 12, h - 12); g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.fillStyle = '#ffd257'; g.font = '700 74px "Barlow Semi Condensed",Arial'; g.textAlign = 'center'; g.fillText('DOLMUŞ', 0, 26); g.restore(); });
    this.bay = new T.Mesh(new T.PlaneGeometry(2.6, 16), new T.MeshBasicMaterial({ map: c, alphaTest: .4, depthTest: false, depthWrite: false })); this.bay.rotation.order = 'YXZ'; this.bay.renderOrder = -86; this.bay.visible = false; scene.add(this.bay);
  }
  show(line) {
    this.clear();
    for (const p of this.parcels) this.pack.remove(p); this.parcels = []; if (this.names) { this.names.removeFromParent(); this.names.geometry.dispose(); this.names.material.map.dispose(); this.names.material.dispose(); this.names = null; } this.bay.visible = false; this.line = line; if (!line) return;
    const all = new Buf(), signs = new Buf(), sheet = new Sheet(1456, 80 * Math.ceil(line.stops.length / 2) + 216), D = picture(128, 128, (c, w) => { c.fillStyle = '#22406e'; c.fillRect(0, 0, w, w); c.fillStyle = '#fff'; c.font = '700 104px "Barlow Semi Condensed",Arial'; c.textAlign = 'center'; c.fillText('D', 64, 100); }), long = new T.PlaneGeometry(3.6, .36), square = new T.PlaneGeometry(.6, .6);
    for (const s of line.stops) {
      const m = M(s.x, 0, s.z, 0, Math.atan2(-s.dx, -s.dz)); // local -z along the street, +x away from it
      const b = new Buf(), N = '#2f3e56'; for (const z of [-1.7, 1.7]) { block(b, .9, .97, 0, 2.4, z - .035, z + .035, N); block(b, -.35, -.28, 0, 2.4, z - .035, z + .035, N); }
      block(b, -.55, 1.05, 2.4, 2.5, -1.9, 1.9, N); block(b, .45, .85, .44, .5, -1.4, 1.4, '#8a6a48'); for (const z of [-1.1, 1.1]) block(b, .6, .7, 0, .44, z - .04, z + .04, N); block(b, .92, .95, .25, 2.1, -1.65, 1.65, '#a9bcc4'); block(b, -.58, -.53, 0, 2.49, 2.4, 2.46, N); all.join(b.turn(m));
      sheet.put(signs, long, m.clone().multiply(M(-.57, 2.52, 0, 0, -Math.PI / 2)), picture(720, 72, (c, w, q) => { c.fillStyle = '#22406e'; c.fillRect(0, 0, w, q); c.fillStyle = '#fff'; c.font = '600 48px "Barlow Semi Condensed",Arial'; c.textAlign = 'center'; c.fillText(s.name, w / 2, 53, w - 30); }), true); sheet.put(signs, square, m.clone().multiply(M(-.55, 2.75, 2.43)), D, true);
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
      const home = b.bus ? bus.body : this.scene; if (m.parent !== home) home.add(m); m.position.set(b.x, b.y, b.z); m.rotation.set(0, b.yaw, 0, 'YXZ'); if (b.bus) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), k = (b.sit ? .7 : 1) * (.75 + (p.look || 0) * .5); m.rotation.x = (nod * c - lean * s) * k; m.rotation.z = (nod * s + lean * c) * k; } m.castShadow = !b.bus || b.x > .5; m.near(b.bus ? cabin || b.x > .5 && Math.hypot(v.x - x, v.z - z) < 16 : d < 16); m.pose(b.phase, b.swing, b.sit || -(b.lean || 0));
    }
    for (const [p, m] of this.who) if (!seen.has(p)) { give(m); this.who.delete(p); }
  }
}
