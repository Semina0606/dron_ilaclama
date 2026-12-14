# DROTAR — İnceleme Raporu (v1 → v2 → v3)

Orijinal paket (14 dosya, 38 KB) sağlam bir iskeletti: faz bölümü, TODO + DoD yapısı, Decimal/RBAC/audit farkındalığı iyiydi. Aşağıda **bulduğum sorunlar** ve **ne yaptığım** var.

## 🔴 Kritik (yanlış çalışır / güvenlik riski)
| # | Sorun | Çözüm (v2) |
|---|---|---|
| 1 | **Muhasebe mantığı**: "Operasyon tamamlanınca muhasebe/alacak kaydı" belirsizdi; `PaymentPlan` + `Transaction` iki doğru kaynak → tahsil edilmemiş iş gelir görünebilir, kalan tutar tutarsızlaşır | `Receivable` (alacak) + **tahsilat = INCOME Transaction**; kalan = toplam − Σtahsilat; silme yerine **ters kayıt** (Faz 6, kural 03) |
| 2 | **IDOR örneği hatalı**: `where:{customerId: session.user.id}` — `user.id` ≠ `customer.id` | `requireCustomerId()` ile `Customer.userId` üzerinden çözme (Faz 2, kural 02) |
| 3 | **Kilitleme tasarımı**: kullanıcı satırında kilit → saldırgan admin'i dışarıda bırakabilir, "kilitli" mesajı hesap varlığını sızdırır; bellek içi sayaç serverless'ta çalışmaz | IP+e-posta anahtarlı **DB tabanlı rate limit**, kalıcı kilit yok, var olmayan e-postada sahte hash (Faz 1–2) |
| 4 | **Tek savunma = middleware**: Next.js'te geçmişte middleware atlatma açığı yaşandı; v16'da `middleware.ts` → `proxy.ts` | `proxy.ts` yalnız ilk kapı; her Server Action/DAL kendi içinde yetki kontrolü |
| 5 | **Seed**: varsayılan Admin/Pilot/Müşteri hesapları → prod'da bilinen şifre riski | Şifre env'den, `mustChangePassword`, demo veri yalnız dev (Faz 2, 9) |
| 6 | **Open-Meteo ücretsiz katmanı ticari kullanıma kapalı** (resmi şartlar) | Ücretli plan/alternatif kararı Faz 0'a, atıf + 1 sa cache (Faz 8) |
| 7 | **Cron saati**: Vercel UTC çalışır; "09:00" yazılırsa TR 12:00 olur. Cron kimliği yalnız "header" denmişti | `0 6 * * *` (= TR 09:00), `Authorization: Bearer`, sabit-zamanlı karşılaştırma, `dedupeKey` **unique** (DB seviyesinde mükerrer engeli) |
| 8 | **Auth.js v5 bakım modunda** (Eylül 2025'ten beri Better Auth ekibi; yeni projeler için Better Auth öneriliyor) | Varsayılan **Better Auth** (iptal edilebilir DB oturumu); Auth.js notları Faz 0'da |

## 🟠 Önemli (eksik / kullanılabilirlik)
- **Eksik akışlar eklendi:** şifre sıfırlama, kullanıcı (operatör) yönetimi, müşteri portal daveti, **Rol–Yetki matrisi** (Faz 2), randevu **yarış durumu** (tek transaction + kısıt), herkese açık formda **Turnstile + honeypot + rate limit**.
- **CUSTOMER `/dashboard` layout'unu paylaşıyordu** → ayrı `/portal` (Faz 3–4).
- **Excel:** `exceljs` metni zaten string yazar; yine de `= + - @` yanında **`\t \r`** eklendi, telefon `+` sorunu ve `SUBTOTAL`+`result` değeri not edildi; üst tarih sınırı + streaming (Faz 6).
- **Stok:** yalnız "düş" yerine **`StockMovement`** + eksiye düşmeme + iptalde ters hareket (Faz 8).
- **Test yoktu:** Vitest (fiyat, tahsilat, yetki) + Playwright (uçtan uca + negatif) eklendi (Faz 2, 5, 6, 9).
- **Türkiye'ye özgü:** SMS başlık onayı ve İYS, gerçekçi WhatsApp (önce `wa.me` bağlantısı), KVKK aydınlatma/anonimleştirme, mevzuat notu (SHGM/Tarım Bakanlığı) — **Faz 0**.
- **PWA gizlilik:** finansal/oturumlu sayfalar cache'lenmez (Faz 8). Yedek **geri yükleme tatbikatı** (Faz 9).
- `Decimal` Client Component'e geçmez → string; `Number` ile para hesabı yasak (kural 03).

## 🎨 Tasarım & UX
- **Kontrast hatası:** önerilen `amber-600 #D97706` beyaz üstünde **3.19:1** (WCAG AA için 4.5 gerekir). → metinde `amber-700 #B45309` (**5.02:1**), `amber-500` yalnız dolgu. Tüm çiftler hesaplandı, `docs/TASARIM_SISTEMI.md`'de.
- Form kenarlığı 3:1 (`#64748B`), durum **yalnız renkle verilmez** (ikon+etiket), odak halkası, `prefers-reduced-motion`.
- Orijinalde **marka yoktu** → DROTAR adı, logo (`public/brand/drotar-logo.svg`), koyu orman yeşili sol menü + amber aktif çubuk, giriş ekranı düzeni.
- **Somut görsel hedef:** `docs/drotar-stil-onizleme.html` (açık/koyu, 390–1280 px'te taşmasız doğrulandı). Ajan "güzel yap" yerine buna bakarak çalışır.
- Türkçe: Inter `latin-ext`, `tr-TR` para/tarih biçimi, PDF'te Türkçe TTF, CSS `uppercase` yok (i/İ).
- Mobil alt menü: 8 öğe sığmaz → 4 sekme + "Daha".

## 🪙 Token verimliliği
| | v1 | v2 |
|---|---|---|
| Her mesajda yüklenen kural | ~8,3 KB (4 dosya) | v2: ~6,0 KB · **v3: ~7,1 KB** (3 dosya; v1'e göre −%15, yeni güvenlik/muhasebe kuralları dahil) |
| UI + performans kuralları | hep yüklü | `model_decision` — yalnız konu gelince |
| Her faz dosyasında tekrar eden "hazır prompt" | 9× | **1× (master)** |
| Büyük fazlar (4, 6, 8) | tek sohbet | **A/B/C oturumlara bölünmüş** |
| Ajan yanıtı | serbest | ≤ 10 satır, dosya yapıştırma yok, plan ≤ 10 satır |
| Tasarım dokümanı | her yerde | yalnız UI fazlarında `@` ile |
Antigravity belgelerine göre kural klasörü artık **`.agents/rules`** (eski `.agent/rules` desteği sürüyor), kural dosyası başına limit 12.000 karakter — hepsi bunun çok altında.

## ⚠️ Senin teyit etmen gerekenler (ben doğrulayamadım)
1. **KDV oranı / e-fatura-e-arşiv zorunluluğu / yasal saklama süresi** → mali müşavir.
2. **SMS hatırlatmasının İYS kapsamı** ve gönderici başlığı → SMS sağlayıcısı/hukuk.
3. **Dron/pilot belgesi ve ilaçlama izinleri** (SHGM, Tarım ve Orman Bakanlığı) → resmi kaynak.
4. **Rüzgâr eşikleri (12/18 km/s)** örnek değerdir → ilaç etiketi ve mevzuata göre ayarla.
5. Kural dosyalarındaki `trigger: always_on` anahtarı: belgede `model_decision`/`manual`/glob gösteriliyor, `always_on` adını ben varsaydım → Antigravity **Customizations › Rules** ekranında üç kuralın "Always On" göründüğünü kontrol et.
6. Open-Meteo ücretli plan fiyatı/uygunluğu.

---
# v3 Değişiklikleri (10 faz + modern tasarım + ek detaylar)

## Yapı
- **10 geliştirme fazı** (+ Faz 0 hazırlık). Yeni **Faz 9 — Saha Kayıtları, Raporlar, Sezon & Rota**; eski Faz 9 → **Faz 10**.
- Yeni belgeler: `docs/VERI_MODELI.md` (tablolar/ilişkiler, fazlar arası tutarsızlığı önler) ve `docs/KONTROL_LISTESI.md` (faz sonu hata önleme).

## Modern tasarım
Bento pano, yüzen koyu menü, cam topbar, hero gradient, KPI sparkline, ⌘K komut paleti, segmentli kontrol, bottom sheet + FAB, shimmer skeleton, mikro-animasyon. Gradient üstü metin kontrastı hesaplandı (5.5–7.1:1). Önizleme açık/koyu/390 px'te render edilip düzeltildi (KPI rakamı kırılması, mobil ödeme satırı taşması giderildi). Tüm animasyon/cam/gradient kapatılsa da arayüz eksiksiz çalışır.

## "Aklına gelmeyebilecek" eklenen detaylar
| Alan | Eklenen |
|---|---|
| Muhasebe | **Avans/kapora**, tek ödemeyle çok alacak (**Allocation**), **çek takibi + karşılıksız çek**, **hasatta ödeme** vadesi, **alacak yaşlandırma**, **müşteri ekstresi**, **tekrarlayan gider**, **dönem kilidi**, gider fişi fotoğrafı |
| Operasyon | Yol/hazırlık süresi faturalama, **müşteriye özel fiyat**, **teklif → operasyon**, ilacı kimin getirdiği, hassas komşu (arıcılık vb.) uyarısı |
| Randevu | Kapalı gün/kapasite, müşteri iptal/erteleme süresi, **.ics takvim**, **gün/rota planı**, hava nedeniyle **onaylı** erteleme önerisi |
| Saha | **İlaçlama kayıt defteri** (ürün, doz, su, rüzgâr/sıcaklık, hasat öncesi bekleme), **önce/sonra foto** (EXIF/GPS silinir), memnuniyet puanı, **tekrar ilaçlama takibi** |
| Mesajlaşma | Düzenlenebilir şablonlar (değişken whitelist), SMS segment sayacı, randevu hatırlatma, **3 deneme + geri çekilme**, bildirim merkezi, SMS bakiye alarmı |
| Güvenlik | **ADMIN 2FA**, yeni cihaz bildirimi, oturum listesi, **güvenli dosya yükleme** (magic-byte, özel bucket, imzalı URL), `safeAction()` ile tek tip mutasyon |
| Kolaylık | **Excel/CSV'den müşteri içe aktarma** (önizleme+hata raporu), **Kurulum Sihirbazı**, `BusinessProfile`, komut paleti |
| İşletme | Tek `/api/cron/daily` (görev kaydı, idempotent, temizlik dahil), `RUNBOOK`, bakım modu, geriye uyumlu migration, KVKK veri dışa aktarma, axe erişilebilirlik taraması |

## Muhasebe modelinde sağlamlaştırma (v2 → v3)
v2'deki "tahsilat = INCOME + receivableId" tek alacağa bağlıydı; gerçek hayatta bir ödeme birkaç işi kapatır veya peşin (avans) gelir. v3'te `Transaction(INCOME, customerId)` + `Allocation` kullanılır; kalan ve avans **hesaplanır**, saklanmaz.
