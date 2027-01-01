// People: six kinds of passers-by and passengers, and the driver with arms that reach the steering wheel.
// One mesh holds a whole person. The vertex shader bends hips, knees, shoulders and elbows (define PEOPLE), so a crowd
// costs one draw call per kind. Every vertex knows its body part and which of the four colours of that person it takes.
import * as T from '../vendor/three.module.min.js';
import { Buf, rgb } from './buf.js';
import { U } from './look.js';

const S = T.ShaderChunk;
S.uv_pars_vertex += `
#ifdef PEOPLE
attribute vec2 part; attribute vec4 act; attribute vec3 iTop, iLeg, iHair, iSkin; uniform float uTime;
void bend(inout vec3 p, inout vec3 n, float y, float z, float a){ float c=cos(a), s=sin(a); vec2 q=p.yz-vec2(y,z); p.yz=vec2(q.x*c-q.y*s+y, q.x*s+q.y*c+z); n.yz=vec2(n.y*c-n.z*s, n.y*s+n.z*c); }
void pose(inout vec3 p, inout vec3 n){ float j=part.x, sit=max(act.z,0.), duck=max(-act.z,0.), w=act.y*(1.-sit), o=mod(j,2.)>.5?0.:3.1416, ph=act.x+o;
 if(j>.5&&j<4.5){ if(j>2.5) bend(p,n,.49,0.,mix(-w*(.12+.95*max(0.,cos(ph))),-1.38,sit)); bend(p,n,.9,0.,mix(sin(ph)*.46*w+.06*w+duck*.7*max(0.,sin(ph)),1.42,sit)); }
 else if(j>4.5&&j<8.5){ if(j>6.5) bend(p,n,1.13,0.,mix(.16+w*(.35+.25*sin(ph+3.14)),1.05,sit)); bend(p,n,1.4,0.,mix(sin(ph+3.1416)*.46*w+sin(uTime*1.1+act.w*9.)*.03,.42,sit)); }
 else if(j>8.5){ float a=sin(uTime*.37+act.w*40.)*.55*smoothstep(.1,.9,abs(sin(uTime*.19+act.w*17.)))*(1.-w*.8), c=cos(a), s=sin(a); p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s); n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s); }
 // a long coat opens with the step and lies over the knees of who sits
 if(j<.5&&p.y<.8){ float k=smoothstep(.85,.25,p.y); p.z*=1.+w*.85*k*abs(sin(act.x)); if(sit>0.) bend(p,n,.88,0.,1.4*sit); }
 if(j<.5||j>4.5) p.z-=(p.y-.9)*.06*w; else if(j<.5) p.xz*=1.+sin(uTime*1.7+act.w*20.)*.008; p.y-=.32*sit+.065*w*pow(sin(act.x),2.);
 // leans forward to get through the door
 if(duck>0.&&(j<.5&&p.y>.86||j>4.5)) bend(p,n,.9,0.,-.42*duck*(j<.5?smoothstep(.86,1.05,p.y):1.)); p.y-=.07*duck; }
#endif`;
S.beginnormal_vertex += '\n#ifdef PEOPLE\n{ vec3 pp=position; pose(pp,objectNormal); }\n#endif';
S.begin_vertex += '\n#ifdef PEOPLE\n{ vec3 pn=vec3(0.,1.,0.); pose(transformed,pn); }\n#endif';
S.color_vertex += '\n#ifdef PEOPLE\nvColor.rgb*=part.y<.5?vec3(1.):part.y<1.5?iTop:part.y<2.5?iLeg:part.y<3.5?iHair:iSkin;\n#endif';

