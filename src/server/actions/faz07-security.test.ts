import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/server/dal/guards";

const mockState = vi.hoisted(() => ({
  currentUser: null as SessionUser | null,
}));

const mockInAppUpdateMany = vi.fn().mockResolvedValue({ count: 0 });
const mockInAppCount = vi.fn().mockResolvedValue(0);

vi.mock("@/lib/db", () => ({
  db: {
    inAppNotification: {
      updateMany: (...args: unknown[]) => mockInAppUpdateMany(...args),
      count: (...args: unknown[]) => mockInAppCount(...args),
    },
  },
}));

vi.mock("@/server/dal/guards", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/dal/guards")>();
  return {
    ...actual,
    getCurrentUser: vi.fn(async () => mockState.currentUser),
    requireUser: vi.fn(async () => {
      if (!mockState.currentUser) {
        throw new actual.AuthError("UNAUTHENTICATED");
      }
      return mockState.currentUser;
    }),
    requireRole: vi.fn(async (allowed: readonly string[]) => {
      if (!mockState.currentUser) {
        throw new actual.AuthError("UNAUTHENTICATED");
      }
      if (!allowed.includes(mockState.currentUser.role)) {
        throw new actual.AuthError("FORBIDDEN");
      }
      return mockState.currentUser;
    }),
  };
});

import { POST as smsWebhookPOST } from "@/app/api/webhooks/sms/route";
import {
  listNotificationLogsAction,
  markInAppNotificationReadAction,
  previewPaymentReminderAction,
  retryNotificationAction,
  sendManualReminderAction,
  updateMessageTemplateAction,
  updateReminderSettingsAction,
} from "@/server/actions/notification.actions";

describe("FAZ 07 RBAC, IDOR & Webhook güvenlik kontrolleri", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.currentUser = null;
  });

  it("oturumsız kullanıcı bildirim aksiyonlarında UNAUTHENTICATED alır", async () => {
    const res = await updateReminderSettingsAction({});
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("UNAUTHENTICATED");
  });

  it.each(["OPERATOR", "CUSTOMER"] as const)(
    "%s rolü yönetici bildirim/şablon/hatırlatma aksiyonlarında FORBIDDEN alır",
    async (role) => {
      mockState.currentUser = {
        id: `user_${role.toLowerCase()}`,
        email: `${role.toLowerCase()}@drotar.local`,
        name: role,
        role,
        mustChangePassword: false,
        twoFactorEnabled: false,
      };

      const calls = await Promise.all([
        updateMessageTemplateAction({
          key: "PAYMENT_DUE_SOON",
          channel: "SMS",
          body: "Sayın {Ad}",
          active: true,
        }),
        updateReminderSettingsAction({}),
        previewPaymentReminderAction({
          receivableId: "claaaaaaaaaaaaaaaaaaaaaaaaa",
          channel: "SMS",
          templateKey: "PAYMENT_DUE_SOON",
        }),
        sendManualReminderAction({
          receivableId: "claaaaaaaaaaaaaaaaaaaaaaaaa",
          channel: "SMS",
          templateKey: "PAYMENT_DUE_SOON",
        }),
        retryNotificationAction({ logId: "claaaaaaaaaaaaaaaaaaaaaaaaa" }),
        listNotificationLogsAction({}),
      ]);

      for (const res of calls) {
        expect(res.ok).toBe(false);
        if (!res.ok) {
          expect(res.error.code).toBe("FORBIDDEN");
        }
      }
    },
  );

  it("uygulama içi bildirim okundu işaretlemesi her zaman oturum sahibinin userId'si ile filtrelenir (IDOR koruması)", async () => {
    mockState.currentUser = {
      id: "user_customer_1",
      email: "c1@drotar.local",
      name: "Müşteri 1",
      role: "CUSTOMER",
      mustChangePassword: false,
      twoFactorEnabled: false,
    };

    const res = await markInAppNotificationReadAction({
      notificationId: "claaaaaaaaaaaaaaaaaaaaaaaaa",
    });

    expect(res.ok).toBe(true);
    expect(mockInAppUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: "claaaaaaaaaaaaaaaaaaaaaaaaa",
          userId: "user_customer_1",
        }),
      }),
    );
  });

  it("SMS teslim raporu webhook'u geçersiz imzada 401 döner", async () => {
    process.env.SMS_WEBHOOK_SECRET = "test-webhook-secret-1234567890";
    const req = new Request("http://localhost/api/webhooks/sms", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-sms-signature": "invalid-signature",
      },
      body: JSON.stringify({
        providerRef: "ref-1",
        deliveryStatus: "DELIVERED",
      }),
    });
    const res = await smsWebhookPOST(req);
    expect(res.status).toBe(401);
  });
});
