// Everything that is heard. Only recordings (sound/, konusma/, muzik/, sources in the KAYNAKLAR.md beside them), nothing synthesised: what is not there stays silent.
// Short sounds are fetched and decoded while the game loads, so the first tap already plays them; a browser only lets them out after that tap.
import { Radio, Menu, MENU, Player } from './radio.js';
// engine loops: [firing frequency in Hz, length of the loop in seconds]; four-stroke, four cylinders: Hz = rpm / 30
const ENGINE = {"dolmus": [[22.0, 2.9091], [46, 2.0], [61, 1.9672]], "midibus": [[29.0, 2.8966], [48, 2.0], [88, 2.0]], "servis": [[25.8, 2.3301], [50, 0.72], [80, 0.95]]};
const TOP = { dolmus: 92, midibus: 108, servis: 112 };      // firing frequency at the red line
const SHOTS = ['open', 'close', 'start', 'gear', 'hand', 'brake', 'tick', 'tock', 'horn'], NONE = { servis: ['start'] };
const LEVEL = { dolmus: { eng: 1, open: .95, close: .8, start: .5, gear: .4, hand: .5, brake: .14, tick: .22, tock: .2, horn: .5 }, midibus: { eng: 1.05, open: .95, close: .7, start: .5, gear: .3, hand: .45, brake: .12, tick: .16, tock: .14, horn: .5 }, servis: { eng: 1.25, open: .8, close: .6, gear: .3, hand: .4, brake: .1, tick: .18, tock: .16, horn: .45 } };
// sounds of the town and the cash box: [file, level, loop]. Loops hold on to themselves over one second (tools/loops.py), see ring()
export const COMMON = {
  coin: ['ortak-bozuk', .3], till: ['ortak-avuc', .5], note: ['ortak-kagit', .4], honk: ['ortak-korna', .34], honk2: ['ortak-korna2', .3], crash: ['ortak-carpma', .8], wipe: ['ortak-silecek', .3],
  rain: ['ortak-yagmur', .55, 12], town: ['ortak-sehir', .3, 30], night: ['ortak-gece', .22, 20], heat: ['ortak-cicek', .12, 20],
};
// what comes past now and then, streamed from muzik/: [file, level, seconds it lasts]
const STREET = { karpuz: ['karpuz.mp3', .5, 44], davul: ['davul.mp3', .5, 50], ezan: ['ezan.mp3', .5, 154] };
// sounds that replace each other: a door cannot open and close at once. Everything else may overlap once
const GROUP = { open: 'door', close: 'door', tick: 'tick', tock: 'tick' }, MOST = 10;
// A value glides to where it should be. Every such order stays in the phone's list for a while, so nothing is said twice.
const aim = (p, v, t, k) => { if (p.to !== undefined && Math.abs(v - p.to) <= Math.abs(v) * .004) return; p.to = v; p.setTargetAtTime(v, t, k); };
const bytes = async f => { for (let i = 0; ; i++) try { const r = await fetch(new URL(`../${f}`, import.meta.url)); if (!r.ok) throw r.status; return await r.arrayBuffer(); } catch (e) { if (i > 1) throw e; await new Promise(ok => setTimeout(ok, 600 * (i + 1))); } };
export class Sound {
  constructor() { this.on = true; this.sets = {}; this.id = 'dolmus'; this.radio = new Radio(); this.music = this.voices = true; this.said = new Map(); this.raw = new Map(); this.live = []; this.common = {}; this.loops = {}; this.resting = true; }
  // while the game loads: the whole mixer stands ready, asleep
  prepare(lines = []) {
    if (this.c) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try {
      const c = this.c = new C({ latencyHint: 'interactive' }), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
      // the limiter keeps horn, engine, voices and radio together from distorting
      const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .18; lim.connect(c.destination);
      this.all = g(this.on ? 1 : 0, lim); this.out = g(0, this.all); this.duck = g(1, this.all); this.town = g(1, this.out); this.muff = c.createBiquadFilter(); this.muff.type = 'lowpass'; this.muff.frequency.value = 12000; this.muff.connect(this.town);
      this.mouth = g(.9, this.all); const box = this.box = c.createBiquadFilter(); box.type = 'lowpass'; box.frequency.value = 9000; box.connect(this.mouth); this.radio.wire(c, this.duck); if (MENU) this.song = new Menu(c, this.all);
      const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const rf = this.rf = c.createBiquadFilter(), road = c.createBufferSource(); rf.type = 'lowpass'; rf.frequency.value = 300; road.buffer = nb; road.loop = true; this.rg = g(0, this.out); road.connect(rf).connect(this.rg); road.start();   // the rush of tyres and wind
      c.onstatechange = () => { if (c.state !== 'running') this.wake(); };
    } catch { this.c = null; return; }
    // iPhone takes the sound away for a call, Siri or another app ("interrupted") and only gives it back after a touch
    for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, () => this.wake(), { passive: true, capture: true });
    addEventListener('pageshow', () => this.wake());
    this.load(this.id); for (const n in COMMON) this.decode(`sound/${COMMON[n][0]}.mp3`).then(b => { this.common[n] = b; }).catch(() => 0);
    (async () => { for (const f of lines) await bytes(`konusma/${f}.mp3`).then(b => this.raw.set(f, b)).catch(() => 0); })();   // one after the other, behind everything else
  }
  decode(f) { return bytes(f).then(b => this.open(b)); }
  open(b) { return new Promise((ok, no) => this.c.decodeAudioData(b.slice(0), ok, no)); }
  // the sound runs when something should be heard, and never otherwise
  wake() { const c = this.c; if (!c || document.hidden || !this.on || this.resting && !this.tune) return; if (c.state !== 'running') c.resume?.()?.catch(() => 0); this.song?.again(); this.radio.again(); if (!this.resting) this.far?.again(); }
  // in a menu only its music is heard (and the vehicle is silent), on the road everything else
  start(inMenu = false) { this.prepare(); this.rest(inMenu); }
  // behind a menu only its music plays; without it, and in a hidden page, the phone need not mix anything
  rest(on, now) {
    clearTimeout(this.nap); const was = this.resting; this.resting = on; const c = this.c; if (!c) return; const t = c.currentTime; this.tune = on && !now && this.music && this.on && !!this.song;
    aim(this.out.gain, on ? 0 : .5, t, on ? .06 : .12); this.song?.set(this.tune); this.radio.hold(on); if (on) { this.hush(); this.far?.stop(); this.busy = this.hold = 0; } else if (was && this.set?.start && !this.begun) { this.begun = true; this.ignite(); }
    if (on && !this.tune) this.nap = setTimeout(() => c.suspend?.()?.catch(() => 0), now ? 60 : 500); else this.wake();
  }
  mute(on) { this.on = on; if (!this.c) return; aim(this.all.gain, on ? 1 : 0, this.c.currentTime, .03); this.rest(this.resting); if (!on) { clearTimeout(this.nap); this.nap = setTimeout(() => this.c.suspend?.()?.catch(() => 0), 400); } }
  tunes(on) { this.music = on; if (this.resting) this.rest(true); }
  inside(cabin) {
    this.radio.inside(cabin); if (!this.c || this.cab === cabin) return; this.cab = cabin; const t = this.c.currentTime;
    aim(this.box.frequency, cabin ? 9000 : 2600, t, .1); aim(this.mouth.gain, cabin ? .9 : .6, t, .1); aim(this.muff.frequency, cabin ? 1500 : 12000, t, .1); aim(this.town.gain, cabin ? .7 : 1, t, .1);
  }
  // one recorded line of somebody in the vehicle; tells through done(seconds) how long it is, 0 if it cannot be heard. The radio steps back meanwhile
  async say(file, done) {
    if (!this.c || !this.on || !this.voices) return done(0); let b = this.said.get(file); const c = this.c, mine = this.turn = {};
    if (!b) try { let r = this.raw.get(file); if (!r) this.raw.set(file, r = await bytes(`konusma/${file}.mp3`)); b = await this.open(r); this.said.set(file, b); if (this.said.size > 14) this.said.delete(this.said.keys().next().value); } catch { return done(0); }
    if (this.turn !== mine || this.resting) return done(0); this.shut(); const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime; s.buffer = b; s.connect(g).connect(this.box); s.start(t); this.talk = { s, g }; done(b.duration); this.quiet(b.duration + .3);
  }
  shut() { const k = this.talk; this.talk = null; if (!k) return; const t = this.c.currentTime; k.g.gain.setTargetAtTime(0, t, .025); try { k.s.stop(t + .15); } catch { /* over */ } }
  quiet(secs, to = .35) { if (this.c.currentTime < this.hold) return; if (to < .2) this.hold = this.c.currentTime + secs; const d = this.duck.gain, t = this.c.currentTime; d.cancelScheduledValues(t); d.setTargetAtTime(to, t, .08); d.setTargetAtTime(1, t + secs, .35); }
  hush() { this.turn = null; if (this.talk || this.hold) { this.shut(); const t = this.c.currentTime, d = this.duck.gain; d.cancelScheduledValues(t); d.setTargetAtTime(1, t, .2); } }
  vehicle(id) { if (!ENGINE[id] || id === this.id && this.set) return; this.id = id; if (this.c) this.load(id); }
  async load(id) {
    const c = this.c; this.stop(); let s = this.sets[id];
    if (!s) try {
      const names = [...ENGINE[id].map((_, i) => i), ...SHOTS.filter(n => !NONE[id]?.includes(n))], all = await Promise.all(names.map(n => this.decode(`sound/${id}-${n}.mp3`))); s = {}; names.forEach((n, i) => s[n] = all[i]); this.sets[id] = s;
    } catch { return; }
    if (this.id !== id || this.set) return; this.set = s; const t = c.currentTime;
    const lp = c.createBiquadFilter(), eg = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 900; eg.gain.value = 0; lp.connect(eg).connect(this.out);
    const loops = ENGINE[id].map(([f, len], i) => { const q = c.createBufferSource(), g = c.createGain(); q.buffer = s[i]; q.loop = true; q.loopStart = .12; q.loopEnd = .12 + len; g.gain.value = 0; q.connect(g).connect(lp); q.start(t, .12); return { q, g, f }; });
    this.eng = { lp, eg, loops }; this.starting = 0; this.begun = !this.resting; if (this.begun) this.ignite();
  }
  ignite() { const s = this.set.start, t = this.c.currentTime; this.starting = s ? t + Math.min(2.2, s.duration * .7) : t; this.play('start'); }
  stop() { const e = this.eng; this.set = this.eng = null; if (!e) return; const t = this.c.currentTime; e.eg.gain.setTargetAtTime(0, t, .05); setTimeout(() => { for (const l of e.loops) l.q.stop(); e.eg.disconnect(); }, 400); this.horn?.(); this.horn = null; }
  // one recorded sound; false if there is none. rate: pitch and speed, to: what it is heard through
  play(n, k = 1, loop, rate = 1, to = this.out) {
    const b = this.set?.[n] || this.common[n]; if (!b || !this.c || this.resting) return false; const c = this.c, s = c.createBufferSource(), g = c.createGain(), t = c.currentTime, group = GROUP[n] || n;
    // the same sound again lets the one before fade; with too many at once the oldest gives way
    const same = this.live.filter(l => l.group === group); if (same.length > (GROUP[n] ? 0 : 1)) same[0].end(); if (this.live.length >= MOST) this.live.find(l => !l.loop)?.end();
    s.buffer = b; s.playbackRate.value = rate; g.gain.value = (LEVEL[this.id][n] ?? COMMON[n]?.[1] ?? .4) * k; s.connect(g).connect(to); if (loop) { s.loop = true; s.loopStart = b.duration * .3; s.loopEnd = b.duration * .7; }
    const l = { group, loop, end: () => { const i = this.live.indexOf(l); if (i < 0) return; this.live.splice(i, 1); const u = c.currentTime; g.gain.setTargetAtTime(0, u, .03); s.stop(u + .2); } }; s.onended = () => { const i = this.live.indexOf(l); if (i >= 0) this.live.splice(i, 1); g.disconnect(); }; s.start(t); this.live.push(l); return l.end;
  }
  // a sound of the surroundings that goes on for as long as its level is above nothing
  ring(n, k, glide = .5, to = this.muff) {
    const b = this.common[n]; if (!b) return; let l = this.loops[n]; const c = this.c, t = c.currentTime; if (!l) { if (k < .005) return; const s = c.createBufferSource(), g = c.createGain(); g.gain.value = 0; s.buffer = b; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + COMMON[n][2]; s.connect(g).connect(to); s.start(t, .1 + Math.random() * COMMON[n][2] * .9); l = this.loops[n] = { s, g }; }
    aim(l.g.gain, k * COMMON[n][1], t, glide); if (k < .005) { l.off ??= t; if (t - l.off > 6) { l.s.stop(); l.g.disconnect(); delete this.loops[n]; } } else l.off = undefined;
  }
  // rpm: .14 idle to 1.05 red line, speed in m/s
  engine(rpm, gas, horn, run, speed = 0) {
    if (!this.c) return; const t = this.c.currentTime, e = this.eng; if (horn === this.h0 && run === this.r0 && Math.abs(t - this.t0) < .045) return; this.t0 = t; this.h0 = horn; this.r0 = run; const wind = run ? Math.min(1, Math.abs(speed) / 22) : 0; aim(this.rg.gain, wind * .16, t, .2); aim(this.rf.frequency, 220 + wind * 700, t, .2); if (!e) return;
    const L = e.loops, f = Math.max(L[0].f * .8, L[0].f + (rpm - .14) / .9 * (TOP[this.id] - L[0].f)), w = L.map(() => 0); let i = 0; while (i < L.length - 1 && f > L[i + 1].f) i++;
    if (i === L.length - 1 || f <= L[0].f) w[i] = 1; else { const k = Math.log(f / L[i].f) / Math.log(L[i + 1].f / L[i].f); w[i] = Math.cos(k * Math.PI / 2); w[i + 1] = Math.sin(k * Math.PI / 2); }
    L.forEach((l, j) => { aim(l.q.playbackRate, Math.min(2.2, Math.max(.6, f / l.f)), t, .04); aim(l.g.gain, w[j], t, .05); });
    aim(e.lp.frequency, 900 + rpm * 2600 + gas * 2600, t, .08); aim(e.eg.gain, run && t > this.starting ? LEVEL[this.id].eng * (.2 + Math.min(1, rpm) * .12 + gas * .2) : 0, t, .1);
    if (horn && !this.horn) this.horn = this.play('horn', 1, true) || null; else if (!horn && this.horn) { this.horn(); this.horn = null; }
  }
