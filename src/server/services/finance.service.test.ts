import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";

interface MockReceivable {
  id: string;
  operationId: string;
  customerId: string;
  totalAmount: Prisma.Decimal;
  dueType: "FIXED" | "AT_HARVEST" | "ON_DELIVERY";
  dueDate: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
}

interface MockTransaction {
  id: string;
  type: "INCOME" | "EXPENSE";
  status: "POSTED" | "DRAFT";
  category: string;
  amount: Prisma.Decimal;
  date: Date;
  method: "CASH" | "BANK_TRANSFER" | "CREDIT_CARD" | "CHECK";
  customerId: string | null;
  description: string;
  checkNo: string | null;
  checkDueDate: Date | null;
  checkStatus: "PENDING" | "CASHED" | "BOUNCED" | null;
  reversesId: string | null;
  reversalReason: string | null;
  createdById: string | null;
  deletedAt: Date | null;
  createdAt: Date;
}

interface MockAllocation {
  id: string;
  transactionId: string;
  receivableId: string;
  amount: Prisma.Decimal;
  reversedAt: Date | null;
  reversalTransactionId: string | null;
}

interface MockPeriodLock {
  id: string;
  month: string;
  unlockedAt: Date | null;
}

const { state, mockTx } = vi.hoisted(() => {
  const s = {
    customers: new Set<string>(["cust_1"]),
    receivables: [] as MockReceivable[],
    transactions: [] as MockTransaction[],
    allocations: [] as MockAllocation[],
    periodLocks: [] as MockPeriodLock[],
    seq: 1,
  };

  function nextId(prefix: string) {
    const id = `${prefix}_${s.seq}`;
    s.seq += 1;
    return id;
  }

  const tx = {
    periodLock: {
      findUnique: vi.fn(async ({ where }: { where: { month: string } }) => {
        return s.periodLocks.find((p) => p.month === where.month) ?? null;
      }),
    },
    customer: {
      findFirst: vi.fn(async ({ where }: { where: { id: string } }) => {
        return s.customers.has(where.id) ? { id: where.id } : null;
      }),
    },
    receivable: {
      findUnique: vi.fn(async ({ where }: { where: { operationId?: string; id?: string } }) => {
        return (
          s.receivables.find(
            (r) =>
              (where.operationId && r.operationId === where.operationId) ||
              (where.id && r.id === where.id),
          ) ?? null
        );
      }),
      findMany: vi.fn(async ({ where }: { where: { customerId: string; deletedAt: null } }) => {
        return s.receivables.filter(
          (r) => r.customerId === where.customerId && r.deletedAt === null,
        );
      }),
      create: vi.fn(async ({ data }: { data: Omit<MockReceivable, "id" | "deletedAt" | "createdAt"> }) => {
        const rec: MockReceivable = {
          id: nextId("rec"),
          ...data,
          deletedAt: null,
          createdAt: new Date(Date.UTC(2026, 11, s.seq)),
        };
        s.receivables.push(rec);
        return rec;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<MockReceivable> }) => {
        const rec = s.receivables.find((r) => r.id === where.id);
        if (!rec) throw new Error("not found");
        Object.assign(rec, data);
        return rec;
      }),
    },
    allocation: {
      count: vi.fn(async ({ where }: { where: { receivableId: string; reversedAt: null } }) => {
        return s.allocations.filter(
          (a) => a.receivableId === where.receivableId && a.reversedAt === null,
        ).length;
      }),
      groupBy: vi.fn(async ({ where }: { where: { receivableId: { in: string[] }; reversedAt: null } }) => {
        const map = new Map<string, number>();
        for (const a of s.allocations) {
          if (a.reversedAt !== null) continue;
          if (!where.receivableId.in.includes(a.receivableId)) continue;
          map.set(a.receivableId, (map.get(a.receivableId) ?? 0) + Number(a.amount.toString()));
        }
        return [...map.entries()].map(([receivableId, sum]) => ({
          receivableId,
          _sum: { amount: sum.toFixed(2) },
        }));
      }),
      createMany: vi.fn(
        async ({ data }: { data: Array<{ transactionId: string; receivableId: string; amount: Prisma.Decimal }> }) => {
          for (const item of data) {
            s.allocations.push({
              id: nextId("alloc"),
              transactionId: item.transactionId,
              receivableId: item.receivableId,
              amount: item.amount,
              reversedAt: null,
              reversalTransactionId: null,
            });
          }
          return { count: data.length };
        },
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { transactionId: string; reversedAt: null };
          data: { reversedAt: Date; reversalTransactionId: string };
        }) => {
          let count = 0;
          for (const a of s.allocations) {
            if (a.transactionId === where.transactionId && a.reversedAt === null) {
              a.reversedAt = data.reversedAt;
              a.reversalTransactionId = data.reversalTransactionId;
              count += 1;
            }
          }
          return { count };
        },
      ),
    },
    transaction: {
      findFirst: vi.fn(async ({ where }: { where: { id: string } }) => {
        const t = s.transactions.find(
          (x) => x.id === where.id && x.deletedAt === null,
        );
        if (!t) return null;
        const reversedBy =
          s.transactions.find((x) => x.reversesId === t.id) ?? null;
        return { ...t, reversedBy: reversedBy ? { id: reversedBy.id } : null };
      }),
      findMany: vi.fn(async ({ where }: { where: { customerId: string } }) => {
        const reversedOriginals = new Set(
          s.transactions.map((t) => t.reversesId).filter(Boolean),
        );
        return s.transactions
          .filter(
            (t) =>
              t.customerId === where.customerId &&
              t.type === "INCOME" &&
              t.status === "POSTED" &&
              t.deletedAt === null &&
              t.reversesId === null &&
              !reversedOriginals.has(t.id),
          )
          .map((t) => ({
            ...t,
            allocations: s.allocations
              .filter((a) => a.transactionId === t.id && a.reversedAt === null)
              .map((a) => ({ amount: a.amount })),
          }));
      }),
      create: vi.fn(async ({ data }: { data: Partial<MockTransaction> }) => {
        const created: MockTransaction = {
          id: nextId("tx"),
          type: data.type ?? "INCOME",
          status: data.status ?? "POSTED",
          category: data.category ?? "İlaçlama Hizmeti",
          amount: data.amount!,
          date: data.date ?? new Date(Date.UTC(2026, 11, 15)),
          method: data.method ?? "CASH",
          customerId: data.customerId ?? null,
          description: data.description ?? "",
          checkNo: data.checkNo ?? null,
          checkDueDate: data.checkDueDate ?? null,
          checkStatus: data.checkStatus ?? null,
          reversesId: data.reversesId ?? null,
          reversalReason: data.reversalReason ?? null,
          createdById: data.createdById ?? null,
          deletedAt: null,
          createdAt: new Date(Date.UTC(2026, 11, s.seq)),
        };
        s.transactions.push(created);
        return created;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<MockTransaction> }) => {
        const t = s.transactions.find((x) => x.id === where.id);
        if (!t) throw new Error("not found");
        Object.assign(t, data);
        return t;
      }),
    },
  };

  return { state: s, mockTx: tx };
});

