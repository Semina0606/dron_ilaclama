# FAZ 00 — Kararlar & Hazırlık (ajan değil, SEN)
**Amaç:** Kod yazılmadan önce sonradan pahalıya patlayacak kararları vermek. ~30 dk. Sonuçları `docs/KARARLAR.md` dosyasına 1 satır/madde yaz (ajan okusun).

## TODO
- [x] **Hosting + DB:** Vercel + Neon (önerilen, başlangıç ücretsiz/ucuz) · alternatif: kendi VPS. Veri yurt dışında barınabilir → KVKK aydınlatmasında belirt.
- [x] **Kimlik kütüphanesi:** Better Auth (önerilen; DB oturumu, iptal edilebilir) · Auth.js v5 (bakım modunda; seçilirse JWT + `proxy`'de edge-uyumlu bölünmüş config gerekir).
- [x] **Dosya depolama:** Cloudflare R2 veya S3 (özel bucket) — foto/fiş/logo için. Erişim anahtarlarını yalnız sır deposunda tut.
- [x] **Bot koruması:** Cloudflare Turnstile (veya hCaptcha) hesabı — herkese açık randevu formu için.
- [x] **Hata izleme:** Sentry (veya benzeri) hesabı; PII maskeleme açık.
- [ ] **Domain:** `drotar...` alan adı seç (HTTPS zorunlu).
- [ ] **E-posta:** Resend hesabı + gönderen alan adı doğrulama (SPF/DKIM).
- [ ] **SMS sağlayıcısı (Türkiye):** bir yerel sağlayıcı seç (ör. Netgsm, İleti Merkezi…), **gönderici başlığı (başlık onayı)** başvurusunu başlat — onay günler sürebilir. Hatırlatmanın "bilgilendirme" mi "ticari ileti" mi sayılacağını, **İYS** gerekliliğini sağlayıcıyla/hukuk danışmanıyla netleştir.
- [x] **WhatsApp:** Başlangıçta yalnızca "tek tıkla hazır mesajlı WhatsApp bağlantısı" (API yok). Otomatik WhatsApp için Meta onaylı şablon + işletme doğrulaması gerekir → sonraya bırak.
- [x] **Hava durumu:** Open-Meteo ücretsiz katmanı ticari kullanıma kapalı → ücretli plan al veya alternatif seç. Atıf (attribution) gerekir.
- [ ] **Fiyat varsayılanları:** saatlik ₺/saat, dönüm ₺/dönüm, KDV oranı ve KDV dahil/hariç. **KDV/fatura/e-belge durumunu mali müşavirinle doğrula** (bu uygulama ön muhasebedir, resmi muhasebe/e-fatura yerine geçmez).
- [ ] **Mevzuat (uygulama dışı kontrol):** pilot/operatör belgeleri, dron kayıt/izin, tarımsal ilaç ve uçuş izinleri için güncel kuralları resmi kurumlardan (SHGM, Tarım ve Orman Bakanlığı) doğrula.
- [ ] **KVKK:** müşteri aydınlatma metni taslağı + saklama süresi (mali müşavire danış).
- [ ] **İşletme verileri (Kurulum Sihirbazı için):** unvan, telefon, adres, IBAN, günlük kapasite (kaç ekip/dron), kapalı günler, randevu iptal süresi (kaç saat önce), sezon tarihleri, ürün bazlı tekrar ilaçlama aralıkları (boş bırakabilirsin).
- [ ] **Taşınacak veri:** mevcut müşteri/tarla listen Excel'de varsa Faz 4 şablonuna uygun hazırla.
- [ ] **Roller:** kaç operatör/pilot olacak? Müşteriler portala girecek mi yoksa sadece randevu formu mu? (Önerilen: ikisi de; portal davetle.)
- [ ] **Git:** repo aç, `main` korumalı, `.env` asla commit yok. Çalışma klasöründe zip içeriğini çıkar.
- [ ] **Yedek:** DB sağlayıcısının otomatik yedeğini ve geri yükleme prosedürünü not et.

## DoD
- [ ] `docs/KARARLAR.md` dolu; SMS başlık başvurusu ve domain işlemleri başlatıldı.
