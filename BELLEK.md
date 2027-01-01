# BELLEK: kalıcı kararlar

- **Misyon:** Oyuncu gerçekten Ceyhan'ın simülasyonunu oynadığını hissetmeli: tanıdık sokaklar, yaşayan dünya, yüksek keyif, sorunsuz oyun. Tam metin YOLHARITASI.md başında.
- **Oyun:** Gerçek Ceyhan haritasında dolmuşçuluk ve servisçilik oyunu. Örnek alınan görünüm: dokunmatik direksiyon, iki pedal, H vites, ortada navigasyonlu düğme paneli, kasa, dış ve kabin kamerası.
- **Platform:** Telefon ve bilgisayar, tarayıcı bağlantısıyla.
- **Motor:** Three.js. Godot ile karşılaştırıldı, 1 Ocak 2027'de Three.js'te kalma kararı verildi.
- **Sıra:** Önce oynanabilir taslaklar, dünya, araç ve teknik mekanikler. Modelleme ve grafik en son.
- **Yetki:** Aşama sırası ve kod mimarisi için ayrıca sorulmaz.
- **Kalite:** Göze batan, saçma duran şey olmayacak.
- **Merkez (0, 0):** Orhan Ekinci ve İnönü Bulvarı'nın kesiştiği dönel kavşak, 37.0196106 K, 35.8216599 D. Onaylandı.
- **Eksenler:** Haritada x doğu, y kuzey. Oyunda x doğu, z güney, y yukarı. Birim metre.
- **Kayıt:** Her adım bu depoya gönderilir, DURUM.md ve BELLEK.md güncel tutulur. Depo herkese açık olduğu için kişisel bilgi yazılmaz.
- **Marka:** Dükkân tabelalarında gerçek marka adı kullanılmaz.
- **Lisans:** Harita verisi © OpenStreetMap katkıda bulunanları, ODbL 1.0. Oyunda görünür kalmalı.
- **Görünüm:** Sade, renkli, tatlı çizim havası (şu anki prototipin görünümü). Fotoğraf gibi grafik hedef değil, ama sokakların düzeni, binaların yeri, biçimi ve büyüklüğü gerçeğe olabildiğince bağlıdır. Telefonu yormaması ve göze hoş gelmesi önemli. İleride ışık, yeni kaplama, renk çeşidi, araç modelleri ve sesler bu üslupla eklenir.
- **Mahalle mahalle:** Şu an yalnız Cumhuriyet ve Namık Kemal açık, ikisinin tümü geliştirilir. Diğer yerler haritada gri ve "Geliştiriliyor" yazılı, yollar tabelayla kapalı. Sonraki mahalleler aynı yöntem, teknik ve modellerle açılır, bu yüzden mahalleye özel kod yazılmaz.
- **Street View:** Google'ın kuralları görüntüyü almayı, kaydetmeyi ve ondan bilgi çıkarmayı yasaklıyor, oyunda kullanılmaz. İzinli kaynaklar: proje sahibinin kendi fotoğrafları ve açık lisanslı Mapillary görüntüleri (CC BY-SA, kaynak gösterilir). Fotoğraf oyuna yapıştırılmaz, çizim üslubunda yapılacak cepheler için örnek olur.
- **Telefon önceliği:** iPhone 13 ve iPhone 18 Pro Max.
- **Namık Kemal sınırı:** Kuzeyde demiryolu, batıda Uğur Mumcu Bulvarı, güneyde kanal, kuzeydoğuda Cumhuriyet sınırı. Onaylandı.
- **Araçlar:** Örnek fotoğraflara göre üç araç: turkuaz ve beyaz klasik dolmuş, açık mavi alçak tabanlı midibüs, beyaz yüksek tavanlı servis. Dış biçim, renk, kapı düzeni ve kabin fotoğraflara mümkün olduğunca bağlı kalır. Üretici adı ve amblemi konmaz.
- **Fotoğraf kaynağı:** Mapillary, asturksever, Haziran 2019, CC BY-SA 4.0. Menüde kaynak yazısı kalmalı. Fotoğraflar yalnız bakılarak çizildi, depoda fotoğraf yok.
- **Bina ve işletme kaynağı:** Overture Maps 2026-12-16 sürümü. Binalar Microsoft ML Buildings (ODbL), işletmeler Meta, Foursquare ve diğerleri (CDLA-Permissive 2.0, Apache 2.0, CC0). Kaynak menüde yazar. Depoya telefon, e-posta ve adres konmaz.
- **Odak:** Cumhuriyet ve Namık Kemal. Teknikler burada olgunlaşır, sonra diğer mahallelere uygulanır. Şehir merkezi proje sahibinin kararıyla şimdilik kapalı.
- **Ses:** Yalnız ticari kullanıma izin veren kayıtlar (CC0, CC BY). NonCommercial kullanılmaz. Liste `sound/KAYNAKLAR.md`.

