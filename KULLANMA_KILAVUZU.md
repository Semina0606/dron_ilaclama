<div align="center">
  <img src="public/brand/drotar-logo.png" alt="DROTAR Logo" width="84" height="84" />
  <h1>DROTAR — Kullanıcı El Kitabı</h1>
  <p><strong>Tarımsal Dron İlaçlama İşletmeleri İçin Adım Adım Operasyon, Randevu ve Ön Muhasebe Rehberi</strong></p>

  <p>
    <a href="#1-sistem-nasıl-çalışır-uçtan-uca-iş-akışı">İş Akışı</a> •
    <a href="#2-kullanıcı-rolleri-ve-paneller">Roller</a> •
    <a href="#3-adım-adım-temel-işlemler">Adım Adım Rehber</a> •
    <a href="#4-ekranlar-ve-modül-rehberi">Modüller</a> •
    <a href="#5-müşteri-portalı-rehberi">Müşteri Portalı</a> •
    <a href="#6-durum-rozetleri-ve-kısayollar">Kısayollar</a> •
    <a href="#7-sık-sorulan-sorular-sss">SSS</a>
  </p>
</div>

---

## 1. Sistem Nasıl Çalışır? (Uçtan Uca İş Akışı)

DROTAR, tarladan kasaya kadar tüm iş sürecini birbirine bağlı halkalar halinde yönetir. Hiçbir veriyi iki kez girmenize gerek kalmaz:

```mermaid
flowchart LR
  A["1. Randevu Talebi"] --> B["2. Onay & Gün Planı"]
  B --> C["3. İlaçlama Operasyonu"]
  C --> D["4. Saha Kaydı & Tamamlama"]
  D --> E["5. Otomatik Alacak Doğumu"]
  E --> F["6. Tahsilat & PDF Makbuz"]
  F --> G["7. Raporlar & Sezon Özeti"]
```

> [!IMPORTANT]
> **DROTAR Altın Muhasebe Kuralı:** Bir ilaçlama operasyonu tamamlandığında kasaya doğrudan nakit gelir yazılmaz; önce müşterinin cari hesabına **Alacak (Borç)** doğar. Müşteriden ödeme alındığında **Tahsilat (Gelir)** girilir ve bu alacaktan düşülür. Böylece *"Ne kadarlık iş yaptık?"* ile *"Kasaya gerçekte ne kadar para girdi?"* soruları birbirine asla karışmaz.

---

## 2. Kullanıcı Rolleri ve Paneller

Sistemde her kullanıcı yalnızca kendi görev alanına uygun ekranları görür:

| Rol | Giriş Sonrası Ekran | Ne Yapabilir? |
| --- | --- | --- |
| **Yönetici (`ADMIN`)** | `/dashboard` | Müşteri, tarla, randevu, operasyon, fiyatlandırma, tahsilat, gelir-gider, filo-stok, raporlar ve tüm işletme ayarlarını yönetir. |
| **Saha Operatörü (`OPERATOR`)** | `/dashboard` | Yalnızca kendisine atanan randevu ve operasyonları görür; uçuş süresi, ilaçlanan dönüm, öncesi/sonrası fotoğraf ve ilaçlama kayıt defterini doldurur. **Ücret ve kasa bilgilerini göremez.** |
| **Müşteri / Çiftçi (`CUSTOMER`)** | `/portal` | Kendi tarlalarını ekler, randevu talep eder, yapılan ilaçlamaların fotoğraflarını ve PDF makbuzlarını indirir, güncel borç/avans bakiyesini görür ve ödeme bildirimi gönderir. |
| **Ziyaretçi** | `/randevu` | Üye olmadan çevrimiçi ilaçlama randevu talebi bırakabilir. |

---

## 3. Adım Adım Temel İşlemler

### Senaryo A — Yeni İlaçlama Operasyonu Açma ve Ücreti Düzenleme

