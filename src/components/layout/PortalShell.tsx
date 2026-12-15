"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { CalendarClock, CreditCard, User } from "lucide-react";
import { cn } from "cn";
import { LogoutButton } from "@/components/auth/logout-button";
import { ThemeToggle } from "@/components/shared/theme-toggle";

interface PortalTab {
  href: string;
  label: string;
  icon: "appointments" | "payments" | "profile";
  exact?: boolean;
}

const PORTAL_TABS: readonly PortalTab[] = [
  {
    href: "/portal",
    label: "Randevularım",
    icon: "appointments",
    exact: true,
  },
  {
    href: "/portal/payments",
    label: "Ödemelerim",
    icon: "payments",
  },
  {
    href: "/portal/profile",
    label: "Profil",
    icon: "profile",
  },
];

function PortalTabIcon({ icon }: { icon: PortalTab["icon"] }) {
  switch (icon) {
    case "appointments":
      return <CalendarClock className="size-5 shrink-0" aria-hidden="true" />;
    case "payments":
      return <CreditCard className="size-5 shrink-0" aria-hidden="true" />;
    case "profile":
      return <User className="size-5 shrink-0" aria-hidden="true" />;
  }
}

export interface PortalShellProps {
  userName: string;
  children: ReactNode;
}

export function PortalShell({ userName, children }: PortalShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh bg-[var(--bg)] pb-24 text-[var(--text)] md:pb-8">
      <header className="glass-surface sticky top-0 z-30 border-b border-[var(--border)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/portal"
            className="flex min-h-11 items-center gap-2.5 rounded-xl px-1"
          >
            <Image
              src="/brand/drotar-logo.svg"
              alt="DROTAR"
              width={32}
              height={32}
              priority
            />
            <div>
              <span className="block text-base font-extrabold tracking-[0.08em] text-[var(--primary)]">
                DROTAR
              </span>
              <span className="block text-xs text-[var(--text-muted)]">
                Müşteri Portalı
              </span>
            </div>
          </Link>

          <nav
            aria-label="Müşteri portalı gezinmesi"
            className="hidden items-center gap-1 md:flex"
          >
            {PORTAL_TABS.map((tab) => {
              const active = tab.exact
                ? pathname === tab.href
                : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
                    active
                      ? "bg-[var(--primary-soft)] text-[var(--primary-ink)]"
                      : "text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]",
                  )}
                >
                  <PortalTabIcon icon={tab.icon} />
                  <span>{tab.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <span className="hidden text-sm font-medium text-[var(--text)] lg:inline">
              {userName}
            </span>
            <ThemeToggle variant="topbar" />
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">{children}</main>

      {/* Mobil alt gezinme */}
      <nav
        aria-label="Mobil müşteri gezinmesi"
        className="glass-surface fixed inset-x-3 bottom-3 z-30 flex items-center justify-around gap-1 rounded-[22px] border border-[var(--border)] p-1.5 shadow-[var(--shadow-lg)] md:hidden"
      >
        {PORTAL_TABS.map((tab) => {
          const active = tab.exact
            ? pathname === tab.href
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-[14px] px-2 py-1 text-xs font-semibold transition-colors",
                active
                  ? "bg-[var(--primary-soft)] text-[var(--primary-ink)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]",
              )}
            >
              <PortalTabIcon icon={tab.icon} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
