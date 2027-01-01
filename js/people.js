// People: six kinds of passers-by and passengers. The arms of the driver are in driver.js.
// One mesh holds a whole person. The vertex shader bends hips, knees, shoulders and elbows (define PEOPLE), so a crowd
// costs one draw call per kind. Every vertex knows its body part and which of the four colours of that person it takes.
import * as T from '../vendor/three.module.min.js';
import { Buf, rgb } from './buf.js';
import './look.js';
import { Herd } from './herd.js';

const S = T.ShaderChunk;
S.uv_pars_vertex += `
#ifdef PEOPLE
attribute vec4 part; vec4 act; uniform float uTime;
void bend(inout vec3 p, inout vec3 n, float y, float z, float a){ float c=cos(a), s=sin(a); vec2 q=p.yz-vec2(y,z); p.yz=vec2(q.x*c-q.y*s+y, q.x*s+q.y*c+z); n.yz=vec2(n.y*c-n.z*s, n.y*s+n.z*c); }
// the foot on the ground moves back evenly, as fast as the body moves on
float step2(float a){ return asin(.96*sin(a))*.72; }
void pose(inout vec3 p, inout vec3 n){ float j=part.x, sit=max(act.z,0.), duck=max(-act.z,0.), w=act.y*(1.-sit), o=mod(j,2.)>.5?0.:3.1416, ph=act.x+o;
 if(j>.5&&j<4.5){ if(j>2.5) bend(p,n,.49,0.,mix(-w*(.12+.95*max(0.,cos(ph))),-1.38,sit)); bend(p,n,.9,0.,mix(step2(ph)*.46*w+.06*w+duck*.7*max(0.,sin(ph)),1.42,sit)); }
 else if(j>4.5&&j<8.5){ if(j>6.5) bend(p,n,1.13,0.,mix(.16+w*(.35+.25*sin(ph+3.14)),1.05,sit)); bend(p,n,1.4,0.,mix(sin(ph+3.1416)*.46*w+sin(uTime*1.1+act.w*9.)*.03,.42,sit)); }
 else if(j>8.5){ float a=sin(uTime*.37+act.w*40.)*.55*smoothstep(.1,.9,abs(sin(uTime*.19+act.w*17.)))*(1.-w*.8), c=cos(a), s=sin(a); p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s); n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s); }
 // a long coat opens with the step and lies over the knees of who sits
 if(j<.5&&p.y<.8){ float k=smoothstep(.85,.25,p.y); p.z*=1.+w*.85*k*abs(sin(act.x)); if(sit>0.) bend(p,n,.88,0.,1.4*sit); }
 if(j<.5||j>4.5) p.z-=(p.y-.9)*.06*w; else if(j<.5) p.xz*=1.+sin(uTime*1.7+act.w*20.)*.008; p.y-=.32*sit+.065*w*pow(sin(act.x),2.);
 // leans forward to get through the door
 if(duck>0.&&(j<.5&&p.y>.86||j>4.5)) bend(p,n,.9,0.,-.42*duck*(j<.5?smoothstep(.86,1.05,p.y):1.)); p.y-=.07*duck; }
#endif`;
S.uv_vertex += '\n#ifdef PEOPLE\nact=herd(3);\n#endif';
S.beginnormal_vertex += '\n#ifdef PEOPLE\n{ vec3 pp=position; pose(pp,objectNormal); }\n#endif';
S.begin_vertex += '\n#ifdef PEOPLE\n{ vec3 pn=vec3(0.,1.,0.); pose(transformed,pn); }\n#endif';
// the inside of a coat is dark: at the edge of the body single pixels of it would shine in the sun
S.color_fragment += '\n#ifdef PEOPLE\nif(!gl_FrontFacing) diffuseColor.rgb*=.25;\n#endif';
S.color_vertex += '\n#ifdef PEOPLE\n{ vec4 a=herd(4), b=herd(5), c=herd(6); vColor.rgb*=part.y<.5?vec3(1.):part.y<1.5?a.rgb:part.y<2.5?vec3(a.a,b.rg):part.y<3.5?vec3(b.ba,c.r):c.gba; }\n#endif';

