// A short tea break at the last stop, after a finished trip: a tap on the result screen, a few calm seconds, a kind word from the tea man.
// The next trip starts rested: comfort falls a little slower (REST). A tap ends the break at once, the bonus stays.
export const REST = .75;
const SAY = [
  ['Çaycı Yusuf', 'Hoş geldin kaptan. Demini aldı, buyur iç.'], ['Çaycı Yusuf', 'Bir bardak çay, bin yorgunluk alır kaptan.'], ['Bakkal Nuri', 'Kaptan, sabahtan beri geçiyorsun, bir soluklan.'],
  ['Çaycı Yusuf', 'Bugün hava tam çaylık. Şeker ister misin?'], ['Berber Kadir', 'Yolcular seni övüyor kaptan, sarsmadan getiriyormuşsun.'], ['Çaycı Yusuf', 'Bu çay dükkândan. Yolun açık olsun.'],
  ['Manav Hatice Abla', 'Kaptan, çayın yanına bir de portakal al, Ceyhan malı.'], ['Bakkal Nuri', 'Acele etme, durak kaçmıyor ya.'],
];
const SVG = `<svg viewBox="0 0 320 240" aria-hidden="true"><defs>
<linearGradient id="teaA" x1="0" x2="1"><stop offset="0" stop-color="#7c1606"/><stop offset=".3" stop-color="#d9480f"/><stop offset=".55" stop-color="#f27a1c"/><stop offset="1" stop-color="#8d1c07"/></linearGradient>
<linearGradient id="teaB" x1="0" x2="1"><stop offset="0" stop-color="#8f9aa0"/><stop offset=".35" stop-color="#f4f7f8"/><stop offset=".7" stop-color="#aab4b9"/><stop offset="1" stop-color="#6d777c"/></linearGradient>
<radialGradient id="teaC"><stop offset="0" stop-color="#ffb648" stop-opacity=".5"/><stop offset="1" stop-color="#ffb648" stop-opacity="0"/></radialGradient></defs>
<ellipse cx="200" cy="150" rx="118" ry="96" stroke="none" fill="url(#teaC)"/>
<g class="steam" fill="none" stroke="#fff6e6" stroke-width="5" stroke-linecap="round"><path d="M188 70c-10-12 10-20 0-34"/><path d="M204 66c-10-14 11-22 0-40"/><path d="M220 70c-9-12 9-20 0-32"/></g>
<g><path d="M28 196h92l-7 18H35z" fill="#2c2420"/><path d="M36 148c0-20 76-20 76 0l6 48H30z" fill="url(#teaB)"/><path d="M112 158l22-16 6 5-20 30" fill="url(#teaB)"/><path d="M36 156c-26-2-26 32-3 32" fill="none" stroke="#2c2420" stroke-width="7"/>
<path d="M48 104c0-16 52-16 52 0l5 28H43z" fill="url(#teaB)"/><path d="M100 110l18-12 5 5-17 22" fill="url(#teaB)"/><path d="M48 110c-20-2-20 22-2 22" fill="none" stroke="#2c2420" stroke-width="6"/><path d="M58 94h32l-4-7H62z" fill="#8d979c"/><circle cx="74" cy="83" r="5" fill="#2c2420"/></g>
<ellipse cx="204" cy="204" rx="74" ry="15" fill="#f6efe0"/><ellipse cx="204" cy="201" rx="74" ry="14" fill="#fffaf0"/><ellipse cx="204" cy="201" rx="62" ry="10.500" fill="none" stroke="#b3292b" stroke-width="3" stroke-dasharray="8 5"/><ellipse cx="204" cy="201" rx="34" ry="6" fill="#d8cdb6"/>
<path d="M172 84c2 30 16 36 14 56-2 18-14 26-10 48 2 12 54 12 56 0 4-22-8-30-10-48-2-20 12-26 14-56z" fill="#fff" fill-opacity=".16"/>
<path class="tea" d="M174 98c3 22 15 27 13 43-2 18-14 26-10 45 2 9 52 9 54 0 4-19-8-27-10-45-2-16 10-21 13-43z" fill="url(#teaA)"/><ellipse class="top" cx="204" cy="98" rx="30" ry="5" fill="#ffa24a"/>
<path d="M172 84c2 30 16 36 14 56-2 18-14 26-10 48 2 12 54 12 56 0 4-22-8-30-10-48-2-20 12-26 14-56" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2.500"/><ellipse cx="204" cy="84" rx="32" ry="5.500" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="2.500"/><path d="M182 104c2 14 11 22 10 34M188 158c-5 8-8 14-6 26" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/>
<g fill="#fff"><path d="M252 190l12-5 11 5-12 6z"/><path d="M252 190l11 6v10l-11-6zM275 190l-12 6v10l12-6z" fill="#e3dccb"/></g><path d="M130 196l52 9" stroke="url(#teaB)" stroke-width="5" stroke-linecap="round"/><ellipse cx="127" cy="195" rx="10" ry="5" fill="#dfe5e7" transform="rotate(10 127 195)"/></svg>`;
export class Tea {
  constructor(box, button) { this.box = box; this.button = button; this.rested = false; this.n = Math.floor(Math.random() * SAY.length); box.innerHTML = `<div>${SVG}<p><b></b><span></span></p><i></i><small>Devam etmek için dokun</small></div>`; button.onclick = () => this.open(); box.onclick = () => this.close(); }
  // a new result: the glass is full again
  offer() { clearTimeout(this.end); this.box.hidden = true; this.button.disabled = this.rested = false; this.button.textContent = 'Çay molası'; }
  open() { const [who, say] = SAY[this.n++ % SAY.length]; this.box.querySelector('b').textContent = who; this.box.querySelector('span').textContent = say; this.box.hidden = false; this.rested = true; this.button.disabled = true; this.button.textContent = 'Afiyet olsun'; this.end = setTimeout(() => this.close(), 6000); }
  close() { clearTimeout(this.end); this.box.hidden = true; }
  // the next trip asks once: how much rougher or softer the passengers feel it
  use() { const r = this.rested; this.rested = false; this.close(); return r ? REST : 1; }
}
