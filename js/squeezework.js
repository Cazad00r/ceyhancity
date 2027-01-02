// A core of its own that packs pictures into the phone's own format: a quarter of the memory, the same look. squeeze.js sends the pictures.
// In: { id, pic: ImageBitmap or { data, width, height, depth }, kind: 'astc' | 'bc7', flip }. Out: { id, mips: [{ data, width, height }] }.
// Every 4 x 4 points become 16 bytes: two colours and for each point how far it lies between them (10 steps in ASTC, 16 in BC7).
const LIN = new Float32Array(256).map((_, i) => { const v = i / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }), BACK = new Uint8Array(4097).map((_, i) => { const v = i / 4096; return Math.round((v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055) * 255); });
// half the size: the mean of the light, as the chip does it
function half(a, w, h) {
  const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), o = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const x0 = x * 2, x1 = Math.min(w - 1, x0 + 1), y0 = y * 2 * w, y1 = Math.min(h - 1, y * 2 + 1) * w, p = (y0 + x0) * 4, q = (y0 + x1) * 4, r = (y1 + x0) * 4, s = (y1 + x1) * 4, k = (y * W + x) * 4; for (let c = 0; c < 3; c++) o[k + c] = BACK[(LIN[a[p + c]] + LIN[a[q + c]] + LIN[a[r + c]] + LIN[a[s + c]]) * 1024 + .5 | 0]; o[k + 3] = (a[p + 3] + a[q + 3] + a[r + 3] + a[s + 3] + 2) >> 2; }
  return [o, W, H];
}
const P = new Float32Array(64), E = new Float32Array(8), I = new Uint8Array(16), Q = new Int32Array(8), lo = E.subarray(0, 4), hi = E.subarray(4, 8);
// the line through the colours of a block; false when they are all the same
function line(n) {
  let m0 = 0, m1 = 0, m2 = 0, m3 = 0, k = 0; for (let i = 0; i < 64; i += 4) { m0 += P[i]; m1 += P[i + 1]; m2 += P[i + 2]; m3 += P[i + 3]; } m0 /= 16; m1 /= 16; m2 /= 16; m3 /= 16;
  let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0, q = 0, r = 0; for (let i = 0; i < 64; i += 4) { const x = P[i] - m0, y = P[i + 1] - m1, z = P[i + 2] - m2, w = P[i + 3] - m3; a += x * x; b += x * y; c += x * z; d += x * w; e += y * y; f += y * z; g += y * w; h += z * z; q += z * w; r += w * w; }
  if (a + e + h + r < .5) { lo[0] = hi[0] = m0; lo[1] = hi[1] = m1; lo[2] = hi[2] = m2; lo[3] = hi[3] = m3; return false; }
  let x, y, z, w; const t = Math.max(a, e, h, r); if (t === a) { x = a; y = b; z = c; w = d; } else if (t === e) { x = b; y = e; z = f; w = g; } else if (t === h) { x = c; y = f; z = h; w = q; } else { x = d; y = g; z = q; w = r; }
  for (k = 0; k < 4; k++) { const X = a * x + b * y + c * z + d * w, Y = b * x + e * y + f * z + g * w, Z = c * x + f * y + h * z + q * w, W = d * x + g * y + q * z + r * w, l = 1 / (Math.abs(X) + Math.abs(Y) + Math.abs(Z) + Math.abs(W) || 1); x = X * l; y = Y * l; z = Z * l; w = W * l; }
  const l = 1 / (Math.hypot(x, y, z, w) || 1); x *= l; y *= l; z *= l; w *= l; let u = 1e9, v = -1e9; for (let i = 0; i < 64; i += 4) { const s = (P[i] - m0) * x + (P[i + 1] - m1) * y + (P[i + 2] - m2) * z + (P[i + 3] - m3) * w; if (s < u) u = s; if (s > v) v = s; }
  lo[0] = m0 + x * u; lo[1] = m1 + y * u; lo[2] = m2 + z * u; lo[3] = m3 + w * u; hi[0] = m0 + x * v; hi[1] = m1 + y * v; hi[2] = m2 + z * v; hi[3] = m3 + w * v; for (let i = 0; i < 8; i++) E[i] = E[i] < 0 ? 0 : E[i] > 255 ? 255 : E[i]; return true;
}
// the nearest of the steps for every point, between the colours lo and hi as they are really stored
function steps(S) { const x = hi[0] - lo[0], y = hi[1] - lo[1], z = hi[2] - lo[2], w = hi[3] - lo[3], l = 64 / (x * x + y * y + z * z + w * w || 1); for (let i = 0; i < 16; i++) { const k = i * 4, t = ((P[k] - lo[0]) * x + (P[k + 1] - lo[1]) * y + (P[k + 2] - lo[2]) * z + (P[k + 3] - lo[3]) * w) * l; I[i] = S[t <= 0 ? 0 : t >= 64 ? 64 : t + .5 | 0]; } }
// better ends for these steps (least squares)
function ends(V) { let a = 0, b = 0, c = 0; const p = [0, 0, 0, 0], q = [0, 0, 0, 0]; for (let i = 0; i < 16; i++) { const t = V[I[i]] / 64, s = 1 - t; a += s * s; b += s * t; c += t * t; for (let k = 0; k < 4; k++) { p[k] += s * P[i * 4 + k]; q[k] += t * P[i * 4 + k]; } } const d = a * c - b * b; if (Math.abs(d) < 1e-4) return; for (let k = 0; k < 4; k++) { lo[k] = Math.max(0, Math.min(255, (p[k] * c - q[k] * b) / d)); hi[k] = Math.max(0, Math.min(255, (q[k] * a - p[k] * b) / d)); } }
const near = V => { const o = new Uint8Array(65); for (let t = 0; t < 65; t++) { let b = 0; V.forEach((v, i) => { if (Math.abs(v - t) < Math.abs(V[b] - t)) b = i; }); o[t] = b; } return o; };
// ---------- ASTC 4 x 4: one pair of colours with 8 bits each (7 with alpha), ten steps ----------
const AV = [0, 7, 14, 21, 28, 36, 43, 50, 57, 64], AS = near(AV), QUINT = new Uint8Array(125).fill(255);
for (let q = 127; q >= 0; q--) { const b = i => q >> i & 1; let x, y, z, c; if (b(2) && b(1) && !b(6) && !b(5)) { z = b(0) << 2 | (b(4) & ~b(0) & 1) << 1 | b(3) & ~b(0) & 1; y = x = 4; } else { if (b(2) && b(1)) { z = 4; c = (q >> 3 & 3) << 3 | (~b(6) & 1) << 2 | (~b(5) & 1) << 1 | b(0); } else { z = q >> 5 & 3; c = q & 31; } if ((c & 7) === 5) { y = 4; x = c >> 3; } else { y = c >> 3; x = c & 7; } } if (x < 5 && y < 5 && z < 5) QUINT[x + y * 5 + z * 25] = q; }
function astc(out, o, alpha) {
  const some = line(), M = alpha ? 127 : 255, fix = () => { for (let i = 0; i < 8; i++) { const v = Q[i] = Math.round(E[i] * M / 255); E[i] = alpha ? v << 1 | v >> 6 : v; } if (!alpha) lo[3] = hi[3] = 255; };
  if (some) { fix(); steps(AS); ends(AV); } fix(); if (some) steps(AS); else I.fill(0);
  // the chip reads the two colours the other way round when the second one is darker
  const swap = hi[0] + hi[1] + hi[2] < lo[0] + lo[1] + lo[2], A = swap ? 4 : 0, B = 4 - A;
  let at = o * 8; const put = (v, n) => { for (let i = 0; i < n; i++, at++) if (v >> i & 1) out[at >> 3] |= 1 << (at & 7); }; put(0x241, 11); put(0, 2); put(alpha ? 12 : 8, 4); const n = alpha ? 4 : 3, bits = alpha ? 7 : 8; for (let k = 0; k < n; k++) { put(Q[A + k], bits); put(Q[B + k], bits); }
  let end = o * 8 + 127; const up = (v, n) => { for (let i = 0; i < n; i++, end--) if (v >> i & 1) out[end >> 3] |= 1 << (end & 7); };
  for (let i = 0; i < 16; i += 3) { const s = [0, 0, 0], m = [0, 0, 0]; for (let k = 0; k < 3 && i + k < 16; k++) { let t = I[i + k]; if (swap) t = 9 - t; if (t < 5) s[k] = t; else { s[k] = 9 - t; m[k] = 1; } } const q = QUINT[s[0] + s[1] * 5 + s[2] * 25]; up(m[0], 1); up(q & 7, 3); if (i === 15) break; up(m[1], 1); up(q >> 3 & 3, 2); up(m[2], 1); up(q >> 5 & 3, 2); }
}
// ---------- BC7, mode 6: one pair of colours with 8 bits each (the lowest bit shared), sixteen steps ----------
const BV = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64], BS = near(BV);
function bc7(out, o) {
  const some = line(), low = [0, 0], fix = () => { for (let e = 0; e < 2; e++) { let best = 1e9; for (let b = 0; b < 2; b++) { let d = 0; for (let k = 0; k < 4; k++) { const v = Math.max(0, Math.min(127, Math.round((E[e * 4 + k] - b) / 2))) * 2 + b - E[e * 4 + k]; d += v * v * (k === 3 ? 3 : 1); } if (d < best) { best = d; low[e] = b; } } for (let k = 0; k < 4; k++) { const i = e * 4 + k; Q[i] = Math.max(0, Math.min(127, Math.round((E[i] - low[e]) / 2))); E[i] = Q[i] * 2 + low[e]; } } };
  if (some) { fix(); steps(BS); ends(BV); } fix(); if (some) steps(BS); else I.fill(0); const swap = I[0] > 7, A = swap ? 4 : 0, B = 4 - A;
  let at = o * 8 + 6; const put = (v, n) => { for (let i = 0; i < n; i++, at++) if (v >> i & 1) out[at >> 3] |= 1 << (at & 7); }; put(1, 1); for (let k = 0; k < 4; k++) { put(Q[A + k], 7); put(Q[B + k], 7); } put(low[swap ? 1 : 0], 1); put(low[swap ? 0 : 1], 1); for (let i = 0; i < 16; i++) put(swap ? 15 - I[i] : I[i], i ? 4 : 3);
}
function pack(a, w, h, kind, flip, alpha, out, at) {
  const bw = w + 3 >> 2, bh = h + 3 >> 2; for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++, at += 16) {
    for (let j = 0, p = 0; j < 4; j++) { let Y = Math.min(h - 1, y * 4 + j); if (flip) Y = h - 1 - Y; for (let i = 0; i < 4; i++, p += 4) { const k = (Y * w + Math.min(w - 1, x * 4 + i)) * 4; P[p] = a[k]; P[p + 1] = a[k + 1]; P[p + 2] = a[k + 2]; P[p + 3] = alpha ? a[k + 3] : 255; } }
    if (kind === 'astc') astc(out, at, alpha); else bc7(out, at);
  }
}
function work({ pic, kind, flip }) {
  let w = pic.width, h = pic.height, n = pic.depth || 1, L = []; if (pic.data) for (let i = 0; i < n; i++) L.push(pic.data.subarray(i * w * h * 4, (i + 1) * w * h * 4)); else { const g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); g.drawImage(pic, 0, 0); pic.close?.(); L = [g.getImageData(0, 0, w, h).data]; g.canvas.width = g.canvas.height = 0; }
  let alpha = false; for (const a of L) for (let i = 3; i < a.length && !alpha; i += 4) if (a[i] < 255) alpha = true;
  const mips = []; for (;;) { const size = (w + 3 >> 2) * (h + 3 >> 2) * 16, out = new Uint8Array(size * n); L.forEach((a, i) => pack(a, w, h, kind, flip, alpha, out, size * i)); mips.push({ data: out, width: w, height: h }); if (w === 1 && h === 1) break; let W, H; L = L.map(a => { const r = half(a, w, h); W = r[1]; H = r[2]; return r[0]; }); w = W; h = H; }
  return mips;
}
if (typeof self !== 'undefined') self.onmessage = e => { try { const mips = work(e.data); self.postMessage({ id: e.data.id, mips }, mips.map(m => m.data.buffer)); } catch (x) { self.postMessage({ id: e.data.id, error: String(x) }); } };
globalThis.packer = work;
