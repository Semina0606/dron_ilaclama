# DROTAR — Veritabanı Yedekleme ve Geri Yükleme Tatbikatı

## 1. Yedekleme Stratejisi (3-2-1 Yaklaşımı)
1. **Otomatik Sürekli Yedek (Neon PITR / Snapshot):**
   - Neon PostgreSQL üzerinde Point-in-Time Recovery (PITR) ve günlük otomatik snapshot açık tutulur (en az 7 gün, önerilen 30 gün saklama).
   - Uygulama çalışma zamanı pooled bağlantı (`DATABASE_URL`), yedek/migration işlemleri direkt bağlantı (`DIRECT_URL`) üzerinden yürütülür.
2. **Günlük Mantıksal Yedek (`pg_dump` — İkincil Kopya):**
   - Haftalık/günlük şifreli mantıksal yedek özel (private) R2/S3 yedek kovasına alınır:
   ```bash
   pg_dump "$DIRECT_URL" --format=custom --no-owner --no-acl --file="drotar_$(date +%F).dump"
   ```
   - Dosya adı ve içeriği herkese açık kovaya veya git deposuna **asla** yazılmaz.
3. **Dosya Depolama (R2/S3):**
   - Fotoğraf, fiş ve logo kovası özel (private) olarak yapılandırılır; bucket versioning açık tutulur.

## 2. Geri Yükleme Tatbikatı Prosedürü (Ayda 1 + Canlıya Çıkış Öncesi)
Canlı veritabanına dokunmadan **izole bir test/staging dalı veya boş veritabanı** üzerinde uygulanır:

1. **Test dalı oluştur:** Neon Console → Branches → *Create Branch* (veya `Restore from timestamp` ile son günlük yedek noktasından dal aç).
2. **Mantıksal yedekten geri yükleme testi (opsiyonel ikinci doğrulama):**
   ```bash
   pg_restore --clean --if-exists --no-owner --no-acl --dbname="$STAGING_DIRECT_URL" drotar_YYYY-MM-DD.dump
   ```
3. **Şema ve migration uyumu:**
   ```bash
   DATABASE_URL="$STAGING_DATABASE_URL" DIRECT_URL="$STAGING_DIRECT_URL" npx prisma migrate status
   ```
4. **Veri ve muhasebe bütünlüğü doğrulaması (`psql "$STAGING_DIRECT_URL"`):**
   ```sql
   SELECT 'Customer' AS tablo, COUNT(*) FROM "Customer"
   UNION ALL SELECT 'SprayingOperation', COUNT(*) FROM "SprayingOperation"
   UNION ALL SELECT 'Receivable', COUNT(*) FROM "Receivable"
   UNION ALL SELECT 'Transaction', COUNT(*) FROM "Transaction"
   UNION ALL SELECT 'Allocation', COUNT(*) FROM "Allocation"
   UNION ALL SELECT 'AuditLog', COUNT(*) FROM "AuditLog";

   -- Negatif bakiye / fazla dağıtım kontrolü (0 satır dönmeli)
   SELECT a."receivableId", SUM(a.amount) AS dagitilan, r."totalAmount"
   FROM "Allocation" a
   JOIN "Receivable" r ON r.id = a."receivableId"
   WHERE a."reversedAt" IS NULL
   GROUP BY a."receivableId", r."totalAmount"
   HAVING SUM(a.amount) > r."totalAmount";
   ```
5. **İndeks kullanımı (`EXPLAIN`) doğrulaması (kritik 3 sorgu):**
   ```sql
   EXPLAIN SELECT id, action, entity, "createdAt" FROM "AuditLog" WHERE action = 'LOGIN' ORDER BY "createdAt" DESC LIMIT 25;
   EXPLAIN SELECT id, "customerId", "totalAmount", "dueDate" FROM "Receivable" WHERE "customerId" = '...' AND "deletedAt" IS NULL ORDER BY "dueDate" ASC LIMIT 25;
   EXPLAIN SELECT id, date, "timeSlot", status FROM "Appointment" WHERE date = CURRENT_DATE AND status = 'APPROVED' AND "deletedAt" IS NULL LIMIT 50;
   ```
6. **Temizlik:** Tatbikat sonunda geçici test dalını sil ve sonucu aşağıdaki tabloya işle.

## 3. Tatbikat Kayıt Defteri

| Tarih | Sorumlu | Yöntem | Hedef Ortam | RTO (Süre) | Bütünlük Sonucu | Not |
|---|---|---|---|---|---|---|
| *Canlı kurulumda doldurulacak* | Yönetici | Neon PITR + `pg_restore` | Staging Branch | — | Bekliyor | İlk canlıya çıkış öncesi zorunlu tatbikat |
