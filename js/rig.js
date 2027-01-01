// A vehicle in very few orders to the graphics chip. Its many parts (body, seats, doors, wheels, arms, lamps, panes) are copied into one set of
// buffers; every corner remembers its part, and a part that moves has its own matrix in the shader. The parts themselves stay where they are in
// the tree, unseen, so everything else goes on turning a wheel or a door as before.
// Also here: Sheet, many small pictures on one.
import * as T from '../vendor/three.module.min.js';

const S = T.ShaderChunk, MAX = 24, LAMPS = 6;
// part: number of the matrix, number of the lamp (0 none), gloss, inside (gets the light of the ceiling lamps)
S.uv_pars_vertex += `\n#ifdef RIG\nattribute vec4 part; uniform mat4 uRig[${MAX}]; uniform vec3 uLamp[${LAMPS}]; uniform float uDome; varying vec4 vRig;\n#endif`;
S.uv_vertex = `#ifdef RIG\nmat4 rigM=uRig[int(part.x)]; vRig=vec4(uLamp[int(part.y)],part.z/255.); if(part.y<.5) vRig.b=part.w/255.*uDome*(.55+.45*normal.y);\n#endif\n` + S.uv_vertex;
S.morphnormal_vertex += '\n#ifdef RIG\nobjectNormal=mat3(rigM)*objectNormal;\n#endif';
S.morphtarget_vertex += '\n#ifdef RIG\ntransformed=(rigM*vec4(transformed,1.)).xyz;\n#endif';
S.color_pars_fragment += '\n#ifdef RIG\nvarying vec4 vRig; uniform vec3 uDomeC;\n#endif';
S.opaque_fragment = '#ifdef RIG\nif(vRig.r+vRig.g>0.) outgoingLight=diffuseColor.rgb*vRig.rgb; else if(vRig.b>0.) outgoingLight+=diffuseColor.rgb*uDomeC*vRig.b;\n#endif\n' + S.opaque_fragment;   // a lamp shines in its own colour

