# DROTAR — Kullanma Kılavuzu

**DROTAR**, tarımsal dron ilaçlama işletmeleri için geliştirilmiş **randevu yönetimi, saha operasyon takibi, ön muhasebe (alacak/tahsilat/gider), filo-stok yönetimi ve müşteri portalı** platformudur.

---

## 1. Yerel Kurulum ve Çalıştırma

### Gereksinimler
- **Node.js** `>= 22`
- **PostgreSQL** `16+`

### Adım Adım Başlatma
1. Bağımlılıkları yükleyin:
   ```bash
   npm install
   ```
2. `.env.example` dosyasını `.env` olarak kopyalayıp veritabanı ve oturum anahtarlarını doldurun (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `CRON_SECRET`).
3. Prisma istemcisini üretin ve veritabanı şemasını uygulayın:
   ```bash
   npm run db:generate
   npx prisma migrate deploy
   ```
4. (İsteğe bağlı) Başlangıç verilerini yükleyin:
   ```bash
   npm run db:seed
   ```
5. Geliştirme sunucusunu başlatın:
   ```bash
   npm run dev
   ```
   Tarayıcıdan `http://localhost:3000` adresini açın.

---

## 2. Kullanıcı Rolleri ve Erişim Alanları

| Rol | Erişim Adresi | Yetki Özeti |
| --- | --- | --- |
| **Yönetici (`ADMIN`)** | `/dashboard` | Tüm operasyon, müşteri, tarife, gelir-gider, tahsilat, rapor, ayar ve kullanıcı yönetimi yetkilerine sahiptir. |
| **Operatör (`OPERATOR`)** | `/dashboard` | Kendisine atanan randevu ve ilaçlama operasyonlarını görür; saha süresi, dönüm, fotoğraf, ilaçlama kayıt defteri ve stok hareketi girer. Finansal tutarları görmez. |
| **Müşteri (`CUSTOMER`)** | `/portal` | Kendi tarlalarını, randevu taleplerini, tamamlanan ilaçlama kayıtlarını, cari ekstresini, ödeme bildirimlerini ve PDF belgelerini görüntüler. |
| **Ziyaretçi (Herkese Açık)** | `/`, `/randevu` | Üye olmadan çevrimiçi ilaçlama randevu talebi oluşturabilir. |

---

## 3. Giriş, Kayıt ve Güvenlik (`/login`, `/kayit`)

- **Kayıt Olma:** `/kayit` ekranından **Yönetici** (yeni işletme hesabı) veya **Müşteri** sekmesi seçilerek hesap oluşturulur. Şifre en az **10 karakter** olmalıdır.
- **Şirket Davet Bağlantısı:** Yönetici, **Ayarlar** ekranındaki davet bağlantısını müşterileriyle paylaşarak müşterilerin doğrudan işletmeye bağlı kayıt olmasını sağlayabilir.
- **İki Adımlı Doğrulama (2FA):** Yönetici ve personel, **Sağ Üst Profil Menüsü → Güvenlik Ayarları** (`/dashboard/settings/security`) üzerinden TOTP doğrulama uygulamasını ve yedek kodlarını etkinleştirebilir.
- **Hızlı Arama (Komut Paleti):** Üst bardaki arama kutusuna tıklayarak veya `Ctrl+K` / `⌘K` kısayoluyla müşteri, randevu ve ekranlara anında geçebilirsiniz.
- **Bildirim Zili:** Sağ üstteki zil simgesinden yeni randevu talepleri, vadesi gelen alacaklar, kritik stok, bakım ve takip uyarıları okunup ilgili ekrana tek tıkla gidilebilir.

---

## 4. Yönetim Paneli Modülleri (`/dashboard`)

### 4.1 Genel Bakış (`/dashboard`)
- Günlük/aylık özet KPI kartları, yaklaşan randevular, son eklenen müşteriler, sezon özeti ve hızlı işlem kısayolları yer alır.

