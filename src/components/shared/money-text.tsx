import { cn } from "cn";
import { formatMoneyTR } from "@/lib/format";

export interface MoneyTextProps {
  /** Sunucudan serilestirilmis ondalik string degeri (or. "84250.00") */
  amount: string;
  size?: "sm" | "md" | "lg" | "kpi";
  align?: "left" | "right";
  tone?: "default" | "positive" | "negative" | "muted";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<MoneyTextProps["size"]>, string> = {
  sm: "text-sm font-semibold",
  md: "text-base font-bold",
  lg: "text-lg font-bold",
  kpi: "kpi-number",
};

const TONE_CLASSES: Record<NonNullable<MoneyTextProps["tone"]>, string> = {
  default: "text-[var(--text)]",
  positive: "text-[var(--primary-ink)]",
  negative: "text-[var(--danger-ink)]",
  muted: "text-[var(--text-muted)]",
};

export function MoneyText({
  amount,
  size = "md",
  align = "left",
  tone = "default",
  className,
}: MoneyTextProps) {
  const formatted = formatMoneyTR(amount);

  return (
    <span
      className={cn(
        "tabular-nums-money inline-block",
        SIZE_CLASSES[size],
        TONE_CLASSES[tone],
        align === "right" && "text-right",
        className,
      )}
    >
      {formatted}
    </span>
  );
}