const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); mat.defines = { PEOPLE: '' };
const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
const g1 = k => [k, k, k], BODY = 0, HEAD = 9, FIX = 0, TOP = 1, LEG = 2, HAIR = 3, SKIN = 4;
// lite 1: the same person with a third of the triangles, for more than a few metres away; 2: a handful, for a figure of some 20 points, and for shadows
class Kit {
  constructor(lite) { this.b = new Buf(); this.q = []; this.lite = lite; }
  put(geo, m, part, slot, col = 1) { const n = this.b.p.length / 3; this.b.geo(geo, m, typeof col === 'number' ? g1(col) : typeof col === 'string' ? rgb(col) : col); for (let i = n; i < this.b.p.length / 3; i++) this.q.push(part, slot); }
  // a round solid along y from y0 to y1, both ends rounded
  limb(x, z, y0, y1, r0, r1, part, slot, col = 1, rz = 0, n = 7) { if (this.lite) n = this.lite > 1 ? 4 : 5; const p = []; if (this.lite > 1) p.push(new T.Vector2(r0, y0 - r0 * .5), new T.Vector2(r1, y1 + r1 * .5)); else for (const a of this.lite ? [-1.5, 0] : [-1.5, -.8, 0]) p.push(new T.Vector2(Math.cos(a) * r0, y0 + Math.sin(a) * r0 * .8)); if (this.lite < 2 || !this.lite) for (const a of this.lite ? [0, 1.5] : [0, .8, 1.5]) p.push(new T.Vector2(Math.cos(a) * r1, y1 + Math.sin(a) * r1 * .8)); this.put(new T.LatheGeometry(p, n), M(x, 0, z, 0, 0, rz), part, slot, col); }
  ball(x, y, z, r, part, slot, col = 1, sx = 1, sy = 1, sz = 1, w = 8, h = 6, rx = 0) { if (this.lite) { if (r < .023 && slot !== FIX || this.lite > 1 && r < .045) return; w = Math.max(5, w * .6 | 0); h = this.lite > 1 ? 3 : r > .1 ? 5 : 3; } this.put(new T.SphereGeometry(r, w, h), M(x, y, z, rx, 0, 0, sx, sy, sz), part, slot, col); }
  // one skin over oval rings [x, y, z, half width, half depth] from the top down; a shoulder runs into the arm and a wrist into the hand without a joint
  tube(rows, part, slot, col = 1, n = 8) {
    if (this.lite) { n = this.lite > 1 ? 4 : 5; rows = rows.filter((r, i) => i % 2 === 0 || i === rows.length - 1); } const v = [], t = [], m = rows.length, g = new T.BufferGeometry();
    for (const [x, y, z, w, d] of rows) for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2832; v.push(x + Math.cos(a) * w, y, z + Math.sin(a) * d); }
    for (let r = 1; r < m; r++) for (let i = 0; i < n; i++) { const a = (r - 1) * n + i, b = (r - 1) * n + (i + 1) % n, c = a + n, d = b + n; t.push(a, b, c, b, d, c); }
    for (let i = 2; i < n; i++) { t.push(0, i, i - 1); const o = (m - 1) * n; t.push(o, o + i - 1, o + i); }
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(t); g.computeVertexNormals(); this.put(g, M(0, 0, 0), part, slot, col);
  }
  // rings of the trunk [y, radius]; gap leaves the front open
  trunk(rows, slot, col = 1, gap = 0, k = .7, n = 14, part = BODY) { if (this.lite) { n = this.lite > 1 ? 6 : 8; if (rows.length > 6) rows = rows.filter((r, i) => i !== 1 && i !== 5 && i !== 7); } const g = new T.LatheGeometry(rows.map(([y, r]) => new T.Vector2(r, y)), n, Math.PI + gap, 6.2832 - gap * 2), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), r = Math.hypot(x, z), f = r > .01 ? r / (Math.abs(x / r) ** 2.5 + Math.abs(z / r) ** 2.5) ** .4 / r : 1; q.setX(i, x * f); q.setZ(i, z * f); } this.put(g, M(0, 0, 0, 0, 0, 0, 1, 1, k), part, slot, col); }   // a chest is flatter than a pipe
  build() { const P = this.b.p; for (let i = 0; i < this.q.length; i += 2) if (this.q[i] === HEAD) { const o = i / 2 * 3; P[o] *= .91; P[o + 1] = 1.55 + (P[o + 1] - 1.55) * .93; P[o + 2] *= .93; } const g = this.b.build(); g.setAttribute('part', new T.Float32BufferAttribute(this.q, 2)); g.deleteAttribute('uv'); return g; }
}
const TRUNK = [[.84, .02], [.85, .15], [.95, .165], [1.08, .152], [1.28, .184], [1.37, .182], [1.43, .15], [1.475, .095], [1.5, .05]];
const grow = (rows, d) => rows.map(([y, r]) => [y, Math.max(.01, r + d)]);