### 4.2 Randevular (`/dashboard/appointments`)
- Web sitesinden (`/randevu`), müşteri portalından (`/portal/randevular`) veya yönetici tarafından eklenen talepler listelenir.
- **Günlük Kapasite & Rota Planı:** Günlük maksimum uçuş saati kapasitesi kontrol edilir; onaylanan randevular tek tıkla **İlaçlama Operasyonuna** dönüştürülür.
- **Takip (Kontrol) Hatırlatmaları:** İlaçlama sonrası tarla kontrol zamanı gelen müşterilere bildirim gönderilir.

### 4.3 Müşteriler & Tarlalar (`/dashboard/customers`)
- Müşteri kartı oluşturma, bölge/iletişim bilgileri ve müşteriye ait **birden fazla tarla** (ada/parsel, dönüm, ürün tipi, **hassas komşu uyarısı**) tanımlama yapılır.
- Müşteri detay sayfasından (`/dashboard/customers/[id]`):
  - **Özel Fiyat Tanımı:** Belirli tarih aralığı için müşteriye özel dönüm veya saatlik birim fiyat atanabilir.
  - **Cari Ekstre & Manuel Alacak:** Müşterinin tüm borç/ödeme hareketleri incelenir, manuel alacak eklenebilir, PDF/Excel ekstre indirilebilir.
  - **KVKK İşlemleri:** Kişisel veri dışa aktarımı ve anonimleştirme işlemleri yönetilir.

### 4.4 İlaçlama Operasyonları (`/dashboard/operations`)
- **Yeni Operasyon Oluşturma:**
  - Onaylı bir randevudan tek tıkla veya doğrudan müşteri ve tarla seçilerek oluşturulur (müşterinin tarlası yoksa form içinden **+ Yeni Tarla Ekle** ile anında açılır).
  - **Fiyatlandırma Modelleri:** *Dönüm Bazlı*, *Saat Bazlı* veya *Hibrit (Dönüm + Saat)* seçilebilir; ekstra ücret ve indirim girilebilir.
  - **Özel Ücret ve Genel Toplamı Elle Değiştirme:**
    - Kaydetmeden önce dönüm/saatlik birim ücreti değiştirebilir veya **Canlı Tutar Önizlemesi** içindeki **Genel Toplam** kutusuna doğrudan müşteriden tahsil edilecek net toplam tutarı yazabilirsiniz (*Otomatiğe Dön* ile varsayılan hesaba sıfırlanır).
    - Kaydettikten sonra (operasyon *Planlandı*, *Devam Ediyor* veya *Tamamlandı* durumundayken) kart üzerindeki tutarın yanındaki **kalem simgesine** veya `...` menüsündeki **Genel Toplamı Düzenle** seçeneğine tıklayarak genel toplamı güncelleyebilirsiniz. Tamamlanmış operasyonlarda yeni tutar müşteri alacak bakiyesine otomatik yansır.
- **Saha Akışı ve Tamamlama:**
  - Operasyon başlatılır (`Devam Ediyor`), öncesi/sonrası saha fotoğrafları (EXIF/GPS temizlenmiş özel depolama) ve **İlaçlama Kayıt Defteri** (kullanılan ürün, doz, su miktarı, rüzgâr, sıcaklık, hasat öncesi bekleme günü) işlenir.
  - **Tamamlandı İşaretle** tıklandığında dron uçuş saati güncellenir ve müşteri adına otomatik **Alacak (`Receivable`)** kaydı doğar.
  - `...` menüsünden Türkçe karakter destekli **PDF Makbuz** indirilebilir; ayrıca **Teklifler** sekmesinden müşteriye fiyat teklifi hazırlanıp operasyona çevrilebilir.

### 4.5 Gelir & Gider (`/dashboard/finance`)
- **Muhasebe Kuralı:** Operasyon tamamlandığında **Alacak** doğar; müşteriden ödeme alındığında **Tahsilat / Gelir** oluşur ve açık alacaklara dağıtılır (fazlası müşteri lehine **avans** olur).
- **Tahsilat, Gelir ve Gider Ekleme:** Nakit, Havale/EFT, Kredi Kartı veya Çek yöntemiyle kayıt açılır; fiş/fatura görseli veya PDF'i eklenebilir.
- **Kayıt Düzeltme & Dönem Kilidi:** Muhasebe güvenliği gereği kayıtlar kalıcı silinmez; **Ters Kayıt** ile iptal edilir. Ay sonu kontrolleri tamamlanan aylar **Dönem Kilidi** ile kapatılabilir.
- **Sabit / Tekrarlayan Giderler:** Aylık düzenli gider şablonları tanımlanıp taslaklardan tek tıkla onaylanabilir.

