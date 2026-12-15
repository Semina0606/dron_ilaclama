import {
  BarChart3,
  BellRing,
  CalendarDays,
  Home,
  Package,
  Settings,
  Users,
  Wallet,
} from "lucide-react";
import type { NavIconKey } from "@/components/layout/navigation";

function DroneGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="5" cy="5" r="2.5" />
      <circle cx="19" cy="5" r="2.5" />
      <circle cx="5" cy="19" r="2.5" />
      <circle cx="19" cy="19" r="2.5" />
      <rect x="9" y="9" width="6" height="6" rx="2" />
      <path d="M7 7l2 2M17 7l-2 2M7 17l2-2M17 17l-2-2" />
    </svg>
  );
}

export function NavIcon({
  icon,
  className = "size-5 shrink-0",
}: {
  icon: NavIconKey;
  className?: string;
}) {
  switch (icon) {
    case "home":
      return <Home className={className} aria-hidden="true" />;
    case "appointments":
      return <CalendarDays className={className} aria-hidden="true" />;
    case "customers":
      return <Users className={className} aria-hidden="true" />;
    case "operations":
      return <DroneGlyph className={className} />;
    case "finance":
      return <Wallet className={className} aria-hidden="true" />;
    case "payments":
      return <BellRing className={className} aria-hidden="true" />;
    case "inventory":
      return <Package className={className} aria-hidden="true" />;
    case "reports":
      return <BarChart3 className={className} aria-hidden="true" />;
    case "settings":
      return <Settings className={className} aria-hidden="true" />;
  }
}
