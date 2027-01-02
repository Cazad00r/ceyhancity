# DURUM: proje nerede, sırada ne var

Yeni bir oturum veya başka bir yapay zekâ [AGENTS.md](AGENTS.md) ile başlar. İstekler ve hedefler [YOLHARITASI.md](YOLHARITASI.md), kalıcı kararlar [BELLEK.md](BELLEK.md) dosyasında. Her adımda hepsi güncellenir ve kaydedilir.

**Son güncelleme:** 2 Ocak 2027, 04:15. **Sürüm:** 0.26. `main` dalı çalışan son sürümdür.

### Devralan için: tam olarak nerede kaldık

- **Son biten işler:** 1-2 Ocak gecesi 0.11'den 0.23'e: navigasyon, Kaptan Köşkü arayüzü, dikey ekran, 27'den 56 kareye (iPhone 13, 0.16), Bozukluk Kasası, 270 derece direksiyon, yeni kavşaklar, yalnız iki mahalle ve tek araç, radyo ve gerçek sesler, "müsait bir yerde" inişleri, pişirilmiş ışık, yeni kabin, ıslak yol ve gece, yeni insanlar ve araçlar, fotoğraf modu. Ayrıntı aşağıdaki günlükte.
- **Yayın:** GitHub Pages açıldı ve kuruldu: https://cazad00r.github.io/ceyhancity/ . `main` dalına her gönderimde kendiliğinden yenilenir. Ayrı bir Claude önizleme sayfası da var, onu yalnız Claude günceller, geride kalabilir.
- **Patron'dan beklenenler:** 1) iPhone 13'te Ayarlar > Hız testi (0.17'den beri telefonda ölçülmedi). 2) Yolcu seslerini dinleyip onaylaması (ses işi ayrı yürüyor). 3) Şehit Tuncay Ateş İmam Hatip'in gerçek yeri (şu an tahmin). 4) Bulvarlar için Mapillary anahtarı, istek gelirse ortamın gizli ayarına.
- **Patron yeni bir şey demezse** aşağıdaki "Sıradaki iş" listesinin başından devam et.

### Yapılan işin günlüğü (en yenisi üstte)

