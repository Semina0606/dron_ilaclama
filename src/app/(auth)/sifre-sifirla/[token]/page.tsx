import type { Metadata } from "next";
import Image from "next/image";
import { AuthBrandPanel } from "@/components/auth/auth-brand-panel";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Şifre Sıfırla",
};

interface ResetPasswordPageProps {
  params: Promise<{ token: string }>;
}

export default async function ResetPasswordPage({
  params,
}: ResetPasswordPageProps) {
  const { token } = await params;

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
          <ResetPasswordForm token={decodeURIComponent(token)} />
        </section>
      </main>
    </div>
  );
}
