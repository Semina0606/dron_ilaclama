# FAZ 07 — Vade Takibi, Otomatik Hatırlatma, Bildirim Merkezi, Günlük Görevler
**Amaç:** Kimden ne kadar alınacağını göster; vade yaklaşınca müşteriye otomatik SMS/e-posta; randevu hatırlatma; uygulama içi bildirimler.
**Önkoşul:** Faz 6 + Faz 0'daki SMS sağlayıcı/başlık onayı. **2 oturum (A: takip+mesaj, B: cron+bildirim merkezi).**

## Oturum A — Ödeme Takibi & Mesajlaşma
### Model (bkz. `VERI_MODELI.md` Faz 7)
- [x] `NotificationLog`: customerId, channel `SMS|EMAIL|WHATSAPP_LINK`, template, recipientMasked, status `SENT|FAILED|SKIPPED`, providerRef?, attempts, error?, `dedupeKey` **unique** (`{kind}:{entityId}:{yyyy-MM-dd}`) → mükerrer mesajı **DB seviyesinde** engeller.
- [x] `MessageTemplate` (Ayarlar'dan düzenlenir): `PAYMENT_DUE_SOON`, `PAYMENT_DUE_TODAY`, `PAYMENT_OVERDUE`, `APPOINTMENT_APPROVED`, `APPOINTMENT_REMINDER`, `APPOINTMENT_POSTPONED_WEATHER`, `OPERATION_COMPLETED`. Yalnız izinli değişkenler: `{Ad} {Tarih} {Dönüm} {KalanTutar} {Vade} {Firma} {Telefon}`; bilinmeyen değişken kaydedilemez; **SMS karakter/segment sayacı** (Türkçe karakter etkisi).
- [x] `ReminderSettings`: gün kuralları (varsayılan vadeden **3 gün önce**, **vade günü**, **3 gün sonra**), randevudan **1 gün önce**, kanallar, sessiz saat (09:00–20:00 TR), müşteri başına `reminderOptOut`.
### Ödeme Takip Merkezi `/dashboard/payments`
- [x] Renk+ikon kodlu liste: Gecikmiş · Önümüzdeki 7 gün · Tarihsiz (hasatta) · Tamamlanan (durum **hesaplanır**). Üstte toplam alacak + avans özeti.
- [x] Satır: Müşteri, Telefon, Operasyon tarihi, Toplam, Ödenen, **Kalan**, Vade, Son hatırlatma.
- [x] Aksiyonlar: **Tahsilat Ekle** (Faz 6) · **Şimdi Hatırlat** (kanal seç, mesaj önizleme, onay) · **WhatsApp'ta Aç** (`https://wa.me/<numara>?text=<url-encoded şablon>` — API yok).
- [x] Bildirim geçmişi sekmesi (kime/ne zaman/mesaj/durum), "Tekrar dene".
- [x] `notification.service.ts`: sağlayıcı arayüzü (`SmsProvider`, `EmailProvider`); gerçek sağlayıcı env ile; dev'de **konsol sürücüsü** (gerçek mesaj atma); hata → **üstel geri çekilme ile en çok 3 deneme**; sağlayıcı teslim raporu webhook'u varsa **imza doğrulamalı**.
- [x] Müşteri mesajında ödeme bilgisi (IBAN vb.) **BusinessProfile**'dan; koda gömülmez.

## Oturum B — Günlük Görev Çalıştırıcı & Bildirim Merkezi
- [x] **Tek cron** `GET /api/cron/daily`: `Authorization: Bearer ${CRON_SECRET}` sabit-zamanlı doğrulama → yoksa `401`. İçinde bağımsız görev kaydı (her biri kendi `try/catch`, idempotent, sonuç özeti loglanır): ① ödeme hatırlatmaları ② randevu hatırlatmaları ③ tekrarlayan gider taslakları (Faz 6) ④ tekrar ilaçlama takipleri (Faz 9) ⑤ **temizlik** (süresi dolmuş `RateLimit`, token, eski oturum) ⑥ kritik stok/bakım uyarıları (Faz 8).
- [x] `vercel.json` cron: `0 6 * * *` (= TR 09:00). Görev yarıda kesilirse ertesi gün güvenle devam eder (dedupeKey).
- [x] **Uygulama içi bildirim merkezi:** `InAppNotification` (yeni randevu talebi, geciken ödeme, çek vadesi, kritik stok, bakım yakın, SMS hatası); topbar zili + sayaç + "tümünü okundu yap"; tıklayınca ilgili sayfaya gider. Faz 4'teki `TODO(FAZ7)` kancasını bağla.
- [x] **SMS bakiye/hata alarmı:** art arda hata veya sağlayıcı bakiye düşüklüğü → admin bildirimi.
- [x] Vitest: tarih penceresi seçimi, dedupe, sessiz saat, opt-out, `AT_HARVEST` alacağa mesaj gitmemesi, değişken whitelist, görev hatasının diğer görevleri durdurmaması.

## DoD
- [x] Vadesi yaklaşan/geciken müşteriler `/dashboard/payments`'ta görünür; doğru tutar/vade ile mesaj gider; randevu öncesi hatırlatma gider.
- [x] Geçersiz `CRON_SECRET` → `401`. Aynı gün aynı borç/randevu için ikinci otomatik mesaj **gitmez**; opt-out edilene gitmez.
- [ ] Gerçek bir test numarasına SMS ve e-posta ulaştı (manuel doğrulama — prod `NETGSM_*` ve `RESEND_API_KEY` env'leri girildiğinde yapılır); bildirim zili gerçek olaylarla dolar.
- [x] `KONTROL_LISTESI.md` ✓.
