# DROTAR Veri Modeli (tek doğru kaynak)
Fazlar arası tutarsızlığı önler. Yeni tablo/alan eklerken **önce burayı güncelle**. Ortak kural: `id` cuid, `createdAt/updatedAt`; para `Decimal(12,2)`; finans/müşteri tablolarında `deletedAt`; gün alanları `@db.Date`.

## İlişki özeti
```
Organization 1─N User / BusinessProfile / PricingSettings / ReminderSettings
Organization 1─N Customer / Field / Appointment / SprayingOperation / Receivable / Transaction
Organization 1─N Drone / Battery / ChemicalStock / DayPlan / AuditLog
User 1─1 Customer?            Customer 1─N Field            Customer 1─N Appointment
Customer 1─N SprayingOperation   Field 1─N SprayingOperation   Appointment 0..1─1 SprayingOperation
SprayingOperation 1─1 Receivable   Receivable N─M Transaction (Allocation)
SprayingOperation 1─N SprayLog / FileAsset(foto)   Field 1─N FollowUp   Quote 0..1─1 SprayingOperation
Drone/Battery ─ MaintenanceLog   ChemicalStock 1─N StockMovement   DayPlan 1─N DayPlanStop
```

## Tablolar (faz)
| Faz | Tablo | Anahtar alanlar |
|---|---|---|
| SaaS-1 | `Organization` | name, slug unique, isActive (kiracı/işletme izolasyonu; varsayılan: `org_default_drotar`). Tüm iş tablolarında `organizationId` (FK + indeks), `AuditLog`'da `organizationId?` bulunur. |
| 1 | `AuditLog` | userId?, action, entity, entityId, oldData, newData, ip |
| 1 | `RateLimit` | key unique, count, resetAt |
| 1 | `BusinessProfile` (tek satır) | singletonKey unique, companyName, phone, address, iban, logoFileId?, smsSignature, dailyCapacity, slotCapacity, closedDays[], cancelCutoffHours, defaultLat?, defaultLng?, defaultLocationName, weatherWindSafeMax (12), weatherWindCautionMax (18), weatherPrecipProbMax (30), seasonStartDate? `@db.Date`, seasonEndDate? `@db.Date`, dailyMaxHours (8), followUpCropTemplates? Json |
| 1 | `FileAsset` | ownerType, ownerId, storageKey unique, mime, size, tag? (`BEFORE\|AFTER`), uploadedById, deletedAt? |
| 2 | `User` · `Session` · `Account` · `Verification` · `TwoFactor` (Better Auth) | User: email unique, name, emailVerified, image?, role (`ADMIN\|OPERATOR\|CUSTOMER`), mustChangePassword, isActive, twoFactorEnabled; Session: token unique, expiresAt, userId, ipAddress?, userAgent?; Account: providerId, accountId, password?, userId; Verification: identifier, value, expiresAt; TwoFactor: userId unique, secret, backupCodes |
| 4 | `Customer` | userId? unique, fullName, phone, email?, region, tags[], notes, reminderOptOut, consentAt?, deletedAt? |
| 4 | `CustomerPortalInvite` | customerId, email, tokenHash unique, expiresAt, usedAt?, createdById? |
| 4 | `Field` | customerId, name, areaDecare, cropType, locationText, lat?, lng?, sensitiveNeighborNote?, deletedAt? |
| 4 | `Appointment` | customerId?, fieldId?, date, timeSlot, estimatedDecare, serviceType, status, source, cancelReason?, preferredNote?, leadFullName?, leadPhone?, leadEmail?, leadRegion?, deletedAt? |
| 4 | `BlockedDate` | date unique, reason, createdById? (tatil/bakım/kapalı gün) |
| 5 | `PricingSettings` (tek satır) | singletonKey unique, hourlyRate, decareRate, vatRate, vatMode (`INCLUDED\|EXCLUDED`) |
| 5 | `CustomerPriceOverride` | customerId, hourlyRate?, decareRate?, validFrom `@db.Date`, validTo? `@db.Date`, note?, deletedAt? |
| 5 | `Quote` | customerId?, fieldId?, leadName?, leadPhone?, pricingModel, estimatedDecare, estimatedDurationHours, estimatedTravelHours, billableTravel, hourlyRateSnapshot, decareRateSnapshot, vatRateSnapshot, vatModeSnapshot, priceSource, extraFee, extraFeeNote?, discount, subtotal, vatAmount, totalAmount, lines Json?, validUntil `@db.Date`, status (`DRAFT\|SENT\|ACCEPTED\|REJECTED\|EXPIRED`), notes?, createdById?, deletedAt? |
| 5 | `SprayingOperation` | customerId, fieldId, appointmentId? unique, quoteId? unique, operatorId, droneId?, droneHoursApplied, operationDate `@db.Date`, durationHours, travelHours?, billableTravel, sprayedDecare, pricingModel (`PER_DECARE\|HOURLY\|HYBRID`), hourlyRateSnapshot, decareRateSnapshot, vatRateSnapshot, vatModeSnapshot, priceSource, extraFee, extraFeeNote?, discount, subtotal, vatAmount, totalAmount, dueType (`FIXED\|AT_HARVEST\|ON_DELIVERY`), paymentDueDate? `@db.Date`, chemicalSuppliedBy (`BUSINESS\|CUSTOMER`), weatherWindKmh?, weatherTempC?, status (`PLANNED\|IN_PROGRESS\|COMPLETED\|CANCELLED`), notes?, cancelReason?, completedAt?, deletedAt? |
| 6 | `Receivable` | operationId? unique, customerId, totalAmount, description, dueType `FIXED/AT_HARVEST/ON_DELIVERY`, dueDate? `@db.Date`, deletedAt? |
| 6 | `Transaction` | type `INCOME/EXPENSE`, status `POSTED/DRAFT`, category, amount>0, date `@db.Date`, method `CASH/BANK_TRANSFER/CREDIT_CARD/CHECK`, customerId?, description, receiptFileId? unique, checkNo?, checkDueDate? `@db.Date`, checkStatus? `PENDING/CASHED/BOUNCED`, reversesId? unique, reversalReason?, recurringExpenseId?, createdById?, deletedAt? |
| 6 | `Allocation` | transactionId, receivableId, amount>0, reversedAt?, reversalTransactionId? |
| 6 | `RecurringExpense` | title, category, amount>0, method, dayOfMonth (1-28), startsOn `@db.Date`, endsOn? `@db.Date`, lastRunOn? `@db.Date`, isActive, description, createdById?, deletedAt? |
| 6 | `PeriodLock` | month unique (`yyyy-MM`), lockedById, lockedAt, note?, unlockedById?, unlockedAt?, unlockReason? |
| 7 | `MessageTemplate` | key (`PAYMENT_DUE_SOON\|PAYMENT_DUE_TODAY\|PAYMENT_OVERDUE\|APPOINTMENT_APPROVED\|APPOINTMENT_REMINDER\|APPOINTMENT_POSTPONED_WEATHER\|OPERATION_COMPLETED\|FOLLOW_UP_SUGGESTION`), channel (`SMS\|EMAIL\|WHATSAPP_LINK`), subject?, body, active (`@@unique([key, channel])`) |
| 7 | `ReminderSettings` (tek satır) | singletonKey unique, paymentDaysBefore (3), paymentOnDueDay, paymentDaysAfter (3), appointmentDaysBefore (1), smsEnabled, emailEnabled, quietHourStart (9), quietHourEnd (20), consecutiveFailureThreshold (3), minSmsBalanceWarning (100) |
| 7 | `NotificationLog` | customerId?, receivableId?, appointmentId?, channel, template, recipientMasked, messagePreview, status (`SENT\|FAILED\|SKIPPED`), providerRef?, deliveryStatus?, attempts, error?, sentAt?, **dedupeKey unique** |
| 7 | `InAppNotification` | userId?, type (`APPOINTMENT_REQUEST\|APPOINTMENT_STATUS\|PAYMENT_OVERDUE\|CHECK_DUE\|LOW_STOCK\|MAINTENANCE_DUE\|WEATHER_ALERT\|FOLLOW_UP_DUE\|SMS_ERROR\|SYSTEM`), title, body, href, dedupeKey? unique, readAt? |
| 8 | `Drone` · `Battery` · `MaintenanceLog` | Drone: name, model, serialNo unique, totalFlightHours, lastMaintenanceAt? `@db.Date`, nextMaintenanceHours, maintenanceWarnBeforeHours, status (`ACTIVE\|MAINTENANCE\|RETIRED`), pilotLicenseExpiry? `@db.Date`, insuranceExpiry? `@db.Date`, notes?, deletedAt?; Battery: code unique, droneId?, cycleCount, maxCycles, healthPercent, status (`ACTIVE\|MAINTENANCE\|RETIRED`), lastCheckedAt? `@db.Date`, notes?, deletedAt?; MaintenanceLog: droneId?, batteryId?, performedAt `@db.Date`, type, flightHoursAtService?, nextMaintenanceHours?, cost?, description, createdById? |
| 8 | `ChemicalStock` · `StockMovement` | ChemicalStock: name, unit (`LITER\|KILOGRAM`), currentQuantity, criticalThreshold, unitCost, notes?, deletedAt?; StockMovement: chemicalStockId, type (`IN\|OUT\|ADJUST`), quantity, balanceAfter, operationId?, reversesMovementId? unique, reason, createdById? |
| 8 | `WeatherCache` | gridKey unique, lat, lng, fetchedAt, payload Json |
| 9 | `SprayLog` | operationId, productName, registrationNo?, dosePerDecare, waterPerDecare, targetPest?, windKmh?, tempC?, preHarvestDays?, notes?, createdById? |
| 9 | `FollowUp` | fieldId, customerId, operationId?, dueDate `@db.Date`, reason, status (`OPEN\|DONE\|DISMISSED`), notifiedAt?, customerNotifiedAt?, notes?, createdById? |
| 9 | `DayPlan` · `DayPlanStop` | DayPlan: date `@db.Date`, operatorId, notes? (`@@unique([date, operatorId])`); DayPlanStop: dayPlanId, appointmentId? unique, operationId? unique, sortOrder, estimatedHours?, notes? |
| 9 | `CustomerFeedback` | operationId unique, customerId, rating 1–5, comment? |

## Türetilen (SAKLANMAYAN) değerler
Alacak kalanı, OVERDUE, müşteri bakiyesi/avans, mevcut stok (hareketlerden), kâr/marj, yaşlandırma dilimleri.
