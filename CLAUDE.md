# Kampüs Erişilebilirlik Haritası

Topluma Hizmet Uygulamaları dersi projesi. Kaynak: `docs/proje-formu/Proje_Teklif_Formu_v2.docx`.

## Kurallar (tüm ekip ve AI araçları için)
- Commit, PR, issue ve yorumlarda AI aracı kendini eklemez: `Co-Authored-By: Claude`, "Generated with Claude Code", oturum linki veya benzeri imza/collaborator satırı yok. Repo `.claude/settings.json` (`attribution` boş) bunu Claude Code için zorlar; başka araç kullanan da aynı kurala uyar.
- Issue bağlama: PR issue'nun kod kısmını bitiriyorsa açıklamada `Closes #N` (merge'de issue kapanır, pano Tamamlandı'ya geçer). Kalan elle adımlar (dashboard, teyit, onay) ilgili başka issue'ya checklist olarak taşınır ya da yeni issue açılır. `Refs #N` yalnızca issue'nun asıl işi kod dışıysa (saha toplama, anket uygulaması) ya da PR işin bir parçasıysa kullanılır. Commit mesajına `Closes` yazılmaz, yalnızca PR açıklamasına (2026-10-26, önceki "her yerde Refs" kararının yerine)

## Plan

### Mimari
- `app/`: Expo (SDK 58) + React Native + TypeScript strict, Expo Router, Zustand, react-native-maps (Google), expo-location, expo-sensors
- `supabase/`: PostgreSQL + PostGIS, Storage (`point-photos`), Auth yalnızca yönetici için, RLS ile yazma yetkisi admin'de; `issue_reports` anon için yalnızca insert
- `web/`: GitHub Pages — QR hedefi `/b/<slug>` (bina özeti + APK indirme), uygulama yüklüyse deep link
- Rota: `path_nodes`/`path_edges` grafı istemciye çekilir, Dijkstra cihazda çalışır
- Dağıtım: EAS build → GitHub Releases (APK)
- Supabase free plan pause'u için GitHub Actions keepalive cron

### Ekip ve sorumluluk
- **Sadık** (`sadikbilal`, koordinatör): Supabase şema/RLS, yönetici ekranı, rate limit, CI/CD, kurum yazışmaları, raporlar; tüm `app` issue'larında ortak geliştirici; eğim ölçer, Dijkstra rota ve sorun bildir ekranında lider
- **Kaan**: Uygulama iskeleti, harita, detay, filtre, en yakın, erişilebilirlik (TalkBack/WCAG), Figma, ön anket
- **Alper**: Saha veri formu ve ölçüm yöntemi, veri girişi, basamaksız güzergâh kaydı, QR sayfası/etiketleri, son anket ve etki analizi; RN'yi yeni öğreniyor — eğim ölçer, rota ve sorun bildir ekranında Sadık ile eşli çalışır
- GitHub: `sadikbilal`, `kaanuzavci`, `alpersimsekk` — org `kampus-erisilebilirlik`, repo `kampus-erisilebilirlik-haritasi`

### Proje panosu
- GitHub Projects #1 (org): Tablo, Kanban, Benim işlerim görünümleri
- Status: Backlog → Yapılacak → Devam Ediyor → İncelemede → Tamamlandı

### Milestone'lar (dönem başı 2026-09-21 varsayıldı)
| Milestone | Bitiş |
|---|---|
| Hafta 5 — Planlama ve Tasarım | 2026-10-25 |
| Hafta 6-7 — Saha Verisi ve İlk Sürüm | 2026-11-08 |
| Hafta 9-11 — Özellikler ve Kullanıcı Testi | 2026-12-06 |
| Hafta 12 — QR Etiketleri ve Analiz | 2026-12-13 |
| Hafta 13-14 — Teslim | 2026-12-27 |

