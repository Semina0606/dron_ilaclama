# FAZ 01 — Altyapı, Veritabanı, Güvenlik Temeli
**Amaç:** Tip güvenli, güvenli başlıklı, katmanlı iskelet; sonraki tüm fazların kullanacağı ortak parçalar.
**Önkoşul:** Faz 0 kararları. **Ek bağlam:** `@docs/KARARLAR.md` `@docs/VERI_MODELI.md`

## TODO
### Proje
- [ ] Next.js (App Router, TS, Tailwind, ESLint, `src/` dizini) kur; paket adı `drotar`; `<html lang="tr">`.
- [ ] shadcn/ui başlat; `button input card badge dialog sonner skeleton select table dropdown-menu sheet command tabs` ekle. `lucide-react`, `zod`, `date-fns`, `next-themes` kur.
- [ ] Klasörler: `src/app/{(auth),(dashboard),(portal),(public),api}` · `src/components/{ui,layout,shared}` · `src/lib/` · `src/server/{dal,services,jobs}` · `src/lib/validators/`.
- [ ] `public/brand/drotar-logo.svg` (zipte hazır) → favicon/ikon.
- [ ] Panel (`/dashboard`, `/portal`, `/login`) için `robots: noindex` ve `robots.txt`.
### Veritabanı
- [ ] Prisma kur, pooled `DATABASE_URL` (+ migration için `DIRECT_URL`); `src/lib/db.ts` singleton; `id` = cuid.
- [ ] Ortak kurallar: para `Decimal(12,2)`, `createdAt/updatedAt`, finans/müşteri modellerinde `deletedAt`, gün alanları `@db.Date`.
- [ ] Tablolar (bkz. `VERI_MODELI.md` Faz 1): `AuditLog`, `RateLimit`, `BusinessProfile` (tek satır), `FileAsset`.
- [ ] Kimlik tabloları Faz 2'de kütüphanenin resmi şemasıyla gelir (burada User yazma).
### Ortak servisler (diğer fazlar bunları kullanır)
- [ ] `src/lib/env.ts`: Zod ile env doğrulama (eksikse açılışta açık hata). `.env.example` (gerçek değer yok), `.gitignore` içinde `.env*`.
- [ ] **`safeAction()`** (`src/server/action.ts`): oturum+rol kontrolü → Zod → iş mantığı → AuditLog → tutarlı sonuç `{ok,data}|{ok:false,error}` (Türkçe mesaj, referans kodu). Tüm mutasyonlar bunu kullanır.
- [ ] `audit.service.ts` → `logAudit()`; `ratelimit.service.ts` → `hit(key, limit, windowSec)` (DB tabanlı).
- [ ] `storage.service.ts`: S3 uyumlu **özel** depolama (R2/S3); yükleme: magic-byte doğrulama (jpeg/png/webp/pdf), ≤5 MB, rastgele anahtar, görselde EXIF/GPS silme (`sharp`); okuma: ≤5 dk imzalı URL; `FileAsset` kaydı + sahiplik kontrolü.
- [ ] `logger.ts` (pino): istek kimliği (`requestId`), PII maskeleme (telefon/e-posta/IBAN).
- [ ] `src/server/dal/guards.ts` iskeleti: `requireUser()`, `requireRole([...])` (Faz 2'de doldurulur).
- [ ] `GET /api/health` (DB ping, sürüm; hassas bilgi yok).
### Güvenlik temeli
- [ ] `next.config.ts` + `proxy.ts`: `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS, `frame-ancestors 'none'`, **CSP nonce**; `unsafe-eval` yok.
- [ ] `error.tsx`, `not-found.tsx`, `global-error.tsx` (Türkçe, stack yok, referans kodu).
- [ ] Vitest kur (`npm run test`); `husky`/CI'da `tsc + lint + test` (opsiyonel).

## DoD
- [ ] `npx prisma validate` ✓ · `npx tsc --noEmit && npm run lint && npm run build` ✓
- [ ] Ana sayfa yanıtında güvenlik başlıkları + CSP görünür (`curl -I`).
- [ ] `.env` git'te izlenmiyor; `safeAction` için birim testi (yetkisiz, geçersiz girdi, başarı).
- [ ] Yükleme servisi: `.exe` adlı sahte jpeg reddedilir, GPS'li fotoğraf temizlenir (test).
- [ ] `docs/KONTROL_LISTESI.md` → "Her mutasyon" bölümü işaretlendi.
