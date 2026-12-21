# DROTAR — İşletim, Müdahale ve Canlıya Alma Runbook'u

## 1. Sorumlular ve İletişim (Eskalasyon)
| Alan | Birincil Sorumlu | Yedek / Sağlayıcı Paneli |
|---|---|---|
| Uygulama / Vercel Deploy | Sistem Yöneticisi (ADMIN) | Vercel Dashboard → Deployments |
| Veritabanı (PostgreSQL) | Sistem Yöneticisi (ADMIN) | Neon Console → Monitoring / Branches |
| E-posta (Resend) | Sistem Yöneticisi (ADMIN) | Resend Dashboard → Logs / Domains |
| SMS (Netgsm) | İşletme Sahibi / ADMIN | Netgsm Panel → Raporlar & Bakiye |
| Dosya Depolama (R2/S3) | Sistem Yöneticisi (ADMIN) | Cloudflare R2 → Bucket Metrics |

## 2. Sürüm Politikası, Geriye Uyumlu Migration ve Hızlı Geri Alma
- **Geriye uyumlu şema kuralı (Expand → Migrate → Contract):**
  1. Yeni sütun/tablo her zaman nullable veya varsayılan değerli **eklenir**.
  2. Uygulama kodu yeni alanı yazıp okumaya geçer.
  3. Eski alan/tablo ancak bir sonraki sürümde veri taşındıktan sonra kaldırılır.
- **Deploy komutu:** CI/CD veya Vercel build öncesi `npx prisma migrate deploy` çalıştırılır.
- **Önceki sürüme hızlı geri alma (Rollback ≤ 2 dk):**
  1. Vercel Dashboard → *Deployments* → önceki sağlıklı sürüm → **Promote to Production** (Instant Rollback).
  2. Geriye uyumlu migration kuralı uygulandığı için DB geri alınmadan uygulama anında ayağa kalkar.
  3. Veri bozulması varsa [YEDEKLEME.md](./YEDEKLEME.md) Bölüm 2 adımlarıyla Neon PITR noktasından dönülür.

## 3. Bakım Modu (`MAINTENANCE_MODE`)
- Planlı bakım veya acil güvenlik müdahalesinde Vercel ortam değişkenlerinden `MAINTENANCE_MODE="true"` yapılır ve redeploy edilir.
- Bakım modunda:
  - Yalnızca `ADMIN` rolündeki kullanıcılar `/login` üzerinden girip `/dashboard` ve tüm yönetim uçlarına erişebilir.
  - Ziyaretçiler, `OPERATOR` ve `CUSTOMER` kullanıcıları otomatik olarak `/bakim` sayfasına yönlendirilir; sunucu gardları (`requireUser`) `403` döner.
- İşlem bitince `MAINTENANCE_MODE="false"` yapılıp normal erişim açılır.

## 4. İlk Yönetici (ADMIN) Kurulumu ve Seed Temizliği
1. Prod ortam değişkenlerine geçici olarak `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` (en az 12 karakter, güçlü) ve `SEED_ADMIN_NAME` girilir.
2. Tek seferlik çalıştırılır:
   ```bash
   npx prisma migrate deploy
   npm run db:seed
   ```
3. Yönetici ilk kez `/login` ile giriş yapar; `mustChangePassword` akışıyla yeni şifre belirler ve `/dashboard/settings/security` ekranından **TOTP 2FA** (yedek kodlarla) etkinleştirir.
4. `SEED_ADMIN_PASSWORD` ortam değişkeni platform sır deposundan **derhal silinir**.

## 5. Sık Sorunlar ve Çözüm Adımları

### A. SMS Gitmiyor
1. `/dashboard/payments` → *Bildirim Geçmişi* ve `/dashboard/settings/audit-logs` kayıtlarını kontrol et.
2. Prod ortamda `SMS_PROVIDER="netgsm"`, `NETGSM_USERCODE`, `NETGSM_PASSWORD`, `NETGSM_MSGHEADER` ve `SMS_WEBHOOK_SECRET` değerlerini doğrula.
3. Netgsm panelinden kredi bakiyesi ve başlık onayını kontrol et (düşük bakiye uyarısı cron ile yöneticiye düşer).
4. TR saatiyle sessiz saat aralığında (`09:00–20:00` dışı) otomatik gönderimlerin ertesi güne atlandığını unutma.

### B. Günlük Cron Çalışmadı veya Hata Verdi
1. `vercel.json` içinde `0 6 * * *` (UTC 06:00 = TR 09:00) → `/api/cron/daily` tanımını ve Vercel Cron Logs ekranını kontrol et.
2. Hata durumunda yöneticiye uygulama içi bildirim + `CRON_ALERT_EMAIL` / `CRON_ALERT_WEBHOOK_URL` uyarısı düşer.
3. Manuel ve idempotent yeniden tetikleme:
   ```bash
   curl -i -H "Authorization: Bearer $CRON_SECRET" "https://<ALAN_ADI>/api/cron/daily"
   ```
4. Yanıt `200` ve `summary.failed === 0` olmalıdır (görevler `dedupeKey` ile idempotenttir, çift mesaj göndermez).

### C. Veritabanı Doldu veya Bağlantı Havuzu Tıkandı
1. `/api/health` ucunu kontrol et (`200` / `503`).
2. Uygulamada `DATABASE_URL` olarak **pooled** (`-pooler`), migration için `DIRECT_URL` olarak **direkt** adres kullanıldığını doğrula.
3. Eski oturum, doğrulama ve rate-limit kayıtlarını temizlemek için `/api/cron/daily` (içindeki `cleanup` görevi) tetiklenir.
4. Neon Console üzerinden depolama/compute sınırını geçici olarak artır ve eski gereksiz dalları sil.

### D. Şifre Sıfırlama / Kilitli Hesap / 2FA Kaybı
1. Giriş hız sınırı (15 dk'da 5 hata) kullanıcıyı kalıcı kilitlemez; süre dolunca otomatik açılır (acilse `RateLimit` tablosundan ilgili IP+e-posta satırı silinir).
2. Kullanıcı şifresini unuttuysa `/sifremi-unuttum` ekranından 30 dk geçerli tek kullanımlık bağlantı ister (e-posta var/yok sızdırılmaz).
3. ADMIN 2FA cihazını kaybettiyse kurulumda saklanan **yedek kodlar** ile giriş yapıp 2FA'yı yeniler.

## 6. Canlıya Çıkış Kontrol Listesi (Prod Env & Doğrulama)
- [ ] Platform sır deposunda tanımlı: `DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET` (≥32 krk), `CRON_SECRET` (≥16 krk), `RESEND_API_KEY`, `MAIL_FROM`, `SMS_PROVIDER="netgsm"`, `NETGSM_*`, `SMS_WEBHOOK_SECRET`, `NEXT_PUBLIC_APP_URL`, `APP_URL`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `S3_*`, `ERROR_WEBHOOK_URL`/`SENTRY_DSN`, `CRON_ALERT_EMAIL`.
- [ ] HTTPS + HSTS + özel alan adı yönlendirmesi aktif; `/api/health` → `200`.
- [ ] İlk admin seed edildi, şifre değiştirildi, 2FA açıldı, `SEED_ADMIN_PASSWORD` silindi.
- [ ] `docs/YEDEKLEME.md` geri yükleme tatbikatı + `EXPLAIN` doğrulaması yapıldı.
- [ ] Canlıda test randevusu + gerçek SMS/e-posta hatırlatma teslimi doğrulandı.
- [ ] Mobil Lighthouse taraması (Performance > 90, Accessibility > 95, Best Practices > 95) canlı HTTPS URL üzerinde alındı.