const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); mat.defines = { PEOPLE: '' };
const deep = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); deep.defines = { PEOPLE: '' };
const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
const g1 = k => [k, k, k], BODY = 0, HEAD = 9, FIX = 0, TOP = 1, LEG = 2, HAIR = 3, SKIN = 4;
// lite: the same person with a third of the triangles, for more than a few metres away
class Kit {
  constructor(lite) { this.b = new Buf(); this.q = []; this.lite = lite; }
  put(geo, m, part, slot, col = 1) { const n = this.b.p.length / 3; this.b.geo(geo, m, typeof col === 'number' ? g1(col) : typeof col === 'string' ? rgb(col) : col); for (let i = n; i < this.b.p.length / 3; i++) this.q.push(part, slot); }
  // a round solid along y from y0 to y1, both ends rounded
  limb(x, z, y0, y1, r0, r1, part, slot, col = 1, rz = 0, n = 7) { if (this.lite) n = 5; const p = []; for (const a of this.lite ? [-1.5, 0] : [-1.5, -.8, 0]) p.push(new T.Vector2(Math.cos(a) * r0, y0 + Math.sin(a) * r0 * .8)); for (const a of this.lite ? [0, 1.5] : [0, .8, 1.5]) p.push(new T.Vector2(Math.cos(a) * r1, y1 + Math.sin(a) * r1 * .8)); this.put(new T.LatheGeometry(p, n), M(x, 0, z, 0, 0, rz), part, slot, col); }
  ball(x, y, z, r, part, slot, col = 1, sx = 1, sy = 1, sz = 1, w = 8, h = 6, rx = 0) { if (this.lite) { if (r < .023 && slot !== FIX) return; w = Math.max(5, w * .6 | 0); h = r > .1 ? 5 : 3; } this.put(new T.SphereGeometry(r, w, h), M(x, y, z, rx, 0, 0, sx, sy, sz), part, slot, col); }
  // rings of the trunk [y, radius]; gap leaves the front open
  trunk(rows, slot, col = 1, gap = 0, k = .7, n = 14, part = BODY) { if (this.lite) { n = 8; if (rows.length > 6) rows = rows.filter((r, i) => i !== 1 && i !== 5 && i !== 7); } this.put(new T.LatheGeometry(rows.map(([y, r]) => new T.Vector2(r, y)), n, Math.PI + gap, 6.2832 - gap * 2), M(0, 0, 0, 0, 0, 0, 1, 1, k), part, slot, col); }
  build() { const g = this.b.build(); g.setAttribute('part', new T.Float32BufferAttribute(this.q, 2)); g.deleteAttribute('uv'); return g; }
}
const TRUNK = [[.84, .02], [.85, .15], [.95, .165], [1.08, .152], [1.28, .184], [1.37, .182], [1.43, .15], [1.475, .095], [1.5, .05]];
const grow = (rows, d) => rows.map(([y, r]) => [y, r + d]);

