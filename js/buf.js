// Collects triangles for one mesh: position, normal, uv, color.
import * as T from '../vendor/three.module.min.js';
const cache = new Map(), tmp = new T.Color();
export function rgb(hex) { let c = cache.get(hex); if (!c) { tmp.set(hex); cache.set(hex, c = [tmp.r, tmp.g, tmp.b]); } return c; }
export const shade = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
const cross = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
export class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  join(b) { const n = this.p.length / 3; for (const k of ['p', 'n', 'u', 'c']) for (const v of b[k]) this[k].push(v); for (const i of b.i) this.i.push(i + n); return this; }
  // moves everything that is in it
  turn(m) { const e = m.elements, { p, n } = this; for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], a = n[i], b = n[i + 1], c = n[i + 2]; for (let k = 0; k < 3; k++) { p[i + k] = e[k] * x + e[k + 4] * y + e[k + 8] * z + e[k + 12]; n[i + k] = e[k] * a + e[k + 4] * b + e[k + 8] * c; } } return this; }
  get size() { return this.i.length; }
  v(x, y, z, nx, ny, nz, u, v, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  // corners counter-clockwise as seen from the front
  quad(a, b, c, d, col, uv = [0, 0, 1, 0, 1, 1, 0, 1]) {
    let n = cross(a, b, c), l = Math.hypot(...n); if (l < 1e-7) { n = cross(a, c, d); l = Math.hypot(...n); if (l < 1e-7) return; }   // no area: a normal of length 0 becomes a black patch on a phone
    const nx = n[0] / l, ny = n[1] / l, nz = n[2] / l;
    const many = Array.isArray(col[0]), k = [a, b, c, d].map((q, j) => this.v(q[0], q[1], q[2], nx, ny, nz, uv[2 * j], uv[2 * j + 1], many ? col[j] : col));   // one color, or one per corner
    this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  }
  // box with half sizes w, d, turned by angle a (counter-clockwise from east, as in the map data)
  box(x, y0, y1, z, w, d, a, col, bottom) {
    const c = Math.cos(a), s = Math.sin(a), P = (q, y) => [x + c * q[0] - s * q[1], y, z - (s * q[0] + c * q[1])];
    const q = [[-w, -d], [w, -d], [w, d], [-w, d]];
    for (let i = 0; i < 4; i++) { const m = q[i], n = q[(i + 1) % 4]; this.quad(P(m, y0), P(n, y0), P(n, y1), P(m, y1), col); }
    this.quad(...q.map(k => P(k, y1)), col);
    if (bottom) this.quad(...q.map(k => P(k, y0)).reverse(), shade(col, .7));
  }
  // add a three.js geometry; col is a color or a function of position
  geo(g, m, col) {
    g = g.clone().applyMatrix4(m);
    const b = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) this.v(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), 0, 0, typeof col === 'function' ? col(P.getX(i), P.getY(i), P.getZ(i)) : col);
    if (g.index) for (const k of g.index.array) this.i.push(k + b); else for (let i = 0; i < P.count; i++) this.i.push(i + b);
  }
  build() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeBoundingSphere();
    return g;
  }
}