- **Sürüm 0.26:** Teknik Şef: pişirilmiş ışık ayrı işçide (`js/fieldwork.js`), uzak evler ve görünmeyen gölgelendiriciler menü arkasında; `tools/start.mjs` (4 kat yavaş işlemci, 4G): ilk açılış 30,3 yerine 11,6 sn, ikinci 24,4 yerine 11,8, en uzun donma 6,0 yerine 3,0. Bellek 400 yerine 375 MB (hedef 330, tutmadı). Görünüm Şefi: dört hat iki yönde 254 resimle gözden geçirildi; gece ve yağmur, kamera önü, duvarlar, göstergeler onarıldı. `specks` artık ince çizgileri ayrı sayar (koyu 350, titreme 151, ince çizgi 462; eski sayımla koyu yaklaşık 812). Robot 7 sefer. Açık: bazen park etmiş araç veya durak çatısı kameraya yakın kalıyor; karmaşa testinde bir kez artan sayfa öğesi, yeniden olmadı.
- **Sürüm 0.25:** Teknik Şef: biniş kilidinin sebebi aracın öbür yanında kalan yolcuydu, artık çevresinden dolaşıyor, 7 saniyelik bekçi takılan binişi çözüyor (karmaşa testi 27 tohum, hata 0). Açılış: en uzun donma 7,5 yerine 5,4 sn (4 kat yavaş işlemci, 4G), hazır olma süresi kısalmadı (yaklaşık 24 sn, bu ağır koşulda). Safari: geçişler highp, çoklu çizim veya 11 bit hedef yokken de aynı resim (gerçek Safari'de denenmedi). Bellek yaklaşık 400 MB, hedef 350. Ekonomi: üç saatte 6.100-8.900 TL, 9 geliştirmeden 4-7'si. Görünüm Şefi: kabin, ağaçlar, hastaneler, kamera, gökyüzü. `specks` 804/408 (yarısı yeni kamera açısından). Robot 7 sefer.
- **Sürüm 0.24:** Teknik Şef: telefonda resim 32 bit (uzak bulanıklık seçilmedikçe kapalı), yapraklarda tek gölge okuması, cam yansıması yalnız camda; çöp dakikada 976 MB yerine yaklaşık 500 MB (`tools/heap.mjs`), en uzun kod karesi 6,1 yerine 3,7 ms; iki kademeli fren, yumuşak duruş, viraja bakan kamera; karşıdan gelen araçlar kavşakta yol veriyor; yumuşak duruş serisi. Görünüm Şefi: dükkân içleri, sınır duvarları, duraklar, parklar, okullarda Atatürk anıt taşı, çocuklar, Toroslar. Robot 7 sefer, çarpma 0, konfor 96-100. `specks` 711/374. Açık: karmaşa testinde iki turdan biri (namikkemal dönüş, -550,329) duran bir aracın arkasında bitmedi. Telefonda ölçülmedi.
- **Sürüm 0.23:** Teknik Şef 0.18'den beri giren bütün kodu taradı ve `tools/fuzz.mjs` karmaşa testini yazdı (rastgele düğme, dokunuş, menü; son altı turda hata 0). Düzelenler: serbest sürüşten menüde hata, durakta ters durunca bitmeyen bekleme (2400 sn kilidin olası sebebi), birbirini 319 sn bekleyen yayalar (en çok 2 sn), çıkan yolcunun üstüne kapanan kapı, bir sonraki sefere taşınan çarpma, biten seferin sürmesi, eksi para, takılı korna. Yeni: `js/first.js`, `js/lost.js`, `js/photo.js`. Görünüm Şefi: `js/bodies.js` (12 insan tipi), `js/cars.js` (kendi araç biçimlerimiz, marka yok), 40 resimlik pürüz taraması. Robot 7 sefer, 1 hafif çarpma (cumhuriyet dönüş). Çocuk modeli, dükkân camları ve uzaktaki uzun mavi çit sırada. Paylaşma iPhone'da denenmedi.
- **Sürüm 0.22:** Teknik Şef: koyu nokta 954'ten 741'e, titreme 538'den 392'ye (`specks.mjs`; hedef 644 ve 286), dokunmalı ekran 2. basamaktan başlar, denenmemiş basamak 12 yerine 7 saniyede denenir (benzetimde iPhone 13 yaklaşık 1690 piksel enine oturuyor, telefonda ölçülmedi), ilk harita çizimindeki 37,7 ms takılma kalktı, `js/tea.js` çay molası. Görünüm Şefi: `js/life.js` kedi, güvercin, leylek, hale ve yansımalar; 83 duvar resmi, çini, kahvehane masaları, kaplamalar. Çizim 43, üçgen yaklaşık %2 arttı, doku belleği +8,8 MB. Robot 7 sefer, çarpma 0. Açık: kaldırım dibinde su birikintisi yok, lamba yansıması yoldan uzakta çimende de görünebiliyor, 4-7 ms'lik seyrek kareler.
- **Sürüm 0.21:** Teknik Şef: `js/wish.js` ve `tools/wish.mjs` (yaklaşık dört yolcudan biri inmek ister, güvenli yerde +3 konfor ve 5 TL bahşiş, tehlikeli yerde -3, geçilirse -2); 0.19'dan beri sert sürüş konforu düşürmüyordu, düzeldi. Pişirilmiş ışık `js/field.js`: gök ışığı, duvardan yansıma ve uzak ev gölgeleri açılışta bir kez hesaplanır (0,5-1,2 sn, 6 MB); uzaklık resmi ve iki köşe gölgesi geçişi kalktı. Görünüm Şefi: `js/busart.js` dolmuş süsleri, radyo, tespih. 0.20 birleştirmesinde düşen `city.along` geri kondu. `js/rig.js` oynar parça sınırı (23) doldu. Robot 7 sefer, çarpma 0. Açık: `specks.mjs` koyu nokta 954 (0.19'da 644), titreme 538; sıradaki işte azaltılacak. Telefonda ölçülmedi.
- **Sürüm 0.20:** Teknik Şef: ağır direksiyon (dururken 69, giderken 44 ms gecikme, tam tur 0,92 sn), telefon yalnız `data/open.json` yükler (`tools/open.py`, her veri değişikliğinden sonra çalıştırılır; 18441 yapıdan 1480'i), sayfa belleği 553 MB yerine 131 MB (tek ölçüm), hazır olma 4,9 yerine 3,7 sn; `js/fleet.js` içinde `soon` olan araçlar yalnız kilitli resimdir. Görünüm Şefi: `tools/streets.py` yol planı (asfalt, kaldırım, bordür, çizgi tek plandan), `tools/roads.mjs` 415 kavşağı denetler. Ses: radyo, menü müziği ve sokak sesleri gerçek kayıt (`muzik/`), yolcu konuşmaları onay bekliyor. Uygulama paketi 4589 KB yerine 3659 KB. Robot 7 sefer, çarpma 0. Veri sırası: details, apart, tidy, streets, open.
- **Sürüm 0.19:** Teknik Şef: dört yaylı teker, yokuş desteği, ıslak tutuş, sarsıntıya bağlı konfor, trafikte yol verme; robotun 21 seferinde çarpma 0 (bir sefer önceki turda 2400 sn kilitlendi, yeniden olmadı, sebebi bilinmiyor). Görünüm Şefi: balkon, çatı, dükkân, tente, refüj çiçekleri, kanal, bulut ve ışık renkleri; çizim sayısı aynı, üçgen yaklaşık %5 arttı. Ses altyapısı (`js/talk.js`, `js/radio.js`, `js/voices.js`) birleşti, kayıt gelene kadar gizli. Güncelleme notları ana menüde, 0.1-0.5 eklendi. Depoya yanlışlıkla giren 46 deneme resmi çıkarıldı, `.gitignore` eklendi. Telefonda ölçülmedi.
- **Sürüm 0.18:** `js/change.js` (kurallar) ve `js/till.js` (panel) Bozukluk Kasası, öğrenci bileti 17,50 TL. Kamera görünümleri `js/main.js` VIEWS, açı ve uzaklık `save.cams` içinde saklanır. Direksiyon varsayılanı 180 derece (`DRIVE.step` 3). Netlik: uzak ayrıntı, alan derinliği, köşe gölgesi, gölge boyu ve parlama, resim 1520×700'ün altına inmeden önce bırakılır. Ana resim 263 binden 197 bin üçgene, uzaklık resmi 102 binden 64 bine indi. Yeni araçlar: `tools/steer.mjs`, `views.mjs`, `shade.mjs`, `change.mjs`. Robot 4 hat, 7 sefer bitti, 5 hafif çarpma. iPhone'da ölçülecek.
- **Sürüm 0.17:** **iPhone 13, 0.16 testi: 56 kare** (0.15'te 27), resim 1215×562, bir kare 12,5 ms; yol ve zemin 5,0, uzaklık resmi 2,3. Netlik çok düştü, hedef 60 kareyi koruyup netliği geri almak. 0.17: karenin ortasındaki dört veri gönderimi öne alındı (parçalı çizen telefon ekran kartlarında resmi belleğe yazıp geri okutuyor olabilir), gölge yaklaşık 8 metrede bir baştan çizilir, arada yalnız hareketliler (`look.js`), işlemci belleği 239'dan 145 MB'a indi. `tools/passes.mjs` geçişleri ve belleği sayar. Dikey ekran düzeni `css/style.css` portrait, `ui.mjs` dikeyi de dener. Her yeni sürümde telefonun öğrendiği basamak sıfırlanır. Robot 4 hat, 7 sefer, 0 çarpma.
- **Sürüm 0.16:** iPhone 13, 0.15 testi: 27 kare, 2532×1170, bir kare 28,5 ms. Sebep: Patron'un ayarı tam netlikteydi ve akıcılık basamakları elle seçilen netliğe dokunmuyordu. Artık her ayarda basamaklar iner (`pace.js` PLAIN), tuval telefonda nokta başına en çok 2,25 piksel (yalnız hiç geç kalmamış telefonda ve "En yüksek"te 3). Piksel başına iş azaldı: köşe gölgesi 7,3'ten 2 okumaya, son geçiş 12'den 8'e, gökyüzü 12'den 8'e. `js/controls.js`: direksiyon yine döndürülür, pedallar düz (`DRIVE.step` 2 eski tercihi bir kez sıfırlar). `tools/apart.py` iç içe 943 bina çiftini 0'a indirdi (sıra: details.py, apart.py, tidy.py). Para üstünün üç oynanabilir tasarımı yapıt olarak gösterildi.
- **Sürüm 0.15:** Teknik Şef bütün kodu taradı: `pace.js` geç kalan telefonu 30 Hz ekran sanıyordu (60 kareye hiç çıkamamasının bir sebebi), grafik belleği kaybından sonra şehir kayboluyordu, yolcular kilitlenebiliyordu, menü arkasında ses ve çizim sürüyordu. Ayrı derinlik resmi kalktı, belleğe yazım hesapla kare başına 74'ten 30 MB'a indi. Aynalar açık: iki karede bir küçük ayna. Görünüm Şefi yola taşan nesneleri temizledi (`tools/tidy.py`, her `details.py` sonrasında çalıştırılır), refüjler, yeni insan ve trafik aracı gövdeleri. Kalan: 44 bina çifti üst üste, hastane köşesi servis yoluna 4,8 m² taşıyor. **iPhone 13 hız testi (0.14):** 2532×1170 tam çözünürlükte bir kare 25,8 ms, gerçek oyun 25 kare; yarım piksel 11,7 ms kazandırıyor, ışık efektleri 5,0, yol ve zemin 4,3, araç ve insan 3,3. Yalnız gökyüzü kalınca bile 12 ms. Yani artık sınır piksel başına iş ve geçişler; sıradaki iş bunu yarıya indirmek.
- **Gece çalışması (1-2 Ocak, 07.00'ye kadar, Patron'un isteği):** Oyun telefonda 60 kareyle akıcı ve güzel olacak. Teknik ve hız işleri sorulmadan yapılır. Oyunun yapısını büyük oranda değiştirecek fikirler eklenmez, "fikir havuzu" yapıtına yazılır. Bütün kod baştan sona taranacak.
- **Sürüm 0.14 (istek 37, 38, 46):** Çizim komutu 300'den 50'ye indi: `js/pack.js` şehir parçalarını tek büyük modelde toplayıp `WEBGL_multi_draw` ile çizer (yoksa yedeği var), `js/herd.js` sürüleri (ağaç, araç, insan), `js/rig.js` aracın parçalarını birleştirir; `js/scatter.js` kalktı. Çizim kodu 6,2 ms yerine 1,2 ms. Arayüz Kaptan Köşkü oldu (`css/`, yazı tipleri OFL). Dikey çizgiler: güneşin yalayıp geçtiği duvarda gölge basamakları, `look.js` içinde giderildi. iPhone'da resmin 1170×1170 (kare) çizilmesi: telefon dönerken eski ölçü kalıyordu, artık tuvalin kendi ölçüsü izlenir. Robot 4 hat, 7 sefer bitti, 5 hafif çarpma.
- **Sürüm 0.13, siyah noktalar (istek 39):** Gölge kenarı dönen nokta deseni yerine düzgün dört örnekli süzgeçle çizilir; şehir modellerindeki sıfır boylu normaller, kenardan görünen yapraklar ve kaldırımla bahçe arasındaki ince boşluklar onarıldı. `tools/specks.mjs` 12 yerde ince nokta sayar: 94.963'ten 59.858'e indi, kalan gerçek ayrıntı. iPhone'da henüz görülmedi.
- **Sürüm 0.12:** `js/nav.js` seninle dönen GPS, `js/panels.js` yeni paneller, `js/boarding.js` (`Flow`) yolcuların sıraya girip yalnız kapı boşluğundan inip binmesi, `js/driver.js` direksiyonu kavrayan eller ve ayrı vites kolu, `js/controls.js` "Sürüş ve dokunma" ayarları, `js/vehicle.js` yeni çarpışma, `js/bodyparts.js` ile yenilenen üç araç. Testler: `tools/board.mjs`, `walk.mjs`, `crash.mjs`. Birleştirme sonrası robot 4 hat, 7 sefer hepsi bitti, 8 çarpma (önce 2 idi, sebebi aranacak).
- **iPhone 13 hız testi (0.11, Yüksek):** bir kare 14,9 ms (sınır 16,6), çizim komutları 5,2, derinlik resmi 3,0, yarım çözünürlük yalnız 3,4 kazandırıyor, çizilen resim 1899×878, sayaç 30 kare. Yani asıl yük çizim komutu ve geçiş sayısı. Eksi çıkan satırlar telefonun hızını değiştirmesinden, test bunu ayıklayacak şekilde düzeltilecek.
- **Arayüz kararı (istek 38):** Üç tasarım sunuldu (Levha, Tek Hat, Kaptan Köşkü). Patron **Kaptan Köşkü**'nü seçti: araç arayüzün kendisi, LED tabela, DURACAK lambası, kontak, garajda parçaların üstünde etiketler. Oyuna ekleniyor.
- **Sürüm 0.11, hız testi:** Patron 0.10 yayınlandıktan sonra da 40 kare gördü (sürümü doğrulanmadı). Ayarlar > Hız testi (`js/speed.js`, `tools/speed.mjs`) her parçayı sırayla kapatıp kaç milisaniye sürdüğünü telefonda ölçer. Sonucuna göre asıl ağır parça hafifletilecek. Ayrıca `look.js` MSAA örneklerini ve gölge resminin boş renklerini `invalidateFramebuffer` ile belleğe yazdırmaz (three.js bunu yalnız bir başlıkta yapıyor), uzak mahallelerin modelleri bellekten silinir.
- **Motor kararı (1 Ocak):** WebGPU şimdilik yok, bugünkü motor (WebGL) geliştirilecek. Patron karar kartında seçti.
- **Sürüm 0.10, hafifletme (istek 25):** Patron iPhone 13'te 40-45 kare ölçtü. Çözünürlük basamakları bunu düzeltmediğine göre sınır piksel değil, çizim sayısı ve üçgendi. Aynı üç yerde ölçüldü (`tools/load.mjs`): resim 950 binden 400 bin üçgene, gölge 270 binden 125 bin üçgene, toplam çizim 490'dan 365'e indi. Yöntem: `js/scatter.js` ağaç, direk ve park etmiş araçları tek tek seçer (kare içinde mi, uzaklığı ne); balkonun yanı, altı ve üstü, çatı kenarı, duvar dibi gölgesi yalnız 215 m içinde çizilir (`fine`); gölge resmi kendi basit modellerini görür (katman 1); insanların uzak hâli var; çimen ve binalar kare başına 1-2 ms'lik parçalarla kurulur (`tools/spike.mjs`); ana resim 64 yerine 32 bitlik piksel kullanır (`thin`, destek yoksa eskisi). Görüntü eski sürümle yan yana karşılaştırıldı, fark görülmedi. iPhone'da yeniden ölçülecek.
- **Sürüm 0.9, sürüş ekranı (istek 23, 24):** Ekran düzeni baştan yazıldı (`css/style.css`, "driving screen"). Her şey kenarda, orta boş. Solda navigasyon, sokak, direksiyon; sağda kamera, menü, hız, vites, pedallar; altta tek sıra düğme. İç kamerada hız saati ve yol resmi gizlenir, gösterge paneli ve ayna açık kalır. Otomatikte H kolu yerine İ/B/G düğmeleri. "Yola koy" yalnız takılınca çıkar. `tools/ui.mjs` altı ekran boyunda üst üste binme arar.
- **Güncelleme notları:** `js/news.js`. Yeni sürüm ilk açılışta kendiliğinden gösterir, menüde düğmesi var. Menüdeki sürüm adı da oradan gelir.
- **Yağmur, silecek, ayna (aşama 6):** `js/weather.js`. Hava: değişken (9 dakikada bir 3 dakika sağanak), açık, yağmurlu. Gök grileşir, yol ıslanıp göğü yansıtır ve kayganlaşır (`v.slick`), camda damla, sileceklerin sildiği yer temiz. Aynalar arkadan çekilen tek geniş görüntünün parçalarını gösterir; yükü olduğu için şimdilik yalnız "En yüksek" kalitede veya elle açılır.
- **Ara sokak adları:** 24 sokak ve cadde daha işletme adreslerinden adlandırıldı (İbrahim Karaoğlanoğlu Caddesi, Muhammed Salih, Vatan, Bakü, Şehit Gökmen Göğebakan sokakları ve numaralı sokaklar). Yalnız adres noktası yolun üzerinde veya hemen yanında olanlar yazıldı. Fazıl Güleç Caddesi batıya uzatıldı. Kalan adsız sokaklar için yayımlanmış veri yok; belirsiz bulunanlar: 55, 61, 65, 69, 78, 80, 83, 105, 109, 112, 115, 148. sokaklar, Ahmet Ural Sokak, Sait Akman Caddesi.
- **Sürüm 0.8, görüntü ve akıcılık (istek 22):** Eski sürümde iki hata bulundu ve ölçüldü. 1) Kalite her değiştiğinde tuval yeniden boyutlanıyor ve o kare simsiyah gidiyordu (5 değişimin 5'i siyah). 2) Hız 50 karenin altına inince çözünürlük ekranın üçte birine kadar düşüyor, telefon düşük güç modunda (30 kare) ise hep orada kalıyordu. Artık tuval hep ekranın tam çözünürlüğünde, yalnız arkadaki çizim küçülür (`js/pace.js`), en alt basamak iPhone'da ekranın yaklaşık yarısı, sonuç yumuşak büyütülüp keskinleştirilir (`pOut`). Küçülmek işe yaramazsa (düşük güç modu) net görüntü geri gelir. Gölgelendiriciler yükleme ekranında hazırlanır, karede en çok bir şehir karesi kurulur, gölge kenarları titremez, köşe gölgesi (`pAo`) eklendi. Grafik belleği geri alınırsa "Görüntü yenileniyor" çıkar ve oyun toparlanır. Ayarlar ayrı ekran: kalite, akıcılık (30/60/120), netlik, gölge, görüş uzaklığı, alan derinliği, ışık efektleri, kare sayısı (`js/settings.js`).
- Devir için bütün dosyalar gözden geçirildi, ekran görüntüsü ve hız ölçüm araçları depoya eklendi.
- Sürüm 0.7: oyunun adı Müsait Bir Yerde oldu, ana ekrana eklenen uygulama dosyaları eklendi (simge, tam ekran, internetsiz çalışma). GitHub Pages açılması bekleniyor.
- 75. Yıl Cumhuriyet Anaokulu ve Kadir Sevil Aydar Anaokulu, 8 okul ve 5 park bina, bahçe, çit, kapı, oyun alanı ve saha ile yapıldı (js/sites.js). 3 hat robotla bitti, en çok 1,29 M üçgen / 500 çizim.
- **Sürüm 0.6 yayında (kalem 8, hız):** Uzak ağaç ve araçlar basitleşir, büyük çizimler karelere bölünür; en yoğun görüntü 1,23 milyon üçgen, 498 çizim (Sürüm 0.5: 1,25 milyon). Telefon yetişemezse önce çözünürlük, sonra efektler kendiliğinden düşer. Robot: 4 hat, 7 sefer, normal trafikte hepsi bitti, çarpma sefer başına en çok 2. Gerçek iPhone'da hız henüz ölçülmedi.
- **Cephe ve boya (kalem 7):** Duvar resimleri iki kat ayrıntılı: beyaz çerçeve, farklı perdeler, yarı kapalı panjur, klima, çanak anten, saksı, denizlik ve yağmur izleri. Çerçeve ve perde artık duvar rengine boyanmaz (resmin alfa değeri .8 = kendi rengi, .5 = cam). Dolmuş ve trafik araçları parlak boyalı, camları göğü yansıtır.
- **Sürüş fiziği (kalem 6):** Motor torku devre göre değişir, vites geçerken debriyaj açılıp çekiş kesilir, yolcu sayısı aracı ağırlaştırır, yüksek viteste yavaş gidince gövde titrer. Fren basıldıkça sertleşir. Gövde yaylıdır: dönüşte yatar, durunca öne eğilip oturur. Direksiyon dururken ağırdır, hareket edince kendi toplar; ekrandaki ve kabindeki direksiyon aynı açıyla döner (`wheelAngle`). Robot sürüşü: 4 hattın hepsi tamamlandı, konfor eskisinden yüksek.
- **İnsanlar (kalem 4) ve şoför (kalem 5):** 6 tip insan (ceketli, tişörtlü, kasketli amca, uzun saçlı, başörtülü, sırt çantalı genç) yüzleri, diz ve dirsek hareketleriyle yeniden yapıldı (`js/people.js`). Şoför dışarıdan görünür, sinyal yönüne bakar. Kabinde iki kolu direksiyonu birlikte çevirir, fazla dönünce eli yeniden tutar, vites değişince sağ el kola gider.
- **Yol ve kaldırım (kalem 3):** İki mahallede yol kenarlarına gerçek yükseklikte bordür taşı kondu ve sokak köşeleri yuvarlatıldı (`tools/details.py` kerbs/fillets, `js/city.js` kerbs). Asfalt, kilit taşı ve çim dokuları yeniden çizildi (`js/textures.js` asphalt, paving, lawn).
- **Ağaç ve bitkiler (kalem 2):** 12 ağaç türü yapraklı kartlarla yeniden yapıldı (çınar, portakal, zakkum, palmiye, servi, çam, kavak), küre gibi ışık alır ve rüzgârda sallanır. Uzakta aynı ağacın az yapraklı hâli çizilir. Refüj, bahçe ve parklarda kameranın çevresinde çimen öbekleri var (`js/city.js` treeKinds, grassCell).
- **Işık ve ambiyans (Sürüm 0.6, kalem 1):** `js/look.js` eklendi. Güneş rengi ve sis güneşe göre değişir, bulutların gölgesi sokakta gezer, camlar göğü yansıtır, duvar dipleri ve araç altları koyulaşır. Alan derinliği, parlama ve renk ayarı son geçişte yapılır ("Hızlı" görüntüde kapalı). Menüde Saat: gündüz, akşamüstü, gece, akan zaman. Gece pencereler, dükkânlar, sokak lambaları ve farlar yanar.
- **Sürüm 0.5 yayında.** Testler: 4 hat, 7 sefer, normal trafikte en çok 2 çarpma, kaçan durak 0. Yollara taşan bina, duvar, ağaç taraması temiz (kalanlar yalnız mahalle sınırı çitleri). En yoğun görüntü 1,25 milyon üçgen, 384 çizim. Gerçek telefonda hız ölçülmedi.
- **Sokak adları:** OSM'de adı olmayan 13 cadde ve bulvar işletme adreslerinden adlandırıldı: Orhan Ekinci, Şehitler, Seyit Ahmet Arvasi, Hasan Cerit, Mehmet Sepetçioğlu, Yavuz Bülent Bakiler, Serdengeçti, Adnan Menderes bulvarları ve Ebulfez Elçibey, Prof. Dr. Kemal Dal, Fazıl Güleç, Ziya Paşa caddeleri (`tools/details.json`, `streets`). Demiryolunun güneyindeki bulvar İnönü değil, Orhan Ekinci'dir.
- **Araç sesleri:** Her araca ayrı motor (rölanti, orta, yüksek devir), çalıştırma, kapı, vites, el freni, fren, sinyal, korna kaydı (`sound/`, kaynaklar `sound/KAYNAKLAR.md`). Servisin motoru ve kapısı gerçek Sprinter. Dolmuş ve midibüs yakın araçların kaydı, Karsan'ın serbest kaydı bulunamadı.
- **Sokak görünümü:** Dükkân cephesi 32 tür, apartmanlarda balkon dizileri ve fotoğraftaki renk çiftleri, bahçe duvarı ve kapısı, bloklarda bahçe, boş arsa ve döşeme, kaldırım ağaçları, gerçek yerinde direk, çöp kutusu, bank, pano ve trafik levhası, okul, park ve cami levhaları.
- **Gerçek işletmeler:** Overture Maps'ten işletmelerin yeri ve türü (`map-meters/places.json`). `tools/details.py` her birini durduğu binanın sokağa bakan cephesine yerleştirir.
- **Gerçek bina verisi:** Uydurma evler yerine Microsoft'un uydu görüntüsünden çıkardığı gerçek tabanlar (`map-meters/footprints.json`). Yer, yön ve ölçü gerçek, kat sayısı tabana göre tahmin. Uzun sıralar tek tek binalara bölünür.
- **Mapillary taraması:** Bütün Ceyhan'da 40.647 fotoğraf ve 14.975 konumlu nesne listelendi (`map-meters/objects.json`). İki açık mahallede fotoğraf yalnız Uğur Mumcu, Orhan Ekinci bulvarları ve ana yolda var.

**Sıradaki iş (küçük paketler, her biten iş beklemeden yayınlanır):** 1) iPhone 13'te 60 kareyi ve netliği doğrulamak, kalan uzun kareler (4-7 ms). 2) Dükkân camları, ufuk, uzun mavi çit, çocuk modeli, kaldırım dibinde su birikintisi. 3) Çarpma ve konfor: cumhuriyet dönüşünde ara sıra 1 hafif çarpma. 4) Yolcu sesleri (ses işi, Patron onayı). 5) Uğur Mumcu ve Orhan Ekinci bulvarlarındaki binaları fotoğrafla eşleştirmek (Mapillary anahtarı ve ağ izni gerekir). 6) Fikir havuzunda Patron'un seçtikleri. 7) Adı olmayan ara sokaklar, yalnız tabelası olan yerlerin binaları (BELLEK.md).

