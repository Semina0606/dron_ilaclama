# 🚁 DROTAR — Master TODO (v3)

Tarla dron ilaçlama için **randevu + operasyon + saha kaydı + ön muhasebe + otomatik ödeme hatırlatma + raporlama** uygulaması.
Ücret modeli: **saatlik**, **dönüm başına** veya **hibrit**. Yüzen sol menülü modern panel, e-posta/şifre girişi, Excel dışa aktarım, müşteri portalı.

## ▶️ Nasıl kullanılır (token dostu 4 adım)
1. Dosyaları proje klasörüne çıkar → `.agents/rules/` otomatik okunur (eski `.agent/rules/` da çalışır). Kurallar: 3 tanesi hep yüklü (~7 KB), 2 tanesi (UI, performans) yalnız konu gelince.
2. **Her faz (veya oturum) = yeni sohbet.** Önceki sohbetin geçmişi token yakar.
3. Şu şablonu yapıştır (N yerine faz numarası; büyük fazlarda "Oturum A/B/C" de yaz):
   > `@fazlar/FAZ_NN_*.md` dosyasını oku. Önce ≤10 satır plan ver, onayımı bekle. Sonra **yalnız bu fazı** uygula. Bitince: değişen dosyalar + doğrulama çıktısı (≤10 satır).
4. Faz bitince DoD maddelerini `[x]` yap, `docs/KONTROL_LISTESI.md`'nin ilgili bölümünü işaretle, commit at, sonraki faza geç.

**Token kuralları:** hata verirken yalnız hata satırı + dosya adı yapıştır · UI fazlarında `@docs/TASARIM_SISTEMI.md` ekle (diğerlerinde ekleme) · şema değişen fazlarda `@docs/VERI_MODELI.md` ekle · tüm fazları tek sohbete yükleme.

## 🧱 Teknoloji (güncel durum kontrol edildi — bkz. `docs/INCELEME_RAPORU.md`)
| Katman | Seçim | Not |
|---|---|---|
| Çatı | **Next.js (App Router, güncel kararlı) + TypeScript** | v16'da `middleware.ts` → **`proxy.ts`** |
| UI | Tailwind + shadcn/ui + Lucide + `next-themes` + sonner + cmdk (komut paleti) | Tasarım: `docs/TASARIM_SISTEMI.md` |
| DB | **PostgreSQL + Prisma** (Neon/Supabase, pooled URL) | Para `Decimal(12,2)` |
| Kimlik | **Better Auth** (e-posta+şifre, DB oturumu, 2FA) | Auth.js v5 bakım modunda; Faz 0'da karar |
| Doğrulama | Zod + `safeAction()` | Sunucuda zorunlu |
| Depolama | R2/S3 **özel bucket** + imzalı URL, `sharp` (EXIF temizleme) | Faz 1 |
| Excel / PDF | ExcelJS · `@react-pdf/renderer` (Türkçe TTF göm) | |
| Grafik / Tablo | Recharts (lazy) · TanStack Table · inline SVG sparkline | |
| Bildirim | Resend (e-posta) + Türk SMS sağlayıcısı + WhatsApp bağlantısı | Faz 7 |
| Hava durumu | Open-Meteo **ticari plan** (ücretsiz katman ticari kullanıma kapalı) | Faz 8 |
| Zamanlı iş | Tek `/api/cron/daily` (görev kaydı, idempotent) | Faz 7 |
| Test | Vitest (hesaplama/yetki) + Playwright (kritik akış) + axe | Faz 2, 5, 6, 10 |

## ✅ Faz Takibi (Faz 0 hazırlık + **10 geliştirme fazı**)
- [ ] **Faz 0** — Kararlar & hazırlık (sen yaparsın) → `fazlar/FAZ_00_Kararlar_ve_Hazirlik.md`
- [ ] **Faz 1** — Altyapı, DB, güvenlik temeli, `safeAction`, depolama → `FAZ_01_Altyapi_ve_Guvenlik_Temeli.md`
- [ ] **Faz 2** — Giriş (e-posta/şifre), RBAC, 2FA, şifre sıfırlama → `FAZ_02_Kimlik_Dogrulama_ve_Yetkilendirme.md`
- [ ] **Faz 3** — Modern tasarım sistemi, menü, ⌘K, bento Genel Bakış → `FAZ_03_Tasarim_Sistemi_ve_Sol_Menu_Iskeleti.md`
- [ ] **Faz 4** — Müşteri, tarla, Excel içe aktarma, randevu, portal → `FAZ_04_Musteri_Tarla_ve_Randevu_Sistemi.md`
- [ ] **Faz 5** — Operasyon, fiyat motoru (saat/dönüm/hibrit), özel fiyat, teklif → `FAZ_05_Dron_Operasyon_ve_Fiyatlandirma_Motoru.md`
- [ ] **Faz 6** — Alacak/tahsilat/avans, gelir-gider, çek, ekstre, Excel → `FAZ_06_On_Muhasebe_Gelir_Gider_ve_Excel_Aktarim.md`
- [ ] **Faz 7** — Vade takibi, otomatik SMS/e-posta, bildirim merkezi, günlük görevler → `FAZ_07_Otomatik_Odeme_Hatirlatma_ve_Bildirimler.md`
- [ ] **Faz 8** — Hava durumu, filo, stok, PDF, PWA → `FAZ_08_Ekstra_Pro_Ozellikler_Stok_Filo_HavaDurumu.md`
- [ ] **Faz 9** — Saha kayıt defteri, foto, sezon takibi, gün planı, raporlar → `FAZ_09_Saha_Kayitlari_Raporlar_ve_Sezon_Planlama.md`
- [ ] **Faz 10** — Test, güvenlik denetimi, performans, canlıya alma → `FAZ_10_Test_Guvenlik_Denetimi_ve_Canliya_Alma.md`

## 🔁 Ana akış (uçtan uca çalışması gereken)
Müşteri randevu ister → Admin onaylar (hava uygunsa) → Gün planına girer → Operasyon yapılır (saat/dönüm) + saha kaydı/foto → Alacak oluşur → Vade yaklaşınca otomatik SMS/e-posta → Tahsilat (avans mahsubu dahil) → Gelir kaydı → Dashboard, raporlar ve Excel.

## 📦 Dosya haritası
`.agents/rules/` (kurallar) · `fazlar/` (TODO'lar) · `docs/TASARIM_SISTEMI.md` · `docs/drotar-stil-onizleme.html` (tarayıcıda aç, görsel hedef; açık/koyu/mobil) · `docs/VERI_MODELI.md` (tablolar, tek doğru kaynak) · `docs/KONTROL_LISTESI.md` (hata önleme) · `docs/INCELEME_RAPORU.md` · `public/brand/drotar-logo.svg`
