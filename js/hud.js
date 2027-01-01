// The driving screen: navigation card, values, messages, prompts, switches and the speed dial.
import { Nav, metres } from './nav.js';
const $ = s => document.querySelector(s), TAU = Math.PI * 2, FONT = '"Barlow Semi Condensed",Arial';
export const km = m => m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
const clockOf = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
// arrows of the navigation, for a right turn; left ones are mirrored
const ARROW = {
  on: 'M12 21V4M6 10l6-6 6 6', slight: 'M8 21v-7.500L17 5M10.500 4.500H17.500V11.500', turn: 'M6 21v-8a4.500 4.500 0 0 1 4.500-4.500H19M14 3.500l5 5-5 5', sharp: 'M7 21V4.500L17 15.500M17.500 8.500v7.500H10', back: 'M6 21V9.500a5.500 5.500 0 0 1 11 0V17M12.500 13l4.500 4.500L21.500 13',
  stop: 'M6 21V3.500M6 4.500h11l-2.500 4 2.500 4H6', here: 'M5 12.500l4.500 4.500L19 7', free: 'M12 3.500l6.500 17L12 16.500 5.500 20.500z',
};
// a roundabout drawn with the real direction of the way out: in from below, round against the clock
const roundabout = a => { const x = Math.sin(a), y = -Math.cos(a), P = (r, t = 0) => `${(12 + x * r - y * t).toFixed(1)} ${(11 + y * r + x * t).toFixed(1)}`; return `M12 22v-6.500A4.500 4.500 0 ${a < 0 ? 1 : 0} 0 ${P(4.5)}L${P(10)}M${P(7, 3)}L${P(10)}L${P(7, -3)}`; };
ARROW.wrong = ARROW.back;
// what kind of message it is decides its color and sign
const SIGN = { info: 'M12 11v6M12 7v.5', good: 'M6 12.500l4 4 8-9', warn: 'M12 6.500v6.500M12 17v.5', bad: 'M7 7l10 10M17 7L7 17', stop: 'M8 20V5M8 6h8.500l-2 3.500 2 3.500H8' };
const KIND = [[/çarptın|Kırmızı ışık|Yayaya dikkat/, 'bad'], [/kaçırdın|kaygan|Yakıt bitti|açılmaz|El freni|Önce |için önce|değişmez|düşük güç|geliştiriliyor/, 'warn'], [/durağına yanaş|Sıradaki durak/, 'stop'], [/yola geri kondu|tamam/, 'good']];
const RANK = { bad: 2, warn: 1 };
export class Hud {
  constructor() { this.nav = new Nav(); this.map = $('#nav'); this.dial = $('#dial'); this.last = {}; this.t = 0; this.slow = 9; for (const c of [this.map, this.dial]) new ResizeObserver(() => { c.size = null; }).observe(c); }
  refit() { this.nav.ready(); this.dk = null; this.map.size = this.dial.size = null; }
  text(sel, s) { if (this.last[sel] !== s) { this.last[sel] = s; $(sel).textContent = s; } }
  flag(sel, name, on) { const k = sel + name; if (this.last[k] !== !!on) { this.last[k] = !!on; $(sel).classList.toggle(name, !!on); } }
  show(sel, on) { const k = sel + '?'; if (this.last[k] !== !!on) { this.last[k] = !!on; $(sel).hidden = !on; } }
  lamp(id, on) { const k = 'l' + id; if (this.last[k] !== on) { this.last[k] = on; const e = $('#' + id); e.classList.toggle('on', !!on); e.setAttribute('aria-pressed', !!on); } }
  // a small thing never pushes a serious one off the screen; it waits for its turn
  say(s, t = 3.2, kind = KIND.find(k => k[0].test(s))?.[1] || 'info') {
    if (this.t > 0 && this.age < 1.6 && (RANK[this.kind] || 0) > (RANK[kind] || 0)) { this.later = [s, t, kind]; return; }
    const m = $('#msg'); this.kind = kind; this.age = 0; this.t = t; m.querySelector('span').textContent = s; m.querySelector('path').setAttribute('d', SIGN[kind]); m.className = `show ${kind}`; const e = m.firstElementChild; e.style.animation = 'none'; e.offsetWidth; e.style.animation = '';
  }
  fit(c) { if (c.size) return c.size; const d = Math.min(c === this.map ? 2.5 : 2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, W = Math.round(w * d), H = Math.round(h * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const g = c.getContext('2d', c === this.map ? { alpha: false } : undefined); return c.size = [g, w, h, d]; }
  update(dt, v, trip, blink, save, tank) {
    const g = v.gear === 'R' ? 'R' : v.gear ? '1' : '0'; if (g !== this.ag) { this.ag = g; for (const b of document.querySelectorAll('#auto button')) b.setAttribute('aria-pressed', b.dataset.g === g); }
    this.age += dt; if (this.t > 0 && (this.t -= dt) <= 0) { if (this.later) { const l = this.later; this.later = null; this.t = 0; this.say(...l); } else $('#msg').classList.remove('show'); }
    this.lamp('bLight', v.lights); this.lamp('bWipe', v.wipers); this.lamp('bHaz', v.hazard && blink); this.lamp('bHand', v.hand); this.lamp('bDoor', v.doorOpen); this.lamp('bLeft', blink && (v.hazard || v.signal < 0)); this.lamp('bRight', blink && (v.hazard || v.signal > 0));
    this.text('#knob', v.gear === 'R' ? 'G' : v.gear === 0 ? 'B' : String(v.gear)); this.text('#kmh', `${Math.round(v.kmh)} km/sa`);
    if ((this.slow += dt) > .12) { this.values(v, trip, save, tank); this.guide(this.nav.think(this.slow, v, trip), trip); this.slow = 0; }
    // the moving map: at most 30 pictures a second, the vehicle's own screen 4
    this.gap = (this.gap || 0) + dt; if (this.gap > .031) { this.gap = 0; const [q, w, h, d] = this.fit(this.map); if (w) this.nav.draw(q, w, h, d, v); }
    const k = `${Math.round(v.kmh)} ${Math.round(v.rpm * 90)} ${v.gear}`; if (k !== this.dk) { this.dk = k; this.drawDial(v); }
    const open = v.doorOpen ? (!trip || trip.ready || !trip.at) : !!trip?.at && v.kmh < 2 && trip.served !== trip.at; this.show('#doorBtn', open); this.text('#doorBtn span', v.doorOpen ? 'Kapıyı kapat' : 'Kapıyı aç');
    const o = this.nav.info, hint = !trip || open ? '' : trip.at ? v.doorOpen ? 'Yolcular inip biniyor' : trip.served === trip.at ? '' : 'Dur' : o.stop < 70 && !o.lost && o.kind !== 'wrong' ? 'Sağa yanaş' : ''; this.show('#hint', hint); if (hint) this.text('#hint', hint);
  }
  values(v, trip, save, tank) {
    const serv = trip?.line.def.kind === 'servis', fuel = Math.ceil(save.fuel / tank * 100), c = trip ? Math.round(trip.comfort) : 0; this.text('#cash b', `${serv || !trip ? save.total : trip.cash} TL`); this.show('#time', serv); if (serv) { this.text('#time b', clockOf(trip.left)); this.flag('#time', 'low', trip.left < 60); }
    this.show('#riders', trip); this.show('#comfort', trip); if (trip) { this.text('#riders b', `${trip.aboard.length}/${trip.seats}`); this.text('#comfort b', `%${c}`); this.flag('#comfort', 'mid', c < 80 && c >= 50); this.flag('#comfort', 'low', c < 50); }
    const sick = save.health < 30; this.text('#fuel b', sick ? `Araç %${Math.ceil(save.health)}` : `%${fuel}`); this.flag('#fuel', 'low', sick || fuel < 15);
  }
  guide(o, trip) {
    const kind = o.kind, mirror = o.a < 0 && ['slight', 'turn', 'sharp', 'back', 'wrong'].includes(kind), key = kind + mirror + (kind === 'round' ? o.a.toFixed(1) : ''); if (key !== this.ik) { this.ik = key; const s = $('#navIcon'); s.firstElementChild.setAttribute('d', kind === 'round' ? roundabout(o.a) : ARROW[kind]); s.style.transform = mirror ? 'scaleX(-1)' : ''; $('#scr').dataset.k2 = kind; }
    this.text('#navDist', kind === 'here' ? 'Duraktasın' : kind === 'free' ? 'Serbest sürüş' : kind === 'wrong' ? 'Ters yön' : metres(o.dist)); this.text('#navName', kind === 'free' ? o.road : kind === 'on' ? `Düz git${o.road ? ', ' + o.name : ''}` : o.name); this.text('#street', o.road); this.flag('#scr', 'lost', o.lost); this.show('#navFoot', trip); this.show('#navLeft', trip);
    if (trip) { const s = trip.stop, n = trip.line.stops.length; this.text('#navNo', String(trip.next + 1)); this.text('#navStop', s.name); this.text('#navStopDist', kind === 'here' ? `${trip.next + 1}/${n}` : metres(o.stop)); this.text('#navLeft', `${km(o.left)}, ${o.min} dk`); }
  }
  // the same navigation on the vehicle's own screen, four pictures a second and only while the driver can see it
  screen(bus, on, dt, v) {
    const t = bus.glass; if (!on || !t || (this.wait = (this.wait || 0) - dt) > 0) return; this.wait = .25; const c = t.image, w = c.width / 1.6, h = c.height / 1.6, g = c.getContext('2d'), o = this.nav.info, kind = o.kind, hot = kind === 'stop' || kind === 'here', top = h * .27; this.nav.draw(g, w, h, 1.6, v, true); g.setTransform(1.6, 0, 0, 1.6, 0, 0);
    g.fillStyle = hot ? '#ffb01f' : kind === 'wrong' ? '#a8392c' : '#0b6f7f'; g.fillRect(0, 0, w, top); g.save(); g.translate(top * .2, top * .12); const k = top * .76 / 24; g.scale(k, k); if (o.a < 0 && kind !== 'round') { g.translate(24, 0); g.scale(-1, 1); } g.lineWidth = 2.8; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = hot ? '#241a05' : '#fff'; g.stroke(new Path2D($('#navIcon path').getAttribute('d'))); g.restore();
    g.fillStyle = hot ? '#241a05' : '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `700 ${top * .62}px ${FONT}`; g.fillText(this.last['#navDist'], top * 1.15, top * .54); g.fillStyle = 'rgba(13,24,34,.9)'; g.fillRect(0, h - top * .7, w, top * .7); g.fillStyle = '#fff'; g.font = `600 ${top * .44}px ${FONT}`; g.fillText(this.nav.trip ? this.nav.trip.stop.name : o.road, top * .22, h - top * .33, w - top * .4); t.needsUpdate = true;
  }
  drawDial(v) {
    const [g, w, , d] = this.fit(this.dial); if (!w) return; const r = w / 2, a0 = Math.PI * .75, a1 = Math.PI * 2.25, at = k => a0 + (a1 - a0) * k, R = r * .84, top = 100; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, w); g.beginPath(); g.arc(r, r, r - 1, 0, TAU); g.fillStyle = 'rgba(13,24,34,.84)'; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.14)'; g.stroke();
    const arc = (a, b, c, R, l) => { g.lineCap = 'round'; g.lineWidth = l; g.strokeStyle = c; g.beginPath(); g.arc(r, r, R, at(a), at(b)); g.stroke(); }, s = Math.min(1, v.kmh / top), fast = v.kmh > 52; arc(0, 1, 'rgba(255,255,255,.13)', R, w * .06); if (s > .004) arc(0, s, fast ? '#ffb01f' : '#2fc3d1', R, w * .06);
    const t = Math.min(1, v.rpm); arc(0, 1, 'rgba(255,255,255,.08)', R * .86, w * .022); arc(0, Math.max(.01, t), t > .86 ? '#ff5b4a' : '#8fa3b1', R * .86, w * .022);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `700 ${w * .34}px ${FONT}`; g.fillText(Math.round(v.kmh), r, r * 1.13); g.fillStyle = '#a9bac6'; g.font = `500 ${w * .12}px ${FONT}`; g.fillText('km/sa', r, r * 1.38); g.fillStyle = '#ffb01f'; g.font = `700 ${w * .17}px ${FONT}`; g.fillText(v.gear === 'R' ? 'G' : v.gear || 'B', r, r * 1.78);
  }
}