function head(k, f) {
  const Y = 1.665; k.limb(0, .005, 1.42, 1.56, .055, .05, BODY, SKIN, .86); k.ball(0, Y, 0, .128, HEAD, SKIN, 1, .96, 1.1, 1, 12, 9); k.ball(0, Y - .075, -.03, .085, HEAD, SKIN, .98, 1, .75, 1); k.ball(0, Y - .016, -.126, .018, HEAD, SKIN, .94, .82, 1.35, 1, 6, 5);
  for (const s of [-1, 1]) {
    k.ball(s * .047, Y + .014, -.113, .0215, HEAD, FIX, '#f3efe8', 1, .86, .5, 7, 5); k.ball(s * .046, Y + .0125, -.1228, .0128, HEAD, FIX, '#2a1a12', .95, 1.1, .4, 6, 4); k.ball(s * .047, Y + .024, -.1115, .0226, HEAD, SKIN, .93, 1.06, .62, .58, 6, 4);
    k.put(new T.BoxGeometry(.046, .0095, .012), M(s * .047, Y + .054, -.116, 0, s * .3, s * (f.woman ? -.04 : .07)), HEAD, f.scarf || f.cap ? FIX : HAIR, f.scarf || f.cap ? '#33261d' : .8); if (!f.scarf) k.ball(s * .124, Y, .005, .026, HEAD, SKIN, .9, .5, 1.1, .8, 6, 5);
  }
  k.ball(0, Y - .07, -.1045, .0235, HEAD, FIX, f.woman ? '#b9504a' : '#9c5a49', f.woman ? 1 : 1.1, f.woman ? .34 : .24, .4, 7, 4);
  if (f.moustache) for (const s of [-1, 1]) k.ball(s * .021, Y - .051, -.116, .024, HEAD, HAIR, .85, 1.15, .42, .6, 7, 5);
  if (f.short) { k.put(new T.SphereGeometry(.137, 12, 6, 0, 6.3, 0, 1.42), M(0, Y + .008, .012, .32, 0, 0, .98, 1.1, 1.02), HEAD, HAIR); k.ball(0, Y + .02, .035, .126, HEAD, HAIR, .9, 1, .95, .9); }
  if (f.tuft) for (const [x, z] of [[-.05, -.07], [.0, -.085], [.05, -.07], [.02, -.03]]) k.ball(x, Y + .125, z, .04, HEAD, HAIR, 1.05, 1.2, .8, 1.1, 6, 5);
  if (f.grey) { k.ball(0, Y - .01, .03, .13, HEAD, FIX, '#b9b5ae', 1, .8, .9); }
  if (f.cap) { k.put(new T.SphereGeometry(.148, 12, 5, 0, 6.3, 0, 1.5), M(0, Y + .052, -.008, -.1, 0, 0, 1, .66, 1.1), HEAD, HAIR); k.put(new T.CylinderGeometry(.1, .1, .014, 12, 1, false, Math.PI / 2, Math.PI), M(0, Y + .062, -.095, -.18, 0, 0, 1, 1, .85), HEAD, HAIR, .75); }
  if (f.long) { k.put(new T.SphereGeometry(.142, 12, 7, 0, 6.3, 0, 1.45), M(0, Y + .006, .014, .36, 0, 0, 1, 1.1, 1.03), HEAD, HAIR); k.limb(0, .055, Y - .22, Y, .085, .125, HEAD, HAIR, .92, 0, 9); for (const s of [-1, 1]) k.limb(s * .105, -.005, Y - .17, Y + .03, .03, .038, HEAD, HAIR, 1, 0, 6); }
  if (f.scarf) { k.put(new T.SphereGeometry(.152, 13, 9, 0, 6.3, 0, 2.0), M(0, Y + .002, .018, .62, 0, 0, .98, 1.1, 1.02), HEAD, HAIR); k.ball(0, Y - .1, .012, .115, HEAD, HAIR, .95, 1, .62, .96, 9, 6); k.put(new T.ConeGeometry(.15, .15, 12, 1, true), M(0, 1.475, .003, 0, 0, 0, 1, 1, .8), BODY, HAIR, .92); }
}
function arms(k, f) {
  const X = f.jacket ? .22 : f.woman ? .2 : .212, e = f.jacket ? .003 : f.woman ? -.005 : 0;
  for (const s of [-1, 1]) {
    const u = s < 0 ? 5 : 6, d = u + 2, x = s * X, r = (dx, y, z, w, dp, g = e) => [x - s * dx, y, z, w + g, dp + g];
    k.tube([r(.05, 1.44, .004, .012, .014), r(.043, 1.432, .004, .036, .042), r(.03, 1.405, .003, .054, .06), r(.017, 1.365, .002, .059, .064), r(.007, 1.305, 0, .054, .059), r(.002, 1.22, 0, .047, .052), r(0, 1.14, 0, f.bare ? .051 : .044, f.bare ? .055 : .048), r(0, 1.1, 0, .03, .032)], u, TOP);
    if (f.bare) k.tube([r(0, 1.18, 0, .024, .026, 0), r(0, 1.15, 0, .037, .04, 0), r(0, 1.07, 0, .038, .042, 0), r(.001, .98, 0, .031, .035, 0), r(.002, .91, -.002, .024, .029, 0)], d, SKIN, 1, 7); else k.tube([r(0, 1.175, 0, .03, .032), r(0, 1.145, 0, .044, .048), r(0, 1.06, 0, .043, .047), r(.001, .97, 0, .037, .041), r(.002, .918, 0, .037, .041), r(.002, .912, 0, .026, .03)], d, TOP, .98, 7);
    // the hand: wrist, palm, knuckles and fingers that are bent a little; the thumb points to the front
    k.tube([r(.002, .93, -.002, .021, .026, 0), r(.003, .9, -.004, .021, .032, 0), r(.005, .87, -.007, .0225, .043, 0), r(.008, .838, -.01, .0205, .042, 0), r(.014, .803, -.014, .016, .035, 0), r(.022, .776, -.016, .009, .024, 0)], d, SKIN, 1, 7);
    if (!k.lite) k.tube([r(.006, .893, -.03, .009, .01, 0), r(.011, .868, -.05, .0125, .0135, 0), r(.016, .836, -.055, .007, .008, 0)], d, SKIN, .95, 5);
  }
}
function legs(k, f) {
  k.trunk([[.79, .06], [.82, .135], [.88, .158], [.97, .15]], LEG, .97, 0, .74, 12);
  for (const s of [-1, 1]) { const u = s < 0 ? 1 : 2, d = u + 2, x = s * .088; k.limb(x, 0, .5, .87, .067, .09, u, LEG); k.limb(x, 0, .12, .49, .052, .066, d, LEG, .96); k.put(new T.CylinderGeometry(.06, .063, .05, 7), M(x, .09, 0), d, LEG, .8); k.ball(x, .05, -.045, .07, d, FIX, f.shoe || '#2b2420', .82, .68, 1.75, 8, 5); k.put(new T.BoxGeometry(.104, .022, .235), M(x, .012, -.045), d, FIX, f.sole || '#15110f'); }
}
const MAKE = [
  k => { const f = { short: 1, jacket: 1 }; head(k, f); legs(k, f); arms(k, f); k.trunk(grow(TRUNK, -.02), FIX, '#ece7dc'); k.trunk([[.8, .182], [.95, .186], [1.08, .174], [1.28, .204], [1.37, .2], [1.435, .165], [1.485, .11], [1.505, .075]], TOP, 1, .2); for (const s of [-1, 1]) k.put(new T.BoxGeometry(.035, .2, .012), M(s * .052, 1.38, -.135, -.12, 0, s * .28), BODY, TOP, .72); },
  k => { const f = { short: 1, moustache: 1, bare: 1 }; head(k, f); legs(k, f); arms(k, f); k.trunk(grow(TRUNK, .004), TOP); k.put(new T.TorusGeometry(.068, .018, 5, 12), M(0, 1.485, -.002, 1.45), BODY, TOP, .78); k.put(new T.BoxGeometry(.016, .15, .01), M(0, 1.38, -.131, -.1), BODY, TOP, .78); k.trunk([[.865, .172], [.9, .172]], FIX, '#2e241c'); },
  k => { const f = { grey: 1, cap: 1, moustache: 1, jacket: 1, shoe: '#3a2c22' }; head(k, f); legs(k, f); arms(k, f); k.trunk(grow(TRUNK, -.018), FIX, '#c9c2b2'); k.trunk([[.82, .186], [.95, .194], [1.08, .184], [1.28, .202], [1.4, .188], [1.48, .11]], TOP, 1, .26); for (const y of [.98, 1.08, 1.18]) k.ball(.05, y, -.128, .011, BODY, FIX, '#3a2f26', 1, 1, .5, 5, 4); },
  k => { const f = { woman: 1, long: 1, shoe: '#e9e4dc', sole: '#c9c2b8' }; head(k, f); legs(k, f); arms(k, f); k.trunk([[.78, .19], [.95, .172], [1.08, .138], [1.28, .176], [1.4, .166], [1.47, .09]], TOP); k.put(new T.BoxGeometry(.08, .2, .24), M(.262, .9, .05), BODY, FIX, '#7b4a2e'); for (const s of [-1, 1]) k.put(new T.BoxGeometry(.012, .62, .014), M(.045, 1.18, s * .122, 0, 0, -.72), BODY, FIX, '#5d3620'); },
  k => { const f = { woman: 1, scarf: 1, jacket: 1, shoe: '#2a2320' }; head(k, f); legs(k, f); arms(k, f); k.trunk([[.2, .235], [.5, .215], [.85, .19], [1.08, .164], [1.28, .188], [1.4, .176], [1.47, .1]], TOP, 1, 0, .78); k.trunk([[1.05, .17], [1.09, .17]], TOP, .68, 0, .79); for (const y of [.75, .9, 1.2, 1.3]) k.ball(0, y, -.146, .011, BODY, FIX, '#efe8d8', 1, 1, .5, 5, 4); },
  k => { const f = { short: 1, tuft: 1, jacket: 1, shoe: '#f1efe9', sole: '#d9d5cc' }; head(k, f); legs(k, f); arms(k, f); k.trunk([[.8, .178], [.86, .186], [1.08, .176], [1.28, .2], [1.4, .186], [1.48, .11]], TOP); k.put(new T.TorusGeometry(.088, .036, 6, 12), M(0, 1.47, .025, 1.25), BODY, TOP, .82); k.put(new T.BoxGeometry(.19, .09, .012), M(0, .97, -.13), BODY, TOP, .82); k.put(new T.CapsuleGeometry(.11, .17, 3, 8), M(0, 1.2, .19, 0, 0, 0, 1.1, 1, .75), BODY, FIX, '#30455f'); k.put(new T.BoxGeometry(.17, .11, .03), M(0, 1.13, .27), BODY, FIX, '#253549'); },
  // the driver: no arms and no head, those are separate
  k => { const f = { shoe: '#26201c' }; legs(k, f); k.trunk(TRUNK.map(([y, r], i) => [y, r + (i > 1 && i < 4 ? .02 : .006)]), TOP); for (const s of [-1, 1]) { k.ball(s * .18, 1.39, 0, .068, BODY, TOP, 1, 1, .9, 1); } k.put(new T.TorusGeometry(.064, .015, 6, 14), M(0, 1.488, -.002, 1.45), BODY, TOP, 1.08); k.ball(0, 1.478, 0, .064, BODY, TOP, .7, 1, .25, 1); k.put(new T.BoxGeometry(.055, .006, .03), M(-.09, 1.3, -.135), BODY, TOP, .75); k.trunk([[.865, .172], [.9, .174]], FIX, '#2e241c'); },
  k => { head(k, { short: 1, moustache: 1 }); },
];
const geo = (k, lite) => { const q = new Kit(lite); MAKE[k](q); return q.build(); };

