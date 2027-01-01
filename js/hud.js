// The driving screen: small map, destination board with the next turn and stop, lamps, messages, values and switches.
import { Nav, metres } from './nav.js';
const $ = s => document.querySelector(s), FONT = '"Saira Extra Condensed","Arial Narrow",Arial';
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
  constructor() { this.nav = new Nav(); this.map = $('#nav'); this.last = {}; this.t = 0; this.slow = 9; new ResizeObserver(() => { this.map.size = null; }).observe(this.map); }
  refit() { this.nav.ready(); this.map.size = null; }
  text(sel, s) { if (this.last[sel] !== s) { this.last[sel] = s; $(sel).textContent = s; } }
  flag(sel, name, on) { const k = sel + name; if (this.last[k] !== !!on) { this.last[k] = !!on; $(sel).classList.toggle(name, !!on); } }
  level(sel, n) { const k = sel + '%'; if (this.last[k] !== n) { this.last[k] = n; $(sel).style.setProperty('--k', n + '%'); } }
  show(sel, on) { const k = sel + '?'; if (this.last[k] !== !!on) { this.last[k] = !!on; $(sel).hidden = !on; } }
  lamp(id, on) { const k = 'l' + id; if (this.last[k] !== on) { this.last[k] = on; const e = $('#' + id); e.classList.toggle('on', !!on); e.setAttribute('aria-pressed', !!on); } }
  // a small thing never pushes a serious one off the screen; it waits for its turn
  say(s, t = 3.2, kind = KIND.find(k => k[0].test(s))?.[1] || 'info') {
    if (this.t > 0 && this.age < 1.6 && (RANK[this.kind] || 0) > (RANK[kind] || 0)) { this.later = [s, t, kind]; return; }
    const m = $('#msg'); this.kind = kind; this.age = 0; this.t = t; m.querySelector('span').textContent = s; m.querySelector('path').setAttribute('d', SIGN[kind]); m.className = `show ${kind}`;
  }
  fit(c) { if (c.size) return c.size; const d = Math.min(2.5, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, W = Math.round(w * d), H = Math.round(h * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const g = c.getContext('2d', { alpha: false }); return c.size = [g, w, h, d]; }
  update(dt, v, trip, blink, save, tank) {
    this.age += dt; if (this.t > 0 && (this.t -= dt) <= 0) { if (this.later) { const l = this.later; this.later = null; this.t = 0; this.say(...l); } else $('#msg').classList.remove('show'); }
    this.lamp('bLight', v.lights); this.lamp('bWipe', v.wipers); this.lamp('bHaz', v.hazard && blink); this.lamp('bHand', v.hand); this.lamp('bDoor', v.doorOpen); this.lamp('bLeft', blink && (v.hazard || v.signal < 0)); this.lamp('bRight', blink && (v.hazard || v.signal > 0));
    this.text('#knob', v.gear === 0 ? 'N' : String(v.gear)); this.text('#kmh b', String(Math.round(v.kmh)));
    if ((this.slow += dt) > .12) { this.values(v, trip, save, tank); this.guide(this.nav.think(this.slow, v, trip), trip); this.slow = 0; }
    // the moving map: at most 30 pictures a second, the vehicle's own screen 4
    this.gap = (this.gap || 0) + dt; if (this.gap > .031) { this.gap = 0; const at = v.x + v.z * 3 + v.yaw * 900; this.same = Math.abs(at - this.was) < .002 ? (this.same || 0) + 1 : 0; this.was = at; if (this.same > 90 && this.same % 15 && this.map.size) return this.hint(v, trip); const [q, w, h, d] = this.fit(this.map); if (w) this.nav.draw(q, w, h, d, v); }
    this.hint(v, trip);
  }
  hint(v, trip) {
    // somebody wants to get off on the way (wish.js): green where that is safe, red with the reason where not
    const want = trip && !trip.at && trip.wish.sign, here = want && v.kmh < 2; this.flag('#hint', 'ok', want?.[1] > 0); this.flag('#hint', 'no', want?.[1] < 0);
    const open = v.doorOpen ? !want && (!trip || trip.ready || !trip.at) : here && want[1] > 0 || !!trip?.at && v.kmh < 2 && trip.served !== trip.at; this.flag('#bDoor', 'ask', open); this.text('#bDoor span', open ? v.doorOpen ? 'Kapıyı kapat' : 'Kapıyı aç' : 'Kapı');
    const o = this.nav.info, hint = want ? want[0] : !trip || open ? '' : trip.at ? v.doorOpen ? 'Yolcu bekle' : trip.served === trip.at ? '' : 'Dur' : o.stop < 70 && !o.lost && o.kind !== 'wrong' ? 'Sağa yanaş' : ''; this.show('#hint', hint); if (hint) this.text('#hint', hint);
  }
  values(v, trip, save, tank) {
    const serv = trip?.line.def.kind === 'servis', fuel = Math.ceil(save.fuel / tank * 100), c = trip ? Math.round(trip.comfort) : 0; this.text('#cash b', `${(serv || !trip ? save.total : trip.cash + trip.tips).toLocaleString('tr')} TL`); this.show('#time', serv); if (serv) { this.text('#time b', clockOf(trip.left)); this.flag('#time', 'low', trip.left < 60); }
    this.show('#riders', trip); this.show('#comfort', trip); if (trip) { this.text('#riders b', `${trip.aboard.length}/${trip.seats}`); this.text('#comfort b', `%${c}`); this.flag('#comfort', 'mid', c < 80 && c >= 50); this.flag('#comfort', 'low', c < 50); }
    const sick = save.health < 30; this.text('#fuel b', sick ? `Araç %${Math.ceil(save.health)}` : `%${fuel}`); this.flag('#fuel', 'low', sick || fuel < 15); this.level('#fuel i', fuel); this.flag('#kmh', 'fast', v.kmh > 52);
    if (!v.auto) { this.level('#rpm', Math.round(Math.min(1, v.rpm) * 50) * 2); this.flag('#rpm', 'hot', v.rpm > .86); }
    // somebody on board wants to get off at the next stop
    this.show('#stopLamp', trip && !trip.wish.now && !trip.at && !trip.done && this.nav.info.stop < 260 && trip.aboard.some(p => p.to === trip.stop?.i));
  }
  guide(o, trip) {
    const kind = o.kind, mirror = o.a < 0 && ['slight', 'turn', 'sharp', 'back', 'wrong'].includes(kind), key = kind + mirror + (kind === 'round' ? o.a.toFixed(1) : ''); if (key !== this.ik) { this.ik = key; const s = $('#navIcon'); s.firstElementChild.setAttribute('d', kind === 'round' ? roundabout(o.a) : ARROW[kind]); s.style.transform = mirror ? 'scaleX(-1)' : ''; }
    // the board: how far to the turn, then the next stop and how far that is
    const bad = kind === 'wrong', to = trip && !bad; this.far = kind === 'here' ? 'Duraktasın' : kind === 'free' ? 'Serbest sürüş' : bad ? 'Ters yön' : metres(o.dist);
    this.text('#navDist', bad ? this.far : kind === 'here' || kind === 'free' || kind === 'stop' ? '' : this.far); this.text('#navStop', bad ? 'Uygun yerde dön' : to ? trip.stop.name : o.road); this.text('#navStopDist', !to ? '' : kind === 'here' ? `${trip.next + 1}/${trip.line.stops.length}` : metres(o.stop)); this.flag('#board', 'alarm', bad || o.lost);
    this.text('#navName', bad || kind === 'free' ? '' : o.lost ? 'Hatta dönüş yolu' : kind === 'stop' || kind === 'here' ? o.road : o.name); this.show('#navLeft', trip); if (trip) this.text('#navLeft', `${km(o.left)}, ${o.min} dk`);
  }
  // the same navigation on the vehicle's own screen, four pictures a second and only while the driver can see it
  screen(bus, on, dt, v) {
    const t = bus.glass; if (!on || !t || (this.wait = (this.wait || 0) - dt) > 0) return; this.wait = .25; const c = t.image, w = c.width / 1.6, h = c.height / 1.6, g = c.getContext('2d'), o = this.nav.info, kind = o.kind, hot = kind === 'stop' || kind === 'here', top = h * .27; this.nav.draw(g, w, h, 1.6, v, true); g.setTransform(1.6, 0, 0, 1.6, 0, 0);
    g.fillStyle = hot ? '#ffc55e' : kind === 'wrong' ? '#a8392c' : '#0b0a0c'; g.fillRect(0, 0, w, top); g.save(); g.translate(top * .2, top * .12); const k = top * .76 / 24; g.scale(k, k); if (o.a < 0 && kind !== 'round') { g.translate(24, 0); g.scale(-1, 1); } g.lineWidth = 2.8; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = hot ? '#241a05' : '#ffc55e'; g.stroke(new Path2D($('#navIcon path').getAttribute('d'))); g.restore();
    g.fillStyle = hot ? '#241a05' : '#ffc55e'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `600 ${top * .72}px ${FONT}`; g.fillText(this.far, top * 1.15, top * .54); g.fillStyle = 'rgba(13,24,34,.9)'; g.fillRect(0, h - top * .7, w, top * .7); g.fillStyle = '#fff'; g.font = `600 ${top * .52}px ${FONT}`; g.fillText(this.nav.trip ? this.nav.trip.stop.name : o.road, top * .22, h - top * .33, w - top * .4); t.needsUpdate = true;
  }
}
