import { LogOut } from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Yönetici",
  OPERATOR: "Operatör",
  CUSTOMER: "Müşteri",
};

interface AccountLogoutCardProps {
  email: string;
  role: string;
}

export function AccountLogoutCard({ email, role }: AccountLogoutCardProps) {
  const roleLabel = ROLE_LABELS[role] ?? role;

  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--danger)]/25 bg-[var(--surface)] p-6 shadow-[var(--shadow)]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--danger-soft)] text-[var(--danger-ink)]">
            <LogOut className="size-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[var(--text)]">
              Hesaptan Çıkış Yap
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              Şu an <strong className="font-semibold text-[var(--text)]">{email}</strong> ({roleLabel}) olarak oturum açtınız. Çıkış yaptıktan sonra başka bir hesapla giriş yapabilir veya yeni hesap oluşturabilirsiniz.
            </p>
          </div>
        </div>

        <div className="shrink-0">
          <LogoutButton variant="destructive" label="Hesaptan Çıkış Yap" />
        </div>
      </div>
    </section>
  );
}