**Patron'un istekleri:** YOLHARITASI.md istek 26-67.

**Açık mahalleler:** Cumhuriyet, Namık Kemal (2,4 km²). Diğerleri kapalı, "Geliştiriliyor".

## Aşamalar

| # | Aşama | Durum | İçerik |
|---|---|---|---|
| 1 | Oyun dünyası | Bitti | Ceyhan haritası metreye çevrildi, yollar, köprüler, rampalar, binalar, su, ağaçlar, tren yolu, Yılankale tepesi, çarpışma, harita ekranı ve arama |
| 2 | Araç mekaniği | Bitti, ince ayar bekliyor | Motor, 5 ileri ve geri vites (otomatik veya düz), direksiyon, pedallar, el freni, kapı, sinyal, far, korna, dış ve kabin kamerası |
| 3 | Dolmuş döngüsü | Bitti, ince ayar bekliyor | 4 hat, duraklar, binen ve inen yolcu, kasa, konfor puanı, sefer sonu özeti, süreli öğrenci servisi |
| 4 | Trafik ve yayalar | Bitti, ince ayar bekliyor | Yolları izleyen araçlar, kavşakta öncelik, park etmiş araçlar, kaldırımda yürüyen insanlar, trafik yoğunluğu ayarı |
| 4b | Mahalle sistemi | Bitti | Açık alan, çevresinde şantiye çiti, yollarda tabela, haritada gri kapalı bölge, mahalleye göre hatlar |
| 4c | Fotoğraflardan ayrıntı | İki ana bulvar bitti | Mapillary fotoğraflarına bakılarak Orhan Ekinci ve Uğur Mumcu bulvarları: orta refüj, boyalı bordür, zakkum, çınar, çift kollu lamba, bina boyu ve renkleri, balkon, 8 tür dükkân, 2 kavşakta çalışan trafik ışığı, levhalar, hemzemin geçit, CEYHAN yazısı, çay bahçeleri, pembe depolar, bayrak direği. Başka sokaklarda fotoğraf yok |
| 5 | Ekonomi ve ilerleme | Bitti, fiyatlar ince ayar bekliyor | Yakıt, aşınma, tamir, garajda 3 geliştirme, günün görevi. Yakıt bitince araç 18 km/sa ile gider, yolda kalmaz. Garajda 3 araçtan biri ücretsiz seçilir. Para üstü henüz yok, yeni hatlar mahalle açıldıkça gelir |
| 6 | Hava ve saat | Bitti | Gündüz, akşamüstü, gece, akan zaman, sokak lambaları, farlar, yağmur, silecek, canlı ayna |
| 7 | Modeller ve grafik | Büyük bölümü bitti (Sürüm 0.6) | 3 araç, insanlar, şoför, ağaçlar, yol, kaldırım, cepheler, ışık ve alan derinliği hazır. Kalan: trafikteki araçların biçimi daha ayrıntılı olabilir |
| 8 | Telefon uygulaması | Hazır, telefonda denenecek | Ana ekrana ekleme, tam ekran, internetsiz çalışma, yeni sürüm bildirimi |

