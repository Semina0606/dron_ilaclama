# FAZ 05 — Operasyon, Fiyat Motoru (Saat / Dönüm / Hibrit), Teklif
**Önkoşul:** Faz 4. **Kritik:** para hesabı burada başlar → önce test, sonra UI. **2 oturum (A: motor+operasyon, B: özel fiyat+teklif).**

## Oturum A — Motor & Operasyon
### Model
- [ ] `PricingSettings` (tek satır): hourlyRate, decareRate (`Decimal(12,2)`), vatRate (`Decimal(5,2)`), vatMode `INCLUDED|EXCLUDED`.
- [ ] `SprayingOperation`: customerId, fieldId, appointmentId?, operatorId, operationDate `@db.Date`, `durationHours` (uçuş/çalışma) + **`travelHours?` (yol/hazırlık, faturalanabilir bayrağıyla)**, sprayedDecare, pricingModel `PER_DECARE|HOURLY|HYBRID`, **snapshot:** birim fiyatlar + KDV, extraFee (açıklamalı), discount, subtotal, vatAmount, totalAmount, `dueType` (`FIXED|AT_HARVEST|ON_DELIVERY`) + `paymentDueDate?`, `chemicalSuppliedBy` (`BUSINESS|CUSTOMER`), status `PLANNED|IN_PROGRESS|COMPLETED|CANCELLED`, deletedAt. İndeks: `customerId`, `operationDate`, `status`, `operatorId`.
### Motor — `src/lib/pricing.ts` (saf fonksiyon, `Prisma.Decimal`)
- [ ] `PER_DECARE`: dönüm × dönüm fiyatı · `HOURLY`: (saat [+ faturalanabilirse yol saati]) × saat fiyatı · `HYBRID`: ikisinin toplamı.
- [ ] `+ extraFee − discount` (indirim ara toplamı geçemez, negatif toplam yok) → KDV dahil/hariç → `ROUND_HALF_UP` 2 hane.
- [ ] **Vitest (zorunlu):** her model, kuruş yuvarlama, KDV dahil/hariç, yol saati açık/kapalı, sıfır/negatif/aşırı değer, indirim>tutar.
- [ ] Sunucu doğrulaması (Zod): saat 0–24 (>0), dönüm > 0 ve makul üst sınır, fiyatlar ≥ 0. **İstemciden gelen toplam yok sayılır**; sunucu yeniden hesaplar ve snapshot yazar.
### Arayüz `/dashboard/operations`
- [ ] Yeni Operasyon: müşteri → tarla seçince dönüm otomatik dolar; **onaylı randevudan tek tıkla oluştur**; model seçildikçe **canlı** tutar önizlemesi (aynı `pricing.ts`); hassas komşu notu uyarı bandı.
- [ ] Liste: sayfalı; müşteri/tarih/durum/operatör filtresi; durum rozeti; `⋯` eylemleri.
- [ ] "Tamamlandı": onay diyaloğu; Faz 6'da **Alacak** oluşturma buraya bağlanır (`// TODO(FAZ6)` kancası). İptalde stok/alacak etkisi Faz 6–8'de geri alınır.
- [ ] OPERATOR yalnız kendine atanan operasyonları görür/günceller (başlat/tamamla, saat/dönüm, not, fotoğraf); **fiyat alanlarını göremez/değiştiremez**.
- [ ] Fiyat/birim değişikliği → AuditLog (eski/yeni).

## Oturum B — Özel Fiyat & Teklif
- [ ] `CustomerPriceOverride` (müşteriye özel saat/dönüm fiyatı, geçerlilik aralığı); motor önce özel fiyatı, yoksa genel fiyatı kullanır (snapshot'a yazar).
- [ ] `Quote` (teklif): müşteri veya potansiyel müşteri adı, dönüm/saat tahmini, motorla hesaplanan tutar, geçerlilik tarihi, durum `DRAFT|SENT|ACCEPTED|REJECTED|EXPIRED`; **kabul → randevu/operasyona dönüştür** (fiyat snapshot'ı teklifteki gibi). PDF çıktısı Faz 8'de.
- [ ] Vitest: özel fiyat önceliği, süresi dolmuş özel fiyat, teklif→operasyon tutar eşitliği.

## DoD
- [ ] Üç model kuruşu kuruşuna doğru (testler yeşil). Ayardaki fiyat değişince eski operasyon tutarı değişmez.
- [ ] Negatif/0 saat-dönüm sunucuda reddedilir; manipüle edilmiş toplam yok sayılır; OPERATOR fiyat göremez.
- [ ] `tsc` + `lint` + `build` + `test` ✓; `KONTROL_LISTESI.md` ✓.
