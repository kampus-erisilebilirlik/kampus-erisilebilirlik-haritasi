# TalkBack ve WCAG 2.1 Denetimi

Issue #18. Hedef: WCAG 2.1 AA.

- Bölüm 1, ekran × kriter tablosudur: her ekranın hangi ölçütte denetlendiğini gösterir.
- Bölüm 2, kodda uygulananları WCAG maddelerine göre listeler.
- Bölüm 3, kod denetiminde bulunan sorunlardır.
- Bölüm 4, Android cihazda yapılacak testlerin protokolüdür; bulgular bölüm 5'e işlenir. Sonuçlar sonuç raporuna (#9) eklenir.

Harita ve liste (#14), nokta ve bina detayı (#15), filtre (#16), "en yakın" (#17), bilgi ekranı (#19), sorun bildir (#26), basamaksız rota (#25) ve yönetici (#5) kodda. 14 Aralık'ta gelen açılış rehberi, harita araması ve hızlı erişim, favoriler, harita rehberi, canlı rota takibi ve haritadan konum seçme de tabloya eklendi (K10-K18). Yeni ekran ekleyenler bölüm 2'deki kurallara uyar ve bölüm 4'teki testleri kendi ekranları için tekrarlar.

## 1. Ekran × kriter tablosu

✓ = kod denetiminde uygun, — = ekranda bu ölçüt yok. Cihaz sütunu bölüm 4'teki testlerle (#42) doldurulur.

| Ekran | Etiket ve rol | Durum (`checked`, `busy`…) | Odak sırası | Duyurular | Renge bağımlılık yok | Dokunma alanı ≥48dp | Büyük yazı / yatay | Cihaz (TalkBack + Scanner) |
|---|---|---|---|---|---|---|---|---|
| Harita | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | Bekliyor |
| Liste | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | Bekliyor |
| Nokta detayı | ✓ | — | ✓ | — | ✓ | ✓ | ✓ | Bekliyor |
| Bina detayı | ✓ | ✓ | ✓ | — | ✓ | ✓ | ✓ | Bekliyor |
| Bilgi / KVKK | ✓ | ✓ | ✓ | — | ✓ | ✓ (K10) | ✓ (K17) | Bekliyor |
| Eğim ölçer (ekip) | ✓ (K7, K8) | ✓ (K7) | ✓ | ✓ | ✓ | ✓ | ✓ | Bekliyor |
| Sorun bildir | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | Bekliyor |
| Basamaksız rota | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | Bekliyor |
| Yönetici | ✓ (K18) | ✓ | ✓ | ✓ | ✓ | ✓ (K10) | ✓ | Bekliyor |
| Açılış rehberi ve profil seçimi | ✓ (K15) | ✓ | ✓ | ✓ (K15) | ✓ | ✓ (K10) | ✓ | Bekliyor |
| Harita araması ve hızlı erişim | ✓ | — | ✓ | ✓ (K13) | ✓ | ✓ (K10) | ✓ | Bekliyor |
| Harita kontrolleri ve rehberi | ✓ (K14, K16) | ✓ | ✓ | ✓ | ✓ | ✓ (K10) | ✓ | Bekliyor |
| Favoriler | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | Bekliyor |
| Canlı rota takibi ve önizleme | ✓ (K14) | ✓ (K12) | ✓ | ✓ (K11) | ✓ (K12) | ✓ | ✓ | Bekliyor |
| Haritadan konum seçme | ✓ (K14, K16) | ✓ | ✓ | — | ✓ | ✓ (K10) | ✓ | Bekliyor |

Jest'te ekran okuyucu sorgularıyla (`getByRole`, `getByLabelText`) yazılmış erişilebilirlik testleri:

- Nokta ve bina detayı, basamaksız rota: `screens.test.tsx`
- Filtre: `FilterBar.test.tsx`
- Bilgi ekranı: `InfoSections.test.tsx`
- Puan ve durum rozetleri
- Sorun bildir: `ReportForm.test.tsx`, `screens.test.tsx`
- Açılış rehberi: `OnboardingModal.test.tsx` (adım duyurusu, profil grubu, "Atla" alanı)
- Harita kontrolleri: `MapControls.test.tsx` (anahtar adı ve durumu, 48dp)
- Arama sonucu ve adım duyuruları: `useResultAnnouncement.test.ts`, `a11y.test.ts`

## 2. Kodda uygulananlar

| WCAG 2.1 | Uygulama | Nerede |
|---|---|---|
| 1.1.1 Metin dışı içerik | Nokta fotoğrafları açıklamalı ve odaklanabilir ("Fotoğraf: Rampa, Ana giriş rampası, Teknoloji Fakültesi"). Süs simgeleri erişilebilirlik ağacından gizli. Haritanın etiketi ve ipucu var; işaretler "tür, ad, bina, kat, durum" olarak okunur. | `PointPhoto`, `CampusMap`, rozetler |
| 1.3.1 Bilgi ve ilişkiler | Başlıklar `header` rolünde. Filtre çipleri `checkbox`, gezinen satırlar ve iletişim satırları `link`, açılır bölüm `button` + `expanded` rolünde. Tek seçimli gruplar (`radiogroup`) adlı. Canlı rotada geçilen ve şu anki adım metinle okunur ("…, şu anki adım"). | `AppText`, `FilterBar`, `PointRow`, `InfoSections`, `ScoreExplanation`, `ChoiceGroup`, `OnboardingModal`, `RouteView` |
| 1.3.2 Anlamlı sıra | Ekranlar yukarıdan aşağıya doğal sırada. Nokta detayında sıra: başlık → durum → uyarı → tarif. Harita kartı haritadan sonra gelir. | tüm ekranlar |
| 1.3.4 Yönlendirme | Ekran yönü kilitli değil (`orientation: default`). Telefon tekerlekli sandalyeye yatay sabitlenmiş olabilir. | `app.json` |
| 1.4.1 Rengin kullanımı | Puan ve durum hem simge şekliyle hem metinle verilir. Ölçülmemiş binaya renk verilmez ("Henüz ölçülmedi" + soru işareti). Seçili filtre çipinde onay işareti, arızalı işarette ek simge var. | `ScoreBadge`, `StatusBadge`, `FilterBar`, `CampusMap` |
| 1.4.3 Kontrast (asgari) | Metin renkleri her iki temada ≥4.5:1 (tablo aşağıda). `tokens.test.ts` her CI çalışmasında denetler. Android'de yüksek kontrast modunda harita altlığı da koyu, yüksek kontrastlı stile geçer. | `theme/tokens.ts`, `lib/mapStyle.ts` |
| 1.4.4 Metni yeniden boyutlandırma | `allowFontScaling` kapatılmadı, sabit yükseklik yerine `minHeight` kullanıldı. Uzun içerikler kaydırılabilir. Harita kartı en fazla ekranın %75'i kadar uzar, fazlası kayar. | `AppText`, `SelectionCard` |
| 1.4.10 Yeniden akış | Yatay ekranda ve büyük yazıda içerik kaydırılabilir. İki boyutlu kaydırma yalnızca haritada var. | tüm ekranlar |
| 1.4.11 Metin dışı kontrast | Kenarlık (anahtarın kapalı izi, çip ve düğme sınırı) ≥3:1. İşaret çerçeveleri durum/puan renginde. | `theme/tokens.ts` |
| 2.4.6 Başlıklar ve etiketler | Her ekranın başlığı var. Düğmeler eylemi söyler ("Kartı kapat", "Filtreleri temizle"). Liste başlıklarındaki "Bina sayfasını aç" düğmeleri bina adıyla ayrışır. | tüm ekranlar |
| 2.4.7 Odak görünür | Harici klavye veya D-pad ile odaklanan öğe 3px `focus` renginde çerçeve alır; çerçeve yerleşimi kaydırmaz, dokunmatik kullanımda çıkmaz. | `AppPressable` (tüm düğme, çip ve satırlar) |
| 2.5.3 Etikette ad | Ekran okuyucu adı görünen metni içerir ("Teknoloji Fakültesi: Bina sayfasını aç"). | `liste.tsx` |
| 2.5.5 Hedef boyutu | Dokunulabilir her öğe en az 48dp (`minTouchSize`). Görsel olarak küçük durması gereken öğede iç boşluk küçültülür, `minTouchSize`'tan pay düşülmez. | `AppButton`, `FilterBar`, `SelectionCard`, `InfoSections`, `MapControls`, `SearchBar` |
| 3.1.1 Sayfanın dili | Metinler Türkçe ve sade; kısaltmalar açıklanır ("TS 9111 (Türk erişilebilirlik standardı)"). | tüm ekranlar |
| 4.1.2 Ad, rol, değer | Filtre çipleri ve eğim ölçerin korkuluk seçimi `checked` durumunu verir. Ayar anahtarı etiketli. Liste satırı "tür, ad, bina, kat, durum" olarak tek parça okunur; bilgi satırları "etiket: değer" olarak okunur. | `FilterBar`, `olcum.tsx`, `bilgi.tsx`, `PointRow`, `InfoRow` |
| 4.1.3 Durum mesajları | Veri yükleme ve çevrimdışı durumu, filtre sonucu ("2 nokta gösteriliyor"), arama sonucu ("3 sonuç bulundu", yazma durunca bir kez), harita seçimi, eğim ölçer mesajları, canlı rotada adım geçişi, rotadan çıkma ve varış ekran okuyucuya duyurulur. | `SyncStatus`, `FilterBar`, `useResultAnnouncement`, `SelectionCard`, `olcum.tsx`, `RouteView` |

### Kontrast oranları

Oranlar WCAG göreli parlaklık formülüyle hesaplandı; aynı hesap `app/src/theme/tokens.test.ts` içinde. Zemin `background` / `surface`. Değerler 14 Aralık'taki tema yenilemesinden (#68) sonraki renklerdir.

| Öğe | Açık tema | Koyu tema | Yüksek kontrast |
|---|---|---|---|
| Ana metin | #131B22 — 17,4 / 16,1 | #F1F5F9 — 15,4 / 17,0 | #FFFFFF — 21,0 / 18,7 |
| İkincil metin, "henüz ölçülmedi" puanı | #4B5866 — 7,3 / 6,7 | #9FB0C2 — 7,6 / 8,4 | #E0E0E0 — 15,9 / 14,2 |
| Birincil renk (düğme, bağlantı) | #0E5A6D — 7,8 / 7,2 | #5CC8DC — 8,6 / 9,6 | #FFD60A — 14,9 / 13,3 |
| Birincil düğme metni | #FFFFFF / #0E5A6D — 7,8 | #081C22 / #5CC8DC — 9,0 | #000000 / #FFD60A — 14,9 |
| Çalışıyor / yeşil puan | #146C3A — 6,5 / 6,0 | #5EDB96 — 9,7 / 10,7 | #5CE08A — 12,5 / 11,1 |
| Arızalı / kırmızı puan | #B42318 — 6,6 / 6,1 | #FF8E85 — 7,6 / 8,4 | #FF8A80 — 9,2 / 8,2 |
| Sarı puan | #8A4B00 — 6,8 / 6,3 | #F7C948 — 10,7 / 11,9 | #FFD60A — 14,9 / 13,3 |
| Canlı rota kartı metni (varış yeşil / rotadan çıkma kırmızı zemin) | 6,5 / 6,6 | 10,0 / 7,9 | 12,5 / 9,2 |
| Kenarlık (metin dışı, ≥3) | #7B8794 — 3,7 / 3,4 | #6C7E90 — 4,0 / 4,5 | #FFFFFF — 21,0 / 18,7 |

## 3. Kod denetimi bulguları

| # | Bulgu | WCAG | Durum |
|---|---|---|---|
| K1 | Normal temada kenarlık #C4C7CC zeminde 1.7:1'di; ayarlar anahtarının kapalı izi ve filtre çiplerinin sınırı seçilemiyordu. | 1.4.11 | Düzeltildi: #80868F (3.7:1), `tokens.test.ts` ile CI'da denetleniyor. |
| K2 | Ekran yönü dikeye kilitliydi. | 1.3.4 | Düzeltildi: `orientation: default`. |
| K3 | Android'de react-native-maps işaretin `accessibilityLabel`'ını TalkBack'e iletmiyor; işaretler adsız okunuyordu. | 1.1.1, 4.1.2 | Düzeltildi (#49): işaretlere `title`/`description` verildi. Cihazda senaryo 5 ile doğrulanacak. |
| K4 | Harita kartı büyük yazıda veya yatay ekranda haritadan taşabiliyordu. | 1.4.4, 1.4.10 | Düzeltildi: kart en fazla %75 yükseklikte, içerik kayar. |
| K5 | Bilgi sekmesinde "Yüksek kontrast" hem metin hem anahtar olarak iki kez okunuyordu. | 4.1.2 | Düzeltildi: görünen metin ekran okuyucudan gizlendi. |
| K6 | Harici klavye veya Switch Access'te uygulamanın çizdiği bir odak göstergesi yok (`theme.focus` kullanılmıyor); TalkBack kendi çerçevesini çizer. | 2.4.7 | Düzeltildi: tüm dokunulabilir öğeler `AppPressable` ile odakta 3px `focus` renginde çerçeve alıyor; renk iki temada ≥3:1 (`tokens.test.ts`). Cihazda senaryo 10 ile doğrulanacak. |
| K7 | Eğim ölçerde korkuluk seçenekleri durumu `selected` ile veriyordu; TalkBack "işaretli" okumuyordu. Grubun adı yoktu. | 4.1.2 | Düzeltildi: `checked` kullanıldı, gruba "Korkuluk" adı verildi. |
| K8 | Eğim ölçerin şerit metre alanlarında etiket olarak yalnızca placeholder var; yazı girilince görünen etiket kayboluyor. Ekran okuyucu etiketleri var. | 3.3.2 | Düzeltildi: her alanın üstüne kalıcı görünür etiket eklendi (`olcum.tsx`). |
| K9 | Yüksek kontrast modunda harita için `userInterfaceStyle` kullanılıyordu; bu Android'de etkisiz, altlık açık renkte kalıyordu (Sadık'ın tespiti). | 1.4.3 | Düzeltildi: Android'de `customMapStyle` ile koyu, yüksek kontrastlı stil; iOS'ta `userInterfaceStyle` sürüyor. |
| K10 | Arayüz yenilemesinde yaklaşık 20 dokunulabilir öğe 48dp'nin altına inmişti (`minTouchSize - 4` / `- 6`, yüzen filtre çipleri 40dp): harita kontrolleri, kart ve panel kapatma, paylaş, arama temizleme, profil ve tema seçimi, liste sekmeleri, son arama ve hızlı erişim çipleri, açılış rehberindeki "Atla", konum seçicinin düğmeleri, yönetici formundaki seçimler. | 2.5.5 | Düzeltildi: hepsi en az 48dp. `MapControls.test.tsx` ve `OnboardingModal.test.tsx` ölçüyü denetliyor. |
| K11 | Canlı rotada üst yönlendirme kartı canlı bölgeydi (`accessibilityLiveRegion`). Mesafe her 10 metrede değiştiği için TalkBack kartı baştan okuyordu; adım geçişi ayrıca duyurulduğu için aynı cümle iki kez geliyordu. TalkBack açıkken sesli yönlendirme de aynı cümleyi ikinci bir sesle söylüyordu. | 4.1.3 | Düzeltildi: kart canlı bölge değil; adım, varış ve rotadan çıkma (4 sn sürerse) bir kez duyuruluyor. Ekran okuyucu açıkken uygulamanın kendi sesi susuyor, cümleyi TalkBack/VoiceOver söylüyor. Varış duyurusu hedefin adını da içeriyor. |
| K12 | Canlı rotanın adım listesinde geçilen ve şu anki adım yalnızca renk ve onay işaretiyle ayrılıyordu. | 1.3.1, 1.4.1 | Düzeltildi: "Adım 2: …, şu anki adım", "Adım 1: …, geçildi" (`a11y.ts`). |
| K13 | Harita aramasında ve rota başlangıcı aramasında sonuç sayısı duyurulmuyordu; ekran okuyucu kullanıcısı sonuç çıkıp çıkmadığını bilmiyordu. | 4.1.3 | Düzeltildi: yazma durunca "3 sonuç bulundu" ya da boş durum metni bir kez duyuruluyor (`useResultAnnouncement`). |
| K14 | Uydu ve sesli yönlendirme anahtarlarının adı duruma göre değişiyordu; TalkBack "Standart harita görünümüne geç, anahtar, açık" gibi çelişkili okuyordu. | 4.1.2 | Düzeltildi: adlar sabit ("Uydu görünümü", "Sesli yönlendirme"), durum "açık/kapalı" olarak okunuyor (harita, konum seçici, canlı rota). |
| K15 | Açılış rehberinde adım değişince ekran okuyucuya bir şey söylenmiyordu, odak "Devam"da kaldığı için yeni metin fark edilmiyordu. Adım göstergesi yalnızca görseldi; profil seçeneklerinin grup adı yoktu. | 4.1.3, 1.3.1 | Düzeltildi: "Adım 2 / 3: Uygulama İçi Canlı Rota" duyuruluyor, gösterge "Adım 2 / 3" olarak okunuyor, profiller "Kullanım profili" grubunda. |
| K16 | Konum seçicinin hedef iğnesi ve harita rehberindeki puan simgeleri ekran okuyucuya adsız öğe olarak çıkıyordu (üst öğe yalnızca kendini gizliyordu). | 1.1.1 | Düzeltildi: `no-hide-descendants` ile alt öğeleriyle birlikte gizlendi. |
| K17 | Bilgi sekmesindeki profil seçicide "Tekerlekli sandalye" tek satıra sığmadığı için "Tekerlekli sand…" diye kesiliyordu; büyük yazıda öbür seçenekler de kesiliyordu. | 1.4.4 | Düzeltildi: metin kesilmiyor, gerekirse iki satıra iniyor. |
| K18 | Yönetici formunda alan hatası yalnızca alanın altında yazıyordu; alana dönen ekran okuyucu kullanıcısı hatayı duymuyordu. | 3.3.1 | Düzeltildi: alanın adı hatayı da içeriyor ("Nokta adı, hata: …"). |

