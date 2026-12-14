# DROTAR — Faz 00 Kararlar

> Ajanlar tüm geliştirme fazlarında bu dosyayı tek karar kaynağı olarak okur. `[DOLDURULACAK]` / `[BAŞLATILACAK]` alanları netleştikçe güncellenir.

## Teknik Yığın & Servisler
- **Hosting + DB:** Vercel + Neon PostgreSQL (pooled URL; veri yurt dışında barınabilir → KVKK aydınlatmasında belirtilecek).
- **Kimlik kütüphanesi:** Better Auth (e-posta + şifre, DB oturumu, iptal edilebilir, 2FA).
- **Dosya depolama:** Cloudflare R2 (özel bucket + imzalı URL; fotoğraf/fiş/logo için; anahtarlar yalnızca sır deposunda/`.env`).
- **Bot koruması:** Cloudflare Turnstile (herkese açık randevu formu için).
- **Hata izleme:** Sentry (PII maskeleme açık).
- **E-posta:** Resend (gönderen alan adı SPF/DKIM doğrulaması domain sonrası yapılacak) — `[HESAP/DNS BEKLEMEDE]`.
- **SMS sağlayıcısı (TR):** Netgsm — gönderici başlığı başvurusu ve bilgilendirme/ticari ileti + İYS netleştirme `[BAŞLATILACAK]`.
- **WhatsApp:** Başlangıçta yalnızca tek tıkla hazır mesajlı WhatsApp bağlantısı (`wa.me`, API yok; otomatik Meta API sonraya bırakıldı).
- **Hava durumu:** Open-Meteo ücretli ticari plan + kaynak atfı (attribution) gösterimi.
- **Yedekleme:** Neon otomatik yedek / point-in-time recovery + geri yükleme prosedürü `[NEON KURULUMUNDA NOT EDİLECEK]`.

## Erişim, Roller & Domain
- **Domain:** `[DOLDURULACAK: örn. drotar.com.tr]` (HTTPS zorunlu) — `[ALINACAK]`.
- **Müşteri erişimi:** Herkese açık randevu formu + davetle açılan Müşteri Portalı.
- **Roller / Operatör sayısı:** Admin + `[DOLDURULACAK: kaç operatör/pilot olacak]`.

## Fiyatlandırma, Mevzuat & KVKK
- **Fiyat varsayılanları:** Saatlik `[DOLDURULACAK: ₺/saat]` · Dönüm `[DOLDURULACAK: ₺/dönüm]` · KDV `[DOLDURULACAK: %20, hariç/dahil]`. (Uygulama ön muhasebedir, resmi e-fatura/e-belge yerine geçmez; mali müşavirle doğrulanacak.)
- **Mevzuat (uygulama dışı):** Pilot/operatör belgeleri, dron kayıt/izin ve tarımsal ilaçlama/uçuş kuralları (SHGM, Tarım ve Orman Bakanlığı) `[KULLANICI DOĞRULAYACAK]`.
- **KVKK:** Müşteri aydınlatma metni (yurt dışı barındırma bilgisi dahil) + saklama süresi `[MALİ MÜŞAVİR/HUKUK İLE NETLEŞTİRİLECEK]`.

## İşletme Verileri (Kurulum Sihirbazı İçin)
- **Kimlik & İletişim:** Unvan `[DOLDURULACAK]` · Telefon `[DOLDURULACAK]` · Adres `[DOLDURULACAK]` · IBAN `[DOLDURULACAK]`.
- **Operasyon kuralları:** Günlük kapasite `[DOLDURULACAK: ekip/dron sayısı]` · Kapalı günler `[DOLDURULACAK]` · Randevu iptal süresi `[DOLDURULACAK: saat önce]`.
- **Sezon & Ürün aralıkları:** Sezon tarihleri `[DOLDURULACAK]` · Ürün bazlı tekrar ilaçlama aralıkları `[OPSİYONEL / BOŞ BIRAKILABİLİR]`.
- **Taşınacak veri:** Mevcut müşteri/tarla Excel listesi `[DOLDURULACAK: Yok / Var — Faz 4 şablonuna hazırlanacak]`.

## Depo & Sürüm Kontrolü
- **Git:** Proje kökünde yerel Git (`main` dalı) başlatıldı; `.env` dosyaları `.gitignore` ile engellendi. Uzak repo (`origin`) ve `main` dal koruması `[BAĞLANACAK]`.
