# FAZ 08 — Sektörel Pro Özellikler (Hava, Filo, Stok, PDF, PWA)
**Önkoşul:** Faz 7 (bildirim merkezi + günlük görevler). **Büyük faz → 3 oturum (A: Hava, B: Filo+Stok, C: PDF+PWA).**

## Oturum A — Hava durumu & uçuş uygunluğu
- [ ] `weather.service.ts`: Open-Meteo (**ticari plan/anahtar**, Faz 0) — tarla koordinatı veya ilçe merkezinden saatlik rüzgâr, sıcaklık, yağış olasılığı. Sonuç **1 saat cache** (koordinat yuvarlanmış anahtarla); hata/limitte son başarılı veri + "güncel olmayabilir" uyarısı. Ekranda "Weather data by Open-Meteo.com" atfı.
- [ ] **Uygunluk rozeti** (Tasarım §2; eşikler `Ayarlar`'dan değiştirilebilir, aşağıdakiler **örnek varsayılan**; ilaç etiketi/mevzuat kurallarını esas al):
  🟢 rüzgâr < 12 km/s ve yağış yok → "İlaçlamaya Uygun" · 🟡 12–18 → "Dikkatli Uçuş" · 🔴 > 18 veya yağış → "Uçuş Riskli / Sürüklenme Riski".
- [ ] Rozeti Dashboard ve Randevu/Operasyon formunda göster; saatlik mini grafik (lazy).
- [ ] **Hava nedeniyle erteleme önerisi:** önümüzdeki 48 saatte onaylı randevusu olan günlerde tahmin riskliyse admin'e bildirim + tek tıkla "Ertele ve müşteriye bildir" (`APPOINTMENT_POSTPONED_WEATHER` şablonu, onay diyaloğu; otomatik erteleme YOK).
- [ ] Operasyon kaydedilirken o anki rüzgâr/sıcaklık `SprayLog`'a (Faz 9) otomatik önerilir.
## Oturum B — Filo & stok (`/dashboard/inventory`)
- [ ] `Drone` (model, seriNo unique, toplamUçuşSaati, sonBakım, sonrakiBakımSaati, durum), `Battery` (kod, döngü sayısı, sağlık %), `MaintenanceLog`.
- [ ] Operasyon tamamlanınca dron uçuş saati artar; bakım eşiğine yaklaşınca Dashboard uyarı kartı.
- [ ] `ChemicalStock` (ad, birim L/Kg, mevcut, kritikEşik, birimMaliyet) + **`StockMovement`** (IN/OUT/ADJUST, miktar, operationId?, neden). Mevcut stok = hareketlerden türetilir/aynı transaction'da güncellenir.
- [ ] Operasyona ilaç miktarı girilince stok düşümü **aynı `$transaction`**'da; **stok eksiye düşmez**; operasyon iptalinde ters hareket.
- [ ] Kritik seviye altı uyarı kartı. (Opsiyonel) pilot belgesi/sigorta/ruhsat bitiş tarihi hatırlatması.
## Oturum C — PDF makbuz & PWA
- [ ] Operasyon makbuzu, tahsilat makbuzu, **teklif** (Faz 5) ve **müşteri ekstresi** (Faz 6) için PDF (`@react-pdf/renderer`): logo, işletme bilgisi, müşteri, tarih, saat/dönüm dökümü, KDV, toplam. **Türkçe karakterli TTF göm** (varsayılan PDF fontlarında ş ğ ı İ bozulur). Yetki: ADMIN, ve müşteri **yalnız kendi** makbuzu.
- [ ] PWA: `manifest.json` (ad DROTAR, ikonlar, `theme_color:#15803D`), service worker. **Yalnız statik varlıklar cache'lenir; oturumlu/finansal sayfalar ve API yanıtları ASLA cache'lenmez** (ortak cihaz gizliliği). Çevrimdışıyken üstte "Çevrimdışı moddasın" bandı; çevrimdışı yazma yok.

## DoD
- [ ] Randevu/operasyon ekranında güncel rüzgâr + uygunluk görünür; eşikler Ayarlar'dan değişir.
- [ ] Stok operasyonla düşer, eksiye inmez, iptalde geri gelir; kritik uyarı çalışır.
- [ ] PDF Türkçe karakterlerle doğru; başka müşterinin makbuzu `403`; teklif ve müşteri ekstresi PDF'i çalışıyor.
- [ ] Riskli hava günü erteleme önerisi bildirimi düşüyor; müşteriye mesaj yalnız admin onayıyla gidiyor.
- [ ] Ana ekrana eklenebilir; çıkış yapılınca önbellekte kişisel veri kalmaz.
