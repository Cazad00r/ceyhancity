// Every texture is painted here in code, so the game has no image files.
import * as T from '../vendor/three.module.min.js';
let seed = 7;
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function canvas(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
const speck = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${R() * a})`; const s = 1 + R() * 3; g.fillRect(R() * w, R() * h, s, s); } };
// glass is stored in the alpha of a picture: half see-through means it mirrors the sky (see GLASS in look.js)
const glassy = (g, x, y, w, h) => { g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x, y, w, h); g.restore(); };
const own = (g, x, y, w, h) => { g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, y, w, h); g.restore(); };
const plaster = (g, w, h) => { g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, w, h); speck(g, w, h, 500, .05); };
// one window: white frame set back in the wall, curtains that differ from flat to flat, a sill
function pane(g, x, y, w, h, n = 0, frame = '#f3f1ec') {
  g.fillStyle = 'rgba(70,58,46,.20)'; g.fillRect(x - 6, y - 7, w + 12, h + 12); g.fillStyle = 'rgba(40,32,26,.42)'; g.fillRect(x - 4, y - 5, w + 8, 5); g.fillStyle = frame; g.fillRect(x - 3.5, y - 3.5, w + 7, h + 7);
  const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, '#647f8e'); l.addColorStop(.5, '#384a56'); l.addColorStop(1, '#2a363e'); g.fillStyle = l; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y, w, 3);
  const c = ['#efe9dc', '#e8d7b8', '#dfe5e8', '#d9b9a8', '#c9d3b8'][n % 5], k = n % 4; if (k === 3) { for (let q = 0; q < h * .55; q += 4) { g.fillStyle = q % 8 ? '#dcd8ce' : '#c8c3b7'; g.fillRect(x, y + q, w, 4); } }
  else for (const d of k === 0 ? [0, 1] : k === 1 ? [0] : [0, 1]) { const q = w * (k === 2 ? .34 : .2), X = d ? x + w - q : x; g.fillStyle = c; g.globalAlpha = .88; g.fillRect(X, y, q, h); g.globalAlpha = .16; g.fillStyle = '#5a4634'; for (let u = 2; u < q; u += 4.5) g.fillRect(X + u, y, 1.6, h); g.globalAlpha = 1; }
  g.fillStyle = frame; g.fillRect(x + w / 2 - 2, y, 4, h); g.fillRect(x, y + h * .3 - 1, w / 2, 2); g.fillStyle = 'rgba(40,40,40,.3)'; g.fillRect(x + w / 2 + 2, y, 1, h); g.fillStyle = '#9aa0a2'; g.fillRect(x + w / 2 - .7, y + h * .55, 1.5, 6);
  g.fillStyle = '#e4dfd4'; g.fillRect(x - 8, y + h + 3.5, w + 16, 4.5); g.fillStyle = '#fbf9f4'; g.fillRect(x - 8, y + h + 3.5, w + 16, 1.2); g.fillStyle = 'rgba(40,30,20,.28)'; g.fillRect(x - 6, y + h + 8, w + 13, 3); for (const [X, W1, l, a] of [[x - 10, 10, 34, .08], [x + w, 10, 29, .07]]) { const q = g.createLinearGradient(0, y + h + 9, 0, y + h + 9 + l); q.addColorStop(0, `rgba(86,68,48,${a})`); q.addColorStop(1, 'rgba(86,68,48,0)'); g.fillStyle = q; g.fillRect(X, y + h + 9, W1, l); }
  own(g, x - 3.5, y - 3.5, w + 7, h + 7); own(g, x - 8, y + h + 3.5, w + 16, 4.5);
  const e = k === 3 ? h * .56 : 0, a = k === 2 ? .35 : .21; glassy(g, x + w * a, y + e, w * (.5 - a) - 2, h - e); glassy(g, x + w / 2 + 3, y + e, k === 3 || k === 1 ? w / 2 - 3 : w * (.5 - a) - 3, h - e);
  if (n % 5 === 2) for (let q = 0; q < 3; q++) { const X = x + w * (.2 + q * .28); g.fillStyle = '#b5653c'; g.fillRect(X - 4, y + h - 2, 9, 6); g.fillStyle = '#4f8a3c'; g.beginPath(); g.arc(X, y + h - 5, 5.5, 0, 7); g.fill(); g.fillStyle = ['#e0483e', '#f0a5bd', '#f3d04a'][q]; for (const d of [-3, 1, 4]) { g.beginPath(); g.arc(X + d, y + h - 7 + (d & 1) * 2, 1.8, 0, 7); g.fill(); } }
}
// plaster with trowel marks, rain streaks and a slab line at every floor; drawn twice as large as its units
const wallPaper = (w, h, f) => canvas(w * 4, h * 4, g => {
  g.scale(2, 2); g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, w * 2, h * 2); speck(g, w * 2, h * 2, 1500, .035); for (let i = 0; i < 40; i++) { const x = R() * w * 2, y = R() * h * 2, l = 10 + R() * 34; g.fillStyle = `rgba(${R() < .6 ? '110,95,78' : '255,255,255'},${.02 + R() * .035})`; g.fillRect(x, y, 2 + R() * 7, l); }
  for (const [x, y, r, c] of [[.02, .55, .075, '250,246,238,.5'], [.52, .07, .06, '120,106,90,.13'], [.97, .93, .07, '120,106,90,.15'], [.5, .97, .05, '250,246,238,.42']]) { g.fillStyle = `rgba(${c})`; g.beginPath(); for (let k = 0; k < 11; k++) { const a = k * .571, q = r * (1 + .22 * Math.sin(k * 2.3 + x * 40) + .1 * Math.sin(k * 5.1 + y * 30)); g.lineTo(x * w * 2 + Math.cos(a) * q * 260, y * h * 2 + Math.sin(a) * q * 190); } g.fill(); }
  for (const v of [0, 1]) { g.fillStyle = 'rgba(105,92,78,.20)'; g.fillRect(0, v * h + h - 6, w * 2, 2); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, v * h + h - 7.2, w * 2, 1.2); for (const u of [0, 1]) { g.save(); g.translate(u * w, v * h); f(g, u + v * 2); g.restore(); } }
});
const split = (g, x, y) => { { const l = g.createLinearGradient(0, y + 22, 0, y + 52); l.addColorStop(0, 'rgba(96,62,34,.15)'); l.addColorStop(1, 'rgba(96,62,34,0)'); g.fillStyle = l; g.fillRect(x + 2, y + 22, 7, 24); g.fillRect(x + 22, y + 22, 8, 30); } g.fillStyle = 'rgba(40,30,20,.22)'; g.fillRect(x + 2, y + 3, 32, 21); g.fillStyle = '#f1f1ee'; g.fillRect(x, y, 31, 20); g.fillStyle = '#c9cccb'; g.fillRect(x, y + 17, 31, 3); g.fillStyle = '#6f7677'; g.beginPath(); g.arc(x + 12, y + 9, 7.4, 0, 7); g.fill(); g.strokeStyle = '#d5d8d7'; g.lineWidth = 1; for (const r of [2.5, 5]) { g.beginPath(); g.arc(x + 12, y + 9, r, 0, 7); g.stroke(); } g.fillStyle = '#b9bdbc'; for (let k = 0; k < 4; k++) g.fillRect(x + 22, y + 3 + k * 3.4, 7, 1.3); own(g, x, y, 31, 20); g.fillStyle = '#8d9192'; g.fillRect(x + 4, y + 20, 2, 4); g.fillRect(x + 25, y + 20, 2, 4); g.strokeStyle = '#dcdad4'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 30, y + 4); g.lineTo(x + 37, y + 4); g.lineTo(x + 37, y - 22); g.stroke(); };
// one window axis (3.3 m) by one floor (3.1 m); the picture holds 2 x 2 of them, all different
export const house = () => wallPaper(128, 128, (g, n) => { pane(g, 38, 34, 52, 54, [0, 6, 2, 5][n]); if (n === 1) split(g, 98, 66); });
// 6.6 m: two windows and mostly an air conditioner; 2 x 2 of them as well
export const flat = () => wallPaper(256, 128, (g, n) => {
  pane(g, 26, 30, 66, 58, [4, 2, 9, 6][n]); pane(g, 160, 30, 50, 58, [1, 7, 0, 3][n]); if (n !== 2) split(g, 106, 74); else { g.strokeStyle = '#a9adac'; g.lineWidth = 2; g.beginPath(); g.moveTo(126, 92); g.lineTo(126, 78); g.stroke(); g.fillStyle = '#dfe1df'; g.beginPath(); g.ellipse(124, 72, 9, 11, .3, 0, 7); g.fill(); g.strokeStyle = '#8d9192'; g.lineWidth = 1; g.beginPath(); g.moveTo(124, 72); g.lineTo(114, 68); g.stroke(); }
  g.fillStyle = 'rgba(120,108,94,.32)'; g.fillRect(228, 0, 3.5, 128);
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
// what the sign says: invented names
const SIGN = { 'MARKET': 'ÇINAR MARKET', 'FIRIN': 'HARMAN FIRIN', 'KUAFÖR': 'KUAFÖR NİL', 'BERBER': 'BERBER CEMAL', 'KEBAP': 'OCAKBAŞI', 'CAFE': 'GÖLGE KAHVEHANE', 'PASTANE': 'FISTIK PASTANE', 'KIRTASİYE': 'KALEM KIRTASİYE', 'GİYİM': 'İPEK GİYİM', 'OPTİK': 'BERRAK OPTİK', 'TELEFON': 'CEP DURAĞI', 'EMLAK': 'ANAHTAR EMLAK', 'MOBİLYA': 'CEVİZ MOBİLYA', 'YAPI': 'TUĞLA YAPI', 'OTO': 'USTA OTO', 'BANKA': 'BANKAMATİK', 'KURS': 'BAŞAK KURS', 'ÇEYİZ': 'DANTEL ÇEYİZ', 'KASAP': 'KASAP HALİL', 'MANAV': 'BAHÇE MANAV', 'ÇİĞKÖFTE': 'ACILI ÇİĞKÖFTE', 'BÜFE': 'KÖŞE BÜFE', 'KLİNİK': 'DİŞ KLİNİĞİ', 'YIKAMA': 'KÖPÜK YIKAMA', 'SPOR': 'PAZU SPOR', 'ELEKTRONİK': 'KABLO ELEKTRONİK', 'DÖNER': 'KÖZ DÖNER', 'PİZZA': 'PİZZA FIRINI', 'DÜĞÜN': 'GELİN EVİ' };
export const signColor = k => { const q = SHOP[k] || SHOP.EMLAK; return q[0] === '#f4f4f1' || q[0] === '#e9f1f4' ? q[1] : q[0]; };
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
      g.fillStyle = ink; g.textAlign = 'center'; let f = 40; do g.font = `700 ${f}px "Barlow Semi Condensed",Arial,sans-serif`; while (g.measureText(SIGN[name] || name).width > 232 && (f -= 2) > 18); g.fillText(SIGN[name] || name, x + 128, y + 33 + f * .36);
      if (awn) for (let k = 0; k < 12; k++) { g.fillStyle = k % 2 ? '#f6f2e8' : c === '#4a3528' ? '#8a5a3a' : c; const q = 256 / 12; g.fillRect(x + k * q, y + 58, q + .5, 16); g.beginPath(); g.arc(x + (k + .5) * q, y + 74, q / 2, 0, Math.PI); g.fill(); }
      glassy(g, x + 18, y + 84, 220, 152); glassy(g, x, y + 12, 256, 42);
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
const strew = (g, w, h, n, f) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h; for (const dx of x < 40 ? [0, w] : x > w - 40 ? [0, -w] : [0]) for (const dy of y < 40 ? [0, h] : y > h - 40 ? [0, -h] : [0]) f(x + dx, y + dy, i); } };
const wrap = (g, w, h, x, y, r, f) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) if (x + dx > -r && x + dx < w + r && y + dy > -r && y + dy < h + r) f(x + dx, y + dy); };
const cloud = (g, w, h, n, r0, r1, c) => { for (let i = 0; i < n; i++) { const r = r0 + R() * (r1 - r0), q = c[i % c.length]; wrap(g, w, h, R() * w, R() * h, r, (x, y) => { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, `rgba(${q})`); l.addColorStop(1, `rgba(${q.slice(0, q.lastIndexOf(','))},0)`); g.fillStyle = l; g.fillRect(x - r, y - r, 2 * r, 2 * r); }); } };
// the stones in the bitumen: dark gaps, pale faces
const gravel = (g, x, y, w, h, n, k = 1) => { for (let i = 0; i < n; i++) { const v = R(); g.fillStyle = v < .52 ? `rgba(34,34,40,${(.05 + R() * .13) * k})` : v < .97 ? `rgba(255,252,242,${(.06 + R() * .2) * k})` : `rgba(214,190,150,${.3 * k})`; const s = R() < .74 ? 1 : 2; g.fillRect(x + R() * w, y + R() * h, s, R() < .5 ? s : 1); } };
const crack = (g, x, y, a, n, step, bend) => { g.beginPath(); g.moveTo(x, y); for (let i = 0; i < n; i++) { a += (R() - .5) * bend; x += Math.cos(a) * step; y += Math.sin(a) * step; g.lineTo(x, y); } g.stroke(); };
export const asphalt = () => canvas(512, 512, (g, w, h) => {
  g.fillStyle = '#e6e5e4'; g.fillRect(0, 0, w, h); cloud(g, w, h, 30, 30, 110, ['20,20,26,.085', '255,252,244,.10', '60,44,26,.05']); cloud(g, w, h, 6, 9, 18, ['18,16,20,.12']); gravel(g, 0, 0, w, h, 30000, .72);
  g.lineCap = g.lineJoin = 'round'; const at = () => 90 + R() * 330;
  for (const [x, y, a] of [[at(), at(), .3], [at(), at(), 1.9]]) { g.strokeStyle = 'rgba(22,21,25,.30)'; g.lineWidth = 1; crack(g, x, y, a, 10, 7, .9); }
  // cracks that were sealed with bitumen: short, pale and smooth, otherwise they look like drawing faults far away
  let x = 70, y = 150, a = .2; for (const [lw, c] of [[2.2, 'rgba(38,37,41,.17)']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 20; i++) { a += (R() - .5) * .8; a *= .9; if (i > 8) continue; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); } g.stroke(); g.lineWidth = 1.6; crack(g, x - 60, y - 6, 1.5, 6, 9, .7); }
});
// things let into a road, 2 x 2 pictures: lid of a sewer, fresh patch, grating at the kerb, old patch with a net of cracks. Order in COVER.
export const COVER = { old: [0, 0], lid: [0, 1], patch: [1, 1], grate: [1, 0] };
export const covers = () => canvas(512, 512, (g, w, h) => {
  g.fillStyle = '#e2e1e0'; g.fillRect(0, 0, w, h); gravel(g, 0, 0, w, h, 20000); g.lineJoin = g.lineCap = 'round';
  // lid (top left)
  g.fillStyle = 'rgba(40,38,40,.30)'; g.fillRect(10, 10, 236, 236); gravel(g, 10, 10, 236, 236, 5000); g.strokeStyle = 'rgba(20,19,22,.6)'; g.lineWidth = 4; g.strokeRect(11, 11, 234, 234);
  g.save(); g.translate(128, 128); g.fillStyle = '#4a4744'; g.beginPath(); g.arc(0, 0, 96, 0, 7); g.fill(); g.strokeStyle = '#a39d95'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 93, 0, 7); g.stroke(); g.strokeStyle = '#1d1c1c'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 85, 0, 7); g.stroke(); g.fillStyle = '#7d7872'; g.beginPath(); g.arc(0, 0, 83, 0, 7); g.fill();
  g.beginPath(); g.arc(0, 0, 80, 0, 7); g.clip(); for (let y = -80; y < 80; y += 16) for (let x = -80; x < 80; x += 16) { g.fillStyle = (x + y) / 16 & 1 ? '#a49e96' : '#5a5652'; g.fillRect(x + 2, y + 2, 12, 12); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x + 2, y + 2, 12, 2); } g.fillStyle = '#8b857e'; g.beginPath(); g.arc(0, 0, 24, 0, 7); g.fill(); g.strokeStyle = '#3c3937'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#1b1a1a'; for (const q of [-58, 58]) g.fillRect(q - 9, -4, 18, 8); g.fillStyle = 'rgba(120,70,30,.14)'; g.fillRect(-90, -90, 180, 180); g.restore();
  // fresh patch (top right)
  g.fillStyle = 'rgba(30,30,36,.40)'; g.fillRect(266, 10, 236, 236); gravel(g, 266, 10, 236, 236, 7000, .8); g.strokeStyle = 'rgba(16,16,19,.62)'; g.lineWidth = 7; g.strokeRect(267, 11, 234, 234);
  // old patch (bottom left)
  g.fillStyle = 'rgba(255,250,240,.24)'; g.fillRect(10, 266, 236, 236); g.strokeStyle = 'rgba(30,29,33,.5)'; g.lineWidth = 3; g.strokeRect(11, 267, 234, 234); g.save(); g.beginPath(); g.rect(12, 268, 232, 232); g.clip(); g.lineWidth = 1.6; g.strokeStyle = 'rgba(28,27,31,.42)'; for (let i = 0; i < 9; i++) { crack(g, 10, 275 + i * 27, 0, 24, 11, .9); crack(g, 20 + i * 27, 264, 1.57, 24, 11, .9); } g.restore();
  // grating (bottom right)
  g.fillStyle = '#9b968e'; g.fillRect(262, 262, 244, 244); g.fillStyle = '#5c5854'; g.fillRect(274, 274, 220, 220); for (let x = 282; x < 486; x += 23) { g.fillStyle = '#121212'; g.fillRect(x, 284, 13, 95); g.fillRect(x, 391, 13, 95); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x - 3, 284, 2, 202); }
});
// road paint that tyres have worn thin
export const paint = () => canvas(512, 512, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); cloud(g, w, h, 22, 20, 80, ['90,88,86,.16', '120,110,96,.12']);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(96,94,95,${.12 + R() * .4})`; const s = 1 + R() * R() * 5; g.fillRect(R() * w, R() * h, s, s * (.5 + R())); }
  g.lineCap = 'round'; g.strokeStyle = 'rgba(86,84,86,.34)'; g.lineWidth = 1.6; for (let i = 0; i < 9; i++) crack(g, R() * w, R() * h, R() * 6, 10, 9, 1.1);
});
// dry ground: dust, small stones, a few cracks and blades of straw
export const soil = () => canvas(512, 512, (g, w, h) => {
  g.fillStyle = '#dedad2'; g.fillRect(0, 0, w, h); cloud(g, w, h, 46, 18, 90, ['96,66,34,.13', '255,246,222,.17', '92,98,46,.11']); gravel(g, 0, 0, w, h, 15000, .8);
  g.lineCap = 'round'; for (let i = 0; i < 46; i++) { g.strokeStyle = 'rgba(84,58,34,.17)'; g.lineWidth = .8 + R(); crack(g, R() * w, R() * h, R() * 6.3, 5 + R() * 6, 6, 1.4); }
  strew(g, w, h, 460, (x, y, i) => { const r = .8 + (i * 7 % 10) * .25; g.fillStyle = 'rgba(60,42,26,.34)'; g.beginPath(); g.ellipse(x + 1, y + 1.2, r * 1.2, r, 0, 0, 7); g.fill(); g.fillStyle = i % 3 ? '#efe9dc' : '#c9bda8'; g.beginPath(); g.ellipse(x, y, r * 1.15, r * .85, 0, 0, 7); g.fill(); });
  for (let i = 0; i < 1500; i++) { const x = R() * w, y = R() * h, a = R() * 6.3, l = 2 + R() * 5; g.strokeStyle = i % 3 ? 'rgba(250,236,186,.34)' : 'rgba(110,112,58,.34)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
});
export const lawn = () => canvas(512, 512, (g, w, h) => {
  g.fillStyle = '#cfcfc0'; g.fillRect(0, 0, w, h); cloud(g, w, h, 54, 20, 95, ['44,70,24,.20', '255,240,168,.20', '120,92,48,.13', '60,92,40,.15']);
  for (let i = 0; i < 13000; i++) { const x = R() * w, y = R() * h, a = -1.57 + (R() - .5) * 1.9, l = 4 + R() * 9, v = R(); g.strokeStyle = v < .5 ? `rgba(52,74,26,${.08 + R() * .17})` : v < .93 ? `rgba(248,252,190,${.08 + R() * .2})` : `rgba(214,182,110,${.2 + R() * .2})`; g.lineWidth = .9 + R() * 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  for (let i = 0; i < 30; i++) { const x = R() * w, y = R() * h; g.fillStyle = 'rgba(50,80,26,.30)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.26) * 3, y + Math.sin(k * 1.26) * 3, 2.3, 0, 7); g.fill(); } }
  for (let i = 0; i < 30; i++) { g.fillStyle = ['#fff', '#fff6b8', '#ffe27a'][i % 3]; g.beginPath(); g.arc(R() * w, R() * h, 1.7, 0, 7); g.fill(); }
});
export const furrow = () => canvas(64, 64, (g, w, h) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, w, h); for (let x = 0; x < 64; x += 16) { const l = g.createLinearGradient(x, 0, x + 16, 0); l.addColorStop(0, 'rgba(0,0,0,.2)'); l.addColorStop(.5, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = l; g.fillRect(x, 0, 16, h); } speck(g, w, h, 200, .1); });
// small interlocking blocks, as laid on most pavements of Ceyhan
export const paving = () => canvas(512, 512, (g, w, h) => {
  g.fillStyle = '#8f8a80'; g.fillRect(0, 0, w, h); const W2 = 32, H2 = 16;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) { const q = R(), v = 206 + q * 40, red = y % 8 === 0, X = x * W2 + (y % 2) * 16, Y = y * H2, t = R(), c = red ? [v - 2, v - 54, v - 72] : t < .05 ? [v - 44, v - 47, v - 52] : t < .1 ? [v + 6, v - 2, v - 20] : [v, v - 3, v - 9];
    for (const d of X + W2 > w ? [0, -w] : [0]) { g.fillStyle = `rgb(${c.map(Math.round)})`; g.fillRect(X + d + 1, Y + 1, W2 - 2, H2 - 2); g.fillStyle = 'rgba(255,255,255,.30)'; g.fillRect(X + d + 1, Y + 1, W2 - 2, 1.5); g.fillRect(X + d + 1, Y + 1, 1.5, H2 - 2); g.fillStyle = 'rgba(40,30,20,.20)'; g.fillRect(X + d + 1, Y + H2 - 3, W2 - 2, 2); g.fillRect(X + d + W2 - 3, Y + 1, 2, H2 - 2); if (t > .86) { g.fillStyle = 'rgba(70,96,34,.42)'; g.fillRect(X + d + 2, Y + H2 - 1.5, W2 * R(), 2.2); } } }
  cloud(g, w, h, 18, 24, 90, ['60,48,34,.11', '255,250,236,.10']); cloud(g, w, h, 14, 4, 11, ['30,26,24,.24']); gravel(g, 0, 0, w, h, 7000, .6);
});

// leaves: 4 x 2 pictures, the first one is plain so that trunks can use the same material. Order in LEAF.
export const LEAF = { broad: 1, needle: 2, flower: 3, palm: 4, grass: 5, fruit: 6, plane: 7 };
export const leaves = () => { const t = canvas(1024, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h); const cell = (n, f) => { g.save(); g.beginPath(); g.rect(n % 4 * 256 + 3, (n < 4 ? 256 : 0) + 3, 250, 250); g.clip(); g.translate(n % 4 * 256 + 128, (n < 4 ? 256 : 0) + 128); f(); g.restore(); };
  g.fillStyle = '#fff'; g.fillRect(0, 256, 256, 256); const tint = [1, 1, .93]; let hue = tint; const tone = k => `rgb(${hue.map(q => Math.round(255 * k * q)).join()})`;
  const leaf = (x, y, a, l, b, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -b * 1.5, l, 0); g.quadraticCurveTo(0, b * 1.5, -l, 0); g.fill(); g.strokeStyle = 'rgba(0,0,0,.13)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l * .8, 0); g.stroke(); g.restore(); };
  const clump = (n, l, b, R0 = 92) => { for (let i = 0; i < n; i++) { const q = i / n, a = R() * 6.283, r = R0 * Math.sqrt(R()) * (1.06 - q * .3); leaf(Math.cos(a) * r, Math.sin(a) * r, a + (R() - .5) * 1.8, l * (.75 + R() * .5), b * (.8 + R() * .4), tone(.55 + q * .42 + R() * .06)); } };
  cell(1, () => clump(150, 19, 8)); cell(7, () => clump(95, 25, 14));
  cell(2, () => { for (let i = 0; i < 300; i++) { const q = i / 300, a = R() * 6.283, r = 96 * Math.sqrt(R()); leaf(Math.cos(a) * r, Math.sin(a) * r, a + (R() - .5) * .9, 20, 2.2, tone(.5 + q * .48)); } });
  cell(3, () => { hue = [.5, .7, .4]; clump(150, 20, 5); hue = tint; for (let i = 0; i < 17; i++) { const a = R() * 6.283, r = 84 * Math.sqrt(R()), x = Math.cos(a) * r, y = Math.sin(a) * r, c = ['#ff8fc0', '#ffb3d4', '#ff6fa9', '#ffd6e6'][i % 4]; for (let k = 0; k < 5; k++) { g.fillStyle = c; g.beginPath(); g.ellipse(x + Math.cos(k * 1.257) * 7, y + Math.sin(k * 1.257) * 7, 7, 4.6, k * 1.257, 0, 7); g.fill(); } g.fillStyle = '#fff3c0'; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); } });
  cell(4, () => { g.strokeStyle = '#d9d2b0'; g.lineWidth = 5; g.beginPath(); g.moveTo(-124, 0); g.lineTo(122, 0); g.stroke(); for (let i = 0; i < 46; i++) { const x = -112 + i * 5.1, L = 58 * Math.sin(Math.min(1, (i + 6) / 22) * 1.57) * (i > 36 ? 1 - (i - 36) / 14 : 1); for (const s of [-1, 1]) leaf(x + L * .42, s * L * .5, s * .95, L * .62, 4.4, tone(.68 + .3 * (i % 3) / 2)); } });
  cell(5, () => { for (let i = 0; i < 90; i++) { const x = (R() - .5) * 190, t = 60 + R() * 120, l = (R() - .5) * 60; g.fillStyle = tone(.5 + i / 90 * .5); g.beginPath(); g.moveTo(x - 5, 126); g.quadraticCurveTo(x + l * .3 - 3, 126 - t * .6, x + l, 126 - t); g.quadraticCurveTo(x + l * .3 + 5, 126 - t * .55, x + 5, 126); g.fill(); } });
  cell(6, () => { hue = [.38, .6, .26]; clump(150, 20, 9); hue = tint; for (let i = 0; i < 9; i++) { const a = R() * 6.283, r = 76 * Math.sqrt(R()), x = Math.cos(a) * r, y = Math.sin(a) * r; g.fillStyle = '#e8820f'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.fillStyle = '#ffb648'; g.beginPath(); g.arc(x - 3, y - 4, 4.5, 0, 7); g.fill(); } });
}, false); t.anisotropy = 2; return t; };
export const soon = () => canvas(512, 134, (g, w, h) => { g.fillStyle = '#f6b81f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#20262b'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#20262b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 66px "Barlow Semi Condensed",Arial,sans-serif'; g.fillText('GELİŞTİRİLİYOR', w / 2, h / 2 + 4, w - 60); }, false);
