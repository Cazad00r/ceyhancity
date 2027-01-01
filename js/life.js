// What makes the two neighbourhoods look lived in: painted end walls, tiles at the mosques, chairs in front of the coffee house, crates of oranges,
// dust and leaves at the kerb, the lights of the night with their reflection on a wet street, and cats, pigeons and storks.
import * as T from '../vendor/three.module.min.js';
import { W, nearAt, asphaltAt, buildingAt } from './world.js';
import { Buf, rgb, shade } from './buf.js';
import { OWN } from './herd.js';
import { U } from './look.js';
import { signColor, EDGE } from './textures.js';

const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const at = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(sx, sy, sz));
const FONT = '"Barlow Semi Condensed",Arial,sans-serif', paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const clear = (x, z, r) => { for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (asphaltAt(x + a, z + b) || buildingAt(x + a, z + b)) return false; return true; };

// ---------- paintings on end walls: own pictures and invented names, faded by the sun ----------
const old = (g, w, h, k) => { for (let i = 0; i < 46; i++) { const x = hash(i, k) * w, y = hash(i, k + 9) * h, r = 16 + hash(i, k + 5) * 62, l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, 'rgba(236,226,206,.26)'); l.addColorStop(1, 'rgba(236,226,206,0)'); g.fillStyle = l; g.fillRect(x - r, y - r, 2 * r, 2 * r); } for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(92,74,54,${.03 + hash(i, k + 3) * .06})`; g.fillRect(hash(i, k + 7) * w, 0, 3 + hash(i, 2) * 9, h * (.3 + hash(i, 4) * .7)); } };
const text = (g, s, x, y, size, c, max = 480) => { g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.fillStyle = c; g.fillText(s, x, y, max); };
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
// a tulip as on old tiles
const tulip = (g, x, y, s, c, leaf = '#1f7a6c') => { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = leaf; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 20); g.quadraticCurveTo(4, 60, 0, 96); g.stroke(); g.fillStyle = leaf; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(0, 92); g.quadraticCurveTo(q * 46, 66, q * 34, 20); g.quadraticCurveTo(q * 16, 62, 0, 92); g.fill(); } g.fillStyle = c; g.beginPath(); g.moveTo(0, 30); g.bezierCurveTo(-40, 22, -26, -22, -20, -46); g.quadraticCurveTo(-10, -22, 0, -56); g.quadraticCurveTo(10, -22, 20, -46); g.bezierCurveTo(26, -22, 40, 22, 0, 30); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-8, -4, 4, 18, .1, 0, 7); g.fill(); g.restore(); };
const kilim = (g, x, y, w, h, rows = 3) => { const C = ['#a3262a', '#1f3d5c', '#e2b04a', '#f0e4cc', '#2f6b57']; g.fillStyle = C[0]; g.fillRect(x, y, w, h); const s = h / rows; for (let r = 0; r < rows; r++) { const n = Math.round(w / s), q = w / n; for (let i = 0; i < n; i++) { const cx = x + (i + .5) * q, cy = y + (r + .5) * s; [[.48, C[(r + i) % 2 ? 1 : 4]], [.36, C[3]], [.25, C[2]], [.13, C[0]]].forEach(([k, c]) => { g.fillStyle = c; g.beginPath(); for (let t = 0; t < 4; t++) { const a = t * Math.PI / 2; g.lineTo(cx + Math.cos(a) * q * k, cy + Math.sin(a) * s * k); } g.fill(); }); for (const d of [-1, 1]) { g.fillStyle = C[3]; g.fillRect(cx + d * q * .44 - 3, cy - s * .44, 6, 14); g.fillRect(cx + d * q * .44 - 3, cy + s * .44 - 14, 6, 14); } } } g.fillStyle = C[3]; for (const Y of [y, y + h - 7]) g.fillRect(x, Y, w, 7); };
const MURAL = [
  // the plain of Çukurova: sun, mountains, cotton
  (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#f2c26a'); l.addColorStop(.6, '#f6e2ae'); g.fillStyle = l; g.fillRect(0, 0, w, h); disc(g, 384, 118, 56, '#e8793a'); g.fillStyle = '#6f8fa3'; g.beginPath(); g.moveTo(0, 220); for (const [x, y] of [[90, 130], [150, 176], [236, 104], [330, 190], [420, 150], [512, 214]]) g.lineTo(x, y); g.lineTo(512, 240); g.lineTo(0, 240); g.fill(); g.fillStyle = '#5c8a45'; g.fillRect(0, 226, w, 160); for (let r = 0; r < 5; r++) for (let i = 0; i < 14 - r; i++) { const s = 8 + r * 5, x = (i + .5 + r % 2 * .5) * 512 / (13 - r), y = 246 + r * 29; g.fillStyle = '#35602f'; g.fillRect(x - 2, y, 4, s * 1.5); disc(g, x - s * .4, y, s * .55, '#fbf7ec'); disc(g, x + s * .4, y, s * .55, '#fbf7ec'); disc(g, x, y - s * .4, s * .55, '#fffdf6'); } text(g, 'BEREKETLİ ÇUKUROVA', 256, 60, 46, '#7b3b1e'); },
  // an old lemonade that never existed
  (g, w, h) => { g.fillStyle = '#1f6f66'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f3e3b6'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28); disc(g, 120, 200, 92, '#f3e3b6'); g.fillStyle = '#c4512c'; g.fillRect(100, 150, 40, 120); g.beginPath(); g.moveTo(100, 150); g.quadraticCurveTo(112, 130, 112, 104); g.lineTo(128, 104); g.quadraticCurveTo(128, 130, 140, 150); g.fill(); g.fillStyle = '#e6d29a'; g.fillRect(110, 94, 20, 10); g.fillStyle = '#fff6dc'; g.fillRect(100, 184, 40, 44); text(g, 'LEYLEK', 340, 150, 96, '#f3e3b6', 290); text(g, 'GAZOZU', 340, 240, 84, '#f7b64a', 290); text(g, 'buz gibi, mahallenin gazozu', 340, 306, 30, '#f3e3b6', 300); },
  (g, w, h) => { g.fillStyle = '#efe3c8'; g.fillRect(0, 0, w, h); kilim(g, 22, 22, w - 44, h - 44, 3); },
  // a tile panel with tulips
  (g, w, h) => { g.fillStyle = '#f4f1e4'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d5fa0'; for (const q of [[0, 0, w, 26], [0, h - 26, w, 26], [0, 0, 26, h], [w - 26, 0, 26, h]]) g.fillRect(...q); for (let i = 0; i < 20; i++) { disc(g, 13 + i * 25.6, 13, 6, '#f4f1e4'); disc(g, 13 + i * 25.6, h - 13, 6, '#f4f1e4'); } for (const [x, y, s, c] of [[256, 150, 1.9, '#c8362c'], [120, 190, 1.35, '#1d5fa0'], [392, 190, 1.35, '#1d5fa0'], [190, 250, .9, '#c8362c'], [322, 250, .9, '#c8362c'], [70, 90, .8, '#2b8f8a'], [442, 90, .8, '#2b8f8a']]) tulip(g, x, y, s, c); },
  (g, w, h) => { g.fillStyle = '#f6efdc'; g.fillRect(0, 0, w, h); g.fillStyle = '#2c6b52'; g.fillRect(0, 296, w, 88); for (const [x, y, r] of [[96, 226, 54], [200, 246, 44], [416, 230, 52], [318, 250, 40]]) { disc(g, x, y, r, '#e9831c'); disc(g, x - r * .3, y - r * .35, r * .3, '#f7b65a'); g.fillStyle = '#3c7a35'; g.beginPath(); g.ellipse(x + r * .5, y - r * .95, r * .55, r * .2, -.5, 0, 7); g.fill(); } text(g, 'CEYHAN’A', 256, 88, 76, '#a8361f'); text(g, 'HOŞ GELDİNİZ', 256, 156, 62, '#2c6b52'); text(g, 'suyu bol, gönlü bol', 256, 350, 42, '#f6efdc'); },
  // the summer's pride
  (g, w, h) => { g.fillStyle = '#e9c46a'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f7d43'; g.beginPath(); g.arc(256, 170, 170, 0, Math.PI); g.fill(); g.fillStyle = '#f2ead0'; g.beginPath(); g.arc(256, 170, 148, 0, Math.PI); g.fill(); g.fillStyle = '#cf3b34'; g.beginPath(); g.arc(256, 170, 136, 0, Math.PI); g.fill(); g.fillStyle = '#2a1b18'; for (const [x, y] of [[170, 196], [214, 222], [256, 196], [300, 224], [342, 196], [236, 262], [282, 262], [192, 250], [322, 250]]) { g.beginPath(); g.ellipse(x, y, 5, 9, .2, 0, 7); g.fill(); } text(g, 'KARPUZ ZAMANI', 256, 112, 74, '#7d2a22'); text(g, 'kes, buyur, afiyet olsun', 256, 368, 36, '#7d2a22'); },
].map((f, k) => { let c; return () => c ||= paint(512, 384, (g, w, h) => { f(g, w, h); old(g, w, h, k); }); });
// a band of tiles, 4 m long: stars and crosses as the Seljuks laid them
let band; const tiles = () => band ||= paint(512, 64, (g, w, h) => { g.fillStyle = '#14788a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { const x = 32 + i * 64; for (const [r, c] of [[27, '#f3efe0'], [20, '#1b4f97'], [9, '#e2b04a']]) { g.fillStyle = c; g.beginPath(); for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; g.lineTo(x + Math.cos(a) * r * (k % 2 ? .74 : 1), 32 + Math.sin(a) * r * (k % 2 ? .74 : 1)); } g.fill(); } } g.fillStyle = '#f3efe0'; g.fillRect(0, 0, w, 4); g.fillRect(0, 60, w, 4); });
let cesme; const fountain = () => cesme ||= paint(256, 256, (g, w, h) => { g.fillStyle = '#f4f1e4'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d5fa0'; for (const q of [[0, 0, w, 16], [0, h - 16, w, 16], [0, 0, 16, h], [w - 16, 0, 16, h]]) g.fillRect(...q); tulip(g, 128, 118, 1.4, '#c8362c'); tulip(g, 58, 150, .8, '#1d5fa0'); tulip(g, 198, 150, .8, '#1d5fa0'); });
// leaves and bits of paper that the wind sweeps together
let heap; const litter = () => heap ||= paint(128, 64, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const x = 64 + (hash(i, 71) - .5) * 112 * Math.sqrt(hash(i, 74)), y = 32 + (hash(i, 72) - .5) * 48 * Math.sqrt(hash(i, 75)); g.save(); g.translate(x, y); g.rotate(hash(i, 73) * 6.3); g.fillStyle = ['#a9793a', '#8a6a35', '#b99a4c', '#7f7a3c', '#c0a878'][i % 5]; g.beginPath(); g.ellipse(0, 0, 6.5, 3.4, 0, 0, 7); g.fill(); g.restore(); } });

const WARM = new T.Color('#ffd9a0'), KAHVE = new Set(['CAFE', 'KEBAP', 'DÖNER', 'PASTANE', 'ÇİĞKÖFTE', 'PİZZA']), CRATE = new Set(['MARKET', 'MANAV', 'BÜFE']);
const NEON = { 'CAFE': '#ffb35a', 'KEBAP': '#ff4a3a', 'DÖNER': '#ff7a2c', 'KUAFÖR': '#ff5cc8', 'BERBER': '#58a8ff', 'ÇİĞKÖFTE': '#5cff8a', 'BÜFE': '#ffd84a', 'TELEFON': '#46d8ff', 'SPOR': '#b7ff4a', 'ELEKTRONİK': '#7a8cff', 'PASTANE': '#ff8ab8', 'PİZZA': '#ff6a3c', 'ECZANE': '#3cff7c' };

// before the first picture. solid, fine: triangles of city pieces seen from afar and only from near
export function addLife(city, solid, fine) {
  const lights = city.lights = [], poster = (img, geo, m, near) => city.poster(img, geo, m, { near }), flat = new T.PlaneGeometry(1, 1);
  // ---------- end walls without windows, some with a painting, never the same one twice nearby ----------
  const done = []; for (const b of W.buildings) {
    if (!b.rect || b.site || (b.fl || 0) < 3 || b.k !== 'fill' || !nearAt(b.x, b.z) || hash(b.id, 61) > .4) continue;
    const E = city.fronts(b), e = E.find((q, i) => q.i % 2 && (i > 0 || E.length < 3) && q.L >= 7 && q.d < 34); if (!e) continue; const X = o => [e.p[0] + e.ux * e.L / 2 + e.nx * o, e.p[1] + e.uz * e.L / 2 + e.nz * o];
    if ([1.3, 4, 7].some(o => [-.35, 0, .35].some(u => { const q = X(o); return buildingAt(q[0] + e.ux * e.L * u, q[1] + e.uz * e.L * u); })) || city.shopBy(...X(0), e.L / 2)) continue; b.blind = e.i;
    { const score = MURAL.map((f, k) => done.reduce((s, q) => s + (q.k === k ? 1 / (60 + Math.hypot(q.x - b.x, q.z - b.z)) : 0), hash(b.id, 70 + k) * .004)), k = score.indexOf(Math.min(...score)); done.push({ k, x: b.x, z: b.z }); const w = Math.min(8.4, e.L - 1.3), h = w * .75, top = b.h, y = Math.min(top - h / 2 - .7, 3.2 + h / 2 + hash(b.id, 63) * 1.5), q = X(.09); poster(MURAL[k](), flat, at(q[0], y, q[1], Math.atan2(e.nx, e.nz), w, h), 330); }
  }
  // ---------- bougainvillea climbs up other plain end walls ----------
  const climb = new Buf(); for (const b of W.buildings) {
    if (!b.rect || b.site || b.blind !== undefined || !nearAt(b.x, b.z) || b.k !== 'fill' && b.k !== 'house' || hash(b.id, 65) > .3) continue; const E = city.fronts(b), e = E.find((q, i) => q.i % 2 && (i > 0 || E.length < 3) && q.L >= 5); if (!e) continue;
    const at = (t, o = .1) => [e.p[0] + e.ux * e.L * t + e.nx * o, e.p[1] + e.uz * e.L * t + e.nz * o], r = hash(b.id, 66), w = Math.min(.5, 4.5 / e.L), t = r > .5 ? .02 : .98 - w; if ([.1, .5, .9].some(k => { const q = at(t + w * k, .7); return buildingAt(...q) || asphaltAt(...q); }) || city.shopBy(...at(.5), e.L / 2)) continue; const h = Math.min((b.h || 6) - .6, 3 + r * 2.4); const u = Math.floor(hash(b.id, 68) * 4) / 4; city.strip(climb, at(t), at(t + w), h, 0, EDGE.hang, u, u + .25); city.strip(climb, at(t + w * .1, .24), at(t + w * .8, .24), h * .7, 0, EDGE.hang, u + .25, u);
  }
  // ---------- painted advertisements on the long walls of sheds and halls ----------
  for (const b of W.buildings) {
    if (!b.rect || b.site || b.k !== 'shed' && b.k !== 'industrial' || !nearAt(b.x, b.z) || b.h < 4.4) continue; const E = city.fronts(b).filter(q => q.L >= 13); E.forEach((e, k) => { if (hash(b.id, 67 + k) > .6) return; const h = Math.min(3.4, b.h - 1.5), w = h * 2, t = .25 + hash(b.id, 69 + k) * .5, m = Math.min(e.L - w / 2 - 1, Math.max(w / 2 + 1, e.L * t)), at = (u, o = .12) => [e.p[0] + e.ux * u + e.nx * o, e.p[1] + e.uz * u + e.nz * o]; if (city.shopBy(...at(m), w / 2 + 1) || [3, 9].some(o => buildingAt(...at(m, o)))) return;
      const u = Math.floor(hash(b.id, 71 + k) * 4) / 4 + .002, v = 1 - (EDGE.ads + 1) / 8 + .004, L = at(m - w / 2 * e.g), R = at(m + w / 2 * e.g); climb.quad([L[0], 1, L[1]], [R[0], 1, R[1]], [R[0], 1 + h, R[1]], [L[0], 1 + h, L[1]], [.94, .94, .94], [u, v, u + .246, v, u + .246, v + .117, u, v + .117]); });
  }
  city.add(climb, 'edge', 32, 320);
  // ---------- a band of tiles around public buildings: schools, the health centre ----------
  const ring = (b, E, y) => { const belt = new Buf(); for (const e of E) { const k = Math.max(1, Math.round(e.L / 4)), P = (u, h) => [e.p[0] + e.ux * u + e.nx * .07, h, e.p[1] + e.uz * u + e.nz * .07]; for (let i = 0; i < k; i++) { const a = (e.g > 0 ? i : i + 1) * e.L / k, c = (e.g > 0 ? i + 1 : i) * e.L / k; belt.quad(P(a, y), P(c, y), P(c, y + .55), P(a, y + .55), [1, 1, 1]); } } poster(tiles(), belt.build(), at(0, 0, 0), 260); };
  for (const b of W.buildings) if (b.site && !b.blind && nearAt(b.x, b.z) && b.h > 5) ring(b, city.fronts(b).filter(e => e.L > 3), b.h - .72);
  // ---------- mosques: a band of tiles under the roof, a fountain at the wall, lights around the balcony of the minaret ----------
  for (const b of W.buildings) if (b.k === 'mosque' && nearAt(b.x, b.z)) {
    { let m = 1e9; b.p.forEach((p, i) => { const q = b.p[(i + 1) % b.p.length], L = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; m = Math.min(m, Math.abs((q[0] - p[0]) * (b.z - p[1]) - (q[1] - p[1]) * (b.x - p[0])) / L || 1e9); }); b.tall = 20 + Math.min(12, Math.max(2.5, Math.min(m * .85, 11)) * 1.4); }   // as city.js builds the minaret
    const E = city.fronts(b); ring(b, E, b.h - 1);
    const e = E[0]; if (e) for (const u of [.22, .78]) { const s = e.L * u, x = e.p[0] + e.ux * s, z = e.p[1] + e.uz * s, P = o => [x + e.nx * o, z + e.nz * o]; if (!clear(...P(1.4), .5)) continue; const m = P(.2), t = P(.75), q = P(.42), marble = rgb('#e9e4d8'); solid.box(m[0], 0, 2.5, m[1], 1.15, .2, e.a, marble); solid.box(m[0], 2.5, 2.68, m[1], 1.3, .3, e.a, rgb('#cfc8b8')); solid.box(t[0], 0, .55, t[1], .8, .34, e.a, marble); fine.box(t[0], .55, .56, t[1], .66, .24, e.a, rgb('#6fa7b4')); const k = P(.5); fine.box(k[0], .98, 1.05, k[1], .05, .12, e.a, rgb('#c9a24a')); poster(fountain(), flat, at(q[0], 1.62, q[1], Math.atan2(e.nx, e.nz), 1.7, 1.5), 200); W.post.add(t[0] - 3, t[1] - 3, t[0] + 3, t[1] + 3, [t[0], t[1], .8]); break; }
    const two = b.name.startsWith('Çifte') ? 2 : 1, top = []; for (let i = 0; i < two; i++) { const p = b.p[i], x = p[0] + (b.x - p[0]) * .1, z = p[1] + (b.z - p[1]) * .1; for (const [y, r] of [[b.tall * .74 + .7, 1.85], [b.tall, 1.2]]) for (let k = 0; k < 14; k++) lights.push([1, x + Math.cos(k * .4488) * r, y, z + Math.sin(k * .4488) * r, 0, 1, 1, '#ffe2a0']); top.push([x, z]); }
    if (two > 1) for (let k = 1; k < 24; k++) { const t = k / 24; lights.push([1, top[0][0] + (top[1][0] - top[0][0]) * t, b.tall * .74 - 3 * (1 - (2 * t - 1) ** 2), top[0][1] + (top[1][1] - top[0][1]) * t, 0, 1.2, 1.2, '#ffe2a0']); }
  }
  // ---------- in front of the shops ----------
  const wood = rgb('#9a6a3e'), wicker = rgb('#c79a5c'), cloth = ['#b8342c', '#2f6b57', '#1f4f7c'].map(rgb), fruit = ['#ee8a1c', '#ee8a1c', '#cf3a2c', '#7da33c', '#e9c63c'].map(rgb);
  for (const q of W.shops) {
    const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), ux = (q.b[0] - q.a[0]) / L, uz = (q.b[1] - q.a[1]) / L, nx = -uz, nz = ux, w = L / q.k.length, a = Math.atan2(-uz, ux), ry = Math.atan2(nx, nz);
    if (!nearAt(q.a[0], q.a[1])) continue; q.k.forEach((k, i) => {
      const kind = W.shopKinds[k], P = (t, o) => [q.a[0] + ux * w * (i + t) + nx * o, q.a[1] + uz * w * (i + t) + nz * o], c = P(.5, .44), h = hash(q.a[0] * 10 + i, q.a[1] * 10), box = (t, o, y0, y1, hw, hd, col) => { const p = P(t, o); fine.box(p[0], y0, y1, p[1], hw, hd, a, col); };
      if (kind !== 'KEPENK' && kind !== 'GARAJ') lights.push([3, c[0], 0, c[1], ry, w * .94, 1, '#' + new T.Color(signColor(kind)).lerp(WARM, .5).getHexString()]);
      if (NEON[kind] && h < .7) for (const y of [2.72, 3.58]) { const p = P(.5, .47); lights.push([5, p[0], y, p[1], ry, w * .94, 1, NEON[kind]]); } if (kind === 'ECZANE') for (const r of [0, Math.PI]) { const p = P(.08, 1); lights.push([6, p[0] + Math.sin(a) * 0, 3.2, p[1], ry + Math.PI / 2 + r, 1, 1, '#35ff78']); }
      if (w < 3 || ![.15, .5, .85].every(t => clear(...P(t, 1.5), .35)) || asphaltAt(...P(.5, 2.9))) return;   // people still have to pass
      const post = (t, o, r) => { const p = P(t, o); W.post.add(p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3, [p[0], p[1], r]); };
      if (KAHVE.has(kind)) for (const t of w > 4.4 ? [.24, .76] : [.3]) {   // small tables, low stools with woven seats, glasses of tea
        const k2 = cloth[Math.floor(h * 30 + t * 4) % 3]; box(t, 1, .62, .66, .34, .34, k2); box(t, 1, 0, .62, .03, .03, wood); for (const [u, o] of [[-.62, 0], [.62, 0], [0, .52]]) { box(t + u / w, 1 + o * .9, .36, .42, .17, .17, wicker); box(t + u / w, 1 + o * .9, 0, .36, .13, .13, shade(wood, .7)); } for (const u of [-.13, .14]) { box(t + u / w, 1 + u, .665, .675, .06, .06, rgb('#f2efe6')); box(t + u / w, 1 + u, .675, .76, .024, .024, rgb('#a8431c')); } post(t, 1, .62);
      } else if (CRATE.has(kind)) { const m = Math.min(4, Math.floor((w * .5 - .6) / .56)); for (let j = 0; j < m; j++) { const t = .08 + (j * .58 + .3) / w, f = fruit[Math.floor(h * 7 + j) % 5]; box(t, .72, 0, .42, .26, .2, shade(wood, .8)); box(t, .72, .42, .62, .27, .24, wicker); for (const [u, o, y] of [[-.13, -.1, .05], [.13, -.1, .06], [0, .03, .09], [-.14, .13, .04], [.13, .13, .05]]) { const p = P(t + u / w, .72 + o); fine.geo(new T.OctahedronGeometry(.085), at(p[0], .6 + y, p[1]), f); } } if (m) post(.08 + m * .29 / w, .72, .55); }
      else if (kind === 'BERBER' || kind === 'KUAFÖR') { const p = P(.06, .42); for (let j = 0; j < 9; j++) fine.geo(new T.CylinderGeometry(.075, .075, .09, 7, 1, true), at(p[0], 1.35 + j * .09, p[1]), rgb(['#d23b34', '#f3f1ea', '#2f5fa8'][j % 3])); }
      else if (kind === 'ÇEYİZ' || kind === 'GİYİM') { box(.3, .9, 1.42, 1.46, .62, .02, rgb('#8d9497')); for (const u of [-.6, .6]) box(.3 + u / w, .9, 0, 1.44, .02, .02, rgb('#8d9497')); for (let j = 0; j < 7; j++) box(.3 + (-.5 + j * .165) / w, .9, .62 + j % 2 * .12, 1.41, .025, .2, rgb(['#c8473b', '#e7c75a', '#3f7f6a', '#f0eadb', '#7b3f78', '#3f6fa5', '#d98a5a'][(j + Math.floor(h * 9)) % 7])); post(.3, .9, .6); }
    });
  }
  // the tea gardens have coloured bulbs on their strings
  const GAY = ['#ff6a4a', '#ffd05a', '#6aff9a', '#6ab4ff', '#fff0d0']; for (const t of W.things) if (t.k === 'cafe') { const c = Math.cos(t.a), s = Math.sin(t.a); for (let k = 0; k < 18; k++) { const u = -8 + k * .94, y = 3.3 - .7 * (1 - (u / 8.4) ** 2); lights.push([1, t.x + c * u, y, t.z - s * u, 0, 1, 1, GAY[k % 5]]); } }
  // ---------- kerb: leaves, and stains where engines stood ----------
  const stain = new Buf(); let run = 0; for (const q of W.kerbs) for (let i = 1; i < q.length; i++) {
    const [ax, az] = q[i - 1], [bx, bz] = q[i], L = Math.hypot(bx - ax, bz - az); run += L; if (L < 2.5 || run < 26) continue; const h = hash(ax * 10, az * 10); run = h * 9; if (!nearAt(ax, az)) continue; const ux = (bx - ax) / L, uz = (bz - az) / L, mx = (ax + bx) / 2, mz = (az + bz) / 2, g = asphaltAt(mx - uz * .8, mz + ux * .8) ? 1 : -1, P = o => [mx - uz * o * g, mz + ux * o * g];
    if (!asphaltAt(...P(.5))) continue; if (h < .6) { const p = P(.3); poster(litter(), flat, at(p[0], .025, p[1], Math.atan2(-uz, ux), 1.3 + h, .5, 1, -Math.PI / 2), 60); }
    if (h > .4) { const p = P(1.9 + h * .6), r = .35 + h * .4, D = [.66, .64, .62], O = [1, 1, 1]; for (let k = 0; k < 7; k++) { const a = k * .8976, b = a + .8976, R = j => r * (1 + .35 * Math.sin(j * 2 + h * 9)), A = [p[0] + Math.cos(a) * R(a) * 1.5, .02, p[1] + Math.sin(a) * R(a)], B = [p[0] + Math.cos(b) * R(b) * 1.5, .02, p[1] + Math.sin(b) * R(b)]; stain.quad([p[0], .02, p[1]], B, A, [p[0], .02, p[1]], [D, O, O, D]); } }
  }
  city.add(stain, 'ao', 33, 90);
}

// ---------- lights of the night: models of one herd, drawn on top of the picture (they only add light) ----------
// what lies below the street is the mirror picture: the ground never hides it (it leaves no depth), and it is only there when the street is wet (LAMPS in herd.js)
export const LAMP = { ball: 0, dot: 1, streak: 2, sheet: 3, halo: 4, tube: 5, cross: 6 };
export function lampKinds() {
  const mk = f => { const b = new Buf(); f(b); return b.build(); }, G = k => [k, k, k], both = (b, p, q, r, s, c) => { b.quad(p, q, r, s, c); };
  // a strip that turns to the eye (z 100 marks it), bright in the middle, broken by the ripples of the water
  const strip = (b, w, rows) => { for (let i = 1; i < rows.length; i++) { const [y0, k0] = rows[i - 1], [y1, k1] = rows[i]; for (const g of [-1, 1]) for (const [r0, r1, f0, f1] of [[0, .35, 1, .42], [.35, 1, .42, 0]]) b.quad([g * w * r0, y0, 100], [g * w * r1, y0, 100], [g * w * r1, y1, 100], [g * w * r0, y1, 100], [G(k0 * f0), G(k0 * f1), G(k1 * f1), G(k1 * f0)]); } };
  return [
    mk(b => b.geo(new T.SphereGeometry(.16, 8, 6), at(0, 0, 0), G(1))), mk(b => b.geo(new T.OctahedronGeometry(.07), at(0, 0, 0), G(.8))),
    mk(b => strip(b, .62, [[-1.9, 0], [-1.45, .012], [-1.12, .034], [-.98, .05], [-.84, .024], [-.66, .026], [-.5, .009], [-.3, .008], [-.1, 0]])),
    mk(b => { const r = [[-5.6, 0], [-3.9, .02], [-3.15, .055], [-2.7, .03], [-1.4, .042], [-.1, .03]]; const X = [[-.56, 0], [-.3, .5], [0, .36], [.3, .5], [.56, 0]]; for (let i = 1; i < r.length; i++) for (let k = 1; k < 5; k++) { const [x0, f0] = X[k - 1], [x1, f1] = X[k], [y0, k0] = r[i - 1], [y1, k1] = r[i]; b.quad([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0], [G(k0 * f0), G(k0 * f1), G(k1 * f1), G(k1 * f0)]); } }),
    mk(b => { const R = [[0, .2], [.16, .1], [.42, .034], [1, 0]]; for (let i = 1; i < 4; i++) for (let k = 0; k < 10; k++) { const a = k * .6283, c = a + .6283, P = (r, q) => [Math.cos(q) * r, 100 + Math.sin(q) * r, 0], [r0, k0] = R[i - 1], [r1, k1] = R[i]; b.quad(P(r0, a), P(r1, a), P(r1, c), P(r0, c), [G(k0), G(k1), G(k1), G(k0)]); } }),
    mk(b => b.quad([-.5, -.035, 0], [.5, -.035, 0], [.5, .035, 0], [-.5, .035, 0], G(.55))),
    mk(b => { for (const [w, h] of [[.3, .1], [.1, .3]]) b.quad([-w, -h, 0], [w, -h, 0], [w, h, 0], [-w, h, 0], G(.3)); }),
  ];
}

// ---------- animals: kinds of the herd of cars (city.js parked), so they cost no order of their own ----------
const fur = (c, f = 1) => shade(rgb(c), f).map(v => v + OWN), body = f => { const b = new Buf(); f(b, (x, y, z, sx, sy, sz, c, rx = 0) => b.geo(new T.SphereGeometry(1, 7, 5), at(x, y, z, 0, sx, sy, sz, rx), c), (p, q, r, c) => { const a = new T.Vector3(...p), d = new T.Vector3(...q).sub(a), L = d.length(); b.geo(new T.CylinderGeometry(r * .7, r, L, 5, 1, true), new T.Matrix4().compose(a.addScaledVector(d, .5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), new T.Vector3(1, 1, 1)), c); }); return b.build(); };
const COAT = [1, 1, 1], PINK = fur('#c98a80'), EYE = fur('#1c1a16'), LIGHT = fur('#efe6d8');
const head = (b, ball, x, y, z) => { ball(x, y, z, .062, .056, .06, COAT); ball(x, y - .018, z - .05, .03, .022, .022, LIGHT); for (const s of [-1, 1]) { b.geo(new T.ConeGeometry(.024, .05, 4), at(x + s * .036, y + .062, z + .006), COAT); b.geo(new T.OctahedronGeometry(.009), at(x + s * .024, y + .012, z - .057), EYE); } };
const cat = step => body((b, ball, rod) => { ball(0, .205, 0, .068, .072, .18, COAT); ball(0, .165, -.02, .045, .05, .12, LIGHT); head(b, ball, 0, .285, -.205); for (const [x, z, k] of [[-.035, -.12, 1], [.035, -.12, -1], [-.035, .12, -1], [.035, .12, 1]]) rod([x, 0, z + k * step * .06], [x, .18, z], .019, COAT); rod([0, .23, .17], [0, .33, .28], .017, COAT); rod([0, .33, .28], [0, .44, .27], .013, COAT); });
const wing = (b, s, up, w, l, c, tip) => { const A = [s * .04, .1, -.05], B = [s * .04, .1, .07], M1 = [s * w * .55, .1 + up * .6, -.06], M2 = [s * w * .55, .1 + up * .6, l * .7], E1 = [s * w, .1 + up, .02], E2 = [s * w * .95, .1 + up, l * .55]; for (const [p, q, r, t, k] of [[A, M1, M2, B, c], [M1, E1, E2, M2, tip]]) { b.quad(p, q, r, t, k); b.quad(t, r, q, p, k); } };
const bird = (b, ball, up) => { const g = fur('#8d98a2'), d = fur('#4d5961'); ball(0, .1, 0, .05, .05, .1, g, .2); ball(0, .165, -.085, .028, .03, .032, fur('#4f7068')); b.geo(new T.ConeGeometry(.008, .03, 4), at(0, .162, -.125, 0, 1, 1, 1, -1.57), EYE); b.quad([-.03, .1, .07], [.03, .1, .07], [.04, .085, .18], [-.04, .085, .18], d); b.quad([-.04, .085, .18], [.04, .085, .18], [.03, .1, .07], [-.03, .1, .07], d); if (up === null) for (const s of [-1, 1]) { ball(s * .042, .112, .02, .018, .036, .09, d); b.quad([s * .02 - .005, 0, 0], [s * .02 + .005, 0, 0], [s * .02 + .005, .06, 0], [s * .02 - .005, .06, 0], PINK); } else for (const s of [-1, 1]) wing(b, s, up, .3, .13, g, d); };
export const ANIMAL = [
  () => body((b, ball, rod) => { ball(0, .15, .03, .078, .15, .085, COAT, .25); ball(0, .07, .08, .088, .07, .1, COAT); ball(0, .17, -.045, .045, .09, .04, LIGHT); head(b, ball, 0, .335, -.045); for (const s of [-1, 1]) rod([s * .03, 0, -.07], [s * .03, .17, -.04], .02, COAT); rod([0, .03, .16], [.12, .02, .12], .018, COAT); rod([.12, .02, .12], [.14, .02, -.02], .014, COAT); }),
  () => cat(1), () => cat(-1),
  () => body((b, ball, rod) => { ball(0, .075, .02, .085, .075, .17, COAT); head(b, ball, 0, .15, -.15); rod([0, .03, .18], [.11, .03, .1], .018, COAT); rod([.11, .03, .1], [.115, .03, -.05], .014, COAT); }),
  () => body((b, ball) => bird(b, ball, null)), () => body((b, ball) => bird(b, ball, .17)), () => body((b, ball) => bird(b, ball, -.1)),
  () => body((b, ball, rod) => { const w = fur('#f4f2ea'), k = fur('#1d1f22'), r = fur('#d8452c'); ball(0, .1, 0, .13, .12, .34, w); rod([0, .14, -.28], [0, .2, -.66], .05, w); ball(0, .21, -.68, .055, .05, .07, w); rod([0, .2, -.72], [0, .17, -.98], .022, r); for (const s of [-1, 1]) { wing(b, s, .1, 1.05, .6, w, k); rod([s * .04, .06, .3], [s * .04, .05, .78], .014, r); } }),
];
const SIT = 0, WALK = 1, LOAF = 3, PIGEON = 4, FLAP = 5, STORK = 7, COATS = ['#d98a3c', '#3a3532', '#8d8a84', '#f0ebe0', '#b89468', '#5f5a55'].map(c => new T.Color(c)), M = new T.Matrix4(), M2 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(0, 0, 0, 'YXZ'), V = new T.Vector3(), K = new T.Vector3(), ONE = new T.Color(1, 1, 1);
export class Animals {
  constructor(base) {
    this.base = base; this.cats = []; this.flocks = []; this.t = 0;
    for (const q of W.shops) { const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), h = hash(q.a[0] * 10, q.a[1] * 10 + 7), ux = (q.b[0] - q.a[0]) / L, uz = (q.b[1] - q.a[1]) / L, P = (s, o) => [q.a[0] + ux * s - uz * o, q.a[1] + uz * s + ux * o]; if (h > .5) continue; const a = P(.6, 1.9), b = P(Math.min(L - .6, 7), 1.9); if (clear(...a, .7) && clear(...b, .7)) this.cats.push({ x: a[0], z: a[1], dx: b[0] - a[0], dz: b[1] - a[1], y: .02, h, walk: true }); }
    W.yards.forEach((y, i) => { const h = hash(i, 91); if (h > .22 || y.p.length < 4) return; const a = y.p[0], b = y.p[1], t = .3 + h; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 3) this.cats.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: b[0] - a[0], dz: b[1] - a[1], y: (y.big ? .45 : .95) + .07, h: h * 4.5 }); });
    const spot = (x, z) => { for (let k = 0; k < 24; k++) { const a = k * 2.4, r = 2 + k * .55, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (clear(X, Z, 2.1) && clear(X + 1.4, Z + 1.4, 1)) { this.flocks.push({ x: X, z: Z, fly: -1, h: hash(X * 10, Z * 10) }); return; } } };
    for (const b of W.buildings) if (b.k === 'mosque' && nearAt(b.x, b.z)) spot(b.p[0][0], b.p[0][1]); for (const q of W.boards) if (q.k === 'park') spot(q.x, q.z); for (const t of W.things) if (t.k !== 'crossing') spot(t.x, t.z); W.posts.forEach((q, i) => { if (q.k === 'bench' && i % 2) spot(q.x, q.z); });
  }
  put(herd, k, x, y, z, yaw, pitch, roll, s, c, cast) { M.compose(V.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll)), K.setScalar(s)); const id = herd.put(this.base + k, M.elements, cast); if (id >= 0) herd.extra(id, 3, c.r, c.g, c.b, 1); }
  // between begin and finish of the herds. bus: where it is, how fast, and its horn
  update(herd, spots, eye, bus) {
    const t = U.uTime.value, dt = Math.min(.1, Math.max(0, t - this.t)); this.t = t; if (!bus) return; const R = 46 * 46, rain = U.uRain.value > .3;
    for (const c of this.cats) {
      const d = (c.x - eye.x) ** 2 + (c.z - eye.z) ** 2; if (d > R || rain && c.h > .25) continue; const coat = COATS[Math.floor(c.h * 97) % 6], yaw = Math.atan2(-c.dx, -c.dz); let x = c.x, z = c.z, a = yaw + 1.57 * (c.h * 40 % 2 > 1 ? 1 : -1), k = c.h * 23 % 1 > .5 ? SIT : LOAF;
      if (k === LOAF) a = yaw; if (c.walk) { const L = Math.hypot(c.dx, c.dz), go = L / .55, rest = 9 + c.h * 22, T2 = 2 * (go + rest), u = (t + c.h * 900) % T2, there = u < go ? u / go : u < go + rest ? 1 : u < 2 * go + rest ? 1 - (u - go - rest) / go : 0, moves = u < go || u >= go + rest && u < 2 * go + rest; x += c.dx * there; z += c.dz * there; if (moves) { k = WALK + (Math.floor(t * 5.5 + c.h * 9) & 1); a = u < go ? yaw : yaw + Math.PI; } else { k = SIT; const w = u < go + rest ? u - go : u - 2 * go - rest; a = (u < go + rest ? yaw : yaw + Math.PI) + Math.min(1, w * 2) * 1.3; } }
      this.put(herd, k, x, c.y, z, a, 0, 0, 1.12, coat, 1); if (c.y < .1) spots.put(0, M2.makeScale(.17, 1, .24).setPosition(x, .03, z).elements);
    }
    for (const f of this.flocks) {
      const d = (f.x - eye.x) ** 2 + (f.z - eye.z) ** 2; if (d > 70 * 70) { f.fly = -1; continue; } const b = Math.hypot(f.x - bus.x, f.z - bus.z); if (f.fly < 0 && (b < 12 && Math.abs(bus.v) > 1.5 || bus.horn && b < 30)) f.fly = 0; if (f.fly >= 0) { f.fly += dt; if (f.fly > 11) f.fly = b < 9 ? 5 : -1; }
      for (let i = 0; i < 8; i++) {
        const h = hash(i, f.h * 1e4), g = hash(i + 50, f.h * 1e4), a0 = i * .785 + h, r0 = .5 + g * 1.5, X = f.x + Math.cos(a0) * r0, Z = f.z + Math.sin(a0) * r0;
        if (f.fly < 0) { if (d > R) continue; const w = t * .5 + h * 20, n = Math.floor(w), q = Math.min(1, (w - n) * 3), e = j => (hash(i * 31 + j, 5) - .5) * .8, y0 = hash(i + n * 7, 3) * 6.28, peck = hash(i + n, 9) > .45 ? Math.max(0, Math.sin(t * 9 + h * 9)) * .7 : 0; this.put(herd, PIGEON, X + e(n) + (e(n + 1) - e(n)) * q, .02, Z + e(n + 9) + (e(n + 10) - e(n + 9)) * q, y0, -peck, 0, 1.15, ONE, 1); continue; }
        const late = h * .35, u = Math.max(0, Math.min(1, (f.fly - late) / 10.4)), up = Math.sin(Math.PI * Math.min(1, u * 1.02)) ** .6, a = a0 + u * 12.57, r = r0 + up * (7 + g * 5), x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r, y = .05 + up * (6.5 + h * 3.5); this.put(herd, u >= 1 ? PIGEON : FLAP + (Math.floor(t * 15 + i * .37) & 1), x, y, z, -a - Math.PI, up < .9 && u < .5 ? .35 : 0, -.35, 1.15, ONE, 0);
      }
    }
    // storks sail in the warm air over the houses
    if (!rain && U.uNight.value < .5) for (let i = 0; i < 3; i++) { const a = t * .09 + i * 2.2, r = 30 + i * 9, cx = Math.round(eye.x / 320) * 320 + 40, cz = Math.round(eye.z / 320) * 320 - 30; this.put(herd, STORK, cx + Math.cos(a) * r, 44 + i * 6 + Math.sin(t * .2 + i) * 2, cz + Math.sin(a) * r, -a - Math.PI, 0, -.3, 1.25, ONE, 0); }
  }
}
