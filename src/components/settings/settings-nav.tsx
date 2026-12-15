"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Building2, FileSearch, ShieldCheck, Users } from "lucide-react";
import { cn } from "cn";
import type { Role } from "@/server/dal/guards";

interface SettingsTab {
  href: string;
  label: string;
  icon: "profile" | "security" | "users" | "notifications" | "audit";
  exact?: boolean;
  adminOnly?: boolean;
}

const TABS: readonly SettingsTab[] = [
  {
    href: "/dashboard/settings",
    label: "İşletme Profili",
    icon: "profile",
    exact: true,
    adminOnly: true,
  },
  {
    href: "/dashboard/settings/security",
    label: "Güvenlik",
    icon: "security",
  },
  {
    href: "/dashboard/settings/users",
    label: "Kullanıcılar",
    icon: "users",
    adminOnly: true,
  },
  {
    href: "/dashboard/settings/notifications",
    label: "Bildirim & Şablonlar",
    icon: "notifications",
    adminOnly: true,
  },
  {
    href: "/dashboard/settings/audit-logs",
    label: "Denetim Kayıtları",
    icon: "audit",
    adminOnly: true,
  },
];

function TabIcon({ icon }: { icon: SettingsTab["icon"] }) {
  switch (icon) {
    case "profile":
      return <Building2 className="size-4 shrink-0" aria-hidden="true" />;
    case "security":
      return <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />;
    case "users":
      return <Users className="size-4 shrink-0" aria-hidden="true" />;
    case "notifications":
      return <Bell className="size-4 shrink-0" aria-hidden="true" />;
    case "audit":
      return <FileSearch className="size-4 shrink-0" aria-hidden="true" />;
  }
}

export function SettingsNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const visibleTabs = TABS.filter((tab) => !tab.adminOnly || role === "ADMIN");

  return (
    <nav
      aria-label="Ayar sekmeleri"
      className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-3"
    >
      {visibleTabs.map((tab) => {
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
            <TabIcon icon={tab.icon} />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
