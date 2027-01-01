// People: six kinds of passers-by and passengers, two models of each (bodies.js). The arms of the driver are in driver.js.
// One mesh holds a whole person. The vertex shader bends hips, knees, shoulders and elbows (define PEOPLE), so a crowd
// costs one draw call per kind. Every vertex knows its body part and which of the four colours of that person it takes.
import * as T from '../vendor/three.module.min.js';
import './look.js';
import { Herd } from './herd.js'; import { model, MODELS, OF, KID } from './bodies.js';

const S = T.ShaderChunk;
S.uv_pars_vertex += `
#ifdef PEOPLE
attribute vec4 part; vec4 act; uniform float uTime;
void bend(inout vec3 p, inout vec3 n, float y, float z, float a){ float c=cos(a), s=sin(a); vec2 q=p.yz-vec2(y,z); p.yz=vec2(q.x*c-q.y*s+y, q.x*s+q.y*c+z); n.yz=vec2(n.y*c-n.z*s, n.y*s+n.z*c); }
// the foot on the ground moves back evenly, as fast as the body moves on
float step2(float a){ return asin(.96*sin(a))*.72; }
void pose(inout vec3 p, inout vec3 n){ float j=part.x, id=fract(act.w*7.31+.13), still=(1.-smoothstep(.05,.3,act.y))*(act.z==0.?1.:0.), look=id<.24?still:0., pock=id>.24&&id<.42?still:0., talk=id>.42&&id<.62?still:0.;
 if(j>10.5){   // a bag hangs straight down from the left hand; who sits has put it away
  if(act.z>.5){ p=vec3(0.,.7,0.); return; } vec3 q=vec3(0.,.84,0.), e=vec3(0.,1.,0.); float a=act.x; bend(q,e,1.13,0.,.16+act.y*(.35+.25*sin(a+3.14))+talk*.1+pock*.28); bend(q,e,1.4,0.,sin(a+3.1416)*.46*act.y+sin(uTime*1.1+act.w*9.)*.03-pock*.12); p.yz+=q.yz-vec2(.84,0.); j=7.; p.y-=.065*act.y*pow(sin(act.x),2.); return; }
 if(j>9.5){ if(look<.5){ p=vec3(0.,1.1,0.); return; } j=8.; }
 float sit=max(act.z,0.), duck=max(-act.z,0.), w=act.y*(1.-sit), o=mod(j,2.)>.5?0.:3.1416, ph=act.x+o;
 if(j>.5&&j<4.5){ if(j>2.5) bend(p,n,.49,0.,mix(-w*(.12+.95*max(0.,cos(ph))),-1.38,sit)); bend(p,n,.9,0.,mix(step2(ph)*.46*w+.06*w+duck*.7*max(0.,sin(ph)),1.42,sit)); }
 else if(j>4.5&&j<8.5){ if(j>6.5) bend(p,n,1.13,0.,mix(.16+w*(.35+.25*sin(ph+3.14))+(j>7.5?look*1.55+talk*(.9+.35*sin(uTime*2.3+act.w*50.)):talk*.1)+pock*.28,1.05,sit)); bend(p,n,1.4,0.,mix(sin(ph+3.1416)*.46*w+sin(uTime*1.1+act.w*9.)*.03+(j>7.5||j>5.5&&j<6.5?look*.34+talk*.22:0.)-pock*.12,.42,sit)); }
 else if(j>8.5){ if(look>0.) bend(p,n,1.56,.01,-.42*look); float a=sin(uTime*.37+act.w*40.)*.55*smoothstep(.1,.9,abs(sin(uTime*.19+act.w*17.)))*(1.-w*.8)*(1.-look*.8), c=cos(a), s=sin(a); p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s); n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s); }
 // a long coat opens with the step and lies over the knees of who sits
 if(j<.5&&p.y<.8){ float k=smoothstep(.85,.25,p.y); p.z*=1.+w*1.2*k*abs(sin(act.x)); if(sit>0.){ p.z*=1.-.1*sit*smoothstep(.85,.6,p.y); if(p.y<.49) bend(p,n,.49,-.04,-1.3*sit); bend(p,n,.88,0.,1.4*sit); } }
 if(j<.5||j>4.5) p.z-=(p.y-.9)*.06*w; else if(j<.5) p.xz*=1.+sin(uTime*1.7+act.w*20.)*.008; p.y-=.32*sit+.065*w*pow(sin(act.x),2.);
 p.x+=still*sin(uTime*.33+act.w*30.)*.028*smoothstep(0.,.9,p.y);   // the weight goes from one leg to the other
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
// what somebody looks like, from one number between 0 and 1: kind 0 man, 1 young man, 2 old man, 3 woman, 4 woman with a scarf, 5 pupil
const SK = ['#d6a27b', '#c48d65', '#e3b893', '#b98560', '#cf9a72'], TOPS = ['#8c2f38', '#2f5878', '#e4dcc8', '#4f7350', '#39424c', '#c8923c', '#7f9bb0', '#a5543a', '#3f7f80', '#d8d5cb'], LEGS = ['#2f3742', '#41597a', '#6b5a48', '#23272d', '#77746b', '#4d5a4a'], HAIRS = ['#241812', '#3d2819', '#17110e', '#57381f'];
const WEAR = [   // for each model: [upper part, legs, hair]
  [['#39424c', '#5a4a3c', '#2f4258', '#6a665c'], ['#2b3038', '#3b3a3c', '#4a4238'], HAIRS], [['#3f8f86', '#4a7fa8', '#e6e9e6'], ['#3f8f86', '#4a7fa8', '#dfe3e1'], HAIRS],
  [TOPS, ['#41597a', '#33465f', '#5c6f86'], HAIRS], [['#4d5f49', '#3f5575', '#7a5a35'], ['#3f4a55', '#5a5346', '#33465f'], HAIRS],
  [['#5d5a52', '#4a4f57', '#6f5b45'], ['#4a463e', '#3a3d42', '#5b4f40'], ['#5d5a52', '#3c3f45', '#7a6a52']], [['#7a4a38', '#55654c', '#4b5870', '#8a7350'], ['#3f3c38', '#4c4a44'], ['#e9e4d6', '#4a4f57', '#6d5a46']],
  [['#b4475a', '#3f7f80', '#e4dcc8', '#c8823c', '#5d6f9a', '#56764f'], LEGS, ['#3d2819', '#6a4023', '#241812', '#8a5a30']], [['#e4dcc8', '#c8923c', '#3f7f80', '#f0ece2'], ['#a33e3a', '#2f5878', '#4f7350', '#b5713a'], HAIRS],
  [['#5c4a63', '#3f5568', '#7a6650', '#54624f', '#73404a', '#8a8375'], ['#3a3a40'], ['#c9566a', '#4b7f95', '#b98bb0', '#d99a4a', '#5f8f6a', '#e9dcc3']], [['#8c3f48', '#4f6f58', '#6a5a80', '#3f6f80'], ['#7a2f45', '#3a5a86', '#3f6a4c', '#6a3f70'], ['#f1ebdf', '#efe3cf', '#e8d8dc']],
  [TOPS, ['#41597a', '#2f3742'], HAIRS], [['#2f5878', '#39424c', '#8c2f38'], ['#2f3742', '#6b5a48'], HAIRS]];
export function look(r) {
  const f = k => (r * (k * 37.13 + 11.7) + k * .31) % 1, p = (l, k) => l[Math.floor(f(k) * l.length)], q = f(1), kind = q < .2 ? 0 : q < .38 ? 1 : q < .52 ? 2 : q < .7 ? 3 : q < .86 ? 4 : 5, model = OF[kind][f(7) < (kind === 0 ? .72 : kind === 1 ? .7 : .55) ? 0 : 1], w = WEAR[model], legs = Math.floor(f(4) * w[1].length);
  return { kind, model, seed: r, skin: p(SK, 2), top: w[0][model === 1 ? Math.min(legs, w[0].length - 1) : Math.floor(f(3) * w[0].length)], leg: w[1][legs], hair: p(w[2], 5), h: (kind > 2 && kind < 5 ? .93 : kind === 2 ? .955 : kind === 5 ? .94 : .975) + f(6) * .07 };
}
// a small child, who goes with a grown-up or plays: boy or girl
const TOY = ['#e2503f', '#f4b92f', '#3f9f8c', '#3b82c4', '#e8607f', '#8d5bb0', '#f08a3c'];
export function kid(r) { const f = k => (r * (k * 53.7 + 7.3) + k * .37) % 1, p = (l, k) => l[Math.floor(f(k) * l.length)], girl = f(1) < .5 ? 1 : 0; return { kind: 5, model: KID + girl, seed: r, skin: p(SK, 2), top: p(TOY, 3), leg: girl ? '#f2ead8' : p(['#41597a', '#33465f', '#8a6a48'], 4), hair: p(HAIRS, 5), h: .58 + f(6) * .1 }; }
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
  constructor(scene, n) { this.scene = scene; const K = Array.from({ length: MODELS }, (q, k) => k); this.K = MODELS; this.herd = new Herd(scene, { models: [K.map(k => model(k, 0)), K.map(k => model(k, 1)), K.map(k => model(k, 2))], shade: 2, mat, cells: 7, size: 1.1, room: n + 120, casts: () => true }); this.herd.least = 1; /* in the mirrors the simpler one is enough */ this.who = new WeakMap(); this.small = new WeakMap(); this.eye = { x: 0, z: 0 }; }
  begin() { this.herd.begin(); }
  look(w) { let l = this.who.get(w); if (!l) this.who.set(w, l = look(w.seed)); return l; }
  one(l, big, e, cast, phase, swing, sit) { const h = this.herd, id = h.put(big * this.K + (l.model ??= OF[l.kind][0]), e, cast); if (id < 0) return; const c = colors(l); h.extra(id, 3, phase, swing, sit, l.seed); for (let k = 0; k < 3; k++) h.extra(id, 4 + k, c[k * 4], c[k * 4 + 1], c[k * 4 + 2], c[k * 4 + 3]); }
  // the model for this distance: every detail up to 9 m, the far one from 36 m on
  far(x, z) { const d = (x - this.eye.x) ** 2 + (z - this.eye.z) ** 2; return d < 90 ? 0 : d < 1300 ? 1 : 2; }
  add(w, mat4, phase, swing) { this.one(this.look(w), this.far(w.x, w.z), mat4.elements, 1, phase, swing, 0); }
  // some women have a child at their side, away from the road
  child(w) { let l = this.small.get(w); if (l === undefined) { const k = this.look(w).kind; this.small.set(w, l = (k === 3 || k === 4) && w.seed * 977 % 1 < .42 ? kid(w.seed * 31 % 1) : null); } return l; }
  lead(w, l, mat4) { this.one(l, Math.max(0, this.far(w.x, w.z)), mat4.elements, 1, w.phase * 1.32 + 1, w.swing, 0); }
  end() { for (const f of figures) { let q = f, on = true, top; while (q) { on &&= q.visible; top = q; q = q.parent; } if (!on || top !== this.scene) continue; f.updateWorldMatrix(true, false); const E = f.matrixWorld.elements; this.one(f.l, Math.max(f.big ? 0 : 1, this.far(E[12], E[14])), f.matrixWorld.elements, f.only ? 2 : f.castShadow ? 1 : 0, f.phase, f.swing, f.sit); } this.herd.finish(); }
}
