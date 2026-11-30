# Test yol ağı (geçici)

Saha kaydı (#24) yapılana kadar rota ekranını (#25) denemek için. **Gerçek ölçüm değildir**; sahadan gelen `docs/saha/yol-agi.geojson` içe aktarılınca `replace_path_graph` bu ağı tamamen siler.

- `yol-agi-test.geojson`: OpenStreetMap'teki kampüs yollarından (© OpenStreetMap katkıcıları, ODbL) 8 binayı bağlayan alt ağ: Teknoloji, Kütüphane, Yemekhane, Rektörlük, İİBF, Hukuk, Fen-Edebiyat, Sakıp Sabancı Bilgisayar Merkezi. Her bina çifti arasındaki en kısa yolların birleşimi, yani alternatif yollar da var. 29 kenar, yaklaşık 4 km.
  - Yollar kaldırımlı ve basamaksız **varsayıldı**. Gerçekte kaldırım rampası, eşik ya da eğim yüzünden geçilemeyen yerler olabilir.
  - Rampa noktalarına ve bina girişlerine giden son parçalar düz çizgi; gerçek giriş yolunu izlemez.
  - `note` metinleri cadde adından ve en yakın binadan üretildi ("Kazım Karabekir Caddesi kaldırımı, Merkez Yemekhane yakını").
- `binalar-test.csv`: bu 8 binanın giriş koordinatı (rampası olan binada rampa noktası). `docs/saha/binalar.csv` saha verisiyle dolunca gereksiz.

İçe aktarma (service_role anahtarı `scripts/seed/.env`'de):

```bash
cd scripts/seed
pnpm import-paths --dry-run --geojson ../../docs/saha/test/yol-agi-test.geojson --buildings ../../docs/saha/test/binalar-test.csv
pnpm import-paths --geojson ../../docs/saha/test/yol-agi-test.geojson --buildings ../../docs/saha/test/binalar-test.csv
```
