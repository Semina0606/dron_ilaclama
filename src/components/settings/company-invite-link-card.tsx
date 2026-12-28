"use client";

import { useState } from "react";
import { Building2, Check, Copy, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

interface CompanyInviteLinkCardProps {
  organizationName: string;
  organizationSlug: string;
}

export function CompanyInviteLinkCard({
  organizationName,
  organizationSlug,
}: CompanyInviteLinkCardProps) {
  const [copiedField, setCopiedField] = useState<"slug" | "link" | null>(null);
  const relativeInvitePath = `/kayit?tip=musteri&firma=${encodeURIComponent(organizationSlug)}`;

  async function handleCopy(value: string, field: "slug" | "link") {
    try {
      const textToCopy =
        field === "link" && typeof window !== "undefined"
          ? `${window.location.origin}${value}`
          : value;
      await navigator.clipboard.writeText(textToCopy);
      setCopiedField(field);
      toast.success(
        field === "slug" ? "Firma kodu kopyalandı." : "Müşteri kayıt linki kopyalandı.",
      );
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error("Kopyalanamadı; metni elle seçip kopyalayabilirsiniz.");
    }
  }

  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)]">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-ink)]">
          <Building2 className="size-5" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[var(--text)]">
            Firma Kodu & Müşteri Kayıt Linki
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            <strong className="font-semibold text-[var(--text)]">{organizationName}</strong>{" "}
            müşterilerinizin doğrudan size bağlı hesap açması için bu kodu veya
            linki paylaşın. Kayıt olduklarında üstteki bildirim zilinde anında
            görürsünüz.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Firma Kodu
            </p>
            <p className="truncate font-mono text-sm font-bold text-[var(--text)]">
              {organizationSlug}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleCopy(organizationSlug, "slug")}
            className="min-h-9 shrink-0 gap-1.5 rounded-lg"
          >
            {copiedField === "slug" ? (
              <Check className="size-4 text-[var(--primary)]" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
            <span>Kopyala</span>
          </Button>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              <Link2 className="size-3" aria-hidden="true" />
              Müşteri Kayıt Linki
            </p>
            <p className="truncate font-mono text-xs font-semibold text-[var(--text)]">
              {relativeInvitePath}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleCopy(relativeInvitePath, "link")}
            className="min-h-9 shrink-0 gap-1.5 rounded-lg"
          >
            {copiedField === "link" ? (
              <Check className="size-4 text-[var(--primary)]" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
            <span>Linki Kopyala</span>
          </Button>
        </div>
      </div>
    </section>
  );
}
