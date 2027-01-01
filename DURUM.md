# DURUM: proje nerede, sırada ne var

Yeni bir oturum önce bu dosyayı, sonra [BELLEK.md](BELLEK.md) dosyasını okur. Her adımda ikisi de güncellenir ve kaydedilir.

**Son güncelleme:** 1 Ocak 2027. **Sürüm:** Prototip 3. **Sıradaki iş:** Cumhuriyet ve Namık Kemal mahallelerinin ayrıntıları (fotoğraf veya Mapillary örneği bekleniyor), sonra aşama 6.

**Açık mahalleler:** Cumhuriyet, Namık Kemal (2,4 km²). Diğerleri kapalı, "Geliştiriliyor".

## Aşamalar

| # | Aşama | Durum | İçerik |
|---|---|---|---|
| 1 | Oyun dünyası | Bitti | Ceyhan haritası metreye çevrildi, yollar, köprüler, rampalar, binalar, su, ağaçlar, tren yolu, Yılankale tepesi, çarpışma, harita ekranı ve arama |
| 2 | Araç mekaniği | Bitti, ince ayar bekliyor | Motor, 5 ileri ve geri vites (otomatik veya düz), direksiyon, pedallar, el freni, kapı, sinyal, far, korna, dış ve kabin kamerası |
| 3 | Dolmuş döngüsü | Bitti, ince ayar bekliyor | 4 hat, duraklar, binen ve inen yolcu, kasa, konfor puanı, sefer sonu özeti, süreli öğrenci servisi |
| 4 | Trafik ve yayalar | Bitti, ince ayar bekliyor | Yolları izleyen araçlar, kavşakta öncelik, park etmiş araçlar, kaldırımda yürüyen insanlar, trafik yoğunluğu ayarı |
| 4b | Mahalle sistemi | Bitti | Açık alan, çevresinde şantiye çiti, yollarda tabela, haritada gri kapalı bölge, mahalleye göre hatlar |
| 5 | Ekonomi ve ilerleme | Bitti, fiyatlar ince ayar bekliyor | Yakıt, aşınma, tamir, garajda 3 geliştirme, günün görevi. Yakıt bitince araç 18 km/sa ile gider, yolda kalmaz. Para üstü ve yeni araç henüz yok, yeni hatlar mahalle açıldıkça gelir |
| 6 | Hava ve saat | Bekliyor | Gece, farların yolu aydınlatması, yağmur ve çalışan silecek, aynalarda görüntü |
| 7 | Modeller ve grafik | En son | Gerçek minibüs modeli, kabin, insanlar, bina cepheleri |

## Bilinen eksikler

- Silecek ve far düğmelerinin lambası yanıyor, yağmur ve gece henüz yok (aşama 6).
- Trafik ışığı yok.
- Yaya geçitleri, park etmiş araçlar ve trafik haritada yok, oyun için üretildi.
- Namık Kemal sınırının yalnız kuzeydoğu kenarı OSM'de var. Kuzeyde demiryolu, batıda Uğur Mumcu Bulvarı, güneyde kanal kabul edildi, 1 Ocak 2027'de onaylandı.
- İki mahallede sokakların çoğunun adı OSM'de yok, bazı duraklar bu yüzden numaralı (Namık Kemal 2 gibi).
- Ova düz kabul edildi. Yalnız Yılankale ve Ada Tepesi yükseltili, çünkü haritada yükseklik verisi yok.
- OSM'de 531 bina var. Diğer 25.880 ev gerçek sokaklar boyunca üretilmiş tahmindir.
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
| `js/busmodel.js` | Minibüs, insan ve durakların geçici görünümü |
| `js/controls.js`, `js/hud.js`, `js/map.js`, `js/sound.js` | Girdi, gösterge paneli, harita, ses |
| `js/main.js` | Başlatma, kameralar, ekranlar, ana döngü (fizik adımı en çok 1/60 saniye, çözünürlük hıza göre ayarlanır) |

Veriyi yeniden üretmek: `python3 tools/build_world.py map-meters/ceyhan_meters.json data`

Mahalle açmak: adını `tools/zones.json` içindeki `open` listesine ekle, `python3 tools/zones.py` çalıştır, sonra `js/line.js` içine o mahalleden geçen hat yaz. Çit, tabela, harita, trafik ve ayrıntılar kendiliğinden genişler.

Hat eklemek: `js/line.js` içindeki `LINES` listesine ad ve geçilecek noktaları yaz. Yol ve duraklar kendiliğinden bulunur.

## Son test

`tools/robot.mjs`: açık 4 hat, dönüşlerle 7 sefer. Yoğun trafikte iki kez koşuldu, 14 seferin hepsi bitti, sefer başına 0 veya 1 çarpma, kaçan durak 0. `yok`, `az`, `normal`, `yogun` seçeneği verilebilir.
Koordinatlar: 25.366 nokta OSM'nin enlem ve boylamıyla karşılaştırıldı, en büyük fark 1,4 cm.