### Geliştirmeye başlarken yapılacaklar
- [x] Repoyu public yap (GitHub Pages / QR sayfası #27 için şart) — 2026-11-19: `gh repo edit kampus-erisilebilirlik/kampus-erisilebilirlik-haritasi --visibility public --accept-visibility-change-consequences`
- [ ] Kaan ve Alper'e write yetkisi: `gh api -X PUT repos/kampus-erisilebilirlik/kampus-erisilebilirlik-haritasi/collaborators/<user> -f permission=push`
- [ ] Proje panosu Workflows (web UI): "Item closed" ve "Pull request merged" → Tamamlandı; "Auto-add to project" açık; PR açılınca İncelemede
- [ ] TS 9111 eşik değerleri standardın metninden kaynak maddeyle doğrulanacak (#21) — internetteki değerlere güvenilmeyecek
- [ ] QR URL'si etiket basımından önce kesinleşecek (#27, #28), basımdan sonra değiştirilemez
- Issue'lara eklenen, formda olmayan kararlar: harita yanında zorunlu liste görünümü, çevrimdışı önbellek, `v_*` lat/lng view'ları, `qr_visits` sayacı, `path_edges.note`, `submit_report` RPC + client token

### Açık sorular
- Kaan/Alper'in repo yetkisi org varsayılanı (read) — push için write verilmeli
- Dönem başlangıç tarihi (milestone tarihleri buna göre kaydırılabilir)

## Handoff — 2026-10-20
Completed: #1 kod kısmı (PR açıldı): config.toml (signup kapalı), view'lar + `point-photos` bucket/policy migration'ı, pgTAP RLS testleri (17/17 geçiyor), `app/src/types/database.ts`, `.env.example`; #4 keepalive (PR #30); #6 SQL kısmı — `submit_report` RPC + testler (PR #31, #29 üzerine stacked)
Blocked: #1 dashboard adımları elle yapılacak (Supabase projesi Frankfurt/Free, Kaan+Alper Developer daveti, admin kullanıcı + `insert into admins`, `supabase link` + `db push`); #4 için repo secrets `SUPABASE_URL`/`SUPABASE_ANON_KEY` gerekli; #3 → #13'ü bekliyor
Next: #6 istemci kısmı (`clientToken.ts`) #13 sonrası #26 ile; canlı projeye `db push` → `gen types --linked` ile tipleri doğrula; #4'ü `workflow_dispatch` ile test et; #13 sonrası #3 CI
Decisions made: v_points açık kolon listesi (ham geography dönmez); storage policy `to authenticated` + `public.is_admin()`; view kolonları üretilen tiplerde nullable — uygulama tarafında non-null assert/Zod ile daraltılmalı; keepalive'da boş commit adımı yok (main korumalı), devre dışı kalma riski README'de

## Handoff — 2026-10-25
Completed: PR #29, #30, #31 merge edildi (main'de, 28/28 pgTAP geçiyor); #1, #4, #6 açık kaldı (elle yapılacak adımlar), panoda "Devam Ediyor". #13 uygulama iskeleti PR #32 (Kaan reviewer, panoda İncelemede): Expo Router 3 sekme, env (Zod safeParse → hata ekranı), `getSupabase()`, Zustand data store + persist önbellek, tema (geçici token'lar), AppText/AppButton/StatusBadge/SyncStatus, ESLint 9 + Jest; typecheck/lint/test (8/8) temiz, expo-doctor 20/20
Blocked: #1 dashboard (Supabase projesi, admin, `link` + `db push`), #4 repo secrets; #32 cihaz testi (emülatör yok) ve Kaan onayı
Next: #32 merge → #3 CI (typecheck/lint/test + EAS), #6 `clientToken.ts`, #22 eğim ölçer; #11 Figma gelince `theme/tokens.ts`
Decisions made: PR'larda dashboard adımı kalan issue'lar `Refs` ile bağlanır, `Closes` değil; stacked PR'da `gh pr merge --delete-branch` kullanma (bağlı PR kapanır); AppText'te `role` yerine `variant` (RN ARIA `role` ile çakışma); view satırları `lib/schemas.ts` Zod şemalarıyla daraltılır; veri yenilemesi persist hydration bittikten sonra başlar; ESLint 9'da sabit (eslint-plugin-react ESLint 10 desteklemiyor); TS 6 → tsconfig `types: ["jest"]`; testler `src/app/` dışında (route sayılmasın)

## Handoff — 2026-10-25 (2)
Completed: AI imzası kuralı (`.claude/settings.json` attribution boş + CLAUDE.md/README), #32 geçmişi temizlendi; #3 PR #33 (ci.yml, release.yml, eas.json, expo-dev-client) — GitHub'da CI yeşil; #6 istemci PR #35 (`clientToken.ts` factory + secure-store, `reports.ts` Türkçe hata eşlemesi, 19/19 test)
Blocked: #33 elle: `eas init` + projectId commit, `eas env:create` (EXPO_PUBLIC_SUPABASE_*), `EXPO_TOKEN` secret, branch koruması (repo public olunca); #22 adım 1-2 Alper'in görevi ve #21 (TS 9111 eşikleri) bekleniyor
Next: #32 merge → #33/#35 base'ini `main` yap (ikisi de app/package.json + lockfile değiştiriyor, ikincisinde lockfile çakışması `pnpm install` ile çözülür); Alper'in PR #34'ünü (saha planı) incele; #5 yönetici girişi
Decisions made: stacked PR'lar #32'ye bağlı; base branch silinmeden önce bağlı PR'ların base'i `main`'e çekilir; EAS profilleri `environment` ile EAS ortam değişkenlerini kullanır (env repoya girmez); release notları `.github/release-notes.md`; secure-store `configureAndroidBackup: true`; PostgREST RPC hatası `error.message` = raise edilen kod

## Handoff — 2026-10-25 (3)
Completed: #32 (iskelet), #33 (CI/EAS/release), #35 (client token), #36 (eğim ölçer + inceleme düzeltmeleri), #34 (saha planı + düzeltmeler), #37 (AI imza kuralı) main'de; main'de typecheck/lint/test 50/50. #1/#4 commit'teki `Closes` ile kapanmıştı, yeniden açıldı. Yeni issue: #41 (CI'da pgTAP), #42 (preview APK + cihaz kabul testi). #5 ve #19'a not düşüldü
Blocked: #1 Supabase canlı proje (dashboard), #4 repo secrets, #3 EAS init/env/EXPO_TOKEN + branch koruması (repo public olunca), #42 → #3 ve #1'e bağlı
Next: Alper'in #40 (seed) → #39 (yol ağı, #40'a stacked) incelemesi; #41; #21 TS 9111 değerleri
Decisions made: `Closes` yalnızca PR açıklamasına değil commit mesajına da yazılmaz, elle adımı kalan işte her yerde `Refs`; stacked PR'da base branch silinmeden önce bağlı PR'lar `main`'e retarget edilir (`--delete-branch` bağlı PR'ı kapatır, #31 ve #38'de oldu); ekip araçları `teamToolsEnabled` (`EXPO_PUBLIC_TEAM_TOOLS`, preview profilinde 1)


## Handoff — 2026-10-26
Completed: #41 CI pgTAP (PR #44), Android izin kısıtları (#45), EAS projesi `kampus-erisilebilirlik` org'unda (#46, env'ler 3 ortamda, `EXPO_TOKEN` repo secret'ı robot kullanıcı); ilk preview APK (build `0b6edbb3…`, #42'de link, telefona kuruldu); Kaan'ın #47 (anket), #48 (bilgi/KVKK), #49 (harita) ve Alper'in #40 (seed) + #39 (yol ağı) PR'ları merge edildi; seed paketine pnpm 11 `allowBuilds` eklendi; `database.ts` canlıdan yeniden üretildi (yalnızca sıra farkı). main'de app 73/73, seed 22/22
Blocked: Google Maps anahtarı (Sadık, Google Cloud → EAS `GOOGLE_MAPS_API_KEY` sensitive, preview + production); yok iken harita altlığı boş; #42 cihaz testi sonuçları; Alper Supabase daveti (#1), Kaan/Alper Expo org daveti; repo public + branch koruması (#3)
Next: Kaan'ın 15→16→17→18 zinciri (14 merge edildi, branch'i silindi: 15 artık doğrudan `main`'e PR açılır); anahtar gelince haritalı ikinci preview build; #5 yönetici, #26 sorun bildir, #25 Dijkstra
Decisions made: Supabase GitHub entegrasyonu `main`'e merge edilen migration'ları canlıya kendisi uyguluyor (#40/#39'da oldu) — migration içeren PR'ın merge'ü = canlıya deploy, merge öncesi CI db job'ı yeşil olmalı; Android imza SHA-1 `F9:8D:95:8B:38:2D:2E:70:CB:30:F6:FA:ED:80:7E:9F:F4:37:F7:9F` (EAS remote keystore, preview ve production aynı); Android'de yüksek kontrast harita için `customMapStyle` gerekli (`userInterfaceStyle` yalnızca iOS)

## Handoff — 2026-11-19
Completed: Supabase free plan pause'undan restore edildi (2 Kasım'dan beri keepalive `exit 6` / DNS yok ile düşüyordu; elle tetiklenen keepalive yeşil, canlıda 54 bina, 7 nokta); #55 kapatıldı (main'de `7b0ad15` ile merge'liydi, branch sonradan rebase edildiği için açık görünüyordu) ve #15 kapatıldı; Kaan'ın #58 (tasarım rehberi), #56 (filtre), #57 (WCAG denetimi) PR'ları birlikte test edilip (124/124) merge edildi; repo public; `main koruması` ruleset'i (PR + 1 onay + `app`/`db` kontrolleri, force push/silme yok); #26 sorun bildir ekranı PR #59 (Alper reviewer, 140/140)
Blocked: #25 → #17 (`useLocation`/`nearest`, Kaan) ve #24 (canlıda `path_nodes`/`path_edges` boş, Alper); #42 cihaz testi
Next: #59 incelemesi + merge; #25 adım 1-2 Alper'in (Dijkstra öğrenme görevi), Sadık adım 3 ekranı; `pathEdgeSchema` ve store select'ine `note` eklenmeli (#25 adım listesi buna dayanıyor); #5 yönetici ekranı (taslak `docs/tasarim/ekranlar/yonetici.svg`)
Decisions made: `main` korumalı — handoff dahil her değişiklik PR'la, Sadık'ın PR'ları da Kaan/Alper onayı ister; sorun bildirde ön seçim "arızalı", arızalı noktada "düzeldi mi" girişi `durum=working` parametresiyle; `unknown` bildirimi "bilgi yanlış" anlamında ve açıklama zorunlu (Zod, istemcide); kodlanan ekranın SVG taslağı silinip rehberin "Kodda olanlar" tablosuna taşınır; Google Maps anahtarı EAS preview + production ortamlarında 26 Ekim'den beri var (son preview build `a1b493dd`, commit `30a64e6`), "anahtar yok" notu yanlıştı; keepalive pause'u engellemiyorsa ilk belirti `exit 6` (DNS) — dashboard'dan restore gerekir

## Handoff — 2026-12-14
Completed: #68 (arayüz yenileme: koyu tema, arama, favoriler, harita kontrolleri, binaya rota + 54 bina/182 nokta/234 kenarlık geçici test verisi) ve #69 (#5 yönetici girişi/paneli + `approve_report`/`reject_report`/`admin_stats` RPC'leri) main'de; #5 kapandı. pgTAP 57/57, jest 232/232. Supabase 7 Aralık'tan beri pause'daydı, dashboard'dan restore edildi; canlıda test verisi var, migration uygulandı (anon `approve_report` → 42501). Sunum için preview build `c330e1a8` (main `f0f1617`)
Blocked: yönetici kullanıcısının canlı `admins` kaydı doğrulanmadı (uygulamadan giriş yapılarak bakılacak); #42 cihaz testi; gerçek saha verisi (#23, #24) son haftaya kaldı
Next: keepalive neden pause'u engellemedi (#66 günlük yazmaya rağmen 7 Aralık'ta pause) — incele; #42 cihaz testleri yeni build'le; `app/tsconfig.json`'daki `expo-env.d.ts` silinmesi commit edilmedi (Expo yeniden ekliyor, büyük ihtimalle geri alınmalı)
Decisions made: stacked PR'da üstteki PR'ın açıklamasına `Closes`, alttakine `Refs`; Supabase yeni public fonksiyonlarda `anon`'a varsayılan execute verir — admin RPC'lerinde `revoke ... from public, anon` şart; işlenmiş bildirim `not_pending` hatasıyla panelden kaldırılır; yerel `supabase` CLI yok, `pnpm dlx supabase@2.122.0` (CI ile aynı sürüm), elektrik kesintisi sonrası yerel DB için `db reset --local`

## Handoff — 2026-12-14 (2)
Completed: PR #73 — yönetici panelinden nokta ekleme/düzenleme/silme (`admin_save_point`/`admin_delete_point` RPC, `v_points`'e `ramp_length_cm`/`ramp_rise_cm`/`ramp_handrail_sides`, `admin/nokta` formu); merge edildi, migration canlıda. pgTAP 74/74, jest 242/242. `sadikbilalsan@gmail.com` canlıda `admins` tablosunda (giriş yapılabilir)
Blocked: #42 cihaz testi (son preview APK #73'ten önceki koddan; telefon adb'de görünmüyordu)
Next: #73'ü içeren yeni preview build; nokta formuna fotoğraf yükleme; yeni noktanın yol ağına bağlanması (şu an 50 m içindeki en yakın düğüm); nokta değişince bina puanının yeniden hesaplanması
Decisions made: nokta yazma işlemleri doğrudan tablo update'i yerine RPC ile (doğrulama + rampa dışı türde ölçümleri temizleme sunucuda); canlı DB'ye SQL `pnpm dlx supabase@2.122.0 db query --linked` ile
