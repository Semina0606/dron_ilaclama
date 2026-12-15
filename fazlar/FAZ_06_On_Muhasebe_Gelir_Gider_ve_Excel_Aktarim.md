# FAZ 06 — Ön Muhasebe: Alacak, Tahsilat/Avans, Gelir-Gider, Excel
**Önkoşul:** Faz 5. **Büyük faz → 3 oturum (A: model+servis, B: ekran+Excel, C: ileri özellikler).** Kural: `@.agents/rules/03_para_zaman_veri.md`.

## Muhasebe modeli (tek doğru kaynak)
`Operasyon tamamlanır → Receivable (alacak)` · `Müşteri ödemesi = Transaction(INCOME, customerId)` · `Allocation` ile alacaklara dağıtılır · dağıtılmayan kısım **avans** · `Kalan = toplam − Σallocation` · `OVERDUE vadeden hesaplanır` · gelir yalnız tahsilat/elle gelir kaydıyla oluşur.

## Oturum A — Model & Servisler
- [x] `Receivable`: operationId unique, customerId, totalAmount, dueType, dueDate?, deletedAt. (Saklanan "ödenen/kalan" yok → aggregate.)
- [x] `Transaction`: type `INCOME|EXPENSE`, category (gelir: İlaçlama Hizmeti, Ek Hizmet, Avans/Kapora · gider: Yakıt/Jeneratör, Batarya/Yedek Parça, İlaç Alımı, Bakım/Onarım, Personel, Sigorta, Diğer), amount > 0, date, method `CASH|BANK_TRANSFER|CREDIT_CARD|CHECK`, customerId?, description, receiptFileId?, `reversesId?`, deletedAt, createdById. İndeks: `date`, `type`, `category`, `customerId`.
- [x] `Allocation(transactionId, receivableId, amount)`; kurallar: allocation ≤ kalan, Σallocation ≤ ödeme tutarı.
- [x] Faz 5 kancasını bağla: operasyon `COMPLETED` → `Receivable` (tek `$transaction`, aynı operasyona ikinci alacak oluşmaz). Operasyon iptali → alacak iptal (allocation varsa ters kayıt şart).
- [x] `finance.service.ts`: `addExpense`, `addIncome`, `recordCustomerPayment(customerId, amount, method, allocations[] | otomatik-en-eskiye)`, **`autoAllocateAdvance`** (yeni alacak doğunca mevcut avansı eskiden yeniye mahsup önerisi), `reverseTransaction(id, reason)` — **silme yok, ters kayıt**; hepsi AuditLog.
- [x] Vitest: kısmi tahsilat (10.000 ₺ borç, 4.000 tahsil → kalan 6.000), tek ödemeyle iki alacak kapatma, avans oluşumu ve mahsubu, fazla tahsilat/allocation reddi, ters kayıt, çift alacak engeli.

## Oturum B — Ekran & Excel
- [x] `/dashboard/finance` (yalnız ADMIN): dönem (Bu Ay/Geçen Ay/Bu Yıl/Özel) + tür/kategori/müşteri filtre; özet kartları (Gelir, Gider, Net, Marj%) `aggregate` ile; Recharts aylık gelir-gider + gider pastası (lazy).
- [x] Sayfalı tablo, `+ Gelir`/`+ Gider` modalları, **Tahsilat** modalı (müşteri seç → açık alacaklar listelenir, tutarı dağıt/otomatik).
- [x] Dashboard KPI + sparkline'ları gerçek veriyle doldur (`revalidateTag`); kart tıklaması filtreli listeye gider. Müşteri listesi **Bakiye** sütunu (negatif = avans, ayrı renk+etiket).
- [x] `POST /api/finance/export-excel` (ADMIN, `requireRole`, rate limit, tarih aralığı üst sınırı, streaming, AuditLog `EXPORT`): ExcelJS, **4 sekme** —
  1. `Özet Rapor` · 2. `Gelir-Gider Detay` (otomatik filtre, `SUBTOTAL(109,…)`, formül `result` değeri) · 3. `Bekleyen Alacaklar` (Müşteri, Telefon, Toplam, Ödenen, Kalan, Vade, Durum, **gecikme günü**) · 4. `Müşteri Bakiyeleri`.
- [x] Biçim: koyu başlık, `#,##0.00 "₺"`, sütun genişliği, dondurulmuş başlık; telefon metin hücresi.
- [x] **Güvenlik:** kullanıcı metni asla formül hücresi olmaz (string tipi) + `= + - @ \t \r` ile başlayanlara `'` önleme; sabit dosya adı `DROTAR_Rapor_{yyyy-MM-dd}.xlsx`.
- [x] Toast: "Excel dosyan indirildi." İndirme butonunda spinner.

## Oturum C — İleri Özellikler
- [x] **Müşteri ekstresi (cari hesap):** müşteri detayında Ödemeler sekmesi: borç/alacak/bakiye hareket listesi + `Excel'e Aktar` (PDF Faz 8).
- [x] **Alacak yaşlandırma raporu:** 0–30 / 31–60 / 61–90 / 90+ gün dilimleri (vade tarihinden hesaplanır), müşteri bazlı; Dashboard'da küçük özet.
- [x] **Çek takibi:** `method=CHECK` ise `checkNo`, `checkDueDate`, `checkStatus PENDING|CASHED|BOUNCED`; vadesi yaklaşan çek uyarısı; **karşılıksız** → otomatik ters kayıt + alacak yeniden açılır + AuditLog.
- [x] **Hasatta ödeme:** `dueType=AT_HARVEST` alacaklar tarihsiz listelenir, otomatik hatırlatma almaz; "vade tarihi belirle" aksiyonu.
- [x] **Tekrarlayan gider** (`RecurringExpense`: kira, sigorta, abonelik): her ay ilgili günde cron görevi taslak gider oluşturur (idempotent: `lastRunOn`), admin onaylar/düzenler.
- [x] **Gider fişi/fotoğraf** yükleme (`FileAsset`, özel depolama, imzalı URL).
- [x] **Dönem kilidi** (`PeriodLock`): ay kapatılınca o aya kayıt eklenemez/düzeltilemez; ADMIN neden + AuditLog ile geçici açabilir.

## DoD
- [x] Gelir/gider/tahsilat eklenince KPI ve tablolar güncellenir; "tamamlanmış ama tahsil edilmemiş" iş gelir sayılmaz; avans bakiyeye yansır.
- [x] Filtreli aralık `.xlsx` olarak iner, Excel'de hatasız açılır, formül enjeksiyonu testi (`=1+1`, `@SUM(1)`) metin kalır.
- [x] Silme yok: ters kayıt + AuditLog; kilitli dönemde yazma engelli; karşılıksız çek alacağı yeniden açar.
- [x] OPERATOR/CUSTOMER bu endpoint'lere `403` alır. Testler ✓; `KONTROL_LISTESI.md` ✓.
