// Music: one piece in the menu and the radio of the vehicle. Files are in muzik/, sources in muzik/KAYNAKLAR.md. They are fetched quietly after
// the game stands, one song ahead, so a tap plays at once and nothing waits for them. They stay packed: only the piece that is heard is unpacked, bit by bit.
const TURKU = 'Turku';   // the band Turku, Nomads of the Silk Road (CC BY 4.0)
export const MENU = { file: 'menu.mp3', title: 'Harmandalı', by: TURKU };
export const TRACKS = [['fidayda', 'Fidayda'], ['misket', 'Misket'], ['uskudar', 'Üsküdar\'a Gider İken'], ['saza-niye', 'Saza Niye Gelmedin'], ['rampi', 'Rampi Rampi'], ['agri-dagi', 'Ağrı Dağı\'ndan Uçtum'], ['sut-ictim', 'Süt İçtim Dilim Yandı'], ['aman-avci', 'Aman Avcı Vurma Beni'], ['atas-ver', 'Ah Bir Ataş Ver'], ['macka', 'Maçka Yolları']].map(([f, title]) => ({ file: f + '.mp3', title, by: TURKU }));
const glide = (p, v, t, k) => p.setTargetAtTime(v, t, k), have = new Map();
const fetched = f => { let q = have.get(f); if (!q) { q = fetch(new URL(`../muzik/${f}`, import.meta.url)).then(r => { if (!r.ok) throw r.status; return r.blob(); }).then(b => q.url = URL.createObjectURL(b)); q.catch(() => have.delete(f)); have.set(f, q); } return q; };
const keep = l => { for (const [f, q] of have) if (!l.includes(f) && q.url) { URL.revokeObjectURL(q.url); have.delete(f); } };
export class Player {
  constructor(c, to, vol) { this.c = c; this.vol = vol; this.g = c.createGain(); this.g.gain.value = 0; this.g.connect(to); this.a = new Audio(); this.a.preload = 'auto'; this.a.setAttribute('playsinline', ''); c.createMediaElementSource(this.a).connect(this.g); }
  // what is already here starts inside the tap itself, as iPhone wants; otherwise from the net, without waiting for the whole file
  play(f) {
    clearTimeout(this.end); this.want = true; if (this.f !== f) { this.f = f; const q = have.get(f); this.a.src = q?.url || new URL(`../muzik/${f}`, import.meta.url).href; } const t = this.c.currentTime, g = this.g.gain; g.cancelScheduledValues(t); glide(g, this.vol, t, .2); this.again();
  }
  again() { if (this.want && this.a.paused && !this.a.ended) this.a.play().catch(() => 0); }
  stop() { clearTimeout(this.end); this.want = false; const t = this.c.currentTime, g = this.g.gain; g.cancelScheduledValues(t); glide(g, 0, t, .07); this.end = setTimeout(() => this.a.pause(), 400); }
}
// on: switched on by the player, out: what it is heard through. Outside the vehicle it is muffled by the body, inside it comes from a small speaker
export class Radio {
  constructor(tracks = TRACKS) { this.tracks = tracks; this.on = false; this.i = Math.floor(Math.random() * tracks.length); this.bad = 0; this.changed = () => 0; }
  get ready() { return this.tracks.length > 0; }
  get title() { const q = this.tracks[this.i]; return q ? q.by ? `${q.title}, ${q.by}` : q.title : ''; }
  wire(c, out) {
    const hp = c.createBiquadFilter(), mid = c.createBiquadFilter(), lp = this.lp = c.createBiquadFilter(), g = this.g = c.createGain(); this.c = c; hp.type = 'highpass'; hp.frequency.value = 190; mid.type = 'peaking'; mid.frequency.value = 1700; mid.Q.value = .8; mid.gain.value = 4; lp.type = 'lowpass'; lp.frequency.value = 6000; hp.connect(mid).connect(lp).connect(g).connect(out);
    this.p = new Player(c, hp, .6); this.p.a.onended = () => this.next(); this.p.a.onerror = () => { if (this.on && this.bad++ < this.tracks.length) this.next(); else this.set(false); }; this.p.a.onplaying = () => { this.bad = 0; this.ahead(); };
  }
  // this song and the one after it
  ahead() { if (!this.ready) return; const a = this.tracks[this.i].file, b = this.tracks[(this.i + 1) % this.tracks.length].file; keep([a, b, MENU?.file]); fetched(a).then(() => fetched(b)).catch(() => 0); }
  go() { if (this.p && this.ready) this.p.play(this.tracks[this.i].file); }
  set(on) { this.on = on && this.ready; if (this.on) this.go(); else this.p?.stop(); this.changed(); }
  toggle() { this.set(!this.on); }
  next() { if (!this.ready) return; this.i = (this.i + 1) % this.tracks.length; if (this.on && !this.held) this.go(); this.changed(); }
  inside(cabin) { if (!this.g || this.was === cabin) return; this.was = cabin; const t = this.c.currentTime; glide(this.lp.frequency, cabin ? 6000 : 1000, t, .15); glide(this.g.gain, cabin ? 1 : .45, t, .15); }
  // behind a menu it waits where it is
  hold(on) { this.held = on; if (!this.on || !this.p) return; if (on) this.p.stop(); else this.go(); }
  again() { if (this.on && !this.held) this.p?.again(); }
}
export class Menu {
  constructor(c, out) { this.p = new Player(c, out, .55); this.p.a.loop = true; fetched(MENU.file).catch(() => 0); }
  set(on) { if (on) this.p.play(MENU.file); else if (this.p.want) this.p.stop(); }
  again() { this.p.again(); }
}
