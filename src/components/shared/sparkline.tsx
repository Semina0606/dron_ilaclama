import { cn } from "cn";

export type SparklineTone = "primary" | "danger" | "info" | "accent";

const STROKE_MAP: Record<SparklineTone, string> = {
  primary: "var(--primary)",
  danger: "var(--danger)",
  info: "var(--info)",
  accent: "var(--accent)",
};

export interface SparklineProps {
  values: readonly number[];
  tone?: SparklineTone;
  className?: string;
}

export function Sparkline({
  values,
  tone = "primary",
  className,
}: SparklineProps) {
  const width = 120;
  const height = 36;
  const pad = 4;

  if (values.length < 2) {
    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        className={cn("block h-9 w-full", className)}
      >
        <line
          x1={0}
          y1={height / 2}
          x2={width}
          y2={height / 2}
          stroke={STROKE_MAP[tone]}
          strokeWidth={2}
          strokeDasharray="4 4"
          strokeOpacity={0.5}
        />
      </svg>
    );
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const stepX = width / (values.length - 1);

  const points = values
    .map((v, i) => {
      const x = Math.round(i * stepX * 10) / 10;
      const normalized = (v - min) / range;
      const y =
        Math.round((height - pad - normalized * (height - pad * 2)) * 10) / 10;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className={cn("block h-9 w-full", className)}
    >
      <polyline
        fill="none"
        stroke={STROKE_MAP[tone]}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}
