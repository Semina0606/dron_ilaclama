import type { Metadata } from "next";
import {
  CheckCircle2,
  Clock,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  FlightSuitabilityCard,
  TodayPlanCard,
  UpcomingPaymentsCard,
} from "@/components/dashboard/bento-placeholders";
import { HeroCard } from "@/components/dashboard/hero-card";
import { RevenueChartCard } from "@/components/dashboard/revenue-chart-card";
import { SetupWizardCard } from "@/components/dashboard/setup-wizard-card";
import { KpiCard } from "@/components/shared/kpi-card";
import { getIstanbulGreeting } from "@/lib/format";
import { requireRole } from "@/server/dal/guards";
import {
  deriveSetupWizardSteps,
  getOrCreateBusinessProfile,
} from "@/server/services/business-profile.service";
import { countActiveCustomers } from "@/server/services/customer.service";

export const metadata: Metadata = {
  title: "Genel Bakış",
};

export default async function DashboardHomePage() {
  const user = await requireRole(["ADMIN", "OPERATOR"]);
  const isAdmin = user.role === "ADMIN";
  const greeting = getIstanbulGreeting();
  const firstName = (user.name || user.email).split(/\s+/)[0] ?? "Kullanıcı";

  const setupSteps = isAdmin
    ? deriveSetupWizardSteps(await getOrCreateBusinessProfile(), {
        customerCount: await countActiveCustomers().catch(() => 0),
        hasPricingConfig: false,
      })
    : [];

  return (
    <div className="space-y-5">
      <HeroCard
        greeting={greeting}
        firstName={firstName}
        todayJobCount={null}
        upcomingDueCount={null}
      />

      {isAdmin ? <SetupWizardCard steps={setupSteps} /> : null}

      {/* Bento izgarasi: mobilde oncelik sirasi hero -> bugunun plani -> bekleyen odeme -> KPI -> grafik/ucus */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
        {isAdmin ? (
          <div className="order-3 grid grid-cols-1 gap-5 sm:grid-cols-2 md:order-1 md:col-span-12 xl:grid-cols-4">
            <KpiCard
              label="Bu Ay Gelir"
              href="/dashboard/finance?type=income"
              icon={TrendingUp}
              tone="primary"
              loading
            />
            <KpiCard
              label="Bu Ay Gider"
              href="/dashboard/finance?type=expense"
              icon={Wallet}
              tone="danger"
              loading
            />
            <KpiCard
              label="Net Kâr / Marj"
              href="/dashboard/reports"
              icon={CheckCircle2}
              tone="info"
              loading
            />
            <KpiCard
              label="Bekleyen Ödeme"
              href="/dashboard/payments?status=pending"
              icon={Clock}
              tone="accent"
              loading
            />
          </div>
        ) : null}

        {isAdmin ? (
          <div className="order-4 md:order-2 md:col-span-7">
            <RevenueChartCard />
          </div>
        ) : null}

        <div
          className={
            isAdmin
              ? "order-1 md:order-3 md:col-span-5"
              : "order-1 md:col-span-7"
          }
        >
          <TodayPlanCard />
        </div>

        {isAdmin ? (
          <div className="order-2 md:order-4 md:col-span-7">
            <UpcomingPaymentsCard />
          </div>
        ) : null}

        <div
          className={
            isAdmin
              ? "order-5 md:order-5 md:col-span-5"
              : "order-2 md:col-span-5"
          }
        >
          <FlightSuitabilityCard />
        </div>
      </div>
    </div>
  );
}