// what somebody looks like, from one number between 0 and 1
const SK = ['#d9a982', '#c9946b', '#e6bd99', '#bd8a63'], TOPS = ['#8c2f38', '#2f5878', '#e9e2d0', '#4f7350', '#39424c', '#c8923c', '#8fa6b5', '#74507f', '#b85c3e', '#3f8d8a'], COAT = ['#5c4a63', '#3f5568', '#7a6650', '#54624f', '#73404a', '#8a8375'], LEGS = ['#2f3742', '#4a6285', '#6b5a48', '#23272d', '#7d8790'], HAIRS = ['#2a1d15', '#4b3221', '#17110e', '#6b4526'], SCARFS = ['#c9566a', '#e9dcc3', '#4b7f95', '#b98bb0', '#d99a4a', '#5f8f6a'], CAPS = ['#5d5a52', '#3c3f45', '#7a6a52'];
export function look(r) {
  const f = k => (r * (k * 37.13 + 11.7) + k * .31) % 1, p = (l, k) => l[Math.floor(f(k) * l.length)], q = f(1), kind = q < .2 ? 0 : q < .38 ? 1 : q < .52 ? 2 : q < .7 ? 3 : q < .86 ? 4 : 5;
  return { kind, seed: r, skin: p(SK, 2), top: kind === 4 ? p(COAT, 3) : p(TOPS, 3), leg: p(LEGS, 4), hair: kind === 4 ? p(SCARFS, 5) : kind === 2 ? p(CAPS, 5) : p(HAIRS, 5), h: kind === 5 && f(6) < .35 ? .78 : (kind > 2 && kind < 5 ? .92 : .97) + f(6) * .08 };
}
const tint = new T.Color(), colors = l => l.rgb ||= Float32Array.from(['top', 'leg', 'hair', 'skin'].flatMap(k => { tint.set(l[k]); return [tint.r, tint.g, tint.b]; }));

