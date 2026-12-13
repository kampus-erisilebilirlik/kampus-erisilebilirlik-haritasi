# Geçici saha ve yol ağı test verisi

Soğuk hava nedeniyle son haftadaki gerçek saha ölçümüne (#23, #24) kadar uygulamanın tüm özelliklerinin (harita, filtreler, bana en yakın, bina/nokta detayları, TS 9111 rampa uyarıları, sorun bildirme ve basamaksız rota) eksiksiz denenebilmesi için hazırlanmış **geçici test veri setidir**. **Gerçek saha ölçümü değildir.**

Son hafta gerçek saha verileri (`docs/saha/binalar.csv`, `scripts/seed/data/points.csv`, `docs/saha/yol-agi.geojson`) toplandığında bu test kayıtlarının yerini alır.

## İçerik

- `binalar-test.csv`: Kampüsteki **54 binanın tamamı** için kat sayısı, basamaksız giriş durumu ve Türkçe erişilebilirlik özeti (`green`, `yellow`, `red` puan dağılımı).
- `noktalar-test.csv`: 54 binaya dağılmış **182 erişilebilirlik noktası** — 5 türün tamamı (`rampa`, `asansör`, `tuvalet`, `otopark`, `otomatik kapı`), sözlü tarifler, kılavuz iz durumu ve tüm rampalarda 3'lü eğim ölçümü + yükseklik/uzunluk/genişlik/korkuluk değerleri.
- `yol-agi-test.geojson`: OpenStreetMap kampüs yollarından (© OpenStreetMap katkıcıları, ODbL) 54 binanın tamamını tek bağlı bileşende birleştiren alt ağ (234 kenar, yönsüz Türkçe adım açıklamaları ve örnek engel işaretleri).

## Canlıya aktarma (`scripts/seed/.env` gerekir)

```bash
cd scripts/seed
pnpm seed --skip-photos --buildings ../../docs/saha/test/binalar-test.csv --points ../../docs/saha/test/noktalar-test.csv
pnpm import-paths --geojson ../../docs/saha/test/yol-agi-test.geojson --buildings ../../docs/saha/test/binalar-test.csv --points ../../docs/saha/test/noktalar-test.csv
```
