// What people in the vehicle say, and when. Rules only: sound.js plays it, hud.js writes it. Every line is a recording in konusma/;
// what has no recording is never said (js/voices.js lists them, tools/voices.py makes it). Run: node tools/talk.mjs
import { VOICED } from './voices.js';
// who: g young person, e man, a old man, k woman, t old woman; s the driver. kinds of people.js that may say it
export const CAST = { g: { name: 'Genç', kinds: [1, 5] }, e: { name: 'Yolcu', kinds: [0, 1] }, a: { name: 'Amca', kinds: [2] }, k: { name: 'Yolcu', kinds: [3] }, t: { name: 'Teyze', kinds: [4] }, s: { name: 'Sen' } };
// [name, moment, [who, words], [who, words] ...]
export const SCRIPT = [
  // somebody wants to get off soon
  ['in1', 'ask', ['e', 'Müsait bir yerde inecek var!']], ['in2', 'ask', ['k', 'Kaptan, müsait bir yerde inebilir miyim?']], ['in3', 'ask', ['a', 'Kaptan, durakta inecek var.']],
  ['in4', 'ask', ['t', 'Evladım, şurada indiriver beni.']], ['in5', 'ask', ['g', 'Abi, müsait bir yerde.']], ['in6', 'ask', ['k', 'Durakta inecek var!']], ['in7', 'ask', ['a', 'Müsait bir yerde indir evladım.'], ['s', 'Tamam amca, duruyorum.']],
  // getting on
  ['bin1', 'on', ['a', 'Selamünaleyküm.'], ['s', 'Aleykümselam amca, hoş geldin.']], ['bin2', 'on', ['k', 'Kolay gelsin.']], ['bin3', 'on', ['t', 'Oh, çok şükür geldin evladım. Ayaklarıma kara sular indi.']], ['bin4', 'on', ['e', 'Hayırlı işler kaptan.'], ['s', 'Sağ ol abi, geç otur.']],
  ['bin5', 'on', ['g', 'Selam abi.']], ['bin6', 'on', ['k', 'Günaydın, kolay gelsin.'], 'day'], ['bin7', 'on', ['e', 'İyi akşamlar.'], 'night'],
  ['has1', 'on', ['t', 'Evladım, bu hastaneye gider mi?'], ['s', 'Gider teyzem, geç otur.'], 'hospital'], ['has2', 'on', ['a', 'Hastaneye gidiyor değil mi?'], ['s', 'Gidiyor amca, buyur.'], 'hospital'],
  ['bil1', 'pay', ['e', 'Bir tam uzatır mısınız?']], ['bil2', 'pay', ['k', 'Şuradan bir kişi alır mısın?']], ['ogr1', 'pupil', ['g', 'Bir öğrenci, abi.']], ['ogr2', 'pupil', ['g', 'Abi, öğrenci.']],
  // the change
  ['ust1', 'right', ['e', 'Sağ ol kaptan.']], ['ust2', 'right', ['k', 'Teşekkür ederim.']], ['ust3', 'right', ['t', 'Allah razı olsun evladım.']], ['ust4', 'tip', ['a', 'Üstü kalsın evladım.']], ['ust5', 'tip', ['e', 'Kalsın kaptan, çay içersin.']],
  ['ust6', 'short', ['k', 'Pardon, para üstü eksik galiba.']], ['ust7', 'short', ['e', 'Kaptan, eksik verdin.']], ['ust8', 'back', ['a', 'Evladım fazla verdin, al şunu.']], ['ust9', 'late', ['e', 'Kaptan, para üstünü unuttun!']],
  // getting off
  ['iner1', 'off', ['e', 'Hayırlı işler.']], ['iner2', 'off', ['k', 'Teşekkürler, kolay gelsin.']], ['iner3', 'off', ['a', 'Eline sağlık evladım.']], ['iner4', 'off', ['t', 'Allah kaza bela vermesin.']], ['iner5', 'off', ['g', 'Sağ ol abi.']],
  // the way it is driven
  ['fren1', 'rough', ['t', 'Ay, yavaş evladım!']], ['fren2', 'rough', ['e', 'Kaptan, biraz yavaş!']], ['fren3', 'rough', ['a', 'Oğlum yavaş, can taşıyorsun.']], ['fren4', 'rough', ['k', 'Biraz yavaş gidebilir miyiz?']],
  ['kaza1', 'crash', ['e', 'Hop, dikkat!']], ['kaza2', 'crash', ['t', 'Aman Allah\'ım!']], ['kaza3', 'crash', ['k', 'Ay, ne oluyor?']], ['gecti1', 'missed', ['e', 'Kaptan, durağı geçtin!']], ['gecti2', 'missed', ['k', 'Ben inecektim ama!']],
  ['kapi1', 'dawdle', ['e', 'Kaptan, hareket edelim artık.']], ['yag1', 'rain', ['a', 'Yağmur bastırdı, iyi ki bindik.']], ['yag2', 'rain', ['k', 'Şemsiyeyi de evde unuttum ya.']],
  // small talk on the way
  ['soh1', 'chat', ['a', 'Bu sene karpuz nasıl, kaptan?'], ['s', 'Bereketli amca, maşallah.']], ['soh2', 'chat', ['t', 'Kızım, pazara mı gidiyorsun?'], ['k', 'Yok teyze, eve dönüyorum.']],
  ['soh3', 'chat', ['k', 'Alo? Geliyorum, dolmuştayım. Beş dakikaya oradayım.']], ['soh4', 'chat', ['g', 'Sınav nasıl geçti?'], ['e', 'Hiç sorma ya.']], ['soh5', 'chat', ['a', 'Eskiden buralar hep portakal bahçesiydi.'], ['g', 'Hadi ya, gerçekten mi?']],
  ['soh6', 'chat', ['e', 'Hava da amma sıcak.'], ['a', 'Çukurova burası oğlum, alışacaksın.'], 'dry'], ['soh7', 'chat', ['t', 'Kaptan, şu radyonun sesini biraz kısıver.'], ['s', 'Hemen teyzem.'], 'radio'], ['soh8', 'chat', ['g', 'Kaptan, camı açabilir miyiz?'], ['s', 'Aç aç, rahat ol.'], 'dry'],
];
const LIST = SCRIPT.map(([id, on, ...r]) => ({ id, on, when: typeof r.at(-1) === 'string' ? r.pop() : null, say: r.map(([who, text], i) => ({ who, text, file: `${id}-${i + 1}` })) }));
export const LINES = LIST;
// how much it matters, seconds after which it is no longer worth saying, chance, seconds until the same moment speaks again
const MOMENT = { crash: [5, 1, .8, 9], missed: [4, 3, 1, 5], ask: [4, 6, 1, 4], rough: [3, 1.2, .6, 14], short: [3, 2, 1, 2], late: [3, 2, 1, 2], back: [3, 2, 1, 2], tip: [3, 2, 1, 3], pupil: [2, 2.5, .6, 6], pay: [2, 2.5, .5, 9], on: [2, 2.5, .55, 5], off: [2, 2, .5, 5], right: [1, 1.5, .5, 7], dawdle: [1, 3, 1, 40], rain: [1, 5, 1, 120], chat: [0, 4, 1, 38] };
export class Talk {
  constructor(r = Math.random, voiced = VOICED) { this.r = r; this.t = 0; this.last = {}; this.said = []; this.wait = null; this.now = null; this.quiet = 0; this.list = LIST.filter(l => l.say.every(s => voiced.includes(s.file))); }
  get any() { return this.list.length > 0; }
  // on: the moment, kinds: who is there to say it (kinds of people.js), is: what is true now { hospital, night, rain, radio }
  hear(on, kinds, is = {}) {
    const [rank, keep, chance, rest] = MOMENT[on]; if (this.t - (this.last[on] ?? -1e9) < rest || this.r() > chance || this.wait && this.wait.rank > rank) return false;
    const fits = w => w === 's' || kinds.some(k => CAST[w].kinds.includes(k)), when = { day: !is.night, night: is.night, dry: !is.rain, hospital: is.hospital, radio: is.radio };
    let l = this.list.filter(l => l.on === on && (!l.when || when[l.when]) && l.say.every(s => fits(s.who))); if (!l.length) return false;
    const fresh = l.filter(q => !this.said.includes(q.id)); if (fresh.length) l = fresh; else if (on === 'chat') return false; else { const age = q => this.said.lastIndexOf(q.id); l = l.sort((a, b) => age(a) - age(b)).slice(0, 1); }   // small talk is not repeated while it is remembered, other lines the oldest first
    this.last[on] = this.t; this.wait = { rank, until: this.t + keep, line: l[Math.floor(this.r() * l.length)] }; return true;
  }
  // next thing to say, { who, text, file }, or null. The player answers by telling how long it takes (talking), so that nobody is cut off by less than an accident
  step(dt) {
    this.t += dt; if (this.now && this.t < this.now.end) { if (!(this.wait?.rank >= 5 && this.now.rank < 5)) return null; }
    if (this.now && !(this.wait?.rank >= 5) && this.now.at < this.now.line.say.length - 1) { this.now.at++; return this.turn(); }
    if (this.now) { this.now = null; this.quiet = this.t + (this.wait?.rank >= 3 ? 0 : .7); } const w = this.wait; if (!w) return null; if (this.t > w.until) { this.wait = null; return null; } if (this.t < this.quiet) return null;
    this.wait = null; this.now = { line: w.line, rank: w.rank, at: 0, end: 0 }; this.said.push(w.line.id); if (this.said.length > 22) this.said.shift(); return this.turn();
  }
  turn() { const s = this.now.line.say[this.now.at]; this.now.end = this.t + 1.5; return s; }
  talking(s) { if (this.now) this.now.end = this.t + s + .22; }
  hush() { this.now = this.wait = null; }
}
