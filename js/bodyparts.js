// Parts of the vehicles' bodies: rounded boxes, wheels, lamps, bumpers, window rubbers. They are laid on the skin of a body (busbody.js).
import * as T from '../vendor/three.module.min.js';
import { Buf, rgb, shade } from './buf.js';
const lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, kept = new Map(), K = '#2c3236';
export const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
// box with soft edges: 108 triangles, smooth light on the edges
export function soft(w, h, d, r, seg = 1) {
  if (seg > 1) return plump(w, h, d, r, seg);
  const key = [w, h, d, r].join(); let g = kept.get(key); if (g) return g; g = new T.BoxGeometry(1, 1, 1, 3, 3, 3); const p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2], v = new T.Vector3(), q = new T.Vector3();
  for (let i = 0; i < p.count; i++) { for (let a = 0; a < 3; a++) { const t = p.getComponent(i, a), H = half[a], R = Math.min(r, H * .98), e = Math.abs(t) > .3 ? H : H - R; v.setComponent(a, Math.sign(t) * e); q.setComponent(a, Math.sign(t) * Math.min(Math.abs(v.getComponent(a)), H - R)); } v.sub(q); const R = v.length(); v.normalize(); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, q.x + v.x * Math.min(r, R), q.y + v.y * Math.min(r, R), q.z + v.z * Math.min(r, R)); }
  kept.set(key, g); return g;
}
// the same box with edges that stay round from near: seg steps in every edge, one long face between them
function plump(w, h, d, r, seg) {
  const key = ['round', w, h, d, r, seg].join(); let g = kept.get(key); if (g) return g; const n = seg * 2 + 1, H = [w / 2, h / 2, d / 2], R = Math.min(r, ...H.map(q => q * .98)); g = new T.BoxGeometry(1, 1, 1, n, n, n); const p = g.attributes.position, N = g.attributes.normal, v = new T.Vector3(), q = new T.Vector3();
  for (let i = 0; i < p.count; i++) { for (let a = 0; a < 3; a++) { const t = Math.round((p.getComponent(i, a) + .5) * n), low = t <= seg, e = low ? -1 : 1, k = (low ? seg - t : t - seg - 1) / seg; q.setComponent(a, e * (H[a] - R)); v.setComponent(a, e * Math.tan(k * Math.PI / 4)); } v.normalize(); N.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, q.x + v.x * R, q.y + v.y * R, q.z + v.z * R); }
  kept.set(key, g); return g;
}
// box with its edges cut off: 44 triangles instead of 108, for the many small parts of a cabin
function cut(w, h, d, r) {
  const key = 'cut' + [w, h, d, r].join(); let g = kept.get(key); if (g) return g; const H = [w / 2, h / 2, d / 2], R = Math.min(r, ...H.map(q => q * .9)), p = [], n = [], i = [], id = {};
  for (let a = 0; a < 3; a++) for (let c = 0; c < 8; c++) { const s = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1]; id[a + ',' + c] = p.length / 3; for (let k = 0; k < 3; k++) { p.push(s[k] * (k === a ? H[k] : H[k] - R)); n.push(k === a ? s[k] : 0); } }
  const P = k => new T.Vector3(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]), tri = (x, y, z) => { const A = P(x), q = P(y).sub(A).cross(P(z).sub(A)); i.push(...(q.dot(A) + q.dot(P(y)) + q.dot(P(z)) > 0 ? [x, y, z] : [x, z, y])); }, four = (x, y, z, w) => { tri(x, y, z); tri(x, z, w); };
  for (let a = 0; a < 3; a++) { const u = 1 << (a + 1) % 3, v = 1 << (a + 2) % 3, e = 1 << a; for (const s of [0, e]) four(...[s, s | u, s | u | v, s | v].map(c => id[a + ',' + c])); const b = (a + 1) % 3, t = (a + 2) % 3; for (const s of [0, 1, 2, 3]) { const c = (s & 1 ? u : 0) | (s & 2 ? v : 0); four(id[b + ',' + c], id[b + ',' + (c | e)], id[t + ',' + (c | e)], id[t + ',' + c]); } }
  for (let c = 0; c < 8; c++) tri(id['0,' + c], id['1,' + c], id['2,' + c]);
  g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(i); kept.set(key, g); return g;
}
export const chip = (b, x, y, z, w, h, d, r, c, rx = 0, ry = 0, rz = 0) => b.geo(cut(w, h, d, r), M(x, y, z, rx, ry, rz), typeof c === 'string' ? rgb(c) : c);
export const pad = (b, x, y, z, w, h, d, r, c, rx = 0, ry = 0, rz = 0, seg = 1) => b.geo(soft(w, h, d, r, seg), M(x, y, z, rx, ry, rz), typeof c === 'string' ? rgb(c) : c);
// one wheel, its face towards +x: tyre, rim, dish with holes, hub and nuts
export function wheel(r, { rim, holes = 8, band, cap }) {
  const b = new Buf(), R = [[-.11, .6], [-.11, .9], [-.09, 1], [.11, 1], [.145, .955], [.152, .84], [.14, .735], [.15, .715], [.15, .675], [.134, .65], [.122, .6], [.12, .52], [.135, .3], [.138, .27], [.136, .2], [.152, .17], [.152, .001]];
  const g = new T.LatheGeometry(R.map(([x, q]) => new T.Vector2(q * r, x)), 22), m = new T.Matrix4().makeRotationZ(-Math.PI / 2), light = rgb(rim), dark = shade(light, .55), tyre = rgb('#1d1f21'), wall = rgb('#26282a'), side = band ? rgb(band) : wall, hub = cap ? rgb(cap) : shade(light, .8);
  b.geo(g, m, (x, y, z) => { const q = Math.hypot(y, z) / r; return q > .97 ? tyre : q > .74 ? (x > .09 && q < .9 ? side : wall) : q > .69 ? light : q > .58 ? dark : q > .28 ? light : q > .19 ? shade(light, .8) : hub; });
  for (let i = 0; i < holes; i++) { const a = i / holes * TAU, o = new T.CircleGeometry(r * .062, 8); o.scale(.75, 1.25, 1); b.geo(o, new T.Matrix4().makeRotationX(a).multiply(M(.129, r * .43, 0, 0, Math.PI / 2, 0)).multiply(M(0, 0, 0)), shade(light, .3)); }
  for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU; b.geo(new T.ConeGeometry(.015, .024, 6, 1, true), M(.15, Math.cos(a) * r * .235, Math.sin(a) * r * .235, 0, 0, -Math.PI / 2), rgb('#73797d')); } return b.build();
}
// Everything below works on a skin k: face 'f' front, 'r' rear, 1 right, -1 left.
const at = (k, face, a, y, lift) => face === 'f' ? [a * (1 + lift), y, k.frontZ(a, y) - lift] : face === 'r' ? [a, y, k.rearZ(a, y) + lift] : [face * (k.row(y)[3] + lift), y, a];
// flat shape with any outline, as a fan around its middle; points [a, y]
export function shape(k, b, face, pts, c, lift = .012, mid = null) { const o = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]), q = at(k, face, ...o, lift), m = mid ? rgb(mid) : rgb(c), e = rgb(c), flip = face === 1 || face === 'f'; for (let i = 0; i < pts.length; i++) { const u = at(k, face, ...pts[i], lift), v = at(k, face, ...pts[(i + 1) % pts.length], lift); flip ? b.quad(q, v, u, u, [m, e, e, e]) : b.quad(q, u, v, v, [m, e, e, e]); } }
// rounded rectangle as points, counter-clockwise
export const round = (x0, x1, y0, y1, r, n = 3) => { const o = []; for (const [cx, cy, a] of [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1], [x0 + r, y0 + r, 2], [x1 - r, y0 + r, 3]]) for (let i = 0; i <= n; i++) { const t = (a + i / n) * Math.PI / 2; o.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return o; };
// ring between two outlines with the same number of points
export function rim(k, b, face, A, B, c, lift = .012, la = lift) {
  // a long upright edge follows the curve of the body in short pieces
  const a = [], d = []; A.forEach((p, i) => { const j = (i + 1) % A.length, n = Math.max(1, Math.ceil(Math.abs(A[j][1] - p[1]) / .2)); for (let t = 0; t < n; t++) { const f = (P, q, u) => [lerp(P[q][0], P[u][0], t / n), lerp(P[q][1], P[u][1], t / n)]; a.push(f(A, i, j)); d.push(f(B, i, j)); } }); A = a; B = d; const e = rgb(c), flip = face === 1 || face === 'f'; for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length, p = at(k, face, ...A[i], la), q = at(k, face, ...A[j], la), u = at(k, face, ...B[j], lift), v = at(k, face, ...B[i], lift); flip ? b.quad(p, q, u, v, e) : b.quad(q, p, v, u, e); } }
