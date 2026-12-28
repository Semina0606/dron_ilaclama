import Link from "next/link";
import { ArrowRight, MapPin, UserCheck, Users } from "lucide-react";
import { formatPhoneTR } from "@/lib/format";

function formatShortDateTR(iso: string): string {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Istanbul",
  }).format(new Date(iso));
}

export interface RecentCustomerItem {
  id: string;
  fullName: string;
  phone: string;
  region: string;
  hasPortalAccess: boolean;
  createdAt: string;
}

interface RecentCustomersCardProps {
  customers: RecentCustomerItem[];
}

export function RecentCustomersCard({ customers }: RecentCustomersCardProps) {
  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-ink)]">
            <Users className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Son Kayıt Olan Müşteriler
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              İşletmenize en son eklenen veya portal hesabı açan müşteriler
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/customers"
          className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)]/60"
        >
          <span>Tümü</span>
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {customers.length === 0 ? (
        <p className="mt-4 rounded-xl bg-[var(--surface-2)]/60 px-4 py-6 text-center text-sm text-[var(--text-muted)]">
          Henüz kayıtlı müşteri bulunmuyor. Ayarlar sayfasındaki davet linkini
          müşterilerinizle paylaşabilirsiniz.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--border)]">
          {customers.map((customer) => (
            <li key={customer.id}>
              <Link
                href={`/dashboard/customers/${customer.id}`}
                className="flex flex-wrap items-center justify-between gap-2 py-3 transition hover:opacity-80"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold text-[var(--text)]">
                      {customer.fullName}
                    </span>
                    {customer.hasPortalAccess ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--primary-ink)]">
                        <UserCheck className="size-3" aria-hidden="true" />
                        Portal
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--text-muted)]">
                    <span>{formatPhoneTR(customer.phone)}</span>
                    {customer.region ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3" aria-hidden="true" />
                        {customer.region}
                      </span>
                    ) : null}
                  </div>
                </div>
                <span className="shrink-0 text-xs font-medium tabular-nums text-[var(--text-muted)]">
                  {formatShortDateTR(customer.createdAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
