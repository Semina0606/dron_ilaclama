import { DataTableSkeleton } from "@/components/shared/data-table-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function ReportsLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-80" />
      </div>
      <DataTableSkeleton rows={4} columns={4} />
    </div>
  );
}
