import type { Metadata } from "next";
import { PortalAppointmentsClient } from "@/components/portal/portal-appointments-client";
import { PageHeader } from "@/components/shared/page-header";
import { db } from "@/lib/db";
import { requireCustomerId } from "@/server/dal/guards";
import { listAppointments } from "@/server/services/appointment-query.service";
import { getOrCreateBusinessProfile } from "@/server/services/business-profile.service";

export const metadata: Metadata = {
  title: "Randevularım — Müşteri Portalı",
};

export default async function PortalAppointmentsPage() {
  const { customerId } = await requireCustomerId();

  const [fields, apptList, profile] = await Promise.all([
    db.field.findMany({
      where: { customerId, deletedAt: null },
      orderBy: { name: "asc" },
      take: 100,
      select: { id: true, name: true, areaDecare: true, cropType: true },
    }),
    listAppointments({ customerId, page: 1, pageSize: 50 }),
    getOrCreateBusinessProfile(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Randevularım"
        description="Kendi tarlalarınız için ilaçlama randevusu talep edin ve mevcut randevularınızı yönetin."
      />
      <PortalAppointmentsClient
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
