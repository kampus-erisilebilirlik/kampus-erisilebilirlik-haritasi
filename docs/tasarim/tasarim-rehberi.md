# Tasarım Rehberi

Issue #11. Ekran tasarımları ayrı bir tasarım aracında değil, doğrudan bu repoda tutulur:
- Kodda olan ekranların tasarımı kodun kendisidir. Bu belge kurallarını ve yerleşimini anlatır.
- Henüz kodlanmamış ekranların taslakları [`ekranlar/`](ekranlar) klasöründe SVG olarak durur.

Kaynaklar:
- Değerlerin tek kaynağı [`app/src/theme/tokens.ts`](../../app/src/theme/tokens.ts). Bir değer değişecekse önce orada değişir, sonra bu belge ve taslaklar güncellenir.
- [`tokens.test.ts`](../../app/src/theme/tokens.test.ts) yeni renklerin kontrastını CI'da denetler: metin ≥4.5:1, kenarlık ≥3:1.
- Erişilebilirlik kuralları ve test protokolü: [`docs/erisilebilirlik/denetim.md`](../erisilebilirlik/denetim.md).

## Temel kurallar

Kurallar teklif formunun "Kullanıcıya uygunluk" bölümünden gelir.

- Dokunulabilir her öğe en az **48 × 48 dp** (`minTouchSize`).
- Bilgi **yalnızca renkle verilmez**: puan, durum ve seçim her zaman simge şekli veya metinle de belli olur.
- **Sade Türkçe.** Düğme metni eylemi söyler ("Yol tarifi al", "Detayı aç"), "Tamam" gibi belirsiz metin kullanılmaz.
- Ana işlevlere sekme dahil **en fazla iki dokunuşla** ulaşılır.
- Telefonun yazı boyutu ayarı uygulamayı büyütür. Metin kutuları sabit yükseklikte çizilmez. Her taslakta ekranın **%200 yazıda** nasıl davrandığı yazılır.
- Her ekranın **normal** ve **yüksek kontrast** varyantı vardır.
- Ekran yönü kilitli değildir: yatayda da kullanılabilmeli (telefon tekerlekli sandalyeye sabitlenmiş olabilir).
- Üyelik yoktur; yönetici girişi dışında hiçbir ekranda hesap istenmez.

## Renk tokenları

| Token | Normal | Yüksek kontrast | Kullanım |
|---|---|---|---|
| `background` | #FFFFFF | #000000 | Kart ve üst/alt çubuk zemini |
| `surface` | #F3F5F8 | #121212 | Sayfa zemini, çip/satır iç kutusu |
| `text` | #1A1C1E | #FFFFFF | Ana metin |
| `textMuted` | #4A5058 | #E0E0E0 | İkincil metin |
| `primary` | #0B57D0 | #FFD60A | Birincil düğme, bağlantı, seçili öğe |
| `primarySoft` | #E8F0FE | #262000 | Simge rozeti ve seçili satır vurgusu |
| `onPrimary` | #FFFFFF | #000000 | Birincil düğme üstündeki metin |
| `border` | #80868F | #FFFFFF | Etkileşimli kenarlık (düğme, çip, anahtar izi) |
| `divider` | #DDE3EA | #FFFFFF | Dekoratif kart ve satır ayırıcı çizgisi |
| `focus` | #0B57D0 | #FFD60A | Klavye odağı: odaktaki öğenin 3px çerçevesi (`AppPressable`) |
| `status.working` / `score.green` | #1B6E33 | #5CE08A | Çalışıyor / erişilebilir |
| `status.broken` / `score.red` | #B3261E | #FF8A80 | Arızalı / erişilebilir değil |
| `status.unknown` / `score.unknown` | #4A5058 | #E0E0E0 | Durumu bilinmiyor / henüz ölçülmedi (bilerek renksiz gri) |
| `score.yellow` | #8A5300 | #FFD60A | Kısmen erişilebilir |

Kontrast oranları için bkz. `denetim.md`.

## Yazı ve ölçüler

