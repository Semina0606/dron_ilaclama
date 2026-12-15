import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  extra?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  extra,
  className,
}: EmptyStateProps) {
  return (
    <section
      className={cn(
        "flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center shadow-[var(--shadow)]",
        className,
      )}
    >
      <div className="relative mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary-ink)]">
        <Icon className="size-7" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-bold tracking-tight text-[var(--text)]">
        {title}
      </h2>
      <p className="mt-1.5 max-w-md text-sm leading-6 text-[var(--text-muted)]">
        {description}
      </p>
      {actionLabel && actionHref ? (
        <div className="mt-5">
          <Link
            href={actionHref}
            className="inline-flex min-h-11 items-center justify-center rounded-[14px] bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--on-primary)] transition-colors hover:bg-[var(--primary-hover)]"
          >
            {actionLabel}
          </Link>
        </div>
      ) : null}
      {actionLabel && !actionHref && onAction ? (
        <div className="mt-5">
          <Button type="button" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      ) : null}
      {extra ? <div className="mt-4">{extra}</div> : null}
    </section>
  );
}
