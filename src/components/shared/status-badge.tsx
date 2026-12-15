import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Wind,
} from "lucide-react";
import { cn } from "cn";

export type StatusBadgeVariant =
  | "paid"
  | "completed"
  | "upcoming"
  | "overdue"
  | "pending"
  | "flight-ok"
  | "flight-caution"
  | "flight-risk";

type StatusTone = "primary" | "accent" | "danger" | "info";

interface VariantConfig {
  icon: LucideIcon;
  defaultLabel: string;
  tone: StatusTone;
}

const VARIANT_CONFIG: Record<StatusBadgeVariant, VariantConfig> = {
  paid: {
    icon: CheckCircle2,
    defaultLabel: "Ödendi",
    tone: "primary",
  },
  completed: {
    icon: CheckCircle2,
    defaultLabel: "Tamamlandı",
    tone: "primary",
  },
  upcoming: {
    icon: Clock,
    defaultLabel: "Vadesi yaklaşıyor",
    tone: "accent",
  },
  overdue: {
    icon: AlertTriangle,
    defaultLabel: "Gecikmiş",
    tone: "danger",
  },
  pending: {
    icon: CalendarClock,
    defaultLabel: "Onay bekliyor",
    tone: "info",
  },
  "flight-ok": {
    icon: Wind,
    defaultLabel: "İlaçlamaya Uygun",
    tone: "primary",
  },
  "flight-caution": {
    icon: Wind,
    defaultLabel: "Dikkatli Uçuş",
    tone: "accent",
  },
  "flight-risk": {
    icon: Wind,
    defaultLabel: "Riskli",
    tone: "danger",
  },
};

const TONE_CLASSES: Record<StatusTone, string> = {
  primary: "bg-[var(--primary-soft)] text-[var(--primary-ink)]",
  accent: "bg-[var(--accent-soft)] text-[var(--accent-ink)]",
  danger: "bg-[var(--danger-soft)] text-[var(--danger-ink)]",
  info: "bg-[var(--info-soft)] text-[var(--info-ink)]",
};

export interface StatusBadgeProps {
  variant: StatusBadgeVariant;
  label?: string;
  icon?: LucideIcon;
  className?: string;
}

export function StatusBadge({
  variant,
  label,
  icon,
  className,
}: StatusBadgeProps) {
  const cfg = VARIANT_CONFIG[variant];
  const Icon = icon ?? cfg.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold leading-5 whitespace-nowrap",
        TONE_CLASSES[cfg.tone],
        className,
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span>{label ?? cfg.defaultLabel}</span>
    </span>
  );
}