function head(k, f) {
  const Y = 1.665; k.limb(0, .005, 1.42, 1.56, .055, .05, BODY, SKIN, .86); k.ball(0, Y, 0, .128, HEAD, SKIN, 1, .96, 1.1, 1, 12, 9); k.ball(0, Y - .075, -.03, .085, HEAD, SKIN, .98, 1, .75, 1); k.ball(0, Y - .018, -.128, .019, HEAD, SKIN, .9, .9, 1.1, 1, 6, 5);
  for (const s of [-1, 1]) {
    k.ball(s * .047, Y + .018, -.113, .022, HEAD, FIX, '#f6f4ee', .95, 1, .5, 8, 6); k.ball(s * .046, Y + .018, -.1235, .0125, HEAD, FIX, '#20140e', .9, 1.15, .4, 6, 5);
    k.put(new T.BoxGeometry(.046, .0095, .012), M(s * .047, Y + .054, -.116, 0, s * .3, s * (f.woman ? -.16 : .1)), HEAD, f.scarf || f.cap ? FIX : HAIR, f.scarf || f.cap ? '#33261d' : .8); if (!f.scarf) k.ball(s * .124, Y, .005, .026, HEAD, SKIN, .9, .5, 1.1, .8, 6, 5);
  }
  k.put(new T.BoxGeometry(.044, .009, .01), M(0, Y - .072, -.108), HEAD, FIX, f.woman ? '#b4463f' : '#8f4a3c');
  if (f.moustache) for (const s of [-1, 1]) k.ball(s * .021, Y - .051, -.116, .024, HEAD, HAIR, .85, 1.15, .42, .6, 7, 5);
  if (f.short) { k.put(new T.SphereGeometry(.137, 12, 6, 0, 6.3, 0, 1.42), M(0, Y + .008, .012, .32, 0, 0, .98, 1.1, 1.02), HEAD, HAIR); k.ball(0, Y + .02, .035, .126, HEAD, HAIR, .9, 1, .95, .9); }
  if (f.tuft) for (const [x, z] of [[-.05, -.07], [.0, -.085], [.05, -.07], [.02, -.03]]) k.ball(x, Y + .125, z, .04, HEAD, HAIR, 1.05, 1.2, .8, 1.1, 6, 5);
  if (f.grey) { k.ball(0, Y - .01, .03, .13, HEAD, FIX, '#b9b5ae', 1, .8, .9); }
  if (f.cap) { k.put(new T.SphereGeometry(.148, 12, 5, 0, 6.3, 0, 1.5), M(0, Y + .052, -.008, -.1, 0, 0, 1, .66, 1.1), HEAD, HAIR); k.put(new T.CylinderGeometry(.1, .1, .014, 12, 1, false, Math.PI / 2, Math.PI), M(0, Y + .062, -.095, -.18, 0, 0, 1, 1, .85), HEAD, HAIR, .75); }
  if (f.long) { k.put(new T.SphereGeometry(.142, 12, 7, 0, 6.3, 0, 1.45), M(0, Y + .006, .014, .36, 0, 0, 1, 1.1, 1.03), HEAD, HAIR); k.limb(0, .055, Y - .22, Y, .085, .125, HEAD, HAIR, .92, 0, 9); for (const s of [-1, 1]) k.limb(s * .105, -.005, Y - .17, Y + .03, .03, .038, HEAD, HAIR, 1, 0, 6); }
  if (f.scarf) { k.put(new T.SphereGeometry(.152, 13, 9, 0, 6.3, 0, 2.0), M(0, Y + .002, .018, .62, 0, 0, .98, 1.1, 1.02), HEAD, HAIR); k.ball(0, Y - .1, .012, .115, HEAD, HAIR, .95, 1, .62, .96, 9, 6); k.put(new T.ConeGeometry(.205, .2, 12, 1, true), M(0, 1.45, .005, 0, 0, 0, 1, 1, .74), BODY, HAIR, .92); }
}
function arms(k, f) {
  for (const s of [-1, 1]) {
    const u = s < 0 ? 5 : 6, d = u + 2, x = s * .205, c = f.jacket ? .97 : 1; k.ball(s * .168, 1.375, 0, .068, u, TOP, c, 1.05, 1, 1.05, 9, 7);
    k.limb(x, 0, 1.13, 1.352, f.bare ? .054 : .049, .056, u, TOP, c, 0); if (f.bare) { k.limb(x, 0, .93, 1.13, .034, .043, d, SKIN); } else { k.limb(x, 0, .92, 1.13, .043, .05, d, TOP, c); k.put(new T.CylinderGeometry(.045, .045, .03, 7), M(x, .905, 0), d, TOP, .7); }
    k.ball(x, .852, -.006, .046, d, SKIN, 1, .62, 1.15, .95, 7, 5); k.ball(x - s * .012, .868, -.045, .017, d, SKIN, .97, .8, 1.7, .9, 5, 4);
  }
}
function legs(k, f) {
  for (const s of [-1, 1]) { const u = s < 0 ? 1 : 2, d = u + 2, x = s * .088; k.limb(x, 0, .5, .87, .067, .09, u, LEG); k.limb(x, 0, .12, .49, .052, .066, d, LEG, .96); k.put(new T.CylinderGeometry(.06, .063, .05, 7), M(x, .09, 0), d, LEG, .8); k.ball(x, .05, -.045, .07, d, FIX, f.shoe || '#2b2420', .82, .68, 1.75, 8, 5); k.put(new T.BoxGeometry(.104, .022, .235), M(x, .012, -.045), d, FIX, f.sole || '#15110f'); }
}
const MAKE = [
  k => { const f = { short: 1, jacket: 1 }; head(k, f); legs(k, f); arms(k, f); k.trunk(TRUNK, FIX, '#ece7dc'); k.trunk([[.8, .182], [.95, .186], [1.08, .174], [1.28, .204], [1.37, .2], [1.435, .165], [1.485, .11], [1.505, .075]], TOP, 1, .2); for (const s of [-1, 1]) k.put(new T.BoxGeometry(.035, .2, .012), M(s * .052, 1.38, -.135, -.12, 0, s * .28), BODY, TOP, .72); },
  k => { const f = { short: 1, moustache: 1, bare: 1 }; head(k, f); legs(k, f); arms(k, f); k.trunk(grow(TRUNK, .004), TOP); k.put(new T.TorusGeometry(.068, .018, 5, 12), M(0, 1.485, -.002, 1.45), BODY, TOP, .78); k.put(new T.BoxGeometry(.016, .15, .01), M(0, 1.38, -.131, -.1), BODY, TOP, .78); k.trunk([[.865, .172], [.9, .172]], FIX, '#2e241c'); },
  k => { const f = { grey: 1, cap: 1, moustache: 1, jacket: 1, shoe: '#3a2c22' }; head(k, f); legs(k, f); arms(k, f); k.trunk(grow(TRUNK, .006), FIX, '#c9c2b2'); k.trunk([[.82, .186], [.95, .194], [1.08, .184], [1.28, .202], [1.4, .188], [1.48, .11]], TOP, 1, .26); for (const y of [.98, 1.08, 1.18]) k.ball(.05, y, -.128, .011, BODY, FIX, '#3a2f26', 1, 1, .5, 5, 4); },
  k => { const f = { woman: 1, long: 1, shoe: '#e9e4dc', sole: '#c9c2b8' }; head(k, f); legs(k, f); arms(k, f); k.trunk([[.78, .19], [.95, .172], [1.08, .138], [1.28, .176], [1.4, .166], [1.47, .09]], TOP); k.put(new T.BoxGeometry(.08, .2, .24), M(.245, .9, .03), BODY, FIX, '#7b4a2e'); for (const s of [-1, 1]) k.put(new T.BoxGeometry(.012, .62, .014), M(.045, 1.18, s * .122, 0, 0, -.72), BODY, FIX, '#5d3620'); },
  k => { const f = { woman: 1, scarf: 1, jacket: 1, shoe: '#2a2320' }; head(k, f); legs(k, f); arms(k, f); k.trunk([[.2, .235], [.5, .215], [.85, .19], [1.08, .164], [1.28, .188], [1.4, .176], [1.47, .1]], TOP, 1, 0, .78); k.trunk([[1.05, .17], [1.09, .17]], TOP, .68, 0, .79); for (const y of [.75, .9, 1.2, 1.3]) k.ball(0, y, -.146, .011, BODY, FIX, '#efe8d8', 1, 1, .5, 5, 4); },
  k => { const f = { short: 1, tuft: 1, jacket: 1, shoe: '#f1efe9', sole: '#d9d5cc' }; head(k, f); legs(k, f); arms(k, f); k.trunk([[.8, .178], [.86, .186], [1.08, .176], [1.28, .2], [1.4, .186], [1.48, .11]], TOP); k.put(new T.TorusGeometry(.088, .036, 6, 12), M(0, 1.47, .025, 1.25), BODY, TOP, .82); k.put(new T.BoxGeometry(.19, .09, .012), M(0, .97, -.13), BODY, TOP, .82); k.put(new T.CapsuleGeometry(.11, .17, 3, 8), M(0, 1.2, .19, 0, 0, 0, 1.1, 1, .75), BODY, FIX, '#30455f'); k.put(new T.BoxGeometry(.17, .11, .03), M(0, 1.13, .27), BODY, FIX, '#253549'); },
  // the driver: no arms and no head, those are separate
  k => { const f = { shoe: '#26201c' }; legs(k, f); k.trunk(TRUNK.map(([y, r], i) => [y, r + (i > 1 && i < 4 ? .02 : .006)]), TOP); for (const s of [-1, 1]) { k.ball(s * .18, 1.39, 0, .068, BODY, TOP, 1, 1, .9, 1); k.put(new T.BoxGeometry(.07, .03, .05), M(s * .05, 1.475, -.065, .5, 0, s * -.35), BODY, TOP, 1.12); } k.put(new T.BoxGeometry(.055, .006, .03), M(-.09, 1.3, -.135), BODY, TOP, .75); k.trunk([[.865, .172], [.9, .174]], FIX, '#2e241c'); },
  k => { head(k, { short: 1, moustache: 1 }); },
];
const shape = [], geo = (k, lite) => shape[k * 2 + !!lite] ||= (() => { const q = new Kit(lite); MAKE[k](q); return q.build(); })();

