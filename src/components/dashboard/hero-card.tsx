import Link from "next/link";
import { CalendarPlus, Plus, Wind } from "lucide-react";

export interface HeroCardProps {
  greeting: string;
  firstName: string;
  todayJobCount: number | null;
  upcomingDueCount: number | null;
}

export function HeroCard({
  greeting,
  firstName,
  todayJobCount,
  upcomingDueCount,
}: HeroCardProps) {
  const subtitle =
    todayJobCount === null
      ? "Bugünkü operasyon ve randevu özeti veri bağlandığında burada görünecek."
      : `Bugün ${todayJobCount} ilaçlama planlı${upcomingDueCount ? ` · ${upcomingDueCount} ödeme vadesi yaklaşıyor` : ""}`;

  return (
    <section className="hero-surface rounded-[var(--radius-card)] p-6 shadow-[var(--shadow)] sm:p-7">
      <div className="relative z-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div className="min-w-0">
          <h1 className="text-[24px] font-extrabold leading-8 tracking-tight text-white sm:text-[28px] sm:leading-9">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[var(--sidebar-text)] sm:text-base">
            {subtitle}
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 text-sm font-semibold text-white">
            <Wind className="size-4 shrink-0" aria-hidden="true" />
            <span>Uçuş uygunluk verisi Faz 7 ile bağlanacak</span>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Link
            href="/dashboard/operations?new=1"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[14px] bg-white px-4 text-sm font-bold text-[var(--sidebar-bg)] shadow-xs transition-transform duration-150 hover:bg-white/95 active:scale-[0.98]"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>Operasyon</span>
          </Link>
          <Link
            href="/dashboard/appointments?new=1"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[14px] border border-white/35 bg-white/15 px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-white/25 active:scale-[0.98]"
          >
            <CalendarPlus className="size-4" aria-hidden="true" />
            <span>Randevu</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
