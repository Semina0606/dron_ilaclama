"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { FileText, Plus } from "lucide-react";
import { OperationFormDialog } from "@/components/operations/operation-form-dialog";
import { OperationsListSection } from "@/components/operations/operations-list-section";
import { QuoteFormDialog } from "@/components/operations/quote-form-dialog";
import { QuotesListSection } from "@/components/operations/quotes-list-section";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CropFollowUpTemplate } from "@/lib/day-plan-utils";
import type { Role } from "@/server/dal/guards";
import type {
  OperationFormOptions,
  OperationListResult,
} from "@/server/services/operation-query.service";
import type { OperationDTO } from "@/server/services/operation-types";
import type { QuoteListResult } from "@/server/services/quote-query.service";

export interface OperationsPageClientProps {
  userRole: Role;
  listData: OperationListResult;
  quotesData: QuoteListResult | null;
  formOptions: OperationFormOptions;
  cropTemplates: CropFollowUpTemplate[];
  initialTab: "operations" | "quotes";
  openNewOnLoad: boolean;
  initialAppointmentId: string | null;
  filters: {
    customerId: string;
    operatorId: string;
    status: string;
    dateFrom: string;
    dateTo: string;
  };
}

export function OperationsPageClient({
  userRole,
  listData,
  quotesData,
  formOptions,
  cropTemplates,
  initialTab,
  openNewOnLoad,
  initialAppointmentId,
  filters,
}: OperationsPageClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isAdmin = userRole === "ADMIN";

  const [activeTab, setActiveTab] = useState<"operations" | "quotes">(
    isAdmin ? initialTab : "operations",
  );
  const [opDialogOpen, setOpDialogOpen] = useState(
    isAdmin && (openNewOnLoad || Boolean(initialAppointmentId)),
  );
  const [editingOp, setEditingOp] = useState<OperationDTO | null>(null);
  const [quoteDialogOpen, setQuoteDialogOpen] = useState(false);

  function updateQuery(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("new");
    params.delete("appointmentId");
    for (const [k, v] of Object.entries(updates)) {
      if (v) params.set(k, v);
      else params.delete(k);
    }
    const qs = params.toString();
    router.push(qs ? `/dashboard/operations?${qs}` : "/dashboard/operations");
  }

  function handleTabChange(next: string) {
    const val = next === "quotes" && isAdmin ? "quotes" : "operations";
    setActiveTab(val);
    updateQuery({ tab: val === "quotes" ? "quotes" : null });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="İlaçlama Operasyonları"
        description={
          isAdmin
            ? "Dönüm, saat ve hibrit fiyatlandırma, operasyon takibi ve müşteri teklifleri."
            : "Size atanan ilaçlama operasyonlarını başlatın, saha ölçümlerini ve fotoğrafları kaydedin."
        }
        actions={
          isAdmin ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuoteDialogOpen(true)}
              >
                <FileText className="size-4" aria-hidden="true" />
                <span>Yeni Teklif</span>
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setEditingOp(null);
                  setOpDialogOpen(true);
                }}
              >
                <Plus className="size-4" aria-hidden="true" />
                <span>Yeni Operasyon</span>
              </Button>
            </>
          ) : null
        }
      />

      {isAdmin && quotesData ? (
        <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
          <TabsList className="flex h-auto flex-wrap justify-start gap-1 rounded-[14px] bg-[var(--surface-2)] p-1">
            <TabsTrigger value="operations">
              Operasyonlar ({listData.total})
            </TabsTrigger>
            <TabsTrigger value="quotes">
              Teklifler ({quotesData.total})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="operations">
            <OperationsListSection
              listData={listData}
              customers={formOptions.customers}
              operators={formOptions.operators}
              cropTemplates={cropTemplates}
              userRole={userRole}
              filters={filters}
              onUpdateQuery={updateQuery}
              onEditOperation={(op) => {
                setEditingOp(op);
                setOpDialogOpen(true);
              }}
              onOpenNew={() => {
                setEditingOp(null);
                setOpDialogOpen(true);
              }}
              onRefresh={() => router.refresh()}
            />
          </TabsContent>

          <TabsContent value="quotes">
            <QuotesListSection
              quotesData={quotesData}
              customers={formOptions.customers}
              operators={formOptions.operators}
              onOpenNewQuote={() => setQuoteDialogOpen(true)}
              onRefresh={() => router.refresh()}
            />
          </TabsContent>
        </Tabs>
      ) : (
        <OperationsListSection
          listData={listData}
          customers={formOptions.customers}
          operators={formOptions.operators}
          cropTemplates={cropTemplates}
          userRole={userRole}
          filters={filters}
          onUpdateQuery={updateQuery}
          onEditOperation={() => undefined}
          onOpenNew={() => undefined}
          onRefresh={() => router.refresh()}
        />
      )}

      {isAdmin && formOptions.pricingSettings ? (
        <>
          <OperationFormDialog
            open={opDialogOpen}
            onOpenChange={(next) => {
              setOpDialogOpen(next);
              if (!next) setEditingOp(null);
            }}
            editingOperation={editingOp}
            initialAppointmentId={editingOp ? null : initialAppointmentId}
            customers={formOptions.customers}
            operators={formOptions.operators}
            drones={formOptions.drones}
            chemicalStocks={formOptions.chemicalStocks}
            approvedAppointments={formOptions.approvedAppointments}
            pricingSettings={formOptions.pricingSettings}
            onSaved={() => router.refresh()}
          />

          <QuoteFormDialog
            open={quoteDialogOpen}
            onOpenChange={setQuoteDialogOpen}
            customers={formOptions.customers}
            pricingSettings={formOptions.pricingSettings}
            onSaved={() => {
              setActiveTab("quotes");
              router.refresh();
            }}
          />
        </>
      ) : null}
    </div>
  );
}
