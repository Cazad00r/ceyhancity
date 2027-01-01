// "Fotoğraf modu": the game stands still, one finger turns the camera round the vehicle, two fingers zoom. The picture is taken in the same
// moment in which it is drawn, because the canvas is empty right after (iPhone); then it can be shared or saved, with a small name plate.
const $ = s => document.querySelector(s), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TIMES = [['gunduz', 'Gündüz'], ['aksam', 'Akşamüstü'], ['gece', 'Gece']];
export class Photo {
  // on: draw() one frame now, time(name), back(), dirty() draw again, plate() [line, neighbourhood], clear(angle) how much stands in the way there
  constructor(canvas, on) {
    this.canvas = canvas; this.on = on; this.a = 2.5; this.up = .16; this.d = 9; this.high = 1.3; this.time = 'gunduz'; this.hands = new Map(); this.file = null;
    const pad = $('#phPad'), two = () => { const [a, b] = [...this.hands.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    pad.onpointerdown = e => { pad.setPointerCapture?.(e.pointerId); this.hands.set(e.pointerId, [e.clientX, e.clientY]); }; pad.onpointerup = pad.onpointercancel = pad.onlostpointercapture = e => this.hands.delete(e.pointerId);
    pad.onpointermove = e => {
      const h = this.hands.get(e.pointerId); if (!h) return; const n = this.hands.size;
      if (n === 1) { this.a -= (e.clientX - h[0]) * .006; this.up = clamp(this.up + (e.clientY - h[1]) * .004, -.02, 1.35); h[0] = e.clientX; h[1] = e.clientY; }
      else { const w = two(); h[0] = e.clientX; h[1] = e.clientY; const q = two(); this.d = clamp(this.d * w[0] / Math.max(20, q[0]), 3.6, 38); this.high = clamp(this.high + (q[2] - w[2]) * .006 * this.d / 9, .4, 5); } on.dirty();
    };
    pad.addEventListener('wheel', e => { e.preventDefault(); this.d = clamp(this.d * (1 + e.deltaY * .001), 3.6, 38); on.dirty(); }, { passive: false });
    $('#phTime').onclick = () => { const k = (TIMES.findIndex(t => t[0] === this.time) + 1) % TIMES.length; this.set(TIMES[k][0]); }; $('#phBack').onclick = () => { if (!$('#phShot').hidden) return this.again(); on.back(); }; $('#phTake').onclick = () => this.take(); $('#phShare').onclick = () => this.share(); $('#phSave').onclick = () => this.save();
  }
  set(t) { this.time = t; $('#phTime span').textContent = TIMES.find(q => q[0] === t)[1]; this.on.time(t); this.on.dirty(); }
  open(time) {
    this.again(); this.hands.clear(); this.d = innerWidth < innerHeight ? 12 : 9; let best = 1e9; for (const a of [2.5, -2.5, 2.1, -2.1, 2.85, -2.85, 1.6, -1.6, .7, -.7]) { const n = this.on.clear(a); if (n < best) { best = n; this.a = a; } }
    this.set(TIMES.some(t => t[0] === time) ? time : 'aksam');
  }
  again() { $('#phShot').hidden = true; $('#phBar').hidden = false; this.file = null; if (this.url) URL.revokeObjectURL(this.url); this.url = null; $('#phImg').removeAttribute('src'); }
  async take() {
    if (this.busy) return; this.busy = true;
    try {
      const c = document.createElement('canvas'), g = c.getContext('2d'); this.on.draw(); const w = c.width = this.canvas.width, h = c.height = this.canvas.height; g.drawImage(this.canvas, 0, 0); this.sign(g, w, h);
      const blob = await new Promise(k => c.toBlob(k, 'image/jpeg', .93)); c.width = c.height = 0; if (!blob || $('#photo').hidden) return; this.again(); this.file = new File([blob], 'ceyhan-dolmus.jpg', { type: 'image/jpeg' }); this.url = URL.createObjectURL(blob); $('#phImg').src = this.url;
      let can = false; try { can = !!navigator.canShare?.({ files: [this.file] }); } catch { /* old phone */ } $('#phShare').hidden = !can; $('#phNote').textContent = ''; $('#phShot').hidden = false; $('#phBar').hidden = true;
    } finally { this.busy = false; }
  }
  // the name plate: like the board in the windscreen, with a narrow kilim border
  sign(g, w, h) {
    const u = Math.min(w, h) / 100, [a, b] = this.on.plate(), x = 3.5 * u, H = 9.6 * u, y = h - 3.5 * u - H; g.font = `600 ${4.1 * u}px "Saira Extra Condensed",Arial`; const t = g.measureText(a).width; g.font = `400 ${2.9 * u}px "Saira Extra Condensed",Arial`; const W = Math.max(t, g.measureText(b).width) + 9 * u;
    g.fillStyle = 'rgba(14,10,18,.82)'; g.fillRect(x, y, W, H); for (let k = 0, s = 1.6 * u; k * s < H - .1; k++) { const q = y + k * s; g.fillStyle = k % 2 ? '#1f8f8a' : '#c0392b'; g.beginPath(); g.moveTo(x, q); g.lineTo(x + 2.4 * u, q + s / 2); g.lineTo(x, q + s); g.fill(); g.fillStyle = '#f0b040'; g.beginPath(); g.moveTo(x + 2.4 * u, q); g.lineTo(x + 1.2 * u, q); g.lineTo(x + 2.4 * u, q + s / 2); g.fill(); }
    g.textBaseline = 'alphabetic'; g.fillStyle = '#ffb648'; g.font = `600 ${4.1 * u}px "Saira Extra Condensed",Arial`; g.fillText(a, x + 5 * u, y + 4.7 * u); g.fillStyle = '#f3ead9'; g.font = `400 ${2.9 * u}px "Saira Extra Condensed",Arial`; g.fillText(b, x + 5 * u, y + 8.1 * u);
  }
  async share() { try { await navigator.share({ files: [this.file] }); } catch (e) { if (e.name !== 'AbortError') this.save(); } }
  save() { if (!this.url) return; const a = document.createElement('a'); a.href = this.url; a.download = 'ceyhan-dolmus.jpg'; document.body.append(a); a.click(); a.remove(); $('#phNote').textContent = 'Kaydedildi. Resme basılı tutup da kaydedebilirsin'; }
}