### 4.6 Ödeme Takibi (`/dashboard/payments`)
- Açık ve vadesi geçmiş tüm müşteri alacakları, **Yaşlandırma Raporu** (`0-30`, `31-60`, `61-90`, `90+` gün), **Çek Takibi** ve müşteri bazlı bakiyeler izlenir.
- Vadesi yaklaşan veya geciken alacaklar için WhatsApp / E-posta / SMS şablonlarıyla **Ödeme Hatırlatması** gönderilebilir ve gönderim geçmişi takip edilir.

### 4.7 Filo & Stok (`/dashboard/inventory`)
- **Dron ve Batarya Filosu:** Uçuş saati, bakım aralığı ve bakım geçmişi takip edilir; bakım eşiği yaklaştığında sistem bildirim üretir.
- **İlaç ve Sarfiyat Stoku:** Stok giriş/çıkış hareketleri ve kritik stok eşiği izlenir (stok eksiye düşmez; operasyon iptalinde stok otomatik iade edilir).

### 4.8 Raporlar & Sezon (`/dashboard/reports`)
- **Tüm Gelir & Giderler (Birleşik Döküm):** Sisteme eklenen tüm gelirler, giderler, taslak giderler ve ilaçlama operasyonları tek tabloda listelenir. Varsayılan **Tüm Eklenenler** görünümüyle tarih sınırı olmadan eklenen her kayıt ve kategori toplamları incelenebilir; **Seçili Tarih Aralığı**, tür filtresi (*Tümü / Gelirler / Giderler / Operasyonlar*) ve arama kutusuyla süzülebilir.
- **Analitik Sekmeler:** *Kârlılık Kırılımı* (Müşteri, Bölge, Ürün, Dron, Operatör), *Operatör Performansı*, *Geçen Yıl Aynı Dönem (YoY) Karşılaştırması* ve *Müşteri Risk Analizi* yer alır. Sağ üstten tüm rapor **Excel'e Aktar** ile indirilebilir.

### 4.9 Ayarlar (`/dashboard/settings`)
- **İşletme Profili & Sezon:** Şirket unvanı, IBAN, adres, günlük çalışma kapasitesi ve sezon tarihleri güncellenir.
- **Tarife & Fiyatlandırma:** Varsayılan dönüm ücreti, saatlik ücret, KDV oranı ve KDV dahil/hariç modu ayarlanır (geçmiş operasyonların snapshot fiyatları etkilenmez).
- **Kullanıcı Yönetimi, Bildirim Şablonları, Denetim Kayıtları (`AuditLog`) ve Bakım Modu** bu menü altından yönetilir.

---

## 5. Müşteri Portalı (`/portal`)

Müşteri hesabıyla giriş yapıldığında yalnızca müşterinin kendi kayıtları görüntülenir:
- **Özet & Operasyonlarım:** Tamamlanan ve planlanan ilaçlamalar, saha fotoğrafları ve operasyon PDF makbuzları.
- **Tarlalarım & Randevularım:** Yeni tarla ekleme ve yeni ilaçlama randevusu talep etme.
- **Ödemelerim (`/portal/payments`):** Güncel borç/avans bakiyesi, cari ekstre PDF indirme ve havale/EFT sonrası **Ödeme Bildirimi** gönderme.

---

## 6. Sık Kullanılan Komutlar

| Komut | Açıklama |
| --- | --- |
| `npm run dev` | Yerel geliştirme sunucusunu başlatır (`http://localhost:3000`). |
| `npm run build && npm run start` | Üretim (production) derlemesi alır ve çalıştırır. |
| `npx tsc --noEmit` | TypeScript tip doğrulamasını çalıştırır. |
| `npm run lint` | ESLint kod kalite kontrolünü çalıştırır. |
| `npm test` | Vitest birim ve servis testlerini çalıştırır. |
| `npm run test:e2e` | Playwright uçtan uca (E2E) testlerini çalıştırır. |
