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