## Bilinen eksikler

- Trafik ışığı yalnız fotoğraflarda görülen 2 kavşakta var. Yayalar ışığa uymaz, yaya geçidini kullanır.
- Yaya geçitleri, park etmiş araçlar ve trafik haritada yok, oyun için üretildi.
- Namık Kemal sınırının yalnız kuzeydoğu kenarı OSM'de var. Kuzeyde demiryolu, batıda Uğur Mumcu Bulvarı, güneyde kanal kabul edildi, 1 Ocak 2027'de onaylandı.
- Ara sokakların bir bölümünün adı hiçbir açık kaynakta yok, bazı duraklar bu yüzden numaralı.
- Ova düz kabul edildi. Yalnız Yılankale ve Ada Tepesi yükseltili, çünkü haritada yükseklik verisi yok.
- Binaların yeri ve ölçüsü gerçek, kat sayısı ve rengi fotoğraf olmayan sokaklarda tahmindir.
- Gerçek telefonda kare hızı henüz ölçülmedi.

## Mimari

Derleme adımı yok. `index.html` bir web sunucusundan açılır: `npx http-server -p 8123 .`

| Dosya | Görevi |
|---|---|
| `map-meters/` | OSM'den metreye çevrilmiş ham harita ve çeviri betiği |
| `tools/build_world.py` | Ham haritadan `data/` dosyalarını üretir (shapely gerekir) |
| `tools/robot.mjs` | Bütün hatları kendi kendine süren test |
| `tools/ui.mjs` | Sürüş ekranının altı boyda resmi, üst üste binen düğme araması |
| `tools/screen.mjs` | Siyah kare, otomatik kalite, her ayar ve grafik belleği kaybı testi |
| `tools/shot.mjs`, `tools/shotcar.mjs`, `tools/perf.mjs` | Bir yerin resmi, sürerken telefon ekranı resmi, çizim yükü ölçümü |
| `js/world.js` | Veri yükleme, zemin yüksekliği, çarpışma, yol tarifi, enlem ve boylam |
| `js/city.js`, `js/textures.js`, `js/buf.js` | Şehrin çizimi |
| `tools/zones.json`, `tools/zones.py` | Hangi mahalle açık: `data/zones.json` dosyasını üretir |
| `js/traffic.js`, `js/trafficview.js` | Araç ve yaya kuralları, çizimleri |
| `js/pack.js`, `js/herd.js`, `js/rig.js` | Şehir, sürüler ve araç parçaları: az çizim komutuyla çizim, görünenleri ve ayrıntı düzeyini seçme |
| `tools/load.mjs`, `tools/who.mjs`, `tools/spike.mjs` | Çizim yükünün dökümü, en ağır nesneler, en uzun kod parçaları |
| `js/look.js` | Işık ve ambiyans: ortak gölgelendirici ekleri (pus, bulut gölgesi, cam yansıması, rüzgâr, gece pencereleri, far), gökyüzü, günün saatleri (`TIMES`), alan derinliği, parlama, renk ayarı |
| `js/pace.js`, `js/settings.js` | Kareleri hedefte tutan basamaklar; kalite seviyeleri ve Ayarlar ekranı |
| `js/weather.js`, `js/news.js` | Yağmur, silecek, ayna; güncelleme notları |
| `js/people.js` | İnsanlar: 6 tip yaya/yolcu, renkleri ve yürüyüşü gölgelendiricide; şoför (`Driver`): direksiyona ve vites koluna uzanan kollar |
| `js/sites.js` | Okul, anaokulu ve parklar: cephe, giriş, çit, kapı, oyun alanı, basket sahası, bayrak, çocuklar |
| `js/app.js`, `sw.js`, `manifest.json`, `icons/` | Ana ekran uygulaması: ekleme düğmesi, tam ekran, internetsiz çalışma. `tools/app.py` üretir |
| `js/economy.js` | Yakıt, tamir, geliştirme, günün görevi kuralları, çizim içermez |
| `js/vehicle.js` | Araç fiziği, çizim içermez. Ayar değerleri dosyanın başında |
| `js/line.js` | Hatlar, duraklar, yolcu ve ücret kuralları, çizim içermez |
| `js/fleet.js` | Seçilebilen araçların boyu, kapısı, koltuk sayısı ve sürüş değerleri |
| `js/busbody.js` | Üç aracın gövdesi, kabini, göstergeleri, kapıları ve lambaları |
| `js/busmodel.js` | İnsanlar ve duraklar |
| `tools/details.json`, `tools/details.py` | Fotoğraflarda görülen ayrıntılar: `data/details.json` dosyasını üretir |
| `js/details.js` | Refüj, lamba, ışık, levha, dükkân cephesi, bahçe duvarı ve simge yapıların çizimi |
| `tools/footprints.py` | Overture Maps verisinden `map-meters/footprints.json` ve `places.json` üretir |
| `sound/`, `js/sound.js` | Araçların gerçek ses kayıtları ve çalınması |
| `js/controls.js`, `js/hud.js`, `js/map.js`, `js/sound.js` | Girdi, gösterge paneli, harita, ses |
| `js/main.js` | Başlatma, kameralar, ekranlar, ana döngü (fizik adımı en çok 1/60 saniye, çözünürlüğü `js/pace.js` ayarlar) |

