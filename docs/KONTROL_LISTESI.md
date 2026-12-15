# DROTAR — Hata Önleme Kontrol Listesi
Her faz sonunda **yalnız ilgili bölümü** işaretle (hepsini yükleme).

## Her mutasyon (Server Action / Route Handler)
- [x] `safeAction()` içinde mi? Oturum + rol + Zod + AuditLog + Türkçe hata.
- [x] Başka kullanıcının kaydı için `id` ile erişim denendi mi (IDOR testi)?
- [x] Çift tıklama/yeniden gönderme güvenli mi (buton kilidi + sunucuda idempotency/unique)?
- [x] Para: `Decimal`, sunucuda yeniden hesap, negatif/0/aşırı değer reddi.
- [x] Birden çok tabloya yazıyorsa tek `$transaction`.
- [x] Başarısız durumda kullanıcıya anlamlı mesaj, log'da PII yok.

## Her liste / ekran
- [x] Skeleton + boş durum + hata durumu + sayfalama + filtre.
- [x] 360 px'te yatay taşma yok; klavye ile gezilebilir; odak halkası görünür.
- [x] Açık ve koyu tema; kontrast AA; durum = ikon + etiket.
- [x] Para rakamı alt satıra kırılmıyor; sağa hizalı, `tabular-nums`.

## Tarih / saat / biçim
- [x] Vade/randevu günü `@db.Date`; "bugün" hesabı `Europe/Istanbul`'a göre (UTC gece yarısı hatası yok).
- [x] `tr-TR` biçim; ş ğ ı İ ö ü ç ekranda, e-postada, SMS'te, PDF'te, Excel'de doğru.

## Sık yapılan hatalar (bilerek kontrol et)
- [x] `Decimal` Client Component'e prop olarak geçmiyor.
- [x] Prisma `findMany` sınırsız değil; N+1 yok.
- [x] `proxy.ts` matcher statik dosyaları hariç tutuyor; yetki yalnız proxy'de değil.
- [ ] Cron endpoint `Authorization: Bearer` + sabit-zamanlı karşılaştırma; her görev idempotent.
- [x] `.env` değerleri `NEXT_PUBLIC_` ile sızmıyor; sırlar log'da yok.
- [x] Seed'de sabit şifre yok; prod'da demo veri yok.
- [x] Önbellek: kişisel/finansal yanıtlar `no-store`; PWA bunları cache'lemiyor.
- [x] Silme = soft delete/ters kayıt; kilitli dönemde yazma engelli.

## Faz sonu komutu
`npx prisma validate && npx tsc --noEmit && npm run lint && npm run test && npm run build`
