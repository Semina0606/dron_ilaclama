---
trigger: always_on
---
# DROTAR — Çalışma & Token Kuralları

Proje: **DROTAR** (dron ilaçlama ön muhasebe + randevu). Arayüz Türkçe, kod/DB/dosya adları İngilizce.

## Kapsam
- Yalnızca kullanıcının verdiği **aktif faz** dosyasındaki TODO'ları yap. Sonraki fazın kodunu yazma.
- Önce **en fazla 10 satırlık plan** ver, onay bekle. Onaydan sonra uygula.
- Belirsizlikte tek soru sor; mantıklı varsayılanı seçip varsayımı 1 satırla belirt.

## Token disiplini
- Dosyayı sohbete yapıştırma; değişen yolları ve 1 satır özet yaz. Son yanıt ≤ 10 satır.
- Değişmeyen dosyaları yeniden okuma/yeniden yazma. Hedefli düzenleme (diff) yap. Büyük dosyada `grep`/satır aralığı kullan.
- Hiçbir dosya ~250 satırı aşmasın; böl (`components/`, `server/services/`).
- Hata düzeltirken yalnız hatayı ve ilgili dosyayı ele al; alakasız refactor yapma.
- Yeni paket eklemeden önce `npm view <paket>` ile güncel sürüm ve bakım durumuna bak; gereksiz bağımlılık ekleme.

## Kalite
- Tüm mutasyonlar tek sarmalayıcıdan geçer: `safeAction()` (oturum+rol → Zod → iş mantığı → AuditLog → tutarlı Türkçe hata). Strict TypeScript, `any` yasak. UI içinde DB sorgusu yazma (`src/server/` katmanı).
- Faz sonu zorunlu: `npx tsc --noEmit && npm run lint && npm run build` + ilgili testler. Çalıştırmadan "bitti" deme.
- Şema/model değişmeden önce `@docs/VERI_MODELI.md` ile uyumu kontrol et; yeni tablo/alanı o dosyaya da yaz. Şema değişince Prisma migration üret. Faz sonunda tek, anlamlı commit önerisi ver.
- Gizli bilgi (anahtar, şifre, token) koda, loga, commit'e yazılmaz.
