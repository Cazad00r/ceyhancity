// Prototype look of the minibus, people and stops. Deliberately simple: real models come in the graphics stage.
import * as T from '../vendor/three.module.min.js';
import { Buf, rgb, shade } from './buf.js';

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
    b.geo(new T.CapsuleGeometry(.055, .5, 2, 6), M(s * .26, 1.14 + y, sit ? -.08 : 0, sit ? .5 : 0, 0, s * .09), top);
  }
  b.geo(new T.CapsuleGeometry(.185, .36, 3, 8), M(0, 1.16 + y, 0), top); b.geo(new T.SphereGeometry(.115, 10, 8), M(0, 1.64 + y, -.01), skin);
  b.geo(new T.SphereGeometry(scarf ? .145 : .125, 10, 6, 0, 6.3, 0, scarf ? 2.1 : 1.5), M(0, 1.655 + y, .025, .35), scarf ? top : rgb(p(HAIR, 4)));
  return mesh(b);
}

export class Bus {
  constructor() {
    const g = this.g = new T.Group(); g.userData.bus = true; const body = this.body = new T.Group(); g.add(body);
    const C = '#efe7d0', B = '#2b72b0', D = '#565c61', K = '#26292c', b = new Buf(), X = 1.08, t = .05;
    // shell: skirt, blue band, belt, window posts, roof
    const wall = (x, z0, z1) => { const s = Math.sign(x), o = [x - (s > 0 ? t : 0), x + (s > 0 ? 0 : t)]; block(b, ...o, .42, .72, z0, z1, D); block(b, ...o, .72, 1.02, z0, z1, B); block(b, ...o, 1.02, 1.32, z0, z1, C); block(b, ...o, 2.3, 2.5, z0, z1, C); };
    const arch = (x, z) => { const s = Math.sign(x); b.geo(new T.CylinderGeometry(.53, .53, .03, 18), M(x + s * .012, .44, z, 0, 0, Math.PI / 2), rgb('#1b1d1f')); };
    wall(-X, -2.75, 3.4); wall(X, -2.75, -2.2); wall(X, -1.25, 3.4);
    block(b, X - t, X, 2.3, 2.5, -2.2, -1.25, C);
    for (const z of [-2.75, -1.25, -.2, .85, 1.9, 2.95, 3.35]) for (const s of [-1, 1]) block(b, s > 0 ? X - t : -X, s > 0 ? X : -X + t, 1.3, 2.35, z, z + .09, C);
    block(b, X - t, X, 1.3, 2.35, -2.2, -2.13, C);
    block(b, -X, X, 2.48, 2.6, -2.9, 3.42, C); block(b, -.95, .95, 2.6, 2.68, -2.5, 3.1, '#e4dbc2');
    block(b, -X, X, .42, .72, 3.36, 3.42, D); block(b, -X, X, .72, 1.02, 3.36, 3.42, B); block(b, -X, X, 1.02, 1.4, 3.36, 3.42, C); block(b, -X, X, 2.15, 2.5, 3.36, 3.42, C); for (const s of [-1, 1]) block(b, s > 0 ? X - .2 : -X, s > 0 ? X : -X + .2, 1.3, 2.2, 3.36, 3.42, C);
    // nose
    block(b, -X, X, .42, .72, -3.42, -2.75, D); block(b, -X, X, .72, .95, -3.38, -2.75, B); block(b, -X, X, .95, 1.22, -3.34, -2.72, C); block(b, -.62, .62, .78, 1.02, -3.4, -3.3, K); block(b, -X - .02, X + .02, .36, .55, -3.5, -3.3, '#3a3e42');
    b.geo(new T.BoxGeometry(.09, 1.28, .09), M(-X + .05, 1.76, -3.02, .27), rgb(C)); b.geo(new T.BoxGeometry(.09, 1.28, .09), M(X - .05, 1.76, -3.02, .27), rgb(C)); block(b, -X, X, 2.3, 2.5, -2.92, -2.7, C);
    block(b, -X, X, .34, .42, -3.3, 3.4, K); block(b, -X - .02, X + .02, .36, .55, 3.38, 3.5, '#3a3e42');
    for (const s of [-1, 1]) for (const z of [-2.0 - .35, 1.95]) if (!(s > 0 && z < 0)) arch(s * X, z); arch(X, 1.95); arch(X, -2.62);
    // mirrors
    for (const s of [-1, 1]) { block(b, s > 0 ? X : -X - .3, s > 0 ? X + .3 : -X, 2.02, 2.06, -2.95, -2.91, K); block(b, s > 0 ? X + .16 : -X - .36, s > 0 ? X + .36 : -X - .16, 1.55, 2.05, -2.97, -2.9, K); }
    body.add(mesh(b));
    // inside
    const i = new Buf(); block(i, -X + .05, X - .05, .5, .56, -2.75, 3.36, '#6b6a67'); block(i, -X + .05, X - .05, .95, 1.27, -3.0, -2.62, '#4b4e51'); block(i, -.95, -.2, 1.2, 1.36, -2.9, -2.6, '#33363a'); block(i, -.1, .3, .56, 1.0, -2.75, -2.3, '#4b4e51');
    block(i, .05, .85, 1.27, 1.29, -2.98, -2.66, '#7c5b3b');
    this.seats = []; const seat = (x, z) => { block(i, x - .24, x + .24, .86, .98, z - .22, z + .22, '#3f78a6'); block(i, x - .24, x + .24, .98, 1.62, z + .18, z + .28, '#3f78a6'); block(i, x - .05, x + .05, .56, .88, z - .05, z + .05, K); };
    seat(-.55, -1.75);
    for (const z of [-.75, .1, .95, 1.8]) for (const x of [-.78, -.26, .76]) { seat(x, z); this.seats.push([x, z]); } for (const x of [-.78, -.26, .26, .78]) if (this.seats.length < 14) { seat(x, 2.75); this.seats.push([x, 2.75]); } seat(.26, 2.75); seat(.78, 2.75);
    for (const [x, z] of [[.42, -1.2], [.42, 1.2]]) i.geo(new T.CylinderGeometry(.022, .022, 1.95, 6), M(x, 1.52, z), rgb('#e0b02e')); i.geo(new T.CylinderGeometry(.02, .02, 4.2, 6), M(.2, 2.3, .9, Math.PI / 2), rgb('#e0b02e'));
    // prayer beads and a fringe along the windscreen, the classic dolmuş touch
    for (let k = 0; k < 15; k++) i.geo(new T.ConeGeometry(.018, .07, 5), M(-.95 + k * .135, 2.34, -2.72, Math.PI), rgb('#a8242a')); for (let k = 0; k < 16; k++) { const a = k / 16 * 6.28; i.geo(new T.SphereGeometry(.014, 5, 4), M(.05 + Math.sin(a) * .045, 2.08 + Math.cos(a) * .12, -2.7), rgb('#7a3b1e')); }
    block(i, .0, .3, 2.27, 2.36, -2.66, -2.63, '#1d2022'); this.inside = mesh(i); body.add(this.inside);
    // glass
    const gl = new Buf(), pane = (x, z0, z1) => block(gl, x - .005, x + .005, 1.32, 2.3, z0, z1, '#9fb9c4'); for (const s of [-1, 1]) for (const z of [-1.16, -.11, .94, 1.99]) pane(s * (X - .02), z, z + .96); pane(-X + .02, -2.66, -1.25); pane(X - .02, -2.66, -2.2);
    gl.geo(new T.PlaneGeometry(2.06, 1.2), M(0, 1.77, -3.03, .27 + Math.PI, 0, Math.PI), rgb('#a8c2cc')); block(gl, -X + .2, X - .2, 1.4, 2.15, 3.38, 3.4, '#8fa9b5');
    const glass = new T.Mesh(gl.build(), new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false })); glass.renderOrder = 60; body.add(glass);
    // folding door, slides back along the side
    const d = new Buf(); block(d, 0, .04, .5, .72, 0, .93, D); block(d, 0, .04, .72, 1.02, 0, .93, B); block(d, 0, .04, 1.02, 1.3, 0, .93, C); block(d, 0, .04, 2.2, 2.32, 0, .93, C); for (const z of [0, .44, .87]) block(d, 0, .04, 1.3, 2.2, z, z + .06, C); this.door = mesh(d); body.add(this.door);
    // lamps
    const lamp = (c, list) => { const q = new Buf(); for (const [x, y, z, w, h] of list) block(q, x - w, x + w, y - h, y + h, z - .02, z + .02, '#ffffff'); const m = new T.Mesh(q.build(), new T.MeshBasicMaterial({ color: c })); body.add(m); return m; };
    this.head = lamp('#b9bdbb', [[-.85, .86, -3.4, .15, .1], [.85, .86, -3.4, .15, .1]]); this.tail = lamp('#6b1512', [[-.95, .9, 3.44, .09, .14], [.95, .9, 3.44, .09, .14]]);
    this.left = lamp('#7a4a12', [[-1.03, .86, -3.4, .05, .1], [-.95, .7, 3.44, .09, .05]]); this.right = lamp('#7a4a12', [[1.03, .86, -3.4, .05, .1], [.95, .7, 3.44, .09, .05]]);
    // wheels
    const tyre = new Buf(); tyre.geo(new T.CylinderGeometry(.42, .42, .26, 18), M(0, 0, 0, 0, 0, Math.PI / 2), rgb('#1a1b1c')); tyre.geo(new T.CylinderGeometry(.24, .24, .28, 8), M(0, 0, 0, 0, 0, Math.PI / 2), rgb('#c8cbcc'));
    this.wheels = [[-.95, -2.35], [.95, -2.62], [-.95, 1.95], [.95, 1.95]].map(([x, z], k) => { const h = new T.Group(), w = mesh(tyre); h.position.set(x, .42, k === 1 ? -2.62 : z); h.add(w); h.w = w; h.rotation.order = 'YXZ'; g.add(h); return h; });
    // steering wheel
    const s = new Buf(); s.geo(new T.TorusGeometry(.23, .02, 6, 24), M(0, 0, 0), rgb('#17191b')); for (const a of [0, 2.3, -2.3]) s.geo(new T.BoxGeometry(.035, .22, .015), M(Math.sin(a) * .11, Math.cos(a) * -.11, 0, 0, 0, a), rgb('#26292c')); s.geo(new T.CylinderGeometry(.06, .06, .03, 12), M(0, 0, 0, Math.PI / 2), rgb('#26292c'));
    const col = new T.Group(); this.wheel = mesh(s); col.add(this.wheel); col.position.set(-.55, 1.4, -2.42); col.rotation.x = -.55; body.add(col);
    // plate and destination board
    const plate = new T.Mesh(new T.PlaneGeometry(.52, .12), new T.MeshBasicMaterial({ map: textTexture(256, 60, (c, w, h) => { c.fillStyle = '#f5f5f3'; c.fillRect(0, 0, w, h); c.fillStyle = '#20489c'; c.fillRect(0, 0, 26, h); c.fillStyle = '#111'; c.font = '700 46px "Barlow Semi Condensed",Arial'; c.textAlign = 'center'; c.fillText('01 M 1909', 142, 47); }) })); plate.position.set(0, .64, 3.45); body.add(plate);
    this.boardTex = textTexture(512, 64, () => { }); const board = new T.Mesh(new T.PlaneGeometry(1.5, .19), new T.MeshBasicMaterial({ map: this.boardTex })); board.position.set(0, 2.4, -2.93); board.rotation.y = Math.PI; body.add(board);
    this.riders = this.seats.map(([x, z], k) => { const m = person((k * .377 + .13) % 1, true); m.position.set(x, .48, z); m.visible = false; body.add(m); return m; });
    this.board('SERBEST');
  }
  board(s) { const c = this.boardTex.image.getContext('2d'); c.fillStyle = '#14233a'; c.fillRect(0, 0, 512, 64); c.fillStyle = '#ffd257'; c.font = '700 42px "Barlow Semi Condensed",Arial'; c.textAlign = 'center'; c.fillText(s, 256, 47, 490); this.boardTex.needsUpdate = true; }
  update(v, blink, riders, braking) {
    this.g.position.set(v.x, v.y, v.z); this.g.rotation.set(v.pitch, v.yaw, 0, 'YXZ');
    this.body.rotation.set(v.dive, 0, v.sway); this.body.position.y = -v.bump * .06;
    this.door.position.set(1.08 + .05 * Math.min(1, v.door * 4), 0, -2.17 + v.door * .97);
    this.wheel.rotation.z = -v.steer * 4.2;
    this.wheels.forEach((w, i) => { w.rotation.y = i < 2 ? -v.steer * .5 : 0; w.w.rotation.x = -v.spin; });
    this.head.material.color.set(v.lights ? '#fffbe2' : '#b9bdbb'); this.tail.material.color.set(braking ? '#ff3020' : v.lights ? '#b0201a' : '#6b1512');
    this.left.material.color.set(blink && (v.hazard || v.signal < 0) ? '#ffa51f' : '#7a4a12'); this.right.material.color.set(blink && (v.hazard || v.signal > 0) ? '#ffa51f' : '#7a4a12');
    this.riders.forEach((r, i) => r.visible = i < riders);
  }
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
  doorAt(v) { return new T.Vector3(v.x + Math.cos(v.yaw) * 1.15 + v.fx * 1.7, 0, v.z - Math.sin(v.yaw) * 1.15 + v.fz * 1.7); }
  update(dt) {
    for (let i = this.walk.length - 1; i >= 0; i--) { const w = this.walk[i]; w.t += dt; const L = Math.max(.1, w.from.distanceTo(w.to)) / 2.6, k = Math.min(1, w.t / L); w.m.position.lerpVectors(w.from, w.to, k); w.m.position.y = Math.abs(Math.sin(w.t * 9)) * .05 + (w.end ? Math.max(0, k - .8) * 2 : 0); if (k < 1) w.m.rotation.y = Math.atan2(w.from.x - w.to.x, w.from.z - w.to.z); if (w.t > L + (w.end ? 0 : 25)) { this.scene.remove(w.m); w.m.geometry.dispose(); this.walk.splice(i, 1); } }
  }
}
