<div align="center">
  <img src="public/brand/drotar-logo.png" alt="DROTAR Kurumsal Logo" width="84" height="84" />
  <h1>DROTAR — Kurumsal Kullanım ve İşletim Kılavuzu</h1>
  <p><strong>Tarımsal Dron İlaçlama Operasyon, Randevu, Filo-Stok ve Ön Muhasebe Yönetim Sistemi</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Belge_S%C3%BCr%C3%BCm%C3%BC-v1.0-141518" alt="Sürüm v1.0" />
    <img src="https://img.shields.io/badge/Kapsam-Y%C3%B6netici_%7C_Operat%C3%B6r_%7C_M%C3%BC%C5%9Fteri-b47d00" alt="Kapsam" />
    <img src="https://img.shields.io/badge/Standart-KVKK_%26_S%C4%B1f%C4%B1r_G%C3%BCven-1d4ed8" alt="Standart" />
  </p>

  <p>
    <a href="README.md">Proje Özeti (README)</a> •
    <a href="#bölüm-1--platform-mimarisi-ve-işletim-modeli">1. İşletim Modeli</a> •
    <a href="#bölüm-2--rol-ve-yetki-matrisi-rbac">2. Yetki Matrisi</a> •
    <a href="#bölüm-3--kurulum-sonrası-ilk-yapılandırma-ve-güvenlik">3. İlk Yapılandırma</a> •
    <a href="#bölüm-4--müşteri-tarla-ve-fiyatlandırma-hiyerarşisi">4. Müşteri & Tarife</a> •
    <a href="#bölüm-5--randevu-ve-saha-operasyon-yönetimi">5. Saha Operasyonları</a> •
    <a href="#bölüm-6--ön-muhasebe-tahsilat-ve-dönem-kapanışı">6. Ön Muhasebe</a> •
    <a href="#bölüm-7--filo-stok-ve-karar-destek-raporları">7. Filo & Raporlar</a> •
    <a href="#bölüm-8--müşteri-portalı-ve-kvkk-süreçleri">8. Portal & KVKK</a>
  </p>
</div>

---

## Bölüm 1 — Platform Mimarisi ve İşletim Modeli

**DROTAR**, tarımsal ilaçlama işletmelerinde saha operasyonları ile finansal kayıtlar arasındaki veri kopukluğunu ortadan kaldırmak üzere tasarlanmıştır. Sistem; talep toplama, kapasite planlama, saha uygulama, tahakkuk (alacak) ve nakit tahsilat aşamalarını tek bir denetlenebilir veri hattında birleştirir.

```mermaid
flowchart LR
  R["Randevu / Teklif"] --> P["Kapasite & Gün Planı"]
  P --> O["Saha Operasyonu"]
  O --> K["Kayıt Defteri & Görsel Kanıt"]
  K --> A["Alacak Tahakkuku (Receivable)"]
  A --> T["Tahsilat & Dağıtım (Allocation)"]
  T --> M["Birleşik Rapor & Dönem Kilidi"]
```

> [!IMPORTANT]
> **Tahakkuk ve Nakit Ayrımı İlkesi:** Operasyonun sahada tamamlanması bir **nakit gelir** değil, müşteri cari hesabında doğan bir **Alacak (`Receivable`)** kaydıdır. Nakit veya banka girişi yalnızca **Tahsilat (`Transaction: INCOME`)** kaydedildiğinde oluşur ve `Allocation` tablosu üzerinden ilgili alacaklara mahsup edilir. Bu mimari sayesinde ciro, kasa bakiyesi ve açık müşteri alacakları kuruş sapması olmadan izlenir.

---

## Bölüm 2 — Rol ve Yetki Matrisi (RBAC)

Her kullanıcı oturumu sunucu katmanında (`requireRole` ve organizasyon izolasyonu ile) doğrulanır. Aşağıdaki matris modül bazlı erişim sınırlarını tanımlar:

