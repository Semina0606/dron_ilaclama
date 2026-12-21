import { cn } from "cn";
import { Skeleton } from "@/components/ui/skeleton";

export interface DataTableSkeletonProps {
  rows?: number;
  columns?: number;
  className?: string;
}

export function DataTableSkeleton({
  rows = 5,
  columns = 5,
  className,
}: DataTableSkeletonProps) {
  const rowIndexes = Array.from({ length: rows }, (_, i) => i);
  const colIndexes = Array.from({ length: columns }, (_, i) => i);

  return (
    <div
      aria-busy="true"
      aria-label="Veriler yükleniyor"
      className={cn(
        "overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] p-4">
        <Skeleton className="h-11 w-full sm:w-64" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-11 w-24" />
          <Skeleton className="h-11 w-28" />
        </div>
      </div>

      {/* Masaustu tablo iskeleti */}
      <div className="hidden md:block">
        <div className="grid gap-4 border-b border-[var(--border)] bg-[var(--surface-2)]/60 px-5 py-3.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {colIndexes.map((col) => (
            <Skeleton key={col} className="h-4 w-24" />
          ))}
        </div>
        <div className="divide-y divide-[var(--border)]">
          {rowIndexes.map((row) => (
            <div
              key={row}
              className="grid min-h-[52px] items-center gap-4 px-5 py-3"
              style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
            >
              {colIndexes.map((col) => (
                <Skeleton
                  key={col}
                  className={cn(
                    "h-4",
                    col === 0 ? "w-3/4" : col === columns - 1 ? "ml-auto w-20" : "w-1/2",
                  )}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Mobil kart iskeleti */}
      <div className="divide-y divide-[var(--border)] md:hidden">
        {rowIndexes.map((row) => (
          <div key={row} className="space-y-2.5 p-4">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <Skeleton className="h-4 w-56" />
          </div>
        ))}
      </div>
    </div>
  );
}
