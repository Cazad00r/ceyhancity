// Every texture is painted here in code, so the game has no image files.
import * as T from '../vendor/three.module.min.js';
let seed = 7;
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function canvas(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
const speck = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${R() * a})`; const s = 1 + R() * 3; g.fillRect(R() * w, R() * h, s, s); } };
const plaster = (g, w, h) => { g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, w, h); speck(g, w, h, 500, .05); };
function pane(g, x, y, w, h, frame = '#e9e6df') {
  g.fillStyle = 'rgba(60,50,40,.28)'; g.fillRect(x - 3, y - 2, w + 8, h + 7);
  g.fillStyle = frame; g.fillRect(x - 3, y - 3, w + 6, h + 6);
  const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, '#5d7482'); l.addColorStop(.5, '#34444f'); l.addColorStop(1, '#2a353d');
  g.fillStyle = l; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(235,230,215,.5)'; g.fillRect(x, y, w * .3, h);
  g.fillStyle = frame; g.fillRect(x + w / 2 - 1.5, y, 3, h);
  g.fillStyle = '#d3cdc2'; g.fillRect(x - 6, y + h + 3, w + 12, 4);
}
// one tile = one window axis (3.3 m) by one floor (3.1 m)
export const house = () => canvas(128, 128, (g, w, h) => { plaster(g, w, h); pane(g, 38, 34, 52, 54); });
// one tile = 6.6 m: two windows and an air conditioner
export const flat = () => canvas(256, 128, (g, w, h) => {
  plaster(g, w, h); g.fillStyle = 'rgba(120,110,100,.25)'; g.fillRect(0, 122, w, 4);
  pane(g, 26, 30, 66, 58); pane(g, 160, 30, 50, 58);
  g.fillStyle = '#c9c4ba'; g.fillRect(24, 24, 70, 7);
  g.fillStyle = '#e8e8e6'; g.fillRect(106, 78, 30, 20); g.fillStyle = '#8f9596'; g.beginPath(); g.arc(118, 88, 7, 0, 7); g.fill();
});
// ground floors: one tile = 36 m with eight generic shops, no real brand names
export const shops = () => canvas(2048, 192, (g, w, h) => {
  plaster(g, w, h);
  [['#a8362c', 'FIRIN', 1], ['#245f86', 'ECZANE', 0], ['#2f7350', 'MARKET', 1], ['#b97c1c', 'KEBAP', 1], ['#7b3f78', 'KUAFÖR', 0], ['#2b2f35', 'MOBİLYA', 0], ['#c2571d', 'KAFE', 1], ['#1f8a86', 'EMLAK', 0]].forEach(([c, s, awn], i) => {
    const x = i * 256 + 10, W = 236;
    g.fillStyle = '#4a4a48'; g.fillRect(x, 54, W, 138); g.fillStyle = '#33424a'; g.fillRect(x + 8, 62, W - 16, 120);
    g.fillStyle = 'rgba(255,226,170,.3)'; g.fillRect(x + 8, 62, W - 16, 46);
    for (let k = 0; k < 14; k++) { g.fillStyle = ['#b9604a', '#c49a4c', '#6f8f5a', '#cfc6b4', '#4f6d86'][(k + i) % 5]; g.fillRect(x + 14 + (k % 7) * 22, 120 + (k > 6 ? 26 : 0), 16, 18); }
    g.fillStyle = '#d8d6d0'; g.fillRect(x + W - 62, 62, 4, 122); g.fillRect(x + W - 12, 62, 4, 122);
    g.fillStyle = c; g.fillRect(x - 4, 14, W + 8, 42);
    if (awn) { for (let k = 0; k < 15; k++) { g.fillStyle = k % 2 ? '#f6f2e8' : c; g.beginPath(); g.moveTo(x + k * W / 15, 56); g.lineTo(x + (k + 1) * W / 15, 56); g.lineTo(x + (k + 1) * W / 15, 80); g.arc(x + (k + .5) * W / 15, 80, W / 30, 0, Math.PI); g.fill(); } }
    g.fillStyle = '#fff'; g.font = '700 30px "Barlow Semi Condensed",Arial,sans-serif'; g.textAlign = 'center'; g.fillText(s, x + W / 2, 46);
  });
});
export const stone = () => canvas(128, 128, (g, w, h) => {
  g.fillStyle = '#eee6d6'; g.fillRect(0, 0, w, h); speck(g, w, h, 400, .06); g.strokeStyle = 'rgba(120,100,70,.18)';
  const line = (a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };
  for (let y = 0; y < 128; y += 16) { line(0, y, w, y); for (let x = (y / 16 % 2) * 16; x < w; x += 32) line(x, y, x, y + 16); }
  g.fillStyle = '#3d4f57'; g.beginPath(); g.moveTo(46, 108); g.lineTo(46, 54); g.arc(64, 54, 18, Math.PI, 0); g.lineTo(82, 108); g.fill();
  g.strokeStyle = '#fffaf0'; g.lineWidth = 4; g.stroke();
});
export const metal = () => canvas(64, 64, (g, w, h) => { g.fillStyle = '#eceeee'; g.fillRect(0, 0, w, h); for (let x = 0; x < 64; x += 8) { g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x + 4, 0, 1, h); } });
export const tiles = () => canvas(64, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let y = 0; y < 64; y += 8) { g.fillStyle = 'rgba(60,20,0,.28)'; g.fillRect(0, y, w, 2); for (let x = (y % 16) / 2; x < 64; x += 8) { g.fillStyle = 'rgba(60,20,0,.14)'; g.fillRect(x, y, 1, 8); } } });
export const grain = () => canvas(256, 256, (g, w, h) => {
  g.fillStyle = '#ececec'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    const x = R() * w, y = R() * h, r = 14 + R() * 34, v = R() < .5 ? '0,0,0' : '255,255,255';
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const l = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); l.addColorStop(0, `rgba(${v},.06)`); l.addColorStop(1, `rgba(${v},0)`); g.fillStyle = l; g.fillRect(0, 0, w, h); }
  }
  speck(g, w, h, 2600, .09);
});
export const furrow = () => canvas(64, 64, (g, w, h) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, w, h); for (let x = 0; x < 64; x += 16) { const l = g.createLinearGradient(x, 0, x + 16, 0); l.addColorStop(0, 'rgba(0,0,0,.2)'); l.addColorStop(.5, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = l; g.fillRect(x, 0, 16, h); } speck(g, w, h, 200, .1); });
export const paving = () => canvas(128, 128, (g, w, h) => { g.fillStyle = '#efefef'; g.fillRect(0, 0, w, h); speck(g, w, h, 300, .07); g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 1.5; for (let i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });

// sky with the Taurus mountains on the northern horizon, as seen from the Çukurova plain
export const HORIZON = '#d3dfe4';
export function sky() {
  const t = canvas(2048, 1024, (g, w, h) => {
    const l = g.createLinearGradient(0, 0, 0, h / 2); l.addColorStop(0, '#2f76b5'); l.addColorStop(.55, '#7fb2d6'); l.addColorStop(.9, '#c2d8e2'); l.addColorStop(1, HORIZON);
    g.fillStyle = l; g.fillRect(0, 0, w, h / 2); g.fillStyle = HORIZON; g.fillRect(0, h / 2, w, h / 2);
    for (let i = 0; i < 26; i++) {
      const x = R() * w, y = h * (.25 + R() * .17), s = .5 + R() * 1.1;
      for (let k = 0; k < 16; k++) {
        const cx = x + (R() - .5) * 190 * s, cy = y - R() * 16 * s, r = (14 + R() * 26) * s;
        for (const d of [-w, 0, w]) { const q = g.createRadialGradient(cx + d, cy, 0, cx + d, cy, r); q.addColorStop(0, 'rgba(255,255,255,.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(cx + d, cy, r, r * .55, 0, 0, 7); g.fill(); }
      }
    }
    // in this projection north (-z) is at a quarter of the width and east (+x) in the middle
    for (const [amp, col, off] of [[34, '#b3c8d4', 0], [20, '#a4bcc6', 90]]) {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, h / 2);
      for (let x = 0; x <= w; x += 6) {
        const e = Math.min(1, Math.max(0, 1 - Math.abs(x - w * .27) / (w * .27)) * 1.6);
        g.lineTo(x, h / 2 - e * amp * (.55 + .25 * Math.sin((x + off) * .021) + .16 * Math.sin((x + off) * .057 + 1) + .1 * Math.sin(x * .15)));
      }
      g.lineTo(w, h / 2); g.fill();
    }
  }, false);
  t.mapping = T.EquirectangularReflectionMapping;
  return t;
}

export const soon = () => canvas(512, 134, (g, w, h) => { g.fillStyle = '#f6b81f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#20262b'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#20262b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 66px "Barlow Semi Condensed",Arial,sans-serif'; g.fillText('GELİŞTİRİLİYOR', w / 2, h / 2 + 4, w - 60); }, false);