| Modül / İşlem Yetkisi | Yönetici (`ADMIN`) | Operatör (`OPERATOR`) | Müşteri (`CUSTOMER`) | Ziyaretçi |
| --- | :---: | :---: | :---: | :---: |
| Çevrimiçi Randevu Talebi Oluşturma (`/randevu`) | ✓ | ✓ | ✓ | ✓ |
| Genel Bakış, Kapasite ve Randevu Takvimi | Tam Yetki | Atanan Kayıtlar | Kendi Talepleri | — |
| Müşteri ve Tarla Kartı Tanımlama / Düzenleme | Tam Yetki | Görüntüleme | Kendi Tarlaları | — |
| Operasyon Başlatma, Saha Fotoğrafı ve İlaçlama Defteri | Tam Yetki | Atanan Operasyonlar | Salt Okunur | — |
| Birim Fiyat, İndirim ve **Genel Toplam** Belirleme | **Tam Yetki** | **Gizli (Erişemez)** | Kendi Makbuzu | — |
| Gelir, Gider, Tahsilat, Çek ve Dönem Kilidi | **Tam Yetki** | — | Kendi Cari Ekstresi | — |
| Filo Bakım ve İlaç Stok Hareketleri | Tam Yetki | Stok/Saha Girişi | — | — |
| Birleşik Gelir-Gider Dökümü ve Kârlılık Raporları | **Tam Yetki** | — | — | — |
| İşletme Ayarları, Kullanıcılar, Denetim İzi (`AuditLog`) | **Tam Yetki** | Kendi Güvenliği | — | — |

---

## Bölüm 3 — Kurulum Sonrası İlk Yapılandırma ve Güvenlik

Sistemi canlı kullanıma açarken yönetici hesabıyla sırasıyla aşağıdaki adımlar tamamlanmalıdır:

1. **İşletme ve Sezon Profili (`/dashboard/settings`):** Şirket unvanı, telefon, adres, resmi makbuzlarda görünecek **IBAN**, günlük maksimum uçuş kapasitesi (saat) ve aktif sezon başlangıç/bitiş tarihlerini kaydedin.
2. **Standart Tarife Tanımı (`/dashboard/settings/pricing`):** Varsayılan dönüm birim fiyatını, saatlik uçuş ücretini, KDV oranını ve KDV hesaplama modunu (*KDV Dahil* / *KDV Hariç*) belirleyin.
3. **Filo ve Stok Açılışı (`/dashboard/inventory`):** Aktif dronlarınızı (seri numarası, mevcut uçuş saati, bakım periyodu) ve ilaç/sarfiyat stoklarınızı kritik stok eşikleriyle birlikte tanımlayın.
4. **Personel ve Müşteri Daveti (`/dashboard/settings/users`):** Saha pilotları için `OPERATOR` hesapları oluşturun; müşterilerin kendi portallarına kayıt olabilmesi için **Şirket Davet Bağlantısını** paylaşın.
5. **İki Adımlı Doğrulama (`/dashboard/settings/security`):** Yönetici hesaplarında TOTP tabanlı 2FA doğrulamasını etkinleştirin ve tek kullanımlık yedek kurtarma kodlarını güvenli bir ortamda saklayın.

---

## Bölüm 4 — Müşteri, Tarla ve Fiyatlandırma Hiyerarşisi

### 4.1 Müşteri ve Parsel Kayıt Standardı (`/dashboard/customers`)
- Bir müşteriye sınırsız sayıda tarla bağlanabilir. Her tarla kartında **alan (dönüm)**, **ürün grubu**, **ada/parsel/konum notu** ve varsa **Hassas Komşu Uyarısı** (arıcılık, organik tarım, su havzası vb.) tutulur.
- Hassas komşu notu bulunan bir tarla operasyonda seçildiğinde sistem operatöre ve yöneticiye otomatik görsel uyarı üretir.

### 4.2 Fiyat Çözümleme Öncelik Sırası
Operasyon tutarı sunucuda `Decimal.js` (`ROUND_HALF_UP`, 2 ondalık) ile aşağıdaki öncelik sırasına göre hesaplanır ve **snapshot** olarak sabitlenir:

1. **Elle Belirlenen Genel Toplam (`MANUAL_TOTAL`):** Yönetici genel toplamı doğrudan girdiğinde en yüksek önceliğe sahiptir; KDV ve ara toplam bu tutardan geriye doğru ayrıştırılır.
2. **Operasyon Bazlı Özel Birim Ücret (`CUSTOM`):** Operasyon formunda girilen özel dönüm veya saatlik birim fiyat uygulanır.
3. **Müşteri Özel Tarifesi (`CUSTOMER_OVERRIDE`):** Müşteri kartında operasyon tarihini kapsayan özel fiyat tanımı varsa devreye girer.
4. **Genel İşletme Tarifesi (`GENERAL`):** Ayarlar ekranındaki standart tarife uygulanır.

> [!NOTE]
> **Fiyat Sabitleme Güvencesi:** Genel tarifede yapılan değişiklikler geçmiş veya mevcut operasyonların tutarlarını etkilemez; her operasyon oluşturulduğu andaki fiyat kopyasını muhafaza eder.

---

## Bölüm 5 — Randevu ve Saha Operasyon Yönetimi

