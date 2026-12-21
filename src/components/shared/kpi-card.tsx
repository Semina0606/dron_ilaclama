import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "cn";
import { MoneyText } from "@/components/shared/money-text";
import { Sparkline, type SparklineTone } from "@/components/shared/sparkline";
import { Skeleton } from "@/components/ui/skeleton";

export type KpiTone = SparklineTone;

const ICON_TONE_CLASSES: Record<KpiTone, string> = {
  primary: "bg-[var(--primary-soft)] text-[var(--primary-ink)]",
  danger: "bg-[var(--danger-soft)] text-[var(--danger-ink)]",
  info: "bg-[var(--info-soft)] text-[var(--info-ink)]",
  accent: "bg-[var(--accent-soft)] text-[var(--accent-ink)]",
};

export interface KpiCardProps {
  label: string;
  /** Sunucudan string olarak gelen tutar veya metin deger */
  amount?: string;
  valueText?: string;
  href?: string;
  icon: LucideIcon;
  tone?: KpiTone;
  trend?: ReactNode;
  sparkline?: readonly number[];
  loading?: boolean;
  className?: string;
}

export function KpiCard({
  label,
  amount,
  valueText,
  href,
  icon: Icon,
  tone = "primary",
  trend,
  sparkline,
  loading = false,
  className,
}: KpiCardProps) {
  const body = (
    <>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-[12px]",
            ICON_TONE_CLASSES[tone],
          )}
        >
          <Icon className="size-5" aria-hidden="true" />
        </span>
        {loading ? (
          <Skeleton className="h-6 w-16 rounded-full" />
        ) : trend ? (
          <div className="min-w-0">{trend}</div>
        ) : null}
      </div>

      <p className="text-sm text-[var(--text-muted)]">{label}</p>

      <div className="mt-1 min-h-9">
        {loading ? (
          <Skeleton className="mt-1 h-7 w-36" />
        ) : amount !== undefined ? (
          <MoneyText amount={amount} size="kpi" />
        ) : (
          <span className="kpi-number block text-[var(--text)]">
            {valueText ?? "—"}
          </span>
        )}
      </div>

      <div className="mt-2.5">
        {loading ? (
          <Skeleton className="h-9 w-full" />
        ) : (
          <Sparkline values={sparkline ?? []} tone={tone} />
        )}
      </div>
    </>
  );

  const baseClassName = cn(
    "block min-w-0 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] transition-[transform,box-shadow,border-color] duration-150",
    href &&
      "hover:-translate-y-0.5 hover:border-[var(--primary)] hover:shadow-[var(--shadow-lg)] focus-visible:border-[var(--primary)]",
    className,
  );

  if (href) {
    return (
      <Link href={href} className={baseClassName}>
        {body}
      </Link>
    );
  }

  return <article className={baseClassName}>{body}</article>;
}
