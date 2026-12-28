"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  HandCoins,
  Settings,
  UserPlus,
  Wallet,
} from "lucide-react";
import { PaymentCollectionDialog } from "@/components/finance/payment-collection-dialog";
import { PaymentsAgingTab } from "@/components/finance/payments-aging-tab";
import { PaymentsChecksTab } from "@/components/finance/payments-checks-tab";
import {
  PaymentsCustomersPanel,
  type PaymentCustomerRow,
} from "@/components/finance/payments-customers-panel";
import { PaymentsNotificationHistoryTab } from "@/components/finance/payments-notification-history-tab";
import { PaymentsReceivablesTab } from "@/components/finance/payments-receivables-tab";
import { QuickAddCustomerDialog } from "@/components/finance/quick-add-customer-dialog";
import type { SimpleCustomerOption } from "@/components/finance/transaction-form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Button } from "@/components/ui/button";
import { formatMoneyTR } from "@/lib/format";
import type {
  PaymentsOverviewTotalsDTO,
  ReceivableRowDTO,
} from "@/server/services/finance-query.service";
import type {
  CheckRowDTO,
  ReceivablesAgingReportDTO,
} from "@/server/services/finance-reports.service";
import type { NotificationLogRowDTO } from "@/server/services/notification.service";

export type PaymentsTab = "receivables" | "aging" | "checks" | "history";

const TAB_OPTIONS = [
  { value: "receivables", label: "Alacaklar & Hasat" },
  { value: "aging", label: "Yaşlandırma" },
  { value: "checks", label: "Çek Takibi" },
  { value: "history", label: "Bildirim Geçmişi" },
] as const;

export interface PaymentsPageClientProps {
  todayStr: string;
  initialTab: PaymentsTab;
  initialStatusFilter: string;
  totals: PaymentsOverviewTotalsDTO;
  receivables: ReceivableRowDTO[];
  aging: ReceivablesAgingReportDTO;
  checks: CheckRowDTO[];
  customers: SimpleCustomerOption[];
  customerRows: PaymentCustomerRow[];
  businessContext: { companyName: string; phone: string; iban: string };
  initialLogs: {
    items: NotificationLogRowDTO[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export function PaymentsPageClient({
  todayStr,
  initialTab,
  initialStatusFilter,
  totals,
  receivables,
  aging,
  checks,
  customers,
  customerRows,
  businessContext,
  initialLogs,
}: PaymentsPageClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<PaymentsTab>(initialTab);
  const [paymentModalCustomerId, setPaymentModalCustomerId] = useState<
    string | null
  >(null);
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Ödeme Takip Merkezi"
        description="Vade takibi, otomatik/manuel ödeme hatırlatmaları, yaşlandırma dilimleri ve çek takibi."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard/settings/notifications"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
            >
              <Settings className="size-4" aria-hidden="true" />
              <span>Şablonlar</span>
            </Link>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAddCustomerOpen(true)}
            >
              <UserPlus className="size-4" aria-hidden="true" />
              <span>Müşteri Ekle</span>
            </Button>
            <Button type="button" onClick={() => setPaymentModalCustomerId("")}>
              <HandCoins className="size-4" aria-hidden="true" />
              <span>Tahsilat Al</span>
            </Button>
          </div>
        }
      />

      {/* Toplam alacak + avans ozeti */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
            <Wallet className="size-3.5 text-[var(--primary)]" aria-hidden="true" />
            Toplam Açık Alacak
          </p>
          <p className="mt-1.5 text-xl font-extrabold tabular-nums-money text-[var(--text)]">
            {formatMoneyTR(totals.totalOpenReceivables)}
          </p>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--danger-ink)]">
            <AlertTriangle className="size-3.5" aria-hidden="true" />
            Gecikmiş Alacak
          </p>
          <p className="mt-1.5 text-xl font-extrabold tabular-nums-money text-[var(--danger-ink)]">
            {formatMoneyTR(totals.overdueReceivables)}
          </p>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-ink)]">
            <CalendarClock className="size-3.5" aria-hidden="true" />
            Önümüzdeki 7 Gün
          </p>
          <p className="mt-1.5 text-xl font-extrabold tabular-nums-money text-[var(--accent-ink)]">
            {formatMoneyTR(totals.next7DaysReceivables)}
          </p>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--primary-ink)]">
            <HandCoins className="size-3.5" aria-hidden="true" />
            Müşteri Avans Bakiyesi
          </p>
          <p className="mt-1.5 text-xl font-extrabold tabular-nums-money text-[var(--primary-ink)]">
            {formatMoneyTR(totals.totalCustomerAdvances)}
          </p>
        </div>
      </div>

      <SegmentedControl
        ariaLabel="Ödeme takibi sekmeleri"
        options={TAB_OPTIONS}
        value={tab}
        onChange={setTab}
      />

      {tab === "receivables" ? (
        <div className="space-y-5">
          <PaymentsReceivablesTab
            todayStr={todayStr}
            receivables={receivables}
            initialStatusFilter={initialStatusFilter}
            businessContext={businessContext}
            onCollectPayment={setPaymentModalCustomerId}
            onChanged={() => router.refresh()}
          />
          <PaymentsCustomersPanel
            customers={customerRows}
            onCollect={setPaymentModalCustomerId}
            onAddCustomer={() => setAddCustomerOpen(true)}
          />
        </div>
      ) : tab === "aging" ? (
        <PaymentsAgingTab aging={aging} />
      ) : tab === "checks" ? (
        <PaymentsChecksTab checks={checks} onChanged={() => router.refresh()} />
      ) : (
        <PaymentsNotificationHistoryTab initialData={initialLogs} />
      )}

      <PaymentCollectionDialog
        open={paymentModalCustomerId !== null}
        onOpenChange={(open) => !open && setPaymentModalCustomerId(null)}
        defaultDate={todayStr}
        customers={customers}
        initialCustomerId={paymentModalCustomerId ?? ""}
        onSaved={() => router.refresh()}
      />

      <QuickAddCustomerDialog
        open={addCustomerOpen}
        onOpenChange={setAddCustomerOpen}
        onCreated={() => router.refresh()}
      />
    </div>
  );
}
