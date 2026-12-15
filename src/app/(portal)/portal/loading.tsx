import { DataTableSkeleton } from "@/components/shared/data-table-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function PortalLoading() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-32 w-full rounded-[var(--radius-card)]" />
      <DataTableSkeleton rows={4} columns={3} />
    </div>
  );
}
