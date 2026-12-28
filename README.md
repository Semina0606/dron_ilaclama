<div align="center">
  <img src="public/brand/drotar-logo.png" alt="DROTAR Logo" width="88" height="88" />
  <h1>DROTAR</h1>
  <p><strong>Tarımsal Dron İlaçlama Operasyon, Randevu ve Ön Muhasebe Yönetim Platformu</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-16.5-000000?logo=next.js&logoColor=white" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/React-19.3-149ECA?logo=react&logoColor=white" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5.9_Strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript Strict" />
    <img src="https://img.shields.io/badge/PostgreSQL-16+-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL" />
    <img src="https://img.shields.io/badge/Prisma-7.10-2D3748?logo=prisma&logoColor=white" alt="Prisma" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  </p>

  <p>
    <a href="KULLANMA_KILAVUZU.md"><strong>Kurumsal Kullanım Kılavuzu</strong></a> •
    <a href="docs/VERI_MODELI.md">Veri Modeli</a> •
    <a href="docs/GUVENLIK_KONTROL.md">Güvenlik Mimarisi</a> •
    <a href="docs/RUNBOOK.md">Operasyon Runbook</a>
  </p>
</div>

---

## Genel Bakış

**DROTAR**, tarımsal dron ilaçlama hizmeti sunan işletmelerin sahadaki uçuş operasyonlarını, müşteri ve tarla kayıtlarını, çevrimiçi randevu taleplerini, filo/ilaç stoklarını ve kuruş hassasiyetindeki ön muhasebe süreçlerini tek merkezden yönetmesi için tasarlanmış **çok kiracılı (multi-tenant) kurumsal bir web uygulamasıdır (PWA)**.

- **Saha & Yönetim Senkronizasyonu:** Yönetici (`ADMIN`), Saha Operatörü (`OPERATOR`) ve Çiftçi/Müşteri (`CUSTOMER`) için ayrıştırılmış rol tabanlı paneller (`/dashboard` ve `/portal`).
- **Kuruş Hassasiyetinde Ön Muhasebe:** `Decimal(12,2)` ve `Decimal.js` tabanlı fiyatlandırma, snapshot koruma, alacak-tahsilat dağıtımı (`Allocation`), avans takibi, çek yönetimi ve dönem kilidi.
- **Sıfır Güven (Zero-Trust) Mimarisi:** Her sunucu aksiyonunda oturum/rol doğrulaması, Zod şema denetimi, veritabanı tabanlı rate-limit, TOTP 2FA, imzalı özel dosya erişimi ve değiştirilemez `AuditLog` izi.

---

## Temel Özellikler

| Modül | Öne Çıkan Yetenekler |
| --- | --- |
| **Randevu & Kapasite Planlama** | Üyeliksiz randevu formu (`/randevu`), günlük uçuş kapasitesi kontrolü, rota/gün planlama, tek tıkla operasyona dönüştürme ve ilaçlama sonrası tarla kontrol hatırlatmaları. |
| **Müşteri & Tarla Yönetimi** | Çoklu tarla kartları (ada/parsel, dönüm, ürün tipi), **hassas komşu uyarısı**, müşteriye özel tarih aralıklı tarife tanımları, KVKK veri dışa aktarımı ve anonimleştirme. |
| **İlaçlama Operasyonları** | Dönüm, saat veya hibrit fiyatlandırma; kaydetmeden önce veya sonra **elle genel toplam / özel birim ücret düzenleme**; ilaçlama kayıt defteri; öncesi/sonrası saha fotoğrafları ve teklif yönetimi. |
| **Ön Muhasebe & Tahsilat** | Operasyon tamamlandığında otomatik **Alacak (`Receivable`)** doğumu, parçalı/otomatik tahsilat dağıtımı, avans mahsubu, ters kayıt (iptal) akışı, tekrarlayan sabit giderler ve aylık dönem kilidi. |
| **Ödeme Takibi & Bildirimler** | `0-30 / 31-60 / 61-90 / 90+` gün alacak yaşlandırma raporu, çek vade takibi, WhatsApp / E-posta / SMS hatırlatma şablonları ve uygulama içi anlık bildirim merkezi. |
| **Filo, Stok & Hava Uygunluğu** | Dron/batarya uçuş saati ve bakım eşiği takibi, eksiye düşmeyen ilaç/sarfiyat stok hareketleri, Open-Meteo tabanlı rüzgâr/sıcaklık uçuş uygunluğu analizi. |
| **Raporlar, Sezon & Belgeler** | **Tüm Gelir, Gider ve Eklenen Kayıtlar** birleşik dökümü, müşteri/bölge/ürün/dron/operatör kârlılık kırılımları, yıllık (YoY) karşılaştırma, Türkçe karakter gömülü PDF makbuzlar ve Excel aktarımı. |
| **Müşteri Portalı (`/portal`)** | Çiftçilere özel izole arayüzde tarla ekleme, randevu talebi açma, geçmiş ilaçlama kayıtlarını/fotoğraflarını görme, cari ekstre PDF indirme ve ödeme bildirimi gönderme. |