// what somebody looks like, from one number between 0 and 1
const SK = ['#d9a982', '#c9946b', '#e6bd99', '#bd8a63'], TOPS = ['#8c2f38', '#2f5878', '#e9e2d0', '#4f7350', '#39424c', '#c8923c', '#8fa6b5', '#74507f', '#b85c3e', '#3f8d8a'], COAT = ['#5c4a63', '#3f5568', '#7a6650', '#54624f', '#73404a', '#8a8375'], LEGS = ['#2f3742', '#4a6285', '#6b5a48', '#23272d', '#7d8790'], HAIRS = ['#2a1d15', '#4b3221', '#17110e', '#6b4526'], SCARFS = ['#c9566a', '#e9dcc3', '#4b7f95', '#b98bb0', '#d99a4a', '#5f8f6a'], CAPS = ['#5d5a52', '#3c3f45', '#7a6a52'];
export function look(r) {
  const f = k => (r * (k * 37.13 + 11.7) + k * .31) % 1, p = (l, k) => l[Math.floor(f(k) * l.length)], q = f(1), kind = q < .2 ? 0 : q < .38 ? 1 : q < .52 ? 2 : q < .7 ? 3 : q < .86 ? 4 : 5;
  return { kind, seed: r, skin: p(SK, 2), top: kind === 4 ? p(COAT, 3) : p(TOPS, 3), leg: p(LEGS, 4), hair: kind === 4 ? p(SCARFS, 5) : kind === 2 ? p(CAPS, 5) : p(HAIRS, 5), h: kind === 5 && f(6) < .35 ? .78 : (kind > 2 && kind < 5 ? .92 : .97) + f(6) * .08 };
}
const tint = new T.Color(), COL = [['iTop', 'top'], ['iLeg', 'leg'], ['iHair', 'hair'], ['iSkin', 'skin']];
function crowd(kind, n) {
  const own = { act: new T.InstancedBufferAttribute(new Float32Array(n * 4), 4) }; for (const [k] of COL) own[k] = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
  const [full, lite] = [false, true].map(l => { const s = geo(kind, l), g = new T.BufferGeometry(); for (const k in s.attributes) g.setAttribute(k, s.attributes[k]); for (const k in own) g.setAttribute(k, own[k]); g.setIndex(s.index); g.boundingSphere = new T.Sphere(new T.Vector3(0, .9, 0), 1.1); return g; });
  const m = new T.InstancedMesh(lite, mat, n); m.near = on => { const g = on ? full : lite; if (m.geometry !== g) m.geometry = g; }; m.castShadow = true; m.customDepthMaterial = deep; m.people = kind; return m;
}
function dress(m, i, l) { const a = m.geometry.attributes; for (const [k, c] of COL) { tint.set(l[c]); a[k].setXYZ(i, tint.r, tint.g, tint.b); a[k].needsUpdate = true; } }