### 5.1 Randevu Kabulü ve Kapasite Denetimi (`/dashboard/appointments`)
- Herkese açık formdan (`/randevu`) veya müşteri portalından gelen talepler **Onay Bekliyor** statüsünde düşer.
- Günlük toplam tahmini süre işletmenin günlük kapasitesini aştığında sistem kapasite aşım uyarısı verir. Onaylanan randevular tek tıkla operasyon formuna aktarılır.

### 5.2 Operasyon Oluşturma ve Genel Toplam Revizyonu (`/dashboard/operations`)
- **Kaydetmeden Önce Tutar Belirleme:** Operasyon formundaki **Canlı Tutar Önizlemesi** alanında birim fiyat, ekstra ücret ve indirim kalemleri anlık hesaplanır. Müşteriyle sabit bir paket tutar üzerinde anlaşılmışsa önizleme kartının altındaki **`Genel Toplam`** kutusuna net tutar doğrudan yazılır (*`Otomatiğe Dön`* düğmesiyle standart formül hesabına dönülebilir).
- **Kaydettikten Sonra Tutar Güncelleme:** Operasyon *Planlandı*, *Devam Ediyor* veya *Tamamlandı* statüsündeyken kart üzerindeki tutarın yanındaki **düzenleme (kalem) butonundan** ya da `...` → **`Genel Toplamı Düzenle`** menüsünden toplam tutar güncellenebilir.
  - Operasyon **Tamamlandı** statüsündeyse ilgili müşteri alacağı (`Receivable`) aynı veritabanı işlemi (`$transaction`) içinde güncellenir.
  - Muhasebe bütünlüğü gereği yeni toplam, söz konusu operasyona daha önce dağıtılmış tahsilat toplamından düşük olamaz ve kilitli dönemlerde değişiklik yapılamaz.

### 5.3 Hava Uygunluğu, Görsel Kanıt ve İlaçlama Kayıt Defteri
- **Meteorolojik Uygunluk:** Tarla koordinatı ve operasyon tarihine göre rüzgâr hızı ve sıcaklık değerlendirilerek *İlaçlamaya Uygun*, *Dikkatli Uçuş* veya *Uçuş Riskli* rozeti gösterilir.
- **Özel Saha Fotoğrafları:** Yüklenen öncesi/sonrası görseller magic-byte doğrulamasından geçer, EXIF/GPS meta verileri silinir ve yalnızca yetkili kullanıcılara kısa ömürlü imzalı URL ile sunulur.
- **Zirai İlaçlama Kayıt Defteri ve Tamamlama:** Ürün adı, ruhsat no, dönüm başı doz/su oranı, hedef zararlı ve **hasat öncesi bekleme günü** girilerek operasyon tamamlanır. Tamamlanan operasyon için **PDF Operasyon Makbuzu** üretilir ve varsa takip hatırlatması takvime işlenir.

---

## Bölüm 6 — Ön Muhasebe, Tahsilat ve Dönem Kapanışı

| İşlem Türü | Ekran | İşleyiş ve Muhasebe Etkisi |
| --- | --- | --- |
| **Tahsilat Kaydı** | `/dashboard/finance`, `/dashboard/payments` | Müşteri ödemesi açık alacaklara vade sırasıyla (FIFO) veya manuel tutarlarla dağıtılır. Açık borcu aşan kısım müşteri lehine **Avans** olarak izlenir. |
| **Gelir / Gider Girişi** | `/dashboard/finance` | Harici gelirler ve operasyonel giderler (*Yakıt, Batarya, İlaç, Bakım, Personel, Sigorta, Diğer*) ödeme yöntemi ve belge/fiş ekiyle kaydedilir. |
| **Sabit Gider Otomasyonu** | `/dashboard/finance` | Aylık tekrarlayan gider kuralları belirlenen günde otomatik **Taslak Gider** üretir; yönetici onayıyla deftere işlenir. |
| **Çek ve Yaşlandırma** | `/dashboard/payments` | Vadeli çeklerin durumu (*Beklemede, Tahsil Edildi, Karşılıksız*) ve geciken alacakların `0-30 / 31-60 / 61-90 / 90+` gün yaşlandırma dağılımı takip edilir. |
| **Ters Kayıt (İptal)** | `/dashboard/finance` | Onaylı finansal kayıtlar silinmez; gerekçe girilerek ters kayıt oluşturulur ve bağlı tahsilat dağıtımları güvenli biçimde geri alınır. |
| **Aylık Dönem Kilidi** | `/dashboard/finance` | Mutabakatı tamamlanan aylar kilitlenerek geçmiş döneme izinsiz kayıt eklenmesi veya tutar değiştirilmesi engellenir. |

---

## Bölüm 7 — Filo, Stok ve Karar Destek Raporları