Veriyi yeniden üretmek: `python3 tools/build_world.py map-meters/ceyhan_meters.json data`

Mahalle açmak: adını `tools/zones.json` içindeki `open` listesine ekle, `python3 tools/zones.py` çalıştır, sonra `js/line.js` içine o mahalleden geçen hat yaz. Çit, tabela, harita, trafik ve ayrıntılar kendiliğinden genişler.

Araç eklemek: `js/fleet.js` listesine sayıları, `js/busbody.js` içindeki `MODELS` listesine biçimi yaz. Garaj resmi kendiliğinden çizilir.

Ayrıntı eklemek: `tools/details.json` dosyasına yaz, `python3 tools/details.py` çalıştır. Çift yollara refüj kendiliğinden konur.

Hat eklemek: `js/line.js` içindeki `LINES` listesine ad ve geçilecek noktaları yaz. Yol ve duraklar kendiliğinden bulunur.

## Son test

Sürüm 0.13: `screen.mjs` siyah kare 0, bütün ayarlar çiziyor. `ui.mjs` (0.12) 15 düzende üst üste binme yok.

Sürüm 0.10: `screen.mjs` siyah kare 0; robot 4 hat, 7 sefer hepsi bitti, toplam 3 çarpma; `perf.mjs` en çok 507 bin üçgen, 314 çizim (gölge dahil değil).

