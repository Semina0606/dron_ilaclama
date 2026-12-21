# FAZ 03 — Modern Tasarım Sistemi, Sol Menü, Genel Bakış
**Amaç:** Göze hitap eden, hızlı, mobil uyumlu, güneş altında okunur modern uygulama kabuğu.
**Önkoşul:** Faz 2. **Ek bağlam:** `@docs/TASARIM_SISTEMI.md` ve görsel hedef `docs/drotar-stil-onizleme.html` (tarayıcıda aç, birebir yakala; açık/koyu/mobil).

## TODO
### Tasarım sistemi
- [x] `globals.css`: Tasarım §1 token'larını **olduğu gibi** ekle (açık + `.dark`, gradient, cam, hareket, gölge); Tailwind tema renklerini token'lara bağla; shadcn bileşenlerini uyumlu hale getir.
- [x] `next/font` Inter (`latin`+`latin-ext`), `tabular-nums` yardımcı sınıfı, `next-themes` (varsayılan: sistem).
- [x] Paylaşılan bileşenler (`components/shared/`): `StatusBadge` (ikon+etiket, §2), `MoneyText` (tr-TR ₺, `nowrap`), `EmptyState`, `PageHeader`, `KpiCard` (tıklanabilir, sparkline), `Sparkline` (inline SVG), `SegmentedControl`, `DataTableSkeleton` (shimmer), `ConfirmDialog`, `BottomSheet`.
### Kabuk
- [x] `layout/Sidebar.tsx`: yüzen koyu yeşil panel, 264/72 px daraltılabilir, aktif öğe = yumuşak zemin + sol amber çubuk, bekleyen sayaç rozeti. Bölümler (ikonlu): 1 Genel Bakış `/dashboard` · 2 Randevular `/dashboard/appointments` · 3 Müşteriler & Tarlalar `/dashboard/customers` · 4 İlaçlama Operasyonları `/dashboard/operations` · 5 Gelir & Gider `/dashboard/finance` · 6 Ödeme Takibi `/dashboard/payments` · 7 Filo & Stok `/dashboard/inventory` · 8 Raporlar & Sezon `/dashboard/reports` · 9 Ayarlar `/dashboard/settings`.
- [x] Rol bazlı menü (OPERATOR: finans/ödeme/rapor/ayar gizli — gizleme sadece UX; asıl kontrol sunucuda).
- [x] Mobil: cam alt gezinme (Genel, Randevu, Finans, Ödemeler + "Daha" BottomSheet) + sağ-alt **FAB** (`+` hızlı ekle). Hedef ≥ 44 px.
- [x] Topbar (cam efektli, düz renk yedekli): breadcrumb, **komut paleti** tetikleyici, bildirim zili (sayaç — veri Faz 7'de), profil menüsü, tema anahtarı.
- [x] **Komut paleti (⌘K / Ctrl K):** sayfa gitme + "Yeni operasyon/gelir/gider/randevu" eylemleri; müşteri araması sunucu eylemiyle (rol filtreli, min 2 karakter, 250 ms debounce, telefon maskeli).
- [x] `/portal` için ayrı, sade layout (müşteri): Randevularım · Ödemelerim · Profil.
### Genel Bakış (bento)
- [x] Hero kartı (gradient): selamlama + bugünkü iş sayısı + `+ Operasyon` / `+ Randevu` (veri sonra; şimdi iskelet).
- [x] 4 tıklanabilir KPI (Gelir, Gider, Net Kâr/Marj, Bekleyen Ödeme) + sparkline yuvası — Faz 6'da gerçek veri; şimdi Skeleton.
- [x] Bento karoları için yer tutucu: Gelir-Gider grafiği, Uçuş Uygunluğu, Bugünün Planı, Vadesi Yaklaşanlar.
- [x] **Kurulum Sihirbazı kartı** (ilk girişte ADMIN): İşletme bilgileri → Fiyat/KDV → İlk müşteri → SMS hatırlatma; tamamlanan adımlar `BusinessProfile`'dan türetilir; bitince kart kaybolur.
- [x] `/dashboard/settings` iskeleti: İşletme Profili formu (unvan, telefon, adres, IBAN, SMS imzası, logo yükleme).
- [x] Henüz yapılmamış sayfalar için temiz `EmptyState`; `loading.tsx` her ana rotada Skeleton.

## DoD
- [x] Menü tıklamaları yenilemesiz geçer; aktif öğe net; ⌘K açılır, klavyeyle gezilir.
- [x] 360 / 768 / 1280 px'te yatay taşma yok; açık/koyu tema bozulmaz; **para rakamı hiçbir yerde alt satıra kırılmaz**.
- [x] Önizleme HTML'ine görsel olarak yakın; `prefers-reduced-motion`'da animasyon kapalı ama arayüz eksiksiz.
- [x] Lighthouse Accessibility ≥ 95; kontrast AA (gradient üstü metin dahil). `KONTROL_LISTESI.md` "Her liste/ekran" ✓. Build ✓.