1. Sol menüden **İlaçlama Operasyonları** ekranına gidin ve sağ üstteki **`+ Yeni Operasyon`** butonuna tıklayın.
2. *(İsteğe bağlı)* Onaylı bir randevunuz varsa üstteki **Onaylı Randevudan Tek Tıkla Doldur** kutusundan seçin; müşteri, tarla, tarih ve dönüm otomatik dolar.
3. **Müşteri** ve **Tarla** seçin. Müşterinin kayıtlı tarlası yoksa tarla alanının sağ üstündeki **`+ Yeni Tarla Ekle`** bağlantısıyla pencereden çıkmadan tarlayı oluşturun.
4. **Operatör**, **Operasyon Tarihi**, **Fiyatlandırma Modeli** (*Dönüm Bazlı*, *Saat Bazlı* veya *Hibrit*), **İlaçlanan Dönüm** ve **Uçuş Süresi** bilgilerini girin.
5. **Müşteriden Tahsil Edilecek Ücreti Belirleme (3 Esnek Yöntem):**
   - **Standart Tarife:** Hiçbir özel alan doldurmazsanız sistem genel tarifeyi (veya müşteriye tanımlı özel fiyatı) otomatik hesaplar.
   - **Özel Birim Ücret / İndirim / Ekstra:** *Dönüm Ücreti*, *Saatlik Ücret*, *Ekstra Ücret* (örn. gece uçuşu) veya *İndirim* alanlarını doldurduğunuzda önizleme anında güncellenir.
   - **Genel Toplamı Elle Değiştirme:** **Canlı Tutar Önizlemesi** kartının en altındaki **`Genel Toplam`** kutusuna doğrudan anlaştığınız rakamı (örn. `8500`) yazabilirsiniz. Ara toplam ve KDV otomatik ayrıştırılır; **`Otomatiğe Dön`** butonuyla istediğiniz an standart hesaba dönebilirsiniz.
6. **`Operasyonu Kaydet`** butonuna basın.

> [!TIP]
> **Kaydettikten Sonra Tutarı Değiştirmek:** Operasyonu kaydettikten veya tamamladıktan sonra bile liste kartındaki tutarın yanındaki **kalem simgesine** (veya `...` menüsünden **Genel Toplamı Düzenle** seçeneğine) tıklayarak genel toplamı tek adımda güncelleyebilirsiniz. Operasyon tamamlanmışsa müşterinin alacak bakiyesi de otomatik güncellenir.

---

### Senaryo B — Sahada İlaçlamayı Tamamlama ve Kayıt Defteri

1. Operasyon kartındaki `...` menüsünden **`Operasyonu Başlat`** seçeneğiyle durumu *Devam Ediyor* yapın.
2. Saha kanıtı eklemek için `...` → **`Saha Bilgileri & Fotoğraflar`** penceresinden ilaçlama **Öncesi** ve **Sonrası** fotoğrafları yükleyin *(sistem fotoğraflardaki hassas GPS/EXIF verilerini otomatik temizler)*.
3. `...` → **`Tamamlandı İşaretle`** panelini açın:
   - Kullanılan zirai ilacın adı, ruhsat numarası, dönüm başı doz/su miktarı, rüzgâr hızı, sıcaklık ve **hasat öncesi bekleme süresini (gün)** girin.
   - İsterseniz tarla kontrolü için otomatik **Takip Hatırlatma Günü** belirleyin.
4. Onayladığınız anda:
   - Seçili dronun toplam uçuş saati otomatik artar,
   - Müşteri hesabına operasyon tutarı kadar **Alacak** kaydı düşer,
   - `...` → **`PDF Makbuz`** ile resmi görünümlü Türkçe operasyon makbuzu indirilebilir hale gelir.

---

### Senaryo C — Müşteriden Tahsilat Alma ve Gider Ekleme

1. Sol menüden **Gelir & Gider** (`/dashboard/finance`) veya **Ödeme Takibi** (`/dashboard/payments`) ekranına geçin.
2. **Müşteri Tahsilatı:** **`Tahsilat Al`** butonuna tıklayın → müşteriyi, tutarı ve ödeme yöntemini (*Nakit*, *Havale/EFT*, *Kredi Kartı*, *Çek*) seçin.
   - Sistem ödemeyi en eski vadeli açık alacaktan başlayarak otomatik dağıtır (isterseniz hangi operasyona ne kadar dağıtılacağını elle seçebilirsiniz).
   - Müşteri borcundan fazla ödeme yaptıysa kalan tutar otomatik olarak **Avans (Müşteri Lehine Bakiye)** olarak saklanır.
3. **Gider Kaydı:** **`Gider Ekle`** butonundan *Yakıt/Jeneratör*, *Batarya/Yedek Parça*, *İlaç Alımı*, *Bakım/Onarım*, *Personel*, *Sigorta* veya *Diğer* kategorisinde giderinizi kaydedin ve varsa fiş/fatura fotoğrafını ekleyin.

