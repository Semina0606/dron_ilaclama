"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Check, Copy, Loader2, Mail } from "lucide-react";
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
import { inviteCustomerPortalAction } from "@/server/actions/portal-invite.actions";

export interface PortalInviteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  customerName: string;
  initialEmail: string | null;
  onInvited?: () => void;
}

export function PortalInviteDialog(props: PortalInviteDialogProps) {
  if (!props.open) return null;
  return (
    <PortalInviteDialogInner
      key={`${props.customerId}-${props.initialEmail ?? ""}`}
      {...props}
    />
  );
}

function PortalInviteDialogInner({
  open,
  onOpenChange,
  customerId,
  customerName,
  initialEmail,
  onInvited,
}: PortalInviteDialogProps) {
  const [email, setEmail] = useState(initialEmail ?? "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultInfo, setResultInfo] = useState<{
    emailSent: boolean;
    inviteUrl: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const result = await inviteCustomerPortalAction({ customerId, email });
      if (!result.ok) {
        setErrorMsg(result.error.message);
        toast.error(result.error.message);
        return;
      }
      setResultInfo({
        emailSent: result.data.emailSent,
        inviteUrl: result.data.inviteUrl,
      });
      toast.success(
        result.data.emailSent
          ? "Portal daveti e-posta ile gönderildi."
          : "Tek kullanımlık davet bağlantısı oluşturuldu.",
      );
      onInvited?.();
    });
  }

  async function handleCopy() {
    if (!resultInfo) return;
    await navigator.clipboard.writeText(resultInfo.inviteUrl);
    setCopied(true);
    toast.success("Davet bağlantısı panoya kopyalandı.");
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-[var(--text)]">
            <Mail className="size-5 text-[var(--primary)]" aria-hidden="true" />
            <span>Müşteri Portalına Davet Et</span>
          </DialogTitle>
          <DialogDescription className="text-sm text-[var(--text-muted)]">
            {customerName} için tek kullanımlık, 48 saat geçerli şifre belirleme bağlantısı oluşturulur.
          </DialogDescription>
        </DialogHeader>

        {resultInfo ? (
          <div className="space-y-3">
            <div className="rounded-[12px] bg-[var(--primary-soft)] p-3.5 text-sm text-[var(--primary-ink)]">
              {resultInfo.emailSent
                ? "Davet bağlantısı müşterinin e-posta adresine gönderildi."
                : "E-posta servisi (RESEND_API_KEY) tanımlı değil; bağlantıyı kopyalayıp müşteriye iletebilirsiniz."}
            </div>
            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={resultInfo.inviteUrl}
                aria-label="Portal davet bağlantısı"
                className="font-mono text-xs"
              />
              <Button type="button" variant="outline" onClick={handleCopy}>
                {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                <span>{copied ? "Kopyalandı" : "Kopyala"}</span>
              </Button>
            </div>
            <DialogFooter>
              <Button type="button" onClick={() => onOpenChange(false)}>
                Tamam
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {errorMsg ? (
              <div
                role="alert"
                className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--danger-ink)]"
              >
                {errorMsg}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="invite-email" className="block text-sm font-semibold text-[var(--text)]">
                Müşteri E-posta Adresi *
              </label>
              <Input
                id="invite-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="musteri@ornek.com"
                disabled={isPending}
                required
              />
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
                <span>{isPending ? "Gönderiliyor..." : "Davet Gönder"}</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
