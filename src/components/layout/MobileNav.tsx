"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { MoreHorizontal, Plus } from "lucide-react";
import { cn } from "cn";
import {
  getNavItemsForRole,
  getQuickActionsForRole,
  isNavActive,
} from "@/components/layout/navigation";
import { NavIcon } from "@/components/layout/nav-icon";
import { BottomSheet } from "@/components/shared/bottom-sheet";
import type { Role } from "@/server/dal/guards";

const PRIMARY_MOBILE_IDS_ADMIN = [
  "overview",
  "appointments",
  "finance",
  "payments",
];

const PRIMARY_MOBILE_IDS_OPERATOR = [
  "overview",
  "appointments",
  "customers",
  "operations",
];

export interface MobileNavProps {
  role: Role;
}

export function MobileNav({ role }: MobileNavProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);

  const allItems = getNavItemsForRole(role);
  const primaryIds =
    role === "ADMIN" ? PRIMARY_MOBILE_IDS_ADMIN : PRIMARY_MOBILE_IDS_OPERATOR;

  const primaryItems = primaryIds
    .map((id) => allItems.find((item) => item.id === id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const extraItems = allItems.filter((item) => !primaryIds.includes(item.id));
  const quickActions = getQuickActionsForRole(role);
  const isMoreActive = extraItems.some((item) => isNavActive(pathname, item.href));

  return (
    <>
      {/* Sag-alt hizli ekle FAB */}
      <button
        type="button"
        onClick={() => setFabOpen(true)}
        aria-label="Hızlı işlem ekle"
        className="fixed right-4 bottom-24 z-30 inline-flex size-14 items-center justify-center rounded-[18px] text-white shadow-[var(--shadow-lg)] transition-transform duration-150 active:scale-95 lg:hidden"
        style={{ background: "var(--grad-brand)" }}
      >
        <Plus className="size-6" aria-hidden="true" />
      </button>

      {/* Cam alt gezinme cubugu */}
      <nav
        aria-label="Mobil alt gezinme"
        className="glass-surface fixed inset-x-3 bottom-3 z-30 flex items-center justify-around gap-1 rounded-[22px] border border-[var(--border)] p-1.5 shadow-[var(--shadow-lg)] lg:hidden"
      >
        {primaryItems.map((item) => {
          const active = isNavActive(pathname, item.href);
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 min-w-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-[14px] px-1.5 py-1 text-[11px] font-semibold transition-colors",
                active
                  ? "bg-[var(--primary-soft)] text-[var(--primary-ink)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]",
              )}
            >
              <NavIcon icon={item.icon} className="size-5" />
              <span className="truncate">{item.shortLabel}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-expanded={moreOpen}
          aria-label="Daha fazla menü öğesi"
          className={cn(
            "flex min-h-11 min-w-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-[14px] px-1.5 py-1 text-[11px] font-semibold transition-colors",
            isMoreActive
              ? "bg-[var(--primary-soft)] text-[var(--primary-ink)]"
              : "text-[var(--text-muted)] hover:text-[var(--text)]",
          )}
        >
          <MoreHorizontal className="size-5" aria-hidden="true" />
          <span>Daha</span>
        </button>
      </nav>

      {/* Daha BottomSheet */}
      <BottomSheet
        open={moreOpen}
        onOpenChange={setMoreOpen}
        title="Diğer Modüller"
        description="Yönetim panelindeki tüm bölümlere hızlıca geçin."
      >
        <div className="grid gap-2">
          {extraItems.map((item) => {
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                className={cn(
                  "flex min-h-12 items-center gap-3 rounded-[14px] px-3.5 text-sm font-semibold transition-colors",
                  active
                    ? "bg-[var(--primary-soft)] text-[var(--primary-ink)]"
                    : "bg-[var(--surface-2)]/70 text-[var(--text)] hover:bg-[var(--surface-2)]",
                )}
              >
                <NavIcon icon={item.icon} className="size-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </BottomSheet>

      {/* Hizli Ekle FAB BottomSheet */}
      <BottomSheet
        open={fabOpen}
        onOpenChange={setFabOpen}
        title="Hızlı Ekle"
        description="Yeni kayıt oluşturmak istediğiniz işlemi seçin."
      >
        <div className="grid gap-2">
          {quickActions.map((action) => (
            <Link
              key={action.id}
              href={action.href}
              onClick={() => setFabOpen(false)}
              className="flex min-h-14 items-center gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 transition-colors hover:bg-[var(--surface-2)]"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--primary-soft)] text-[var(--primary-ink)]">
                <NavIcon icon={action.icon} className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[var(--text)]">
                  {action.label}
                </span>
                <span className="block text-xs text-[var(--text-muted)]">
                  {action.description}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </BottomSheet>
    </>
  );
}
