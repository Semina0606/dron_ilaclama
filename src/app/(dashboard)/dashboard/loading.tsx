import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Genel bakış yükleniyor">
      <Skeleton className="h-44 w-full rounded-[var(--radius-card)]" />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <Skeleton
            key={idx}
            className="h-44 w-full rounded-[var(--radius-card)]"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
        <Skeleton className="h-72 w-full rounded-[var(--radius-card)] md:col-span-7" />
        <Skeleton className="h-72 w-full rounded-[var(--radius-card)] md:col-span-5" />
      </div>
    </div>
  );
}