> [!WARNING]
> **Hatalı Kayıt Düzeltme (Ters Kayıt):** Ön muhasebe güvenliği gereği onaylanmış gelir/gider satırları kalıcı olarak silinmez. Yanlış girilen bir işlemin satır sonundaki **Ters Kayıt** butonuna tıklayıp nedenini yazarak kaydı muhasebe kurallarına uygun biçimde sıfırlayabilirsiniz.

---

### Senaryo D — Eklenen Tüm Gelir ve Giderleri Raporlarda Görme

1. Sol menüden **Raporlar & Sezon** (`/dashboard/reports`) ekranını açın.
2. İlk sekme olan **`Tüm Gelir & Giderler`** doğrudan açılır:
   - Üstteki 4 özet kartta **Toplam Gelir (Tahsilat)**, **Toplam Gider**, **Net Kasa** ve **Eklenen Operasyon Tutarları** yer alır.
   - Hemen altında **Gelir Kalemleri Özeti** ve **Gider Kalemleri Özeti** kategori bazında listelenir.
   - Tabloda sisteme eklenmiş tüm gelirler, giderler, taslak giderler ve operasyonlar kronolojik sırayla görünür.
   - **`Tüm Eklenenler`** seçiliyken tarih filtresine takılmadan sistemdeki her kayıt gösterilir; belirli bir aralığı süzmek için **`Seçili Tarih Aralığı`** düğmesine geçebilir veya arama kutusunu kullanabilirsiniz.
3. Diğer sekmelerden **Kârlılık Kırılımı** (*Müşteri, Bölge, Ürün, Dron, Operatör*), **Operatör Performansı**, **Yıl Karşılaştırması** ve **Müşteri Risk Analizi** raporlarını inceleyip sağ üstten **`Excel'e Aktar`** ile indirebilirsiniz.

---

## 4. Ekranlar ve Modül Rehberi

| Menü | Ne İşe Yarar? | Pratik İpucu |
| --- | --- | --- |
| **Genel Bakış** | Günlük operasyon özeti, kasa durumu, sezon ilerlemesi ve son müşteriler. | Hızlı işlem kartlarıyla tek tıkla yeni operasyon veya tahsilat başlatın. |
| **Randevular** | Bekleyen/onaylı talepler, günlük saat kapasitesi ve tarla takip uyarıları. | Günlük kapasite aşılırsa sistem uyarı verir; yoğun günlerde rota planını kullanın. |
| **Müşteriler & Tarlalar** | Müşteri profilleri, tarla listesi, özel fiyat tanımları ve cari ekstre. | Arıcılık veya organik tarım komşusu olan tarlalara **Hassas Komşu Uyarısı** ekleyin; operasyon açılırken kırmızı uyarı kutusu çıkar. |
| **İlaçlama Operasyonları** | Tüm planlı, devam eden ve tamamlanan uçuşlar + fiyat teklifleri. | Teklif hazırlayıp müşteri onayladığında tek tıkla operasyona dönüştürün. |
| **Gelir & Gider** | Kasa hareketleri, sabit/tekrarlayan aylık gider şablonları ve dönem kilidi. | Ay kapandığında **Dönem Kilidi** ekleyerek geçmiş aya yanlışlıkla kayıt girilmesini önleyin. |
| **Ödeme Takibi** | Vadesi geçen alacaklar, yaşlandırma tablosu, çekler ve ödeme hatırlatmaları. | Geciken müşterilere tek tıkla hazır şablonlu WhatsApp / E-posta hatırlatması gönderin. |
| **Filo & Stok** | Dron/batarya bakım sayaçları ve zirai ilaç/sarfiyat stok miktarları. | Kritik stok eşiği belirleyin; stok azaldığında sağ üst bildirim zilinde uyarı görünür. |
| **Raporlar & Sezon** | Birleşik gelir-gider dökümü, kârlılık analizleri ve Excel raporları. | Sezon başlangıç/bitiş tarihlerini Ayarlar'dan kendi bölgenize göre güncelleyin. |
| **Ayarlar** | İşletme bilgileri, IBAN, varsayılan tarife/KDV, personel, şablonlar ve denetim izi. | **Şirket Davet Bağlantısını** kopyalayıp WhatsApp'tan çiftçilerinize göndererek portala kendi kendilerine kayıt olmalarını sağlayın. |

---

## 5. Müşteri Portalı Rehberi (`/portal`)

Müşterileriniz kendi e-posta ve şifreleriyle giriş yaptığında yönetim panelini değil, sadeleştirilmiş **Müşteri Portalı**nı görür:

