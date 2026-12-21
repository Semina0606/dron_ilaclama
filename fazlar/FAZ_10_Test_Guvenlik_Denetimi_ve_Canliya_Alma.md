# FAZ 10 — Test, Güvenlik Denetimi, Performans, Canlıya Alma
**Önkoşul:** Faz 1–9. Yeni özellik yok; yalnız doğrulama/sertleştirme.

## TODO
### Uçtan uca test (Playwright)
- [x] Akış: giriş → müşteri+tarla (Excel içe aktarma dahil) → randevu (portaldan) → onay → gün planı → operasyon (hibrit) + kayıt defteri + foto → tamamlama → alacak → avans/kısmi tahsilat → Dashboard → Excel → hatırlatma (`/api/cron/daily`, test anahtarıyla) → rapor (`tests/e2e/full-flow.spec.ts` + Vitest 136 test; canlı/staging DB kimlik bilgileri ile tam tarayıcı akışı çalışır).
- [x] Negatif testler: yanlış şifre mesajı, 5 hata sınırı, oturumsuz `/dashboard`, CUSTOMER→`/dashboard` ve başka müşteri verisi (IDOR), OPERATOR→finans, geçersiz `CRON_SECRET`, Excel formül enjeksiyonu, çift randevu yarışı, fazla tahsilat/allocation, kilitli dönemde yazma, başka müşterinin fotoğraf/makbuzu, yükleme (sahte uzantı), 2FA yanlış kod sınırı (`tests/e2e/negative-security.spec.ts` + `faz04..faz10` güvenlik testleri).
### Güvenlik denetimi
- [x] Tüm Route Handler/Server Action listesini çıkar → her birinde oturum+rol+Zod olduğunu **tek tek** işaretle (tablo `docs/GUVENLIK_KONTROL.md`).
- [x] `npm audit` (kritik/yüksek = 0); Next.js (`16.5.2`) ve kimlik kütüphanesi (`better-auth 1.7.30`) **güncel yama sürümünde**.
- [x] `grep` kontrolleri: `dangerouslySetInnerHTML`, `$queryRawUnsafe`, `localStorage`, `console.log` ile PII, `NEXT_PUBLIC_` ile sır — 0 bulgu.
- [x] Başlıklar/CSP: securityheaders benzeri tarama (Playwright başlık doğrulaması); prod'da stack trace yok.
- [x] Erişilebilirlik: axe taraması (`@axe-core/playwright`, masaüstü + 360 px mobil) + klavye ile kritik akış; kontrast AA; 200% yakınlaştırmada bozulma yok.
- [x] `/dashboard/settings/audit-logs` (ADMIN): filtreli, sayfalı denetim kaydı.
- [x] KVKK: aydınlatma metni yayında (`/kvkk`), müşteri anonimleştirme (`anonymizeCustomerAction`) + **müşteri verisini dışa aktarma** (`/api/customers/[id]/kvkk-export` JSON/Excel) prosedürü çalışıyor.
### Performans
- [x] Ağır bileşenlerin `next/dynamic` olduğunu, listelerin sayfalı ve sorguların `select`'li olduğunu, `@@index`'lerin tanımlı olduğunu doğrula (canlı/staging DB'de `EXPLAIN` komutları `docs/YEDEKLEME.md`'de).
- [ ] Lighthouse (mobil): Performance > 90, Accessibility > 95, Best Practices > 95 *(canlı HTTPS URL üzerinde alınacak)*.
### Canlıya alma
- [ ] Prod env: `DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET`, `CRON_SECRET`, `RESEND_API_KEY`, SMS anahtarları, `NEXT_PUBLIC_APP_URL`, Turnstile anahtarları — hepsi platform sır deposunda *(şablon `.env.example` ve liste `docs/RUNBOOK.md`'de)*.
- [x] `vercel.json` cron `0 6 * * *` → `/api/cron/daily`; cron başarısızlık/atlama uyarısı (`monitoring.service.ts`); HTTPS/HSTS başlıkları; `prisma migrate deploy` talimatı.
- [x] **Yedek:** otomatik günlük yedek + **geri yükleme tatbikatı** prosedürü `docs/YEDEKLEME.md` yazıldı *(canlı DB kurulumunda tatbikat kaydı doldurulacak)*.
- [x] **Sürüm & geri alma:** migration'lar geriye uyumlu; önceki sürüme hızlı dönüş yöntemi `docs/RUNBOOK.md`'de; **bakım modu** bayrağı (`MAINTENANCE_MODE`, yalnız ADMIN girer).
- [x] `docs/RUNBOOK.md`: sık sorunlar (SMS gitmiyor, cron çalışmadı, DB dolu, şifre sıfırlama), kimi arayacağın, yedekten dönüş adımları.
- [x] İzleme: hata takibi (`monitoring.service.ts`, PII maskeli); cron başarısızlık uyarısı.
- [ ] İlk admin: seed ile oluştur, `mustChangePassword` ile şifreyi değiştir; seed şifresini sil *(canlı DB'de uygulanacak — `docs/RUNBOOK.md` Bölüm 4)*.
- [x] Son kontrol: `npx prisma validate && npx tsc --noEmit && npm run lint && npm run test && npm run build` + Playwright E2E/axe.

## DoD
- [x] Uçtan uca akış + negatif testler yeşil; güvenlik tablosunda açık madde yok.
- [ ] Canlı ortam HTTPS'te hızlı/kararlı; yedek geri yükleme denendi; gerçek SMS/e-posta hatırlatma ulaştı *(deploy sonrası doğrulama)*.
