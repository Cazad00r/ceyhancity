// Every vehicle has its own recorded sounds (sound/, sources in sound/KAYNAKLAR.md). Until they are loaded, or if they cannot be,
// simple synthesised ones play. Nothing sounds before the first tap, as browsers require.
// engine loops: [firing frequency in Hz, length of the loop in seconds]; four-stroke, four cylinders: Hz = rpm / 30
import { Radio, Menu, MENU } from './radio.js';
const ENGINE = {"dolmus": [[22.0, 2.9091], [46, 2.0], [61, 1.9672]], "midibus": [[29.0, 2.8966], [48, 2.0], [88, 2.0]], "servis": [[25.8, 2.3301], [50, 0.72], [80, 0.95]]};
const TOP = { dolmus: 92, midibus: 108, servis: 112 };      // firing frequency at the red line
const SHOTS = ['open', 'close', 'start', 'gear', 'hand', 'brake', 'tick', 'tock', 'horn'], NONE = { servis: ['start'] };
const LEVEL = { dolmus: { eng: 1, open: .95, close: .8, start: .5, gear: .4, hand: .5, brake: .14, tick: .22, tock: .2, horn: .5 }, midibus: { eng: 1.05, open: .95, close: .7, start: .5, gear: .3, hand: .45, brake: .12, tick: .16, tock: .14, horn: .5 }, servis: { eng: 1.25, open: .8, close: .6, gear: .3, hand: .4, brake: .1, tick: .18, tock: .16, horn: .45 } };
// A value glides to where it should be. Every such order stays in the phone's list for a while, so nothing is said twice.
const aim = (p, v, t, k) => { if (p.to !== undefined && Math.abs(v - p.to) <= Math.abs(v) * .004) return; p.to = v; p.setTargetAtTime(v, t, k); };
export class Sound {
  constructor() { this.on = true; this.sets = {}; this.id = 'dolmus'; this.radio = new Radio(); this.music = this.voices = true; this.said = new Map(); }
  // in a menu only its music is heard (and the vehicle is silent), on the road everything else
  start(inMenu = false) {
    this.rest(inMenu); if (this.c) { if (this.c.state !== 'running') this.c.resume?.()?.catch(() => 0); return; }
    try {
      const c = this.c = new (window.AudioContext || window.webkitAudioContext)(), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
      this.all = g(this.on ? 1 : 0, c.destination); this.out = g(inMenu ? 0 : .5, this.all); this.duck = g(1, this.all); this.say_ = g(.9, this.all); const box = this.box = c.createBiquadFilter(); box.type = 'lowpass'; box.frequency.value = 9000; box.connect(this.say_); this.radio.wire(c, this.duck); if (MENU) this.song = new Menu(c, this.all); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; this.lp = lp; this.eg = g(.0, this.out); lp.connect(this.eg);
      this.osc = [1, .5, 2.01].map((k, i) => { const o = c.createOscillator(); o.type = i === 1 ? 'square' : 'sawtooth'; o.connect(g([.5, .35, .12][i], lp)); o.start(); o.k = k; return o; });
      this.hg = g(0, this.out); for (const f of [392, 494]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(this.hg); o.start(); }
      const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = nb;
      const rf = c.createBiquadFilter(), road = c.createBufferSource(); rf.type = 'lowpass'; rf.frequency.value = 300; road.buffer = nb; road.loop = true; this.rf = rf; this.rg = g(0, this.out); road.connect(rf); rf.connect(this.rg); road.start();   // tyres and wind
      const wf = this.wf = c.createBiquadFilter(), wh = c.createBiquadFilter(), ws = c.createBufferSource(); wf.type = 'lowpass'; wf.frequency.value = 5200; wh.type = 'highpass'; wh.frequency.value = 500; ws.buffer = nb; ws.loop = true; ws.playbackRate.value = .83; this.wg = g(0, this.out); ws.connect(wh).connect(wf).connect(this.wg); ws.start();   // rain
      this.load(this.id); this.rest(inMenu);
    } catch { this.c = null; }
  }
  // behind a menu only its music plays; without it, and in a hidden page, the phone need not mix anything
  rest(on, now) {
    clearTimeout(this.nap); this.resting = on; const c = this.c; if (!c) return; const tune = on && !now && this.music && this.on && !!this.song;
    this.out.gain.setTargetAtTime(on ? 0 : .5, c.currentTime, .12); this.song?.set(tune); this.radio.hold(on); if (on) this.hush(); if (tune && c.state !== 'running') c.resume?.()?.catch(() => 0);
    if (on && !tune) this.nap = setTimeout(() => c.suspend?.()?.catch(() => 0), now ? 0 : 1200);
  }
  mute(on) { this.on = on; if (this.c) { this.all.gain.value = on ? 1 : 0; if (this.resting) this.rest(true); } }
  tunes(on) { this.music = on; if (this.resting) this.rest(true); }
  inside(cabin) { this.radio.inside(cabin); if (this.box && this.cab !== cabin) { this.cab = cabin; aim(this.box.frequency, cabin ? 9000 : 2600, this.c.currentTime, .1); aim(this.say_.gain, cabin ? .9 : .6, this.c.currentTime, .1); } }
  // one recorded line of somebody in the vehicle; tells through done(seconds) how long it is, 0 if it cannot be heard. The radio steps back meanwhile
  async say(file, done) {
    if (!this.c || !this.on || !this.voices) return done(0); let b = this.said.get(file); const c = this.c, mine = this.turn = {};
    if (!b) try { const r = await fetch(new URL(`../konusma/${file}.mp3`, import.meta.url)); if (!r.ok) throw r.status; const d = await r.arrayBuffer(); b = await new Promise((ok, no) => c.decodeAudioData(d, ok, no)); this.said.set(file, b); if (this.said.size > 14) this.said.delete(this.said.keys().next().value); } catch { return done(0); }
    if (this.turn !== mine || this.resting) return done(0); this.talk?.stop(); const s = this.talk = c.createBufferSource(), t = c.currentTime; s.buffer = b; s.connect(this.box); s.start(t); done(b.duration);
    const d = this.duck.gain; d.cancelScheduledValues(t); d.setTargetAtTime(.35, t, .08); d.setTargetAtTime(1, t + b.duration + .3, .35);
  }
  hush() { this.turn = null; try { this.talk?.stop(); } catch { /* not started */ } this.talk = null; }
  vehicle(id) { if (!ENGINE[id] || id === this.id && this.set) return; this.id = id; if (this.c) this.load(id); }
  async load(id) {
    const c = this.c; this.stop(); let s = this.sets[id];
    if (!s) try {
      const names = [...ENGINE[id].map((_, i) => i), ...SHOTS.filter(n => !NONE[id]?.includes(n))], get = async n => { const r = await fetch(new URL(`../sound/${id}-${n}.mp3`, import.meta.url)); if (!r.ok) throw r.status; const b = await r.arrayBuffer(); return new Promise((ok, no) => c.decodeAudioData(b, ok, no)); };
      const all = await Promise.all(names.map(get)); s = this.sets[id] = {}; names.forEach((n, i) => s[n] = all[i]);
    } catch { return; }       // the synthesised engine keeps running
    if (this.id !== id || this.set) return; this.set = s; const t = c.currentTime;
    const lp = c.createBiquadFilter(), eg = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 900; eg.gain.value = 0; lp.connect(eg).connect(this.out);
    const loops = ENGINE[id].map(([f, len], i) => { const q = c.createBufferSource(), g = c.createGain(); q.buffer = s[i]; q.loop = true; q.loopStart = .12; q.loopEnd = .12 + len; g.gain.value = 0; q.connect(g).connect(lp); q.start(t, .12); return { q, g, f }; });
    this.eng = { lp, eg, loops }; this.starting = s.start ? t + Math.min(2.2, s.start.duration * .7) : t; if (s.start) this.play('start');
  }
  stop() { const e = this.eng; this.set = this.eng = null; if (!e) return; const t = this.c.currentTime; e.eg.gain.setTargetAtTime(0, t, .05); setTimeout(() => { for (const l of e.loops) l.q.stop(); e.eg.disconnect(); }, 400); this.horn?.(); this.horn = null; }
  // one recorded sound; false if there is none
  play(n, k = 1, loop) {
    const b = this.set?.[n]; if (!b || !this.c) return false; const c = this.c, s = c.createBufferSource(), g = c.createGain(), t = c.currentTime; s.buffer = b; g.gain.value = (LEVEL[this.id][n] ?? .4) * k; s.connect(g).connect(this.out);
    if (loop) { s.loop = true; s.loopStart = b.duration * .3; s.loopEnd = b.duration * .7; } s.start(t); return () => { const u = c.currentTime; g.gain.setTargetAtTime(0, u, .03); s.stop(u + .2); };
  }
  rain(k, cabin) { if (!this.c) return; const t = this.c.currentTime; aim(this.wg.gain, k * (cabin ? .13 : .09), t, .4); aim(this.wf.frequency, cabin ? 2100 : 5200, t, .2); }
  wipe() { this.burst(.16, 480, .05); }
  // rpm: .14 idle to 1.05 red line, speed in m/s
  engine(rpm, gas, horn, run, speed = 0) {
    if (!this.c) return; const t = this.c.currentTime, e = this.eng; if (horn === this.h0 && run === this.r0 && Math.abs(t - this.t0) < .045) return; this.t0 = t; this.h0 = horn; this.r0 = run; const wind = run ? Math.min(1, Math.abs(speed) / 22) : 0; aim(this.rg.gain, wind * .16, t, .2); aim(this.rf.frequency, 220 + wind * 700, t, .2);
    if (e) {
      const L = e.loops, f = Math.max(L[0].f * .8, L[0].f + (rpm - .14) / .9 * (TOP[this.id] - L[0].f)), w = L.map(() => 0); let i = 0; while (i < L.length - 1 && f > L[i + 1].f) i++;
      if (i === L.length - 1 || f <= L[0].f) w[i] = 1; else { const k = Math.log(f / L[i].f) / Math.log(L[i + 1].f / L[i].f); w[i] = Math.cos(k * Math.PI / 2); w[i + 1] = Math.sin(k * Math.PI / 2); }
      L.forEach((l, j) => { aim(l.q.playbackRate, Math.min(2.2, Math.max(.6, f / l.f)), t, .04); aim(l.g.gain, w[j], t, .05); });
      aim(e.lp.frequency, 900 + rpm * 2600 + gas * 2600, t, .08); aim(e.eg.gain, run && t > this.starting ? LEVEL[this.id].eng * (.2 + Math.min(1, rpm) * .12 + gas * .2) : 0, t, .1); aim(this.eg.gain, 0, t, .05);
      if (horn && !this.horn) this.horn = this.play('horn', 1, true) || null; else if (!horn && this.horn) { this.horn(); this.horn = null; } aim(this.hg.gain, 0, t, .01); return;
    }
    const f = 34 + rpm * 92; for (const o of this.osc) aim(o.frequency, f * o.k, t, .05); aim(this.lp.frequency, 260 + rpm * 500 + gas * 420, t, .08); aim(this.eg.gain, run ? .1 + gas * .09 : 0, t, .08); aim(this.hg.gain, horn ? .07 : 0, t, .01);
  }
  burst(len, freq, vol) { if (!this.c) return; const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(this.out); s.start(t); s.stop(t + len); }
  tone(f, len, vol) { if (!this.c) return; const c = this.c, o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len); }
  honk(d) { if (!this.c) return; const v = .09 / (1 + d / 18); for (const f of [420, 530]) { this.tone(f, .35, v); } }
  door(open) { this.play(open ? 'open' : 'close') || this.burst(.55, 2600, .25); } tick(a) { this.play(a ? 'tick' : 'tock') || this.tone(a ? 1250 : 950, .03, .12); } gear() { this.play('gear') || this.burst(.07, 700, .3); } hand() { this.play('hand') || this.burst(.07, 700, .3); } brake(k) { this.play('brake', k); }
  skid(k) { this.burst(.5, 950, .05 + k * .07); }   // tyres at their limit
  // the cash desk: coin, note, right, wrong
  money(k) { if (k === 'coin') { this.tone(2100 + Math.random() * 300, .09, .09); setTimeout(() => this.tone(3150, .06, .05), 14); } else if (k === 'note') this.burst(.07, 2600, .16); else if (k === 'right') { this.tone(880, .1, .1); setTimeout(() => this.tone(1318, .18, .1), 90); } else { this.tone(190, .18, .16); setTimeout(() => this.tone(150, .22, .14), 100); } }
  cash() { this.tone(1320, .12, .12); setTimeout(() => this.tone(1760, .2, .1), 70); } crash(p) { this.burst(.4, 300, Math.min(1, .3 + p * .08)); }
}
