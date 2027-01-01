// Dashboard: navigation screen, speed dial, lamps, cash and messages.
import { pointAt } from './line.js';
const $ = s => document.querySelector(s), TAU = Math.PI * 2;
export const km = m => m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
export class Hud {
  constructor() { this.nav = $('#nav'); this.dial = $('#dial'); this.last = {}; this.t = 0; }
  refit() { this.dk = null; for (const c of [this.nav, this.dial]) if (c.fit) c.fit.n = 0; }
  text(sel, s) { if (this.last[sel] !== s) { this.last[sel] = s; $(sel).textContent = s; } }
  lamp(id, on) { const k = 'l' + id; if (this.last[k] !== on) { this.last[k] = on; const e = $('#' + id); e.classList.toggle('on', !!on); e.setAttribute('aria-pressed', !!on); } }
  say(s, t = 3.2) { const m = $('#msg'); m.textContent = s; m.classList.add('show'); this.t = t; }
  fit(c) { const o = c.fit ||= { n: 0 }; if (o.n-- > 0) return o.r; o.n = 30; const d = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return o.r = [g, c.clientWidth, c.clientHeight]; }
  update(dt, v, trip, blink, free, fuel) {
    this.text('#fuel', fuel); const g = v.gear === 'R' ? 'R' : v.gear ? '1' : '0'; if (g !== this.ag) { this.ag = g; for (const b of document.querySelectorAll('#auto button')) b.setAttribute('aria-pressed', b.dataset.g === g); } this.text('#speed', `${Math.round(v.kmh)} km/sa`);
    if (this.t > 0 && (this.t -= dt) <= 0) $('#msg').classList.remove('show');
    this.lamp('bLight', v.lights); this.lamp('bWipe', v.wipers); this.lamp('bHaz', v.hazard && blink); this.lamp('bHand', v.hand); this.lamp('bDoor', v.doorOpen); this.lamp('bLeft', blink && (v.hazard || v.signal < 0)); this.lamp('bRight', blink && (v.hazard || v.signal > 0));
    this.text('#knob', v.gear === 'R' ? 'G' : v.gear === 0 ? 'B' : String(v.gear)); this.text('#street', v.road?.name || (v.road ? 'İsimsiz yol' : 'Yol dışı'));
    if (trip) {
      const s = trip.stop, last = trip.next === trip.line.stops.length - 1;
      this.text('#navName', s.name); this.text('#navDist', trip.at ? 'durakta' : km(trip.distance));
      this.text('#navFoot', `Yolcu ${trip.aboard.length} / ${trip.seats}   ${last ? 'Son durak' : `Bekleyen ${s.wait.length}`}`);
      this.text('#cash', trip.line.def.kind === 'servis' ? `Süre ${Math.floor(Math.max(0, trip.left) / 60)}:${String(Math.floor(Math.max(0, trip.left) % 60)).padStart(2, '0')}` : `Kasa ${trip.cash} TL`);
      this.text('#comfort', `Konfor %${Math.round(trip.comfort)}`);
    } else { this.text('#navName', 'Serbest sürüş'); this.text('#navDist', ''); this.text('#navFoot', 'Hat seçmek için menüyü aç'); this.text('#cash', free); this.text('#comfort', ''); }
    if (this.tick = !this.tick) this.drawNav(v, trip); const k = `${Math.round(v.kmh)} ${Math.round(v.rpm * 120)} ${v.gear} ${v.auto}`; if (k !== this.dk || !(this.age = (this.age || 0) + 1 & 31)) { this.dk = k; this.drawDial(v); }
    const b = $('#doorBtn'), show = v.doorOpen ? (!trip || trip.ready || !trip.at) : !!trip?.at && v.kmh < 2 && trip.served !== trip.at; if (b.hidden === show) b.hidden = !show; this.text('#doorBtn', v.doorOpen ? 'Kapıyı kapat' : 'Kapıyı aç');
  }
  drawNav(v, trip) {
    const [g, w, h] = this.fit(this.nav); if (!w) return; g.fillStyle = '#0b0d10'; g.fillRect(0, 0, w, h); const hz = h * .16, by = h * .8;
    const P = (x, z) => { const dx = x - v.x, dz = z - v.z, f = dx * v.fx + dz * v.fz, r = -dx * v.fz + dz * v.fx; return [f, r]; }, E = (f, r) => { const q = 26 / (f + 26); return [w / 2 + r * q * w * .035, hz + (by - hz) * q]; };
    const road = (pts, half, c) => { for (let i = pts.length - 1; i > 0; i--) { let a = pts[i - 1], b = pts[i]; if (a[0] < -8 && b[0] < -8) continue; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * half, ny = dx / l * half; a = [Math.max(-14, a[0]), a[1]]; b = [Math.max(-14, b[0]), b[1]]; g.fillStyle = c; g.beginPath(); [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]].forEach((p, k) => { const q = E(Math.max(-14, p[0]), p[1]); k ? g.lineTo(...q) : g.moveTo(...q); }); g.fill(); } };
    if (trip && trip.off < 90) {
      const pts = [], dash = []; for (let d = -16; d < 260; d += d < 60 ? 5 : 12) { const s = trip.s + d; if (s < 0 || s > trip.line.length) continue; const p = pointAt(trip.line, s); pts.push(P(p.x, p.z)); }
      road(pts, 5.6, '#8b9298'); road(pts, 5, '#3f464c'); for (let k = Math.ceil((trip.s - 10) / 12) * 12; k < trip.s + 120; k += 12) { const a = pointAt(trip.line, k), b = pointAt(trip.line, k + 5); road([P(a.x, a.z), P(b.x, b.z)], .22, '#dfe3e6'); }
      const s = trip.stop, [f, r] = P(s.px, s.pz); if (f > -8 && f < 250) { const [x, y] = E(f, r), q = Math.max(6, 17 * 26 / (f + 26)); g.fillStyle = '#2f7fd6'; g.fillRect(x - q / 2, y - q, q, q); g.fillStyle = '#fff'; g.font = `700 ${q * .85}px Arial`; g.textAlign = 'center'; g.fillText('D', x, y - q * .2); }
    } else if (trip) { const p = pointAt(trip.line, trip.s), [f, r] = P(p.x, p.z); g.save(); g.translate(w / 2, h * .42); g.rotate(Math.atan2(r, f)); g.fillStyle = '#e05a3c'; g.beginPath(); g.moveTo(0, -20); g.lineTo(13, 8); g.lineTo(-13, 8); g.fill(); g.restore(); g.fillStyle = '#fff'; g.font = '600 13px "Barlow Semi Condensed",Arial'; g.textAlign = 'center'; g.fillText('Hatta dön', w / 2, h * .72); return; }
    else { g.fillStyle = '#3f464c'; g.beginPath(); g.moveTo(w * .46, hz); g.lineTo(w * .54, hz); g.lineTo(w * .8, by + 9); g.lineTo(w * .2, by + 9); g.fill(); }
    const [x, y] = E(0, 0), q = h * .1; g.fillStyle = '#ffab1f'; g.beginPath(); g.moveTo(x, y - q * 1.3); g.lineTo(x + q * .8, y + q * .7); g.lineTo(x, y + q * .25); g.lineTo(x - q * .8, y + q * .7); g.fill();
  }
  drawDial(v) {
    const [g, w] = this.fit(this.dial); if (!w) return; const r = w / 2, a0 = Math.PI * .75, a1 = Math.PI * 2.25, at = k => a0 + (a1 - a0) * k; g.clearRect(0, 0, w, w); g.fillStyle = '#15181b'; g.beginPath(); g.arc(r, r, r - 1, 0, TAU); g.fill(); g.strokeStyle = '#7c8287'; g.lineWidth = 2; g.stroke();
    g.lineWidth = w * .085; const arc = (a, b, c) => { g.strokeStyle = c; g.beginPath(); g.arc(r, r, r * .8, at(a), at(b)); g.stroke(); }; arc(0, .84, '#2a3036'); arc(.86, 1, '#6d2019'); const k = Math.min(1, v.rpm); arc(0, Math.max(.01, Math.min(k, .84)), '#3a9bea'); if (k > .86) arc(.86, k, '#f0432e');
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `600 ${w * .32}px "Barlow Semi Condensed",Arial`; g.fillText(Math.round(v.kmh), r, r * 1.1); g.font = `500 ${w * .125}px "Barlow Semi Condensed",Arial`; g.fillText('km/sa', r, r * 1.36); g.fillStyle = '#ffab1f'; g.font = `600 ${w * .17}px "Barlow Semi Condensed",Arial`; g.fillText((v.auto ? 'O·' : '') + (v.gear === 'R' ? 'G' : v.gear || 'B'), r, r * 1.74);
  }
}