- **Tarlalarım:** Kendi tarlalarını (isim, dönüm, ürün tipi, konum/parsel notu) ekleyebilir.
- **Randevularım:** Tarlasını ve uygun tarihi seçerek yeni ilaçlama randevusu talep edebilir, onay durumunu takip edebilir.
- **İlaçlamalarım:** Tamamlanan operasyonların tarihini, uygulanan dönümü, saha fotoğraflarını ve **PDF Operasyon Makbuzunu** indirebilir.
- **Ödemelerim:** Güncel borç veya avans bakiyesini şeffaf biçimde görür, **Cari Ekstre PDF** belgesini indirir ve banka havalesi yaptığında **`Ödeme Bildirimi Gönder`** formuyla işletmeye haber verir.

---

## 6. Durum Rozetleri ve Kısayollar

### Üst Bar & Klavye Kısayolları
- **`Ctrl + K` (Mac'te `⌘ + K`):** Komut Paletini açar; müşteri adına, randevuya veya herhangi bir menüye saniyeler içinde geçiş yapar.
- **Bildirim Zili (Sağ Üst):** Okunmamış bildirim sayısını gösterir; bildirime tıklandığında ilgili kayda yönlendirir ve okundu işaretler.
- **Ay / Güneş Simgesi:** Açık tema (güneş altında yüksek saha kontrastı) ve koyu tema arasında geçiş yapar.

### Sık Karşılaşılan Durum Rozetleri
- **Planlandı / Devam Ediyor / Tamamlandı:** Operasyonun saha aşamasını gösterir (*yalnızca Tamamlandı durumunda müşteri alacağı doğar*).
- **İş Tesliminde / Sabit Vade / Hasatta Ödeme:** Alacağın tahsilat vadesi kuralını belirtir (*Hasatta Ödeme seçili kayıtlar vade tarihine kadar gecikmiş sayılmaz*).
- **İlaçlamaya Uygun / Dikkatli Uçuş / Uçuş Riskli:** Tarla konumu ve operasyon tarihine göre rüzgâr/sıcaklık sürüklenme riskini gösterir.

---

## 7. Sık Sorulan Sorular (SSS)

<details>
  <summary><strong>Tarife fiyatlarını Ayarlar'dan değiştirirsem geçmiş operasyonların tutarı bozulur mu?</strong></summary>
  <br />
  Hayır. DROTAR her operasyon oluşturulduğu anda birim fiyatları ve KDV oranını <em>snapshot (anlık kopya)</em> olarak sabitler. Ayarlar'dan yaptığınız fiyat artışları yalnızca yeni açılacak operasyonlara uygulanır; geçmiş kayıtlar ve müşteri bakiyeleri kuruşu kuruşuna korunur.
</details>

<details>
  <summary><strong>Tamamlanmış bir operasyonun fiyatında müşteriyle sonradan indirim/düzeltme anlaştık, ne yapmalıyım?</strong></summary>
  <br />
  <strong>İlaçlama Operasyonları</strong> listesinde ilgili operasyonun sağındaki tutarın yanında bulunan <strong>kalem simgesine</strong> tıklayın ve yeni <strong>Genel Toplam</strong> tutarını kaydedin. Sistem hem operasyon makbuzunu hem de müşterinin açık alacak bakiyesini otomatik günceller (halihazırda tahsil edilmiş tutardan daha düşük bir rakama indirilmesine ise muhasebe tutarlılığı için izin vermez).
</details>

<details>
  <summary><strong>Müşteri henüz iş yapılmadan kapora/avans verdi, sisteme nasıl girmeliyim?</strong></summary>
  <br />
  <strong>Gelir & Gider → Tahsilat Al</strong> ekranından müşteriyi seçip ödemeyi kaydedin. Açık bir alacak olmadığı için tutarın tamamı otomatik olarak müşteri lehine <strong>Avans</strong> yazılır. Daha sonra operasyon tamamlandığında müşteri detay sayfasından bu avansı tek tıkla yeni alacağa mahsup edebilirsiniz.
</details>

<details>
  <summary><strong>Telefon veya tabletten sahada uygulama gibi kullanabilir miyim?</strong></summary>
  <br />
  Evet. DROTAR <strong>PWA (Progressive Web App)</strong> desteklidir. Mobil tarayıcınızdan (Chrome / Safari) <em>"Ana Ekrana Ekle"</em> seçeneğini kullanarak tam ekran uygulama olarak çalıştırabilirsiniz; alt gezinme çubuğu ve büyük dokunmatik butonlar tek elle saha kullanımına göre tasarlanmıştır.
</details>
