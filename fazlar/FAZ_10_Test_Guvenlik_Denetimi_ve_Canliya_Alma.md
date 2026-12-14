# FAZ 10 — Test, Güvenlik Denetimi, Performans, Canlıya Alma
**Önkoşul:** Faz 1–9. Yeni özellik yok; yalnız doğrulama/sertleştirme.

## TODO
### Uçtan uca test (Playwright)
- [ ] Akış: giriş → müşteri+tarla (Excel içe aktarma dahil) → randevu (portaldan) → onay → gün planı → operasyon (hibrit) + kayıt defteri + foto → tamamlama → alacak → avans/kısmi tahsilat → Dashboard → Excel → hatırlatma (`/api/cron/daily`, test anahtarıyla) → rapor.
- [ ] Negatif testler: yanlış şifre mesajı, 5 hata sınırı, oturumsuz `/dashboard`, CUSTOMER→`/dashboard` ve başka müşteri verisi (IDOR), OPERATOR→finans, geçersiz `CRON_SECRET`, Excel formül enjeksiyonu, çift randevu yarışı, fazla tahsilat/allocation, kilitli dönemde yazma, başka müşterinin fotoğraf/makbuzu, yükleme (sahte uzantı), 2FA yanlış kod sınırı.
### Güvenlik denetimi
- [ ] Tüm Route Handler/Server Action listesini çıkar → her birinde oturum+rol+Zod olduğunu **tek tek** işaretle (tablo `docs/GUVENLIK_KONTROL.md`).
- [ ] `npm audit` (kritik/yüksek = 0); Next.js ve kimlik kütüphanesi **güncel yama sürümünde**.
- [ ] `grep` kontrolleri: `dangerouslySetInnerHTML`, `$queryRawUnsafe`, `localStorage`, `console.log` ile PII, `NEXT_PUBLIC_` ile sır.
- [ ] Başlıklar/CSP: securityheaders benzeri tarama; prod'da stack trace yok.
- [ ] Erişilebilirlik: axe taraması + klavye ile tüm kritik akış; kontrast AA; 200% yakınlaştırmada bozulma yok.
- [ ] `/dashboard/settings/audit-logs` (ADMIN): filtreli, sayfalı denetim kaydı.
- [ ] KVKK: aydınlatma metni yayında, müşteri anonimleştirme + **müşteri verisini dışa aktarma** (JSON/Excel) prosedürü çalışıyor.
### Performans
- [ ] Ağır bileşenlerin `next/dynamic` olduğunu, listelerin sayfalı ve sorguların `select`'li olduğunu, `@@index`'lerin kullanıldığını (`EXPLAIN` ile 2–3 kritik sorgu) doğrula.
- [ ] Lighthouse (mobil): Performance > 90, Accessibility > 95, Best Practices > 95.
### Canlıya alma
- [ ] Prod env: `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `CRON_SECRET`, `RESEND_API_KEY`, SMS anahtarları, `NEXT_PUBLIC_APP_URL`, Turnstile anahtarları — hepsi platform sır deposunda.
- [ ] `vercel.json` cron `0 6 * * *` → `/api/cron/daily`; cron başarısızlık/atlama uyarısı; HTTPS/HSTS/alan adı yönlendirmesi; `prisma migrate deploy`.
- [ ] **Yedek:** otomatik günlük yedek açık + **geri yükleme tatbikatı** yapıldı, `docs/YEDEKLEME.md` yazıldı.
- [ ] **Sürüm & geri alma:** migration'lar geriye uyumlu (önce ekle, sonra kullan, en son kaldır); önceki sürüme hızlı dönüş yöntemi `docs/RUNBOOK.md`'de; **bakım modu** bayrağı (yalnız ADMIN girer).
- [ ] `docs/RUNBOOK.md`: sık sorunlar (SMS gitmiyor, cron çalışmadı, DB dolu, şifre sıfırlama), kimi arayacağın, yedekten dönüş adımları.
- [ ] İzleme: hata takibi (ör. Sentry) PII maskeli; cron başarısızlık uyarısı.
- [ ] İlk admin: seed ile oluştur, `mustChangePassword` ile şifreyi değiştir; seed şifresini sil.
- [ ] Son kontrol: `npx tsc --noEmit && npm run lint && npm run test && npm run build`.

## DoD
- [ ] Uçtan uca akış + negatif testler yeşil; güvenlik tablosunda açık madde yok.
- [ ] Canlı ortam HTTPS'te hızlı/kararlı; yedek geri yükleme denendi; gerçek SMS/e-posta hatırlatma ulaştı.
