---
trigger: model_decision
description: "Veritabanı sorgusu, Prisma şeması, liste/tablo, grafik, cache veya yükleme performansı ile ilgili kod yazılırken uygula."
---
# DROTAR — Performans Kuralları
- Veri okuma varsayılan Server Component'te; `'use client'` yalnız etkileşimli uçta (form, grafik, modal).
- Ağır parçalar (Recharts, takvim, PDF) `next/dynamic` ile lazy.
- Tüm listeler sunucu taraflı sayfalamalı; arama 300 ms debounce. Sınırsız `findMany` yasak.
- Prisma: sık filtrelenen alanlara `@@index` (`customerId`, `date`, `status`, `dueDate`, `type`); `select` ile dar sorgu; N+1 yasak.
- Toplamlar (`gelir/gider/alacak`) `aggregate`/`groupBy` ile DB'de hesaplanır.
- Dashboard özetleri `unstable_cache`/`revalidateTag` stratejisiyle; mutasyon sonrası `revalidatePath/Tag`.
- Prisma bağlantısı pooler üzerinden (Neon/Supabase pooled URL); `PrismaClient` singleton.
- Görseller `next/image`; fontlar `next/font` (self-host). Dış hava durumu çağrıları 1 saat cache'lenir.
- Excel dışa aktarım: tarih aralığı üst sınırı + streaming writer; büyük veri istek içinde RAM'e yığılmaz.
