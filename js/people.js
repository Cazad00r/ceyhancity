// People: six kinds of passers-by and passengers, two models of each (bodies.js). The arms of the driver are in driver.js.
// One mesh holds a whole person. The vertex shader bends hips, knees, shoulders and elbows (define PEOPLE), so a crowd
// costs one draw call per kind. Every vertex knows its body part and which of the four colours of that person it takes.
import * as T from '../vendor/three.module.min.js';
import './look.js';
import { Herd } from './herd.js'; import { model, MODELS, ITEMS, item, holds, OF, KID, SMALL, isKid } from './bodies.js';

const S = T.ShaderChunk;
S.uv_pars_vertex += `
#ifdef PEOPLE
attribute vec4 part; vec4 act, mood; uniform float uTime, uNight, uRain;
void bend(inout vec3 p, inout vec3 n, float y, float z, float a){ float c=cos(a), s=sin(a); vec2 q=p.yz-vec2(y,z); p.yz=vec2(q.x*c-q.y*s+y, q.x*s+q.y*c+z); n.yz=vec2(n.y*c-n.z*s, n.y*s+n.z*c); }
// the foot on the ground moves back evenly, as fast as the body moves on
float step2(float a){ return asin(.96*sin(a))*.72; }
// What people do is packed into act.z (see doing()): up to 1 how far somebody sits, down to -1 how low they bend for the door, 2..4 sits and looks aside,
// 5..6 sits and hands money forward, from -2 down a gesture of the right arm: 1 waves the dolmuş down, 2 holds the rail, 3 hand on the heart, 4 talks.
// The face (joints 13 upper lip, 14 lower lip, 15 inside of the mouth, 16 brows, 17 lids, 19 lashes, 18 eyes of the simple model): mood is mouth open, startled, smile, lids down (mood.js).
void looks(inout vec3 p, inout float j, float chat){
 float y0=1.5713, x=abs(p.x), bt=fract(uTime*.21+fract(act.w)*13.7), blink=max(smoothstep(.022,.008,abs(bt-.5)),smoothstep(.02,.008,abs(bt-.56))*step(.6,fract(act.w*5.3))), shut=max(mood.w,blink*(1.-mood.y)), open=max(mood.x,chat), c=min(1.,x/.02); c*=c;
 if(j<15.5){ float w=1.+.34*max(0.,mood.z)+.1*min(0.,mood.z)-.3*mood.y*open-.12*chat; if(j<13.5) p.y+=.0025*open; else if(j<14.5) p.y-=.0155*open*(1.-.55*c); else { p.y+=(sign(p.y-y0)*.0068-.0055)*open; p.x*=1.-.12*open; } p.x*=w; p.y+=mood.z*.0085*(c-.3); p.z+=max(0.,mood.z)*.0065*c; }
 else if(j<16.5){ p.y+=.0085*mood.y+.0015*mood.z+.002*chat; p.y-=max(0.,-mood.z)*.004*(1.-min(1.,x/.045)); }
 else if(j<17.5){ p.y=mix(p.y+.0016+.0075*mood.y-.0016*max(0.,-mood.z),1.6512+(p.y-1.6585)*1.55,shut); p.z-=.0032*shut; }
 else if(j>18.5){ p.y+=mix(.0016+.0075*mood.y,-.0165,shut); p.z-=.0022*shut; }
 else p.y=1.653+(p.y-1.653)*(1.+.5*mood.y-.8*shut);
 j=9.; }
// act.w is the seed plus 1 for the old (short steps, bent, a stick) and plus 2 for children (they swing their arms).
void pose(inout vec3 p, inout vec3 n){ float j=part.x, old=step(1.,act.w)*step(act.w,1.9999), tot=step(2.,act.w), id=old>.5?.3:fract(act.w*7.31+.13), az=act.z, ges=0., amt=0., face=0., pay=0.;
 if(az<-1.5){ ges=floor(-az*.5); amt=-az-2.*ges; az=0.; } else if(az>4.5){ pay=az-5.; az=1.; } else if(az>1.5){ face=az-3.; az=1.; }
 float idle=(1.-smoothstep(.05,.3,act.y))*(az==0.?1.:0.), still=idle*(1.-amt), look=id<.18?still:0., pock=id>.24&&id<.38?still:0., talk=id>.38&&id<.55?still:0., chat=max(talk,ges>3.5?amt:0.)*max(0.,sin(uTime*23.+act.w*60.+sin(uTime*7.3)*2.))*smoothstep(-.2,.5,sin(uTime*3.1+act.w*21.)), peer=id>.55&&id<.76?still*smoothstep(.15,.45,sin(uTime*.5+act.w*31.)):0., fan=id>.76&&id<.9?still*(1.-uNight)*(1.-step(.05,uRain))*smoothstep(-.3,0.,sin(uTime*.41+act.w*23.)):0.;
 if(j>12.5&&j<19.5) looks(p,j,chat); else if(j>8.5&&j<9.5&&p.y<1.58&&p.z<-.03) p.y-=max(mood.x,chat)*.009*smoothstep(-.03,-.07,p.z)*smoothstep(1.58,1.55,p.y);
 if(j>11.5&&j<12.5){ if(az>.5){ p=vec3(0.,.7,0.); return; } float d=p.y/.9, w=act.y, c=cos(act.x); p.z+=mix(-.5*step2(act.x)*w-.07*(1.-w),-(.34*sin(act.x)+.05)*w-.05,d); p.y+=.1*w*max(0.,c)*(1.-d*.5); return; }   // the stick goes with the left foot and stands still on the ground
 float lap=smoothstep(.35,.85,az);
 if(j>23.5){ if(lap>.5){ p=vec3(0.,1.,0.); return; } j=0.; }   // its straps
 if(j>22.5){ p.xz=mix(p.xz,vec2(-p.x,-p.z-.145),lap); p.y-=.345*lap; n.xz*=1.-2.*lap; if(lap>.5) return; j=0.; }   // a school bag: on the back, or on the knees
 if(j>10.5){   // a bag hangs straight down from the left hand; who sits has it on the knees, a saz stands between them
  if(lap>0.){ vec3 o=p-vec3(-.186,0.,0.); p=mix(p,j>21.5?vec3(o.y-.7,.47-o.z,-.5+o.x):j>20.5?vec3(o.x+.04,p.y-.07,o.z-.3):vec3(o.z,p.y+.085,-.3-o.x),lap); if(j>21.5) n=mix(n,vec3(n.y,-n.z,n.x),lap); else if(j<20.5) n=mix(n,vec3(n.z,n.y,-n.x),lap); if(az>=1.) return; }
  vec3 q=vec3(0.,.84,0.), e=vec3(0.,1.,0.); float a=act.x; bend(q,e,1.13,0.,.16+act.y*(.35+.25*sin(a+3.14))+talk*.1+pock*.28); bend(q,e,1.4,0.,sin(a+3.1416)*.46*act.y+sin(uTime*1.1+act.w*9.)*.03-pock*.12); p.yz+=q.yz-vec2(.84,0.); j=7.; p.y-=.065*act.y*pow(sin(act.x),2.); return; }
 if(j>9.5){ if(look<.5){ p=vec3(0.,1.1,0.); return; } j=8.; }
 float sit=max(az,0.), duck=max(-az,0.), w=act.y*(1.-sit), o=mod(j,2.)>.5?0.:3.1416, ph=act.x+o, sw=sin(act.x)*w, tw=(.13-old*.05)*sw;
 if(j>.5&&j<4.5){ float leg=step2(ph)*(.46-.06*old)*w+.06*w; if(j>2.5){ if(p.y<.13) bend(p,n,.085,0.,smoothstep(.13,.08,p.y)*clamp(-cos(ph)*2.2,0.,1.)*(.12*w-leg)); bend(p,n,.49,0.,mix(-w*(.12+.95*max(0.,cos(ph))),-1.38,sit)); } bend(p,n,.9,0.,mix(leg+duck*.7*max(0.,sin(ph)),1.42,sit)); }
 else if(j>4.5&&j<8.5){ bool right=mod(j,2.)<.5;   // the old wave with the left hand, the stick stays in the right one
  float sg=right?1.:0., t=uTime, am=w*(1.-.45*old)*(1.+.35*tot)*(.8+.4*fract(act.w*3.7)),
  up=sin(ph+3.1416)*.46*am+sin(t*1.1+act.w*9.)*.03+sg*(look*.34+talk*.22+peer*.62+fan*.3)-pock*.12, fo=.16+am*(.35+.25*sin(ph+3.14))+(right?look*1.55+talk*(.9+.35*sin(t*2.3+act.w*50.))+peer*1.75+fan*(1.75+.2*sin(t*8.)):talk*.1)+pock*.28;
  if(old>.5&&right){ up=.34*sin(act.x)*w*.9+.1; fo=.2+.15*w; }
  if(amt>0.&&right!=(old>.5)){ up=mix(up,ges<1.5?1.95+.22*sin(t*6.+act.w*9.):ges<2.5?1.95:ges<3.5?.5:.45+.1*sin(t*1.9+act.w*9.),amt); fo=mix(fo,ges<1.5?.25+.25*sin(t*6.+act.w*9.-.8):ges<2.5?.5:ges<3.5?1.95:1.15+.45*sin(t*2.7+act.w*50.),amt); }
  if(j>6.5) bend(p,n,1.13,0.,mix(fo,.9-sg*.6*pay,sit)); bend(p,n,1.4,0.,mix(up,.28+sg*.95*pay,sit)); }
 else if(j>8.5){ float no=-.42*look-.16*old-(ges>2.5&&ges<3.5?.3*amt:0.); if(no<0.) bend(p,n,1.5,.01,no); float a=face*1.25+(act.z>1.5&&act.z<4.5?0.:sin(uTime*.37+act.w*40.)*.55*smoothstep(.1,.9,abs(sin(uTime*.19+act.w*17.)))*(1.-w*.8)*(1.-look*.8)*(1.-peer)*(1.-amt))+peer*(.95+.12*sin(uTime*1.3))+(ges>.5&&ges<1.5?.7*amt:0.), c=cos(a), s=sin(a); p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s); n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s); }
 // a long coat opens with the step and lies over the knees of who sits
 if(j<.5&&p.y<.8){ float k=smoothstep(.85,.25,p.y); p.z*=1.+w*1.2*k*abs(sin(act.x)); if(sit>0.){ p.z*=1.+(p.z<0.?.1:-.08-.32*smoothstep(.49,.57,p.y))*sit*smoothstep(.85,.6,p.y); if(p.y<.49) bend(p,n,.49,-.04,-1.3*sit); bend(p,n,.9,0.,1.44*sit); } }
 if(sit<.5){ float q=j>.5&&j<4.5?-.7:j>4.5&&j<8.5?1.:j>8.5?0.:mix(-.7,1.,smoothstep(.9,1.36,p.y))*smoothstep(1.56,1.44,p.y); p.z-=p.x*q*tw; }   // shoulders turn against the hips
 if(j<.5||j>4.5) p.z-=(p.y-.9)*(.06*w+.1*old*(1.-sit)); else if(j<.5) p.xz*=1.+sin(uTime*1.7+act.w*20.)*.008; p.y-=.32*sit+.065*w*pow(sin(act.x),2.); p.x+=.022*w*cos(act.x)*smoothstep(0.,.9,p.y)*(1.-sit);   // the weight lies over the foot that stands
 p.x+=still*sin(uTime*.33+act.w*30.)*.028*smoothstep(0.,.9,p.y);   // the weight goes from one leg to the other
 // leans forward to get through the door
 if(duck>0.&&(j<.5&&p.y>.86||j>4.5)) bend(p,n,.9,0.,-.42*duck*(j<.5?smoothstep(.86,1.05,p.y):1.)); p.y-=.07*duck; }
#endif`;
S.uv_vertex += '\n#ifdef PEOPLE\nact=herd(3); mood=herd(7);\n#endif';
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
  [TOPS, ['#41597a', '#2f3742'], HAIRS], [['#2f5878', '#39424c', '#8c2f38'], ['#2f3742', '#6b5a48'], HAIRS], , , , ,
  [['#3f7f80', '#c8603c', '#2f5878', '#7a8f4a'], ['#41597a', '#33465f', '#5c6f86'], HAIRS], [['#a5543a', '#5f7f9b', '#7f8f5a', '#b0906a'], ['#4a4238', '#3b3a3c', '#5a5346'], ['#5d5a52', '#7a6a52', '#3c3f45']],
  [['#dfe3ea', '#e6dcc4', '#c9d6c4', '#d8c4b4'], ['#3f3c38', '#4a4f57', '#5a4f42'], HAIRS], [['#7a4a8a', '#3f7f80', '#a5543a', '#4f6fa0'], ['#8c3f48', '#3a5a86', '#3f6a4c', '#7a5a2f'], ['#f1ebdf', '#e9c65a', '#d98aa4', '#8fc0b4']],
  [['#c8a878', '#8f9f6a', '#7f8fa8', '#b56a5a'], ['#33465f', '#3a3a40', '#5a4a3c'], ['#3d2819', '#6a4023', '#8a5a30', '#241812']], [['#39424c', '#5d4a63', '#4f5f4a', '#6f3a42'], ['#39424c', '#4a4238', '#5a5f6a'], ['#6a4023', '#57381f', '#3d2819']],
  [['#5f86b0', '#486b94', '#7f9bb8'], ['#33465f', '#23272d', '#5c6f86'], ['#8a5a30', '#241812', '#a06a3a', '#3d2819']], [['#2f3f5f', '#7a2f3a', '#3f5a4a'], ['#7a4a4a', '#4a5a7a', '#5a6a4a'], HAIRS],
  [['#3b82c4', '#d8763a', '#3f9f6c', '#c9483a'], ['#33465f', '#2f3742', '#6b5a48'], HAIRS], [['#e2503f', '#8d5bb0', '#3f9f8c', '#e8a02f'], ['#4a5a8a', '#b5506a', '#3f6f80'], HAIRS]];
