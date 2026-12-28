"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, UserCog } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateOwnProfileNameAction } from "@/server/actions/users.actions";

interface AdminProfileNameCardProps {
  initialName: string;
  email: string;
}

export function AdminProfileNameCard({
  initialName,
  email,
}: AdminProfileNameCardProps) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return;
    setError(null);

    startTransition(async () => {
      const res = await updateOwnProfileNameAction({ name });
      if (!res.ok) {
        setError(res.error.message);
        toast.error(res.error.message);
        return;
      }
      setName(res.data.name);
      toast.success("Yönetici adınız güncellendi.");
      router.refresh();
    });
  }

  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)]">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-ink)]">
          <UserCog className="size-5" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[var(--text)]">
            Yönetici Adı / Profilim
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            Sol menüde, ana panel karşılamasında ve müşterilerin randevu alırken
            gördüğü yönetici adınızı buradan düzenleyin ({email}).
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <div className="flex-1 space-y-1">
          <label
            htmlFor="admin-own-name"
            className="block text-xs font-semibold text-[var(--text)]"
          >
            Ad Soyad *
          </label>
          <Input
            id="admin-own-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isPending}
            maxLength={120}
            placeholder="Örn. Ahmet Yılmaz"
            className="h-11 rounded-xl"
          />
          {error ? (
            <p
              role="alert"
              className="text-xs font-medium text-[var(--danger-ink)]"
            >
              {error}
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          disabled={isPending || name.trim() === initialName.trim()}
          className="min-h-11 shrink-0 gap-2 rounded-xl px-5"
        >
          {isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="size-4" aria-hidden="true" />
          )}
          <span>Adımı Kaydet</span>
        </Button>
      </form>
    </section>
  );
}
