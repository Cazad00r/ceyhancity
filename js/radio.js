// Music: one piece in the menu and the radio of the vehicle. Files in muzik/ are streamed and only fetched when they are first heard,
// so they cost neither start time nor the memory of a decoded song. Sources: muzik/KAYNAKLAR.md
export const MENU = null;      // { file, title, by }
export const TRACKS = [];      // [{ file, title, by }]
const url = f => new URL(`../muzik/${f}`, import.meta.url).href, glide = (p, v, t, k) => p.setTargetAtTime(v, t, k);
class Player {
  constructor(c, to, vol) { this.c = c; this.vol = vol; this.g = c.createGain(); this.g.gain.value = 0; this.g.connect(to); this.a = new Audio(); this.a.preload = 'none'; c.createMediaElementSource(this.a).connect(this.g); }
  play(f) { clearTimeout(this.end); if (this.f !== f) { this.f = f; this.a.src = url(f); } glide(this.g.gain, this.vol, this.c.currentTime, .25); return this.a.play().catch(() => 0); }
  stop() { clearTimeout(this.end); glide(this.g.gain, 0, this.c.currentTime, .15); this.end = setTimeout(() => this.a.pause(), 700); }
}
// on: switched on by the player, out: what it is heard through. Outside the vehicle it is muffled by the body, inside it comes from a small speaker
export class Radio {
  constructor(tracks = TRACKS) { this.tracks = tracks; this.on = false; this.i = Math.floor(Math.random() * tracks.length); this.changed = () => 0; }
  get ready() { return this.tracks.length > 0; }
  get title() { const q = this.tracks[this.i]; return q ? q.by ? `${q.title}, ${q.by}` : q.title : ''; }
  wire(c, out) {
    const hp = c.createBiquadFilter(), lp = this.lp = c.createBiquadFilter(), g = this.g = c.createGain(); hp.type = 'highpass'; hp.frequency.value = 170; lp.type = 'lowpass'; lp.frequency.value = 6500; hp.connect(lp).connect(g).connect(out); this.c = c;
    this.p = new Player(c, hp, .8); this.p.a.onended = () => this.next(); this.p.a.onerror = () => { if (this.on && this.bad++ < this.tracks.length) this.next(true); else this.set(false); }; this.bad = 0; this.p.a.onplaying = () => this.bad = 0; if (this.on) this.go();
  }
  go() { if (this.p && this.ready) this.p.play(this.tracks[this.i].file); }
  set(on) { this.on = on && this.ready; if (this.on) this.go(); else this.p?.stop(); this.changed(); }
  toggle() { this.set(!this.on); }
  next() { if (!this.ready) return; this.i = (this.i + 1) % this.tracks.length; if (this.on) this.go(); this.changed(); }
  inside(cabin) { if (!this.g || this.was === cabin) return; this.was = cabin; const t = this.c.currentTime; glide(this.lp.frequency, cabin ? 6500 : 1100, t, .15); glide(this.g.gain, cabin ? 1 : .45, t, .15); }
  // behind a menu it waits where it is
  hold(on) { if (!this.on || !this.p) return; if (on) this.p.stop(); else this.go(); }
}
export class Menu {
  constructor(c, out) { this.p = new Player(c, out, .7); this.p.a.loop = true; }
  set(on) { if (on) this.p.play(MENU.file); else this.p.stop(); }
}
