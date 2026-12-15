"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useTransition } from "react";
import {
  Bell,
  ChevronRight,
  LogOut,
  Search,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { getBreadcrumbs } from "@/components/layout/navigation";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getInitialsTR } from "@/lib/format";
import { logoutAction } from "@/server/actions/auth.actions";
import type { Role } from "@/server/dal/guards";

export interface TopbarProps {
  user: {
    name: string;
    email: string;
    role: Role;
  };
  onOpenCommand: () => void;
  notificationCount?: number;
}

export function Topbar({
  user,
  onOpenCommand,
  notificationCount = 0,
}: TopbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const breadcrumbs = getBreadcrumbs(pathname);
  const displayName = user.name || user.email;
  const initials = getInitialsTR(displayName);

  function handleLogout() {
    startTransition(async () => {
      const result = await logoutAction({});
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success("Oturumunuz kapatıldı.");
      router.replace("/login");
      router.refresh();
    });
  }

  return (
    <header className="glass-surface sticky top-3 z-20 flex items-center gap-2.5 rounded-[18px] border border-[var(--border)] px-3 py-2 shadow-[var(--shadow)]">
      {/* Mobil marka basligi */}
      <Link
        href="/dashboard"
        className="flex min-h-11 items-center gap-2 rounded-xl px-1 lg:hidden"
      >
        <Image
          src="/brand/drotar-logo.svg"
          alt="DROTAR"
          width={30}
          height={30}
          priority
        />
        <span className="text-base font-extrabold tracking-[0.08em] text-[var(--primary)]">
          DROTAR
        </span>
      </Link>

      {/* Masaustu breadcrumb */}
      <nav
        aria-label="Sayfa yolu"
        className="hidden min-w-0 items-center gap-1.5 text-sm lg:flex"
      >
        {breadcrumbs.map((crumb, index) => {
          const isLast = index === breadcrumbs.length - 1;
          return (
            <Fragment key={crumb.href}>
              {index > 0 ? (
                <ChevronRight
                  className="size-4 shrink-0 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
              ) : null}
              {isLast ? (
                <span className="truncate font-semibold text-[var(--text)]">
                  {crumb.label}
                </span>
              ) : (
                <Link
                  href={crumb.href}
                  className="truncate text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
                >
                  {crumb.label}
                </Link>
              )}
            </Fragment>
          );
        })}
      </nav>

      {/* Komut paleti tetikleyici */}
      <button
        type="button"
        onClick={onOpenCommand}
        aria-label="Komut paletini aç"
        className="ml-auto flex min-h-11 min-w-11 items-center justify-center gap-2.5 rounded-full border border-transparent bg-[var(--surface-2)] px-3 text-sm text-[var(--text-muted)] transition-colors hover:border-[var(--border)] hover:text-[var(--text)] sm:w-full sm:max-w-sm sm:justify-start sm:px-4"
      >
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <span className="hidden truncate sm:inline">
          Müşteri, randevu veya işlem ara…
        </span>
        <kbd className="ml-auto hidden rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-xs font-semibold text-[var(--text-muted)] sm:inline-block">
          ⌘K
        </kbd>
      </button>

      {/* Bildirim zili */}
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Bildirimler"
          className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[var(--surface-2)] text-[var(--text)] transition-colors hover:bg-[var(--border)]/60"
        >
          <Bell className="size-5" aria-hidden="true" />
          {notificationCount > 0 ? (
            <span
              aria-hidden="true"
              className="absolute top-2 right-2.5 size-2.5 rounded-full border-2 border-[var(--surface)] bg-[var(--accent-fill)]"
            />
          ) : null}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72 rounded-[16px] p-2">
          <DropdownMenuLabel className="px-2 py-1.5 text-sm font-bold text-[var(--text)]">
            Bildirimler
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <div className="px-2 py-6 text-center text-sm text-[var(--text-muted)]">
            Henüz yeni bildiriminiz yok.
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Tema anahtari */}
      <ThemeToggle variant="topbar" />

      {/* Profil menusu */}
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Profil menüsü"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[var(--primary-soft)] text-xs font-extrabold text-[var(--primary-ink)] transition-colors hover:opacity-90"
        >
          {initials}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56 rounded-[16px] p-1.5">
          <DropdownMenuLabel className="px-2.5 py-2">
            <p className="truncate text-sm font-bold text-[var(--text)]">
              {displayName}
            </p>
            <p className="truncate text-xs font-normal text-[var(--text-muted)]">
              {user.email}
            </p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="min-h-10 cursor-pointer rounded-[10px] px-2.5"
            onClick={() => router.push("/dashboard/settings/security")}
          >
            <ShieldCheck className="size-4" aria-hidden="true" />
            <span>Güvenlik Ayarları</span>
          </DropdownMenuItem>
          {user.role === "ADMIN" ? (
            <>
              <DropdownMenuItem
                className="min-h-10 cursor-pointer rounded-[10px] px-2.5"
                onClick={() => router.push("/dashboard/settings")}
              >
                <Settings className="size-4" aria-hidden="true" />
                <span>İşletme Profili</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className="min-h-10 cursor-pointer rounded-[10px] px-2.5"
                onClick={() => router.push("/dashboard/settings/users")}
              >
                <Users className="size-4" aria-hidden="true" />
                <span>Kullanıcı Yönetimi</span>
              </DropdownMenuItem>
            </>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            disabled={isPending}
            className="min-h-10 cursor-pointer rounded-[10px] px-2.5"
            onClick={handleLogout}
          >
            <LogOut className="size-4" aria-hidden="true" />
            <span>{isPending ? "Çıkış yapılıyor..." : "Çıkış Yap"}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
