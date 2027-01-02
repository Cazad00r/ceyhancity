// Pictures for the dolmuş: woven seat covers, lace, the runner on the dashboard, notices, the pattern along its sides and the words on the rear window.
// All of it is drawn here, in the manner of Anatolian kilims; nothing is copied from a maker or a product.
const RED = '#9c2b2a', NAVY = '#233a63', CREAM = '#eadfc4', OCHRE = '#d9982f', TEAL = '#1a8d97', SERIF = 'Georgia,"Times New Roman",serif', SANS = '"Saira Extra Condensed","Arial Narrow",Arial';
const sheet = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const stitch = (g, x, y, w, h, c = 'rgba(244,234,208,.9)') => { g.strokeStyle = c; g.lineWidth = 2; g.setLineDash([7, 5]); g.strokeRect(x, y, w, h); g.setLineDash([]); };
// stepped diamonds inside each other, with a hooked border at the left and right; s: size of one knot
function kilim(g, x0, y0, w, h, s, P = 20, ring = [RED, RED, CREAM, NAVY, NAVY, OCHRE, TEAL, TEAL, CREAM, RED]) {
  const n = Math.round(w / s), m = Math.round(h / s), mid = (n - 1) / 2;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const e = Math.min(i, n - 1 - i), d = Math.abs(i - mid) + Math.abs(j % P - (P - 1) / 2); let c = ring[Math.floor(d) % ring.length];
    if (e < 4) c = e === 0 ? NAVY : e === 3 ? CREAM : (j >> 1) % 3 === 0 || (j >> 1) % 3 === 1 && e === 1 ? OCHRE : RED;
    g.fillStyle = c; g.fillRect(x0 + i * s, y0 + j * s, s + .5, s + .5);
  }
  g.fillStyle = 'rgba(20,12,8,.13)'; for (let y = y0; y < y0 + h; y += 3) g.fillRect(x0, y, w, 1);   // threads
}
export const BACK = () => sheet(160, 256, (g, w, h) => { g.fillStyle = '#2b7f8e'; g.fillRect(0, 0, w, h); kilim(g, 18, 18, w - 36, h - 36, 4, 22); stitch(g, 9, 9, w - 18, h - 18); });
export const CUSHION = () => sheet(160, 176, (g, w, h) => { g.fillStyle = '#2b7f8e'; g.fillRect(0, 0, w, h); kilim(g, 18, 18, w - 36, h - 36, 4, 18); stitch(g, 9, 9, w - 18, h - 18); });
// crochet: a net of small arches, scallops at the lower edge. Holes are left open
function crochet(g, w, h, step, c = '#fbf7ea') {
  g.strokeStyle = g.fillStyle = c; g.lineWidth = Math.max(2, step * .09); g.fillRect(0, 0, w, h * .16);
  for (let x = 0; x < w; x += step / 2) { g.beginPath(); g.moveTo(x, h * .14); g.lineTo(x + step / 2, h * .48); g.moveTo(x + step / 2, h * .14); g.lineTo(x, h * .48); g.stroke(); } g.fillRect(0, h * .45, w, h * .09);
  for (let x = step / 2; x < w + step; x += step) { for (const r of [.47, .3]) { g.beginPath(); g.arc(x, h * .53, step * r, 0, Math.PI); g.stroke(); } g.beginPath(); g.arc(x, h * .53 + step * .1, step * .11, 0, 7); g.fill(); g.beginPath(); g.arc(x, h * .53 + step * .47, step * .07, 0, 7); g.fill(); }
}
export const LACE = () => sheet(960, 54, (g, w, h) => { crochet(g, w, h, 40); g.fillStyle = '#b3292b'; for (let x = 0; x < w; x += 40) g.fillRect(x - 2.5, h * .55, 5, h * .3); });
export const DOILY = () => sheet(128, 88, (g, w, h) => { g.fillStyle = '#f7f2e3'; g.fillRect(0, 0, w, h * .62); g.save(); g.translate(0, h * .5); crochet(g, w, h * .5, 32, '#f7f2e3'); g.restore(); g.strokeStyle = '#b9a77d'; g.lineWidth = 2; g.strokeRect(6, 6, w - 12, h * .42); g.fillStyle = TEAL; for (const [x, y] of [[64, 16], [64, 34], [52, 25], [76, 25]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } g.fillStyle = OCHRE; g.beginPath(); g.arc(64, 25, 5, 0, 7); g.fill(); });
export const RUNNER = () => sheet(400, 132, (g, w, h) => { g.strokeStyle = CREAM; g.lineWidth = 6; for (let y = 6; y < h; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.save(); g.translate(18, h); g.rotate(-Math.PI / 2); kilim(g, 0, 0, h, w - 36, 6, 18, [RED, RED, OCHRE, OCHRE, NAVY, NAVY, TEAL, TEAL, CREAM, CREAM]); g.restore(); });
export const NOTE = (a, b, red) => sheet(300, 74, (g, w, h) => { g.fillStyle = red ? '#a9231f' : '#f4efe0'; g.fillRect(0, 0, w, h); g.strokeStyle = red ? '#f6ecd4' : '#7d2320'; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = red ? '#fff6e2' : '#2a2220'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${b ? 29 : 36}px ${SANS}`; g.fillText(a, w / 2, b ? h * .33 : h * .53, w - 26); if (b) g.fillText(b, w / 2, h * .69, w - 26); });
// along the orange stripe: a row of eight-pointed stars and rams' horns
export const STRIPE = () => sheet(512, 32, (g, w, h) => { const s = 64; g.clearRect(0, 0, w, h); g.fillStyle = '#fbf4e0'; g.fillRect(0, 1, w, 2.5); g.fillRect(0, h - 3.5, w, 2.5); for (let x = s / 2; x < w; x += s) { for (const a of [0, Math.PI / 4]) { g.save(); g.translate(x, h / 2); g.rotate(a); g.fillStyle = '#1c3f63'; g.fillRect(-7.5, -7.5, 15, 15); g.restore(); } g.fillStyle = '#fbf4e0'; g.beginPath(); g.arc(x, h / 2, 3.4, 0, 7); g.fill(); g.strokeStyle = '#a5272a'; g.lineWidth = 3.4; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(x + k * 32, h / 2); g.lineTo(x + k * 20, h / 2); g.arc(x + k * 20, h / 2 - 4.5, 4.5, Math.PI / 2, k > 0 ? Math.PI * 1.5 : -Math.PI / 2, k < 0); g.stroke(); g.beginPath(); g.arc(x + k * 20, h / 2 + 4.5, 4.5, -Math.PI / 2, k > 0 ? Math.PI / 2 : Math.PI * .5, k > 0 ? true : false); g.stroke(); } } });
export const WORDS = t => sheet(320, 72, (g, w, h) => { g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic 700 47px ${SERIF}`; g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = '#8e1d1f'; g.strokeText(t, w / 2, h * .5, w - 20); g.fillStyle = '#fff7df'; g.fillText(t, w / 2, h * .5, w - 20); });
// the amber window of the radio: one long line of text that runs round
export function led(c, t) { const g = c.getContext('2d'), w = c.width, h = c.height; g.fillStyle = '#1a0b02'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffa62b'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `900 ${h * .86}px Doto,${SANS}`; const s = t.toLocaleUpperCase('tr') + '   *   ', L = Math.max(60, g.measureText(s).width), n = Math.max(1, Math.round(w / L)); for (let i = 0; i < n; i++) g.fillText(s, i * w / n, h * .54, w / n); }

// a photograph on the sun visor: a family in front of the castle on the hill, drawn in the colours of an old print
export const PHOTO = () => sheet(126, 94, (g, w, h) => {
  g.fillStyle = '#f4efe2'; g.fillRect(0, 0, w, h); g.beginPath(); g.rect(6, 6, w - 12, h - 20); g.save(); g.clip(); const s = g.createLinearGradient(0, 6, 0, 60); s.addColorStop(0, '#8fb7c0'); s.addColorStop(1, '#f0d9a8'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  g.fillStyle = '#a98a5f'; g.beginPath(); g.moveTo(0, 66); g.lineTo(28, 42); g.lineTo(66, 32); g.lineTo(104, 46); g.lineTo(w, 62); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.fillStyle = '#8a6c48'; for (const [x, y, a, b] of [[44, 24, 9, 14], [53, 28, 24, 10], [77, 22, 9, 16]]) { g.fillRect(x, y, a, b); for (let i = 0; i < a; i += 5) g.fillRect(x + i, y - 3, 3, 3); }
  g.fillStyle = '#7d8a4a'; g.fillRect(0, 64, w, h); for (const [x, y, r, c] of [[40, 52, 1, '#31475f'], [56, 54, .95, '#9c2b2a'], [71, 62, .66, '#d9982f'], [84, 64, .55, '#1a8d97']]) { g.fillStyle = c; g.beginPath(); g.roundRect(x - 7 * r, y, 14 * r, 30 * r, 5 * r); g.fill(); g.fillStyle = '#d9a47c'; g.beginPath(); g.arc(x, y - 5 * r, 5.4 * r, 0, 7); g.fill(); g.fillStyle = c === '#9c2b2a' ? '#eadfc4' : '#2c211b'; g.beginPath(); g.arc(x, y - 6.5 * r, 5.6 * r, Math.PI, 0); g.fill(); } g.restore();
});
// a ribbon rosette, red and white, with a tulip in the middle
export const ROSETTE = () => sheet(90, 102, (g, w, h) => {
  for (const [x, a] of [[30, .16], [60, -.16]]) { g.save(); g.translate(x, 50); g.rotate(a); g.fillStyle = '#b3201d'; g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.lineTo(10, 48); g.lineTo(0, 40); g.lineTo(-10, 48); g.fill(); g.fillStyle = '#f5efe0'; g.fillRect(-2, 0, 4, 42); g.restore(); }
  for (const [r, c, d] of [[40, '#8f1917', 18], [36, '#c9302a', 18], [27, '#f5efe0', 0], [22, '#b3201d', 0]]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * 6.2832, q = r + (d ? Math.cos(a * d) * 2 : 0); g.lineTo(w / 2 + Math.cos(a) * q, 42 + Math.sin(a) * q); } g.fill(); }
  g.fillStyle = '#f5efe0'; g.beginPath(); g.moveTo(45, 58); g.quadraticCurveTo(28, 48, 33, 28); g.lineTo(40, 37); g.lineTo(45, 25); g.lineTo(50, 37); g.lineTo(57, 28); g.quadraticCurveTo(62, 48, 45, 58); g.fill();
});