// everybody on the pavements
export class Crowd {
  constructor(scene, n) { const row = (n, near) => [0, 1, 2, 3, 4, 5].map(k => { const m = crowd(k, n); m.near(near); m.frustumCulled = false; m.count = 0; scene.add(m); return m; }); this.lite = row(n, false); this.full = row(8, true); this.m = [...this.lite, ...this.full]; this.who = new WeakMap(); this.eye = { x: 0, z: 0 }; }
  begin() { for (const m of this.m) m.count = 0; }
  look(w) { let l = this.who.get(w); if (!l) this.who.set(w, l = look(w.seed)); return l; }
  add(w, mat4, phase, swing) { const l = this.look(w), near = (w.x - this.eye.x) ** 2 + (w.z - this.eye.z) ** 2 < 210, big = this.full[l.kind], m = near && big.count < big.instanceMatrix.count ? big : this.lite[l.kind], i = m.count; if (i >= m.instanceMatrix.count) return; m.setMatrixAt(i, mat4); dress(m, i, l); m.geometry.attributes.act.setXYZW(i, phase, swing, 0, l.seed); m.count = i + 1; }
  end() { for (const m of this.m) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.act.needsUpdate = true; } }
}
// one person as an object of its own, for the stops and the seats; give() puts it back for the next one
const spare = {}, I = new T.Matrix4();
export function person(r, sit) {
  return wear(look(r), sit);
}
function wear(l, sit) {
  const m = (spare[l.kind] ||= []).pop() || crowd(l.kind, 1); dress(m, 0, l); m.setMatrixAt(0, I); m.scale.setScalar(sit ? 1 : l.h); m.visible = true; m.seed = l.seed; m.sit = sit ? 1 : 0; m.castShadow = !sit; /* the vehicle around them throws the shadow */ m.near(!sit); m.walk = (phase, swing) => { const a = m.geometry.attributes.act; a.setXYZW(0, phase, swing, m.sit, m.seed); a.needsUpdate = true; }; m.pose = (phase, swing, sit) => { m.sit = sit; m.walk(phase, swing); }; m.walk(0, 0); return m;
}
export function give(m) { m.removeFromParent(); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); (spare[m.people] ||= []).push(m); }

