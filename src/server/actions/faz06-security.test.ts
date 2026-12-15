import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/server/dal/guards";

const mockState = vi.hoisted(() => ({
  currentUser: null as SessionUser | null,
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

import {
  addExpenseAction,
  addIncomeAction,
  autoAllocateAdvanceAction,
  recordCustomerPaymentAction,
  reverseTransactionAction,
} from "@/server/actions/finance.actions";
import {
  createRecurringExpenseAction,
  lockPeriodAction,
  setReceivableDueDateAction,
  unlockPeriodAction,
  updateCheckStatusAction,
} from "@/server/actions/finance-advanced.actions";
import { POST as exportExcelPOST } from "@/app/api/finance/export-excel/route";
import { POST as exportStatementPOST } from "@/app/api/finance/export-statement/route";
import { GET as cronDailyGET } from "@/app/api/cron/daily/route";

describe("FAZ 06 RBAC & güvenlik kontrolleri", () => {
  beforeEach(() => {
    mockState.currentUser = null;
  });

  it.each(["OPERATOR", "CUSTOMER"] as const)(
    "%s rolü tüm finans mutasyon aksiyonlarında FORBIDDEN alır",
    async (role) => {
      mockState.currentUser = {
        id: `user_${role.toLowerCase()}`,
        email: `${role.toLowerCase()}@drotar.local`,
        name: role,
        role,
      };

      const results = await Promise.all([
        addIncomeAction({}),
        addExpenseAction({}),
        recordCustomerPaymentAction({}),
        autoAllocateAdvanceAction({ customerId: "c1" }),
        reverseTransactionAction({ id: "tx1", reason: "deneme" }),
        updateCheckStatusAction({ transactionId: "tx1", checkStatus: "CASHED" }),
        setReceivableDueDateAction({ receivableId: "r1", dueDate: "2026-12-30" }),
        createRecurringExpenseAction({}),
        lockPeriodAction({ month: "2026-12" }),
        unlockPeriodAction({ month: "2026-12", reason: "deneme neden" }),
      ]);

      for (const res of results) {
        expect(res.ok).toBe(false);
        if (!res.ok) {
          expect(res.error.code).toBe("FORBIDDEN");
        }
      }
    },
  );

  it.each(["OPERATOR", "CUSTOMER"] as const)(
    "%s rolü Excel export API endpointlerinden 403 alır",
    async (role) => {
      mockState.currentUser = {
        id: `user_${role.toLowerCase()}`,
        email: `${role.toLowerCase()}@drotar.local`,
        name: role,
        role,
      };

      const excelRes = await exportExcelPOST(
        new Request("http://localhost:3000/api/finance/export-excel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            startDate: "2026-12-01",
            endDate: "2026-12-31",
          }),
        }),
      );
      expect(excelRes.status).toBe(403);

      const stmtRes = await exportStatementPOST(
        new Request("http://localhost:3000/api/finance/export-statement", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ customerId: "cust_1" }),
        }),
      );
      expect(stmtRes.status).toBe(403);
    },
  );

  it("cron daily endpointi geçersiz veya eksik Bearer token ile 401 döner", async () => {
    const prevSecret = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "super-secret-cron-token-123456";

    try {
      const noAuth = await cronDailyGET(
        new Request("http://localhost:3000/api/cron/daily"),
      );
      expect(noAuth.status).toBe(401);

      const badAuth = await cronDailyGET(
        new Request("http://localhost:3000/api/cron/daily", {
          headers: { Authorization: "Bearer wrong-token-value-123456" },
        }),
      );
      expect(badAuth.status).toBe(401);
    } finally {
      process.env.CRON_SECRET = prevSecret;
    }
  });
});
