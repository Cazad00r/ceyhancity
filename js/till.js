// The cash desk on the screen: a panel that slides in while the vehicle stands at a stop. Rules in change.js.
// The page is only touched when something has changed (desk.rev); the patience bar moves four times a second and glides in between.
import { MONEY, lira } from './change.js';
const $ = s => document.querySelector(s), INK = { 1000: '#b0413c', 2000: '#3f8a4e', 5000: '#d07a25', 10000: '#3573ad', 20000: '#a84f86' };
const piece = v => v >= 1000 ? `<span class="note" style="--c:${INK[v]}">${v / 100}</span>` : `<span class="coin c${v}">${v === 50 ? '50<small>kr</small>' : v / 100}</span>`;
const WORD = ['', 'bir', 'iki', 'üç'], cap = s => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1), who = m => [m.full && `${WORD[m.full]} tam`, m.pupil && `${WORD[m.pupil]} öğrenci`].filter(Boolean).join(', ');
const HELLO = ['{} kaptan.', 'Kolay gelsin, {}.', '{} alır mısın?', '{}, sağ ol.'], QUICK = ['Maşallah, ne hızlı!', 'Bozuğu sende kalsın.', 'Bereket versin kaptan.'], FINE = ['Sağ ol kaptan.', 'Hayırlı işler.', 'Eyvallah.'], LATE = ['Kalsın kalsın, geç kaldım!', 'Üstü sende kalsın artık.'];
export class Till {
  // on: sound(kind), paid(result) for the money and the mood of the trip
  constructor(on) {
    this.on = on; this.open = this.away = false; this.t = 0; const e = this.e = $('#till');
    e.innerHTML = `<div class="who"><span class="gave"></span><p><b></b><small></small></p><div class="led"><small>Üstü</small><b></b></div><button class="later" type="button">Sonra<small></small></button></div><i class="pat"><i></i></i><div class="desk"><div class="hand"></div><button class="give" type="button">Ver<small></small></button></div><div class="slots">${MONEY.map(v => `<button type="button" data-v="${v}" aria-label="${lira(v)} TL koy">${piece(v)}</button>`).join('')}</div>`;
    [this.gave, this.says, this.sums, this.due, this.rest, this.pat, this.hand, this.row, this.give, this.later] = ['.gave', 'p b', 'p small', '.led b', '.later small', '.pat i', '.hand', '.give small', '.give', '.later'].map(s => e.querySelector(s));
    const hit = ev => { const b = ev.target.closest('button'); if (!b || ev.type === 'click' && ev.detail) return; ev.preventDefault(); this.press(b); }; e.addEventListener('pointerdown', hit); e.addEventListener('click', hit);
    const o = this.owe = $('#owe'); o.onclick = () => { this.away = false; o.blur(); };
  }
  press(b) {
    const d = this.desk; if (!d) return; if (b === this.later) { this.away = true; return; }
    if (b === this.give) { const o = d.give(); if (o) { this.word = this.answer(o); this.on.sound(o.kind === 'right' ? 'right' : 'wrong'); this.on.paid(o); if (o.kind === 'short') this.hand.animate?.([0, -7, 6, -4, 0].map(x => ({ transform: `translateX(${x}px)` })), 280); } }
    else if (b.dataset.v) { if (d.put(+b.dataset.v)) { this.fresh = true; this.on.sound(+b.dataset.v < 1000 ? 'coin' : 'note'); } } else if (b.dataset.i && d.take(+b.dataset.i)) this.on.sound('note');
  }
  pick(l) { let s; do s = l[Math.floor(Math.random() * l.length)]; while (s === this.said); return this.said = s; }
  answer(o) { return o.kind === 'short' ? ['bad', this.desk.held ? `${lira(o.by)} TL eksik kaptan.` : 'Para üstü kaptan?'] : o.kind === 'back' ? ['good', `${lira(o.by)} TL fazla, al bunu.`] : o.kind === 'much' ? ['bad', 'Çok sağ ol kaptan!', `${lira(o.by)} TL fazla gitti`] : o.kind === 'late' ? ['bad', this.pick(LATE)] : ['good', this.pick(o.tip ? QUICK : FINE), o.tip && `+${lira(o.tip)} TL bahşiş`]; }
  // rules, once per step of the game; they only count while the desk is in sight
  step(dt) { const d = this.desk; if (!d || !this.open) return; const e = d.step(dt); if (e === 'late') { this.word = this.answer(d.last); this.on.sound('wrong'); this.on.paid(d.last); } else if (e) this.word = null; }
  // more: somebody is still boarding
  draw(dt, can, more) {
    const d = this.desk, n = d ? d.list.length : 0; if (!n) this.away = false; const open = !!(can && !this.away && (n || this.open && more));
    if (open !== this.open) { this.open = open; this.e.classList.toggle('in', open); this.e.inert = !open; document.body.classList.toggle('tillin', open); this.rev = -1; this.t = 9; }
    const owe = can && this.away ? n : 0; if (owe !== this.owed) { this.owed = owe; this.owe.hidden = !owe; if (owe) this.owe.textContent = `Para üstü ver, ${owe} ödeme`; }
    if (!open) return; const m = d.now;
    if ((this.t += dt) > .25) { this.t = 0; const k = m ? Math.round(d.patience * 100) / 100 : 1, c = k > .5 ? '' : k > .25 ? 'mid' : 'low'; if (k !== this.k) { this.k = k; this.pat.style.transform = `scaleX(${k})`; } if (c !== this.c) this.pat.className = this.c = c; }
    if (this.rev === d.rev) return; this.rev = d.rev; const text = (e, s) => { if (e.textContent !== s) e.textContent = s; };
    if (m !== this.m) { this.m = m; this.word = null; if (m) { this.hi = (who(m).length > 12 ? '{}.' : this.pick(HELLO)).replace('{}', who(m)).replace(/^./, s => cap(s)); } this.gave.innerHTML = m ? m.gave.map(piece).join('') : ''; if (m) this.gave.animate?.([{ transform: 'translateX(-36px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220); text(this.due, m ? lira(m.back) : '0'); }
    const w = m ? this.word || ['', this.hi] : ['', 'Sıradaki yolcu biniyor']; text(this.says, w[1]); text(this.sums, w[2] || (m ? `Bilet ${lira(m.fare)}, aldın ${m.gave.map(lira).join(' + ')}` : 'Herkes yerine geçsin')); this.sums.className = w[2] ? w[0] : ''; this.says.className = w[0]; text(this.rest, n > 1 ? `+${n - 1} ödeme` : ''); text(this.row, d.row > 1 ? `seri ${d.row}` : d.held ? lira(d.held) : '');
    const sent = !!d.last && d.last.kind !== 'late', key = d.hand.join() + sent; if (key !== this.key) { this.key = key; if (sent) { this.hand.classList.add('go'); return; } this.hand.classList.remove('go'); this.hand.innerHTML = d.hand.map((v, i) => `<button type="button" data-i="${i}" aria-label="${lira(v)} TL geri al">${piece(v)}</button>`).join('') || '<span>Para üstünü buraya topla</span>'; if (this.fresh) this.hand.lastElementChild.animate?.([{ transform: 'translateY(26px) scale(.8)', opacity: .2 }, { transform: 'none', opacity: 1 }], 130); } this.fresh = false;
    this.give.disabled = !m || !!d.last;
  }
}
