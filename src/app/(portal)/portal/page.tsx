import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { PortalAppointmentsClient } from "@/components/portal/portal-appointments-client";
import { PortalOperationsClient } from "@/components/portal/portal-operations-client";
import { db } from "@/lib/db";
import { getIstanbulGreeting } from "@/lib/format";
import { AuthError, getEffectiveOrganizationId, requireCustomerId, requireRole } from "@/server/dal/guards";
import { listAppointments } from "@/server/services/appointment-query.service";
import { getOrCreateBusinessProfile } from "@/server/services/business-profile.service";
import { listPortalCompletedOperations } from "@/server/services/feedback.service";

export const metadata: Metadata = {
  title: "Randevularım",
};

export default async function PortalHomePage() {
  const user = await requireRole(["CUSTOMER"]);
  const greeting = getIstanbulGreeting();
  const firstName = (user.name || user.email).split(/\s+/)[0] ?? "Müşteri";

  let customerId: string | null = null;
  try {
    const resolved = await requireCustomerId();
    customerId = resolved.customerId;
  } catch (err) {
    if (!(err instanceof AuthError)) {
      throw err;
    }
  }

  if (!customerId) {
    return (
      <div className="space-y-6">
        <section className="hero-surface rounded-[var(--radius-card)] p-6 shadow-[var(--shadow)]">
          <h1 className="text-2xl font-extrabold text-white">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--sidebar-text)]">
            Hesabınıza henüz bir müşteri kartı eşleştirilmemiş. Lütfen işletmemizle iletişime geçin.
          </p>
        </section>
      </div>
    );
  }

  const defaultOrganizationId = getEffectiveOrganizationId(user);
  const [fields, apptList, profile, completedOperations, organizations] = await Promise.all([
    db.field.findMany({
      where: { customerId, deletedAt: null },
      orderBy: { name: "asc" },
      take: 100,
      select: { id: true, name: true, areaDecare: true, cropType: true },
    }),
    listAppointments({ customerId, page: 1, pageSize: 50 }),
    getOrCreateBusinessProfile(),
    listPortalCompletedOperations(customerId),
    db.organization.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      take: 100,
      select: {
        id: true,
        name: true,
        slug: true,
        users: {
          where: { role: "ADMIN", isActive: true },
          orderBy: { createdAt: "asc" },
          take: 1,
          select: { name: true },
        },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <section className="hero-surface rounded-[var(--radius-card)] p-6 shadow-[var(--shadow)]">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-[28px]">
              {greeting}, {firstName}
            </h1>
            <p className="mt-1.5 text-sm text-[var(--sidebar-text)] sm:text-base">
              Tarlalarınıza ait ilaçlama randevularınızı ve durumlarını buradan takip edebilirsiniz.
            </p>
          </div>
          <Link
            href="/portal/randevular"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#F2C53D] px-4 text-sm font-bold text-[#111214] shadow-sm hover:bg-[#FFD34E]"
          >
            <CalendarPlus className="size-4" aria-hidden="true" />
            <span>Randevu Sayfası</span>
          </Link>
        </div>
      </section>

      <PortalAppointmentsClient
        organizations={organizations.map((org) => ({
          id: org.id,
          name: org.name,
          slug: org.slug,
          managerName: org.users[0]?.name ?? null,
        }))}
        defaultOrganizationId={defaultOrganizationId}
        fields={fields.map((f) => ({
          id: f.id,
          name: f.name,
          areaDecare: f.areaDecare.toString(),
          cropType: f.cropType,
        }))}
        appointments={apptList.items}
        cancelCutoffHours={profile.cancelCutoffHours}
      />

      <PortalOperationsClient operations={completedOperations} />
    </div>
  );
}
