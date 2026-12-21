"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, Plus, Repeat, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTR } from "@/lib/date";
import { formatMoneyTR } from "@/lib/format";
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type PaymentMethodValue,
} from "@/lib/finance-constants";
import {
  approveDraftExpenseAction,
  createRecurringExpenseAction,
  discardDraftExpenseAction,
  toggleRecurringExpenseAction,
} from "@/server/actions/finance-advanced.actions";
import type {
  DraftExpenseDTO,
  RecurringExpenseDTO,
} from "@/server/services/finance-reports.service";

export interface RecurringExpensesPanelProps {
  todayStr: string;
  rules: RecurringExpenseDTO[];
  drafts: DraftExpenseDTO[];
  onChanged: () => void;
}

export function RecurringExpensesPanel({
  todayStr,
  rules,
  drafts,
  onChanged,
}: RecurringExpensesPanelProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethodValue>("BANK_TRANSFER");
  const [dayOfMonth, setDayOfMonth] = useState("1");
  const [startsOn, setStartsOn] = useState(todayStr);
  const [draftAmounts, setDraftAmounts] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  function handleCreateRule(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createRecurringExpenseAction({
        title,
        category,
        amount,
        method,
        dayOfMonth: Number(dayOfMonth),
        startsOn,
        description: "",
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Tekrarlayan gider kuralı oluşturuldu.");
      setTitle("");
      setAmount("");
      onChanged();
    });
  }

  function handleToggle(rule: RecurringExpenseDTO) {
    startTransition(async () => {
      const res = await toggleRecurringExpenseAction({
        id: rule.id,
        isActive: !rule.isActive,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(rule.isActive ? "Kural duraklatıldı." : "Kural etkinleştirildi.");
      onChanged();
    });
  }

  function handleApproveDraft(draft: DraftExpenseDTO) {
    startTransition(async () => {
      const res = await approveDraftExpenseAction({
        id: draft.id,
        amount: draftAmounts[draft.id] ?? draft.amount,
        date: draft.date,
        method: draft.method,
        description: draft.description,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Taslak gider onaylandı ve deftere işlendi.");
      onChanged();
    });
  }

  function handleDiscardDraft(draft: DraftExpenseDTO) {
    startTransition(async () => {
      const res = await discardDraftExpenseAction({
        id: draft.id,
        reason: "Admin tarafından iptal edildi",
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Taslak gider iptal edildi.");
      onChanged();
    });
  }

  return (
    <div className="space-y-5">
      {drafts.length > 0 ? (
        <section className="rounded-[var(--radius-card)] border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-5">
          <h2 className="text-base font-bold text-[var(--accent-ink)]">
            Onay Bekleyen Taslak Giderler ({drafts.length})
          </h2>
          <p className="mt-0.5 text-xs text-[var(--accent-ink)]">
            Zamanlı görev tarafından oluşturuldu. Tutarı düzenleyip onaylayabilir
            veya iptal edebilirsiniz.
          </p>
          <div className="mt-3 space-y-2.5">
            {drafts.map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text)]">
                    {d.description || d.recurringTitle || d.category}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {formatDateTR(d.date)} · {d.category} ·{" "}
                    {PAYMENT_METHOD_LABELS[d.method]}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    className="h-9 w-28 text-right text-xs"
                    inputMode="decimal"
                    value={draftAmounts[d.id] ?? d.amount}
                    onChange={(e) =>
                      setDraftAmounts((prev) => ({
                        ...prev,
                        [d.id]: e.target.value,
                      }))
                    }
                    aria-label="Taslak tutarı"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleApproveDraft(d)}
                  >
                    <Check className="size-3.5" aria-hidden="true" />
                    <span>Onayla</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => handleDiscardDraft(d)}
                  >
                    <X className="size-3.5" aria-hidden="true" />
                    <span>İptal</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
        <div className="mb-4 flex items-center gap-2">
          <Repeat className="size-5 text-[var(--primary)]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Yeni Tekrarlayan Gider Kuralı
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Kira, sigorta, abonelik gibi düzenli giderler için her ay otomatik
              taslak oluşturulur.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateRule} className="grid gap-3 sm:grid-cols-6">
          <Input
            className="sm:col-span-2"
            placeholder="Başlık (Örn. Depo Kirası)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="min-h-11 rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <Input
            placeholder="Tutar (₺)"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
          <Input
            type="number"
            min={1}
            max={28}
            placeholder="Ay günü (1-28)"
            value={dayOfMonth}
            onChange={(e) => setDayOfMonth(e.target.value)}
            aria-label="Ayın günü"
            required
          />
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="size-4" aria-hidden="true" />
            )}
            <span>Kural Ekle</span>
          </Button>
          <div className="flex items-center gap-2 sm:col-span-3">
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethodValue)}
              className="min-h-11 flex-1 rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {PAYMENT_METHOD_LABELS[m]}
                </option>
              ))}
            </select>
            <Input
              type="date"
              value={startsOn}
              onChange={(e) => setStartsOn(e.target.value)}
              aria-label="Başlangıç tarihi"
              className="w-40"
              required
            />
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
        <div className="border-b border-[var(--border)] px-5 py-3.5">
          <h3 className="text-sm font-bold text-[var(--text)]">
            Tanımlı Kurallar ({rules.length})
          </h3>
        </div>
        {rules.length === 0 ? (
          <p className="p-5 text-sm text-[var(--text-muted)]">
            Henüz tekrarlayan gider kuralı eklenmedi.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {rules.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm"
              >
                <div>
                  <p className="font-semibold text-[var(--text)]">{r.title}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {r.category} · Her ayın {r.dayOfMonth}. günü · Son çalışma:{" "}
                    {r.lastRunOn ? formatDateTR(r.lastRunOn) : "Henüz çalışmadı"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="tabular-nums-money font-bold text-[var(--text)]">
                    {formatMoneyTR(r.amount)}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant={r.isActive ? "outline" : "default"}
                    disabled={isPending}
                    onClick={() => handleToggle(r)}
                  >
                    {r.isActive ? "Duraklat" : "Etkinleştir"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
