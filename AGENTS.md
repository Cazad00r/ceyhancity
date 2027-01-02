# AGENTS: bu projede çalışan her yapay zekâ için başlangıç

Hangi yapay zekâ olursan ol buradan başla. Proje, gerçek Ceyhan haritasında geçen bir dolmuş ve servis sürme oyunudur. Tarayıcıda, telefonda ve bilgisayarda çalışır (Three.js, derleme adımı yok).

**Misyon:** Oyuncu gerçek Ceyhan'da dolmuş sürüyormuş gibi hissetsin, sokakları tanısın, yaşayan bir şehirde keyifle ve sorunsuz oynasın. Ayrıntısı [YOLHARITASI.md](YOLHARITASI.md) başında.

## Okuma sırası

1. **Bu dosya:** çalışma kuralları.
2. [DURUM.md](DURUM.md): nerede kaldık, sıradaki iş, bilinen eksikler, mimari.
3. [YOLHARITASI.md](YOLHARITASI.md): hedef, proje sahibinin bütün istekleri ve her birinin durumu, sıradaki aşamalar.
4. [BELLEK.md](BELLEK.md): değişmeyen kararlar. Burada yazan bir karar yeniden sorulmaz.
5. [FIKIRLER.md](FIKIRLER.md): Patron'un seçmesini bekleyen büyük fikirler ve oyuna girenler. Sürümlerin oyuncu notları `js/news.js` içinde.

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
node tools/robot.mjs normal dolmus      # hatları kendi süren test, sonda hat numaraları: 4,5,6 (numarasız 0-3; açık hatlar 0-8; sunucu açıkken, Playwright gerekir)
NODE_MODULES=/yol/node_modules/ node tools/robot.mjs normal   # Playwright başka yerde kuruluysa
OUT=/tmp node tools/shot.mjs '[["anaokulu",527,-777,-15,4]]'  # bir yerin ekran görüntüsü
node tools/perf.mjs                     # üçgen ve çizim sayısı
node tools/load.mjs chase               # yükün dökümü (chase veya cabin); who.mjs en ağır nesneler, spike.mjs en uzun işler
node tools/talk.mjs                     # konuşmalar: olaylar, tekrar aralığı; heard.mjs gerçekten çalınan sözler (üst üste binme)
node tools/street.mjs                   # ezan, sokak sesleri ve radyo: yerinden gelme, radyoya karışmama
node tools/lines.mjs /tmp/hat.png       # hatlar haritada: uzunluk, ara sokak payı, keskin dönüş (SHARP), duraklar ([hat,hat] [deneme hatları JSON])
node tools/cockpit.mjs /tmp/k           # kabin: üç araç, her yöne bakış; 'delik' boşluk arar, 'upright' dik ekran
node tools/ui.mjs                       # sürüş ekranı: resimler ve üst üste binen düğmeler
node tools/update.mjs                   # güncelleme denemesi: yarım yüklenmiş yeni sürüm, iki sürümün dosyaları karışmamalı, çevrimdışı açılış
node tools/calls.mjs 0 5 300             # bir karede ekran kartına gidenler: çizim, parça, üçgen, yükleme, geçiş ([hat] [basamak] [metre])
node tools/road.mjs 0 20                 # sürerken her karenin süresi: takılma arar ([hat] [saniye] [başlangıç m] [GxY])
OUT=/tmp node tools/whole.mjs 0 60 900 150   # sürerken eksik parça, boş kaplama, bozuk model ve resimler ([hat] [baş] [metre] [resim aralığı] [chase|cabin] [saat])
node tools/speed.mjs                    # oyun içi hız testini çalıştırır
node tools/screen.mjs                   # siyah kare, ayarlar ve otomatik kalite
node tools/fuzz.mjs 1 3                 # karmaşa testi: rastgele dokunuş ve menü (ilk tohum, kaç tohum)
node tools/specks.mjs                   # koyu nokta ve titreme sayısı, 12 yer
node tools/roads.mjs                    # açık alandaki bütün kavşakların üstten resmi ve hataları
node tools/{steer,crash,board,walk,wish,change,talk,views,back}.mjs   # direksiyon, çarpışma, biniş, yaya, iniş isteği, para üstü, konuşma, kamera, ekran kartı kaybı
node tools/{start,weight,heap,layers}.mjs    # açılış süresi, bellek dökümü, sürerken çıkan çöp, nokta başına kaç kez boyandığı
PORTS=8133,8131 node tools/rival.mjs       # iki sürümün çizim süresini yan yana karşılaştırır (yalnız oran anlamlı, iki sunucu ister)
python3 tools/app.py                    # her kayıttan önce
python3 tools/build_world.py map-meters/ceyhan_meters.json data   # haritayı yeniden üret (shapely gerekir)
# haritanın sırası, her veri değişikliğinden sonra tamamı:
python3 tools/zones.py && python3 tools/details.py && python3 tools/apart.py && python3 tools/tidy.py && python3 tools/streets.py && python3 tools/open.py
```

## Bilmeden dokunma (0.18-0.29 gecesi)
- Telefon yalnız `data/open.json` dosyasını yükler: açık mahalleler. Öbür veri dosyaları üretim içindir, uygulama paketine girmez.
- Tek oynanır araç klasik dolmuş. `js/fleet.js` içinde `soon` işaretli araçlar yalnız kilitli resimdir.
- Yol, kaldırım, bordür ve çizgi tek plandan gelir (`tools/streets.py`), elle şerit çizilmez.
- Uzaklık resmi ve ekran köşe gölgesi geçişleri yoktur, yerini açılışta hesaplanan `js/field.js` aldı. Yeni geçiş eklenmez.
- Kayıtlı ses yoksa o ses çalınmaz, yapay ses üretilmez (`js/sound.js`, BELLEK "Ses düzeni").
- Yeni modüller: `change` ve `till` para üstü, `wish` durak dışı iniş, `tea` çay molası, `lost` unutulan eşya, `photo` fotoğraf modu, `first` ilk ipuçları, `bodies` insanlar, `cars` trafik araçları, `life` hayvanlar ve gece ışıkları, `busart` dolmuş süsleri, `radio` ve `talk` müzik ve konuşma.
- İki dal birleşirken çakışmada bir taraf silinip gidebilir (0.20'de `city.along` böyle düştü). Birleştirmeden sonra iki tarafın farkı da okunur.
- Zemin evlerden sonra, üstten alta ve nokta başına bir kez boyanır (`js/pack.js` `list`, `js/city.js` şablon), gökyüzü en son. Bu sıra bozulursa çizim süresi yaklaşık iki katına çıkar.
- Öndeki evlerin tamamen kapattığı parçalar çizilmez (`js/veil.js`, 720 dar açı, her kare 0,1 ms). Hesap her zaman az gizler, çok gizlemez; değişiklikten sonra `tools/veil.mjs` iki resmi nokta nokta karşılaştırır, fark 0 olmalı.
- **Yolcu çeşitleri** (`js/bodies.js`, `js/people.js`): 21 sese 21 beden; `VOICE` hangi modelin hangi sesle konuştuğunu, `OF` hangi yolcu türünün hangi modellerden seçildiğini söyler (16–25 yeni; 24 ve 25 küçük çocuk, `SMALL`). Sefer içinde aynı beden art arda gelmez (`someone()` `js/line.js`). Kısa ve uzun etek aynı gölgelendirici satırıyla oturur: etek değişirse ikisine de bak. Yeni model eklenince `OF`, `VOICE` ve `WEAR` birlikte güncellenir; `tools/talk.mjs` her sesin bir bedeni olduğunu dener.
- **Yüz ifadesi** (`js/mood.js`, çizimi `js/people.js` `looks()`): her yolcunun dört sayısı var: ağız açıklığı, irkilme, gülümseme (−1 küskün), göz kapağı. Konuşanın ağzı `talk.mouth` ile oynar (yazıyla konuşan için `p.mumble`), sert fren ve çukur `fright()`, teşekkür ve binme `glad()`. Yüzün parçaları `js/bodies.js`te ayrı eklemdir (13–19). Sade model de (iç ayna onu kullanır) aynı eklemleri taşır. Herkes kendiliğinden göz kırpar. Deneme: `node tools/mood.mjs`.
- **Yeni araçlar** (`js/haulers.js`): belediye otobüsü (10), çöp kamyonu (11), hurdacı kamyoneti (12), üç tekerli sepetli motor (13), pamuk römorklu traktör (14). Numara üç yerde aynıdır: `KINDS` (`js/traffic.js`), `MAKE` ve `LAMPS` (`js/cars.js`); römork, sürücü ve cam arkası parçaları `TRAILER`, `RIDER`, `GLASS` ile sonradan gelir. `KINDS`te `road` en az yol genişliğidir; uzun araçlar dar yola ve keskin köşeye ancak başka yol yoksa girer. Çarpışma daireleri `along(c)`. Her yeni türden aynı anda en çok bir tane gezer. Plakalar 01 CYH 000, üzerlerinde marka yoktur.
- **Yolcunun elindekiler** (`js/bodies.js` `THINGS`, `holds()`): pazar filesi, karpuz, çiçek, saz kutusu; kimin ne taşıdığını `HOLDS` (yolcu türüne göre olasılık) ve kişinin sayısı belirler, hep aynı kalır. Eşya ayrı bir kopyadır, kişinin duruşuyla birlikte sürülür: eldeyken sol elden sarkar (eklem 11, 21, 22), oturunca kucağa gelir (`lap`, `js/people.js`), saz dizlerin arasına dikilir, okul çantası (eklem 23, askısı 24) sırttan kucağa geçer. Eli dolu modeller (`FULL`) ikinci eşya almaz.
- **Yaylar ve bozuk yol** (`js/vehicle.js` 98. satır dolayları, `js/bumps.js`): çukurun karşı kenarı hızla orantılı vurur (`blow`), dolu araç ağır ve yavaş, boş araç zıplar; yolcuların kendi zıplaması `hop`. Çukurlar `W.holes`, kasisler `W.kasis` (okullara en yakın ara sokak; gerçek yerleri bilinmiyor, tahmindir). Deneme: `tools/bumps.mjs`.
- **Havada uçuşanlar** (`js/puff.js`): toprak yolda toz, kalkışta egzoz, ağaç altında savrulan yaprak, kebapçı ve fırın bacasının dumanı. Hepsi tek çizim, en çok 220 kart; yağmurda toz ve yaprak yok. Bacalar `W.stacks`.
- **Şoförün elleri** (`js/driver.js`, `js/hands.js`): `js/hands.js` elle yazılmaz, `tools/hands.py` üretir (numpy, scikit-image, fast-simplification ister). Üç duruş: `grip` direksiyon, `loose` yolda, `knob` vites topuzu; sol el sağın aynası. El direksiyonun çemberine göre döner, ön kol elin yönünü izler, dirsek iki kemikle hesaplanır. `this.push` bileğin kolu iterken esnemesi. Direksiyona gecikme ekleme: eller direksiyona uyar, direksiyon ellere değil.
- **Akşam pencereleri** (`js/look.js` `uEve`, `GLASS` bölümü): her pencerenin kendi yanma ve sönme saati var; perde gölgesi, televizyon ışığı. Balkonda oturanlar `js/city.js` `sitter`, `drinkers()`, `tea` sürüsü (Herd): 400 m'lik kareyle gelir gider, gündüz çizilmez. Çok tekrar eden küçük şeyi şehrin ana parçasına (`pack`) yazma: oradaki her yüz 88 bayt ve 1 km çevrede hep yüklüdür.
- **Bulut gölgeleri** (`js/look.js` `uPart`, `js/weather.js` `part()`): 0 açık hava, 1 parçalı bulutlu. Değişken havada yağmurdan önce bulut toplanır, sonra açılır. Gölgenin eşiği gürültü resminin ortancasına göre (.47) seçildi.
- **Yaşanmış asfalt** (`js/city.js`, `mend` ve `paint`): boru kanalı yamaları, yeniden dökülmüş kareler, ziftli çatlaklar, ara sokakta çukurlar (yağmurda su dolar), yer yer silinmiş çizgiler. Hepsi zemin katmanında düz şekil; tekerin hissettiği yükseklik `rough()` ile girer.
- **Kaldığın yerden** (`js/keep.js`): yarım kalan sefer her 4 saniyede `save.trip` içine yazılır, açılışta menüsüz devam eder (24 saat içinde). Sefere kalıcı bir alan eklersen `keep` ve `back` içine de ekle. Deneme: `tools/keep.mjs`.
- **Trafik ayrı kolda** (`js/trafficfar.js`): araba ve yaya kararlarını `js/trafficwork.js` işçisi verir. O dosya elle değiştirilmez, `tools/app.py` onu `world.js` + `traffic.js` + `tools/trafficwork.js`'ten üretir; trafik kuralı yine yalnız `traffic.js`'te değişir. Ana kol arabaları hızlarıyla sürdürür ve dolmuşun çarpmasını kendisi hesaplar. İşçi susarsa oyun kendiliğinden eski yola döner. Arabaya ya da yayaya çizim için yeni bir alan gerekirse iki dosyadaki `CAR`/`MAN` dizisine eklenir. Testlerde kapalıdır (`?cift` açar, `?tek` kapatır), ölçüm `tools/beside.mjs`.
- **Sıkışık kaplamalar** (`js/squeeze.js`, `js/squeezework.js`): değişmeyen büyük resimler (kenarları 4'ün katı, 250.000 noktadan büyük) ayrı bir kolda ASTC (telefon) ya da BC7 (bilgisayar) biçimine çevrilir, bellek dörtte bire iner. Kendiliğinden olur: `pass()` ya da `later()` ile verilen her resim alınır. İçeriği sonradan değişen resme bunları kullanma. Adrese `?duz` eklenirse kapanır, `?bc7` bilgisayar biçimini dener; `tools/packed.mjs` karşılaştırır.
- Pişirilmiş ışık ayrı işçide hesaplanır (`js/fieldwork.js`), açılışı dondurmaz.
- Park eden araçların yeri veride değil `js/traffic.js` içindedir; göbekte araçlar dış şeritte kalır.
- Bellek (0.29, `tools/weight.mjs`): ekran kartında 245 MB, düz veride 96 MB, kodda 38 MB. En büyük parçalar: `pack.all` 48 MB (yüklü parsellerin tek kopyasıdır, silinemez), tabela resmi 27,6 MB. Kolay kazanç kalmadı; 330 MB için ya tabela netliği ya da veri biçimi değişmeli.
- Patron'un seçtiği fikirler fikir havuzu sayfasında `picked` olur; yapılınca sürüm adıyla `added` yazılır (adres YOLHARITASI istek 48).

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

## Yapıtlar (Patron'un sayfaları)
- Fikir havuzu: https://claude.ai/artifact/BT2pixfN5U27Ki6JiVswEZ, kaynağı `yapitlar/fikir/`. Liste `fikirler.json` dosyasındadır, FIKIRLER.md ile birlikte güncellenir. Patron'un seçimleri veritabanında: `picks/<fikir kimliği>` (on, note), kendi fikirleri `own`.
- Sesler: https://claude.ai/artifact/1G38hseZVt7u7AoYtcZxi5, kaynağı `yapitlar/ses/`; sesler depodaki `sound/` ve `muzik/` ile aynı yolda yüklenir. Seçenekler `secenek/`, yolcu sesleri `konusma/<ses>.json`. İşaretler `marks/<ses kimliği>` (v: iyi, degis); ikinci turda değişen seslerin kimliği `-r2` ile biter, yolcu sesleri `marks/ses2-<söz>` (`ses-` olanlar eski kayıtların). Sayfanın yolcu dosyaları `tools/voicepage.py` ile çıkar. Eski kimlikler ilk turun kaydıdır, silinmez. İşe başlarken iki sayfadaki işaretler okunur.
- Başka hesapta çalışan ajan sayfaları açamazsa bu kaynaklardan kendi hesabında yeniden kurar.
