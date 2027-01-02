// Rain and what belongs to it: falling drops, splashes, a wet windscreen that the wipers clear, and the picture in the mirrors.
// How rain changes the light and the road is in look.js (uRain, uWet).
import * as T from '../vendor/three.module.min.js';
import { U } from './look.js';
import { hillAt } from './world.js';

const touch = matchMedia('(pointer:coarse)').matches, B = [26, 15, 26], mod = (a, n) => ((a % n) + n) % n, smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mat = o => new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, ...o, uniforms: { ...U, ...o.uniforms } });
const TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n', LIGHT = 'uniform vec3 uHor, uMid, uGround, uHeadP, uHeadD; uniform float uTime, uRain, uNight, uHeadI;\nfloat beam(vec3 p){ vec3 h=p-uHeadP; float d=length(h); return uHeadI*smoothstep(.75,.97,dot(h/d,uHeadD))/(1.+d*d*.02); }\n';
const seeds = n => { const a = new Float32Array(n * 4); let s = 77; for (let i = 0; i < a.length; i++) a[i] = (s = s * 16807 % 2147483647) / 2147483647; return new T.InstancedBufferAttribute(a, 4); };
const many = (n, m, order) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', seeds(n)); g.instanceCount = n; const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.visible = false; return o; };

// wipers of each vehicle: foot of both arms, length, lowest and highest angle; y0, y1: the glass
export const WIPE = { dolmus: { y0: 1.29, y1: 2.08, len: .66, foot: [[-.66, 1.27], [.1, 1.27]] }, midibus: { y0: 1.41, y1: 2.13, len: .64, foot: [[-.68, 1.39], [.08, 1.39]] }, servis: { y0: 1.25, y1: 2.04, len: .64, foot: [[-.64, 1.23], [.08, 1.23]] } }, A0 = .09, A1 = 1.95, P = 1.3;