vi.mock("@/lib/db", () => ({
  db: {
    ...mockTx,
    $transaction: vi.fn(async <T>(fn: (tx: typeof mockTx) => Promise<T>) =>
      fn(mockTx),
    ),
  },
}));

import {
  addExpense,
  autoAllocateAdvance,
  cancelReceivableForOperationInTx,
  createReceivableForOperationInTx,
  recordCustomerPayment,
  reverseTransaction,
} from "@/server/services/finance.service";
import { updateCheckStatusRecord } from "@/server/services/finance-advanced.service";

function resetState() {
  state.receivables = [];
  state.transactions = [];
  state.allocations = [];
  state.periodLocks = [];
  state.seq = 1;
  vi.clearAllMocks();
}

describe("finance.service muhasebe kurallari", () => {
  beforeEach(resetState);

  it("ayni operasyon icin cift alacak olusumunu engeller", async () => {
    const first = await createReceivableForOperationInTx(
      mockTx as unknown as Parameters<typeof createReceivableForOperationInTx>[0],
      {
        operationId: "op_1",
        customerId: "cust_1",
        totalAmount: new Prisma.Decimal("10000.00"),
        dueType: "FIXED",
        paymentDueDate: new Date(Date.UTC(2026, 11, 20)),
        operationDate: new Date(Date.UTC(2026, 11, 10)),
      },
    );
    const second = await createReceivableForOperationInTx(
      mockTx as unknown as Parameters<typeof createReceivableForOperationInTx>[0],
      {
        operationId: "op_1",
        customerId: "cust_1",
        totalAmount: new Prisma.Decimal("10000.00"),
        dueType: "FIXED",
        paymentDueDate: new Date(Date.UTC(2026, 11, 20)),
        operationDate: new Date(Date.UTC(2026, 11, 10)),
      },
    );

    expect(first?.created).toBe(true);
    expect(second?.created).toBe(false);
    expect(second?.id).toBe(first?.id);
    expect(state.receivables).toHaveLength(1);
  });

  it("kismi tahsilat (10.000 borc, 4.000 tahsil -> kalan 6.000) ve ters kayit calisir", async () => {
    await createReceivableForOperationInTx(
      mockTx as unknown as Parameters<typeof createReceivableForOperationInTx>[0],
      {
        operationId: "op_1",
        customerId: "cust_1",
        totalAmount: new Prisma.Decimal("10000.00"),
        dueType: "FIXED",
        paymentDueDate: new Date(Date.UTC(2026, 11, 20)),
        operationDate: new Date(Date.UTC(2026, 11, 10)),
      },
    );

    const payment = await recordCustomerPayment(
      {
        customerId: "cust_1",
        amount: "4000.00",
        date: "2026-12-15",
        method: "BANK_TRANSFER",
        category: "İlaçlama Hizmeti",
        description: "Kısmi tahsilat",
        autoAllocate: true,
      },
      "admin_1",
    );

    expect(payment.allocatedTotal).toBe("4000.00");
    expect(payment.advanceAmount).toBe("0.00");
    expect(state.allocations).toHaveLength(1);
    expect(state.allocations[0]?.amount.toString()).toBe("4000");

    // Allocation varken operasyon iptal edilmeye calisilirsa reddedilir
    await expect(
      cancelReceivableForOperationInTx(
        mockTx as unknown as Parameters<typeof cancelReceivableForOperationInTx>[0],
        "op_1",
      ),
    ).rejects.toThrow(/ters kayıt/i);

    // Ters kayit yapildiginda allocation geri alinir ve alacak yeniden acilir
    const rev = await reverseTransaction(
      payment.transactionId,
      "Yanlış tutar girildi",
      "admin_1",
    );
    expect(rev.reversedAllocationCount).toBe(1);
    expect(state.allocations[0]?.reversedAt).not.toBeNull();

    // Artik operasyon alacagi iptal edilebilir
    const cancelled = await cancelReceivableForOperationInTx(
      mockTx as unknown as Parameters<typeof cancelReceivableForOperationInTx>[0],
      "op_1",
    );
    expect(cancelled).not.toBeNull();
  });

  it("tek odemeyle iki alacagi kapatir, artan tutari avans olarak tutar ve yeni alacaga mahsup eder", async () => {
    await createReceivableForOperationInTx(
      mockTx as unknown as Parameters<typeof createReceivableForOperationInTx>[0],
      {
        operationId: "op_1",
        customerId: "cust_1",
        totalAmount: new Prisma.Decimal("3000.00"),
        dueType: "FIXED",
        paymentDueDate: new Date(Date.UTC(2026, 11, 10)),
        operationDate: new Date(Date.UTC(2026, 11, 1)),
      },
    );
    await createReceivableForOperationInTx(
      mockTx as unknown as Parameters<typeof createReceivableForOperationInTx>[0],
      {
        operationId: "op_2",
        customerId: "cust_1",
        totalAmount: new Prisma.Decimal("2000.00"),
        dueType: "FIXED",
        paymentDueDate: new Date(Date.UTC(2026, 11, 15)),
        operationDate: new Date(Date.UTC(2026, 11, 5)),
      },
    );

    const payment = await recordCustomerPayment(
      {
        customerId: "cust_1",
        amount: "7500.00",
        date: "2026-12-15",
        method: "CASH",
        category: "İlaçlama Hizmeti",
        description: "Toplu ödeme + avans",
        autoAllocate: true,
      },
      "admin_1",
    );

    expect(payment.allocatedTotal).toBe("5000.00");
    expect(payment.advanceAmount).toBe("2500.00");
    expect(payment.allocations).toHaveLength(2);

    // Yeni 4.000 TL alacak dogunca 2.500 TL avans mahsup edilir
    await createReceivableForOperationInTx(
      mockTx as unknown as Parameters<typeof createReceivableForOperationInTx>[0],
      {
        operationId: "op_3",
        customerId: "cust_1",
        totalAmount: new Prisma.Decimal("4000.00"),
        dueType: "FIXED",
        paymentDueDate: new Date(Date.UTC(2026, 11, 25)),
        operationDate: new Date(Date.UTC(2026, 11, 16)),
      },
    );

    const mahsup = await autoAllocateAdvance("cust_1");
    expect(mahsup.allocatedTotal).toBe("2500.00");
    expect(mahsup.allocationsCreated).toBe(1);
  });

  it("manuel dagitimda fazla allocation tutarini reddeder", async () => {
    const rec = await createReceivableForOperationInTx(
      mockTx as unknown as Parameters<typeof createReceivableForOperationInTx>[0],
      {
        operationId: "op_over",
        customerId: "cust_1",
        totalAmount: new Prisma.Decimal("5000.00"),
        dueType: "ON_DELIVERY",
        paymentDueDate: null,
        operationDate: new Date(Date.UTC(2026, 11, 10)),
      },
    );

    await expect(
      recordCustomerPayment(
        {
          customerId: "cust_1",
          amount: "6000.00",
          date: "2026-12-15",
          method: "CASH",
          category: "İlaçlama Hizmeti",
          description: "Fazla dağıtım denemesi",
          autoAllocate: false,
          allocations: [{ receivableId: rec!.id, amount: "5500.00" }],
        },
        "admin_1",
      ),
    ).rejects.toThrow(/kalan borç/i);
  });

  it("kilitli donemde gider eklenmesini engeller", async () => {
    state.periodLocks.push({
      id: "lock_1",
      month: "2026-11",
      unlockedAt: null,
    });

    await expect(
      addExpense(
        {
          category: "Yakıt/Jeneratör",
          amount: "1200.00",
          date: "2026-11-18",
          method: "CASH",
          description: "Kilitli ay gideri",
        },
        "admin_1",
      ),
    ).rejects.toThrow(/2026-11 dönemi kapatıldığı/i);
  });

  it("karsiliksiz cek otomatik ters kayit olusturur ve alacagi yeniden acar", async () => {
    await createReceivableForOperationInTx(
      mockTx as unknown as Parameters<typeof createReceivableForOperationInTx>[0],
      {
        operationId: "op_chk",
        customerId: "cust_1",
        totalAmount: new Prisma.Decimal("8000.00"),
        dueType: "FIXED",
        paymentDueDate: new Date(Date.UTC(2026, 11, 20)),
        operationDate: new Date(Date.UTC(2026, 11, 10)),
      },
    );

    const payment = await recordCustomerPayment(
      {
        customerId: "cust_1",
        amount: "8000.00",
        date: "2026-12-15",
        method: "CHECK",
        category: "İlaçlama Hizmeti",
        description: "Çek tahsilatı",
        autoAllocate: true,
        checkNo: "CHK-9901",
        checkDueDate: "2026-12-28",
      },
      "admin_1",
    );

    expect(state.allocations[0]?.reversedAt).toBeNull();

    const bounced = await updateCheckStatusRecord({
      transactionId: payment.transactionId,
      checkStatus: "BOUNCED",
      reason: "Banka karşılıksız kaşesi",
      actorId: "admin_1",
    });

    expect(bounced.checkStatus).toBe("BOUNCED");
    expect(bounced.reversalId).not.toBeNull();
    expect(bounced.reopenedAllocations).toBe(1);
    expect(state.allocations[0]?.reversedAt).not.toBeNull();
  });
});
