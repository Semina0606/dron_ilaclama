import { describe, expect, it } from "vitest";
import {
  getBreadcrumbs,
  getNavItemsForRole,
  getQuickActionsForRole,
} from "@/components/layout/navigation";
import { updateBusinessProfileSchema } from "@/lib/validators/business-profile";
import { deriveSetupWizardSteps } from "@/server/services/business-profile.service";

describe("business profile validation and setup wizard", () => {
  it("validates and normalizes business profile fields", () => {
    const parsed = updateBusinessProfileSchema.safeParse({
      companyName: "DROTAR Tarım A.Ş.",
      phone: "0 532 111 22 33",
      address: "Bafra / Samsun",
      iban: "tr12 0006 1005 1978 6457 8413 26",
      smsSignature: "DROTAR",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.phone).toBe("+905321112233");
      expect(parsed.data.iban).toBe("TR120006100519786457841326");
    }
  });

  it("rejects invalid IBAN and invalid phone", () => {
    const parsed = updateBusinessProfileSchema.safeParse({
      companyName: "DROTAR",
      phone: "02121112233",
      address: "",
      iban: "TR123",
      smsSignature: "",
    });
    expect(parsed.success).toBe(false);
  });

  it("derives setup wizard steps from BusinessProfile", () => {
    const empty = deriveSetupWizardSteps({
      companyName: "",
      phone: "",
      smsSignature: "",
    });
    expect(empty.filter((s) => s.completed)).toHaveLength(0);

    const partial = deriveSetupWizardSteps({
      companyName: "DROTAR",
      phone: "+905321112233",
      smsSignature: "DROTAR",
    });
    expect(partial.filter((s) => s.completed)).toHaveLength(2);

    const complete = deriveSetupWizardSteps(
      {
        companyName: "DROTAR",
        phone: "+905321112233",
        smsSignature: "DROTAR",
      },
      { customerCount: 1, hasPricingConfig: true },
    );
    expect(complete.every((s) => s.completed)).toBe(true);
  });
});

describe("role-based dashboard navigation", () => {
  it("hides finance, payments, reports and settings for OPERATOR", () => {
    const operatorIds = getNavItemsForRole("OPERATOR").map((i) => i.id);
    expect(operatorIds).toContain("overview");
    expect(operatorIds).toContain("appointments");
    expect(operatorIds).toContain("customers");
    expect(operatorIds).toContain("operations");
    expect(operatorIds).toContain("inventory");

    expect(operatorIds).not.toContain("finance");
    expect(operatorIds).not.toContain("payments");
    expect(operatorIds).not.toContain("reports");
    expect(operatorIds).not.toContain("settings");

    const operatorQuickIds = getQuickActionsForRole("OPERATOR").map(
      (i) => i.id,
    );
    expect(operatorQuickIds).not.toContain("new-income");
    expect(operatorQuickIds).not.toContain("new-expense");
  });

  it("shows all 9 sections for ADMIN and builds breadcrumbs", () => {
    expect(getNavItemsForRole("ADMIN")).toHaveLength(9);
    const crumbs = getBreadcrumbs("/dashboard/settings/security");
    expect(crumbs.map((c) => c.label)).toEqual([
      "Genel Bakış",
      "Ayarlar",
      "Güvenlik",
    ]);
  });
});
