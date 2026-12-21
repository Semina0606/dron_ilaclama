# FAZ 02 — Giriş (E-posta/Şifre), Oturum, RBAC
**Amaç:** Doğru şifre → panele gir; yanlış şifre → "hatalı" de; brute-force koru; rol bazlı erişim.
**Önkoşul:** Faz 1. **Ek bağlam:** `@docs/TASARIM_SISTEMI.md` (yalnız §5 Giriş ekranı + §8) · `@docs/KONTROL_LISTESI.md` (Her mutasyon)

## Rol–Yetki matrisi
| Alan | ADMIN | OPERATOR | CUSTOMER |
|---|---|---|---|
| Dashboard finans özeti, Gelir-Gider, Excel, Raporlar, Ayarlar, Denetim | ✅ | ❌ | ❌ |
| Müşteri/Tarla (okuma) | ✅ | ✅ | ❌ |
| Operasyon | ✅ tümü | ✅ yalnız kendi atandıkları | ❌ |
| Randevu | ✅ yönet | ✅ görüntüle | ✅ yalnız kendi (`/portal`) |
| Ödeme/Alacak | ✅ | ❌ | ✅ yalnız kendi (okuma) |

## TODO
### Backend
- [x] Kimlik kütüphanesini kur (Faz 0 kararı); e-posta+şifre; kütüphanenin resmi şemasını Prisma'ya ekle; `role` alanı (`ADMIN|OPERATOR|CUSTOMER`), `mustChangePassword` bayrağı.
- [x] Cookie: `HttpOnly`, `Secure`, `SameSite=Lax`; oturum süresi: boşta 8 sa, mutlak 30 gün.
- [x] Giriş mantığı (`src/server/services/auth.service.ts`):
  - yanlış e-posta **veya** şifre → aynı mesaj `E-posta adresi veya şifre hatalı.`; var olmayan e-postada da sahte hash doğrula.
  - `ratelimit.hit("login:{ip}:{email}", 5, 900)`: aşılınca `Çok fazla hatalı deneme. Lütfen {n} dakika sonra tekrar deneyin.`; kullanıcıyı kalıcı kilitleme.
  - başarılı giriş: sayaç sıfırla + `AuditLog(LOGIN)`; başarısız: `AuditLog(LOGIN_FAILED, e-posta maskeli)`.
- [x] **2 adımlı doğrulama (TOTP + yedek kodlar):** ADMIN için etkinleştirilebilir/önerilen; kütüphanenin 2FA eklentisini kullan, kurulum kodu/QR yalnız bir kez gösterilir; devre dışı bırakma şifre ister.
- [x] Yeni cihaz/IP'den girişte kullanıcıya bilgilendirme e-postası; şifre değişince **diğer tüm oturumlar kapanır**.
- [x] Şifre politikası: min 10 karakter; yaygın/sızdırılmış şifre reddi (opsiyonel k-anonim HIBP).
- [x] **Şifre sıfırlama:** `/sifremi-unuttum` + `/sifre-sifirla/[token]` (Resend ile e-posta; tek kullanımlık, 30 dk; yanıt her zaman "e-posta varsa bağlantı gönderildi").
- [x] `prisma/seed.ts`: **şifre kodda YOK**; `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD` env'den okur, `mustChangePassword=true`. Demo veriyi yalnız dev'de oluştur.
### Koruma
- [x] `src/proxy.ts` (Next 16; eski sürümde `middleware.ts`): `/dashboard/*` ve `/portal/*` için oturumsuz → `/login`; **matcher** statik dosyaları hariç tutsun.
- [x] `src/server/dal/guards.ts`: `requireUser()`, `requireRole()`, `requireCustomerId()` (`Customer.userId = user.id` çözer). Tüm Server Action/Route Handler bunları **kendi içinde** çağırır (proxy tek başına yetmez).
- [x] Rol sonrası yönlendirme: ADMIN/OPERATOR → `/dashboard`, CUSTOMER → `/portal`.
- [x] Admin: kullanıcı yönetimi (operatör ekle, pasifleştir, rol değiştir → AuditLog) — `/dashboard/settings/users`.
### Arayüz
- [x] `/login` (iki kolon, bkz. Tasarım §5): Zod doğrulama, göz ikonlu şifre, `role="alert"` kırmızı hata kutusu, hata sonrası şifreyi temizle, spinner + çift tık koruması, "Şifremi unuttum".
- [x] `/dashboard/settings/security`: şifre değiştir (eski şifre iste), 2FA aç/kapat, aktif oturumlar (cihaz/son kullanım) ve "diğerlerini kapat".
### Test (Vitest)
- [x] 2FA: yanlış kod sınırı, yedek kodun tek kullanımlık olması · yanlış şifre mesajı · 5. hatada limit · var olmayan e-posta aynı mesaj · rol/IDOR guard birim testleri.

## DoD
- [x] Doğru bilgiyle `/dashboard` (veya `/portal`) açılır; yanlış şifrede net hata görünür.
- [x] 5 hatalı denemede geçici bekleme + geri sayım; admin hesabı kalıcı kilitlenmez.
- [x] Oturumsuz `/dashboard` → `/login`; CUSTOMER `/dashboard`'a giremez (sunucu 403/redirect).
- [x] `localStorage` içinde token/hassas veri yok. Testler geçiyor.
