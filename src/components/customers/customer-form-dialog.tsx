"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatPhoneTR } from "@/lib/format";
import { CUSTOMER_TAGS, type CustomerTag } from "@/lib/validators/customer";
import {
  createCustomerAction,
  updateCustomerAction,
} from "@/server/actions/customer.actions";
import type { CustomerListItemDTO } from "@/server/services/customer.service";

export interface CustomerFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: CustomerListItemDTO | null;
  onSaved?: () => void;
}

export function CustomerFormDialog(props: CustomerFormDialogProps) {
  if (!props.open) return null;
  return (
    <CustomerFormDialogInner
      key={props.customer?.id ?? "new"}
      {...props}
    />
  );
}

function CustomerFormDialogInner({
  open,
  onOpenChange,
  customer,
  onSaved,
}: CustomerFormDialogProps) {
  const isEdit = Boolean(customer);
  const [fullName, setFullName] = useState(customer?.fullName ?? "");
  const [phone, setPhone] = useState(
    customer?.phone ? formatPhoneTR(customer.phone) : "",
  );
  const [email, setEmail] = useState(customer?.email ?? "");
  const [region, setRegion] = useState(customer?.region ?? "");
  const [tags, setTags] = useState<CustomerTag[]>(() =>
    (customer?.tags ?? []).filter((t): t is CustomerTag =>
      (CUSTOMER_TAGS as readonly string[]).includes(t),
    ),
  );
  const [notes, setNotes] = useState(customer?.notes ?? "");
  const [reminderOptOut, setReminderOptOut] = useState(
    customer?.reminderOptOut ?? false,
  );
  const [kvkkConsent, setKvkkConsent] = useState(Boolean(customer?.consentAt));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function toggleTag(tag: CustomerTag) {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    startTransition(async () => {
      const payload = {
        fullName,
        phone,
        email,
        region,
        tags,
        notes,
        reminderOptOut,
        kvkkConsent,
      };
      const result = isEdit && customer
        ? await updateCustomerAction({ id: customer.id, ...payload })
        : await createCustomerAction(payload);

      if (!result.ok) {
        setFormError(result.error.message);
        setFieldErrors(result.error.fieldErrors ?? {});
        toast.error(result.error.message);
        return;
      }

      toast.success(isEdit ? "Müşteri güncellendi." : "Yeni müşteri eklendi.");
      onOpenChange(false);
      onSaved?.();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-[var(--text)]">
            {isEdit ? "Müşteriyi Düzenle" : "Yeni Müşteri Ekle"}
          </DialogTitle>
          <DialogDescription className="text-sm text-[var(--text-muted)]">
            İletişim, bölge ve etiket bilgilerini girin. Telefon numarası benzersiz olmalıdır.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--danger-ink)]"
            >
              {formError}
            </div>
          ) : null}

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="cust-fullName" className="block text-sm font-semibold text-[var(--text)]">
                Ad Soyad *
              </label>
              <Input
                id="cust-fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Örn. Mehmet Demir"
                aria-invalid={Boolean(fieldErrors.fullName)}
                disabled={isPending}
                required
              />
              {fieldErrors.fullName ? (
                <p className="text-xs font-medium text-[var(--danger-ink)]">{fieldErrors.fullName[0]}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cust-phone" className="block text-sm font-semibold text-[var(--text)]">
                Cep Telefonu *
              </label>
              <Input
                id="cust-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0 532 123 45 67"
                aria-invalid={Boolean(fieldErrors.phone)}
                disabled={isPending}
                required
              />
              {fieldErrors.phone ? (
                <p className="text-xs font-medium text-[var(--danger-ink)]">{fieldErrors.phone[0]}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cust-region" className="block text-sm font-semibold text-[var(--text)]">
                Bölge / İlçe *
              </label>
              <Input
                id="cust-region"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="Örn. Bafra / Samsun"
                aria-invalid={Boolean(fieldErrors.region)}
                disabled={isPending}
                required
              />
              {fieldErrors.region ? (
                <p className="text-xs font-medium text-[var(--danger-ink)]">{fieldErrors.region[0]}</p>
              ) : null}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="cust-email" className="block text-sm font-semibold text-[var(--text)]">
                E-posta (isteğe bağlı)
              </label>
              <Input
                id="cust-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@alanadi.com"
                aria-invalid={Boolean(fieldErrors.email)}
                disabled={isPending}
              />
              {fieldErrors.email ? (
                <p className="text-xs font-medium text-[var(--danger-ink)]">{fieldErrors.email[0]}</p>
              ) : null}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <span className="block text-sm font-semibold text-[var(--text)]">Etiketler</span>
              <div className="flex flex-wrap gap-2">
                {CUSTOMER_TAGS.map((tag) => {
                  const selected = tags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      disabled={isPending}
                      aria-pressed={selected}
                      className={cn(
                        "min-h-9 rounded-full border px-3.5 text-sm font-semibold transition-colors",
                        selected
                          ? "border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary-ink)]"
                          : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]",
                      )}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="cust-notes" className="block text-sm font-semibold text-[var(--text)]">
                Notlar
              </label>
              <Textarea
                id="cust-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ödeme alışkanlığı, ulaşım veya iletişim notu"
                disabled={isPending}
                className="rounded-[12px] border-[var(--control-border)] bg-[var(--surface)]"
              />
            </div>

            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-[var(--text)] sm:col-span-2">
              <input
                type="checkbox"
                checked={reminderOptOut}
                onChange={(e) => setReminderOptOut(e.target.checked)}
                disabled={isPending}
                className="size-4 accent-[var(--primary)]"
              />
              <span>Otomatik ödeme/randevu hatırlatmalarını bu müşteri için kapat</span>
            </label>

            <div className="space-y-1 sm:col-span-2">
              <label className="flex min-h-11 cursor-pointer items-start gap-2.5 text-sm text-[var(--text)]">
                <input
                  type="checkbox"
                  checked={kvkkConsent}
                  onChange={(e) => setKvkkConsent(e.target.checked)}
                  disabled={isPending}
                  aria-invalid={Boolean(fieldErrors.kvkkConsent)}
                  className="mt-1 size-4 accent-[var(--primary)]"
                />
                <span>
                  <Link
                    href="/kvkk"
                    target="_blank"
                    className="font-semibold text-[var(--primary-ink)] underline underline-offset-4"
                  >
                    KVKK Aydınlatma Metni
                  </Link>{" "}
                  kapsamında müşteri bilgilendirildi ve iletişim onayı alındı.
                </span>
              </label>
              {fieldErrors.kvkkConsent ? (
                <p className="text-xs font-medium text-[var(--danger-ink)]">
                  {fieldErrors.kvkkConsent[0]}
                </p>
              ) : null}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Vazgeç
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              <span>{isPending ? "Kaydediliyor..." : isEdit ? "Güncelle" : "Kaydet"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
