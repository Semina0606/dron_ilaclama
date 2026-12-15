"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "cn";
import {
  getNavItemsForRole,
  isNavActive,
} from "@/components/layout/navigation";
import { NavIcon } from "@/components/layout/nav-icon";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { getInitialsTR } from "@/lib/format";
import type { Role } from "@/server/dal/guards";

const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "İşletme Sahibi",
  OPERATOR: "Operatör",
  CUSTOMER: "Müşteri",
};

export interface SidebarUser {
  name: string;
  email: string;
  role: Role;
}

export interface SidebarProps {
  user: SidebarUser;
  collapsed: boolean;
  onToggleCollapse: () => void;
  pendingAppointments?: number;
}

export function Sidebar({
  user,
  collapsed,
  onToggleCollapse,
  pendingAppointments = 0,
}: SidebarProps) {
  const pathname = usePathname();
  const items = getNavItemsForRole(user.role);
  const displayName = user.name || user.email;
  const initials = getInitialsTR(displayName);

  return (
    <aside
      aria-label="Ana menü"
      className={cn(
        "sticky top-3 hidden h-[calc(100dvh-24px)] shrink-0 flex-col rounded-[24px] bg-[var(--sidebar-bg)] text-[var(--sidebar-text)] shadow-[var(--shadow-lg)] transition-[width] duration-200 lg:flex",
        collapsed ? "w-[72px] px-2 py-4" : "w-[264px] px-3 py-4",
      )}
    >
      <div
        className={cn(
          "mb-4 flex items-center gap-2",
          collapsed ? "flex-col justify-center" : "justify-between px-2",
        )}
      >
        <Link
          href="/dashboard"
          className="flex min-h-11 items-center gap-2.5 rounded-xl px-1 text-white"
          title="DROTAR Genel Bakış"
        >
          <Image
            src="/brand/drotar-logo.svg"
            alt="DROTAR"
            width={34}
            height={34}
            priority
            className="shrink-0"
          />
          {!collapsed ? (
            <span className="text-lg font-extrabold tracking-[0.08em] text-white">
              DROTAR
            </span>
          ) : null}
        </Link>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Menüyü genişlet" : "Menüyü daralt"}
          title={collapsed ? "Menüyü genişlet" : "Menüyü daralt"}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] text-[var(--sidebar-muted)] transition-colors hover:bg-white/10 hover:text-white"
        >
          {collapsed ? (
            <PanelLeftOpen className="size-5" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="size-5" aria-hidden="true" />
          )}
        </button>
      </div>

      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden">
        {items.map((item) => {
          const active = isNavActive(pathname, item.href);
          const badgeCount =
            item.badgeKey === "pendingAppointments" ? pendingAppointments : 0;

          return (
            <Link
              key={item.id}
              href={item.href}
              title={collapsed ? item.label : undefined}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-11 items-center gap-3 rounded-[14px] text-sm transition-colors duration-150",
                collapsed ? "justify-center px-2" : "px-3",
                active
                  ? "bg-white/12 font-semibold text-white before:absolute before:top-2.5 before:bottom-2.5 before:left-0 before:w-1 before:rounded-r-full before:bg-[var(--sidebar-active)]"
                  : "text-[var(--sidebar-text)] hover:bg-white/8 hover:text-white",
              )}
            >
              <NavIcon icon={item.icon} className="size-5 shrink-0" />
              {!collapsed ? (
                <>
                  <span className="truncate">{item.label}</span>
                  {badgeCount > 0 ? (
                    <span
                      aria-label={`${badgeCount} bekleyen randevu`}
                      className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-[var(--sidebar-active)] px-2 text-xs font-bold leading-5 text-[var(--on-primary)] dark:text-[var(--on-primary)]"
                    >
                      {badgeCount}
                    </span>
                  ) : null}
                </>
              ) : badgeCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute top-2 right-2 size-2 rounded-full bg-[var(--sidebar-active)]"
                />
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div
        className={cn(
          "mt-4 flex items-center gap-2.5 rounded-[16px] bg-white/8 p-2.5",
          collapsed ? "flex-col justify-center" : "justify-between",
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--sidebar-active)] text-xs font-extrabold text-[var(--text)] dark:text-[var(--on-primary)]"
          >
            {initials}
          </span>
          {!collapsed ? (
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold text-white">
                {displayName}
              </p>
              <p className="truncate text-xs text-[var(--sidebar-muted)]">
                {ROLE_LABELS[user.role]}
              </p>
            </div>
          ) : null}
        </div>
        <ThemeToggle variant="sidebar" />
      </div>
    </aside>
  );
}
