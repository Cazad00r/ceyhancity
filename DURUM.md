# DURUM: proje nerede, sırada ne var

Yeni bir oturum veya başka bir yapay zekâ [AGENTS.md](AGENTS.md) ile başlar. İstekler ve hedefler [YOLHARITASI.md](YOLHARITASI.md), kalıcı kararlar [BELLEK.md](BELLEK.md) dosyasında. Her adımda hepsi güncellenir ve kaydedilir.

**Son güncelleme:** 1 Ocak 2027. **Sürüm:** Prototip 4. **Şu an yapılan:** İki açık mahallenin gerçek görünümü (en yüksek öncelik).

### Yapılan işin günlüğü (en yenisi üstte)

- **Gerçek bina verisi:** Uydurma 25.880 ev yerine Microsoft'un uydu görüntüsünden çıkardığı 17.041 gerçek bina tabanı kondu (`map-meters/footprints.json`), 1.261'i açık mahallelerde. Yer, yön ve ölçü gerçek, kat sayısı tabana göre tahmin. `tools/build_world.py` işler.
- **Gerçek işletmeler:** Overture Maps'ten 2.000 kadar işletmenin yeri ve türü (`map-meters/places.json`). `tools/details.py` her birini durduğu binanın sokağa bakan cephesine yerleştirir, tabelada türü yazar (ECZANE, FIRIN gibi). Okul, park, cami levhaları `tools/details.json` içindeki `boards` listesinde.
- **Mapillary taraması:** Bütün Ceyhan'da 40.647 fotoğraf ve 14.975 konumlu nesne listelendi. İki açık mahallede fotoğraf yalnız Uğur Mumcu, İnönü bulvarları ve ana yolda var.
- **Sırada:** dükkân cephelerinin ve levhaların oyunda çizimi (`js/city.js`, `js/details.js`), konumlu lamba ve levhalar, bahçe duvarları, kat sayılarını fotoğraflarla düzeltme, sonra araç sesleri.

**Açık mahalleler:** Cumhuriyet, Namık Kemal (2,4 km²). Diğerleri kapalı, "Geliştiriliyor".

## Aşamalar

| # | Aşama | Durum | İçerik |
|---|---|---|---|
| 1 | Oyun dünyası | Bitti | Ceyhan haritası metreye çevrildi, yollar, köprüler, rampalar, binalar, su, ağaçlar, tren yolu, Yılankale tepesi, çarpışma, harita ekranı ve arama |
| 2 | Araç mekaniği | Bitti, ince ayar bekliyor | Motor, 5 ileri ve geri vites (otomatik veya düz), direksiyon, pedallar, el freni, kapı, sinyal, far, korna, dış ve kabin kamerası |
| 3 | Dolmuş döngüsü | Bitti, ince ayar bekliyor | 4 hat, duraklar, binen ve inen yolcu, kasa, konfor puanı, sefer sonu özeti, süreli öğrenci servisi |
| 4 | Trafik ve yayalar | Bitti, ince ayar bekliyor | Yolları izleyen araçlar, kavşakta öncelik, park etmiş araçlar, kaldırımda yürüyen insanlar, trafik yoğunluğu ayarı |
| 4b | Mahalle sistemi | Bitti | Açık alan, çevresinde şantiye çiti, yollarda tabela, haritada gri kapalı bölge, mahalleye göre hatlar |
| 4c | Fotoğraflardan ayrıntı | İki ana bulvar bitti | Mapillary fotoğraflarına bakılarak İnönü ve Uğur Mumcu bulvarları: orta refüj, boyalı bordür, zakkum, çınar, çift kollu lamba, bina boyu ve renkleri, balkon, 8 tür dükkân, 2 kavşakta çalışan trafik ışığı, levhalar, hemzemin geçit, CEYHAN yazısı, çay bahçeleri, pembe depolar, bayrak direği. Başka sokaklarda fotoğraf yok |
| 5 | Ekonomi ve ilerleme | Bitti, fiyatlar ince ayar bekliyor | Yakıt, aşınma, tamir, garajda 3 geliştirme, günün görevi. Yakıt bitince araç 18 km/sa ile gider, yolda kalmaz. Garajda 3 araçtan biri ücretsiz seçilir. Para üstü henüz yok, yeni hatlar mahalle açıldıkça gelir |
| 6 | Hava ve saat | Bekliyor | Gece, farların yolu aydınlatması, yağmur ve çalışan silecek, aynalarda görüntü |
| 7 | Modeller ve grafik | Araçlar bitti, kalanı en son | 3 araç dışı ve kabiniyle hazır: klasik dolmuş, şehir midibüsü, servis minibüsü. Kalan: insanlar, trafikteki araçlar, kaplama ve ışık çeşitleri |

