import type { Metadata } from "next";
import {
  CheckCircle2,
  Clock,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { HeroCard } from "@/components/dashboard/hero-card";
import { InventoryAlertsCard } from "@/components/dashboard/inventory-alerts-card";
import { RecentCustomersCard } from "@/components/dashboard/recent-customers-card";
import { RevenueChartCard } from "@/components/dashboard/revenue-chart-card";
import { SeasonSummaryCard } from "@/components/dashboard/season-summary-card";
import { SetupWizardCard } from "@/components/dashboard/setup-wizard-card";
import { TodayPlanWidget } from "@/components/dashboard/today-plan-widget";
import { UpcomingPaymentsWidget } from "@/components/dashboard/upcoming-payments-widget";
import { KpiCard } from "@/components/shared/kpi-card";
import { FlightSuitabilityCard } from "@/components/weather/flight-suitability-card";
import { db } from "@/lib/db";
import { getIstanbulTodayString } from "@/lib/date";
import { getIstanbulGreeting } from "@/lib/format";
import { getEffectiveOrganizationId, requireRole } from "@/server/dal/guards";
import {
  deriveSetupWizardSteps,
  getOrCreateBusinessProfile,
} from "@/server/services/business-profile.service";
import { countActiveCustomers } from "@/server/services/customer.service";
import { getAdminDashboardSnapshot } from "@/server/services/dashboard-kpi.service";
import { getDayPlanPageData } from "@/server/services/day-plan.service";
import { listFleetOverview } from "@/server/services/fleet.service";
import { getOrCreatePricingSettings } from "@/server/services/pricing.service";
import { getSeasonSummary } from "@/server/services/season-followup.service";
import { listStockOverview } from "@/server/services/stock.service";
import { findRiskyUpcomingAppointments } from "@/server/services/weather-alerts.service";
import { getWeatherForFieldOrDefault } from "@/server/services/weather.service";

export const metadata: Metadata = {
  title: "Genel Bakış",
};

export default async function DashboardHomePage() {
  const user = await requireRole(["ADMIN", "OPERATOR"]);
  const isAdmin = user.role === "ADMIN";
  const greeting = getIstanbulGreeting();
  const firstName = (user.name || user.email).split(/\s+/)[0] ?? "Kullanıcı";

  const todayStr = getIstanbulTodayString();
  const organizationId = getEffectiveOrganizationId(user);

  const [
    profile,
    customerCount,
    recentCustomerRows,
    pricing,
    snapshot,
    weatherForecast,
    riskyAppointments,
    fleetOverview,
    stockOverview,
    todayPlanData,
    seasonSummary,
  ] = await Promise.all([
    isAdmin ? getOrCreateBusinessProfile() : Promise.resolve(null),
    isAdmin ? countActiveCustomers().catch(() => 0) : Promise.resolve(0),
    isAdmin
      ? db.customer
          .findMany({
            where: { organizationId, deletedAt: null },
            orderBy: { createdAt: "desc" },
            take: 5,
            select: {
              id: true,
              fullName: true,
              phone: true,
              region: true,
              userId: true,
              createdAt: true,
            },
          })
          .catch(() => [])
      : Promise.resolve([]),
    isAdmin ? getOrCreatePricingSettings().catch(() => null) : Promise.resolve(null),
    isAdmin ? getAdminDashboardSnapshot().catch(() => null) : Promise.resolve(null),
    getWeatherForFieldOrDefault().catch(() => null),
    isAdmin
      ? findRiskyUpcomingAppointments({ todayStr }).catch(() => [])
      : Promise.resolve([]),
    listFleetOverview().catch(() => ({
      drones: [],
      batteries: [],
      maintenanceLogs: [],
      alerts: [],
    })),
    listStockOverview().catch(() => ({
      stocks: [],
      movements: [],
      lowStockItems: [],
    })),
    getDayPlanPageData(todayStr, user).catch(() => null),
    getSeasonSummary(todayStr).catch(() => null),
  ]);

  const hasPricingConfig = Boolean(
    pricing &&
      (Number(pricing.decareRate) > 0 || Number(pricing.hourlyRate) > 0),
  );

  const setupSteps =
    isAdmin && profile
      ? deriveSetupWizardSteps(profile, {
          customerCount,
          hasPricingConfig,
        })
      : [];

  return (
    <div className="space-y-5">
      <HeroCard
        greeting={greeting}
        firstName={firstName}
        todayJobCount={snapshot ? snapshot.todayJobCount : null}
        upcomingDueCount={snapshot ? snapshot.pendingReceivablesCount : null}
      />

      {isAdmin ? <SetupWizardCard steps={setupSteps} /> : null}

      {seasonSummary ? (
        <SeasonSummaryCard summary={seasonSummary} isAdmin={isAdmin} />
      ) : null}

      <InventoryAlertsCard
        fleetAlerts={fleetOverview.alerts}
        lowStockItems={stockOverview.lowStockItems}
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
        {isAdmin && snapshot ? (
          <div className="order-3 grid grid-cols-1 gap-5 sm:grid-cols-2 md:order-1 md:col-span-12 xl:grid-cols-4">
            <KpiCard
              label="Bu Ay Gelir"
              amount={snapshot.monthIncome}
              href="/dashboard/finance?type=INCOME&preset=this-month"
              icon={TrendingUp}
              tone="primary"
              sparkline={snapshot.incomeSparkline}
            />
            <KpiCard
              label="Bu Ay Gider"
              amount={snapshot.monthExpense}
              href="/dashboard/finance?type=EXPENSE&preset=this-month"
              icon={Wallet}
              tone="danger"
              sparkline={snapshot.expenseSparkline}
            />
            <KpiCard
              label="Net Kâr / Marj"
              amount={snapshot.monthNet}
              href="/dashboard/finance?preset=this-month"
              icon={CheckCircle2}
              tone="info"
              sparkline={snapshot.netSparkline}
              trend={
                <span className="rounded-full bg-[var(--info-soft)] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[var(--info-ink)]">
                  %{snapshot.monthMarginPercent.replace(".", ",")}
                </span>
              }
            />
            <KpiCard
              label="Bekleyen Alacak"
              amount={snapshot.pendingReceivablesTotal}
              href="/dashboard/payments?status=OPEN"
              icon={Clock}
              tone="accent"
              trend={
                snapshot.overdueReceivablesCount > 0 ? (
                  <span className="rounded-full bg-[var(--danger-soft)] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[var(--danger-ink)]">
                    {snapshot.overdueReceivablesCount} gecikmiş
                  </span>
                ) : (
                  <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[var(--accent-ink)]">
                    {snapshot.pendingReceivablesCount} kayıt
                  </span>
                )
              }
            />
          </div>
        ) : null}

        {isAdmin && snapshot ? (
          <div className="order-4 md:order-2 md:col-span-7">
            <RevenueChartCard monthlySeries={snapshot.monthlySeries} />
          </div>
        ) : null}

        <div
          className={
            isAdmin
              ? "order-1 md:order-3 md:col-span-5"
              : "order-1 md:col-span-7"
          }
        >
          <TodayPlanWidget planData={todayPlanData} isAdmin={isAdmin} />
        </div>

        {isAdmin && snapshot ? (
          <div className="order-2 md:order-4 md:col-span-7">
            <UpcomingPaymentsWidget
              upcomingReceivables={snapshot.upcomingReceivables}
              agingTotals={snapshot.agingTotals}
              dueSoonChecks={snapshot.dueSoonChecks}
              draftExpenseCount={snapshot.draftExpenseCount}
            />
          </div>
        ) : null}

        <div
          className={
            isAdmin
              ? "order-5 md:order-5 md:col-span-5"
              : "order-2 md:col-span-5"
          }
        >
          <FlightSuitabilityCard
            forecast={weatherForecast}
            riskyAppointments={riskyAppointments}
            isAdmin={isAdmin}
          />
        </div>

        {isAdmin ? (
          <div className="order-6 md:col-span-12">
            <RecentCustomersCard
              customers={recentCustomerRows.map((c) => ({
                id: c.id,
                fullName: c.fullName,
                phone: c.phone,
                region: c.region,
                hasPortalAccess: Boolean(c.userId),
                createdAt: c.createdAt.toISOString(),
              }))}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
