import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as downloadIcsRoute } from "@/app/api/appointments/[id]/ics/route";
import { getIstanbulTodayString } from "@/lib/date";
import {
  cancelPortalAppointmentAction,
  createPortalAppointmentAction,
} from "@/server/actions/portal-appointment.actions";
import { createPublicAppointmentAction } from "@/server/actions/public-appointment.actions";

const {
  mockRequireRole,
  mockRequireUser,
  mockRequireCustomerId,
  mockFieldFindFirst,
  mockAppointmentFindFirst,
  mockCreateAppointmentRecord,
  mockRateLimitHit,
  mockLogAudit,
  mockGetProfile,
} = vi.hoisted(() => ({
  mockRequireRole: vi.fn(),
  mockRequireUser: vi.fn(),
  mockRequireCustomerId: vi.fn(),
  mockFieldFindFirst: vi.fn(),
  mockAppointmentFindFirst: vi.fn(),
  mockCreateAppointmentRecord: vi.fn(),
  mockRateLimitHit: vi.fn(),
  mockLogAudit: vi.fn(),
  mockGetProfile: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: vi.fn().mockResolvedValue(new Headers({ "x-forwarded-for": "198.51.100.10" })),
}));

vi.mock("@/server/dal/guards", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/dal/guards")>();
  return {
    ...actual,
    requireRole: mockRequireRole,
    requireUser: mockRequireUser,
    requireCustomerId: mockRequireCustomerId,
  };
});

vi.mock("@/lib/db", () => ({
  db: {
    field: { findFirst: mockFieldFindFirst },
    appointment: {
      findFirst: mockAppointmentFindFirst,
      update: vi.fn(),
    },
  },
}));

vi.mock("@/server/services/appointment.service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/server/services/appointment.service")>();
  return {
    ...actual,
    createAppointmentRecord: mockCreateAppointmentRecord,
  };
});

vi.mock("@/server/services/ratelimit.service", () => ({
  hit: mockRateLimitHit,
}));

vi.mock("@/server/services/audit.service", () => ({
  logAudit: mockLogAudit,
}));

vi.mock("@/server/services/business-profile.service", () => ({
  getOrCreateBusinessProfile: mockGetProfile,
}));

function futureIso(daysAhead: number): string {
  const today = getIstanbulTodayString();
  const [y, m, d] = today.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, (d ?? 1) + daysAhead));
  return dt.toISOString().slice(0, 10);
}

describe("Faz 4 IDOR ve herkese açık talep güvenlik testleri", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLogAudit.mockResolvedValue(undefined);
    mockGetProfile.mockResolvedValue({
      companyName: "DROTAR",
      cancelCutoffHours: 24,
    });
    mockRequireRole.mockResolvedValue({
      id: "usr_cust_1",
      email: "c1@drotar.test",
      role: "CUSTOMER",
    });
    mockRequireUser.mockResolvedValue({
      id: "usr_cust_1",
      email: "c1@drotar.test",
      role: "CUSTOMER",
    });
    mockRequireCustomerId.mockResolvedValue({
      user: { id: "usr_cust_1", email: "c1@drotar.test", role: "CUSTOMER" },
      customerId: "cust_1",
    });
  });

  it("CUSTOMER başka müşterinin tarlasına randevu açamaz (IDOR)", async () => {
    // customerId='cust_1' filtresiyle baska musterinin tarlasi null doner
    mockFieldFindFirst.mockResolvedValue(null);

    const res = await createPortalAppointmentAction({
      fieldId: "field_of_cust_2",
      date: futureIso(4),
      timeSlot: "MORNING",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("FORBIDDEN");
    }
    expect(mockCreateAppointmentRecord).not.toHaveBeenCalled();
  });

  it("CUSTOMER başka müşterinin randevusunu iptal edemez (IDOR)", async () => {
    mockAppointmentFindFirst.mockResolvedValue({
      id: "appt_other",
      customerId: "cust_2",
      date: new Date("2027-07-01T00:00:00Z"),
      timeSlot: "MORNING",
      status: "APPROVED",
      leadFullName: null,
      leadEmail: null,
      customer: { fullName: "Diğer Müşteri", email: null },
      field: null,
    });

    const res = await cancelPortalAppointmentAction({
      id: "appt_other",
      cancelReason: "Başka müşterinin kaydını iptal denemesi",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("FORBIDDEN");
    }
  });

  it("CUSTOMER başka müşterinin .ics takvim dosyasını indiremez (IDOR -> 403)", async () => {
    mockAppointmentFindFirst.mockResolvedValue({
      id: "appt_other",
      customerId: "cust_2",
      date: new Date("2027-07-01T00:00:00Z"),
      timeSlot: "MORNING",
      estimatedDecare: { toString: () => "50.00" },
      serviceType: "Dron İlaçlama",
      status: "APPROVED",
      leadFullName: null,
      leadRegion: null,
      customer: { fullName: "Diğer Müşteri", region: "Bafra" },
      field: { name: "Parsel 9", locationText: "Bafra" },
    });

    const response = await downloadIcsRoute(
      new Request("http://localhost:3000/api/appointments/appt_other/ics"),
      { params: Promise.resolve({ id: "appt_other" }) },
    );

    expect(response.status).toBe(403);
  });

  it("herkese açık talep formu spam/rate limit aşıldığında engeller", async () => {
    mockRateLimitHit.mockResolvedValueOnce({
      allowed: false,
      count: 6,
      remaining: 0,
      resetAt: new Date(Date.now() + 60_000),
      retryAfterSec: 60,
    });

    const res = await createPublicAppointmentAction({
      fullName: "Spam Bot",
      phone: "0 532 111 22 33",
      region: "Bafra",
      estimatedDecare: "30",
      date: futureIso(3),
      timeSlot: "NOON",
      kvkkConsent: true,
      website: "",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("RATE_LIMITED");
      expect(res.error.retryAfterSec).toBe(60);
    }
    expect(mockCreateAppointmentRecord).not.toHaveBeenCalled();
  });

  it("herkese açık form honeypot doluyken DB kaydı açmaz ve veri sızdırmaz", async () => {
    mockRateLimitHit.mockResolvedValue({
      allowed: true,
      count: 1,
      remaining: 4,
      resetAt: new Date(Date.now() + 60_000),
      retryAfterSec: 0,
    });

    const res = await createPublicAppointmentAction({
      fullName: "Bot User",
      phone: "0 532 999 88 77",
      region: "Bafra",
      estimatedDecare: "40",
      date: futureIso(3),
      timeSlot: "AFTERNOON",
      kvkkConsent: true,
      website: "https://spam.example",
    });

    expect(res.ok).toBe(true);
    expect(mockCreateAppointmentRecord).not.toHaveBeenCalled();
  });
});
