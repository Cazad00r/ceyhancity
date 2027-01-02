// Music: one piece in the menu and the radio of the vehicle. Files are in muzik/, sources in muzik/KAYNAKLAR.md. They are fetched quietly after
// the game stands, one song ahead, so a tap plays at once and nothing waits for them. They stay packed: only the piece that is heard is unpacked, bit by bit.
const TURKU = 'Turku';   // the band Turku, Nomads of the Silk Road (CC BY 4.0)
const X = 'Freesound, xserra';   // CC BY 4.0
export const MENU = { file: 'menu.mp3', title: 'Bağlama', by: X };
// what Patron marked as good or has not judged yet. What he disliked is gone (yapitlar/ses/isaretler.md)
export const TRACKS = [...[['sut-ictim', 'Süt İçtim Dilim Yandı'], ['saza-niye', 'Saza Niye Gelmedin'], ['uskudar', 'Üsküdar\'a Gider İken'], ['rampi', 'Rampi Rampi']].map(([f, title]) => ({ file: f + '.mp3', title, by: TURKU })), { file: 'ud.mp3', title: 'Ud ile bir şarkı', by: 'Asım Tokel' }, MENU];
// the player's own songs stay on the player's device (IndexedDB) and never leave it. While there are any, the radio plays only them
const store = mode => new Promise((ok, no) => { const q = indexedDB.open('radyo', 1); q.onupgradeneeded = () => q.result.createObjectStore('sarki', { autoIncrement: true }); q.onerror = () => no(q.error); q.onsuccess = () => ok(q.result.transaction('sarki', mode)); });
const asked = (t, q) => new Promise((ok, no) => { t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); });
export const OWN = {
  async list() { const t = await store('readonly'); return (await asked(t, t.objectStore('sarki').getAll())).map(({ name, blob }) => ({ file: URL.createObjectURL(blob), title: name })); },
  async add(files) { const t = await store('readwrite'), s = t.objectStore('sarki'); for (const f of files) s.add({ name: f.name.replace(/\.[^.]+$/, '').slice(0, 60), blob: new Blob([f], { type: f.type || 'audio/mpeg' }) }); await asked(t); },
  async clear() { const t = await store('readwrite'); t.objectStore('sarki').clear(); await asked(t); },
};
const at = f => f.startsWith('blob:') ? f : new URL(`../muzik/${f}`, import.meta.url).href;
const glide = (p, v, t, k) => p.setTargetAtTime(v, t, k), have = new Map();
const fetched = f => { if (f.startsWith('blob:')) return Promise.resolve(f); let q = have.get(f); if (!q) { q = fetch(at(f)).then(r => { if (!r.ok) throw r.status; return r.blob(); }).then(b => q.url = URL.createObjectURL(b)); q.catch(() => have.delete(f)); have.set(f, q); } return q; };
const keep = l => { for (const [f, q] of have) if (!l.includes(f) && q.url) { URL.revokeObjectURL(q.url); have.delete(f); } };
export class Player {
  constructor(c, to, vol) { this.c = c; this.vol = vol; this.g = c.createGain(); this.g.gain.value = 0; this.g.connect(to); this.a = new Audio(); this.a.preload = 'auto'; this.a.setAttribute('playsinline', ''); c.createMediaElementSource(this.a).connect(this.g); }
  // what is already here starts inside the tap itself, as iPhone wants; otherwise from the net, without waiting for the whole file
  play(f) {
    clearTimeout(this.end); this.want = true; if (this.f !== f) { this.f = f; const q = have.get(f); this.a.src = q?.url || at(f); } const t = this.c.currentTime, g = this.g.gain; g.cancelScheduledValues(t); glide(g, this.vol, t, .2); this.again();
  }
  again() { if (this.want && this.a.paused && !this.a.ended) this.a.play().catch(() => 0); }
  hush(secs) { const t = this.c.currentTime, g = this.g.gain; g.cancelScheduledValues(t); g.setTargetAtTime(this.vol * .3, t, .08); g.setTargetAtTime(this.vol, t + secs, .4); }   // steps back while somebody talks
  stop() { clearTimeout(this.end); this.want = false; const t = this.c.currentTime, g = this.g.gain; g.cancelScheduledValues(t); glide(g, 0, t, .07); this.end = setTimeout(() => this.a.pause(), 400); }
}
// on: switched on by the player, out: what it is heard through. Outside the vehicle it is muffled by the body, inside it comes from a small speaker
export class Radio {
  constructor(tracks = TRACKS) { this.tracks = tracks; this.on = false; this.i = Math.floor(Math.random() * tracks.length); this.bad = 0; this.changed = () => 0; }
  // the player's own songs in place of the station, or the station again
  async mine() { const was = this.tracks; let l = []; try { l = await OWN.list(); } catch { /* no store in this browser */ } for (const q of was) if (q.file.startsWith('blob:')) URL.revokeObjectURL(q.file); this.own = l.length; this.tracks = l.length ? l : TRACKS; if (l.length || was !== TRACKS) { this.i = Math.floor(Math.random() * this.tracks.length); if (this.on && !this.held) this.go(); } return l.length; }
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
