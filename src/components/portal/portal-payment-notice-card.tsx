"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Check, Copy, Landmark, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getIstanbulTodayString } from "@/lib/date";
import { submitPortalPaymentNoticeAction } from "@/server/actions/portal-payment.actions";

interface OrganizationOption {
  id: string;
  name: string;
  managerName: string | null;
}

interface PortalPaymentNoticeCardProps {
  organizations: OrganizationOption[];
  defaultOrganizationId: string;
  iban?: string | null;
}

export function PortalPaymentNoticeCard({
  organizations,
  defaultOrganizationId,
  iban,
}: PortalPaymentNoticeCardProps) {
  const [organizationId, setOrganizationId] = useState(
    organizations.some((o) => o.id === defaultOrganizationId)
      ? defaultOrganizationId
      : (organizations[0]?.id ?? ""),
  );
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"BANK_TRANSFER" | "CASH" | "CREDIT_CARD" | "CHECK">(
    "BANK_TRANSFER",
  );
  const [date, setDate] = useState(getIstanbulTodayString());
  const [note, setNote] = useState("");
  const [copiedIban, setCopiedIban] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function handleCopyIban() {
    if (!iban) return;
    try {
      await navigator.clipboard.writeText(iban);
      setCopiedIban(true);
      toast.success("IBAN kopyalandı.");
      window.setTimeout(() => setCopiedIban(false), 2000);
    } catch {
      toast.error("Kopyalanamadı; IBAN'ı elle seçebilirsiniz.");
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    startTransition(async () => {
      const result = await submitPortalPaymentNoticeAction({
        organizationId,
        amount,
        method,
        date,
        note,
      });

      if (!result.ok) {
        setFormError(result.error.message);
        toast.error(result.error.message);
        return;
      }

      setAmount("");
      setNote("");
      toast.success(
        `Ödeme bildiriminiz ${result.data.organizationName} yöneticisine iletildi.`,
      );
    });
  }

  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] sm:p-6">
      <div className="mb-4 flex items-start gap-2.5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-ink)]">
          <Send className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">
            Ödeme Bildirimi Gönder
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Havale/EFT, nakit veya diğer ödemelerinizi ilgili yöneticiye bildirin;
            yönetici onayladığında makbuzunuz aşağıda listelenir.
          </p>
        </div>
      </div>

      {iban ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <Landmark className="size-4 shrink-0 text-[var(--primary)]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Banka IBAN
              </p>
              <p className="truncate font-mono text-sm font-bold text-[var(--text)]">
                {iban}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyIban}
            className="min-h-9 gap-1.5 rounded-lg"
          >
            {copiedIban ? (
              <Check className="size-4 text-[var(--primary)]" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
            <span>Kopyala</span>
          </Button>
        </div>
      ) : null}

      {formError ? (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--danger-ink)]"
        >
          {formError}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="grid gap-3.5 sm:grid-cols-2">
        {organizations.length > 0 ? (
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="ppn-org" className="block text-xs font-semibold text-[var(--text)]">
              Ödeme Yapılan Yönetici / Şirket *
            </label>
            <select
              id="ppn-org"
              value={organizationId}
              onChange={(e) => setOrganizationId(e.target.value)}
              disabled={isPending}
              required
              className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
            >
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                  {org.managerName ? ` — ${org.managerName}` : ""}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor="ppn-amount" className="block text-xs font-semibold text-[var(--text)]">
            Tutar (₺) *
          </label>
          <Input
            id="ppn-amount"
            inputMode="decimal"
            placeholder="Örn. 1250,00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={isPending}
            required
            className="h-11 rounded-[12px] bg-[var(--surface)]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ppn-method" className="block text-xs font-semibold text-[var(--text)]">
            Ödeme Yöntemi *
          </label>
          <select
            id="ppn-method"
            value={method}
            onChange={(e) =>
              setMethod(
                e.target.value as "BANK_TRANSFER" | "CASH" | "CREDIT_CARD" | "CHECK",
              )
            }
            disabled={isPending}
            className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
          >
            <option value="BANK_TRANSFER">Havale / EFT</option>
            <option value="CASH">Nakit</option>
            <option value="CREDIT_CARD">Kredi Kartı</option>
            <option value="CHECK">Çek</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ppn-date" className="block text-xs font-semibold text-[var(--text)]">
            Ödeme Tarihi *
          </label>
          <Input
            id="ppn-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            disabled={isPending}
            required
            className="h-11 rounded-[12px] bg-[var(--surface)]"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="ppn-note" className="block text-xs font-semibold text-[var(--text)]">
            Açıklama / Dekont Referans No{" "}
            <span className="font-normal text-[var(--text-muted)]">(isteğe bağlı)</span>
          </label>
          <Textarea
            id="ppn-note"
            rows={2}
            placeholder="Örn. Garanti EFT — Dekont no: 123456"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={isPending}
            className="rounded-[12px] bg-[var(--surface)]"
          />
        </div>

        <div className="sm:col-span-2">
          <Button type="submit" disabled={isPending} className="min-h-11 gap-2 rounded-xl px-5">
            {isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="size-4" aria-hidden="true" />
            )}
            <span>Ödeme Bildirimini Gönder</span>
          </Button>
        </div>
      </form>
    </section>
  );
}
