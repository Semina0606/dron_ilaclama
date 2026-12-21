import type { Role } from "@/server/dal/guards";

export type NavIconKey =
  | "home"
  | "appointments"
  | "customers"
  | "operations"
  | "finance"
  | "payments"
  | "inventory"
  | "reports"
  | "settings";

export interface NavItemConfig {
  id: string;
  label: string;
  shortLabel: string;
  href: string;
  icon: NavIconKey;
  roles: readonly Role[];
  badgeKey?: "pendingAppointments";
}

export const DASHBOARD_NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: "overview",
    label: "Genel Bakış",
    shortLabel: "Genel",
    href: "/dashboard",
    icon: "home",
    roles: ["ADMIN", "OPERATOR"],
  },
  {
    id: "appointments",
    label: "Randevular",
    shortLabel: "Randevu",
    href: "/dashboard/appointments",
    icon: "appointments",
    roles: ["ADMIN", "OPERATOR"],
    badgeKey: "pendingAppointments",
  },
  {
    id: "customers",
    label: "Müşteriler & Tarlalar",
    shortLabel: "Müşteriler",
    href: "/dashboard/customers",
    icon: "customers",
    roles: ["ADMIN", "OPERATOR"],
  },
  {
    id: "operations",
    label: "İlaçlama Operasyonları",
    shortLabel: "Operasyon",
    href: "/dashboard/operations",
    icon: "operations",
    roles: ["ADMIN", "OPERATOR"],
  },
  {
    id: "finance",
    label: "Gelir & Gider",
    shortLabel: "Finans",
    href: "/dashboard/finance",
    icon: "finance",
    roles: ["ADMIN"],
  },
  {
    id: "payments",
    label: "Ödeme Takibi",
    shortLabel: "Ödemeler",
    href: "/dashboard/payments",
    icon: "payments",
    roles: ["ADMIN"],
  },
  {
    id: "inventory",
    label: "Filo & Stok",
    shortLabel: "Stok",
    href: "/dashboard/inventory",
    icon: "inventory",
    roles: ["ADMIN", "OPERATOR"],
  },
  {
    id: "reports",
    label: "Raporlar & Sezon",
    shortLabel: "Raporlar",
    href: "/dashboard/reports",
    icon: "reports",
    roles: ["ADMIN"],
  },
  {
    id: "settings",
    label: "Ayarlar",
    shortLabel: "Ayarlar",
    href: "/dashboard/settings",
    icon: "settings",
    roles: ["ADMIN"],
  },
] as const;

export interface QuickActionConfig {
  id: string;
  label: string;
  description: string;
  href: string;
  shortcut?: string;
  icon: NavIconKey;
  roles: readonly Role[];
}

export const QUICK_ACTIONS: readonly QuickActionConfig[] = [
  {
    id: "new-operation",
    label: "Yeni operasyon",
    description: "İlaçlama operasyonu kaydı başlat",
    href: "/dashboard/operations?new=1",
    shortcut: "N",
    icon: "operations",
    roles: ["ADMIN"],
  },
  {
    id: "new-appointment",
    label: "Yeni randevu",
    description: "Takvime yeni randevu planla",
    href: "/dashboard/appointments?new=1",
    shortcut: "R",
    icon: "appointments",
    roles: ["ADMIN", "OPERATOR"],
  },
  {
    id: "new-income",
    label: "Gelir ekle",
    description: "Müşteri tahsilatı veya gelir kaydet",
    href: "/dashboard/finance?new=income",
    shortcut: "I",
    icon: "finance",
    roles: ["ADMIN"],
  },
  {
    id: "new-expense",
    label: "Gider ekle",
    description: "Yakıt, ilaç veya bakım gideri gir",
    href: "/dashboard/finance?new=expense",
    shortcut: "G",
    icon: "finance",
    roles: ["ADMIN"],
  },
] as const;

export function getNavItemsForRole(role: Role): NavItemConfig[] {
  return DASHBOARD_NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function getQuickActionsForRole(role: Role): QuickActionConfig[] {
  return QUICK_ACTIONS.filter((item) => item.roles.includes(role));
}

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") {
    return pathname === "/dashboard";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export interface BreadcrumbItem {
  label: string;
  href: string;
}

const SUB_ROUTE_LABELS: Record<string, string> = {
  appointments: "Randevular",
  plan: "Gün Planı",
  customers: "Müşteriler & Tarlalar",
  operations: "İlaçlama Operasyonları",
  finance: "Gelir & Gider",
  payments: "Ödeme Takibi",
  inventory: "Filo & Stok",
  reports: "Raporlar & Sezon",
  settings: "Ayarlar",
  security: "Güvenlik",
  users: "Kullanıcılar",
  notifications: "Bildirimler",
};

export function getBreadcrumbs(pathname: string): BreadcrumbItem[] {
  const crumbs: BreadcrumbItem[] = [{ label: "Genel Bakış", href: "/dashboard" }];
  if (pathname === "/dashboard") {
    return crumbs;
  }

  const segments = pathname
    .replace(/^\/dashboard\/?/, "")
    .split("/")
    .filter(Boolean);

  let acc = "/dashboard";
  for (const segment of segments) {
    acc = `${acc}/${segment}`;
    crumbs.push({
      label: SUB_ROUTE_LABELS[segment] ?? segment,
      href: acc,
    });
  }

  return crumbs;
}
