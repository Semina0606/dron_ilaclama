"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { MobileNav } from "@/components/layout/MobileNav";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import type { Role } from "@/server/dal/guards";
import type { InAppNotificationDTO } from "@/server/services/in-app-notification.service";

export interface DashboardShellProps {
  user: {
    name: string;
    email: string;
    role: Role;
    mustChangePassword: boolean;
  };
  pendingAppointments?: number;
  notificationCount?: number;
  notifications?: InAppNotificationDTO[];
  children: ReactNode;
}

export function DashboardShell({
  user,
  pendingAppointments = 0,
  notificationCount = 0,
  notifications = [],
  children,
}: DashboardShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
      <div className="mx-auto flex w-full max-w-[1600px] gap-4 p-3 pb-28 lg:pb-6">
        <Sidebar
          user={user}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((prev) => !prev)}
          pendingAppointments={pendingAppointments}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <Topbar
            user={user}
            onOpenCommand={() => setCommandOpen(true)}
            notificationCount={notificationCount}
            notifications={notifications}
          />

          {user.mustChangePassword ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--accent-ink)]"
            >
              <p className="flex items-center gap-2 font-medium">
                <AlertTriangle
                  className="size-4 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  İlk girişiniz için geçici şifrenizi değiştirmeniz önerilir.
                </span>
              </p>
              <Link
                href="/dashboard/settings/security"
                className="font-semibold underline underline-offset-4"
              >
                Şifreyi Değiştir
              </Link>
            </div>
          ) : null}

          <main className="mx-auto w-full max-w-7xl min-w-0 flex-1">
            {children}
          </main>
        </div>
      </div>

      <MobileNav role={user.role} />
      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        role={user.role}
      />
    </div>
  );
}
