// Keyboard, mouse and touch become one input: { steer, gas, brake }. Also draws the on-screen wheel, pedals and shifter.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), $ = s => document.querySelector(s);
const SLOT = { 1: [0, 0], 2: [0, 1], 3: [1, 0], 4: [1, 1], 5: [2, 0], R: [2, 1], 0: [1, .5] };
// radians from the middle to full lock, the same on the screen and in the cabin; the last part of the turn bites harder
export const LOCK = 3.7, CURVE = 1.35, wheelAngle = s => Math.sign(s) * Math.abs(s) ** (1 / CURVE) * LOCK;
export class Controls {
  constructor(on) {
    this.on = on; this.steer = 0; this.gas = 0; this.brake = 0; this.keys = new Set(); this.turn = 0; this.ped = { gas: 0, brake: 0 }; this.look = { x: 0, y: 0, t: 9 }; this.held = null;
    const K = { KeyH: 'horn' }, tap = { KeyF: 'door', KeyB: 'hand', KeyL: 'lights', KeyP: 'wipers', KeyC: 'camera', KeyM: 'map', KeyX: 'hazard', KeyZ: 'left', KeyV: 'right', KeyR: 'rescue', KeyE: 'up', KeyQ: 'down', Escape: 'menu', Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Digit5: 5, Digit6: 'R', KeyG: 'R', Digit0: 0 };
    addEventListener('keydown', e => {
      if (/INPUT|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^Arrow|Space/.test(e.code) && !document.querySelector('.sheet:not([hidden])')) e.preventDefault();
      if (!e.repeat) { if (e.code in tap) typeof tap[e.code] === 'number' || tap[e.code] === 'R' ? on.gear(tap[e.code]) : on.press(tap[e.code]); if (K[e.code]) on.horn(true); }
      this.keys.add(e.code);
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); if (K[e.code]) on.horn(false); });
    addEventListener('blur', () => { this.keys.clear(); on.horn(false); });
    this.wheel(); this.pedal('#gas', 'gas'); this.pedal('#brake', 'brake'); this.shifter(); this.drag();
  }
  down(...c) { return c.some(k => this.keys.has(k)); }
  wheel() {
    const w = $('#wheel'); let id = null, last = 0; const ang = e => { const r = w.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
    w.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; w.setPointerCapture(id); last = ang(e); this.grab = true; e.preventDefault(); });
    w.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const a = ang(e); let d = a - last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; last = a; this.turn = clamp(this.turn + d / LOCK, -1, 1); });
    const up = e => { if (e.pointerId === id) { id = null; this.grab = false; } }; w.addEventListener('pointerup', up); w.addEventListener('pointercancel', up); this.wel = w.firstElementChild;
  }
  // pressing nearer the top of a pedal presses it harder
  pedal(sel, k) {
    const p = $(sel); let id = null; const set = e => { const r = p.getBoundingClientRect(); this.ped[k] = clamp(1.12 - (e.clientY - r.top) / r.height * .85, .3, 1); };
    p.addEventListener('pointerdown', e => { id = e.pointerId; p.setPointerCapture(id); set(e); e.preventDefault(); }); p.addEventListener('pointermove', e => e.pointerId === id && set(e));
    const up = e => { if (e.pointerId === id) { id = null; this.ped[k] = 0; } }; p.addEventListener('pointerup', up); p.addEventListener('pointercancel', up);
  }
  shifter() {
    const s = $('#shifter'), k = this.knob = $('#knob'); let id = null, sx = 0, sy = 0, moved = 0;
    const at = e => { const r = s.getBoundingClientRect(); return [clamp(((e.clientX - r.left) / r.width - .2) / .3, 0, 2), clamp(((e.clientY - r.top) / r.height - .25) / .5, 0, 1)]; };
    s.addEventListener('pointerdown', e => { id = e.pointerId; s.setPointerCapture(id); sx = e.clientX; sy = e.clientY; moved = 0; e.preventDefault(); });
    s.addEventListener('pointermove', e => { if (e.pointerId !== id) return; moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy)); let [x, y] = at(e); if (Math.abs(y - .5) > .18) x = Math.round(x); else y = .5; this.held = [x, y]; this.place(x, y); });
    const up = e => { if (e.pointerId !== id) return; id = null; this.held = null; const [x, y] = at(e), c = Math.round(x); if (e.type !== 'pointercancel') this.on.gear(Math.abs(y - .5) < .16 && moved > 8 ? 0 : [[1, 2], [3, 4], [5, 'R']][c][y < .5 ? 0 : 1]); };
    s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
  }
  place(x, y) { this.knob.style.left = 20 + x * 30 + '%'; this.knob.style.top = 25 + y * 50 + '%'; }
  drag() {
    const c = $('#view'), P = new Map(); c.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); this.on.touch(); });
    c.addEventListener('pointermove', e => { const o = P.get(e.pointerId); if (!o) return; this.look.x += (e.clientX - o[0]) * .005; this.look.y = clamp(this.look.y + (e.clientY - o[1]) * .004, -.6, .9); this.look.t = 0; P.set(e.pointerId, [e.clientX, e.clientY]); });
    for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, e => P.delete(e.pointerId));
  }
  update(dt, v) {
    const L = this.down('KeyA', 'ArrowLeft'), R = this.down('KeyD', 'ArrowRight'), t = (R ? 1 : 0) - (L ? 1 : 0), go = (a, b, r) => a + clamp(b - a, -r * dt, r * dt);
    if (!this.grab) this.turn = t ? go(this.turn, t, Math.sign(t) !== Math.sign(this.turn) ? 4.5 : 1.7 / (1 + Math.abs(v.v) * .03)) : go(this.turn, 0, .35 + Math.min(2.9, Math.abs(v.v) * .45));
    this.steer = Math.sign(this.turn) * Math.abs(this.turn) ** CURVE;
    const up = this.down('KeyW', 'ArrowUp'), dn = this.down('KeyS', 'ArrowDown');
    this.kg = go(this.kg || 0, up ? 1 : 0, up ? 2.2 : 6); this.kb = go(this.kb || 0, dn ? 1 : 0, dn ? 1 : 7); if (dn) this.kb = Math.max(this.kb, .35);
    this.gas = Math.max(this.ped.gas, this.kg); this.brake = Math.max(this.ped.brake, this.kb); if (this.down('Space')) this.brake = 1;
    this.look.t += dt; this.wel.style.transform = `rotate(${this.turn * LOCK}rad)`;
    const k = this.gas.toFixed(2) + this.brake.toFixed(2); if (k !== this.pk) { this.pk = k; $('#gas').style.setProperty('--p2', this.gas.toFixed(2)); $('#brake').style.setProperty('--p2', this.brake.toFixed(2)); }
    if (!this.held) this.place(...SLOT[v.gear]);
  }
}
