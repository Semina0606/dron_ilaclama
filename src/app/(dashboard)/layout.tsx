import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AlertTriangle, ShieldCheck, Users } from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { getCurrentUser } from "@/server/dal/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

const ROLE_LABELS = {
  ADMIN: "Yönetici",
  OPERATOR: "Operatör",
  CUSTOMER: "Müşteri",
} as const;

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role === "CUSTOMER") {
    redirect("/portal");
  }

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/dashboard"
              className="flex min-h-11 items-center gap-2.5 rounded-xl px-1"
            >
              <Image
                src="/brand/drotar-logo.svg"
                alt="DROTAR"
                width={32}
                height={32}
                priority
              />
              <span className="text-base font-extrabold tracking-[0.08em] text-[var(--primary)]">
                DROTAR
              </span>
            </Link>

            <nav aria-label="Panel gezinmesi" className="flex items-center gap-1">
              <Link
                href="/dashboard/settings/security"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
              >
                <ShieldCheck className="size-4" aria-hidden="true" />
                <span>Güvenlik</span>
              </Link>
              {user.role === "ADMIN" ? (
                <Link
                  href="/dashboard/settings/users"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                >
                  <Users className="size-4" aria-hidden="true" />
                  <span>Kullanıcılar</span>
                </Link>
              ) : null}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium leading-tight">
                {user.name || user.email}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {ROLE_LABELS[user.role]}
              </p>
            </div>
            <LogoutButton />
          </div>
        </div>
      </header>

      {user.mustChangePassword ? (
        <div
          role="status"
          className="border-b border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--accent-ink)]"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 sm:px-2">
            <p className="flex items-center gap-2 font-medium">
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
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
        </div>
      ) : null}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