---

## Teknoloji Yığını

- **Çatı & Arayüz:** Next.js 16 (App Router, Server Actions, Turbopack), React 19, Tailwind CSS v4, shadcn/ui (`@base-ui/react`), Lucide Icons, Recharts, PWA
- **Veritabanı & ORM:** PostgreSQL 16+, Prisma ORM (`@prisma/adapter-pg`), `Decimal.js`
- **Kimlik Doğrulama & Güvenlik:** Better Auth (HttpOnly oturum, TOTP 2FA, şifre sıfırlama), Zod v4, CSP & güvenlik başlıkları, `sharp` ile EXIF/GPS temizleme ve magic-byte dosya doğrulama
- **Belge & Entegrasyonlar:** `@react-pdf/renderer` (Türkçe TTF gömülü PDF), `exceljs` (formül enjeksiyon korumalı akışkan Excel), S3 / Cloudflare R2 özel depolama, Resend (E-posta), Netgsm (SMS)
- **Kalite & Test:** Vitest (birim ve servis testleri), Playwright (uçtan uca ve erişilebilirlik testleri), ESLint 9, Strict TypeScript

---

## Hızlı Başlangıç

### 1. Ön Koşullar
- **Node.js** `>= 22.x`
- **PostgreSQL** `16+`

### 2. Kurulum

```bash
# Depoyu klonlayın
git clone https://github.com/Semina0606/dron_ilaclama.git
cd dron_ilaclama

# Bağımlılıkları yükleyin
npm install

# Ortam değişkenlerini oluşturun
cp .env.example .env
```

`.env` dosyasında en az aşağıdaki zorunlu alanları yapılandırın:

| Değişken | Açıklama |
| --- | --- |
| `DATABASE_URL` / `DIRECT_URL` | PostgreSQL bağlantı adresleri |
| `BETTER_AUTH_SECRET` | Oturum imzalama sırrı (en az 32 karakter) |
| `CRON_SECRET` | Günlük zamanlanmış görev (`/api/cron/daily`) doğrulama anahtarı (en az 16 karakter) |
| `APP_URL` / `NEXT_PUBLIC_APP_URL` | Uygulama kök adresi (yerelde `http://localhost:3000`) |

### 3. Veritabanı ve Çalıştırma

```bash
# Prisma istemcisini üretin ve migration'ları uygulayın
npm run db:generate
npx prisma migrate deploy

# (İsteğe bağlı) Örnek başlangıç verilerini yükleyin
npm run db:seed

# Geliştirme sunucusunu başlatın
npm run dev
```

Uygulama varsayılan olarak **`http://localhost:3000`** adresinde çalışır.

---

## Proje Dizin Yapısı

```text
├── docs/                     # Veri modeli, tasarım sistemi, güvenlik, yedekleme ve runbook dokümanları
├── e2e/                      # Playwright uçtan uca (E2E) ve erişilebilirlik testleri
├── prisma/                   # Prisma şeması, migration geçmişi ve seed betiği
├── public/                   # Marka varlıkları, PWA manifest ve ikonlar
└── src/
    ├── app/                  # Next.js App Router: (public), (auth), (dashboard), (portal) ve API rotaları
    ├── components/           # Modüler arayüz bileşenleri (operations, finance, reports, portal, ui)
    ├── lib/                  # Fiyat motoru, finans matematiği, tarih/para biçimleme ve Zod şemaları
    └── server/               # Katmanlı sunucu mimarisi: safeAction(), DAL yetki muhafızları, servisler ve PDF üretici
```

---

## Geliştirme ve Doğrulama Komutları

```bash
npm run dev          # Turbopack ile yerel geliştirme sunucusu
npx tsc --noEmit     # Strict TypeScript tip kontrolü
npm run lint         # ESLint kod kalitesi denetimi
npm test             # Vitest birim ve iş mantığı testleri
npm run test:e2e     # Playwright uçtan uca test paketi
npm run build        # Üretim (production) derlemesi
```

---

## Dokümantasyon

- **[Kullanma Kılavuzu](KULLANMA_KILAVUZU.md)** — Tüm ekranların ve iş akışlarının adım adım kullanıcı rehberi
- **[Veri Modeli](docs/VERI_MODELI.md)** — Veritabanı tabloları, ilişkiler ve muhasebe kuralları
- **[Tasarım Sistemi](docs/TASARIM_SISTEMI.md)** — Renk token'ları, tipografi, WCAG AA kontrast ve bileşen standartları
- **[Güvenlik Kontrolü](docs/GUVENLIK_KONTROL.md)** — Kimlik doğrulama, RBAC, IDOR ve veri güvenliği denetim ilkeleri
- **[Operasyon Runbook](docs/RUNBOOK.md)** & **[Yedekleme Rehberi](docs/YEDEKLEME.md)** — Canlı ortam işletim ve felaket kurtarma prosedürleri