export function look(r) {
  const f = k => (r * (k * 37.13 + 11.7) + k * .31) % 1, p = (l, k) => l[Math.floor(f(k) * l.length)], q = f(1), kind = q < .2 ? 0 : q < .38 ? 1 : q < .52 ? 2 : q < .7 ? 3 : q < .86 ? 4 : 5, model = OF[kind][Math.floor(f(7) * OF[kind].length)], w = WEAR[model], legs = Math.floor(f(4) * w[1].length);
  return { kind, model, seed: r, skin: p(SK, 2), top: w[0][model === 1 ? Math.min(legs, w[0].length - 1) : Math.floor(f(3) * w[0].length)], leg: w[1][legs], hair: p(w[2], 5), h: SMALL.has(model) ? .75 + f(6) * .05 : (kind > 2 && kind < 5 ? .93 : kind === 2 ? .955 : kind === 5 ? .94 : .975) + f(6) * .07 };
}
// a small child, who goes with a grown-up or plays: boy or girl
const TOY = ['#e2503f', '#f4b92f', '#3f9f8c', '#3b82c4', '#e8607f', '#8d5bb0', '#f08a3c'];
export function kid(r) { const f = k => (r * (k * 53.7 + 7.3) + k * .37) % 1, p = (l, k) => l[Math.floor(f(k) * l.length)], girl = f(1) < .5 ? 1 : 0; return { kind: 5, model: KID + girl, seed: r, skin: p(SK, 2), top: p(TOY, 3), leg: girl ? '#f2ead8' : p(['#41597a', '#33465f', '#8a6a48'], 4), hair: p(HAIRS, 5), h: .58 + f(6) * .1 }; }
const tint = new T.Color(), colors = l => l.rgb ||= Float32Array.from(['top', 'leg', 'hair', 'skin'].flatMap(k => { tint.set(l[k]); return [tint.r, tint.g, tint.b]; }));

