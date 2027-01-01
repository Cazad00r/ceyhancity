// "Unutulan eşya": now and then somebody forgets a thing on the seat. It rides on the dashboard until the owner is met:
// he waits at a stop of the next trip, where the thing turns above the kerb. Nothing is lost when the stop is missed; he waits again next time.
import * as T from '../vendor/three.module.min.js';
import { Buf, rgb } from './buf.js';
const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
const box = (b, w, h, d, m, c) => b.geo(new T.BoxGeometry(w, h, d), m, rgb(c)), rod = (b, r, l, m, c, r2 = r) => b.geo(new T.CylinderGeometry(r, r2, l, 10), m, rgb(c)), ball = (b, r, m, c) => b.geo(new T.SphereGeometry(r, 10, 7), m, rgb(c)), ring = (b, r, t, m, c, a = Math.PI * 2) => b.geo(new T.TorusGeometry(r, t, 6, 16, a), m, rgb(c));
// name, whose ("..."in sahibi), words of thanks; about 30 cm large, standing on y = 0
export const THINGS = [
  { name: 'Pazar filesi', of: 'Filenin', thanks: 'Portakallar sağ salim! Buyur kaptan, sana da birkaç tane.', make: b => { for (const [x, y, z] of [[-.07, .06, .04], [.07, .06, .05], [0, .06, -.07], [-.05, .15, -.02], [.06, .15, .01], [0, .22, .02]]) { ball(b, .066, M(x, y, z), '#f08a1c'); ball(b, .012, M(x, y + .064, z), '#4f7a35'); } for (let k = 0; k < 4; k++) ring(b, .15, .005, M(0, .13, 0, 0, k * Math.PI / 4, 0), '#3f8f5a'); ring(b, .145, .005, M(0, .09, 0, Math.PI / 2), '#3f8f5a'); ring(b, .07, .008, M(0, .3, 0), '#3f8f5a'); } },
  { name: 'Şemsiye', of: 'Şemsiyenin', thanks: 'Şemsiyem! Yağmurda ne yapardım kaptan, sağ ol.', make: b => { const m = M(0, .05, 0, 0, .25, Math.PI / 2 - .06); rod(b, .035, .5, m, '#b03a3a', .012); rod(b, .008, .66, m, '#c9ced0'); ring(b, .035, .01, M(-.35, .035, .085, Math.PI / 2, 0, 0), '#5a3b25', Math.PI * 1.1); rod(b, .037, .02, m, '#e8c35a'); } },
  { name: 'Kasket', of: 'Kasketin', thanks: 'Hay Allah razı olsun, babamdan yadigâr bu kasket.', make: b => { b.geo(new T.SphereGeometry(.14, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), new T.Matrix4().makeScale(1, .62, 1.08), rgb('#6d675c')); b.geo(new T.CylinderGeometry(.14, .14, .022, 16, 1, false, -1.05, 2.1), M(0, .012, .05), rgb('#57524a')); ball(b, .013, M(0, .09, 0), '#57524a'); } },
  { name: 'El çantası', of: 'Çantanın', thanks: 'Çantam! İçinde evin anahtarı vardı, eline sağlık.', make: b => { box(b, .3, .19, .12, M(0, .095, 0), '#8a4a3a'); box(b, .305, .06, .125, M(0, .175, 0), '#74392c'); box(b, .03, .03, .012, M(0, .145, .065), '#e0bd5c'); for (const z of [-.035, .035]) ring(b, .085, .008, M(0, .19, z), '#5d2d22', Math.PI); } },
  { name: 'Termos', of: 'Termosun', thanks: 'Çayım bile soğumamış! Bahşişi hak ettin kaptan.', make: b => { rod(b, .055, .24, M(0, .12, 0), '#b8322c'); rod(b, .057, .02, M(0, .045, 0), '#d8d3c4'); rod(b, .057, .02, M(0, .2, 0), '#d8d3c4'); rod(b, .04, .07, M(0, .275, 0), '#c9ced0', .05); ring(b, .05, .009, M(.055, .13, 0), '#2b2b2e'); } },
];
const PAY = 30, ODDS = .34;   // TL; how often something is forgotten
export class Lost {
  constructor(scene, save, mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })) { this.scene = scene; this.save = save; this.mat = mat; this.at = null; this.t = 0; }
  get thing() { return THINGS[this.save.lost?.k] || null; }
  show() {
    const k = this.thing ? this.save.lost.k : -1; if (k === this.shown) return; this.shown = k; for (const m of [this.mesh, this.sign]) m?.removeFromParent(); this.mesh?.geometry.dispose(); this.mesh = this.sign = null; if (k < 0) return;
    const b = new Buf(); THINGS[k].make(b); this.mesh = new T.Mesh(b.build(), this.mat); this.sign = new T.Mesh(this.mesh.geometry, this.mat); this.sign.scale.setScalar(3); this.sign.visible = false; this.scene.add(this.sign);
  }
  // a new trip: the owner joins the queue of one of the stops in the middle
  begin(trip) {
    this.at = null; this.show(); if (!this.thing || !trip || trip.line.def.kind === 'servis') return; const S = trip.line.stops, n = S.length; if (n < 4) return;
    const s = S[1 + Math.floor(Math.random() * Math.min(3, n - 2))]; const p = { id: Math.random(), to: n - 1, look: this.save.lost.look, pupil: false, wishes: false, owner: true }; trip.join(s, p); this.at = s;
  }
  // somebody got on: 0, or what he gives for his thing
  met(p) { if (!p.owner || !this.thing) return null; const q = this.thing; this.save.lost = null; this.at = null; this.show(); return { thing: q, tip: PAY }; }
  // the end of a trip: is there something left on a seat? Gives the thing, or null
  end(trip) {
    if (this.thing || trip.line.def.kind === 'servis' || trip.carried < 4 || trip.line.stops.length < 4 || Math.random() > ODDS) return null;
    this.save.lost = { k: Math.floor(Math.random() * THINGS.length), look: Math.random() }; this.show(); return this.thing;
  }
  // at: a place on the dashboard, metres of the vehicle
  update(dt, bus, at, trip) {
    if (!this.mesh) return; if (this.mesh.parent !== bus.body) { bus.body.add(this.mesh); this.mesh.position.set(...at); this.mesh.rotation.y = -.5; } const s = this.at, on = !!(s && trip && !trip.done && trip.next <= s.i); this.sign.visible = on; if (!on) return;
    this.t += dt; this.sign.position.set(s.px + s.rx * 1.9 + s.dx * 3.5, 3.3 + Math.sin(this.t * 2) * .1, s.pz + s.rz * 1.9 + s.dz * 3.5); this.sign.rotation.y = this.t * .9;
  }
}