### 7.1 Filo Bakım ve İlaç Stoku (`/dashboard/inventory`)
- Tamamlanan her operasyon dronun aktif uçuş saatini artırır; bakım eşiğine yaklaşıldığında bildirim merkezinde uyarı oluşur.
- Operasyonda kullanılan ilaç miktarları stoktan otomatik düşer; operasyon iptal edildiğinde ters stok hareketiyle envantere iade edilir. Stok bakiyesinin eksiye düşmesine izin verilmez.

### 7.2 Raporlar & Sezon Merkezi (`/dashboard/reports`)
- **Tüm Gelir & Giderler (Birleşik Kayıt Dökümü):** Varsayılan sekme olarak açılır. Sisteme eklenmiş tüm tahsilat/gelirleri, giderleri, taslak giderleri ve ilaçlama operasyonlarını kategori özetleriyle birlikte tek tabloda sunar. **`Tüm Eklenenler`** modunda tarih kısıtı olmaksızın tüm kayıtlar görüntülenir; **`Seçili Tarih Aralığı`**, tür filtresi ve anlık arama ile daraltılabilir.
- **Analitik Rapor Sekmeleri:** *Kârlılık Kırılımı* (Müşteri, Bölge, Ürün, Dron, Operatör), *Operatör Performansı*, *Yıllık (YoY) Dönem Karşılaştırması* ve *Müşteri Risk Analizi* tabloları tek tıkla **Excel (`.xlsx`)** formatında dışa aktarılır.

---

## Bölüm 8 — Müşteri Portalı ve KVKK Süreçleri

- **Müşteri Portalı (`/portal`):** Müşteriler yalnızca kendi hesaplarıyla ilişkili tarlaları, randevu taleplerini, tamamlanan ilaçlama fotoğraflarını/makbuzlarını ve güncel cari ekstrelerini görüntüler; banka transferleri sonrası **Ödeme Bildirimi** iletebilir.
- **Denetim İzi (`/dashboard/settings/audit`):** Giriş denemeleri, fiyat ve genel toplam revizyonları, tahsilatlar, ters kayıtlar ve dışa aktarımlar eski/yeni değerleriyle birlikte değiştirilemez (`append-only`) olarak kayıt altına alınır.
- **KVKK Uyumluluğu (`/dashboard/customers/[id]`):** İlgili kişi başvurularında müşteriye ait veriler yapılandırılmış formatta dışa aktarılabilir; silme taleplerinde yasal finansal toplamlar korunarak kişisel kimlik ve iletişim alanları geri döndürülemez biçimde anonimleştirilir.

---

## Ek — Hızlı Başvuru ve Sorun Giderme

<details>
  <summary><strong>Komut Paleti ve Klavye Kısayolları</strong></summary>
  <br />
  Herhangi bir yönetim ekranındayken <code>Ctrl + K</code> (macOS üzerinde <code>⌘ + K</code>) kısayoluyla Komut Paletini açarak müşteri kartlarına, randevulara ve tüm modüllere fare kullanmadan ulaşabilirsiniz.
</details>

<details>
  <summary><strong>Raporlarda beklediğim bir gelir veya gider kaydını göremiyorum, neyi kontrol etmeliyim?</strong></summary>
  <br />
  <strong>Raporlar &amp; Sezon → Tüm Gelir &amp; Giderler</strong> sekmesinde kapsam filtresinin <strong>Tüm Eklenenler</strong> konumunda olduğundan ve arama kutusunun boş olduğundan emin olun. Ayrıca tamamlanmış ancak henüz tahsilatı girilmemiş operasyonların nakit <em>Gelir</em> olarak değil, <em>Operasyon (Tamamlandı · Alacak)</em> etiketiyle listelendiğini unutmayın.
</details>

<details>
  <summary><strong>Tamamlanmış bir operasyonun genel toplamı neden belirli bir tutarın altına indirilemiyor?</strong></summary>
  <br />
  Söz konusu operasyondan doğan alacağa daha önce kısmi veya tam müşteri tahsilatı dağıtılmışsa, muhasebe denkliğini korumak için yeni genel toplam dağıtılmış tahsilat tutarının altına düşürülemez. Daha düşük bir tutara inmek gerekiyorsa önce ilgili tahsilat kaydına <strong>Gelir &amp; Gider</strong> ekranından ters kayıt uygulanmalıdır.
</details>

<details>
  <summary><strong>Mobil cihazlarda uygulama olarak kurulum (PWA)</strong></summary>
  <br />
  DROTAR sahada tablet ve akıllı telefonlarla tam uyumludur. Mobil tarayıcı menüsünden <strong>"Ana Ekrana Ekle"</strong> seçeneğiyle cihazınıza kurarak tam ekran modunda kullanabilirsiniz.
</details>