// window: rubber with round corners over the straight edge of the glass, and a sliding vent in the upper part
export function pane(k, b, face, x0, x1, y0, y1, slide, c = K, t = .032) {
  const out = round(x0 - .012, x1 + .012, y0 - .012, y1 + .012, .02), inn = round(x0 + t * .6, x1 - t * .6, y0 + t * .6, y1 - t * .6, .075); rim(k, b, face, out, inn, c, .01);
  if (slide) { const y = y1 - (y1 - y0) * .34, m = (x0 + x1) / 2, bar = (a, b0, c0, d) => shape(k, b, face, [[a, c0], [b0, c0], [b0, d], [a, d]], '#22272b', .012); bar(x0 + .02, x1 - .02, y - .012, y + .012); bar(m - .011, m + .011, y, y1 - .02); }
}
// thin dark lines around a door or a flap
export const seam = (k, b, face, x0, x1, y0, y1, c, r = .03, w = .007, lift = .005) => rim(k, b, face, round(x0, x1, y0, y1, r), round(x0 + w, x1 - w, y0 + w, y1 - w, Math.max(.004, r - w)), c, lift);
// any outline with round corners
export function soften(pts, r) { const o = []; pts.forEach((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], t = (q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(.45, r / l); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }, u = t(a), v = t(b); for (const k of [0, .33, .67, 1]) { const m = (1 - k) ** 2, n = 2 * k * (1 - k), e = k * k; o.push([u[0] * m + p[0] * n + v[0] * e, u[1] * m + p[1] * n + v[1] * e]); } }); return o; }
export function frame(k, b, face, pts, w, c, r = .05, lift = .006) { const n = pts.length, x = pts.map(p => p[0]), y = pts.map(p => p[1]), X = (Math.max(...x) + Math.min(...x)) / 2, Y = (Math.max(...y) + Math.min(...y)) / 2, fx = 1 - 2 * w / (Math.max(...x) - Math.min(...x)), fy = 1 - 2 * w / (Math.max(...y) - Math.min(...y)); rim(k, b, face, soften(pts, r), soften(pts.map(p => [X + (p[0] - X) * fx, Y + (p[1] - Y) * fy]), r), c, lift); }
// handle: dark hollow and a grip in front of it
export function handle(k, b, s, z, y, c) { shape(k, b, s, round(z - .085, z + .085, y - .035, y + .03, .025), '#15181a', .006); pad(b, s * (k.row(y)[3] + .02), y + .004, z, .022, .026, .15, .01, c); }
// bumper or rubbing strip that follows the skin round the corners. part: 'f' or 'r'. prof: [[height 0..1, out 0..1]]
export function band(k, b, part, y0, y1, lift, c, prof = [[0, 0], [.1, .8], [.5, 1], [.9, .8], [1, 0]], reach = 99) {
  const col = typeof c === 'function' ? c : (() => { const q = rgb(c); return () => q; })(), lines = prof.map(([t, o]) => { const y = lerp(y0, y1, t), h = k.half(k.row(y)), n = h.length, p = part === 'f' ? h.slice(0, Math.min(reach, 7)) : h.slice(-Math.min(reach, 7)).reverse(); return p.map(([x, z], i) => { const a = p[Math.max(0, i - 1)], d = p[Math.min(p.length - 1, i + 1)]; let tx = d[0] - a[0], tz = d[1] - a[1]; if (i === 0) { tx = 1; tz = 0; } const l = Math.hypot(tx, tz) || 1, f = o * lift * (i === p.length - 1 ? .25 : 1), nx = Math.abs(tz) / l, nz = (part === 'f' ? -1 : 1) * Math.abs(tx) / l; return [x + nx * f, y, z + nz * f]; }); });
  for (let r = 0; r < lines.length - 1; r++) for (let i = 0; i < lines[r].length - 1; i++) { const e = col((prof[r][0] + prof[r + 1][0]) / 2, i), q = [lines[r][i], lines[r][i + 1], lines[r + 1][i + 1], lines[r + 1][i]], m = q.map(([x, y, z]) => [-x, y, z]); if (part === 'f') { b.quad(q[1], q[0], q[3], q[2], e); b.quad(m[0], m[1], m[2], m[3], e); } else { b.quad(q[0], q[1], q[2], q[3], e); b.quad(m[1], m[0], m[3], m[2], e); } }
}
// round lamp: dark bowl, bright ring, reflector; the lens that lights up is drawn by the vehicle
export function bowl(k, b, face, x, y, r, c = '#8d989e') { const C = q => { const o = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; o.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } return o; }; rim(k, b, face, C(r * 1.2), C(r * 1.02), c, .026, .014); rim(k, b, face, C(r * 1.02), C(r * .8), '#2a3135', .016, .026); }
// black printed edge of a windscreen. glass from y0 to y1, x(y) half width
export function frit(k, b, y0, y1, half, c = '#101315', top = .07, low = .05, edge = .045) { const P = (x0, x1, a, d) => { const n = 8; for (let i = 0; i < n; i++) { const s = i / n, t = (i + 1) / n, q = (u, y, f) => at(k, 'f', lerp(x0, x1, u) * (f ? half(y) : 1), y, .007); b.quad(q(t, a, 1), q(s, a, 1), q(s, d, 1), q(t, d, 1), rgb(c)); } }; P(-1, 1, y1 - top, y1 + .012); P(-1, 1, y0 - .012, y0 + low); for (const s of [-1, 1]) { const q = (e, y) => at(k, 'f', s * (half(y) - e), y, .007), w = [q(0, y0), q(edge, y0), q(edge, y1), q(0, y1)]; s > 0 ? b.quad(w[0], w[1], w[2], w[3], rgb(c)) : b.quad(w[1], w[0], w[3], w[2], rgb(c)); } }
// roof unit: soft box, dark slits at the front, two fans on top
export function cooler(b, z, w, l, h, y, c) { pad(b, 0, y + h * .3, z, w, h * 1.4, l, h * .55, c); for (let i = 0; i < 4; i++) pad(b, 0, y + h * (.25 + i * .16), z - l / 2 + .03 + i * .03, w * .7, .012, .06, .005, '#33393d'); for (const s of [-.24, .24]) { b.geo(new T.CylinderGeometry(.16, .17, .02, 18), M(0, y + h + .004, z + s * l + .05), rgb('#3a4145')); b.geo(new T.CylinderGeometry(.05, .05, .03, 10), M(0, y + h + .006, z + s * l + .05), rgb('#6a7378')); } }
