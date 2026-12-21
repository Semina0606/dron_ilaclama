# FAZ 04 — Müşteri, Tarla, Randevu (+ Müşteri Portalı)
**Önkoşul:** Faz 3. **Büyük faz → 3 oturum (A, B, C).** Tablolar: `VERI_MODELI.md` Faz 4.

## Oturum A — Müşteri & Tarla
- [x] `Customer` (+ `tags[]`: VIP, Peşin, Geç Öder; `reminderOptOut`, `consentAt`) ve `Field` (+ `sensitiveNeighborNote`: komşu arılık/hassas ürün/yerleşim uyarısı). İndeks: `customerId`, `deletedAt`, `fullName`.
- [x] `/dashboard/customers`: sunucu taraflı sayfalama + 300 ms debounce arama + etiket/bölge filtre; sütunlar: Ad, Telefon, Bölge, Tarla/Dönüm, Bakiye (Faz 6'ya kadar "—").
- [x] Ekle/Düzenle modalı (Zod: TR telefon, zorunlu alanlar); KVKK aydınlatma bağlantısı + `consentAt`.
- [x] Müşteri detayı sekmeleri: Genel · Tarlalar · Randevular · Operasyonlar · Ödemeler (sonraki fazlar doldurur). Tarla: dönüm > 0, ürün, konum metni/koordinat + **harita bağlantısı**, hassas komşu notu rozeti.
- [x] **Excel/CSV içe aktarma** (mevcut müşterini taşı): şablon indir → yükle → **önizleme + satır bazlı hata raporu** → onay; ≤2000 satır, ≤5 MB, telefon mükerrer kontrolü, tek `$transaction`, AuditLog.
- [x] Silme = soft delete + onay diyaloğu + AuditLog.
- [x] **Portal daveti:** "Portala davet et" → tek kullanımlık, süreli e-posta bağlantısıyla müşteri şifresini belirler; `Customer.userId` bağlanır.

## Oturum B — Randevu
- [x] `Appointment` (customerId, fieldId, date, timeSlot `MORNING|NOON|AFTERNOON`, estimatedDecare, serviceType, status `PENDING|APPROVED|COMPLETED|CANCELLED`, source, cancelReason?, preferredNote). `BlockedDate` (tatil/bakım/kapalı gün). İndeks: `date`, `status`, `customerId`.
- [x] **Kapasite & çakışma:** günlük/dilimlik kapasite (BusinessProfile: ekip/dron sayısı), `BlockedDate`'li günler seçilemez; kontrol+kayıt **tek transaction** (yarış durumu).
- [x] `/dashboard/appointments`: Liste + Takvim (lazy) görünümü; statü renkleri (ikonlu); tek tıkla `Onayla` / `Operasyona Dönüştür` / `Ertele` / `İptal` (neden zorunlu); bekleyen sayacı (sidebar rozeti).
- [x] **İptal/erteleme kuralı** (Ayarlar'dan): müşteri, randevudan en az X saat öncesine kadar portaldan kendisi iptal/erteleyebilir; sonrasında yalnız ADMIN.
- [x] Onaylanan randevu için **takvim dosyası (.ics)** indirme (müşteri ve admin).

## Oturum C — Portal & Herkese Açık Talep
- [x] **Müşteri portalı** `/portal/randevular`: giriş yapmış müşteri kendi tarlalarından seçip talep açar; yalnız **kendi** kayıtlarını görür (IDOR testi).
- [x] **Herkese açık talep formu** `/randevu`: ad, telefon, bölge, dönüm, tarih; **Turnstile/hCaptcha + honeypot + rate limit**; `PENDING` olarak düşer, admin müşteriye dönüştürür; yanıtta başka müşteri verisi sızmaz.
- [x] Durum değişince müşteriye e-posta (Resend); admin'e uygulama içi bildirim (Faz 7 tablosu gelince bağlanır — şimdilik `// TODO(FAZ7)`).

## DoD
- [x] Müşteri + çoklu tarla eklenir; Excel'den toplu aktarım hatalı satırı raporlar; müşteri randevu talep eder, admin onaylar, takvimde ve `.ics`'te görünür.
- [x] Kapasite dolu/kapalı güne randevu engellenir (eşzamanlı iki istekte de).
- [x] CUSTOMER başka müşterinin tarla/randevusuna erişemez (otomatik test); herkese açık form bot/spam'de rate limit'e takılır.
- [x] `KONTROL_LISTESI.md` ilgili bölümler ✓.
