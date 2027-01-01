// The first minutes of a new player: short hints, one at a time, each only once (save.hints), and none for somebody who knows the game already.
// Each line: name, when it is due, and the words. The button that is meant is lit by hud.hint at the same moment.
const touch = matchMedia('(pointer:coarse)').matches;
const HINTS = [
  ['gas', q => q.v.kmh < 1 && !q.v.doorOpen && !q.t.at && q.still > 3.5, () => touch ? 'Gaz pedalına bas. Direksiyonu parmağınla çevir' : 'Yukarı okla gaza bas, yan oklarla dön'],
  ['brake', q => !q.t.at && q.t.distance < 30 && q.v.kmh > 24, () => 'Durak yaklaştı. Ayağını gazdan çek, yavaşça frene bas'],
  ['side', q => q.v.kmh < 2 && !q.t.at && q.t.near < 24 && q.still > 2 && q.t.t > 4, () => 'Biraz daha. Yerdeki sarı çizginin içine dur'],
  ['door', q => q.t.at && q.v.kmh < 1 && !q.v.doorOpen && q.t.served !== q.t.at && q.still > .8, () => 'Tam yerinde! Kapıyı aç da binsinler'],
  ['cash', q => q.till, () => 'Üstünü parayla öde: paralara dokun, sonra Ver. Acelen varsa yola çık, kendi hesaplanır'],
  ['shut', q => q.v.doorOpen && q.t.ready && q.still > 1, () => 'Herkes bindi. Kapıyı kapat, yola çıkalım'],
  ['way', q => q.t.next > 0 && q.v.kmh > 15 && q.t.distance > 120, () => touch ? 'Yolu üstteki ok gösterir. Haritaya dokun, hattın tamamını gör' : 'Yolu üstteki ok gösterir. M ile hattın tamamını gör'],
  ['soft', q => q.t.comfort < 93 && q.v.kmh > 8 && q.t.aboard.length > 1, () => 'Yumuşak sür: yolcu rahat ederse sefer sonunda prim artar'],
];
export class First {
  constructor(save) { this.save = save; this.still = 0; this.rest = 0; this.left = save.trips > 1 ? [] : HINTS.filter(h => !save.hints?.[h[0]]); }
  get on() { return this.left.length > 0; }
  // free: nothing else is being said
  step(dt, v, t, till, free, say) {
    if (!this.left.length || !t || t.done) return; this.still = v.kmh < 1.5 ? this.still + dt : 0; this.rest = free ? this.rest + dt : 0; if (this.rest < .7) return;
    const q = { v, t, till, still: this.still }, k = this.left.findIndex(h => h[1](q)); if (k < 0) return;
    const [[id, , words]] = this.left.splice(k, 1); (this.save.hints ||= {})[id] = 1; this.rest = 0; say(words(), 5.5, 'info');
  }
}
