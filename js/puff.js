// What hangs in the air: dust behind the wheels on an earth road, a breath of exhaust when the bus pulls away, leaves that swirl up as it
// drives by, smoke from the chimneys of kebab shops and bakeries. All of it is one drawing: small cards that face the camera.
import * as T from '../vendor/three.module.min.js';
import { W, hillAt, nearAt, asphaltAt } from './world.js';
import { rgb } from './buf.js';
import { U } from './look.js';

const N = 220, SMOKE = 0, LEAF = 1, FAR = 170, WIND = [.9, .4], COOK = new Set(['KEBAP', 'DÖNER', 'FIRIN']), LEAVES = ['#c98a2c', '#a8632a', '#8f9a3a', '#d8b04a'].map(rgb), EARTH = rgb('#b39a74'), HAZE = rgb('#b9b6b0'), OVEN = rgb('#9c968e'), R = Math.random;
export class Puffs {
  constructor(scene) {
    const g = this.g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = ['pos', 'tint', 'way'].map(k => { const a = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = 0;
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, uniforms: { ...U }, vertexShader: `attribute vec4 pos, tint, way; varying vec2 vQ; varying vec4 vC; varying float vK; uniform vec3 uHor, uMid, uSunCol; uniform float uNight, uRain;
void main(){ vQ=position.xy; vK=way.w; float c=cos(way.x), s=sin(way.x); vec2 q=mat2(c,s,-s,c)*vec2(position.x,position.y*mix(1.,way.y,way.w)); vec4 p=viewMatrix*vec4(pos.xyz,1.); p.xy+=q*pos.w; vec3 light=mix(mix(uSunCol,vec3(1.),.55)*(1.02-.35*uRain),uMid*1.5+vec3(.05,.045,.04),uNight); vC=vec4(tint.rgb*light,tint.a*smoothstep(${FAR}.,${FAR - 60}.,-p.z)*smoothstep(.6,2.2,-p.z)); gl_Position=projectionMatrix*p; }`,
      fragmentShader: `varying vec2 vQ; varying vec4 vC; varying float vK; uniform sampler2D tNoise; void main(){ float a;
 if(vK>.5){ float w=.62*sqrt(max(0.,1.-vQ.x*vQ.x))*(1.-.25*vQ.x); a=step(abs(vQ.y),w); gl_FragColor=vec4(vC.rgb*(abs(vQ.y)<.07?.72:1.-.12*vQ.y),vC.a*a); }
 else { float d=dot(vQ,vQ); if(d>1.) discard; float n=texture2D(tNoise,vQ*.11+vC.rg*3.).r; a=(1.-d)*(1.-d)*smoothstep(.25,.6,n+.22*(1.-d)); gl_FragColor=vec4(vC.rgb*(.9+.18*vQ.y),vC.a*a); }
 if(gl_FragColor.a<.004) discard;
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 60; this.mesh.visible = false; scene.add(this.mesh);
    this.live = []; this.pool = Array.from({ length: N }, () => ({})); this.dust = this.soot = this.fly = 0; this.was = 0; this.stacks = W.stacks || [];
  }
  one(o) { const p = this.pool.pop(); if (!p) return; Object.assign(p, { t: 0, vx: 0, vy: 0, vz: 0, rot: R() * 6.28, spin: 0, kind: SMOKE, drag: 1, ...o }); this.live.push(p); }
  // v: the bus; wet: 0 to 1; thin: the phone is short of breath
  update(dt, v, cam, wet, run, thin) {
    if (run && dt > 0) this.born(dt, v, wet, thin); const L = this.live, [P, C, Q] = this.a.map(a => a.array); let n = 0;
    for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; p.t += dt; if (p.t >= p.life) { L[i] = L[L.length - 1]; L.pop(); this.pool.push(p); } }
    for (const p of L) {
      const k = p.t / p.life, d = Math.exp(-p.drag * dt); p.vx = (p.vx - WIND[0] * p.wind) * d + WIND[0] * p.wind; p.vz = (p.vz - WIND[1] * p.wind) * d + WIND[1] * p.wind; p.vy *= p.kind ? 1 : Math.exp(-p.drag * .5 * dt); if (p.kind) { p.vy = Math.max(-1.1, p.vy - 3.2 * dt); p.vx += Math.sin(p.t * 7 + p.seed * 9) * dt * 3; p.vz += Math.cos(p.t * 6 + p.seed * 5) * dt * 3; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.kind && p.y < p.low) { p.y = p.low; p.vx *= .8; p.vz *= .8; p.vy = 0; p.spin *= .9; } p.rot += p.spin * dt;
      const o = n++ * 4; P[o] = p.x; P[o + 1] = p.y; P[o + 2] = p.z; P[o + 3] = p.s0 + (p.s1 - p.s0) * (1 - (1 - k) * (1 - k)); C[o] = p.c[0]; C[o + 1] = p.c[1]; C[o + 2] = p.c[2]; C[o + 3] = p.a * Math.min(1, p.t / p.rise) * (p.kind ? Math.min(1, (1 - k) * 4) : 1 - k); Q[o] = p.rot; Q[o + 1] = p.kind ? .35 + .65 * Math.abs(Math.cos(p.t * 5 + p.seed * 7)) : 1; Q[o + 3] = p.kind;
    }
    this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const a of this.a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
  born(dt, v, wet, thin) {
    const sp = Math.abs(v.v), dry = Math.max(0, 1 - wet * 2), rear = -v.spec.length / 2 + 1, side = k => [v.x + v.fx * rear - v.fz * k, v.z + v.fz * rear + v.fx * k], some = thin ? .45 : 1;
    const loose = v.off || v.road?.c === 'track' || v.road?.c === 'path';
    if (loose && sp > 1.5 && dry > 0) { this.dust += dt * Math.min(1, sp / 9) * 26 * dry * some; while (this.dust > 1) { this.dust--; const [x, z] = side(R() < .5 ? .8 : -.8); this.one({ x: x + R() * .4, y: v.y + .15, z: z + R() * .4, vx: v.fx * v.v * .22 + (R() - .5), vy: .5 + R() * .7, vz: v.fz * v.v * .22 + (R() - .5), wind: .8, drag: 1.6, life: 1.6 + R() * 1.5, rise: .15, s0: .25, s1: 1.1 + R() * .9 + sp * .05, a: (v.off ? .3 : .62) * dry, c: EARTH, spin: (R() - .5) * .8 }); } }
    if (v.thr > .55 && sp < 7 && v.gear) { this.soot += dt * (sp < 2 ? 11 : 5) * some; while (this.soot > 1) { this.soot--; const [x, z] = [v.x - v.fx * (v.spec.length / 2 + .1) + v.fz * .55, v.z - v.fz * (v.spec.length / 2 + .1) - v.fx * .55]; this.one({ x, y: v.y + .34, z, vx: v.fx * (v.v - 1.3) * .6 + (R() - .5) * .3, vy: .25 + R() * .25, vz: v.fz * (v.v - 1.3) * .6 + (R() - .5) * .3, wind: .6, drag: 1.1, life: 1 + R() * .9, rise: .1, s0: .1, s1: .55 + R() * .35, a: .42, c: HAZE, spin: (R() - .5) }); } }
    // leaves lie at the kerb where trees stand
    if (sp > 6 && dry > .5 && !loose && (this.fly += dt * Math.min(1, sp / 14) * 9 * some) > 1) { this.fly = 0; const k = R() < .5 ? 1 : -1, o = k * (1.5 + R() * 2.6), x = v.x + v.fx * (rear - 1) - v.fz * o, z = v.z + v.fz * (rear - 1) + v.fx * o; if (this.shady(x, z)) for (let i = 0; i < 1 + R() * 3; i++) this.one({ kind: LEAF, x: x + R() * .8, y: hillAt(x, z) + .06, z: z + R() * .8, low: hillAt(x, z) + .05, vx: v.fx * v.v * (.25 + R() * .25) - v.fz * k * R() * 1.2, vy: 1.2 + R() * 1.6, vz: v.fz * v.v * (.25 + R() * .25) + v.fx * k * R() * 1.2, wind: .5, drag: 1.1, life: 1.8 + R() * 1.6, rise: .05, s0: .075, s1: .075, a: 1, c: LEAVES[R() * 4 | 0], spin: (R() - .5) * 11, seed: R() }); }
    for (const s of this.stacks) { const d = Math.abs(s.x - v.x) + Math.abs(s.z - v.z); if (d > FAR) continue; s.t = (s.t ?? R()) + dt * 2.3 * some; if (s.t > 1) { s.t = R() * .3; this.one({ x: s.x, y: s.y, z: s.z, vx: (R() - .5) * .2, vy: 1 + R() * .5, vz: (R() - .5) * .2, wind: .9, drag: .5, life: 4 + R() * 2.5, rise: .5, s0: .2, s1: 1.3 + R() * .8, a: .62, c: OVEN, spin: (R() - .5) * .5 }); } }
  }
  shady(x, z) { for (let i = 0; i < 4; i++) { const l = W.trunk.at(x + (i & 1 ? 5 : -5), z + (i & 2 ? 5 : -5)); if (l && l.length) return true; } return false; }
}
// pipes of the kebab shops and bakeries on the roofs above them; W.stacks says where the smoke comes out
export function chimneys(buf, buildingAt) {
  W.stacks = []; const tin = rgb('#a9aeb0'), dark = rgb('#5f6264');
  for (const q of W.shops) { const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), ux = (q.b[0] - q.a[0]) / L, uz = (q.b[1] - q.a[1]) / L, w = L / q.k.length; if (!nearAt(q.a[0], q.a[1])) continue;
    q.k.forEach((k, i) => { if (!COOK.has(W.shopKinds[k])) return; const s = w * (i + .5); for (const o of [-1.1, 1.1]) { const x = q.a[0] + ux * s - uz * o, z = q.a[1] + uz * s + ux * o, b = buildingAt(x, z); if (!b) continue; const y = hillAt(b.x, b.z) + b.h + (b.h < 7 ? .5 : 0); for (const [y0, y1, r, c] of [[y - .6, y + 1.7, .15, tin], [y + 1.62, y + 1.68, .19, dark], [y + 1.9, y + 1.98, .27, dark]]) tube(buf, x, z, y0, y1, r, c); for (let e = 0; e < 3; e++) buf.box(x + Math.cos(e * 2.1) * .14, y + 1.6, y + 1.95, z + Math.sin(e * 2.1) * .14, .012, .012, 0, dark); W.stacks.push({ x, y: y + 2, z }); break; } }); }
}
function tube(b, x, z, y0, y1, r, c) { for (let i = 0; i < 8; i++) { const a = i * .7854, e = a + .7854, p = t => [x + Math.cos(t) * r, z - Math.sin(t) * r], [ax, az] = p(a), [ex, ez] = p(e); b.quad([ax, y0, az], [ex, y0, ez], [ex, y1, ez], [ax, y1, az], c); b.quad([x, y1, z], [x, y1, z], [ax, y1, az], [ex, y1, ez], c); } }
