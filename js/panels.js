// Pieces of the menus: the card of a line, the purse, the end of a trip.
import { km } from './hud.js';
const $ = s => document.querySelector(s), el = (t, s, ...k) => { const e = document.createElement(t); if (s) e.textContent = s; e.append(...k); return e; };
// a line with its two ends, like a route plan; the places in between are named in small letters
export function lineCard(d, l, go) {
  const b = el('button'), p = d.name.split(' – '), info = el('span'); b.className = `way${d.kind === 'servis' ? ' serv' : ''}`; b.disabled = !l; b.onclick = go;
  if (!l) { b.append(el('strong', d.name), info); info.textContent = 'Geliştiriliyor'; return b; }
  info.append(km(l.length), el('small', `${l.stops.length} durak${d.time ? `, ${Math.round(d.time / 60)} dk` : p.length > 2 ? `, ${p[1]} üzerinden` : ''}`)); b.append(el('strong', '', el('span', p[0]), el('span', p[p.length - 1])), info); return b;
}
export function purse(save, t) { $('#money').textContent = `${save.total} TL`; $('#trips').textContent = save.trips; $('#taskText').textContent = t.text; $('#taskGoal').textContent = t.paid ? 'Tamamlandı' : `${t.prize} TL`; const e = $('#task'); e.classList.toggle('won', t.paid); e.style.setProperty('--k', `${t.paid ? 100 : t.done / t.goal * 100}%`); }
export const rows = (sel, list) => $(sel).replaceChildren(...list.flatMap(([a, b]) => [el('dt', a), el('dd', String(b))]));
export function stars(t) { $('#rStars').replaceChildren(el('b', '★'.repeat(t.stars)), '★'.repeat(5 - t.stars)); $('#rSum b').textContent = `${t.cash + t.bonus + (t.prize || 0)} TL`; }
export function steps(n) { const s = el('span'); s.className = 'steps'; for (let i = 0; i < 3; i++) s.append(Object.assign(el('i'), { className: i < n ? 'on' : '' })); return s; }
