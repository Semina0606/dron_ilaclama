"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { HandCoins } from "lucide-react";
import { PaymentCollectionDialog } from "@/components/finance/payment-collection-dialog";
import { PaymentsAgingTab } from "@/components/finance/payments-aging-tab";
import { PaymentsChecksTab } from "@/components/finance/payments-checks-tab";
import { PaymentsReceivablesTab } from "@/components/finance/payments-receivables-tab";
import type { SimpleCustomerOption } from "@/components/finance/transaction-form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Button } from "@/components/ui/button";
import type { ReceivableRowDTO } from "@/server/services/finance-query.service";
import type {
  CheckRowDTO,
  ReceivablesAgingReportDTO,
} from "@/server/services/finance-reports.service";

export type PaymentsTab = "receivables" | "aging" | "checks";

const TAB_OPTIONS = [
  { value: "receivables", label: "Alacaklar & Hasat" },
  { value: "aging", label: "Yaşlandırma" },
  { value: "checks", label: "Çek Takibi" },
] as const;

export interface PaymentsPageClientProps {
  todayStr: string;
  initialTab: PaymentsTab;
  initialStatusFilter: string;
  receivables: ReceivableRowDTO[];
  aging: ReceivablesAgingReportDTO;
  checks: CheckRowDTO[];
  customers: SimpleCustomerOption[];
}

export function PaymentsPageClient({
  todayStr,
  initialTab,
  initialStatusFilter,
  receivables,
  aging,
  checks,
  customers,
}: PaymentsPageClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<PaymentsTab>(initialTab);
  const [paymentModalCustomerId, setPaymentModalCustomerId] = useState<
    string | null
  >(null);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Ödeme Takibi"
        description="Müşteri alacakları, hasatta ödeme vadeleri, yaşlandırma dilimleri ve çek takibi."
        actions={
          <Button type="button" onClick={() => setPaymentModalCustomerId("")}>
            <HandCoins className="size-4" aria-hidden="true" />
            <span>Tahsilat Al</span>
          </Button>
        }
      />

      <SegmentedControl
        ariaLabel="Ödeme takibi sekmeleri"
        options={TAB_OPTIONS}
        value={tab}
        onChange={setTab}
      />

      {tab === "receivables" ? (
        <PaymentsReceivablesTab
          todayStr={todayStr}
          receivables={receivables}
          initialStatusFilter={initialStatusFilter}
          onCollectPayment={setPaymentModalCustomerId}
          onChanged={() => router.refresh()}
        />
      ) : tab === "aging" ? (
        <PaymentsAgingTab aging={aging} />
      ) : (
        <PaymentsChecksTab checks={checks} onChanged={() => router.refresh()} />
      )}

      <PaymentCollectionDialog
        open={paymentModalCustomerId !== null}
        onOpenChange={(open) => !open && setPaymentModalCustomerId(null)}
        defaultDate={todayStr}
        customers={customers}
        initialCustomerId={paymentModalCustomerId ?? ""}
        onSaved={() => router.refresh()}
      />
    </div>
  );
}
