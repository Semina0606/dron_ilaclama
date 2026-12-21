# DROTAR — Güvenlik Kontrol ve Denetim Raporu (FAZ 10)

**Denetim Tarihi:** 2026-12-15  
**Kapsam:** 17 Route Handler (19 uç), 21 Server Action dosyası (101 aksiyon), statik kod taraması (`grep`), bağımlılık denetimi (`npm audit`), CSP/HTTP başlıkları ve KVKK prosedürleri.

## 1. Statik Kod ve Başlık Kontrolleri
- [x] `dangerouslySetInnerHTML`: **0 bulgu**
- [x] `$queryRawUnsafe` / `$executeRawUnsafe`: **0 bulgu**
- [x] `localStorage` / `sessionStorage`: **0 bulgu**
- [x] `eval` / `new Function`: **0 bulgu**
- [x] `console.log` ile PII: **0 bulgu** (yalnız Pino + PII maskeleme)
- [x] `NEXT_PUBLIC_` ile sır: **0 bulgu** (yalnız `NEXT_PUBLIC_APP_URL` ve herkese açık `NEXT_PUBLIC_TURNSTILE_SITE_KEY`)
- [x] Güvenlik başlıkları (`src/proxy.ts` + `next.config.ts`): Nonce tabanlı CSP (`script-src 'self' 'nonce-...' 'strict-dynamic'`), `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security`, `poweredByHeader: false`, özel sayfalarda `X-Robots-Tag: noindex, nofollow`.
- [x] Prod hata maskeleme: `safeAction`, `src/app/error.tsx`, `src/app/global-error.tsx` kullanıcıya yalnız Türkçe genel mesaj + `DRT-XXXXXXXX` referans kodu gösterir; stack trace ve DB hatası dönmez.
- [x] Bakım modu (`MAINTENANCE_MODE=true`): `proxy.ts` + `guards.ts` + layout katmanlarında çift doğrulama ile yalnız `ADMIN` erişimi.

## 2. Denetim Sırasında Tespit Edilip Kapatılan Bulgular
1. **Route Handler Zod doğrulaması:** `/api/appointments/[id]/ics`, `/api/files/operation-photo/[fileId]`, `/api/pdf/fields/[id]/spray-logs` ve `handlePdfRoute` (5 PDF ucu) üzerinde eksik olan path/query Zod şemaları eklendi.
2. **Dosya yükleme bellek koruması:** `uploadTransactionReceiptAction`, `uploadOperationPhotoAction`, `uploadBusinessLogoAction` ve `previewCustomerImportAction` içinde `arrayBuffer()` öncesine `requireRole(...)` ve `<= 5 MB` boyut kontrolü eklendi.
3. **Bakım modu + hata sınırı:** `handlePdfRoute` ve `/api/files/operation-photo/[fileId]` `requireUser()` kullanacak şekilde güncellendi; 6 Route Handler'a `try/catch`, `/api/reports/summary` ucuna `<= 731 gün` sınırı, `/api/reports/export-excel` ucuna DB tabanlı rate limit + IP'li AuditLog eklendi.
4. **Bağımlılık yamaları:** `next` ve `eslint-config-next` `16.5.2`, `effect` `^3.22.6` ve `unzipper` `^0.12.5` sürümlerine çekilerek kritik/yüksek `npm audit` bulguları sıfırlandı.

## 3. Route Handler Kontrol Tablosu (17 Dosya / 19 Uç)

| Yol | Metot | Oturum / Rol / IDOR | Zod | AuditLog | Durum |
|---|---|---|---|---|---|
| `/api/appointments/[id]/ics` | GET | `requireUser()` + `CUSTOMER` `requireCustomerId` IDOR | [x] `idParamSchema` | [x] `APPOINTMENT_ICS_EXPORTED` (+IP) | PASS |
| `/api/auth/[...all]` | GET / POST | Better Auth (`disableSignUp: true`, `no-store`) | [x] Better Auth | [x] Auth servisleri | PASS |
| `/api/cron/daily` | GET / POST | `CRON_SECRET` Bearer (`timingSafeEqual`) | [x] N/A | [x] Yapısal log + hata uyarısı | PASS |
| `/api/customers/import-template` | GET | `requireRole(["ADMIN", "OPERATOR"])` | [x] N/A | [x] N/A (statik şablon) | PASS |
| `/api/customers/[id]/kvkk-export` | GET | `requireRole(["ADMIN", "CUSTOMER"])` + IDOR | [x] `paramsSchema` | [x] `CUSTOMER_KVKK_EXPORTED` (+IP) | PASS |
| `/api/files/operation-photo/[fileId]` | GET | `requireUser()` + rol/IDOR + 5 dk imzalı URL | [x] `photoQuerySchema` | [x] Özel imzalı yönlendirme | PASS |
| `/api/finance/export-excel` | POST | `requireRole(["ADMIN"])` + DB rate limit | [x] `exportExcelSchema` | [x] `EXPORT` (+IP) | PASS |
| `/api/finance/export-statement` | POST | `requireRole(["ADMIN"])` + DB rate limit | [x] `bodySchema` | [x] `EXPORT` (+IP) | PASS |
| `/api/health` | GET | Kasıtlı genel (`SELECT 1`, sır yok) | [x] N/A | [x] N/A | PASS |
| `/api/pdf/customers/[id]/statement` | GET | `requireUser()` + `ADMIN` / sahip `CUSTOMER` | [x] `entityIdSchema` | [x] `PDF_EXPORTED` (+IP) | PASS |
| `/api/pdf/fields/[id]/spray-logs` | GET | `requireUser()` + `ADMIN`/`OPERATOR` / sahip `CUSTOMER` | [x] `querySchema` | [x] `PDF_EXPORTED` (+IP) | PASS |
| `/api/pdf/operations/[id]` | GET | `requireUser()` + `ADMIN` / sahip `CUSTOMER` | [x] `entityIdSchema` | [x] `PDF_EXPORTED` (+IP) | PASS |
| `/api/pdf/quotes/[id]` | GET | `requireUser()` + `ADMIN` / sahip `CUSTOMER` | [x] `entityIdSchema` | [x] `PDF_EXPORTED` (+IP) | PASS |
| `/api/pdf/transactions/[id]` | GET | `requireUser()` + `ADMIN` / sahip `CUSTOMER` | [x] `entityIdSchema` | [x] `PDF_EXPORTED` (+IP) | PASS |
| `/api/reports/export-excel` | GET | `requireRole(["ADMIN"])` + DB rate limit | [x] `querySchema` (≤731g) | [x] `REPORT_EXCEL_EXPORTED` (+IP) | PASS |
| `/api/reports/summary` | GET | `requireRole(["ADMIN"])` | [x] `querySchema` (≤731g) | [x] N/A (salt okunur) | PASS |
| `/api/webhooks/sms` | POST | HMAC-SHA256 (`timingSafeEqual`) | [x] `smsDeliveryWebhookSchema` | [x] Hatalı imzada `logger.warn` | PASS |

