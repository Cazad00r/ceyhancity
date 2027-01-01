// All sounds are synthesised. Nothing plays before the first tap, as browsers require.
export class Sound {
  constructor() { this.on = true; }
  start() {
    if (this.c) { this.c.resume?.(); return; }
    try {
      const c = this.c = new (window.AudioContext || window.webkitAudioContext)(), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
      this.out = g(this.on ? .5 : 0, c.destination); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; this.lp = lp; this.eg = g(.0, this.out); lp.connect(this.eg);
      this.osc = [1, .5, 2.01].map((k, i) => { const o = c.createOscillator(); o.type = i === 1 ? 'square' : 'sawtooth'; o.connect(g([.5, .35, .12][i], lp)); o.start(); o.k = k; return o; });
      this.hg = g(0, this.out); for (const f of [392, 494]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(this.hg); o.start(); }
      const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = nb;
    } catch { this.c = null; }
  }
  mute(on) { this.on = on; if (this.c) this.out.gain.value = on ? .5 : 0; }
  engine(rpm, gas, horn, run) { if (!this.c) return; const t = this.c.currentTime, f = 34 + rpm * 92; for (const o of this.osc) o.frequency.setTargetAtTime(f * o.k, t, .05); this.lp.frequency.setTargetAtTime(260 + rpm * 500 + gas * 420, t, .08); this.eg.gain.setTargetAtTime(run ? .1 + gas * .09 : 0, t, .08); this.hg.gain.setTargetAtTime(horn ? .07 : 0, t, .01); }
  burst(len, freq, vol) { if (!this.c) return; const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(this.out); s.start(t); s.stop(t + len); }
  tone(f, len, vol) { if (!this.c) return; const c = this.c, o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len); }
  honk(d) { if (!this.c) return; const v = .09 / (1 + d / 18); for (const f of [420, 530]) { this.tone(f, .35, v); } }
  door() { this.burst(.55, 2600, .25); } tick(a) { this.tone(a ? 1250 : 950, .03, .12); } cash() { this.tone(1320, .12, .12); setTimeout(() => this.tone(1760, .2, .1), 70); } crash(p) { this.burst(.4, 300, Math.min(1, .3 + p * .08)); } gear() { this.burst(.07, 700, .3); }
}