Sürüm 0.8: `node tools/screen.mjs` siyah kare 0, bütün ayarlar çiziyor, bellek kaybından dönüyor. Robot normal trafikte 4 hat, 7 sefer: hepsi bitti, toplam 1 çarpma. En yoğun görüntü 1,08 milyon üçgen, 384 çizim. Gerçek iPhone'da kare sayısı ölçülmedi.

`node tools/robot.mjs normal`: açık 4 hat, dönüşlerle 7 sefer. Sürüm 0.6: hepsi bitti, sefer başına en çok 2 çarpma. Okullar eklendikten sonra 3 hat yeniden sürüldü (5 sefer): hepsi bitti, sefer başına en çok 1 çarpma. Sürüm 0.7 yalnız menü ve uygulama dosyalarını değiştirdi; menü telefon boyutunda, internetsiz açılış masaüstü Chromium ile denendi, gerçek telefonda denenmedi. Trafik seviyesi ve araç adı verilebilir: `node tools/robot.mjs yogun servis`.
Trafik ışıkları (Sürüm 0.4): iki kavşakta 4'er dakika, kırmızıda geçen araç 0.
Koordinatlar: 25.366 nokta OSM'nin enlem ve boylamıyla karşılaştırıldı, en büyük fark 1,4 cm.
