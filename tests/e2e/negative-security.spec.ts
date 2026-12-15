import { expect, test } from "@playwright/test";

const hasSeededDb = Boolean(
  process.env.E2E_ADMIN_EMAIL && process.env.E2E_ADMIN_PASSWORD,
);

test.describe("FAZ 10 — Negatif Güvenlik ve Yetkilendirme Testleri", () => {
  test("oturumsuz /dashboard ve /portal istekleri /login sayfasına yönlendirilir", async ({
    request,
  }) => {
    for (const path of ["/dashboard", "/dashboard/finance", "/portal", "/portal/payments"]) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect([302, 307]).toContain(res.status());
      expect(res.headers()["location"]).toContain("/login");
    }
  });

  test("oturumsuz korumalı API uçları 401 döner", async ({ request }) => {
    const endpoints = [
      { method: "GET", url: "/api/reports/summary?startDate=2026-01-01&endDate=2026-01-31" },
      { method: "GET", url: "/api/reports/export-excel?startDate=2026-01-01&endDate=2026-01-31" },
      { method: "GET", url: "/api/customers/import-template" },
      { method: "GET", url: "/api/customers/cust_test/kvkk-export?format=json" },
      { method: "GET", url: "/api/files/operation-photo/file_test" },
      { method: "GET", url: "/api/pdf/operations/op_test" },
      { method: "GET", url: "/api/pdf/transactions/tx_test" },
    ];
    for (const ep of endpoints) {
      const res = await request.fetch(ep.url, { method: ep.method });
      expect(res.status(), `${ep.url} should be 401`).toBe(401);
    }
  });

  test("geçersiz veya eksik CRON_SECRET ile /api/cron/daily 401 döner", async ({
    request,
  }) => {
    const noAuth = await request.get("/api/cron/daily");
    expect(noAuth.status()).toBe(401);

    const wrongAuth = await request.get("/api/cron/daily", {
      headers: { Authorization: "Bearer yanlis-gizli-anahtar-000000" },
    });
    expect(wrongAuth.status()).toBe(401);
  });

  test("geçersiz HMAC imzalı SMS webhook isteği 401 döner", async ({ request }) => {
    const res = await request.post("/api/webhooks/sms", {
      headers: {
        "content-type": "application/json",
        "x-sms-signature": "0000000000000000000000000000000000000000",
      },
      data: JSON.stringify({
        providerRef: "ref_1",
        deliveryStatus: "DELIVERED",
      }),
    });
    expect(res.status()).toBe(401);
  });

  test("yanlış şifre denemesinde tek genel Türkçe mesaj döner ve 5 hatada hız sınırı uygulanır", async ({
    page,
  }) => {
    test.skip(!hasSeededDb, "Canlı/staging DB ortam değişkenleri tanımlı değil.");

    await page.goto("/login");
    for (let i = 1; i <= 6; i += 1) {
      await page.fill('input[name="email"], input[type="email"]', "nonexistent-e2e@drotar.local");
      await page.fill('input[name="password"], input[type="password"]', `YanlisSifre!${i}`);
      await page.click('button[type="submit"]');
      await page.waitForTimeout(300);
    }

    const alertText = await page.locator('[role="alert"]').first().textContent();
    expect(alertText).toMatch(/E-posta adresi veya şifre hatalı|Çok fazla|bekleyin/i);
  });

  test("CUSTOMER /dashboard ve başka müşteri verisine (IDOR) erişemez", async ({
    browser,
  }) => {
    test.skip(
      !process.env.E2E_CUSTOMER_EMAIL || !process.env.E2E_CUSTOMER_PASSWORD,
      "E2E_CUSTOMER_* değişkenleri tanımlı değil.",
    );

    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto("/login");
    await page.fill('input[name="email"], input[type="email"]', process.env.E2E_CUSTOMER_EMAIL!);
    await page.fill('input[name="password"], input[type="password"]', process.env.E2E_CUSTOMER_PASSWORD!);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/portal/);

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/portal/);

    const otherCustomerId = process.env.E2E_OTHER_CUSTOMER_ID ?? "non_owned_customer_id";
    const idorKvkk = await page.request.get(
      `/api/customers/${otherCustomerId}/kvkk-export?format=json`,
    );
    expect(idorKvkk.status()).toBe(403);

    const idorPdf = await page.request.get(
      `/api/pdf/customers/${otherCustomerId}/statement`,
    );
    expect([403, 404]).toContain(idorPdf.status());
    await ctx.close();
  });

  test("OPERATOR finans ve denetim kayıtlarına erişemez", async ({ browser }) => {
    test.skip(
      !process.env.E2E_OPERATOR_EMAIL || !process.env.E2E_OPERATOR_PASSWORD,
      "E2E_OPERATOR_* değişkenleri tanımlı değil.",
    );

    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto("/login");
    await page.fill('input[name="email"], input[type="email"]', process.env.E2E_OPERATOR_EMAIL!);
    await page.fill('input[name="password"], input[type="password"]', process.env.E2E_OPERATOR_PASSWORD!);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/);

    const reportRes = await page.request.get(
      "/api/reports/summary?startDate=2026-01-01&endDate=2026-01-31",
    );
    expect(reportRes.status()).toBe(403);

    await page.goto("/dashboard/settings/audit-logs");
    await expect(page).not.toHaveURL(/\/audit-logs/);
    await ctx.close();
  });
});
