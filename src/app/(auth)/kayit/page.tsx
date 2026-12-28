import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { AuthBrandPanel } from "@/components/auth/auth-brand-panel";
import { RegisterForm } from "@/components/auth/register-form";
import { getCurrentUser, getHomePathForRole } from "@/server/dal/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Hesap Oluştur",
};

interface RegisterPageProps {
  searchParams: Promise<{ tip?: string; firma?: string }>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const user = await getCurrentUser();
  if (user) {
    redirect(getHomePathForRole(user.role));
  }

  const params = await searchParams;
  const initialAccountType = params.tip === "yonetici" ? "ADMIN" : "CUSTOMER";
  const initialOrganizationSlug =
    typeof params.firma === "string" ? params.firma.trim().slice(0, 80) : "";

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <AuthBrandPanel />

      <main className="flex flex-col items-center justify-center bg-[var(--bg)] px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-center gap-2.5 lg:hidden">
          <Image
            src="/brand/drotar-logo.png"
            alt="DROTAR logosu"
            width={36}
            height={36}
            priority
          />
          <span className="text-lg font-extrabold tracking-[0.08em] text-[var(--primary)]">
            DROTAR
          </span>
        </div>

        <section className="w-full max-w-[460px] rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)] sm:p-8">
          <RegisterForm
            initialAccountType={initialAccountType}
            initialOrganizationSlug={initialOrganizationSlug}
          />
        </section>
      </main>
    </div>
  );
}