Harita rehberindeki "saha ölçümüyle kaydedilmiş" ifadesi, yol ağı henüz sahada doğrulanmadığı için "basamaksız yürünebilir olarak kaydedilen" diye düzeltildi.

### Bilinen kısıtlar

- **Harita işaretleri:** Google Haritalar işaretleri TalkBack ile tek tek gezinmeye pek uygun değil. Eşdeğer yol olarak Liste sekmesi (aynı filtreyle) ve "Bana en yakın" sunulur; haritanın ipucu Liste sekmesini önerir.
- **Harita altlığı:** Sokak ve bina adları Google'dan gelir. Dilleri uygulamanın kontrolünde değil.
- **Okuma dili:** React Native'de içerik dili öğe bazında belirtilemiyor. Telefon dili Türkçe değilse TalkBack başka dilin sesiyle okuyabilir; testler Türkçe cihazda yapılır.
- **Hareketler:** Hiçbir işlem sürükleme, uzun basma veya çok parmak hareketi gerektirmez. Tek istisna yönetici girişine giden 5 dokunuştur (#5, #19); normal kullanıcı için değildir.

## 4. Cihaz test protokolü

Android telefonda, Türkçe dil ayarıyla yapılır.

- Her senaryo normal ve yüksek kontrast temada denenir.
- Ekranlar Google'ın **Erişilebilirlik Tarayıcısı** (Accessibility Scanner) ile taranır.
- Gözler kapalı iki görev denenir: en yakın tuvaleti bulup sözlü tarifini dinlemek ve bir sorun bildirmek.

1. **TalkBack, liste akışı:** Liste sekmesi → "Bina sayfasını aç" → bina sayfası → bir nokta → nokta detayı.
   - Her öğe anlamlı okunuyor mu, odak sırası görsel sırayla aynı mı?
   - Fotoğraf açıklaması okunuyor mu? Ölçümler "Eğim: %6,5" biçiminde mi?
2. **TalkBack, filtre:** "Asansör" çipini seç. "Asansör, onay kutusu, işaretli" ve ardından "… nokta gösteriliyor" okunuyor mu? "Temizle" çıkıyor mu, filtre uygulama yeniden açılınca korunuyor mu?
3. **TalkBack, en yakın (#17):** "Bana en yakın" → tür seçimi. Konum izni penceresi okunuyor mu? Sonuç ("En yakın asansör: …, zemin kat, 140 metre") duyuruluyor mu? Karttaki düğmelere ulaşılabiliyor mu?
4. **Konum izni reddi ve konum alınamaması:** Haritada uyarı okunuyor mu, "Ayarları aç" çalışıyor mu? Listede "Konumuma göre sırala"ya basınca, izin reddedildiğinde ve konum servisi kapalıyken nedeni okunuyor mu, liste bina adına göre kalıyor mu? Yürüyüp yeniden sıralayınca liste yeni konuma göre sıralanıyor mu?
5. **TalkBack, harita işaretleri:** Haritada parmakla gezin. İşaretler "Rampa: Ana giriş rampası, Teknoloji Fakültesi, Zemin kat, Çalışıyor" gibi okunuyor mu?
6. **Büyük yazı:** Yazı boyutu ve ekran boyutu en büyük. Kartta, çiplerde, sekmelerde ve satırlarda kesilen ya da üst üste binen metin var mı? Harita kartı kaydırılabiliyor mu?
7. **Yatay ekran:** Tüm ekranlar kullanılabiliyor mu, içerik kaydırılabiliyor mu?
8. **Yüksek kontrast:** Metin okunabiliyor mu, seçili/seçili değil ayrımı belli mi, harita koyu stile geçiyor mu (K9)? Gri tonlama simülasyonunda (Geliştirici seçenekleri → Renk uzayı → Tek renkli) her şey anlaşılır mı?
9. **Çevrimdışı:** Veriler bir kez yüklendikten sonra uçak modu ve yeniden başlatma. "Bağlantı kurulamadı … kayıtlı veriler" bildirimi okunuyor mu, veriler ve daha önce açılan fotoğraflar görünüyor mu?
10. **Klavye / Switch Access:** Sekmeler, filtre ve liste arasında gezin. Odaktaki öğe görülebiliyor mu (K6)?
11. **QR / deep link:** `adb shell am start -a android.intent.action.VIEW -d "kampuserisim://bina/<slug>"` ile bina sayfası açılıyor mu, geri tuşu sekmelere dönüyor mu?
12. **Bilgi ekranı:** Arama, e-posta ve harita bağlantıları ilgili uygulamayı açıyor mu? KVKK metni başlıklarla gezilebiliyor mu?
13. **Eğim ölçer (preview build):** Mesajlar duyuruluyor mu? Korkuluk seçimi "Korkuluk, … radyo düğmesi, işaretli" okunuyor mu? Alan etiketleri okunuyor mu (K8)?
14. **Sorun bildir:** Nokta detayında "Sorun bildir"e girip formu yalnızca TalkBack ile doldur. Seçenekler "… radyo düğmesi, işaretli" okunuyor mu? Açıklama alanı "Açıklama, isteğe bağlı" diye okunuyor mu, sayaç güncelleniyor mu? Klavye açıkken Gönder'e ulaşılıyor mu? Başarı ve hata (aynı noktaya ikinci bildirim → "bugün zaten bildirim gönderdiniz") duyuruluyor mu? Hatadan sonra yazılan metin kaybolmuyor mu?
15. **Basamaksız rota (#25):** Nokta detayında "Basamaksız rota". Konum izni yokken açılışta izin sorulmuyor, "Nereden başlıyorsunuz?" okunuyor mu? Bina seçince "Basamaksız rota · … metre, … adım" duyuruluyor mu? TalkBack özetten sonra haritaya takılmadan "Adım 1: …" satırlarına geçiyor mu, son adım "Varış: …" mı? Kampüs dışındayken "Kampüs yol ağından uzaktasınız" okunuyor mu? Büyük yazıda harita ekranın %40'ını geçmiyor, adım numaraları yazıyla büyüyor mu?
16. **Açılış rehberi:** Uygulama verisini silip aç. "Devam"a basınca "Adım 2 / 3: …" duyuruluyor mu? Adım göstergesi "Adım 1 / 3" okunuyor mu? Profiller "Kullanım profili" grubunda, "… radyo düğmesi, işaretli" mi? "Atla" kolayca bulunup rehberi kapatıyor mu?
17. **Harita araması:** Arama kutusuna "kütüp" yaz, dur. "… sonuç bulundu" bir kez okunuyor mu, harf harf tekrar etmiyor mu? Eşleşme yokken "Eşleşen bina veya nokta yok" okunuyor mu? Son aramalar ve "Son aramaları temizle" düğmesine ulaşılıyor mu?
18. **Harita kontrolleri ve rehberi:** "Uydu görünümü, anahtar, kapalı/açık" okunuyor mu, ad değişmiyor mu (K14)? Harita rehberinde puan simgeleri ayrı ve adsız öğe olarak okunmuyor mu (K16)?
19. **Canlı rota, TalkBack ve sesli yönlendirme açık:** Rotayı başlatıp yürü. Her adım geçişi bir kez ve tek sesle mi okunuyor (K11)? Mesafe değişince kart baştan okunmuyor mu? Rotadan çıkınca birkaç saniye sonra "Rotadan çıktınız…" okunuyor mu, "Rotayı yenile"ye ulaşılıyor mu? Varışta hedefin adı okunuyor mu? Adım listesinde "şu anki adım" ve "geçildi" duyuluyor mu (K12)?
20. **Canlı rota, TalkBack kapalı:** Sesli yönlendirme açıkken adımlar konuşma sentezleyiciyle okunuyor mu? Anahtar kapatılınca susuyor mu?
21. **Rota başlangıcı araması:** "Nereden başlıyorsunuz?" listesinde arama yaz. Sonuç sayısı duyuruluyor mu (K13)?
22. **Haritadan konum seçme (yönetici):** Hedef iğnesi okunmuyor mu (K16)? "Uydu görünümü" anahtarı ve onay düğmesi 48dp mi, ulaşılıyor mu? Formda hatalı alana dönünce hata alanın adıyla okunuyor mu (K18)?
23. **Büyük yazı, yeni ekranlar:** En büyük yazıda Bilgi sekmesindeki profil seçenekleri kesilmiyor mu (K17)? Açılış rehberi, canlı rota kartı ve harita rehberi kaydırılabiliyor mu?

## 5. Cihaz testi bulguları

| # | Ekran | Senaryo | Bulgu | WCAG | Önem | Durum |
|---|---|---|---|---|---|---|
| | | | | | | |
