---
trigger: always_on
---
# DROTAR — Güvenlik Kuralları (sıfır güven)

## Kimlik doğrulama
- Şifre: Argon2id veya bcrypt (cost ≥ 12) — kütüphanenin güvenli varsayılanı. Min 10 karakter, üst sınır ≥ 64. Düz metin asla.
- Giriş hatası **tek mesaj**: `E-posta adresi veya şifre hatalı.` (hesap var/yok sızdırma). Var olmayan e-postada da sahte hash karşılaştır (zamanlama farkı olmasın).
- Brute-force: **IP + e-posta anahtarıyla** DB tabanlı rate limit (serverless'ta bellek içi sayaç ÇALIŞMAZ). 15 dk'da 5 hata → geçici bekleme + geri sayım. Kullanıcı satırını kalıcı kilitleme (admin'i dışarıda bırakma saldırısı).
- Oturum: `HttpOnly`, `Secure`, `SameSite=Lax` cookie; DB'de tutulan, iptal edilebilir oturum tercih edilir. `localStorage`/`sessionStorage`'a token/hassas veri YASAK.
- ADMIN için TOTP tabanlı 2 adımlı doğrulama (yedek kodlarla) önerilir; şifre değişince diğer oturumlar kapanır.
- Şifre sıfırlama: tek kullanımlık, 30 dk geçerli, DB'de hash'li token; e-posta var/yok ayrımı yapma.

## Yetkilendirme
- Roller: `ADMIN`, `OPERATOR`, `CUSTOMER`. Matris `FAZ_02`'de.
- **Her** Server Action / Route Handler / veri fonksiyonu kendi içinde oturum+rol kontrolü yapar (`requireRole`). `proxy.ts` yalnızca ilk kapıdır; tek savunma olamaz (Next.js middleware atlatma açığı geçmişte yaşandı).
- IDOR: müşteri verisi `Customer.userId = session.user.id` ile **Customer.id çözülerek** filtrelenir. `user.id` ile `customerId` karıştırma.
- Müşteri arayüzü `/portal` altında, personel `/dashboard` altında; birbirinin layout'unu kullanmaz.

## Girdi / çıktı
- Her giriş sunucuda **Zod** ile doğrulanır (tip, aralık, uzunluk). İstemci doğrulaması sadece UX içindir.
- Yasak: `$queryRawUnsafe`, `dangerouslySetInnerHTML`, `eval`. Kullanıcı metni asla HTML/URL olarak güvenilmez.
- Para/toplam tutar **her zaman sunucuda** yeniden hesaplanır.
- Dışa aktarım (Excel/CSV): metin hücreleri string tipinde yazılır, `= + - @ \t \r` ile başlayan kullanıcı metni `'` ile önlenir; dosya adı sabit/sanitize.
- Herkese açık formlar (randevu talebi): Cloudflare Turnstile/hCaptcha + honeypot + rate limit.

## Dosya yükleme (fotoğraf, fiş)
- Özel (private) depolama + kısa ömürlü imzalı URL (≤5 dk); herkese açık bucket YOK. Yetki: dosyanın bağlı olduğu kaydı görebilen kişi görür.
- Sunucuda **magic-byte** ile tür doğrula (yalnız jpeg/png/webp/pdf), ≤5 MB, dosya adını yok say (rastgele anahtar), görsellerde **EXIF/GPS bilgisini sil**.

## Sır, log, başlıklar
- Sırlar yalnız `.env` (git'e girmez). `src/lib/env.ts` Zod ile doğrular. `NEXT_PUBLIC_` ile sır yayma.
- `AuditLog`: giriş/başarısız giriş, rol değişimi, gelir-gider ekle/sil/düzenle, fiyat değişimi, tahsilat, dışa aktarım (kim, ne zaman, eski/yeni değer, IP). Append-only. Log'a şifre/token/tam telefon yazma.
- Başlıklar: CSP (nonce), `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, HSTS, `Permissions-Policy`.
- Prod'da stack trace/DB hatası kullanıcıya gösterilmez; genel Türkçe hata + referans kodu.
- Cron/webhook: `Authorization: Bearer ${CRON_SECRET}`, sabit-zamanlı karşılaştırma, geçersizse `401`.
