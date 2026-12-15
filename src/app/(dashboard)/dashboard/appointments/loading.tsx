import { DataTableSkeleton } from "@/components/shared/data-table-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function AppointmentsLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-80" />
      </div>
      <DataTableSkeleton rows={5} columns={5} />
    </div>
  );
}
