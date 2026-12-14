---
trigger: always_on
---
# DROTAR — Para, Zaman, Veri Kuralları

## Para
- DB: `Decimal(12,2)`. Kod: `Prisma.Decimal`/`decimal.js` ile hesap, **`Number` ile para hesabı YASAK**. Yuvarlama: ROUND_HALF_UP, 2 hane.
- `Decimal` Client Component'e geçmez; `string` olarak serileştir. Girişte `string → Decimal` ayrıştır.
- Fiyat değişse de geçmiş operasyon bozulmaz: operasyon anında birim fiyat/KDV **snapshot** alınır.

## Muhasebe modeli (tek doğru kaynak)
- Operasyon tamamlanınca **Alacak (Receivable)** doğar — bu henüz GELİR değildir.
- Müşteri ödemesi = `Transaction(INCOME, customerId)`; bir veya birkaç alacağa **`Allocation(transactionId, receivableId, amount)`** ile dağıtılır. Dağıtılmamış kısım **avans**tır (müşteri lehine bakiye).
- Kalan = toplam − Σ allocation. Allocation ≤ kalan; Σ allocation ≤ ödeme tutarı. `OVERDUE` saklanmaz, vadeden **hesaplanır**.
- Müşteri bakiyesi = Σ alacak − Σ müşteri ödemesi (negatif = avans).
- Kayıt düzeltme: silme yerine **ters kayıt/iptal** + AuditLog nedeni. Kalıcı silme yok (`deletedAt`). Kilitli (kapatılmış) dönemde ADMIN + neden olmadan kayıt eklenmez/düzeltilmez.
- Çok tablolu yazımlar (operasyon+alacak+stok, ödeme+allocation) tek `prisma.$transaction` içinde. Stok eksiye düşmez.

## Zaman
- Saat dilimi `Europe/Istanbul` (UTC+3). Anlık zamanlar UTC saklanır; **vade/randevu günü** `@db.Date` (saatsiz).
- Vercel cron UTC çalışır: TR 09:00 = `0 6 * * *`. Tüm zamanlı işler tek `/api/cron/daily` içinde, birbirinden bağımsız ve idempotent.

## Biçim (tr-TR)
- `Intl.NumberFormat('tr-TR', {style:'currency', currency:'TRY'})` → `1.250,00 ₺`. Tarih `gg.aa.yyyy`. Dönüm: 2 hane.
- `<html lang="tr">`. Font `latin` + `latin-ext` (ş ğ ı İ ö ü ç). PDF'te Türkçe karakterli TTF göm.
- Telefon: `0 5xx xxx xx xx` gösterim, `+905xxxxxxxxx` saklama; doğrulama Zod'da.

## KVKK
- Müşteri formunda aydınlatma metni bağlantısı. Gereksiz kişisel veri toplama.
- Silme talebi: finansal satırlar kalır, kişisel alanlar anonimleştirilir (yasal saklama süresi için mali müşavire danış).
