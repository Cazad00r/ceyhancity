// Collects triangles for one mesh: position, normal, uv, color.
import * as T from '../vendor/three.module.min.js';
const cache = new Map(), tmp = new T.Color();
export function rgb(hex) { let c = cache.get(hex); if (!c) { tmp.set(hex); cache.set(hex, c = [tmp.r, tmp.g, tmp.b]); } return c; }
export const shade = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
const UV = [0, 0, 1, 0, 1, 1, 0, 1], turned = new T.Matrix3();
const cross = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
export class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  join(b) { const n = this.p.length / 3; for (const k of ['p', 'n', 'u', 'c']) for (const v of b[k]) this[k].push(v); for (const i of b.i) this.i.push(i + n); return this; }
  // moves everything that is in it
  turn(m) { const e = m.elements, { p, n } = this; for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], a = n[i], b = n[i + 1], c = n[i + 2]; for (let k = 0; k < 3; k++) { p[i + k] = e[k] * x + e[k + 4] * y + e[k + 8] * z + e[k + 12]; n[i + k] = e[k] * a + e[k + 4] * b + e[k + 8] * c; } } return this; }
  get size() { return this.i.length; }
  v(x, y, z, nx, ny, nz, u, v, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  // corners counter-clockwise as seen from the front
  quad(a, b, c, d, col, uv = UV) {
    let vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z);
    if (l < 1e-7) { ux = vx; uy = vy; uz = vz; vx = d[0] - a[0]; vy = d[1] - a[1]; vz = d[2] - a[2]; x = uy * vz - uz * vy; y = uz * vx - ux * vz; z = ux * vy - uy * vx; l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-7) return; }   // no area: a normal of length 0 becomes a black patch on a phone
    x /= l; y /= l; z /= l; const many = Array.isArray(col[0]), k = this.p.length / 3, I = this.i;   // one color, or one per corner
    this.v(a[0], a[1], a[2], x, y, z, uv[0], uv[1], many ? col[0] : col); this.v(b[0], b[1], b[2], x, y, z, uv[2], uv[3], many ? col[1] : col); this.v(c[0], c[1], c[2], x, y, z, uv[4], uv[5], many ? col[2] : col); this.v(d[0], d[1], d[2], x, y, z, uv[6], uv[7], many ? col[3] : col);
    I.push(k, k + 1, k + 2, k, k + 2, k + 3);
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
    const b = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal, e = m.elements, r = turned.getNormalMatrix(m).elements, f = typeof col === 'function', I = this.i;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), b = N.getY(i), c = N.getZ(i), X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14], A = r[0] * a + r[3] * b + r[6] * c, B = r[1] * a + r[4] * b + r[7] * c, C = r[2] * a + r[5] * b + r[8] * c, l = Math.sqrt(A * A + B * B + C * C) || 1;
      this.v(X, Y, Z, A / l, B / l, C / l, 0, 0, f ? col(X, Y, Z) : col);
    }
    if (g.index) for (const k of g.index.array) I.push(k + b); else for (let i = 0; i < P.count; i++) I.push(i + b);
  }
  build() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeBoundingSphere();
    return g;
  }
}
