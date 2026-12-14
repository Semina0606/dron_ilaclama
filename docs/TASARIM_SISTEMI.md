# DROTAR Tasarım Sistemi

Görsel referans: `docs/drotar-stil-onizleme.html` (tarayıcıda aç). Logo: `public/brand/drotar-logo.svg`.
Karakter: **güvenilir + modern AgriTech** — bento kart ızgarası, yüzen koyu orman yeşili menü, ferah yüzeyler, amber vurgu, büyük yumuşak köşeler, mikro-animasyonlar, ⌘K komut paleti.

## 1. Renk token'ları (`src/app/globals.css`, tek kaynak)
Kontrast değerleri WCAG hesabıyla doğrulandı.

```css
:root {
  --bg:#F8FAFC; --surface:#FFFFFF; --surface-2:#F1F5F9; --border:#E2E8F0;
  --control-border:#64748B;            /* form kenarı ≥3:1 */
  --text:#0F172A; --muted:#475569;     /* 17:1 / 7.6:1 */
  --primary:#15803D; --primary-hover:#166534; --on-primary:#FFFFFF; /* 5.0:1 / 7.1:1 */
  --primary-soft:#ECFDF5; --primary-ink:#166534;
  --accent:#B45309; --accent-fill:#F59E0B; --accent-soft:#FFFBEB; --accent-ink:#92400E; /* amber METİN = 700 (5.0:1) */
  --danger:#B91C1C; --danger-soft:#FEF2F2; --danger-ink:#991B1B;
  --info:#1D4ED8; --info-soft:#EFF6FF; --info-ink:#1E40AF;
  --ring:#16A34A;
  --sidebar-bg:#052E16; --sidebar-text:#D1FAE5; --sidebar-muted:#86EFAC; --sidebar-active:#FBBF24; /* 13:1 / 10.6:1 */
  --radius:20px; --radius-sm:12px; --radius-lg:28px;
  --grad-brand:linear-gradient(135deg,#166534 0%,#0F766E 100%); /* üstünde beyaz metin: 5.5–7.1:1 */
  --glass:color-mix(in srgb,var(--surface) 82%,transparent);
  --ease:cubic-bezier(.2,.8,.2,1); --dur:180ms;
  --shadow:0 1px 2px rgb(15 23 42/.05),0 8px 24px rgb(15 23 42/.06);
  --shadow-lg:0 12px 40px rgb(15 23 42/.14);
}
.dark {
  --bg:#020617; --surface:#0F172A; --surface-2:#1E293B; --border:#1E293B;
  --control-border:#94A3B8; --text:#F1F5F9; --muted:#94A3B8;
  --primary:#34D399; --primary-hover:#6EE7B7; --on-primary:#022C22;  /* 7.9:1 */
  --primary-soft:#052E1A; --primary-ink:#6EE7B7;
  --accent:#FBBF24; --accent-soft:#2A1B05; --accent-ink:#FCD34D;
  --danger:#F87171; --danger-soft:#2A0A0A; --danger-ink:#FCA5A5;
  --info:#60A5FA; --info-soft:#0B1B3A; --info-ink:#93C5FD;
  --ring:#34D399; --sidebar-bg:#031A0D; --grad-brand:linear-gradient(135deg,#0B3B1F 0%,#0B3B36 100%);
  --shadow:0 1px 2px rgb(0 0 0/.4),0 8px 24px rgb(0 0 0/.35);
}
```

## 2. Durum rozetleri (renk + ikon + etiket — sadece renk yetmez)
| Durum | İkon (lucide) | Etiket | Renk |
|---|---|---|---|
| Ödendi / Tamamlandı | `CheckCircle2` | Ödendi | primary-soft / primary-ink |
| Vadesi yaklaşıyor | `Clock` | X gün kaldı | accent-soft / accent-ink |
| Gecikmiş | `AlertTriangle` | X gün gecikti | danger-soft / danger-ink |
| Bekliyor / Randevu | `CalendarClock` | Onay bekliyor | info-soft / info-ink |
| Uçuş uygun / dikkat / riskli | `Wind` | İlaçlamaya Uygun / Dikkatli Uçuş / Riskli | primary / accent / danger |

## 3. Tipografi
- Font: **Inter** (`next/font/google`, `subsets:['latin','latin-ext']`, `display:'swap'`). Marka yazısı `DROTAR`: 800 ağırlık, harf aralığı `0.08em`.
- Ölçek: H1 28/36 · H2 22/30 · H3 18/26 · gövde 16/24 · tablo 14/20 · etiket 12/16. Min gövde 16 px (tarlada güneş altında).
- Sayısal: `font-variant-numeric: tabular-nums`; KPI rakamı `clamp(20px,1.7vw,28px)` · 700 · `white-space:nowrap` (para rakamı asla alt satıra kırılmaz).
- `text-transform: uppercase` kullanma (Türkçe i/İ sorunu); gerekirse `lang="tr"` ile.

## 4. Yerleşim
- **Masaüstü**: yüzen sol menü (kenardan 12 px boşluk, radius 24) 264 px (daraltılınca 72 px), içerik `max-w-7xl`, kart boşluğu 20–24 px, 8 px grid.
- **Sol menü**: koyu orman yeşili; öğe yüksekliği 44 px; aktif öğe = `rgb(255 255 255/.10)` zemin + sol 4 px **amber** çubuk + beyaz metin; üstte logo+DROTAR; altta kullanıcı kartı + tema anahtarı.
- **Mobil (<1024 px)**: alt gezinme 4 sekme (Genel, Randevu, Finans, Ödemeler) + "Daha" (Drawer: kalan modüller). Üst çubukta logo + bildirim.
- **Topbar**: cam efekti (`backdrop-filter: blur(12px)` + düz renk yedeği), breadcrumb, `⌘K` arama hapı, bildirim zili (sayaç), profil menüsü.

