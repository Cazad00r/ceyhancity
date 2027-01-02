# BELLEK: kalıcı kararlar

- **Misyon:** Oyuncu gerçekten Ceyhan'ın simülasyonunu oynadığını hissetmeli: tanıdık sokaklar, yaşayan dünya, yüksek keyif, sorunsuz oyun. Tam metin YOLHARITASI.md başında.
- **Oyun:** Gerçek Ceyhan haritasında dolmuşçuluk ve servisçilik oyunu. Dokunmatik direksiyon, düz gaz ve fren, D N R kolu (düz vites ayarda), navigasyon, kasa, dış ve kabin kamerası.
- **Platform:** Telefon ve bilgisayar, tarayıcı bağlantısıyla.
- **Motor:** Three.js, WebGL. Godot ve WebGPU ile karşılaştırıldı, 1 Ocak 2027'de bugünkü motorda kalma kararı verildi.
- **Yetki:** Aşama sırası ve kod mimarisi için ayrıca sorulmaz.
- **Kalite:** Göze batan, saçma duran şey olmayacak.
- **Merkez (0, 0):** Orhan Ekinci ve İnönü Bulvarı'nın kesiştiği dönel kavşak, 37.0196106 K, 35.8216599 D. Onaylandı.
- **Eksenler:** Haritada x doğu, y kuzey. Oyunda x doğu, z güney, y yukarı. Birim metre.
- **Kayıt:** Her adım bu depoya gönderilir, DURUM.md ve BELLEK.md güncel tutulur. Depo herkese açık olduğu için kişisel bilgi yazılmaz.
- **Marka:** Dükkân tabelalarında gerçek marka adı kullanılmaz.
- **Lisans:** Harita verisi © OpenStreetMap katkıda bulunanları, ODbL 1.0. Oyunda görünür kalmalı.
- **Görünüm:** Sade, renkli, tatlı çizim havası. Fotoğraf gibi grafik hedef değil, ama sokakların düzeni, binaların yeri, biçimi ve büyüklüğü gerçeğe olabildiğince bağlıdır. Telefonu yormaması ve göze hoş gelmesi önemli. Işık, kaplama ve modeller bu üslupla geliştirilir. Işın izleme yok.
- **Mahalle mahalle:** Şu an yalnız Cumhuriyet ve Namık Kemal açık, ikisinin tümü geliştirilir. Diğer yerler haritada gri ve "Geliştiriliyor" yazılı, yollar tabelayla kapalı. Sonraki mahalleler aynı yöntem, teknik ve modellerle açılır, bu yüzden mahalleye özel kod yazılmaz.
- **Street View:** Google'ın kuralları görüntüyü almayı, kaydetmeyi ve ondan bilgi çıkarmayı yasaklıyor, oyunda kullanılmaz. İzinli kaynaklar: proje sahibinin kendi fotoğrafları ve açık lisanslı Mapillary görüntüleri (CC BY-SA, kaynak gösterilir). Fotoğraf oyuna yapıştırılmaz, çizim üslubunda yapılacak cepheler için örnek olur.
- **Telefon önceliği:** iPhone 13 ve iPhone 18 Pro Max.
- **Namık Kemal sınırı:** Kuzeyde demiryolu, batıda Uğur Mumcu Bulvarı, güneyde kanal, kuzeydoğuda Cumhuriyet sınırı. Onaylandı.
- **Araçlar:** Örnek fotoğraflara göre üç araç: turkuaz ve beyaz klasik dolmuş, açık mavi alçak tabanlı midibüs, beyaz yüksek tavanlı servis. Dış biçim, renk, kapı düzeni ve kabin fotoğraflara mümkün olduğunca bağlı kalır. Üretici adı ve amblemi konmaz. Şimdilik yalnız klasik dolmuş oynanır, öbür ikisi garajda kilitli durur.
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

## Patron'un seçtikleri (1-2 Ocak 2027)
- **Arayüz:** Kaptan Köşkü teması (üç tasarımdan seçildi). İç ve dış kameranın kendi düzeni var, hiçbir ekranda düğmeler üst üste binmez. Yatay ve dikey oynanır.
- **Direksiyon:** ekranda çevrilen gerçek direksiyon, her yana yaklaşık 270 derece. Parmağa birebir bağlıdır (Patron, 2 Ocak 2027: eski ağırlık hantal geldi): ekrandaki direksiyon, kabindeki direksiyon (`v.rim`) ve şoförün elleri aynı karede aynı açıdadır, ön tekerler bir iki kare içinde uyar. Gecikme, hız sınırı ya da ağırlık geri konmaz. Ağırlık yalnız bırakınca: direksiyon hıza göre kendi toplar.
- **Kamera:** dış kamera bırakılan açıda kalır, kendiliğinden düzelmez; hazır geniş ve üst açılar var.
- **Aynalar:** yan aynalar hız için biraz bulanık olabilir, iç ayna yolcuları gösterir.
- **Para üstü:** Bozukluk Kasası.
- **Radyo ve tespih:** radyo düğmesi kameranın yanında, küçük radyo orta panelde, tespih vites kolunda.
- **Durak dışı iniş:** yolcu "müsait bir yerde" der, kararı oyuncu verir.
- **Sürüm adları:** 0.1'den sırayla; her yayının notu oyunda görünür. Biten iş beklemeden yayınlanır.
- **Yolcu sesleri:** Patron 2 Ocak'ta yeni kayıtların doğrudan oyuna girmesini onayladı (0.38). Ses sayfasında "Değişsin" dediği söz `tools/say.py` ile yeniden kaydedilir. Robotik ses girmez, gerçek bir kişinin sesi taklit edilmez.

