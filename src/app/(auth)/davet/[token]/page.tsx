import type { Metadata } from "next";
import Link from "next/link";
import { AcceptInviteForm } from "@/components/auth/accept-invite-form";
import { getPortalInviteStatus } from "@/server/services/portal-invite.service";

export const metadata: Metadata = {
  title: "Müşteri Portalı Daveti",
  robots: { index: false, follow: false },
};

export default async function AcceptInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const status = await getPortalInviteStatus(token);

  if (!status.valid) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-extrabold text-[var(--text)]">
          Davet Bağlantısı Geçersiz
        </h1>
        <p className="text-sm text-[var(--text-muted)]">{status.reason}</p>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center rounded-full border border-[var(--border)] px-5 text-sm font-semibold text-[var(--text)]"
        >
          Giriş Sayfasına Dön
        </Link>
      </div>
    );
  }

  return (
    <AcceptInviteForm
      token={token}
      customerName={status.customerName}
      email={status.email}
    />
  );
}
