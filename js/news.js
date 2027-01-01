// What changed in each version, newest first, in the player's words. Shown once after an update and from the menu.
// Every published version gets an entry here (rule in AGENTS.md).
export const NEWS = [
  { name: 'Sürüm 0.11', date: '1 Ocak 2027', items: [
    'Ayarlar\'a Hız testi geldi: telefonunda gölge, ağaç, bina ve efektlerin kaçar milisaniye sürdüğünü gösterir. Sonucun ekran görüntüsünü gönderirsen oyunu telefonuna göre hızlandırabiliriz.',
    'Uzaklaştığın mahallelerin modelleri bellekten siliniyor.',
    'Ekran kartının her karede boşuna belleğe yazdığı veriler kaldırıldı.',
  ] },
  { name: 'Sürüm 0.10', date: '1 Ocak 2027', items: [
    'Oyun çok daha hafif: aynı görüntü için telefona binen çizim yükü yarıdan aza indi.',
    'Ağaçlar, park etmiş araçlar ve insanlar tek tek seçiliyor, yalnız gördüklerin çiziliyor.',
    'Sürerken yeni sokaklar daha küçük parçalarla kuruluyor, takılma azaldı.',
    'Renkler telefonda daha az bellekle taşınıyor, telefon daha az ısınır.',
  ] },
  { name: 'Sürüm 0.9', date: '1 Ocak 2027', items: [
    'Yatay ekran baştan düzenlendi: yol ve araç ortada açık kalıyor.',
    'İç ve dış kameranın düğme düzeni ayrı. İçeride gösterge paneli ve ayna açık kalıyor.',
    'Otomatik viteste kol yerine üç düğme var: ileri, boş, geri.',
    '"Yola koy" düğmesi yalnız takıldığında çıkar, menüde her zaman durur.',
    'Navigasyon kartına dokununca harita açılır.',
    'Yağmur geldi: yol ıslanır ve kayganlaşır, cam damlalanır, silecekler gerçekten siler. Havayı Ayarlar\'dan seçebilirsin.',
    'Aynalar arkayı gösterebiliyor. Ayarlar\'da Aynalar: Canlı görüntü.',
    'Her güncellemeden sonra bu notlar açılır.',
  ] },
  { name: 'Sürüm 0.8', date: '1 Ocak 2027', items: [
    'Telefonda görüntü artık net. Bulanıklık ve siyah ekran düzeltildi.',
    'Ayarlar ekranı geldi: kalite, akıcılık, netlik, gölge, görüş uzaklığı ve ışık.',
    'Gölgeler keskinleşti, köşelere yumuşak gölge eklendi.',
    '24 ara sokağın ve caddenin gerçek adı eklendi.',
  ] },
  { name: 'Sürüm 0.7', date: '1 Ocak 2027', items: ['Oyunun adı "Müsait Bir Yerde" oldu.', 'Ana ekrana uygulama olarak eklenebiliyor, internetsiz açılıyor.', 'İki anaokulu, 8 okul ve 5 park yapıldı.'] },
  { name: 'Sürüm 0.6', date: '1 Ocak 2027', items: ['Yeni ışık, gökyüzü ve gece.', 'Yeni ağaçlar, insanlar, yollar ve bina cepheleri.', 'Gerçekçi debriyaj, fren ve direksiyon.'] },
];
export function news(done, sheet) {
  const q = s => document.querySelector(s), el = (t, s, ...k) => { const e = document.createElement(t); if (s) e.textContent = s; e.append(...k); return e; };
  q('#newsList').replaceChildren(...NEWS.flatMap(n => [el('h3', n.name, el('small', n.date)), el('ul', '', ...n.items.map(i => el('li', i)))])); q('#newsClose').onclick = done; sheet('news'); q('#newsList').scrollTop = 0;
}
