"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createCustomerAction } from "@/server/actions/customer.actions";

interface QuickAddCustomerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}

export function QuickAddCustomerDialog({
  open,
  onOpenChange,
  onCreated,
}: QuickAddCustomerDialogProps) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [region, setRegion] = useState("");
  const [email, setEmail] = useState("");
  const [kvkkConsent, setKvkkConsent] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    startTransition(async () => {
      const result = await createCustomerAction({
        fullName,
        phone,
        region,
        email,
        tags: [],
        notes: "",
        reminderOptOut: false,
        kvkkConsent,
      });

      if (!result.ok) {
        setFormError(result.error.message);
        toast.error(result.error.message);
        return;
      }

      setFullName("");
      setPhone("");
      setRegion("");
      setEmail("");
      setKvkkConsent(true);
      toast.success("Müşteri eklendi ve Ödeme Takibi listesine alındı.");
      onOpenChange(false);
      onCreated();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Ödeme Takibine Müşteri Ekle</DialogTitle>
          <DialogDescription>
            Eklenen kişi hem Ödeme Takibi&apos;nde hem Müşteriler &amp; Tarlalar listesinde görünür.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {formError ? (
            <p role="alert" className="rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger-ink)]">
              {formError}
            </p>
          ) : null}

          <div className="space-y-1">
            <label htmlFor="qac-name" className="block text-xs font-semibold text-[var(--text)]">
              Ad Soyad *
            </label>
            <Input
              id="qac-name"
              placeholder="Örn. Mehmet Kaya"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={isPending}
              required
              className="h-11 rounded-xl"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="qac-phone" className="block text-xs font-semibold text-[var(--text)]">
                Telefon *
              </label>
              <Input
                id="qac-phone"
                type="tel"
                inputMode="tel"
                placeholder="0 532 123 45 67"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={isPending}
                required
                className="h-11 rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="qac-region" className="block text-xs font-semibold text-[var(--text)]">
                Bölge / İlçe *
              </label>
              <Input
                id="qac-region"
                placeholder="Örn. Polatlı"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                disabled={isPending}
                required
                className="h-11 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="qac-email" className="block text-xs font-semibold text-[var(--text)]">
              E-posta <span className="font-normal text-[var(--text-muted)]">(isteğe bağlı)</span>
            </label>
            <Input
              id="qac-email"
              type="email"
              placeholder="ornek@eposta.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isPending}
              className="h-11 rounded-xl"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-2 text-xs text-[var(--text-muted)]">
            <input
              type="checkbox"
              checked={kvkkConsent}
              onChange={(e) => setKvkkConsent(e.target.checked)}
              disabled={isPending}
              className="mt-0.5 size-4 rounded border-[var(--control-border)] accent-[var(--primary)]"
            />
            <span>
              <Link href="/kvkk" target="_blank" className="font-medium text-[var(--primary)] underline">
                KVKK aydınlatma metni
              </Link>{" "}
              kapsamında müşterinin rızası alındı.
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
              className="min-h-10 rounded-xl"
            >
              Vazgeç
            </Button>
            <Button type="submit" disabled={isPending} className="min-h-10 gap-2 rounded-xl">
              {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <UserPlus className="size-4" aria-hidden="true" />}
              <span>Kaydet</span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