// One person as an object of its own, for the stops, the seats and the playgrounds: it has a place among the other objects, but the crowd draws it.
const figures = new Set();
class Figure extends T.Object3D {
  constructor(l, sit) { super(); this.l = l; this.big = !sit; this.sit = sit ? 1 : 0; this.phase = this.swing = 0; this.castShadow = !sit; /* the vehicle around them throws the shadow */ this.scale.setScalar(sit ? 1 : l.h); figures.add(this); }
  near(on) { this.big = on; }
  pose(phase, swing, sit) { this.phase = phase; this.swing = swing; this.sit = sit; }
}
export const person = (r, sit) => new Figure(look(r), sit), wear = (l, sit) => new Figure(l, sit);
export function give(m) { m.removeFromParent(); figures.delete(m); }

// everybody, drawn with one order: n walkers and the figures
export class Crowd {
  constructor(scene, n) { this.scene = scene; const K = MAKE.map((f, k) => k); this.K = K.length; this.herd = new Herd(scene, { models: [K.map(k => geo(k)), K.map(k => geo(k, 1)), K.map(k => geo(k, 2))], shade: 2, mat, cells: 7, size: 1.1, room: n + 120, casts: () => true, deep: scene.userData.solid, deepTo: 1 }); this.who = new WeakMap(); this.eye = { x: 0, z: 0 }; }
  begin() { this.herd.begin(); }
  look(w) { let l = this.who.get(w); if (!l) this.who.set(w, l = look(w.seed)); return l; }
  one(l, big, e, cast, phase, swing, sit) { const h = this.herd, id = h.put(big * this.K + l.kind, e, cast); if (id < 0) return; const c = colors(l); h.extra(id, 3, phase, swing, sit, l.seed); for (let k = 0; k < 3; k++) h.extra(id, 4 + k, c[k * 4], c[k * 4 + 1], c[k * 4 + 2], c[k * 4 + 3]); }
  // the model for this distance: every detail up to 14 m, the far one from 36 m on
  far(x, z) { const d = (x - this.eye.x) ** 2 + (z - this.eye.z) ** 2; return d < 210 ? 0 : d < 1300 ? 1 : 2; }
  add(w, mat4, phase, swing) { this.one(this.look(w), this.far(w.x, w.z), mat4.elements, 1, phase, swing, 0); }
  end() { for (const f of figures) { let q = f, on = true, top; while (q) { on &&= q.visible; top = q; q = q.parent; } if (!on || top !== this.scene) continue; f.updateWorldMatrix(true, false); const E = f.matrixWorld.elements; this.one(f.l, Math.max(f.big ? 0 : 1, this.far(E[12], E[14])), f.matrixWorld.elements, f.only ? 2 : f.castShadow ? 1 : 0, f.phase, f.swing, f.sit); } this.herd.finish(); }
}
