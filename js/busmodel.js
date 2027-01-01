// People and stops. The vehicles are in busbody.js.
import * as T from '../vendor/three.module.min.js';
import { Buf, rgb } from './buf.js';

const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
const lam = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
const block = (b, x0, x1, y0, y1, z0, z1, c) => b.geo(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), M((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), rgb(c));
const mesh = b => { const m = new T.Mesh(b.build(), lam); m.castShadow = true; return m; };
export function textTexture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }

const SKIN = ['#d9a982', '#c9946b', '#e2b894'], TOP = ['#7a2f35', '#33506e', '#e4dfd2', '#4c6b4a', '#2f3338', '#b98a3e', '#8596a3', '#6a4a72'], LEG = ['#2c313a', '#4a5a70', '#57493c', '#1f2226'], HAIR = ['#2a211b', '#4b3625', '#8d8a86', '#17130f'];
export function person(r, sit) {
  const b = new Buf(), p = (l, k) => l[Math.floor((r * (k * 7.13 + 1)) % 1 * l.length)], skin = rgb(p(SKIN, 1)), top = rgb(p(TOP, 2)), leg = rgb(p(LEG, 3)), scarf = (r * 91) % 1 < .3, y = sit ? -.42 : 0;
  for (const s of [-1, 1]) {
    if (sit) { b.geo(new T.CapsuleGeometry(.085, .34, 2, 6), M(s * .1, .5, -.2, Math.PI / 2), leg); b.geo(new T.CapsuleGeometry(.07, .32, 2, 6), M(s * .1, .24, -.42), leg); }
    else { b.geo(new T.CapsuleGeometry(.085, .68, 2, 6), M(s * .1, .46, 0), leg); b.geo(new T.BoxGeometry(.11, .08, .25), M(s * .1, .04, -.04), rgb('#211d1a')); }
    b.geo(new T.CapsuleGeometry(.055, .5, 2, 6), M(s * (sit ? .2 : .26), 1.14 + y, sit ? -.1 : 0, sit ? .5 : 0, 0, sit ? 0 : s * .09), top);
  }
  b.geo(new T.CapsuleGeometry(.185, .36, 3, 8), M(0, 1.16 + y, 0), top); b.geo(new T.SphereGeometry(.115, 10, 8), M(0, 1.64 + y, -.01), skin);
  b.geo(new T.SphereGeometry(scarf ? .145 : .125, 10, 6, 0, 6.3, 0, scarf ? 2.1 : 1.5), M(0, 1.655 + y, .025, .35), scarf ? top : rgb(p(HAIR, 4)));
  return mesh(b);
}

