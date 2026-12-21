"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, UserPlus } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createUserSchema,
  MIN_PASSWORD_LENGTH,
} from "@/lib/validators/auth";
import { createUserAction } from "@/server/actions/users.actions";
import type { Role } from "@/server/dal/guards";

const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Yönetici",
  OPERATOR: "Operatör",
  CUSTOMER: "Müşteri",
};

export function CreateUserDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("OPERATOR");
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function resetForm() {
    setName("");
    setEmail("");
    setPassword("");
    setRole("OPERATOR");
    setFormError(null);
    setFieldErrors({});
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    setFormError(null);
    setFieldErrors({});

    const parsed = createUserSchema.safeParse({ name, email, password, role });
    if (!parsed.success) {
      const next: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "_form");
        next[key] = [...(next[key] ?? []), issue.message];
      }
      setFieldErrors(next);
      return;
    }

    startTransition(async () => {
      const result = await createUserAction(parsed.data);
      if (!result.ok) {
        setFormError(result.error.message);
        if (result.error.fieldErrors) {
          setFieldErrors(result.error.fieldErrors);
        }
        return;
      }

      toast.success("Kullanıcı hesabı oluşturuldu.");
      resetForm();
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        type="button"
        onClick={() => {
          resetForm();
          setOpen(true);
        }}
        className="h-11 gap-2 rounded-xl px-4 text-sm font-semibold"
      >
        <UserPlus className="size-4" aria-hidden="true" />
        <span>Kullanıcı Ekle</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-[var(--radius-card)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Yeni Kullanıcı Ekle</DialogTitle>
            <DialogDescription>
              Yeni operatör veya yönetici hesabı ilk girişte şifre değişimi
              uyarısıyla açılır.
            </DialogDescription>
          </DialogHeader>

          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--danger-ink)]"
            >
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>{formError}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="new-user-name" className="block text-sm font-medium">
                Ad Soyad
              </label>
              <Input
                id="new-user-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isPending}
                aria-invalid={Boolean(fieldErrors.name?.length)}
                className="h-11 rounded-xl border-[var(--control-border)] px-3.5 text-base"
              />
              {fieldErrors.name?.[0] ? (
                <p className="text-xs font-medium text-[var(--danger)]">
                  {fieldErrors.name[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="new-user-email" className="block text-sm font-medium">
                E-posta adresi
              </label>
              <Input
                id="new-user-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isPending}
                aria-invalid={Boolean(fieldErrors.email?.length)}
                className="h-11 rounded-xl border-[var(--control-border)] px-3.5 text-base"
              />
              {fieldErrors.email?.[0] ? (
                <p className="text-xs font-medium text-[var(--danger)]">
                  {fieldErrors.email[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="new-user-password"
                className="block text-sm font-medium"
              >
                Geçici şifre (en az {MIN_PASSWORD_LENGTH} karakter)
              </label>
              <Input
                id="new-user-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isPending}
                aria-invalid={Boolean(fieldErrors.password?.length)}
                className="h-11 rounded-xl border-[var(--control-border)] px-3.5 text-base"
              />
              {fieldErrors.password?.[0] ? (
                <p className="text-xs font-medium text-[var(--danger)]">
                  {fieldErrors.password[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <span className="block text-sm font-medium">Rol</span>
              <Select
                value={role}
                onValueChange={(value) => {
                  if (
                    value === "ADMIN" ||
                    value === "OPERATOR" ||
                    value === "CUSTOMER"
                  ) {
                    setRole(value);
                  }
                }}
                disabled={isPending}
              >
                <SelectTrigger className="h-11 w-full rounded-xl border-[var(--control-border)] px-3.5 text-sm">
                  <SelectValue>{ROLE_LABELS[role]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="OPERATOR">Operatör</SelectItem>
                  <SelectItem value="ADMIN">Yönetici</SelectItem>
                  <SelectItem value="CUSTOMER">Müşteri</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={isPending}
                className="h-11 rounded-xl"
              >
                Vazgeç
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="h-11 rounded-xl font-semibold"
              >
                {isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    <span>Kaydediliyor...</span>
                  </>
                ) : (
                  <span>Oluştur</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