// ---------- the driver ----------
const lam = new T.MeshLambertMaterial({ vertexColors: true }), v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = v3(0, 1, 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);
const SHIRT = '#8fb6d9', FLESH = '#cf9a72', UPPER = .3, FORE = .285;
// hand closed around a bar that runs along x; +y points away from the middle of the wheel, +z to the driver
function hand(s) {
  const b = new Buf(), c = rgb(FLESH), d = rgb('#c08c65'), ball = (x, y, z, r, sx, sy, sz, q = c, rx = 0) => b.geo(new T.SphereGeometry(r, 10, 8), M(x, y, z, rx, 0, 0, sx, sy, sz), q);
  ball(0, .03, .03, .044, 1, .78, .62, c, .6);
  for (let i = 0; i < 4; i++) { const x = -.033 + i * .022, R = .031 - Math.abs(i - 1.4) * .0015; b.geo(new T.TorusGeometry(R, .0118, 6, 9, 3.5), M(x, 0, 0, 0, Math.PI / 2, 0).multiply(new T.Matrix4().makeRotationZ(-.55)), i % 2 ? c : rgb('#ca956d')); ball(x, .036, .004, .0135, 1, .9, 1.1, d); }
  b.geo(new T.CapsuleGeometry(.013, .042, 3, 7), M(s * -.032, -.008, .034, .3, 0, s * .95), c); ball(s * -.05, -.02, .03, .013, 1, 1, 1);
  return b.build();
}
const limbGeo = (L, r0, r1, c, cuff) => { const b = new Buf(), p = []; for (const a of [-1.5, -.8, 0]) p.push(new T.Vector2(Math.cos(a) * r0, Math.sin(a) * r0)); p.push(new T.Vector2((r0 + r1) * .53, L * .4)); for (const a of [0, .8, 1.5]) p.push(new T.Vector2(Math.cos(a) * r1, L + Math.sin(a) * r1)); b.geo(new T.LatheGeometry(p, 12), M(0, 0, 0), rgb(c)); if (cuff) cuff(b); return b.build(); };
let parts;
export class Driver {
  // eye: place of the driver's eyes, wheel: {at, tilt, r}, lever: knob of the gear stick
  constructor(body, eye, wheel, lever) {
    parts ||= { up: limbGeo(UPPER, .062, .05, SHIRT), fore: limbGeo(FORE, .046, .031, FLESH, b => b.geo(new T.CylinderGeometry(.054, .058, .06, 12), M(0, .03, 0), rgb('#7fa6ca'))), watch: (() => { const b = new Buf(); b.geo(new T.CylinderGeometry(.036, .037, .024, 12), M(0, FORE - .045, 0), rgb('#3a2a20')); b.geo(new T.CylinderGeometry(.019, .019, .012, 12), M(0, FORE - .045, .037, Math.PI / 2), rgb('#dfe3e4')); return b.build(); })(), hand: { '-1': hand(-1), 1: hand(1) } };
    const l = { seed: .4, skin: FLESH, top: SHIRT, leg: '#2f3742', hair: '#2a1d15', h: 1 }; this.body = wear({ ...l, kind: 6 }, true); this.head = wear({ ...l, kind: 7 }, true); const y = eye[1] - 1.665 + .32 - .02;
    this.body.position.set(eye[0], y, eye[2] - .06); this.head.position.set(eye[0], y, eye[2] - .03); body.add(this.body, this.head); this.w = wheel; this.lever = v3(...lever); this.rot = 0; this.q0 = new T.Quaternion().setFromEuler(new T.Euler(wheel.tilt, 0, 0)); this.at = v3(...wheel.at); this.busy = 0; this.gear = null; this.reach = 0;
    this.arms = [-1, 1].map(s => { const g = new T.Group(), mk = q => { const m = new T.Mesh(q, lam); m.shared = true; g.add(m); return m; }; const a = { s, g, up: mk(parts.up), fore: mk(parts.fore), hand: mk(parts.hand[s]), sh: v3(eye[0] + s * .195, y + 1.385 - .32, eye[2] - .075), base: s < 0 ? 2.72 : .42, grip: 0, t: 1, from: 0, to: 0 }; if (s < 0) { const w = mk(parts.watch); a.fore.add(w); } a.grip = a.base; body.add(g); return a; });
  }
  // turn: angle of the wheel, seen from the driver, left is +
  update(dt, turn, gear, cabin, lookAt = 0) {
    this.head.visible = !cabin; this.head.rotation.y += (clamp(turn * .16 + lookAt, -.6, .6) - this.head.rotation.y) * Math.min(1, dt * 5);
    if (this.gear !== null && gear !== this.gear) this.busy = .62; this.gear = gear; this.busy = Math.max(0, this.busy - dt); this.reach = clamp(this.reach + (this.busy > .16 ? dt : -dt) * 6, 0, 1);
    const R = this.w.r, p = v3(), e = v3(), x = v3(), y = v3(), z = v3(0, 0, 1).applyQuaternion(this.q0), m = new T.Matrix4(), other = [this.arms[1], this.arms[0]];
    this.arms.forEach((a, i) => {
      // hold the rim until it has turned too far, then let go and take a fresh hold
      let ang = a.grip + turn; const off = ang - a.base; if (a.t >= 1 && Math.abs(off) > 1 && other[i].t >= 1) { a.t = 0; a.from = ang; a.to = a.base - Math.sign(off) * .55 - turn; } let lift = 0;
      if (a.t < 1) { a.t = Math.min(1, a.t + dt / .2); ang = a.from + (a.to + turn - a.from) * ease(a.t); lift = Math.sin(a.t * Math.PI) * .05; if (a.t >= 1) a.grip = a.to; }
      e.set(Math.cos(ang), Math.sin(ang), 0).applyQuaternion(this.q0); p.copy(this.at).addScaledVector(e, R).addScaledVector(z, lift); x.crossVectors(e, z).normalize(); m.makeBasis(x, e, z); a.hand.quaternion.setFromRotationMatrix(m); a.hand.position.copy(p);
      if (a.s > 0 && this.reach > 0) { const k = ease(this.reach); const q = new T.Quaternion().setFromRotationMatrix(m.makeBasis(x.set(1, 0, 0), y.set(0, .94, -.34), e.set(0, .34, .94))); a.hand.quaternion.slerp(q, k); a.hand.position.lerp(y.copy(this.lever).add(v3(0, -.004 + Math.sin(k * 3.14) * .05, .004)), k); }
      // shoulder, elbow, wrist
      const wr = v3(0, .03, .052).applyQuaternion(a.hand.quaternion).add(a.hand.position), d = wr.clone().sub(a.sh), L = d.length(), st = Math.max(1, L / ((UPPER + FORE) * .985)), A = UPPER * st, B = FORE * st; d.divideScalar(L);
      const k = clamp((A * A + L * L - B * B) / (2 * A * L), -1, 1), pole = v3(a.s * .75, -1, .15); pole.addScaledVector(d, -pole.dot(d)).normalize(); const el = a.sh.clone().addScaledVector(d, A * k).addScaledVector(pole, A * Math.sqrt(1 - k * k));
      const set = (o, f, t, sc) => { o.position.copy(f); o.scale.set(1, sc, 1); o.quaternion.setFromUnitVectors(UP, t.clone().sub(f).normalize()); }; set(a.up, a.sh, el, st); set(a.fore, el, wr, st);
    });
  }
  free() { give(this.body); give(this.head); for (const a of this.arms) a.g.removeFromParent(); }
}