// One person as an object of its own, for the stops, the seats and the playgrounds: it has a place among the other objects, but the crowd draws it.
const figures = new Set();
class Figure extends T.Object3D {
  constructor(l, sit) { super(); this.l = l; this.big = !sit; this.sit = sit ? 1 : 0; this.phase = this.swing = 0; this.mood = null; this.castShadow = !sit; /* the vehicle around them throws the shadow */ this.scale.setScalar(sit ? 1 : l.h); figures.add(this); }
  near(on) { this.big = on; }
  pose(phase, swing, sit) { this.phase = phase; this.swing = swing; this.sit = sit; }
}
export const person = (r, sit) => new Figure(look(r), sit), wear = (l, sit) => new Figure(l, sit);
export function give(m) { m.removeFromParent(); figures.delete(m); }

// the number for act.z: how far somebody sits, where they look (-1 right .. 1 left), which gesture and how far it has come
export const doing = (sit, face, g, k, lean) => sit >= 1 ? (g === 5 && k > .02 ? 5 + Math.min(.99, k) : 3 + Math.max(-.99, Math.min(.99, face || 0))) : sit > 0 ? sit : g && g < 5 && k > .02 ? -(2 * g + Math.min(.99, k)) : -(lean || 0);

// everybody, drawn with one order: n walkers and the figures
export class Crowd {
  constructor(scene, n) { this.scene = scene; const K = Array.from({ length: MODELS }, (q, k) => k); this.K = MODELS + ITEMS; this.herd = new Herd(scene, { models: [0, 1, 2].map(l => [...K.map(k => model(k, l)), ...Array.from({ length: ITEMS }, (q, k) => item(k, l))]), shade: 2, mat, cells: 8, size: 1.1, room: n + 120, casts: () => true }); this.herd.least = 1; /* in the mirrors the simpler one is enough */ this.who = new WeakMap(); this.small = new WeakMap(); this.eye = { x: 0, z: 0 }; }
  begin() { this.herd.begin(); }
  look(w) { let l = this.who.get(w); if (!l) { this.who.set(w, l = look(w.seed)); if (l.kind === 2) w.pace *= .66; else if (l.kind === 5) w.pace *= 1.08; } return l; }
  one(l, big, e, cast, phase, swing, sit, m) { const it = holds(l); this.put(l, l.model ??= OF[l.kind][0], big, e, cast, phase, swing, sit, m); if (it >= 0 && big < 2) this.put(l, MODELS + it, big, e, cast, phase, swing, sit, m); }
  put(l, k, big, e, cast, phase, swing, sit, m) { const h = this.herd, id = h.put(big * this.K + k, e, cast); if (id < 0) return; const c = colors(l); h.extra(id, 3, phase, swing, sit, l.act ??= l.seed % 1 * .999 + (l.kind === 2 ? 1 : isKid(l.model) ? 2 : 0)); if (m) h.extra(id, 7, m[0], m[1], m[2], m[3]); else h.extra(id, 7, 0, 0, l.seed * 29 % 1 * .6 - .1, 0); for (let k = 0; k < 3; k++) h.extra(id, 4 + k, c[k * 4], c[k * 4 + 1], c[k * 4 + 2], c[k * 4 + 3]); }
  // the model for this distance: every detail up to 9 m, the far one from 36 m on
  far(x, z) { const d = (x - this.eye.x) ** 2 + (z - this.eye.z) ** 2; return d < 90 ? 0 : d < 1300 ? 1 : 2; }
  add(w, mat4, phase, swing) { this.one(this.look(w), this.far(w.x, w.z), mat4.elements, 1, phase, swing, 0); }
  // some women have a child at their side, away from the road
  child(w) { let l = this.small.get(w); if (l === undefined) { const k = this.look(w).kind; this.small.set(w, l = (k === 3 || k === 4) && w.seed * 977 % 1 < .42 ? kid(w.seed * 31 % 1) : null); } return l; }
  lead(w, l, mat4) { this.one(l, Math.max(0, this.far(w.x, w.z)), mat4.elements, 1, w.phase * 1.32 + 1, w.swing, 0); }
  end() { for (const f of figures) { let q = f, on = true, top; while (q) { on &&= q.visible; top = q; q = q.parent; } if (!on || top !== this.scene) continue; f.updateWorldMatrix(true, false); const E = f.matrixWorld.elements; this.one(f.l, Math.max(f.big ? 0 : 1, this.far(E[12], E[14])), f.matrixWorld.elements, f.only ? 2 : f.castShadow ? 1 : 0, f.phase, f.swing, f.sit, f.mood); } this.herd.finish(); }
}