<<<<<<< HEAD
  rain(k, cabin) { if (this.c) this.ring('rain', k * (cabin ? 1 : .8), .4); }
  wipe() { this.play('wipe'); }
  // the town around: how loud the street, crickets at night, cicadas in the sun (0 to 1)
  around(street, night, heat) { if (!this.c) return; this.ring('town', street, 1.2); this.ring('night', night, 1.2); this.ring('heat', heat, 1.2); }
  // a seller, a wedding or the call to prayer somewhere behind the houses; the radio makes room. false while another one can be heard
  street(n) {
    const c = this.c, [file, level, secs] = STREET[n]; if (!c || this.resting || c.currentTime < (this.busy || 0)) return false; if (!this.far) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3800; lp.connect(this.muff); this.far = new Player(c, lp, 1); }
    this.far.vol = level; this.busy = c.currentTime + secs + 20; this.far.f = null; this.far.play(file); if (n === 'ezan') this.quiet(secs, .12); return true;
  }
  honk(d) { this.play(Math.random() < .6 ? 'honk' : 'honk2', 1 / (1 + d / 18), false, .88 + Math.random() * .3, this.muff); }
  door(open) { this.play(open ? 'open' : 'close'); } tick(a) { this.play(a ? 'tick' : 'tock'); } gear() { this.play('gear'); } hand() { this.play('hand'); } brake(k) { this.play('brake', k); }
=======
  burst(len, freq, vol) { if (!this.c) return; const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(this.out); s.start(t); s.stop(t + len); }
  tone(f, len, vol) { if (!this.c) return; const c = this.c, o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len); }
  honk(d) { if (!this.c) return; const v = .09 / (1 + d / 18); for (const f of [420, 530]) { this.tone(f, .35, v); } }
  door(open) { this.play(open ? 'open' : 'close') || this.burst(.55, 2600, .25); } tick(a) { this.play(a ? 'tick' : 'tock') || this.tone(a ? 1250 : 950, .03, .12); } gear() { this.play('gear') || this.burst(.07, 700, .3); } hand() { this.play('hand') || this.burst(.07, 700, .3); } brake(k) { this.play('brake', k); }
  skid(k) { this.burst(.5, 950, .05 + k * .07); }   // tyres at their limit
>>>>>>> origin/main
  // the cash desk: coin, note, right, wrong
  money(k) { if (k === 'coin') this.play('coin', 1, false, .94 + Math.random() * .14); else if (k === 'note') this.play('note'); else if (k === 'right') this.play('till'); }
  cash() { this.play('till'); } crash(p) { this.play('crash', Math.min(1, .3 + p * .08), false, .92 + Math.random() * .16); }
}
