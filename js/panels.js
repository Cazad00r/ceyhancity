// Pieces of the menus: the vehicle's sign that chooses the line, the purse, the jobs in the garage, the end of a trip.
import { km } from './hud.js';
const $ = s => document.querySelector(s), el = (t, s, ...k) => { const e = document.createElement(t); if (s) e.textContent = s; e.append(...k); return e; }, up = s => s.toLocaleUpperCase('tr');
// what the sign says: where the line ends, which way it goes; list holds { def, line } and { free }
export function sign(list, n, going) {
  const q = list[n], p = q.free ? ['İstediğin sokağa gir', 'Serbest sürüş'] : q.def.name.split(' – '), back = going?.line?.back && going.line.def === q.def, end = back ? p[0] : p[p.length - 1], rest = back ? p.slice(1).reverse() : p.slice(0, -1), here = !!going && (q.free ? going.free : going.line?.def === q.def), shut = !q.free && !q.line;
  $('#signTo').textContent = up(end); $('#signBy').textContent = up(rest.join(', ')); $('#signGo').classList.toggle('closed', shut); $('#signGo').classList.toggle('long', end.length > (innerWidth < innerHeight ? 16 : 19));
  $('#signInfo').textContent = q.free ? 'Duraksız, yolcusuz' : shut ? 'Bu hat geliştiriliyor' : `${km(q.line.length)}, ${q.line.stops.length} durak${q.def.time ? `, ${Math.round(q.def.time / 60)} dk` : ''}`; $('#signNo').replaceChildren(...list.map((_, i) => Object.assign(el('i'), { className: i === n ? 'on' : '' })));
  $('#resumeText').textContent = here ? q.free ? 'Kaldığın yerden devam et' : 'Kaldığın sefere devam et' : q.free ? 'Serbest sürüşe çık' : shut ? 'Başka bir hat seç' : 'Bu hatta sefere çık'; $('#resume').disabled = $('#signGo').disabled = shut; return { text: q.free ? 'SERBEST' : up(end), here };
}
export function purse(save, t) { $('#money').textContent = `${save.total.toLocaleString('tr')} TL`; $('#trips').textContent = `${save.trips} sefer tamamlandı`; $('#taskText').textContent = t.text; $('#taskGoal').textContent = t.paid ? 'Tamamlandı' : `${t.prize} TL`; const e = $('#task'); e.classList.toggle('won', t.paid); e.style.setProperty('--k', `${t.paid ? 100 : t.done / t.goal * 100}%`); }
export const rows = (sel, list) => $(sel).replaceChildren(...list.flatMap(([a, b]) => [el('dt', a), el('dd', String(b))]));
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.300l2.900 6.300 6.800.8-5 4.700 1.300 6.800-6-3.400-6 3.400 1.300-6.800-5-4.700 6.800-.8z"/></svg>';
export function stars(t) { const s = $('#rStars'), c = $('#rCoins'); c.replaceChildren(...Array.from({ length: Math.max(0, t.stars - 1) * 6 }, (q, i) => { const e = document.createElement('i'); e.style.left = `${(i * 37.7 + 6) % 97}%`; e.style.animationDelay = `${(i * .173 % 1.5).toFixed(2)}s`; return e; })); setTimeout(() => c.replaceChildren(), 3600); s.innerHTML = STAR.repeat(5); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `5 üzerinden ${t.stars} yıldız`); [...s.children].forEach((e, i) => e.classList.toggle('on', i < t.stars)); $('#rSum b').textContent = `${(t.cash + t.tips + t.bonus + (t.prize || 0)).toLocaleString('tr')} TL`; }
// one job in the garage: name, what it is now (text or 0-3 steps), price
export function job(name, text, price, ok, act, level) {
  const b = el('button', '', el('span', name), el('b', price)), s = b.firstChild; if (level === undefined) s.append(el('small', text)); else { const k = el('div'); k.className = 'steps'; for (let i = 0; i < 3; i++) k.append(Object.assign(el('i'), { className: i < level ? 'on' : '' })); s.append(k); b.title = text; } b.disabled = !ok; b.onclick = act; return b;
}
// thin lines from the jobs to the parts of the vehicle: P are the parts on the screen
export function leads(P) {
  const q = [...$('#gList').children].map(b => b.getBoundingClientRect()), mid = innerWidth / 2; $('#leads').innerHTML = q.map((r, i) => { const left = r.left + r.width / 2 < mid, x = left ? r.right : r.left, y = r.bottom - .75, [a, b] = P[i], k = Math.min(60, Math.abs(a - x) * .55) * (left ? 1 : -1); return `<path d="M${x} ${y}H${(x + k).toFixed(1)}L${a.toFixed(1)} ${b.toFixed(1)}"/><circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="6"/>`; }).join('');
}