const root = v => v <= 0 ? 0 : v >= 1 ? 255 : Math.round(Math.sqrt(v) * 255), A = new T.Matrix4(), B = new T.Matrix4(), ZERO = new T.Matrix4().makeScale(0, 0, 0);
const DEFS = { RIG: '', PACKED: '1.' }, still = m => { m.frustumCulled = false; m.matrixAutoUpdate = false; return m; };
const depth = () => { const d = new T.MeshDepthMaterial(); d.colorWrite = false; d.defines = { RIG: '' }; return d; };
export class Rig {
  // top: what belongs to the vehicle; body: the part of it that everything is measured from. A mesh with userData.moves is moved by someone,
  // one with userData.also (a list) changes between several geometries.
  constructor(top, body) {
    const q = { p: [], n: [], c: [], t: [] }, I = { one: [], two: [], cast: [], glass: [] }, moves = this.moves = [], lamps = this.lamps = [null], N = new T.Vector3(), P = new T.Vector3(), glass = []; this.body = body; top.updateMatrixWorld(true); B.copy(body.matrixWorld).invert(); let n = 0;
    const take = (m, geo, bone, to, { lamp = 0, gloss = 0, alpha = 1, back = false, inside = 0, shine = null }) => {
      const g = geo.attributes, M = A, at = n, flip = bone.fixed.determinant() < 0 !== back, k = back ? -1 : 1; M.copy(bone.fixed); const R = new T.Matrix3().getNormalMatrix(M);
      for (let i = 0; i < g.position.count; i++, n++) { P.fromBufferAttribute(g.position, i).applyMatrix4(M); N.fromBufferAttribute(g.normal, i).applyMatrix3(R).normalize(); q.p.push(P.x, P.y, P.z); q.n.push(N.x * 127 * k, N.y * 127 * k, N.z * 127 * k, 0); q.c.push(root(g.color.getX(i)), root(g.color.getY(i)), root(g.color.getZ(i)), alpha * 255); q.t.push(bone.i, lamp, (shine ? shine(g.color.getX(i), g.color.getY(i), g.color.getZ(i)) : gloss) * 255, inside * 255); }
      const X = geo.index.array; for (const l of to) for (let i = 0; i < X.length; i += 3) l.push(at + X[i], at + X[flip ? i + 2 : i + 1], at + X[flip ? i + 1 : i + 2]);
    };
    const own = m => { let o = m; while (o && o !== body && o !== top) { if (o.userData.moves) return true; o = o.parent; } return false; };
    // the matrix of a part that stands still is worked into its corners, for the others only its turning over (a wheel on the left is a mirrored right one)
    const bone = (m, geo) => { if (!own(m)) return { i: 0, fixed: new T.Matrix4().multiplyMatrices(B, m.matrixWorld) }; const s = m.matrixWorld.determinant() < 0 ? new T.Matrix4().makeScale(-1, 1, 1) : new T.Matrix4(); moves.push({ m, geo, s }); return { i: moves.length, fixed: s }; };
    top.traverse(m => {
      const a = m.material; if (!m.isMesh || !a.vertexColors || !a.visible || a.map || m.userData.mirror || a.isShaderMaterial || m.isInstancedMesh) return;
      if (a.transparent) glass.push(m); else {
        let lamp = 0; if (a.isMeshBasicMaterial) { lamp = lamps.length; lamps.push(a); }
        for (const geo of [m.geometry, ...m.userData.also || []]) take(m, geo, bone(m, geo), [a.side === T.DoubleSide ? I.two : I.one, ...m.castShadow ? [I.cast] : []], { lamp, gloss: +(a.defines?.GLOSS || 0), inside: m.userData.inside ? 1 : 0, shine: m.userData.shine });
      } m.layers.mask = 0;
    });
    glass.sort((a, b) => a.renderOrder - b.renderOrder); for (const m of glass) { const a = m.material, o = { gloss: +(a.defines?.GLOSS || 0), alpha: a.opacity }, b = bone(m, m.geometry); if (a.side === T.DoubleSide) take(m, m.geometry, b, [I.glass], { ...o, back: true }); take(m, m.geometry, b, [I.glass], o); }
    const at = { position: new T.BufferAttribute(new Float32Array(q.p), 3), normal: new T.BufferAttribute(Int8Array.from(q.n, Math.round), 4, true), color: new T.BufferAttribute(Uint8Array.from(q.c, Math.round), 4, true), part: new T.BufferAttribute(Uint8Array.from(q.t, Math.round), 4) }, W = n > 65000 ? Uint32Array : Uint16Array;
    const own1 = this.own = { uRig: { value: new Float32Array(MAX * 16) }, uLamp: { value: new Float32Array(LAMPS * 3) }, uDome: { value: 0 }, uDomeC: { value: new T.Color(1, .87, .66) } }, mk = (idx, mat, f) => { const g = new T.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(new T.BufferAttribute(new W(idx), 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, 1.5, 0), 8); mat.own = own1; const m = still(new T.Mesh(g, mat)); m.onBeforeRender = m.onBeforeShadow = r => this.pose(r); f(m); body.add(m); return m; };
    if (moves.length >= MAX || lamps.length > LAMPS) throw Error('rig'); new T.Matrix4().toArray(own1.uRig.value, 0);
    const lam = (d, o) => { const m = new T.MeshLambertMaterial({ vertexColors: true, ...o }); m.defines = { ...DEFS, ...d }; return m; };
    mk(I.one, lam({}), m => { }); mk(I.two, lam({ GLOSS: '(vRig.a+3.*step(.97,vRig.a))' }, { side: T.DoubleSide }), m => m.receiveShadow = true); mk(I.glass, lam({ GLOSS: '(vRig.a+3.*step(.97,vRig.a))' }, { transparent: true, depthWrite: false }), m => m.renderOrder = 61);
    mk(I.cast, new T.MeshBasicMaterial({ side: T.DoubleSide }), m => { m.layers.set(1); m.castShadow = true; m.customDepthMaterial = depth(); m.customDepthMaterial.own = own1; });
    // the picture of distances: everything for the driver, only the large parts for who looks from outside
    this.deep = [I.cast, [...I.one, ...I.two]].map(l => mk(l, Object.assign(depth(), { side: T.DoubleSide, allowOverride: false }), m => m.layers.set(4))); this.within(false); for (const o of [q, I]) for (const k in o) o[k] = null;   // the small functions above would keep them for good
  }
  within(on) { this.deep[0].visible = !on; this.deep[1].visible = on; }
  dome(k, c) { this.own.uDome.value = k; if (c) this.own.uDomeC.value.copy(c); }
  // where the parts are now; once in a picture is enough
  pose(r) {
    const f = r.info.render.frame; if (this.f === f && this.r === r) return; this.f = f; this.r = r; const M = this.own.uRig.value, L = this.own.uLamp.value; B.copy(this.body.matrixWorld).invert();
    this.moves.forEach((q, i) => { let on = q.m.geometry === q.geo; for (let o = q.m; on && o && o !== this.body; o = o.parent) on = o.visible; if (on) A.multiplyMatrices(B, q.m.matrixWorld).multiply(q.s); (on ? A : ZERO).toArray(M, (i + 1) * 16); });
    this.lamps.forEach((a, i) => { if (a) { L[i * 3] = a.color.r; L[i * 3 + 1] = a.color.g; L[i * 3 + 2] = a.color.b; } });
  }
}