## 5. Ekran düzenleri
**Giriş (`/login`)** — iki kolon. Sol (≥1024 px): `--grad-brand` zemin + yumuşak "aurora" ışık lekeleri (blur, %20 opaklık; metin kontrastını bozmaz) + ince "tarla sırası" çizgi deseni (SVG, %8 opaklık), büyük logo, slogan *"Tarlanızın ilaçlaması, hesabınız tek yerde."*, 3 madde (Randevu · Muhasebe · Hatırlatma). Sağ: beyaz kart (max 420 px), başlık "Hoş geldiniz", e-posta, şifre (göz ikonu), "Giriş Yap" (tam genişlik, 48 px), hata kutusu `role="alert"` formun üstünde. Mobilde sol kolon gizlenir, üstte küçük logo.

**Genel Bakış (bento)** — Hero kartı (`--grad-brand`): "Günaydın, {Ad}" + bugünkü iş sayısı + uçuş uygunluk rozeti + `+ Operasyon` CTA. Altında 4 KPI kartı: ikon rozeti, rakam, **sparkline** (son 8 dönem, SVG), trend; tıklanınca filtreli listeye gider. Sonra bento: Gelir–Gider grafiği (2 sütun, segmentli kontrol *Hafta/Ay/Yıl*), Uçuş Uygunluk, Bugünün Planı (zaman çizelgesi), Vadesi Yaklaşan Ödemeler. Kurulum tamamlanmadıysa üstte "Kurulum adımları" ilerleme kartı. Hızlı işlemler hero içinde ve mobilde sağ-alt FAB.

**Tablolar** — başlık yapışkan, satır yüksekliği 52 px, zebra yok (hover `--surface-2`), sağda `⋯` eylem menüsü, üstte arama + filtre çipleri + "Excel'e Aktar". Mobilde satır → kart.

## 6. Bileşen özeti
- Buton: primary (dolgu), secondary (`--surface-2`), outline, danger, ghost; yükseklik 44/48; `loading` durumu.
- Kart: `--surface`, 1 px `--border`, `--shadow`, radius 16.
- Input: yükseklik 44, kenar `--control-border`, odakta 2 px `--ring` halkası, hata durumunda `--danger` + altta mesaj.
- Diyalog: radius 20, üstte başlık, altta sağa hizalı eylemler; silme diyaloğu kırmızı onay butonu.
- Toast: sağ üst, 4 sn, ikonlu (başarı/hata/bilgi).
- Empty State: 48 px ikon rozeti, 1 cümle açıklama, birincil CTA.
- Hareket: 150–200 ms ease-out; `prefers-reduced-motion`'da kapalı.

## 7. Boş/yükleme/hata metinleri (Türkçe, kısa)
- Boş: "Henüz müşteri yok. İlk müşterini ekleyerek başla." · Hata: "Bir şeyler ters gitti. Tekrar dene." (+ referans kodu).
- Başarı: "Kaydedildi." · "Excel dosyan indirildi." · Silme: "Bu kayıt silinsin mi? Bu işlem geri alınamaz."

## 8. Modern dil (v3) — uygulama kuralları
- **Bento ızgarası:** 12 sütun, karolar 1×1, 2×1, 2×2; boşluk 20 px. Mobilde tek sütun, öncelik sırası: hero → bugünün planı → bekleyen ödeme → KPI.
- **Komut paleti (`⌘K` / `Ctrl K`):** sayfa gitme + müşteri/randevu arama + "Yeni operasyon/gelir/gider" eylemleri; sonuçlar sunucudan, rol filtreli, en az 2 karakter, 250 ms debounce. Mobilde arama ikonu.
- **Sparkline:** inline SVG (kütüphanesiz), `aria-hidden`; değer metni zaten görünür. **Sayaç animasyonu** (count-up, 600 ms) yalnız `prefers-reduced-motion: no-preference`.
- **Segmentli kontrol & çipler:** filtre/dönem seçimi için (hap biçimli, aktif = `--primary-soft` + `--primary-ink`).
- **Mikro-etkileşim:** kart hover'da 2 px yukarı + gölge artışı; buton basılınca `scale(.98)`; liste girişinde 40 ms kademeli fade-in; skeleton **shimmer** (reduced-motion'da sabit).
- **Gradient/cam disiplini:** gradient yalnız hero ve birincil CTA'da; cam (blur) yalnız topbar ve alt gezinmede; içerik kartları düz yüzey. Gradient üstü metin ≥ 4.5:1 (hesaplandı: beyaz/#166534 7.1:1, beyaz/#0F766E 5.5:1).
- **İkon dili:** Lucide, 20 px, çizgi 2; durum ikonları tonlu rozet içinde (40×40, radius 12).
- **Mobil kalıplar:** alt gezinme (cam) + sağ-alt FAB (`+`), filtreler ve formlar **bottom sheet** (sürüklenebilir), tablo → kart.
- **Boş durumlar:** küçük çizgi-illüstrasyon (SVG) + tek cümle + CTA; **hata**: sakin ton, "Tekrar dene".
- **Erişilebilirlik sigortası:** animasyon/cam/gradient kapatılsa da arayüz eksiksiz çalışır; odak halkası 2 px `--ring`, 2 px offset.