## Bilinen eksikler

- Silecek ve far düğmelerinin lambası yanıyor, yağmur ve gece henüz yok (aşama 6).
- Trafik ışığı yalnız fotoğraflarda görülen 2 kavşakta var. Yayalar ışığa uymaz, yaya geçidini kullanır.
- Dikiz aynaları görüntü göstermez (aşama 6).
- Yaya geçitleri, park etmiş araçlar ve trafik haritada yok, oyun için üretildi.
- Namık Kemal sınırının yalnız kuzeydoğu kenarı OSM'de var. Kuzeyde demiryolu, batıda Uğur Mumcu Bulvarı, güneyde kanal kabul edildi, 1 Ocak 2027'de onaylandı.
- İki mahallede sokakların çoğunun adı OSM'de yok, bazı duraklar bu yüzden numaralı (Namık Kemal 2 gibi).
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
| `js/world.js` | Veri yükleme, zemin yüksekliği, çarpışma, yol tarifi, enlem ve boylam |
| `js/city.js`, `js/textures.js`, `js/buf.js` | Şehrin çizimi |
| `tools/zones.json`, `tools/zones.py` | Hangi mahalle açık: `data/zones.json` dosyasını üretir |
| `js/traffic.js`, `js/trafficview.js` | Araç ve yaya kuralları, çizimleri |
| `js/economy.js` | Yakıt, tamir, geliştirme, günün görevi kuralları, çizim içermez |
| `js/vehicle.js` | Araç fiziği, çizim içermez. Ayar değerleri dosyanın başında |
| `js/line.js` | Hatlar, duraklar, yolcu ve ücret kuralları, çizim içermez |
| `js/fleet.js` | Seçilebilen araçların boyu, kapısı, koltuk sayısı ve sürüş değerleri |
| `js/busbody.js` | Üç aracın gövdesi, kabini, göstergeleri, kapıları ve lambaları |
| `js/busmodel.js` | İnsanlar ve duraklar |
| `tools/details.json`, `tools/details.py` | Fotoğraflarda görülen ayrıntılar: `data/details.json` dosyasını üretir |
| `js/details.js` | Refüj, lamba, ışık, levha ve simge yapıların çizimi |
| `js/controls.js`, `js/hud.js`, `js/map.js`, `js/sound.js` | Girdi, gösterge paneli, harita, ses |
| `js/main.js` | Başlatma, kameralar, ekranlar, ana döngü (fizik adımı en çok 1/60 saniye, çözünürlük hıza göre ayarlanır) |

Veriyi yeniden üretmek: `python3 tools/build_world.py map-meters/ceyhan_meters.json data`

Mahalle açmak: adını `tools/zones.json` içindeki `open` listesine ekle, `python3 tools/zones.py` çalıştır, sonra `js/line.js` içine o mahalleden geçen hat yaz. Çit, tabela, harita, trafik ve ayrıntılar kendiliğinden genişler.

Araç eklemek: `js/fleet.js` listesine sayıları, `js/busbody.js` içindeki `MODELS` listesine biçimi yaz. Garaj resmi kendiliğinden çizilir.

Ayrıntı eklemek: `tools/details.json` dosyasına yaz, `python3 tools/details.py` çalıştır. Çift yollara refüj kendiliğinden konur.

Hat eklemek: `js/line.js` içindeki `LINES` listesine ad ve geçilecek noktaları yaz. Yol ve duraklar kendiliğinden bulunur.

## Son test

`tools/robot.mjs`: açık 4 hat, dönüşlerle 7 sefer. Prototip 4, üç araçla normal ve yoğun trafikte koşuldu, seferlerin hepsi bitti, normal trafikte sefer başına en çok 1, yoğun trafikte en çok 4 çarpma, kaçan durak 0. Trafik seviyesi ve araç adı verilebilir: `node tools/robot.mjs yogun servis`.
Trafik ışıkları: iki kavşakta 4'er dakika, kırmızıda geçen araç 0.
Koordinatlar: 25.366 nokta OSM'nin enlem ve boylamıyla karşılaştırıldı, en büyük fark 1,4 cm.