| Rol (`AppText variant`) | Boyut / satır (sp) | Kalınlık | Kullanım | Ekran okuyucu |
|---|---|---|---|---|
| `title` | 22 / 30 | 700 | Ekran ve büyük bölüm başlığı | başlık |
| `heading` | 18 / 26 | 600 | Bölüm başlığı, kart başlığı | başlık |
| `body` | 16 / 24 | 400 | Gövde metni | — |
| `label` | 14 / 20 | 600 | Rozet, düğme, kısa etiket | — |

- **Boşluklar:** 4 / 8 / 16 / 24 / 32 dp (`xs` … `xl`).
- **Köşe yarıçapı:** 8 dp (`sm`), 14 dp (`md`), 20 dp (`lg` kartlar), 999 dp (`pill` rozet/çip).
- **Taslak çerçevesi:** 360 × 800 dp (Android).

## Simgeler

Tür simgeleri Material Community Icons'tan, arayüz, durum ve puan simgeleri Ionicons'tan (`@expo/vector-icons`). Kaynak: `app/src/lib/icons.ts`.

| Anlam | Simge |
|---|---|
| Rampa / asansör / engelli tuvaleti / engelli otoparkı / otomatik kapı | `slope-uphill` / `elevator-passenger` / `toilet` / `parking` / `door-sliding` |
| Bina | `office-building` |
| Çalışıyor / arızalı / bilinmiyor | `checkmark-circle` / `close-circle` / `help-circle` |
| Puan yeşil / sarı / kırmızı / henüz ölçülmedi | `checkmark-circle` / `alert-circle` / `close-circle` / `help-circle` |
| TS 9111 uygun / uygun değil | `checkmark-circle` / `warning` |

## Bileşenler

| Bileşen | Görünüm | Not |
|---|---|---|
| `AppButton` | Birincil (dolu `primary`) ve ikincil (çerçeveli). En az 48dp, köşe 12. | Basılıyken %80, devre dışıyken %50 opaklık |
| `AppPressable` | Dokunulabilir her öğenin temeli (`AppButton`, çip, satır, kart düğmeleri). Odaktayken 3px `focus` çerçevesi. | Yeni dokunulabilir öğe `Pressable` yerine bununla yazılır |
| `StatusBadge` / `ScoreBadge` | Renkli çerçeve + simge + metin | Tek parça okunur: "Durum: Çalışıyor" |
| `FilterBar` | Üstte isteğe bağlı `SearchBar`, altında yatay kayan çipler: favori varsa "Favorilerim", türler, "Sadece çalışanlar", filtre etkinse "Temizle" (yüksekliği 48dp, tam yuvarlak). Seçili çip dolu ve onay işaretli. Altında sonuç sayısı. | Onay kutusu; sonuç duyurulur |
| `SearchBar` | Kalıcı "Ara:" etiketi, büyüteç simgesi, metin alanı ve doluysa 48dp "Aramayı temizle" düğmesi | Türkçe harf duyarlı arama |
| `FavoriteButton` | 48×48 dp yıldız düğmesi (dolu/boş şekil + `primarySoft` vurgu) | Yalnızca cihazda saklanır, duyurulur |
| `MapControls` / `MapLegendModal` | Harita sağ kenarında 48dp yüzen düğmeler: Konumuma odakla, Tüm kampüs, Basamaksız yol çizgileri ve Harita rehberi | Araç çubuğu + erişilebilir modal |
| `PointRow` | `surface` kart: tür simgesi, ad, tür · bina · kat, durum rozeti, sağda ok | Bağlantı; "tür, ad, bina, kat, durum" |
| `ScoreExplanation` | Açılır-kapanır "Puan nasıl belirlenir?"; bu binanın puanı işaretli | Düğme, açık/kapalı durumu okunur |
| `SelectionCard` | Haritanın altında kart: başlık + favori yıldızı + kapat düğmesi, küçük fotoğraf/tarif önizlemesi, eylemler (bina için de "Basamaksız rota"). En fazla %68 yükseklik, içerik kayar, sürükleme gerektirmez. | Seçim duyurulur |
| `InfoRow` | Üstte küçük etiket, altta değer, alt çizgi | "Etiket: değer" |
| `Ts9111Notice` | 2px çerçeveli kutu, simge, başlık ve "ön tespit" uyarısı | — |
| `SyncStatus` | Yükleniyor / çevrimdışı metni, "Tekrar dene" | Canlı bölge |
| Harita işareti | Nokta: 36dp daire, tür simgesi, çerçeve durum renginde, arızada köşe simgesi. Bina: 42dp kare, puan renginde çerçeve ve köşe simgesi. Seçili: 4px `primary` çerçeve. | Başlığı TalkBack okur |

