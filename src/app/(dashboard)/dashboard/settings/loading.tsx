import { Skeleton } from "@/components/ui/skeleton";

export default function SettingsLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <Skeleton className="h-96 rounded-[var(--radius-card)] lg:col-span-8" />
        <Skeleton className="h-80 rounded-[var(--radius-card)] lg:col-span-4" />
      </div>
    </div>
  );
}
