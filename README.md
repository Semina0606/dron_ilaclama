[PROJE_MAKALESİ.MD.md](https://github.com/user-attachments/files/35977146/PROJE_MAKALESI.MD.md)
# Tarla Dron İlaçlama Operasyon ve Ön Muhasebe Yönetim Sistemi (AgroDrone ERP)

## 1. Proje Özeti

**Drotar** , tarımsal insansız hava araçları (İHA/Dron) ile ilaçlama, gübreleme ve tohumlama hizmeti veren işletmeler ve bireysel operatörler için geliştirilmiş bütünleşik bir **operasyon, randevu ve ön muhasebe yönetim sistemidir**. Sistem; saatlik çalışma ve dönüm (dekar) bazlı fiyatlandırma modellerini desteklerken, gelir-gider takibi, müşteri randevu yönetimi, otomatik ödeme hatırlatmaları ve Excel raporlama özelliklerini modern bir arayüzde birleştirir.

## 2. Problem Tanımı

Tarımsal dron ilaçlama sektörü hızla büyümesine rağmen, sahada hizmet veren işletmeler operasyonel ve finansal süreçlerini hâlâ geleneksel yöntemlerle (kağıt defter, düzensiz Excel tabloları, WhatsApp mesajları) yönetmektedir. Bu durum aşağıdaki temel problemlere yol açmaktadır:

* **Karmaşık Fiyatlandırma Hataları:** İşletmelerin hem saatlik çalışma süresi hem de ilaçlanan arazi büyüklüğü (dönüm/dekar) üzerinden farklı tarifelerle çalışması, manuel hesaplamalarda gelir kayıplarına ve müşteri anlaşmazlıklarına neden olmaktadır.

* **Tahsilat ve Cari Takip Zorluğu:** Tarımsal ödemelerin genellikle vadeli (hasat sonu vb.) olması sebebiyle, kimden ne kadar alacak olduğu unutulmakta ve ödeme günü yaklaşan müşterilere düzenli hatırlatma yapılamamaktadır.

* **Randevu ve Saha Çakışmaları:** Müşterilerin telefonla düzensiz randevu talep etmesi; aynı güne çakışan işler, eksik konum bilgisi ve verimsiz rota planlaması doğurmaktadır.

* **Raporlama Eksikliği:** Resmi muhasebe veya dönemsel analizler için verilerin hızlıca Excel formatına aktarılamaması zaman kaybı yaratmaktadır.

## 3. Çözüm Mimarisi

Önerilen sistem, web ve mobil uyumlu (responsive) modern bir bulut mimarisi üzerine inşa edilecektir. Kullanıcı dostu **Sol Menü (Sidebar)** yapısı sayesinde tüm modüllere tek tıkla erişim sağlanacaktır.

### 3.1. Güvenlik ve Kimlik Doğrulama

* **E-posta ve Şifre ile Giriş:** Rol tabanlı yetkilendirme (Yönetici/İşletme Sahibi, Dron Pilotu, Müşteri) ile güvenli oturum açma.

* **Hata Yönetimi:** Yanlış e-posta veya şifre girildiğinde kullanıcıyı açıkça uyaran (ör. *"E-posta veya şifre hatalı, lütfen tekrar deneyiniz."*), belirli sayıda hatalı denemede hesabı geçici olarak koruma altına alan güvenlik mekanizması ve "Şifremi Unuttum" akışı.

### 3.2. Uygulama Modülleri (Sol Menü Mimarisi)

Sol tarafta yer alan sabit navigasyon menüsüne tıklandığında ilgili çalışma alanı ana ekranda dinamik olarak açılacaktır:

1. **Özet Panel (Dashboard):** Günlük/aylık ilaçlanan toplam dönüm, toplam uçuş saati, bekleyen randevular, yaklaşan tahsilatlar ve anlık gelir-gider grafikleri.

2. **Randevu ve Operasyon Yönetimi:**

   * Müşterilerin kendi arayüzlerinden tarih, tarla konumu (parsel/GPS), ürün tipi ve dönüm bilgisi girerek randevu talep edebilmesi.

   * İşletme sahibinin randevuyu onaylaması, pilota ataması ve takvim üzerinde çakışmaları görmesi.

3. **Fiyatlandırma ve İş Emri Hesaplama:**

   * **Hibrit Ücretlendirme:** İş bazında *Dönüm × Birim Fiyat* veya *Çalışma Saati × Saatlik Ücret* (veya ikisinin kombinasyonu) seçenekleriyle otomatik tutar hesaplama.

4. **Gelir-Gider ve Ön Muhasebe:**

   * Tüm tahsilatların (nakit, havale, çek/senet) ve giderlerin (yakıt, batarya, yedek parça, ilaç, personel) detaylı tablolar halinde listelenmesi.

   * Tarih aralığı, müşteri veya kategori bazlı filtreleme.

   * **Tek Tıkla Excel Aktarımı (`.xlsx`):** Gelir-gider tablolarının, cari hesap ekstrelerinin ve operasyon raporlarının muhasebeciye veya arşive uygun formatta Excel'e dışa aktarılması.

5. **Müşteri (Cari) ve Otomatik Bildirim Yönetimi:**

   * Her müşteriye ait bakiye, geçmiş ilaçlama kayıtları ve vade tarihleri.

   * **Otomatik Ödeme Hatırlatıcı:** Ödeme vadesine belirli günler kala (ör. 3 gün kala, ödeme günü ve gecikme durumunda) müşteriye otomatik olarak **SMS, WhatsApp veya E-posta** üzerinden *"Sayın \[Müşteri Adı\], \[Tarih\] tarihli ilaçlama hizmetine ait \[Tutar\] TL ödemenizin vadesi yaklaşmaktadır"* şeklinde bildirim gönderimi.

### 3.3. Sistemi Tamamlayan Ek Özellikler (Katma Değerli Modüller)

Sektörel ihtiyaçları tam karşılamak amacıyla sisteme aşağıdaki kritik modüller de entegre edilmelidir:

* **Hava Durumu ve Uçuş Güvenliği Entegrasyonu:** Randevu alınan tarlanın konumuna göre rüzgar hızı ve yağış durumunu çekerek dron uçuşuna uygunluk uyarısı verme.

* **Dron Filo ve Bakım Takibi:** Dronların toplam uçuş saati, batarya şarj döngü sayıları, pervane/nozul değişim zamanları ve arıza kayıtları.

* **İlaç ve Stok Yönetimi:** İşletmenin kendi temin ettiği tarım ilaçlarının ve sarf malzemelerinin (yapıştırıcı, gübre vb.) stok takibi ve kritik stok uyarısı.

* **Parsel ve Harita Entegrasyonu (GIS):** İlaçlanan tarlaların harita üzerinde işaretlenmesi, gelecek sezonlarda aynı tarla için hızlı tekrar randevu oluşturulması.

* **Dijital İş Teslim Fişi (PDF):** İlaçlama tamamlandığında müşteriye WhatsApp/E-posta ile gönderilebilen, yapılan işin özetini ve tutarını içeren dijital makbuz.

### 3.4. Önerilen Teknoloji Yığını (Tech Stack)

* **Ön Yüz (Frontend):** React.js / Next.js veya Vue.js + Tailwind CSS (Hızlı ve modern sol menülü arayüz için).

* **Arka Yüz (Backend):** Node.js (Express/NestJS) veya Python (FastAPI/Django).

* **Veritabanı:** PostgreSQL (İlişkisel muhasebe ve cari verileri için yüksek güvenilirlik).

* **Raporlama:** SheetJS (`xlsx`) veya ExcelJS kütüphanesi.

* **Bildirim Servisleri:** Netgsm / Twilio (SMS), WhatsApp Business API, Nodemailer (E-posta).

* **Zamanlanmış Görevler (Cron Jobs):** Ödeme vadesi yaklaşan müşterileri her sabah otomatik tarayıp mesaj atan arka plan servisi.

## 4. Hedef Kitle

Bu sistem, tarımsal havacılık ekosistemindeki şu gruplara hitap etmektedir:

1. **Bireysel Dron İlaçlama Operatörleri:** Kendi dronu ile sezonluk tarla ilaçlama hizmeti veren, gelir-giderini ve alacaklarını düzenli takip etmek isteyen girişimciler.

2. **Tarımsal Dron Filosu İşleten Şirketler:** Birden fazla dron ve pilotla çalışan, randevu ve personel koordinasyonuna ihtiyaç duyan profesyonel tarım firmaları.

3. **Ziraat Mühendisliği ve Tarım Danışmanlık Ofisleri:** Çiftçilere hem ilaç satışı hem de dronla uygulama hizmeti sunan işletmeler.

4. **Çiftçiler ve Tarım Kooperatifleri (Son Kullanıcılar):** Online randevu alarak tarlasının ne zaman ilaçlanacağını ve güncel borç durumunu şeffafça takip etmek isteyen üreticiler.

## 5. Kazanımlar ve Beklenen Etkiler

Sistemin devreye alınmasıyla birlikte işletmeler ve müşteriler açısından ölçülebilir kazanımlar elde edilecektir:

* **Finansal Şeffaflık ve Kârlılık Artışı:** Gelir-gider dengesinin anlık izlenmesi ve saatlik/dönüm bazlı doğru fiyatlandırma sayesinde gelir kaçakları önlenir.

* **Tahsilat Hızında Artış:** Otomatik ödeme hatırlatma mesajları sayesinde unutulan veya geciken alacakların tahsilat süresi kısalır, nakit akışı güçlenir.

* **Operasyonel Verimlilik:** Randevu çakışmalarının bitmesi ve harita/hava durumu desteğiyle günlük ilaçlanan dönüm kapasitesi artar.

* **Zaman Tasarrufu:** Excel'e tek tıkla veri aktarımı ve otomatik hesaplamalar sayesinde muhasebe ve evrak işlerine harcanan süre %70'e varan oranda azalır.

* **Kurumsal İmaj ve Müşteri Memnuniyeti:** Müşterilerin online randevu alabilmesi, dijital iş fişi ve düzenli bilgilendirme mesajları alması işletmeye olan güveni ve müşteri sadakatini artırır.
