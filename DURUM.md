# DURUM: proje nerede, sırada ne var

Yeni bir oturum önce bu dosyayı, sonra [BELLEK.md](BELLEK.md) dosyasını okur. Her adımda ikisi de güncellenir ve kaydedilir.

**Son güncelleme:** 1 Ocak 2027. **Sürüm:** Prototip 1. **Sıradaki aşama:** 4, trafik ve yayalar.

## Aşamalar

| # | Aşama | Durum | İçerik |
|---|---|---|---|
| 1 | Oyun dünyası | Bitti | Ceyhan haritası metreye çevrildi, yollar, köprüler, rampalar, binalar, su, ağaçlar, tren yolu, Yılankale tepesi, çarpışma, harita ekranı ve arama |
| 2 | Araç mekaniği | Bitti, ince ayar bekliyor | Motor, 5 ileri ve geri vites (otomatik veya düz), direksiyon, pedallar, el freni, kapı, sinyal, far, korna, dış ve kabin kamerası |
| 3 | Dolmuş döngüsü | Bitti, ince ayar bekliyor | 4 hat, duraklar, binen ve inen yolcu, kasa, konfor puanı, sefer sonu özeti, süreli öğrenci servisi |
| 4 | Trafik ve yayalar | Sırada | Yolları izleyen araçlar, kavşakta öncelik, park etmiş araçlar, kaldırımda yürüyen insanlar, trafik yoğunluğu ayarı |
| 5 | Ekonomi ve ilerleme | Bekliyor | Yakıt, bakım, yeni araç ve hat açma, para üstü, günlük görev |
| 6 | Hava ve saat | Bekliyor | Gece, farların yolu aydınlatması, yağmur ve çalışan silecek, aynalarda görüntü |
| 7 | Modeller ve grafik | En son | Gerçek minibüs modeli, kabin, insanlar, bina cepheleri |

## Bilinen eksikler

- Silecek ve far düğmelerinin lambası yanıyor, yağmur ve gece henüz yok (aşama 6).
- Trafik ışığı, trafik ve yürüyen yaya yok (aşama 4).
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
| `js/vehicle.js` | Araç fiziği, çizim içermez. Ayar değerleri dosyanın başında |
| `js/line.js` | Hatlar, duraklar, yolcu ve ücret kuralları, çizim içermez |
| `js/busmodel.js` | Minibüs, insan ve durakların geçici görünümü |
| `js/controls.js`, `js/hud.js`, `js/map.js`, `js/sound.js` | Girdi, gösterge paneli, harita, ses |
| `js/main.js` | Başlatma, kameralar, ekranlar, ana döngü (saniyede 60 fizik adımı) |

Veriyi yeniden üretmek: `python3 tools/build_world.py map-meters/ceyhan_meters.json data`

Hat eklemek: `js/line.js` içindeki `LINES` listesine ad ve geçilecek noktaları yaz. Yol ve duraklar kendiliğinden bulunur.

## Son test

`tools/robot.mjs`: 4 hat, dönüşlerle birlikte 7 sefer, hepsi tamamlandı, 0 çarpma, 0 kaçan durak.
Koordinatlar: 25.366 nokta OSM'nin enlem ve boylamıyla karşılaştırıldı, en büyük fark 1,4 cm.
