# FAZ 09 — Saha Kayıtları, Raporlar, Sezon & Rota Planlama
**Amaç:** İşi sadece muhasebe değil, **saha operasyonu + karar destek** sistemine çevirmek.
**Önkoşul:** Faz 8. **Büyük faz → 3 oturum (A: kayıt defteri+foto, B: sezon+rota, C: raporlar).** Tablolar: `VERI_MODELI.md` Faz 9. Ek bağlam: `@docs/TASARIM_SISTEMI.md` §8.

## Oturum A — İlaçlama Kayıt Defteri & Fotoğraf
- [ ] `SprayLog` (operasyona 1:N): ürün adı, ruhsat no (opsiyonel), dönüm başına doz, dönüm başına su miktarı, hedef zararlı/hastalık, **rüzgâr, sıcaklık** (Faz 8'den öneri), hasat öncesi bekleme (gün) — alan/etiket bilgisine göre **kullanıcı girer**, uygulama mevzuatı yorumlamaz.
- [ ] Operasyon tamamlama akışına kayıt formu (OPERATOR sahada telefondan doldurur; büyük dokunma alanları, bottom sheet).
- [ ] **Tarla ilaçlama geçmişi** (tarla detayında zaman çizelgesi) ve yazdırılabilir/PDF **"İlaçlama Kayıt Raporu"** (tarla, tarih aralığı).
- [ ] **Hasat öncesi bekleme uyarısı:** tarlada son kayıttaki bekleme süresi dolmadan yeni ilaçlama/hasat planlanırsa bilgi bandı (bilgilendirme amaçlı, engellemez).
- [ ] **Önce/sonra fotoğrafları:** operasyona 1–6 foto (`FileAsset`, özel depolama, EXIF/GPS silinir); müşteri yalnız **kendi** operasyon fotoğraflarını portalda görür.
- [ ] **Müşteri memnuniyeti** (opsiyonel): iş bitince portalda 1–5 puan + yorum (`CustomerFeedback`, operasyon başına bir kez).

## Oturum B — Sezon Takibi & Rota/Gün Planı
- [ ] `FollowUp`: ilaçlama tamamlanınca tarla/ürüne göre "X gün sonra tekrar ilaçlama" önerisi (X, Ayarlar'da ürün bazlı şablon: varsayılan boş); günlük görev (Faz 7) vadesi gelen takip için admin bildirimi + müşteriye **onaylı** mesaj/randevu önerisi. Durum `OPEN|DONE|DISMISSED`.
- [ ] **Gün planı** `/dashboard/appointments/plan`: seçili günün onaylı randevuları bölgeye göre gruplanır, sürükle-bırak ile sıralanır (`DayPlan`/`DayPlanStop`), operatör atanır; toplam dönüm/tahmini saat; kapasite aşımı uyarısı; harita bağlantısı listesi (`https://www.google.com/maps/dir/...` bağlantısı — API anahtarı gerektirmez).
- [ ] OPERATOR kendi gün planını mobil kart görünümünde görür; "Başlat / Tamamla" tek dokunuş.
- [ ] Sezon özeti: "Bu sezon X müşteri, Y dönüm, Z ilaçlama" (Ayarlar'da sezon başlangıç–bitiş).

## Oturum C — Raporlar `/dashboard/reports` (ADMIN)
- [ ] **Kârlılık:** dönüm başına gelir ve maliyet (gider kategorileri dönemden dağıtılır), saat başına gelir, marj; **müşteri / bölge / ürün / dron / operatör** kırılımı.
- [ ] **Operatör raporu:** çalışılan saat, işlenen dönüm, operasyon sayısı (ücret/prim hesabı opsiyonel, yalnız ADMIN).
- [ ] **Yıl/sezon karşılaştırma:** geçen yıl aynı dönem ile gelir/gider/dönüm (Recharts, lazy).
- [ ] **En iyi/en riskli müşteriler:** ciro, ortalama ödeme süresi, geciken tutar (Faz 6 yaşlandırmasından).
- [ ] Her rapor: tarih aralığı, `Excel'e Aktar` (Faz 6 güvenlik kuralları), Skeleton/boş durum, sayfalama; ağır toplamlar DB'de `groupBy`.

## DoD
- [ ] Operatör sahadan kayıt+foto ekler; tarla geçmişi ve PDF kayıt raporu doğru; hasat öncesi bekleme bilgisi görünür; müşteri başkasının fotoğrafını göremez (test).
- [ ] Takip/yeniden ilaçlama önerisi bildirim olarak düşer; gün planı sürükle-bırak ile kaydedilir, kapasite aşımı uyarır.
- [ ] Raporlar tutarlı (toplamlar Faz 6 ekranlarıyla eşleşir — çapraz test), Excel'e aktarılabilir, OPERATOR/CUSTOMER `403` alır.
- [ ] `KONTROL_LISTESI.md` ✓.
