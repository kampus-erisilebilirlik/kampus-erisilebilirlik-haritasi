# QR kodları ve bina etiketleri (#28)

Canlı veritabanından (yalnızca okuma, anon anahtar) her bina için QR kodu ve basılacak A5 etiketi üretir.

```sh
cd scripts/qr
cp .env.example .env        # SUPABASE_URL ve SUPABASE_ANON_KEY (app/.env.local'deki EXPO_PUBLIC_* değerleri)
pnpm install
pnpm generate                          # puanı olan tüm binalar
pnpm generate --slugs teknoloji-fakultesi,milli-teknoloji-atolyesi
pnpm generate --all                    # "Henüz ölçülmedi" olanlar dahil
```

Çıktı `docs/qr/`:

- `<slug>.svg`: QR kodu. Adres `https://kampus-erisilebilirlik.github.io/kampus-erisilebilirlik-haritasi/b/?s=<slug>&q=1`, hata düzeltme seviyesi H (%30).
- `etiketler.html`: her bina ayrı A5 sayfa. Chrome'da açın → **Yazdır** → Hedef: PDF olarak kaydet, Kağıt: A5, Kenar boşlukları: Yok, Arka plan grafikleri: açık.

Etiket içeriği: bina adı (48 pt), puan (renk + ikon + metin), rampa / asansör / engelli tuvaleti / otomatik kapı satırları (24 pt, olmayan "yok" diye yazılır), 44 mm QR, elle yazılabilir adres, birim iletişimi. Yazı tipi Atkinson Hyperlegible (internet yoksa Arial).

## Basmadan önce

- [ ] QR adresi ekipçe kesinleşti (basıldıktan sonra değişmez)
- [ ] Etiketteki bilgiler gerçek saha ölçümünden (#23); "Henüz ölçülmedi" binanın etiketi basılmaz (script uyarır)
- [ ] Her QR 3 farklı telefonla okutulup doğru bina sayfasını açıyor
- [ ] Asma izni (#2)
