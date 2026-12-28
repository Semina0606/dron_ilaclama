import type { Metadata } from "next";
import { PortalAppointmentsClient } from "@/components/portal/portal-appointments-client";
import { PageHeader } from "@/components/shared/page-header";
import { db } from "@/lib/db";
import { getEffectiveOrganizationId, requireCustomerId } from "@/server/dal/guards";
import { listAppointments } from "@/server/services/appointment-query.service";
import { getOrCreateBusinessProfile } from "@/server/services/business-profile.service";

export const metadata: Metadata = {
  title: "Randevularım — Müşteri Portalı",
};

export default async function PortalAppointmentsPage() {
  const { user, customerId } = await requireCustomerId();
  const defaultOrganizationId = getEffectiveOrganizationId(user);

  const [fields, apptList, profile, organizations] = await Promise.all([
    db.field.findMany({
      where: { customerId, deletedAt: null },
      orderBy: { name: "asc" },
      take: 100,
      select: { id: true, name: true, areaDecare: true, cropType: true },
    }),
    listAppointments({ customerId, page: 1, pageSize: 50 }),
    getOrCreateBusinessProfile(),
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
      <PageHeader
        title="Randevularım"
        description="Hizmet almak istediğiniz yöneticiyi ve tarlanızı seçerek randevu talep edin."
      />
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
    </div>
  );
}