## 4. Server Action Kontrol Tablosu (21 Dosya / 101 Aksiyon)
Tüm Server Action'lar tek sarmalayıcı `safeAction()` (`src/server/action.ts`) üzerinden geçer: oturum/rol → Zod → iş mantığı → `AuditLog` → güvenli Türkçe hata.

| Dosya | Aksiyon Sayısı | Roller & IDOR | Zod | AuditLog | Durum |
|---|---|---|---|---|---|
| `appointment.actions.ts` | 8 | `ADMIN`/`OPERATOR` (kapasite/engel ayarları yalnız `ADMIN`) | [x] | [x] Tümü | PASS |
| `auth.actions.ts` | 5 | Public (DB rate limit + sahte hash) / `logout` `requireUser()` | [x] | [x] Giriş/2FA/Çıkış/Sıfırlama | PASS |
| `business-profile.actions.ts` | 2 | `ADMIN` (logo yükleme öncesi rol+5 MB kontrolü) | [x] | [x] Tümü | PASS |
| `customer-import.actions.ts` | 2 | `ADMIN`, `OPERATOR` (önizleme öncesi rol+5 MB kontrolü) | [x] | [x] Toplu aktarım | PASS |
| `customer.actions.ts` | 7 | `ADMIN`/`OPERATOR` (silme & KVKK anonimleştirme yalnız `ADMIN`) | [x] | [x] Tümü | PASS |
| `finance-advanced.actions.ts` | 10 | `ADMIN` (fiş yükleme öncesi rol+5 MB kontrolü) | [x] | [x] Tüm mutasyonlar | PASS |
| `finance.actions.ts` | 6 | `ADMIN` | [x] | [x] Tüm mutasyonlar | PASS |
| `inventory.actions.ts` | 9 | `ADMIN` (batarya/bakım/stok giriş-çıkış: `ADMIN`/`OPERATOR`, `ADJUST`: yalnız `ADMIN`) | [x] | [x] Tümü | PASS |
| `notification.actions.ts` | 9 | `ADMIN` (bildirim kutusu aksiyonları `user.id` kapsamlı) | [x] | [x] Ayar/şablon/gönderim | PASS |
| `operation.actions.ts` | 8 | `ADMIN` / atanmış `OPERATOR` (`assertOperationActorAccess` + foto öncesi rol+5 MB) | [x] | [x] Tüm mutasyonlar | PASS |
| `portal-appointment.actions.ts` | 3 | `CUSTOMER` (`requireCustomerId` + tarla/randevu sahiplik kontrolü) | [x] | [x] Tümü | PASS |
| `portal-invite.actions.ts` | 2 | Davet: `ADMIN`/`OPERATOR`; kabul: Public + DB IP rate limit | [x] | [x] Tümü | PASS |
| `pricing.actions.ts` | 3 | `ADMIN` | [x] | [x] Tümü | PASS |
| `public-appointment.actions.ts` | 1 | Public (IP+telefon DB rate limit + honeypot + Turnstile) | [x] | [x] `PUBLIC_APPOINTMENT_REQUESTED` | PASS |
| `quote.actions.ts` | 3 | `ADMIN` | [x] | [x] Tümü | PASS |
| `search.actions.ts` | 1 | `ADMIN`, `OPERATOR` | [x] | [x] N/A (salt okunur) | PASS |
| `season-plan.actions.ts` | 5 | `ADMIN` (`createFollowUp`: `ADMIN`/`OPERATOR`) | [x] | [x] Tümü | PASS |
| `security.actions.ts` | 6 | `requireUser()` (yalnız kendi `user.id` oturum/2FA/şifre kayıtları) | [x] | [x] Tümü | PASS |
| `spray-log.actions.ts` | 5 | `ADMIN`/`OPERATOR` (`assertOperationActorAccess`) + `CUSTOMER` geri bildirim IDOR | [x] | [x] Tüm mutasyonlar | PASS |
| `users.actions.ts` | 3 | `ADMIN` | [x] | [x] Tümü | PASS |
| `weather.actions.ts` | 3 | `ADMIN` (önizleme: `ADMIN`/`OPERATOR`) | [x] | [x] Ayar/erteleme | PASS |
