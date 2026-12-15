import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { LogoutButton } from "@/components/auth/logout-button";
import { getCurrentUser } from "@/server/dal/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function PortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "CUSTOMER") {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-md">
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

          <div className="flex items-center gap-3">
            <span className="hidden text-sm font-medium sm:inline">
              {user.name || user.email}
            </span>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