## Grafik ve sürüş notları (0.29'a göre)
- Ortak gölgelendirici ekleri `js/look.js` içinde `T.ShaderChunk` üzerinden yapılır; malzeme `defines` ile seçer (GLASS, GLOSS, WIND, LEAF, GROUNDED, PEOPLE). Lambert kurucusu `defines` almaz, sonradan atanır.
- Duvar resimlerinde alfa anlam taşır: 1 = duvar rengine boyanır, .8 = kendi rengi kalır, .5 = cam.
- İnsan geometrileri ortaktır ve `give()` ile yeniden kullanılır; `dispose()` edilmez.
- Az çizim komutu: durağan şehir `js/pack.js`, ağaç ve insan gibi sürüler `js/herd.js`, araç parçaları `js/rig.js`. Uzaktakiler basitleşir, görünmeyenler gönderilmez. Bugünkü yük bilgisayarda en çok 41 çizim ve yaklaşık 240 bin üçgen (`tools/load.mjs`); yeni iş bunu belirgin artırmamalı.
- Hedef 60 kare. Oyun sırasında tuval (`renderer.setSize`) yeniden boyutlandırılmaz, çünkü kareyi siyaha çevirir; yalnız `look.size` değişir. Sürerken gölgelendirici değiştiren ayar (gölgeyi aç/kapa, `toneMapping`) oynatılmaz, oyunu dondurur. Hız için önce uzak ayrıntı, gölge ve parlama azalır, netlik en son (`js/pace.js`, `js/settings.js`). Uzak bulanıklık telefonda "Yüksek" ayarda kapalıdır, isteyen açar.
- Robot testinde 0.29'da 7 seferde çarpma 0. Yeni çarpma çıkarsa sebebi aranır.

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
- Radyo: `sound.radio` (`ready`, `on`, `title`, `toggle()`, `next()`, `changed`). `toggle()` dokunuşun içinden çağrılır. Konuşma olunca radyo kısılır, yakındaki ezanda yarıya iner ama duyulur.
- **Sokak sesleri** (ezan, karpuzcu, düğün davulu): `sound.street(ad, {x, z})` sesi yerinden çalar, `sound.hear()` her karede uzaklığa ve yöne göre ayarlar. Asla `<audio>` ile çalınmaz: tarayıcının beklettiği ses, radyo düğmesine dokununca başlıyordu (Patron'un bulduğu hata). Başlayamayan ses unutulur. Deneme `tools/street.mjs`.
- **Camiler:** Hasan Ağa, Buğday, Fahrettin Paşa ve çitin hemen arkasındaki Bahçelievler (beyaz, iki şerefeli, fotoğraftan). Ötekilerin yakın fotoğrafı yok, biçimleri geneldir (`mosque()`, js/city.js).
- Kendi müziğim: `OWN` (`js/radio.js`) şarkıları IndexedDB `radyo` içinde tutar, `radio.mine()` varsa yalnız onları çalar. Hiçbir yere gönderilmez.
- Ses seçerken: ben duyamadığım için adaylar ses tanıma modeliyle (CED, AudioSet etiketleri) ölçüldü. Patron'un beğenmediği sesler bu ölçüde de başka şeye benziyordu (korna "siren", çarpma "silah sesi", para "cızırtı"). Son söz kulağındır.
- **Yolcu konuşmaları (Patron onayladı, 2 Ocak 2027):** 731 söz, 21 yolcu ve şoför. Sesler VoxCPM2 (OpenBMB, Apache 2.0) ile bilgisayarda üretildi, tarif edilerek tasarlandı, gerçek bir kişinin sesi taklit edilmedi ve edilmez. Patron'un ölçütü: robotik olmasın, duruma göre duygulu ve Türkçe tonlamalı olsun, olaylar rastgele gelişsin, konuşmalar üst üste binmesin, her oyunda aynı olmasın.
- Metinler ve olaylar `js/lines.js`, kurallar `js/talk.js`, kayıtlar `konusma/<ses>.mp3`, yerleri `js/voices.js`. Kaydı olmayan söz söylenmez. Yeni söz eklemek: `js/lines.js`e yaz, `tools/say.py` (make, judge, pick; sesin tarifi ve tonlaması `tools/say.json`, örneği `yapitlar/ses/kisiler/`), sonra `tools/voices.py`, `tools/voicepage.py`, `tools/app.py`, `node tools/talk.mjs`.
- Kayıtları yapan ajan duyamaz: her söz Whisper turbo ile yazıya çevrilip metinle karşılaştırıldı, CED etiketleyicisiyle "yapay ses" puanı, perde, hız ve tonlama ölçüldü; kusurlular yeniden kaydedildi, en iyisi seçildi. Son söz Patron'un kulağındır (ses sayfası, `marks/ses2-<söz>`; eski `ses-` işaretleri ilk kayıtlarındır).
- Kayıtlar `tools/loops.py` ile kesilir, kaynaklar `sound/KAYNAKLAR.md` ve `muzik/KAYNAKLAR.md`. archive.org'da "kamu malı" diye yüklenmiş arabesk ve türkü kayıtlarının çoğu ticari plaktan alınmıştır, yükleyenin yazdığı lisansa güvenilmez.

## 0.30'da öğrenilenler (2 Ocak 2027)
- Yoldaki düzenli takılma: duran gölge resmi her 8 metrede bir, ağaçlar ve park etmiş araçlarla tek karede yeniden çiziliyordu (o kare %45 uzun). Artık 9 kareye yayılı (`look.js` WALLS, HERDS; `slice()` pack ve herd içinde). Yazılım çiziminde ölçüldü: 700 karede 27 uzun kareden, 520 karede sıfıra.
- Görüntü basamağı yalnız dolmuş dururken yukarı denenir (`pace.may`), tuval boyu sürerken değişmez.
- `even()` kare adımlarını yumuşatır: ekran 16 ve 17 ms arasında gidip gelince hareket titremesin.
- `data/details.json` içindeki kaldırım, bina çevresindeki taşla arasında kalan ince çim şeritlerini de kapsar (`streets.py`, "strips closed").
- Değişken adı gölgeleme tuzağı: `details.js` kutu motifinde `c` renk olmuştu, köşeler NaN çıkıyordu. `whole.mjs` "broken model" diye bulur.
- **Sürüm karışması (0.31):** Patron'un iPhone'unda 0.30'da eski `main.js` ile yeni `speed.js` birlikte çalıştı ("road is not a function"). Dosyalar 10 dakika önbellekte kalabiliyor ve sunucu yeni sürümü dosya dosya gösteriyor. Artık her dosya içeriğinin özetiyle istenir (`?v=`, `index.html` içindeki importmap, `tools/app.py` yazar) ve `sw.js` her dosyanın özetini denetler, biri yanlışsa yeni sürümü hiç almaz. Bu yüzden `tools/app.py` çalışmadan kaydedilen sürüm telefonlara inmez.
- **Basamak hafızası (0.32):** `pace.js` fazla gelen basamağı bir saat boyunca ve kayıttaki `gfx.bad` ile üç gün boyunca yeniden denemez. Eskiden her yeni sürüm `step` en çok 3 ve `bad: -1` ile başlatıyordu, yani her güncellemenin ilk dakikası takılıyordu; bunu geri getirme. iPhone 13 için rahat basamak 5 (`[.8, 2]`). Yük ölçüsü (`calls.mjs`, 5. basamak): 30 çizim, 466 parça, 177 bin üçgen, kare başına 10 KB resim yüklemesi.
- Kasis yerleri tahmin: haritada ve fotoğraf kayıtlarında kasis bilgisi yok. Her okulun en yakınındaki ara sokağa bir tane kondu (8 adet). Patron gerçek yerleri söylerse `js/city.js` içindeki `W.kasis` bölümü değişir.
- **Kabinin kuralları (0.39, `js/busbody.js`):** zemin `ground()` gövdenin gerçek çizgisini izler, tavan `headliner()` sacın altında kalır (`ceil` her modelde), kapı döşemesi `doorCard()`. Şoförün kendinde gördüğü gövde `own()` (`js/driver.js`), yalnız kabinde görünür; eski yolcu gövdesi yalnız aynalarda. Aşağı bakan yüzler toprak renginde ışık aldığı için tavan rengi telafi edilir (`warm`). Kabinde bir şey değişince `tools/cockpit.mjs` ile hem resimlere hem `delik` sayısına bak: 0 olmalı.
- **Hat çizme kuralı (0.41):** yeni hat `js/line.js` LINES içine ara noktalarla yazılır, önce `tools/lines.mjs` ile bakılır: SHARP çıkmamalı, aynı göbekten iki kez dönmemeli. Çift yönlü bulvarlar tek yön iki koldur, ara nokta doğru kolun üstünde olmalı. Yeni hat ortaokul hattından (3) sonra, kapalı hatlardan önce eklenir; denemeler 0-3 numaralarını kullanır. Durak önce iki sokak arasındaki burna değil, boydan boya kaldırımlı yere konur.
- **Trafik sınırı:** yoğun düzey 52 araçta tutuldu; 56 araçta göbek girişinde kilitlenme görüldü. Duran dolmuşun yanında sıkışan araç 5 saniye sonra kenara çekilir (`c.pin`).