// Many small pictures on one sheet, so that all boards that use them are drawn with one order. Each is laid down twice, first a little larger:
// so nothing of its neighbour shows at its edge from far away.
export class Sheet {
  constructor(w, h) { const c = this.c = document.createElement('canvas'); c.width = w; c.height = h; this.g = c.getContext('2d'); this.w = w; this.h = h; this.x = this.y = this.row = 0; this.had = new Map(); const t = this.tex = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; }
  // how high a sheet of this width has to be for these pictures
  static need(list, w, pad = 4) { let x = 0, y = 0, row = 0; for (const i of list) { const W = i.width + 2 * pad; if (x + W > w) { x = 0; y += row; row = 0; } x += W; row = Math.max(row, i.height + 2 * pad); } return y + row; }
  // returns [u0, v0, u1, v1]
  place(img, pad = 4) {
    let r = this.had.get(img); if (r) return r.uv; const w = img.width, h = img.height, W = w + 2 * pad, H = h + 2 * pad; if (this.x + W > this.w) { this.x = 0; this.y += this.row; this.row = 0; } if (this.y + H > this.h) console.warn('sheet is full'); const x = this.x + pad, y = this.y + pad; this.x += W; this.row = Math.max(this.row, H);
    this.had.set(img, r = { x, y, pad, uv: [x / this.w, 1 - (y + h) / this.h, (x + w) / this.w, 1 - y / this.h] }); this.paint(img); return r.uv;
  }
  // after a change of the small picture
  paint(img) { const g = this.g, { x, y, pad: p } = this.had.get(img), w = img.width, h = img.height; g.clearRect(x - p, y - p, w + 2 * p, h + 2 * p); g.drawImage(img, x - p, y - p, w + 2 * p, h + 2 * p); g.clearRect(x, y, w, h); g.drawImage(img, x, y); this.tex.needsUpdate = true; }
  // adds a geometry with this picture to a Buf; both: seen from behind too
  put(b, geo, m, img, both, c = [1, 1, 1]) {
    const [u0, v0, u1, v1] = this.place(img), g = geo.attributes, X = geo.index.array, R = new T.Matrix3().getNormalMatrix(m), p = new T.Vector3(), q = new T.Vector3();
    for (const s of both ? [1, -1] : [1]) { const a = b.p.length / 3; for (let i = 0; i < g.position.count; i++) { p.fromBufferAttribute(g.position, i).applyMatrix4(m); q.fromBufferAttribute(g.normal, i).applyMatrix3(R).normalize(); b.v(p.x, p.y, p.z, q.x * s, q.y * s, q.z * s, u0 + (u1 - u0) * g.uv.getX(i), v0 + (v1 - v0) * g.uv.getY(i), c); } for (let i = 0; i < X.length; i += 3) b.i.push(a + X[i], a + X[s > 0 ? i + 1 : i + 2], a + X[s > 0 ? i + 2 : i + 1]); }
  }
}
