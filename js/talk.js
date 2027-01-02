// What people in the vehicle say, and when. Rules only: the words are in lines.js, sound.js plays them, hud.js writes them. Every line is a recording
// in konusma/; what has no recording is never said (js/voices.js lists them, tools/voices.py makes it). Run: node tools/talk.mjs
// One thing is said at a time, always. What was heard longest ago comes first, also in the next game (past is kept by main.js), so no two trips are alike.
import { VOICED } from './voices.js'; import { VOICE } from './bodies.js'; import { CAST, SAYS, STORIES } from './lines.js'; export { CAST };
const split = (x, by) => x.split(by), plain = x => { const m = x.match(/^\[(.*?)\] (.+)$/); return m ? { mood: m[1], text: m[2] } : { text: x }; }, line = (who, x, file) => ({ who, file: `${who}-${file}`, ...plain(x) });
// moments: { id, on, when, say: [line, ..] }
export const LINES = Object.entries(SAYS).flatMap(([v, m]) => Object.entries(m).flatMap(([on, all]) => split(all, ' | ').map((x, i) => { const [say, when] = split(x, ' @'), [q, a] = split(say, ' > '), n = `${on}${i + 1}`; return { id: `${v}-${n}`, on, when, say: [line(v, q, n), ...a ? [line('s', a, `${v}-${n}`)] : []] }; })));
// stories: go = parts, a part = the ways it can go, a way = its turns, a turn = the lines of which one is said
export const TALES = STORIES.map(({ id, hero, is, go }) => ({ id, hero: split(hero, ' '), is: is ? split(is, ' ') : [], go: go.map((p, i) => [p].flat().map((w, j) => split(w, ' > ').map((t, k) => split(t, ' / ').flatMap(a => { const [v, x] = [a.slice(0, a.indexOf(': ')), a.slice(a.indexOf(': ') + 2)]; return split(v, ',').map(u => line(u, x, `${id}${i + 1}${'abc'[j]}${k + 1}`)); })))) }));
export const ALL = [...LINES.flatMap(l => l.say), ...TALES.flatMap(t => t.go.flat(3))];
// how much it matters, seconds after which it is no longer worth saying, chance, seconds until the same moment speaks again
const MOMENT = { crash: [5, 1, .8, 9], missed: [4, 3, 1, 5], ask: [4, 8, 1, 4], rough: [3, 1.2, .6, 16], short: [3, 2, 1, 2], late: [3, 2, 1, 2], back: [3, 2, 1, 2], tip: [3, 2, 1, 3], pupil: [2, 2.5, .6, 6], pay: [2, 2.5, .5, 9], on: [2, 2.5, .6, 5], thanks: [3, 3, 1, 4], grumble: [3, 3, 1, 4], off: [2, 2, .5, 6], right: [1, 1.5, .5, 9], dawdle: [1, 3, 1, 40], rain: [1, 5, 1, 150] };
const truth = is => ({ day: !is.night, night: is.night, dry: !is.rain, rain: is.rain, hospital: is.hospital, radio: is.radio, stop: !is.off });
export class Talk {
  constructor(r = Math.random, voiced = VOICED, past = {}) {
    this.r = r; this.t = 0; this.last = {}; this.past = past; this.wait = this.now = this.tale = null; this.quiet = 0; this.rest = 6 + r() * 12; const has = new Set(voiced), ok = l => has.has(l.file); this.has = ok;
    this.list = LINES.filter(l => l.say.every(ok)); this.tales = TALES.filter(t => t.go[0].some(w => w.every(u => u.some(ok))));
  }
  get any() { return this.list.length > 0; }
  mark(id) { this.past[id] = this.past.n = (this.past.n || 0) + 1; }
  // one of those that were used longest ago: the never used ones by chance, otherwise among the older half
  old(all, id = q => q.id) { const a = q => this.past[id(q)] || 0, l = [...all].sort((p, q) => a(p) - a(q)), n = l.filter(q => !a(q)).length || Math.ceil(l.length / 2); return l[Math.floor(this.r() * n)]; }
  // a voice for somebody who gets on: one that fits, that nobody aboard has, and that was not heard lately
  // the voice that belongs to the body; if it is already on board, another one that fits
  voice(look, aboard = []) { const own = VOICE[look.model]; if (own && !aboard.includes(own)) { this.mark('v-' + own); return own; } const l = Object.keys(CAST).filter(v => CAST[v].kinds?.includes(look.kind) && (look.kind !== 5 || !!CAST[v].girl === !!CAST[own]?.girl)), free = l.filter(v => !aboard.includes(v)), v = this.old(free.length ? free : l, v => 'v-' + v); this.mark('v-' + v); return v; }
  // on: the moment, voices: who is there to say it, is: what is true now { hospital, night, rain, radio, off: wants to get off away from a stop }
  hear(on, voices, is = {}) {
    const [rank, keep, chance, rest] = MOMENT[on]; if (this.t - (this.last[on] ?? -1e9) < rest || this.r() > chance || this.wait && this.wait.rank > rank) return false;
    const now = truth(is), l = this.list.filter(l => l.on === on && (!l.when || now[l.when]) && voices.includes(l.say[0].who)); if (!l.length) return false;
    const q = this.old(l); this.last[on] = this.t; this.wait = { id: q.id, rank, until: this.t + keep, say: q.say }; return true;
  }
  // small talk, asked for while the ride is quiet: begins a story or goes on with it. Between two stories, and between their parts, people are silent for a while
  chat(voices, is = {}) {
    let q = this.tale; if (q && !voices.includes(q.hero)) q = this.tale = null; if (this.now || this.wait || this.t < this.rest) return false;
    if (!q) {
      const now = truth(is), l = this.tales.filter(t => t.is.every(w => now[w])).flatMap(t => { const hero = t.hero.filter(h => voices.includes(h) && t.go[0].some(w => this.cast(w, { t, hero: h, met: [] }, voices))); return hero.length ? [{ id: t.id, t, hero }] : []; });
      if (!l.length) { this.rest = this.t + 15; return false; } const s = this.old(l, q => 't-' + q.id); this.mark('t-' + s.id); q = this.tale = { t: s.t, hero: this.old(s.hero, v => 'v-' + v), at: 0, met: [] };
    }
    const ways = q.t.go[q.at].map(w => this.cast(w, q, voices)).filter(Boolean), last = ++q.at >= q.t.go.length || !ways.length; if (last) this.tale = null;
    this.rest = this.t + (last ? 16 + this.r() * 38 : 7 + this.r() * 13); if (!ways.length) return false; const say = this.old(ways, w => w[0].file); q.met.push(...say.map(l => l.who)); this.wait = { id: say[0].file, rank: 0, until: this.t + 4, say }; return true;
  }
  // who says which line of it: the hero stays the same, somebody who already joined in goes on, otherwise anybody who is there, now and then the driver. null: nobody can
  cast(way, q, voices) {
    const say = []; for (const turn of way) {
      const before = say.at(-1)?.who, l = turn.filter(a => this.has(a) && a.who !== before && (a.who === 's' || voices.includes(a.who)) && (a.who === q.hero || !q.t.hero.includes(a.who))); if (!l.length) return null;
      const same = l.filter(a => a.who === q.hero), met = l.filter(a => a.who !== 's' && q.met.includes(a.who)), ride = l.filter(a => a.who !== 's'), s = l.find(a => a.who === 's'), o = same.length ? same : met.length ? met : s && (!ride.length || this.r() < .3) ? [s] : ride; say.push(this.old(o, a => a.file));
    } return say;
  }
  // next thing to say, { who, text, file }, or null. The player answers by telling how long it takes (talking), so that nobody is cut off by less than an accident
  step(dt) {
    this.t += dt; const w = this.wait, n = this.now, alarm = w?.rank >= 5; if (n && this.t < n.end && !(alarm && n.rank < 5)) return null;
    if (n && !alarm && !(w?.rank >= 4 && n.rank < 1) && n.at < n.say.length - 1) { n.at++; return this.turn(); }   // somebody who wants to get off does not wait for the end of a chat
    if (n) { this.now = null; this.quiet = this.t + (w?.rank >= 3 ? .15 : .7); } if (!w) return null; if (this.t > w.until) { this.wait = null; return null; } if (this.t < this.quiet && !alarm) return null;
    this.wait = null; this.now = { say: w.say, rank: w.rank, at: 0, end: 0 }; this.mark(w.id); return this.turn();
  }
  turn() { const s = this.now.say[this.now.at]; this.now.end = this.t + 1.5; if (this.now.rank < 1) this.mark(s.file); return s; }
  talking(s) { if (this.now) this.now.end = this.t + s + .18 + this.r() * .3; }
  // whose lips move now
  get mouth() { const n = this.now; return n && this.t < n.end - .25 ? n.say[n.at].who : null; }
  hush() { this.now = this.wait = null; }
  // a new trip: new people, no story from before
  begin() { this.hush(); this.tale = null; this.rest = this.t + 8 + this.r() * 14; }
}