## Temel ilkeler (Patron, 1-2 Ocak 2027 gecesi)
- **Türk ezgileri ve motifleri oyunun temel ilkesidir:** şehir yapısı, binalar, insanlar, sesler, çevre, doğa ve müzik Ceyhan'dan olmalı.
- Odak iki mahalle (Cumhuriyet, Namık Kemal) ve tek araç (klasik dolmuş). Gerisi hesaba girmez, kodu silinmez.
- 60 kare her şeyden önce gelir, ama görüntü bulanık olamaz. Her adımda `tools/load.mjs` ile yük ölçülür.
- Robot gibi, yapay duran ses ve müzik yasak. Kayıt yoksa özellik gizli kalır.
- Büyük fikirler fikir havuzuna, küçük ve tatlı olanlar doğrudan oyuna. Patron'a teknik soru sorulmaz.

## Grafik ve sürüş notları (Sürüm 0.6)
- Ortak gölgelendirici ekleri `js/look.js` içinde `T.ShaderChunk` üzerinden yapılır; malzeme `defines` ile seçer (GLASS, GLOSS, WIND, LEAF, GROUNDED, PEOPLE). Lambert kurucusu `defines` almaz, sonradan atanır.
- Duvar resimlerinde alfa anlam taşır: 1 = duvar rengine boyanır, .8 = kendi rengi kalır, .5 = cam.
- İnsan geometrileri ortaktır ve `give()` ile yeniden kullanılır; `dispose()` edilmez.
- Uzaklık düzeyleri: ağaç 55 m ve 150 m'de, park etmiş araç 60 m'de, insan 14 m'de basitleşir. Katmanlar: 0 her şey, 1 yalnız gölge, 2 yalnız sürücünün gözü, 3 yalnız ayna (`js/scatter.js`). Tek parça büyük çizimler `city.spread` ile karelere bölünür. Hedef: resim en çok 550 bin üçgen ve 320 çizim, gölge 140 bin üçgen ve 70 çizim (`tools/load.mjs`).
- Hedef 60 kare. Oyun sırasında tuval (`renderer.setSize`) yeniden boyutlandırılmaz, çünkü kareyi siyaha çevirir; yalnız `look.size` değişir. Sürerken gölgelendirici değiştiren ayar (gölgeyi aç/kapa, `toneMapping`) oynatılmaz, oyunu dondurur. Alan derinliği ve ışık kalır, hız için önce çizim çözünürlüğü, sonra uzak ayrıntı azalır.
- Robot testinde çarpma görülebilir (sefer başına 0-2); eski sürümde de 713,-292 köşesinde aynıydı.

