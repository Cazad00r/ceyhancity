# AGENTS: bu projede çalışan her yapay zekâ için başlangıç

Hangi yapay zekâ olursan ol buradan başla. Proje, gerçek Ceyhan haritasında geçen bir dolmuş ve servis sürme oyunudur. Tarayıcıda, telefonda ve bilgisayarda çalışır (Three.js, derleme adımı yok).

**Misyon:** Oyuncu gerçek Ceyhan'da dolmuş sürüyormuş gibi hissetsin, sokakları tanısın, yaşayan bir şehirde keyifle ve sorunsuz oynasın. Ayrıntısı [YOLHARITASI.md](YOLHARITASI.md) başında.

## Okuma sırası

1. **Bu dosya:** çalışma kuralları.
2. [DURUM.md](DURUM.md): nerede kaldık, sıradaki iş, bilinen eksikler, mimari.
3. [YOLHARITASI.md](YOLHARITASI.md): hedef, proje sahibinin bütün istekleri ve her birinin durumu, sıradaki aşamalar.
4. [BELLEK.md](BELLEK.md): değişmeyen kararlar. Burada yazan bir karar yeniden sorulmaz.

## Çalışma kuralları

- Proje sahibiyle Türkçe ve sade konuş. Aşama sırası ve kod mimarisi sana bırakıldı, temel konuları sorma.
- Her adımdan sonra DURUM.md, YOLHARITASI.md ve gerekiyorsa BELLEK.md güncellenir, kaydedilir ve `main` dalına gönderilir. Yarım iş de ara kayıtla gönderilir.
- Oyun dosyası değişen her kayıttan önce `python3 tools/app.py` çalıştırılır (telefon uygulamasının sürümünü yeniler). `sw.js`, `manifest.json` ve `data/` elle düzenlenmez, araçlar üretir.
- Oyuncunun fark edeceği her yayında `js/news.js` başına kısa bir not yazılır, sürüm adı oradan gelir. Adlar sırayla gider: Sürüm 0.10, Sürüm 0.11, Sürüm 0.12 (Patron'un kararı; eski "Prototip 9" = Sürüm 0.9).
- Teknik, kod ve hız kararlarını kendin ver, Patron'a sorma. Görünüşü veya oyunun gidişini değiştiren büyük fikirleri (ör. motor değişimi) önerinle birlikte ona götür.
- `main` dalına gönderilen her şey GitHub Pages ile birkaç dakikada oyunculara gider. Bozuk iş gönderme.
- Her kalem (ör. ağaçlar, insanlar, fizik) bitince ayrı kayıt yapılır, kalemler biriktirilmez.
- Proje sahibi yeni bir şey isteyince önce YOLHARITASI.md içindeki istek listesine yazılır.
- Depo herkese açıktır: kişisel bilgi, parola, anahtar yazılmaz. Fotoğraf dosyası konmaz.
- Google Street View kaynak olarak kullanılmaz. İzinli kaynaklar BELLEK.md içinde.
- Gözle bakılmadan bitti denmez: ekran görüntüsü al, telefon boyutunda da bak, `tools/robot.mjs` ile hatları sürdür.

## Çalıştırma

```
npx http-server -p 8123 -c-1 .          # oyun: http://localhost:8123
node tools/robot.mjs normal dolmus      # bütün hatları kendi süren test (sunucu açıkken, Playwright gerekir)
NODE_MODULES=/yol/node_modules/ node tools/robot.mjs normal   # Playwright başka yerde kuruluysa
OUT=/tmp node tools/shot.mjs '[["anaokulu",527,-777,-15,4]]'  # bir yerin ekran görüntüsü
node tools/perf.mjs                     # üçgen ve çizim sayısı
node tools/load.mjs chase               # yükün dökümü (chase veya cabin); who.mjs en ağır nesneler, spike.mjs en uzun işler
node tools/ui.mjs                       # sürüş ekranı: resimler ve üst üste binen düğmeler
node tools/speed.mjs                    # oyun içi hız testini çalıştırır
node tools/screen.mjs                   # siyah kare, ayarlar ve otomatik kalite
python3 tools/app.py                    # her kayıttan önce
python3 tools/build_world.py map-meters/ceyhan_meters.json data   # haritayı yeniden üret (shapely gerekir)
python3 tools/zones.py && python3 tools/details.py                # mahalleler ve sokak ayrıntıları
```

## Ekip (Patron'un kararı, 1 Ocak 2027)
Patron yalnız koordinatörle konuşur. İki ajan aynı anda, ayrı dallarda ve ayrı klasörlerde (git worktree) çalışır; birleştirmeyi, son testi ve yayını koordinatör yapar.
- **Teknik Şef** (`teknik` dalı): sürüş ve çarpışma fiziği, direksiyon ve dokunma, yolcular, yayalar, kol ve iskelet hareketleri, hız (en az 60 kare), hatalar, testler. Dosyaları: `vehicle`, `controls`, `boarding`, `line`, `traffic`, `trafficview`, `people`, `busmodel`, `pack`, `herd`, `rig`, `driver`, `pace`, `speed`, `economy`.
- **Görünüm Şefi** (`gorunum` dalı): navigasyon, paneller, menüler, araç modelleri, kaplamalar, ışık, gölge, yansıma, yol, çimen, tabelalar. Dosyaları: `hud`, `map`, `css`, `index.html`, `busbody`, `look`, `textures`, `city`, `details`, `sites`, `weather`.
- **Koordinatör:** iş sırası, denetim, `js/news.js`, `*.md`, `sw.js`, sürüm ve yayın. Başka bir ajanın dosyasına dokunması gereken, bunu küçük tutar ve raporunda yazar.
- Aynı anda birkaç sunucu: `PORT=8131 node tools/...` bütün araçlarda çalışır.
- **Hız (Patron, 1 Ocak akşamı):** Paketler küçük tutulur, biten her iş beklemeden yayınlanır. Her ilerlemede Patron'a kısa rapor: hangi şef ne yaptı, ne ekledi, ne fark etti.
- Ortak notlar depoda değil, çalışma makinesinde tutulur; kalıcı olan her şey DURUM.md ve BELLEK.md'ye yazılır.
- Ücretsiz model, kaplama ve kütüphane kullanılabilir; lisansı herkese açık depoya uymalı (tercihen CC0) ve kaynağı yazılmalı.
- **Karar sınırı (Patron, 1 Ocak gecesi):** Hız, hata ve deneyim işleri sorulmadan yapılır. Oyunun yapısını büyük oranda değiştirecek fikir oyuna eklenmez, fikir havuzu yapıtına yazılır.
