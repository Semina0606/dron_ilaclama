import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { AuthBrandPanel } from "@/components/auth/auth-brand-panel";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser, getHomePathForRole } from "@/server/dal/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Giriş Yap",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const user = await getCurrentUser();
  if (user) {
    redirect(getHomePathForRole(user.role));
  }

  const params = await searchParams;
  const nextPath = typeof params.next === "string" ? params.next : undefined;

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <AuthBrandPanel />

      <main className="flex flex-col items-center justify-center bg-[var(--bg)] px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-center gap-2.5 lg:hidden">
          <Image
            src="/brand/drotar-logo.svg"
            alt="DROTAR logosu"
            width={36}
            height={36}
            priority
          />
          <span className="text-lg font-extrabold tracking-[0.08em] text-[var(--primary)]">
            DROTAR
          </span>
        </div>

        <section className="w-full max-w-[420px] rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)] sm:p-8">
          <LoginForm nextPath={nextPath} />
        </section>
      </main>
    </div>
  );
}