// drops on the glass; a place is clean for a moment after a wiper has passed it
export class Screen {
  constructor(body, skin, id) {
    const w = this.w = WIPE[id], X = .84, nx = 24, ny = 8, p = [], i = []; this.skin = skin; this.t = 0; this.ran = 0; this.idle = 99;
    for (let b = 0; b <= ny; b++) for (let a = 0; a <= nx; a++) { const x = -X + 2 * X * a / nx, y = w.y0 + (w.y1 - w.y0) * b / ny; p.push(x, y, skin.frontZ(x, y) - .008); if (a < nx && b < ny) { const k = b * (nx + 1) + a; i.push(k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(i);
    this.u = { uFoot: { value: w.foot.map(f => new T.Vector2(...f)) }, uArm: { value: new T.Vector4(w.len, A0, A1, P) }, uWipe: { value: new T.Vector3(0, 0, 99) }, uDrops: { value: 0 } };
    this.glass = new T.Mesh(g, mat({ uniforms: this.u, vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: LIGHT + `uniform vec2 uFoot[2]; uniform vec4 uArm; uniform vec3 uWipe; uniform float uDrops; varying vec2 vP;
vec4 hash(vec2 p){ vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)); q+=dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
float since(vec2 p){ float s=99.; for(int i=0;i<2;i++){ vec2 d=p-uFoot[i]; float r=length(d), a=atan(d.y,d.x); if(r>uArm.x||r<uArm.x*.16||a<uArm.y||a>uArm.z) continue; float t=acos(clamp(1.-2.*(a-uArm.y)/(uArm.z-uArm.y),-1.,1.))*uArm.w/6.28318; float q=min(mod(uWipe.x-t,uArm.w),mod(uWipe.x+t,uArm.w)); if(q<uWipe.y) s=min(s,q+uWipe.z); } return s; }
vec4 col=vec4(0.); void over(vec3 c,float a){ col=vec4(mix(col.rgb,c,a),a+col.a*(1.-a)); }
void drop(vec2 q,float r,float a){ float d=length(q)/r; if(d>1.) return; vec3 hi=mix(uHor*1.1,vec3(.95,.8,.5),uNight*.35), lo=mix(uGround*.6,uMid*.6,.5); vec3 c=mix(hi,lo,smoothstep(-.9,.7,q.y/r)); c+=vec3(.9)*(1.-uNight*.5)*smoothstep(.3,.0,length(q/r-vec2(-.35,.42))); c*=mix(1.,.72,smoothstep(.72,1.,d)); over(c,a*smoothstep(1.,.82,d)); }
void main(){ float s=since(vP);
 for(int k=0;k<3;k++){ float z=k==0?.016:k==1?.03:.055; vec2 g=vP/z+float(k)*17.3, id=floor(g); vec4 h=hash(id+float(k)*31.); if(h.x<uDrops*(k==2?.2:k==1?.42:.6) && s>h.y*2.6/(.25+uRain)*(k==2?1.6:1.)) drop((fract(g)-.5-(h.zw-.5)*.45)*z, z*(.13+.17*h.w), .6); }
 // drops that run down
 float w=.062; vec2 g=vec2(vP.x/w,0.); float id=floor(g.x); vec4 h=hash(vec2(id,5.)); float n=floor(uTime*(.06+.1*h.x)+h.y), y=1.-fract(uTime*(.06+.1*h.x)+h.y); vec4 h2=hash(vec2(id,n)); float yy=mix(${w.y0.toFixed(3)}-.05,${w.y1.toFixed(3)},y), x=(fract(g.x)-.5-(h2.x-.5)*.5+.07*sin(vP.y*31.+h2.y*9.))*w;
 if(h2.z<uDrops*.55 && s>.7){ drop(vec2(x,(vP.y-yy)*.7),.0075,.85); float t=(vP.y-yy)/.28; if(t>0.&&t<1.) over(mix(uHor,uMid,.5),smoothstep(.004,.0015,abs(x))*(1.-t)*.35); }
 over(uHor,uDrops*.05*smoothstep(0.,2.,s)); if(col.a<.01) discard; gl_FragColor=vec4(col.rgb/max(col.a,.01),col.a);${TAIL}}` })); this.glass.renderOrder = 70; this.glass.visible = false; body.add(this.glass);
    // arms and rubber: thin strips that follow the curved glass
    this.pos = new Float32Array(2 * 7 * 2 * 3); const q = []; for (let a = 0; a < 2; a++) for (let k = 0; k < 6; k++) { const n = (a * 7 + k) * 2; q.push(n, n + 1, n + 3, n, n + 3, n + 2); } const e = new T.BufferGeometry(); e.setAttribute('position', new T.BufferAttribute(this.pos, 3)); e.setAttribute('normal', new T.Float32BufferAttribute(Array.from({ length: 28 }, () => [0, .3, -1]).flat(), 3)); e.setIndex(q);
    this.arms = new T.Mesh(e, new T.MeshLambertMaterial({ color: '#15171a', side: T.DoubleSide })); this.arms.frustumCulled = false; body.add(this.arms); this.place(A0);
  }
  place(a) {
    if (a === this.a) return; this.a = a; const p = this.pos, c = Math.cos(a), s = Math.sin(a), L = this.w.len; let n = 0;
    for (const f of this.w.foot) for (let k = 0; k < 7; k++) { const r = L * k / 6, h = k < 2 ? .008 : .0115, x = f[0] + c * r, y = f[1] + s * r; for (const o of [-h, h]) { const X = x - s * o, Y = y + c * o; p[n++] = X; p[n++] = Y; p[n++] = this.skin.frontZ(X, Y) - .022; } }
    this.arms.geometry.attributes.position.needsUpdate = true;
  }
  // the wipers finish their sweep and then rest; returns true when they turn round
  update(dt, on, drops, cabin) {
    const was = this.t; if (on || this.t > 0) { if (this.idle > 0) this.ran = 0; this.idle = 0; this.t += dt; this.ran += dt; if (this.t >= P) { this.t = on ? this.t - P : 0; } } else this.idle += dt;
    this.place(A0 + (A1 - A0) * (.5 - .5 * Math.cos(this.t / P * 6.28318))); this.u.uWipe.value.set(this.t, this.ran, this.idle); this.u.uDrops.value = drops; this.glass.visible = cabin && drops > .01; return was < P / 2 && this.t >= P / 2;
  }
}

// Three small pictures: each side mirror looks back along its own side, the one in the middle looks through the vehicle with
// everybody who sits in it and out of the rear window. One of them is drawn at a time, in turn, and only if it can be seen.
// [width, height, angle from top to bottom, turned outwards, tilted down, how far one sees]
const NONE = new T.DataTexture(new Uint8Array(4), 1, 1); NONE.needsUpdate = true;   // stands in until there is a picture, so that the shader is the same
const LOOKS = { side: [112, 200, 40, .1, -.07, 220], in: [384, 108, 31, 0, -.17, 140] }, AT = new T.Vector3();
export class Mirror {
  constructor() { this.on = true; this.n = this.turn = 0; this.sets = new Map(); this.cam = new T.PerspectiveCamera(28, 4, .12, 220); this.cam.layers.enable(3); this.cam.rotation.order = 'YXZ'; }
  set(k) { let s = this.sets.get(k); if (!s) this.sets.set(k, s = { k, rt: null, mat: new T.MeshBasicMaterial({ fog: false, color: '#dfe6e8', map: NONE }) }); return s; }
  // k: -1 left, 1 right, 0 in the middle. A mirror shows things the other way round
  pane(body, w, h, m, k) { const g = new T.PlaneGeometry(w, h), a = g.attributes.uv; for (let i = 0; i < 4; i++) a.setX(i, 1 - a.getX(i)); const q = new T.Mesh(g, this.set(k).mat); q.applyMatrix4(m); q.visible = false; q.userData.mirror = true; q.k = k; body.add(q); return q; }
  // main: the driver's camera; every: pictures of the game between two refreshes
  render(look, bus, cabin, every, rain, main) {
    const show = cabin && this.on && !!look.rt, L = bus.mirrors; for (const p of L) p.visible = show; if (!show) { this.n = 0; return; } const first = L.find(p => !this.set(p.k).rt); if (this.n++ > 4 && this.n % every && !first) return;   // all of them at once after a change of view
    let p = first; main.updateMatrixWorld(); for (let i = 0; i < 4 && !p; i++) { const k = [-1, 0, 1, 0][this.turn++ & 3], q = L.find(o => o.k === k); if (!q) continue; AT.setFromMatrixPosition(q.matrixWorld).project(main); if (Math.abs(AT.x) < 1.25 && Math.abs(AT.y) < 1.5 && AT.z < 1) p = q; } if (!p) return;
    const s = this.set(p.k), [w, h, fov, out, tilt, far] = LOOKS[p.k ? 'side' : 'in'], c = this.cam;
    if (!s.rt) { s.rt = new T.WebGLRenderTarget(w, h, { ...(look.small ? { format: T.RGBFormat, type: T.UnsignedInt101111Type } : { type: T.HalfFloatType }), samples: 4, resolveDepthBuffer: false, stencilBuffer: true, resolveStencilBuffer: false }); s.mat.map = s.rt.texture; }
    c.fov = fov; c.aspect = w / h; c.far = far; c.updateProjectionMatrix(); c.position.copy(p.position); c.position.z += .06; c.rotation.set(tilt, Math.PI + p.k * out, 0); c.updateMatrix(); bus.body.updateWorldMatrix(true, false); c.matrixWorld.multiplyMatrices(bus.body.matrixWorld, c.matrix).decompose(c.position, c.quaternion, c.scale);
    for (const q of L) q.visible = false; const was = rain.map(r => r.visible); for (const r of rain) r.visible = false; look.rear(s.rt, c); for (const q of L) q.visible = true; rain.forEach((r, i) => r.visible = was[i]);
  }
}

export class Weather {
  constructor(scene, look) {
    this.look = look; this.name = 'degisken'; this.clock = 0; this.rain = 0; this.wet = 0; this.off = new T.Vector3(); this.vel = new T.Vector3(); this.inv = new T.Matrix4(); this.box = new T.Vector3(); const n = touch ? 1000 : 1600;
    const u = { uOff: { value: this.off }, uVel: { value: this.vel }, uBus: { value: this.inv }, uBox: { value: this.box } };
    this.fall = many(n, mat({ uniforms: u, vertexShader: LIGHT + `uniform vec3 uOff, uVel, uBox; uniform mat4 uBus; attribute vec4 seed; varying vec2 vQ; varying vec4 vC;
void main(){ vec3 b=vec3(${B.map(k => k.toFixed(1)).join()}), r=mod(seed.xyz*b+uOff,b)-b*.5, w=cameraPosition+r, l=(uBus*vec4(w,1.)).xyz; vec3 s=(vec3(1.2,-11.,.6)-uVel)*.034; vec3 n=normalize(cross(s,r)); float d=length(r); vec3 q=w+s*(position.y-.5)+n*position.x*(.0022+d*.0006);
 vQ=position.xy; float a=.34*smoothstep(.0,.25,uRain-seed.w*.8)*smoothstep(.4,1.6,d)*smoothstep(13.,7.,d); vC=vec4(mix(uHor,vec3(1.),.35*(1.-uNight))+vec3(1.,.92,.75)*beam(w)*2.,a); gl_Position=a<.004||all(lessThan(abs(l-vec3(0.,1.4,0.)),uBox))?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(q,1.); }`, fragmentShader: 'varying vec2 vQ; varying vec4 vC; void main(){ gl_FragColor=vec4(vC.rgb,vC.a*(1.-vQ.x*vQ.x)*smoothstep(0.,.3,vQ.y)*smoothstep(1.,.6,vQ.y));' + TAIL + '}' }), 80);
    // small crowns where drops hit the ground, each living a third of a second
    this.splash = many(touch ? 260 : 420, mat({ uniforms: { uAt: { value: this.at = new T.Vector3() } }, vertexShader: LIGHT + `uniform vec3 uAt; attribute vec4 seed; varying vec2 vQ; varying vec4 vC; varying float vL;
void main(){ float t=uTime*3.+seed.w*7., n=floor(t); vL=fract(t); vec2 k=fract(seed.xy+n*vec2(.618,.382)*(1.+seed.z)); vec2 c=uAt.xz+(fract(k-uAt.xz/30.)-.5)*30.; vec2 q=vec2(position.x,position.y*2.-1.); vec3 w=vec3(c.x+q.x*.11*(.3+vL),uAt.y+.03,c.y+q.y*.11*(.3+vL)); vQ=q; vC=vec4(mix(uHor,vec3(1.),.3*(1.-uNight))+beam(w)*1.5,.5*uRain*(1.-vL)*smoothstep(15.,8.,distance(c,uAt.xz))); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: 'varying vec2 vQ; varying vec4 vC; varying float vL; void main(){ float d=length(vQ); float a=smoothstep(1.,.8,d)*smoothstep(.45,.75,d); if(a<.02) discard; gl_FragColor=vec4(vC.rgb,vC.a*a);' + TAIL + '}' }), 4);
    scene.add(this.fall, this.splash);
  }
  // acik: dry, parcali: dry with large clouds that send their shadows over the town, yagmur: always rain, degisken: clouds gather, a shower of about three minutes in every nine, it clears up again
  set(name, now) { this.name = name; if (name === 'degisken') this.clock = 0; if (now) { this.rain = this.want(); this.wet = this.rain; this.look.weather(this.rain); U.uWet.value = this.wet; U.uPart.value = this.part(); } }
  part() { if (this.name === 'parcali') return 1; if (this.name !== 'degisken') return 0; const t = this.clock % 540; return Math.max(.25, smooth(40, 150, t) * (1 - smooth(430, 530, t))); }
  want() { if (this.name === 'yagmur') return 1; if (this.name !== 'degisken') return 0; const t = this.clock % 540; return smooth(170, 200, t) * (1 - smooth(350, 385, t)) * (.65 + .35 * Math.sin(t * .05)); }
  get list() { return [this.fall, this.splash]; }
  update(dt, v, cam, bus, run) {
    if (run) this.clock += dt; U.uPart.value += Math.max(-dt * .05, Math.min(dt * .05, this.part() - U.uPart.value)); const was = this.rain, w = this.want(); this.rain += Math.max(-dt * .12, Math.min(dt * .12, w - this.rain)); this.wet += Math.max(-dt / 50, Math.min(dt / 9, (this.rain > .05 ? 1 : 0) - this.wet)); U.uWet.value = this.wet; if (Math.abs(this.rain - (this.shown ?? -1)) > .004 || this.rain !== was && (this.rain === 0 || this.rain === w)) { this.shown = this.rain; this.look.weather(this.rain); }
    const on = this.rain > .01; this.fall.visible = this.splash.visible = on; if (!on) return; const c = cam.position, t = this.look.t;
    this.off.set(mod(1.2 * t - c.x, B[0]), mod(-11 * t - c.y, B[1]), mod(.6 * t - c.z, B[2])); this.vel.set(v.fx * v.v, 0, v.fz * v.v); bus.body.updateWorldMatrix(true, false); this.inv.copy(bus.body.matrixWorld).invert(); this.box.set(1.02, 1.5, v.spec.length / 2 + .1); this.at.set(v.x + v.fx * 7, hillAt(v.x, v.z), v.z + v.fz * 7); if (v.y > 1) this.at.y = v.y;
  }
}