// shelters and waiting people of the current line
export class StopView {
  constructor(scene) {
    this.scene = scene; this.g = new T.Group(); scene.add(this.g); this.walk = [];
    const c = textTexture(128, 512, (g, w, h) => { g.strokeStyle = '#ffd257'; g.lineWidth = 9; g.strokeRect(6, 6, w - 12, h - 12); g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.fillStyle = '#ffd257'; g.font = '700 74px "Barlow Semi Condensed",Arial'; g.textAlign = 'center'; g.fillText('DOLMUŞ', 0, 26); g.restore(); });
    this.bay = new T.Mesh(new T.PlaneGeometry(2.6, 16), new T.MeshBasicMaterial({ map: c, alphaTest: .4, depthTest: false, depthWrite: false })); this.bay.rotation.order = 'YXZ'; this.bay.renderOrder = -86; this.bay.visible = false; scene.add(this.bay);
  }
  show(line) {
    this.g.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material && m.material !== lam) { m.material.map?.dispose(); m.material.dispose(); } }); this.g.clear(); this.walk.length = 0; this.bay.visible = false; this.line = line; if (!line) return;
    for (const s of line.stops) {
      const h = new T.Group(); h.position.set(s.x, 0, s.z); h.rotation.y = Math.atan2(-s.dx, -s.dz); // local -z along the street, +x away from it
      const b = new Buf(), N = '#2f3e56'; for (const z of [-1.7, 1.7]) { block(b, .9, .97, 0, 2.4, z - .035, z + .035, N); block(b, -.35, -.28, 0, 2.4, z - .035, z + .035, N); }
      block(b, -.55, 1.05, 2.4, 2.5, -1.9, 1.9, N); block(b, .45, .85, .44, .5, -1.4, 1.4, '#8a6a48'); for (const z of [-1.1, 1.1]) block(b, .6, .7, 0, .44, z - .04, z + .04, N); block(b, .92, .95, .25, 2.1, -1.65, 1.65, '#a9bcc4'); block(b, -.58, -.53, 0, 2.9, 2.4, 2.46, N);
      h.add(mesh(b));
      const sign = (w, hh, t, x, y, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, hh), new T.MeshBasicMaterial({ map: t, side: T.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; h.add(m); };
      sign(3.6, .36, textTexture(720, 72, (c, w, q) => { c.fillStyle = '#22406e'; c.fillRect(0, 0, w, q); c.fillStyle = '#fff'; c.font = '600 48px "Barlow Semi Condensed",Arial'; c.textAlign = 'center'; c.fillText(s.name, w / 2, 53, w - 30); }), -.57, 2.52, 0, -Math.PI / 2);
      sign(.6, .6, textTexture(128, 128, (c, w) => { c.fillStyle = '#22406e'; c.fillRect(0, 0, w, w); c.fillStyle = '#fff'; c.font = '700 104px "Barlow Semi Condensed",Arial'; c.textAlign = 'center'; c.fillText('D', 64, 100); }), -.55, 2.75, 2.43, 0);
      s.people = s.wait.map((p, k) => { const m = person(p.look); m.position.set(-.1 + (k % 2) * .5, 0, -1.2 + k * .75); m.rotation.y = Math.PI / 2 + (p.look - .5); h.add(m); m.pid = p.id; return m; }); s.h = h; this.g.add(h);
    }
  }
  target(s) { this.bay.visible = !!s; if (s) { this.bay.position.set(s.px, 0, s.pz); this.bay.rotation.set(-Math.PI / 2, Math.atan2(-s.dx, -s.dz), 0); } }
  board(p, s, v) { const i = s.people.findIndex(m => m.pid === p.id); if (i >= 0) { const m = s.people.splice(i, 1)[0]; this.scene.attach(m); this.walk.push({ m, t: 0, from: m.position.clone(), to: this.doorAt(v), end: true }); } }
  alight(p, v) { const m = person(p.look), a = this.doorAt(v), b = a.clone(); b.x += Math.cos(v.yaw) * 2.6 - v.fx * -3; b.z += -Math.sin(v.yaw) * 2.6 + v.fz * 3; this.scene.add(m); this.walk.push({ m, t: 0, from: a, to: b, end: false }); }
  doorAt(v) { const d = -(v.spec.door[0] + v.spec.door[1]) / 2; return new T.Vector3(v.x + Math.cos(v.yaw) * 1.15 + v.fx * d, 0, v.z - Math.sin(v.yaw) * 1.15 + v.fz * d); }
  update(dt) {
    for (let i = this.walk.length - 1; i >= 0; i--) { const w = this.walk[i]; w.t += dt; const L = Math.max(.1, w.from.distanceTo(w.to)) / 2.6, k = Math.min(1, w.t / L); w.m.position.lerpVectors(w.from, w.to, k); w.m.position.y = Math.abs(Math.sin(w.t * 9)) * .05 + (w.end ? Math.max(0, k - .8) * 2 : 0); if (k < 1) w.m.rotation.y = Math.atan2(w.from.x - w.to.x, w.from.z - w.to.z); if (w.t > L + (w.end ? 0 : 25)) { this.scene.remove(w.m); w.m.geometry.dispose(); this.walk.splice(i, 1); } }
  }
}