## Ekranlar

Sıra, ekran okuyucunun okuma sırasıdır; taslaklar da yukarıdan aşağı bu sırada çizilir. Veri gösteren her ekranın yükleniyor, çevrimdışı (önbellekten), boş ve hata durumları vardır.

### Ortak durumlar

| Durum | Görünüm | Kaynak |
|---|---|---|
| İlk açılış / yükleniyor | Önbellek yoksa "Veriler güncelleniyor…"; önbellek varsa kayıtlı veri hemen gösterilir, yenileme arkada sürer | `SyncStatus` (#13) |
| İnternet yok | Önbellek varsa "Bağlantı kurulamadı. … tarihli kayıtlı veriler gösteriliyor."; yoksa "Bağlantı kurulamadı ve kayıtlı veri yok. İnternet bağlantınızı kontrol edin." Altında "Tekrar dene" | `SyncStatus` (#13) |
| Konum izni yok / konum alınamadı | Harita ("Bana en yakın"): konumun neden gerektiği ve sunucuya gönderilmediği; "Ayarları aç" ve "Listeden bina seçerek devam et". Konum alınamazsa "Tekrar dene". Liste: bina adına göre sıralı kalır; "Konum izni verilmediği için liste bina adına göre sıralı." ya da "Konumunuz alınamadı…" yazılır ve duyurulur | `NearestPanel`, Liste (#17) |
| Boş sonuç | "Bu filtreye uygun nokta yok." ve "Filtreleri temizle" | Liste (#16) |
| Bulunamadı | "Bina bulunamadı" ve "Haritaya dön"; "Nokta bulunamadı. Silinmiş olabilir." | Detay ekranları (#15) |

Bu durumlar uyarı rengiyle değil, metin ve düğmeyle anlatılır; canlı bölge olarak duyurulur.

### Kodda olanlar

| Ekran | Route | Issue | Yerleşim |
|---|---|---|---|
| Harita | `(tabs)/index` | #14, #16, #17, #42 | Arama kutusu (anlık bina/nokta önerileri) + filtre çipleri + sonuç satırında "Bana en yakın" düğmesi → harita (yakınlaşınca bina etiketleri, isteğe bağlı basamaksız yol ağı çizgileri ve sağda Konumum / Tüm kampüs / Yol ağı / Harita rehberi düğmeleri) → alt katmanda tek aktif kart (`NearestPanel` veya `SelectionCard`) |
| Liste | `(tabs)/liste` | #14, #16, #17, #42 | Arama + filtre → `Noktalar | Binalar | Favoriler` görünüm seçicisi + sıralama kartı → Binalar sekmesinde puan filtresi ve daraltılabilir bina özet kartları; Noktalar sekmesinde bina gruplu / mesafe sıralı noktalar; Favoriler sekmesinde yerel yıldızlı bina ve noktalar |
| Nokta detayı | `nokta/[id]` | #15, #42 | Fotoğraf → tür, ad, favori yıldızı, bina bağlantısı, kat → durum + son güncelleme → rampa ölçümleri + TS 9111 uyarısı → sözlü tarif → kılavuz iz → eylemler (basamaksız rota #25, kampüs haritasında göster, Google Haritalar #17, "Sorun bildir" #26) |
| Sorun bildir | `bildir/[pointId]` | #26 | Başlık "Sorun bildir: {nokta}" → "Ne oldu?" radyo grubu (Çalışmıyor / arızalı · Çalışıyor ya da Tekrar çalışıyor · Bilgi yanlış) → açıklama + "0 / 500" sayacı + kişisel bilgi uyarısı → (hata kutusu) → Gönder / Tekrar dene → anonimlik notu. Başarıda sonuç kutusu + "Noktaya dön". Nokta detayındaki "Sorun bildir" ile açılır, ön seçim "arızalı"; arızalı noktadaki "Bu nokta düzeldi mi? Bildirin" ile "çalışıyor". "Bilgi yanlış"ta açıklama zorunlu |
| Basamaksız rota | `rota/[pointId]`, `rota/bina/[slug]` | #25, #42 | Nokta ve bina kartlarındaki "Basamaksız rota" ile açılır. Hedef nokta/bina adı → "Basamaksız rota · 320 metre" + başlangıç → harita → "Adımlar" → aranabilir başlangıç binası seçici ("Başlangıcı değiştir") → "Google Haritalar'da yol tarifi al" |
| Bina sayfası (QR hedefi) | `bina/[slug]` | #15, #42 | Başlık + favori yıldızı → büyük puan → özet → "Puan nasıl belirlenir?" → basamaksız rota + kampüs haritasında göster + Google Haritalar → türe göre sayılar → türe göre gruplu liste |
| Bilgi | `(tabs)/bilgi` | #19 | Birim (ara, e-posta, haritada göster) → hizmetler → haklar → uygulama hakkında → gizlilik özeti → Görünüm (yüksek kontrast, basamaksız yolları göster) → sürüm |
| KVKK aydınlatma metni | `kvkk` | #19 | Başlıklı bölümler |
| Eğim ölçer (ekip) | `olcum` | #22 | Alper/Sadık'ın ekranı; aynı bileşenler kullanılır |

Bu ekranların varyantları uygulamanın içinde:
- **Yüksek kontrast:** Bilgi → Görünüm.
- **%200 yazı:** Android'in yazı boyutu ayarı.
- **Yatay ekran:** telefonu çevirmek.

Cihazda [`denetim.md`](../erisilebilirlik/denetim.md)'deki protokolle kontrol edilirler (#18).

### Tasarlanacaklar

Taslaklar [`ekranlar/`](ekranlar) klasöründe SVG olarak durur; tarayıcıda açılır ve katmanları adlandırılmıştır.
- Her ekranın normal tema ve yüksek kontrast (`-yuksek-kontrast.svg`) dosyası vardır.
- Yüksek kontrast dosyasında renkler yukarıdaki tablodaki karşılıklarıyla değiştirilir. Harita alanı `lib/mapStyle.ts`'teki koyu stile uyar: siyah zemin, beyaz kenarlı binalar.
- %200 yazıdaki davranış her ekranın altında yazılıdır.

**Yönetici girişi ve paneli (#5):** [`ekranlar/yonetici.svg`](ekranlar/yonetici.svg), [yüksek kontrast](ekranlar/yonetici-yuksek-kontrast.svg)
- Giriş ekranı (`admin/giris`): e-posta, şifre, "Giriş yap". Normal kullanıcıya görünmez; Bilgi sekmesinin en altındaki sürüm satırına 3 saniye içinde 5 dokunuşla (#19) ya da `kampuserisim://admin` bağlantısıyla açılır.
- Panelde üç sekme var: **Bildirimler** (bekleyenler; nokta, bildirilen durum, açıklama, tarih; "Onayla" / "Reddet"), **Noktalar** (durumu elle değiştir) ve **Kullanım** (günlük açılış sayıları).
- Onaylanmayan bildirim nokta durumunu değiştirmez; onay penceresi bunu açıkça söyler.
- **%200 yazıda:** sekmeler yan yana sığmazsa alt alta dizilir. Bildirim kartında "Onayla" ve "Reddet" alt alta geçer. Kart metni kesilmez, liste kayar.

## Tasarım nasıl değişir

1. Renk, yazı veya ölçü değişikliği önce `tokens.ts`'te yapılır. `tokens.test.ts` kontrastı denetler; geçmeyen renk birleşmez.
2. Aynı PR'da bu belge ve etkilenen taslaklar güncellenir. Yüksek kontrast taslağı da normal taslakla birlikte değişir.
3. Ekip onayı PR incelemesiyle verilir.
4. Bir taslak ekran kodlanınca "Kodda olanlar" tablosuna taşınır ve SVG dosyaları silinir. Bundan sonra tasarımın kaynağı koddur.
5. Kullanıcı testinin (#7) bulguları da aynı yoldan işlenir.

**Prototip:** Kodda olan akışlar (harita → nokta → bina, filtre, "Bana en yakın", sorun bildir, basamaksız rota) preview APK'da denenir; kullanıcı testi (#7) bu sürümle yapılır.
