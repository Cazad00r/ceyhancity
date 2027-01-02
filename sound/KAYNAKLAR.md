# Ses kaynakları

Hepsi gerçek kayıttır, kesilip oyuna uygun döngüye çevrildi.

| Araç | Motor | Kapı, vites, el freni, fren, sinyal, korna |
|---|---|---|
| Servis | Gerçek Mercedes Sprinter motoru: Freesound 873236, Robo9418, CC0 | Gerçek Sprinter kapıları: 873238, Robo9418, CC0. Diğerleri aşağıdaki ortak kayıtlardan |
| Midibüs | Iveco Daily 3.0 dizel (yakın akraba): BigSoundBank 1145, 1146, 1147, CC0. Çalıştırma: Freesound 868287, CC0 | Otobüs kapısı: Freesound 534977 ve BigSoundBank 1490, CC0 |
| Dolmuş | Eski dizel minibüs, "Minibus SFX - start, idle drive, stop, engine off": Freesound 505519, Aldergrove_Studios, CC BY 4.0 | Otobüs kapısı: Freesound 520753, am7, CC0 |

Ortak kayıtlar, CC0: vites kolu Freesound 675264; el freni BigSoundBank 3509, 3510, 0657; fren Freesound 481702, 675274, 456764; sinyal Freesound 630565 ve BigSoundBank 1021; korna BigSoundBank 0258, 3594 (servis ve midibüs).

Dolmuşun yenileri (2 Ocak 2027, Patron'un işaretleri, hepsi Freesound, CC0): yüksek devir 448217 (Evilmikie, VW dizel); el freni 574251 (MWsfx); fren 803190 (letaidye); sinyal 830200 (Filmscore, Jeep); korna 379034 (13FPanska_Stewart_Gerron), `js/sound.js` içindeki `HELD` aralığında döner.

Karsan J9 ve Karsan Jest'in serbest lisanslı kaydı bulunamadı. Bulunursa aynı adla buraya konur: `<araç>-0.mp3` rölanti, `-1` orta, `-2` yüksek devir (sabit devirli döngü), sayıları `js/sound.js` başındaki `ENGINE` tablosunda.

## Ortak şehir, hava ve kasa sesleri (`ortak-*`, `tools/loops.py`)

| Ses | Kaynak |
|---|---|
| Şehir | İstanbul'da bir park: Freesound 424844, sctang, CC0 |
| Gece böcekleri | Freesound 402734, samwd, CC0 |
| Ağustos böceği | Provence: Freesound 320113, laughatlantic, CC0 |
| Yağmur | Yağmurda araç içi: Freesound 46525, stomachache, CC0 |
| Silecek | Freesound 797982, Rae_chuuu, CC0 |
| Trafik kornaları | Freesound 436589 (Julien_Matthey, Mini) ve 457425 (boedie, Alfa Romeo), CC0 |
| Lastik | Asfaltta lastik: Freesound 104026, RutgerMuller, CC0 |
| Çarpma | Freesound 237375, squareal, CC0 |
| Bozuk para, avuç, kâğıt para | Freesound 419469 (14G_Panska_Vagnerova_Adela), 558991 (Gerent), 461890 (15FPanska_KristynaHaupt), CC0 |

## Yedek seçenekler (`yapitlar/ses/secenek/`, yalnız ses sayfasında)

Kesim satırları `tools/loops.py` içinde `+` ile başlar, Freesound numarası orada yazar. Hepsi CC0, yalnız `ortak-silecek-b` (863187, alexarje) ve `ortak-yagmur-b` (829349, newlocknew) CC BY 4.0. Patron bir seçeneğe "İyi" derse o satırdaki `+ad-b` ile oyundaki ad yer değiştirir.
