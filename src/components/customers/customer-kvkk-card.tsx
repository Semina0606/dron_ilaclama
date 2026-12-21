"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Download, FileSpreadsheet, ShieldAlert, UserX } from "lucide-react";
import { toast } from "sonner";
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
import { anonymizeCustomerAction } from "@/server/actions/customer.actions";

export function CustomerKvkkCard({
  customerId,
  customerName,
}: {
  customerId: string;
  customerName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleAnonymize() {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await anonymizeCustomerAction({ id: customerId, reason });
      if (!res.ok) {
        setErrorMsg(res.error.message);
        toast.error(res.error.message);
        return;
      }
      toast.success("Müşteri kişisel verileri KVKK kapsamında anonimleştirildi.");
      setOpen(false);
      router.push("/dashboard/customers");
      router.refresh();
    });
  }

  return (
    <div className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[var(--text)]">
            KVKK Veri Taşınabilirliği ve Anonimleştirme
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Veri sahibi başvurularında tüm müşteri kayıtlarını dışa aktarabilir
            veya finansal satırları koruyarak kişisel verileri anonimleştirebilirsiniz.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/customers/${encodeURIComponent(customerId)}/kvkk-export?format=json`}
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface-2)]"
          >
            <Download className="size-4" aria-hidden="true" />
            <span>JSON İndir</span>
          </a>
          <a
            href={`/api/customers/${encodeURIComponent(customerId)}/kvkk-export?format=xlsx`}
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface-2)]"
          >
            <FileSpreadsheet className="size-4" aria-hidden="true" />
            <span>Excel İndir</span>
          </a>
          <Button
            type="button"
            variant="destructive"
            onClick={() => setOpen(true)}
          >
            <UserX className="size-4" aria-hidden="true" />
            <span>KVKK Anonimleştir</span>
          </Button>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="size-5 text-[var(--danger)]" aria-hidden="true" />
              <span>KVKK Müşteri Anonimleştirme</span>
            </DialogTitle>
            <DialogDescription>
              <strong>{customerName}</strong> kaydının ad, telefon, e-posta, konum
              ve portal erişimi kalıcı olarak anonimleştirilecek. Yasal saklama
              gereği alacak ve ödeme satırları korunacaktır.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <label
              htmlFor="kvkk-reason"
              className="block text-sm font-semibold text-[var(--text)]"
            >
              Başvuru / İşlem Nedeni
            </label>
            <Input
              id="kvkk-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Örn: Müşteri yazılı KVKK silme talebi (#2026-04)"
              aria-invalid={Boolean(errorMsg)}
            />
            {errorMsg ? (
              <p role="alert" className="text-xs font-semibold text-[var(--danger-ink)]">
                {errorMsg}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setOpen(false)}
            >
              Vazgeç
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending || reason.trim().length < 5}
              onClick={handleAnonymize}
            >
              {isPending ? "Anonimleştiriliyor..." : "Onayla ve Anonimleştir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
