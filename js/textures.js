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
// shop fronts: 8 x 4 pictures, one for every kind of shop in tools/details.json (shopKinds). No real brand names.
// kind: [sign colour, letters, awning, what stands behind the glass]
const SHOP = {
  'MARKET': ['#2f7350', '#fff', 1, 'crates'], 'FIRIN': ['#a8562c', '#fff3d6', 1, 'bread'], 'ECZANE': ['#f4f4f1', '#d3232f', 0, 'white'], 'KUAFÖR': ['#7b3f78', '#fff', 0, 'mirror'], 'BERBER': ['#22344f', '#fff', 0, 'mirror'],
  'KEBAP': ['#b3261e', '#ffd34d', 1, 'tables'], 'CAFE': ['#4a3528', '#f6e3c2', 1, 'tables'], 'PASTANE': ['#c9517c', '#fff', 1, 'cakes'], 'KIRTASİYE': ['#e0a51d', '#1d2b45', 0, 'books'], 'GİYİM': ['#23272b', '#fff', 0, 'dummy'],
  'OPTİK': ['#1f6f9c', '#fff', 0, 'white'], 'TELEFON': ['#d8402f', '#fff', 0, 'screens'], 'EMLAK': ['#1f8a86', '#fff', 0, 'papers'], 'MOBİLYA': ['#6b4a2f', '#fff', 0, 'sofa'], 'YAPI': ['#e2761b', '#fff', 0, 'boxes'], 'OTO': ['#2b5fa3', '#fff', 0, 'garage'],
  'BANKA': ['#15407a', '#fff', 0, 'atm'], 'KURS': ['#f2b21c', '#23324a', 0, 'papers'], 'ÇEYİZ': ['#b8738f', '#fff', 1, 'cloth'], 'KASAP': ['#9c1f27', '#fff', 1, 'meat'], 'MANAV': ['#5b9a36', '#fff', 1, 'crates'], 'ÇİĞKÖFTE': ['#d4281e', '#fff', 0, 'tables'],
  'BÜFE': ['#f0c52b', '#b3211b', 1, 'boxes'], 'KLİNİK': ['#e9f1f4', '#1b6f93', 0, 'white'], 'YIKAMA': ['#2a8fc4', '#fff', 0, 'garage'], 'SPOR': ['#1d1f22', '#f4c52a', 0, 'mirror'], 'ELEKTRONİK': ['#3c5670', '#fff', 0, 'screens'], 'DÖNER': ['#c8501b', '#fff', 1, 'tables'],
  'PİZZA': ['#1f4f8f', '#fff', 0, 'tables'], 'KEPENK': ['#a7a9a6', '', 0, 'shutter'], 'GARAJ': ['#8c9297', '', 0, 'shutter'], 'DÜĞÜN': ['#a07a2c', '#fff', 0, 'dummy'],
};
export const shops = kinds => canvas(2048, 1024, (g, w, h) => {
  kinds.forEach((name, i) => {
    const [c, ink, awn, show] = SHOP[name] || SHOP.EMLAK, x = i % 8 * 256, y = (i >> 3) * 256, box = (X, Y, W, H, col) => { g.fillStyle = col; g.fillRect(x + X, y + Y, W, H); }, dot = (X, Y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x + X, y + Y, r, 0, 7); g.fill(); }, pal = ['#b9604a', '#d3a13f', '#6f8f5a', '#e5dcc6', '#4f6d86'];
    box(0, 0, 256, 256, '#e4ded2'); box(0, 240, 256, 16, '#a39b8c');
    if (show === 'shutter') { box(14, 52, 228, 190, '#8d9396'); for (let k = 0; k < 19; k++) { box(14, 52 + k * 10, 228, 6, k % 2 ? '#b9bdbd' : '#b1b5b5'); } box(14, 234, 228, 8, '#6e7477'); box(120, 222, 16, 8, '#5b6063'); }
    else if (show === 'garage') { box(12, 60, 232, 184, '#3a4247'); box(20, 68, 216, 176, '#5b6670'); box(20, 68, 216, 40, '#788591'); box(120, 68, 4, 176, '#3a4247'); box(34, 176, 70, 68, '#c8473b'); box(40, 184, 58, 20, '#23292d'); for (let k = 0; k < 3; k++) { dot(160 + k * 26, 226, 13, '#1f2326'); dot(160 + k * 26, 226, 6, '#9aa0a3'); } }
    else {
      box(10, 62, 236, 182, '#3b4145'); const l = g.createLinearGradient(0, y + 70, 0, y + 236); l.addColorStop(0, '#8fb0bd'); l.addColorStop(.35, '#4f6873'); l.addColorStop(1, '#31424b'); g.fillStyle = l; g.fillRect(x + 18, y + 70, 150, 166); g.fillRect(x + 178, y + 70, 60, 166);
      box(18, 70, 150, 34, 'rgba(255,232,180,.45)'); box(178, 70, 60, 34, 'rgba(255,232,180,.35)'); box(226, 150, 5, 34, '#e3e6e6');
      if (show === 'crates' || show === 'boxes' || show === 'books') for (let r = 0; r < 4; r++) { for (let k = 0; k < 7; k++) box(24 + k * 20, 112 + r * 31, 17, 23, pal[(k * 3 + r + i) % 5]); box(18, 136 + r * 31, 150, 4, '#d9d2c2'); }
      if (show === 'crates') for (let k = 0; k < 4; k++) { box(16 + k * 40, 206, 36, 36, '#a9793f'); for (let d = 0; d < 6; d++) dot(23 + k * 40 + d % 3 * 11, 206 + (d > 2 ? 9 : 0), 6.5, ['#d8432f', '#f0a321', '#6fa03a', '#e9d24a'][k]); }
      if (show === 'bread' || show === 'cakes') for (let r = 0; r < 3; r++) { box(22, 146 + r * 30, 142, 4, '#e7d9bd'); for (let k = 0; k < 6; k++) { g.fillStyle = show === 'bread' ? '#d99a4a' : ['#f6dfe6', '#8a5a3c', '#f4efe4'][(k + r) % 3]; g.beginPath(); g.ellipse(x + 36 + k * 23, y + 138 + r * 30, 10, 7, 0, 0, 7); g.fill(); } }
      if (show === 'tables') for (const k of [40, 92, 142]) { box(k - 18, 186, 36, 5, '#e9dcc0'); box(k - 2, 191, 4, 42, '#a98a5f'); dot(k - 6, 180, 5, '#c8473b'); dot(k + 7, 180, 5, '#f2f0ea'); }
      if (show === 'mirror') for (const k of [26, 74, 122]) { box(k, 112, 38, 60, '#d9eef5'); box(k, 178, 38, 8, '#e8e2d6'); box(k + 8, 194, 22, 34, '#23272a'); }
      if (show === 'white') { box(18, 190, 150, 46, '#f0f2f1'); for (let k = 0; k < 9; k++) box(24 + k * 16, 120, 12, 50, k % 2 ? '#f6f6f4' : '#cfe3e6'); }
      if (show === 'dummy') for (const [k, q] of [[44, '#c8473b'], [92, '#f0eadb'], [140, '#3f6fa5']]) { dot(k, 124, 8, '#e8d9c4'); g.fillStyle = q; g.beginPath(); g.moveTo(x + k - 11, y + 136); g.lineTo(x + k + 11, y + 136); g.lineTo(x + k + 18, y + 214); g.lineTo(x + k - 18, y + 214); g.fill(); }
      if (show === 'screens') for (let k = 0; k < 6; k++) { box(26 + k % 3 * 47, 116 + (k > 2 ? 58 : 0), 40, 42, '#15191c'); box(29 + k % 3 * 47, 119 + (k > 2 ? 58 : 0), 34, 32, ['#6fb7d6', '#9fd0a0', '#e0b46a'][k % 3]); }
      if (show === 'papers') for (let k = 0; k < 12; k++) { box(26 + k % 4 * 35, 112 + Math.floor(k / 4) * 40, 28, 33, '#f5f2e8'); box(29 + k % 4 * 35, 115 + Math.floor(k / 4) * 40, 22, 14, pal[k % 5]); }
      if (show === 'sofa') { box(30, 184, 126, 34, '#b9604a'); box(30, 160, 126, 30, '#a9523e'); box(24, 176, 16, 46, '#964735'); box(146, 176, 16, 46, '#964735'); }
      if (show === 'cloth') for (let k = 0; k < 7; k++) { box(24 + k * 20, 108, 17, 110 - k % 3 * 16, ['#f4efe4', '#d9a3b4', '#9db7c9', '#e7cf9a'][k % 4]); }
      if (show === 'meat') { for (let k = 0; k < 6; k++) { box(34 + k * 22, 106, 3, 14, '#d8dcdd'); g.fillStyle = k % 2 ? '#b8433f' : '#cf6a5f'; g.beginPath(); g.ellipse(x + 35 + k * 22, y + 142, 8, 24, 0, 0, 7); g.fill(); } box(18, 196, 150, 40, '#f0f0ec'); }
      if (show === 'atm') { box(30, 118, 52, 112, '#d9dfe3'); box(37, 128, 38, 28, '#4aa3d8'); box(37, 164, 38, 16, '#40474c'); box(96, 118, 64, 90, '#e8eef1'); }
      g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.moveTo(x + 60, y + 70); g.lineTo(x + 105, y + 70); g.lineTo(x + 55, y + 236); g.lineTo(x + 18, y + 236); g.lineTo(x + 18, y + 220); g.fill();
    }
    if (show !== 'shutter') {
      box(0, 8, 256, 50, c); box(0, 8, 256, 4, 'rgba(255,255,255,.28)'); box(0, 54, 256, 4, 'rgba(0,0,0,.25)');
      g.fillStyle = ink; g.textAlign = 'center'; let f = 40; do g.font = `700 ${f}px "Barlow Semi Condensed",Arial,sans-serif`; while (g.measureText(name).width > 226 && (f -= 2) > 18); g.fillText(name, x + 128, y + 33 + f * .36);
      if (awn) for (let k = 0; k < 12; k++) { g.fillStyle = k % 2 ? '#f6f2e8' : c === '#4a3528' ? '#8a5a3a' : c; const q = 256 / 12; g.fillRect(x + k * q, y + 58, q + .5, 16); g.beginPath(); g.arc(x + (k + .5) * q, y + 74, q / 2, 0, Math.PI); g.fill(); }
    } else box(0, 8, 256, 40, '#cfc8ba');
  });
}, false);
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