## Okullar, anaokulları, parklar
- `tools/details.json` → `boards[].site`: `in` binanın içindeki nokta, `k` tür (kinder, school, park), `r` bahçe payı, `fl` kat, `c` duvar/şerit rengi. Bahçe, kapı, giriş, oyun alanı, saha `tools/details.py` içinde kendiliğinden yerleşir.
- 75. Yıl Cumhuriyet Anaokulu: harita noktasının yanındaki 22 x 20 m bina izi (fills 13342). Cephesinin fotoğrafı yok, görünüş tahmindir.
- Yalnız tabelası olanlar (binası kesin değil): Cengiz Topel İlkokulu, Sosyal Bilimler Lisesi, Yarsuvat Anadolu Lisesi, Ceyhan MYO, müftülük, muhtarlık, öğretmenevi, sağlık ocağı, spor salonu, Azerbaycan Parkı.

## Ad ve telefon uygulaması
- Oyunun adı "Müsait Bir Yerde", alt başlık "Ceyhan Dolmuş Simülatörü", simge altında "Müsait" (Patron, 1 Ocak 2027). Ad yalnız `tools/app.py` içinde değişir.
- Her kayıttan önce `python3 tools/app.py` çalıştır: `sw.js` içindeki sürümü yeniler. Çalıştırılmazsa telefonlar eski sürümde kalır. Simge: `tools/icon.svg` + `node tools/icon.mjs`.
- Uygulama yalnız kendi adresinde çalışır (GitHub Pages: https://cazad00r.github.io/ceyhancity/, 1 Ocak 2027'de açıldı). claude.ai sayfası çerçeve içinde olduğu için `js/app.js` orada bir şey yapmaz.
- iPhone: web uygulaması saat ve pili gizleyemez, dik tutuşta görünür. Yatay tutuşta iOS'un gizlemesi bekleniyor, gerçek telefonda denenmedi. Android: manifest `fullscreen` ile gizlenir, yatay açılır.

## Dış veriye yeniden ulaşmak
- Mapillary: proje sahibinin ücretsiz hesabından alınan anahtar gerekir, `graph.mapillary.com` isteğinde başlık olarak gönderilir. Anahtar depoda yoktur ve yazılmaz; yeni bir ajan gerekirse Patron'dan kendi ortamının gizli ayarına eklemesini ister. Taramanın sonucu `map-meters/objects.json` içinde hazır, günlük iş için anahtar gerekmez.
- Overture Maps: herkese açık S3 (`overturemaps-us-west-2`), anahtar istemez. Betik `tools/footprints.py`.

## Ses düzeni
- **Yapay ses yok (Patron, 1 Ocak 2027):** bip, robot ses veya yapay duran hiçbir ses konmaz. Kaydı olmayan ses çalınmaz, yerine bir şey üretilmez. Genel hava Türk ezgileri ve Türkiye sokakları.
- `js/sound.js`: bütün karıştırıcı oyun yüklenirken hazırlanır (`prepare`), ilk dokunuşta hazır çalar. Kısa sesler bellekte, müzik ve uzun sokak sesleri `muzik/` içinden akar (`js/radio.js` Player), çevrimdışı pakete girmez. Aynı ses en çok iki kez üst üste biner, toplam sınır 10, çıkışta sınırlayıcı var.
- Radyo: `sound.radio` (`ready`, `on`, `title`, `toggle()`, `next()`, `changed`). `toggle()` dokunuşun içinden çağrılır. Konuşma olunca radyo kısılır, ezanda iyice kısılır.
- Konuşmalar: metinler ve kurallar `js/talk.js`, kayıtlar `konusma/`, listesi `tools/voices.py` ile çıkar. Her yolcunun binişten inişe tek sesi vardır (`voiceOf`, 10 ses ve sürücü). Oyundan `hear('an', [yolcular], durakDışı)` ile çağrılır: `ask` inmek ister (durak dışında üçüncü değer true), `thanks` istediği yerde durulunca, `grumble` durulmayınca. Testi `node tools/talk.mjs`.
- Kayıtlar `tools/loops.py` ile kesilir, kaynaklar `sound/KAYNAKLAR.md` ve `muzik/KAYNAKLAR.md`. archive.org'da "kamu malı" diye yüklenmiş arabesk ve türkü kayıtlarının çoğu ticari plaktan alınmıştır, yükleyenin yazdığı lisansa güvenilmez.
