// Keyboard, mouse and touch become one input: { steer, gas, brake }. Also draws the on-screen wheel, pedals and shifter.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), $ = s => document.querySelector(s);
const SLOT = { 1: [0, 0], 2: [0, 1], 3: [1, 0], 4: [1, 1], 5: [2, 0], R: [2, 1], 0: [1, .5] };
// How the player likes to steer (settings). way: teker = turn the wheel, kaydir = slide the thumb sideways; lock: degrees from the
// middle to full lock, the same on the screen and in the cabin; sens: how much a movement of the finger counts; pedal: soft or full
export const DRIVE = { way: 'teker', lock: 180, sens: 1, pedal: 'tam', cam: 1, step: 3 };
// From the steering wheel (0 to 1) to the road wheels: soft but alive in the middle, growing to the ends, and the way back for the wheel in the cabin
export const bend = t => t * (.35 + .65 * Math.abs(t)), full = () => DRIVE.lock * Math.PI / 180, wheelAngle = s => Math.sign(s) * (Math.sqrt(.1225 + 2.6 * Math.abs(s)) - .35) / 1.3 * full();
export function driveSettings(save, done) {
  if (save.drive) { const o = save.drive.step || 0; if (o < 2) { delete save.drive.way; delete save.drive.pedal; } if (o < 3) { delete save.drive.lock; delete save.drive.sens; } } Object.assign(DRIVE, save.drive, { step: 3 });   // 0.18: half a turn to each side and one to one with the finger is the normal way
  save.drive = DRIVE; for (const [id, k] of [['#dWay', 'way'], ['#dLock', 'lock'], ['#dSens', 'sens'], ['#dPedal', 'pedal'], ['#dCam', 'cam']]) { const e = $(id); e.value = DRIVE[k]; e.onchange = () => { DRIVE[k] = isNaN(e.value) ? e.value : +e.value; done(); }; }
}
export class Controls {
  constructor(on) {
    this.on = on; this.steer = 0; this.gas = 0; this.brake = 0; this.keys = new Set(); this.turn = 0; this.ped = { gas: 0, brake: 0 }; this.look = { x: 0, y: 0, z: 1 }; this.held = null;
    const K = { KeyH: 'horn' }, tap = { KeyF: 'door', KeyB: 'hand', KeyL: 'lights', KeyP: 'wipers', KeyC: 'camera', KeyM: 'map', KeyX: 'hazard', KeyZ: 'left', KeyV: 'right', KeyR: 'rescue', KeyE: 'up', KeyQ: 'down', Escape: 'menu', Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Digit5: 5, Digit6: 'R', KeyG: 'R', Digit0: 0 };
    addEventListener('keydown', e => {
      if (/INPUT|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^Arrow|Space/.test(e.code) && !document.querySelector('.sheet:not([hidden])')) e.preventDefault();
      if (!e.repeat) { if (e.code in tap) typeof tap[e.code] === 'number' || tap[e.code] === 'R' ? on.gear(tap[e.code]) : on.press(tap[e.code]); if (K[e.code]) on.horn(true); }
      this.keys.add(e.code);
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); if (K[e.code]) on.horn(false); });
    addEventListener('blur', () => { this.keys.clear(); on.horn(false); });
    this.free = []; this.wheel(); this.pedals(); this.soft = { gas: 0, brake: 0 }; this.shifter(); this.lever(); this.drag();
  }
  // a menu opened under the fingers: whatever they held is let go
  release() { for (const f of this.free) f(); this.keys.clear(); this.held = null; }
  down(...c) { return c.some(k => this.keys.has(k)); }
  // The finger may land anywhere on the wheel. What counts is how far it moves along the rim, so near the hub a small
  // movement does not throw the wheel around, and the finger may leave the wheel without letting go.
  wheel() {
    const w = $('#wheel'); let id = null, box = null, x = 0, y = 0;
    w.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; w.setPointerCapture(id); box = w.getBoundingClientRect(); x = e.clientX; y = e.clientY; this.grab = true; this.on.touch(); e.preventDefault(); });
    w.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return; const R = box.width / 2, dx = e.clientX - x, dy = e.clientY - y, cx = x - box.left - R, cy = y - box.top - R; x = e.clientX; y = e.clientY;
      if (DRIVE.way === 'kaydir') this.turn = clamp(this.turn + dx * DRIVE.sens / (R * 1.5), -1, 1);
      else { const r = Math.max(R * .62, Math.hypot(cx, cy)); this.turn = clamp(this.turn + (cx * dy - cy * dx) / (r * r) * DRIVE.sens / full(), -1, 1); }
    });
    const up = e => { if (e.pointerId === id) { id = null; this.grab = false; } }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) w.addEventListener(t, up); this.free.push(() => { id = null; this.grab = false; }); this.wel = w.firstElementChild;
  }
  // pressing nearer the top of a pedal presses it harder; the finger may slide from one pedal to the other
  pedals() {
    const P = [['#gas', 'gas'], ['#brake', 'brake']].map(([s, k]) => ({ e: $(s), k })), on = new Map();
    const set = e => { const q = on.get(e.pointerId); let b = P.find(p => p === q.p); const in_ = p => e.clientX > p.box.left - 6 && e.clientX < p.box.right + 6; if (!in_(b)) { const o = P.find(p => p !== b && in_(p)); if (o) { q.p = o; this.ped[b.k] = 0; b = o; } } this.ped[b.k] = DRIVE.pedal === 'tam' ? 1 : clamp(1.15 - (e.clientY - b.box.top) / b.box.height * .95, .25, 1); };
    this.free.push(() => { on.clear(); this.ped.gas = this.ped.brake = 0; });
    for (const p of P) {
      p.e.addEventListener('pointerdown', e => { for (const q of P) q.box = q.e.getBoundingClientRect(); on.set(e.pointerId, { p }); p.e.setPointerCapture(e.pointerId); set(e); e.preventDefault(); }); p.e.addEventListener('pointermove', e => on.has(e.pointerId) && set(e));
      const up = e => { const q = on.get(e.pointerId); if (q) { on.delete(e.pointerId); this.ped[q.p.k] = 0; } }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) p.e.addEventListener(t, up);
    }
  }
  shifter() {
    const s = $('#shifter'), k = this.knob = $('#knob'); let id = null, sx = 0, sy = 0, moved = 0;
    const at = e => { const r = s.getBoundingClientRect(); return [clamp(((e.clientX - r.left) / r.width - .2) / .3, 0, 2), clamp(((e.clientY - r.top) / r.height - .25) / .5, 0, 1)]; };
    s.addEventListener('pointerdown', e => { id = e.pointerId; s.setPointerCapture(id); sx = e.clientX; sy = e.clientY; moved = 0; e.preventDefault(); });
    s.addEventListener('pointermove', e => { if (e.pointerId !== id) return; moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy)); let [x, y] = at(e); if (Math.abs(y - .5) > .18) x = Math.round(x); else y = .5; this.held = [x, y]; this.place(x, y); });
    const up = e => { if (e.pointerId !== id) return; id = null; this.held = null; const [x, y] = at(e), c = Math.round(x); if (e.type === 'pointerup') this.on.gear(Math.abs(y - .5) < .16 && moved > 8 ? 0 : [[1, 2], [3, 4], [5, 'R']][c][y < .5 ? 0 : 1]); };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) s.addEventListener(t, up); this.free.push(() => { id = null; });
  }
  // the automatic lever: R N D in a row (upright: one below the other). A tap on a letter moves it at once, or the knob is pushed there
  lever() {
    const s = this.auto = $('#auto'), B = this.sel = [...s.querySelectorAll('button')], go = i => this.on.gear(['R', 0, 1][i]), set = k => s.style.setProperty('--g', k); let id = null, last = 0;
    const at = e => { const a = B[0].getBoundingClientRect(), b = B[2].getBoundingClientRect(), tall = b.top > a.top + 4; return clamp(tall ? (e.clientY - a.top - a.height / 2) / (b.top - a.top) * 2 : (e.clientX - a.left - a.width / 2) / (b.left - a.left) * 2, 0, 2); };
    s.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); this.on.touch(); const i = Math.round(last = at(e)); if (i !== this.ag) return go(i); id = e.pointerId; s.setPointerCapture(id); });
    s.addEventListener('pointermove', e => { if (e.pointerId !== id) return; last = at(e); s.classList.add('held'); set(last.toFixed(2)); });
    const up = e => { if (e.pointerId !== id) return; id = null; s.classList.remove('held'); const i = Math.round(last); set(this.ag); if (e.type === 'pointerup' && i !== this.ag) go(i); };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) s.addEventListener(t, up); this.free.push(() => { id = null; s.classList.remove('held'); set(this.ag); }); B.forEach((b, i) => b.onclick = e => { if (!e.detail) go(i); });
  }
  place(x, y) { this.knob.style.left = 20 + x * 30 + '%'; this.knob.style.top = 25 + y * 50 + '%'; }
  // outside and inside: the view stays where the finger leaves it. Two fingers (or the mouse wheel) change the distance, two quick taps put it back
  drag() {
    const c = $('#view'), P = new Map(), L = () => this.look, zoom = k => L().z = clamp(L().z * k, .55, 1.9); let wide = 0, far = 0, at = 0;
    const gap = () => { const [a, b] = [...P.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    c.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); far = P.size > 1 ? 99 : 0; if (P.size === 2) wide = gap(); this.on.touch(); });
    c.addEventListener('pointermove', e => {
      const o = P.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; P.set(e.pointerId, [e.clientX, e.clientY]); far += Math.abs(dx) + Math.abs(dy); if (P.size > 2) return;
      if (P.size === 2) { const w = gap(); if (wide > 20 && w > 20) zoom(wide / w); wide = w; return; }
      L().x += dx * .005 * DRIVE.cam; L().y = clamp(L().y + dy * .004 * DRIVE.cam, -.6, .9);
    });
    const up = e => { if (!P.delete(e.pointerId) || e.type !== 'pointerup' || P.size) return; if (far > 12) return this.on.press('seen'); if (e.timeStamp - at < 320) { at = 0; this.on.press('centre'); } else at = e.timeStamp; };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(t, up); c.addEventListener('wheel', e => zoom(Math.exp(e.deltaY * .001)), { passive: true }); this.free.push(() => P.clear());
  }
  update(dt, v) {
    const L = this.down('KeyA', 'ArrowLeft'), R = this.down('KeyD', 'ArrowRight'), t = (R ? 1 : 0) - (L ? 1 : 0), go = (a, b, r) => a + clamp(b - a, -r * dt, r * dt);
    if (!this.grab) this.turn = t ? go(this.turn, t, Math.sign(t) !== Math.sign(this.turn) ? 4.5 : 1.7 / (1 + Math.abs(v.v) * .03)) : go(this.turn, 0, (.22 + Math.min(2.6, Math.abs(v.v) * .36)) * (.3 + Math.abs(this.turn)));   // the road turns the wheels straight again, faster when they are turned far
    this.steer = bend(this.turn);
    const up = this.down('KeyW', 'ArrowUp'), dn = this.down('KeyS', 'ArrowDown');
    this.kg = go(this.kg || 0, up ? 1 : 0, up ? 2.2 : 6); this.kb = go(this.kb || 0, dn ? 1 : 0, dn ? 1 : 7); if (dn) this.kb = Math.max(this.kb, .35);
    for (const k of ['gas', 'brake']) this.soft[k] = go(this.soft[k], this.ped[k], this.ped[k] > this.soft[k] ? (DRIVE.pedal === 'tam' ? 4 : 7) : 12);   // a foot, not a switch
    this.gas = Math.max(this.soft.gas, this.kg); this.brake = Math.max(this.soft.brake, this.kb); if (this.down('Space')) this.brake = 1;
    this.wel.style.transform = `rotate(${(this.turn * full()).toFixed(3)}rad)`;
    const k = this.gas.toFixed(2) + this.brake.toFixed(2); if (k !== this.pk) { this.pk = k; $('#gas').style.setProperty('--p2', this.gas.toFixed(2)); $('#brake').style.setProperty('--p2', this.brake.toFixed(2)); }
    if (!this.held) this.place(...SLOT[v.gear]);
    const a = v.gear === 'R' ? 0 : v.gear ? 2 : 1; if (a !== this.ag) { this.ag = a; this.auto.style.setProperty('--g', a); this.sel.forEach((b, i) => b.setAttribute('aria-pressed', i === a)); }
  }
}
