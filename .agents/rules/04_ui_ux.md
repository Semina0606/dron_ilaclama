---
trigger: model_decision
description: "Arayüz, bileşen, sayfa, stil, tema, form, tablo veya sol menü yazılırken/değiştirilirken uygula."
---
# DROTAR — UI/UX Kuralları
Tek kaynak: `@docs/TASARIM_SISTEMI.md` (token, bileşen, ekran düzenleri). Önizleme: `docs/drotar-stil-onizleme.html`.

- shadcn/ui + Tailwind; renkler **yalnız CSS token**'larından (`var(--primary)`), sabit hex yazma.
- Kontrast WCAG AA: metin ≥ 4.5:1, form kenarlığı/ikon ≥ 3:1. **Amber metinde `amber-700`**, `amber-600/500` yalnız dolgu/ikon (koyu metinle).
- Durum yalnız renkle verilmez: **ikon + Türkçe etiket + renk** (renk körlüğü, güneş ışığı).
- Dokunmatik hedef ≥ 44×44 px. Odak halkası görünür. `prefers-reduced-motion` desteği.
- Rakam/para sütunları `tabular-nums`, sağa hizalı.
- Her liste: Skeleton (yükleme), Empty State (ikon+metin+CTA), hata durumu (yeniden dene).
- Form: alan altı Türkçe hata, `aria-invalid`, kaydet butonu `disabled`+spinner (çift tık yok). Silme/iptal → onay diyaloğu.
- İşlem sonucu → Toast (sonner). Hata kutusu `role="alert"`.
- Modern dil: bento kart ızgarası, büyük yumuşak köşe, KPI'da sparkline, ⌘K komut paleti, gradient yalnız hero/CTA (üstündeki metin ≥ 4.5:1), cam (blur) yalnız topbar'da ve düz yedek renkle.
- Para rakamı asla alt satıra kırılmaz (`nowrap`, `clamp` font).
- Mobil: alt gezinme (4 sekme + "Daha"), masaüstü: daraltılabilir koyu yeşil sol menü. Yatay taşma yok (360 px'te test et).
