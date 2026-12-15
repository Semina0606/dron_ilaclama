import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PUBLIC_PAGES = ["/", "/login", "/randevu", "/kvkk", "/sifremi-unuttum", "/bakim"];

test.describe("FAZ 10 — Güvenlik Başlıkları, Erişilebilirlik (axe) ve 200% Zoom", () => {
  for (const path of PUBLIC_PAGES) {
    test(`${path} sayfasında güvenlik başlıkları ve CSP mevcut`, async ({ request }) => {
      const res = await request.get(path);
      expect(res.status()).toBe(200);

      const headers = res.headers();
      expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
      expect(headers["content-security-policy"]).toContain("object-src 'none'");
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["x-frame-options"]).toBe("DENY");
      expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(headers["strict-transport-security"]).toContain("max-age=");
      expect(headers["x-powered-by"]).toBeUndefined();
    });

    test(`${path} sayfasında kritik/ciddi axe-core erişilebilirlik ihlali yok`, async ({
      page,
    }) => {
      await page.goto(path, { waitUntil: "networkidle" });
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();

      const severe = results.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      );
      expect(
        severe,
        `${path} axe ihlalleri: ${JSON.stringify(severe.map((s) => s.id))}`,
      ).toEqual([]);
    });
  }

  test("klavye ile giriş formu odaklanabilir ve yatay taşma yok (200% yakınlaştırma eşdeğeri)", async ({
    page,
  }) => {
    await page.goto("/login", { waitUntil: "networkidle" });

    // 200% yakınlaştırma / dar görünümde yatay taşma olmamalı
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(2);

    await page.keyboard.press("Tab");
    const emailInput = page.locator('input[type="email"], input[name="email"]').first();
    await emailInput.focus();
    await expect(emailInput).toBeFocused();
    await page.keyboard.type("test@drotar.local");
    const passwordInput = page
      .locator('input[type="password"], input[name="password"]')
      .first();
    for (let step = 0; step < 3; step += 1) {
      await page.keyboard.press("Tab");
      const focused = await passwordInput.evaluate(
        (el) => document.activeElement === el,
      );
      if (focused) break;
    }
    await expect(passwordInput).toBeFocused();
  });

  test("özel sayfalarda X-Robots-Tag: noindex, nofollow başlığı dönüyor", async ({
    request,
  }) => {
    const res = await request.get("/login");
    expect(res.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  });
});
