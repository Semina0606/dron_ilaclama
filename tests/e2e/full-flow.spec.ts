import { expect, test } from "@playwright/test";

const adminEmail = process.env.E2E_ADMIN_EMAIL;
const adminPassword = process.env.E2E_ADMIN_PASSWORD;
const cronSecret = process.env.CRON_SECRET;

test.describe("FAZ 10 — Uçtan Uca Ana İş Akışı (DB + Seed Ortamı)", () => {
  test.skip(
    !adminEmail || !adminPassword,
    "Tam E2E iş akışı için E2E_ADMIN_EMAIL ve E2E_ADMIN_PASSWORD gereklidir.",
  );

  test("giriş → müşteri + tarla → randevu + gün planı → operasyon → finans/tahsilat → rapor → cron → denetim kaydı", async ({
    page,
  }) => {
    // 1. Admin girişi
    await page.goto("/login");
    await page.fill('input[name="email"], input[type="email"]', adminEmail!);
    await page.fill('input[name="password"], input[type="password"]', adminPassword!);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/);

    // 2. Dashboard KPI görünürlüğü
    await expect(page.locator("h1").first()).toBeVisible();

    // 3. Müşteriler sayfası ve Excel şablon indirimi
    await page.goto("/dashboard/customers");
    await expect(page.locator("h1").first()).toBeVisible();
    const tplRes = await page.request.get("/api/customers/import-template");
    expect(tplRes.status()).toBe(200);
    expect(tplRes.headers()["content-type"]).toContain("spreadsheetml");

    // 4. Randevular & Gün Planı
    await page.goto("/dashboard/appointments");
    await expect(page.locator("h1").first()).toBeVisible();
    await page.goto("/dashboard/appointments/plan");
    await expect(page.locator("h1").first()).toBeVisible();

    // 5. Operasyonlar, Stok/Filo, Finans ve Tahsilat ekranları
    for (const route of [
      "/dashboard/operations",
      "/dashboard/finance",
      "/dashboard/payments",
      "/dashboard/inventory",
      "/dashboard/reports",
      "/dashboard/settings/audit-logs",
    ]) {
      await page.goto(route);
      await expect(page.locator("h1").first()).toBeVisible();
    }

    // 6. Rapor özeti ve Excel dışa aktarımı
    const today = new Date().toISOString().slice(0, 10);
    const yearStart = `${today.slice(0, 4)}-01-01`;
    const summaryRes = await page.request.get(
      `/api/reports/summary?startDate=${yearStart}&endDate=${today}`,
    );
    expect(summaryRes.status()).toBe(200);

    const reportExcelRes = await page.request.get(
      `/api/reports/export-excel?startDate=${yearStart}&endDate=${today}`,
    );
    expect(reportExcelRes.status()).toBe(200);
    expect(reportExcelRes.headers()["content-type"]).toContain("spreadsheetml");

    // 7. Günlük cron test anahtarıyla doğrulama
    if (cronSecret && cronSecret.length >= 16) {
      const cronRes = await page.request.get("/api/cron/daily", {
        headers: { Authorization: `Bearer ${cronSecret}` },
      });
      expect(cronRes.status()).toBe(200);
      const cronJson = (await cronRes.json()) as { ok: boolean };
      expect(cronJson.ok).toBe(true);
    }
  });
});
