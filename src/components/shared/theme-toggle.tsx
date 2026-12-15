"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "cn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const emptySubscribe = () => () => {};

function useIsHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export interface ThemeToggleProps {
  variant?: "topbar" | "sidebar";
  className?: string;
}

export function ThemeToggle({
  variant = "topbar",
  className,
}: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const hydrated = useIsHydrated();

  const currentIcon = !hydrated ? (
    <Sun className="size-5" aria-hidden="true" />
  ) : resolvedTheme === "dark" ? (
    <Moon className="size-5" aria-hidden="true" />
  ) : (
    <Sun className="size-5" aria-hidden="true" />
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Tema seçimi"
        title="Tema değiştir"
        className={cn(
          "inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] transition-colors",
          variant === "sidebar"
            ? "bg-white/10 text-[var(--sidebar-text)] hover:bg-white/15"
            : "bg-[var(--surface-2)] text-[var(--text)] hover:bg-[var(--border)]/60",
          className,
        )}
      >
        {currentIcon}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40 rounded-[14px] p-1.5">
        <DropdownMenuItem
          className="min-h-10 cursor-pointer rounded-[10px] px-2.5"
          onClick={() => setTheme("light")}
        >
          <Sun className="size-4" aria-hidden="true" />
          <span>Açık tema</span>
          {hydrated && theme === "light" ? (
            <span className="ml-auto text-xs font-semibold text-[var(--primary-ink)]">
              Aktif
            </span>
          ) : null}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="min-h-10 cursor-pointer rounded-[10px] px-2.5"
          onClick={() => setTheme("dark")}
        >
          <Moon className="size-4" aria-hidden="true" />
          <span>Koyu tema</span>
          {hydrated && theme === "dark" ? (
            <span className="ml-auto text-xs font-semibold text-[var(--primary-ink)]">
              Aktif
            </span>
          ) : null}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="min-h-10 cursor-pointer rounded-[10px] px-2.5"
          onClick={() => setTheme("system")}
        >
          <Monitor className="size-4" aria-hidden="true" />
          <span>Sistem</span>
          {hydrated && (theme === "system" || !theme) ? (
            <span className="ml-auto text-xs font-semibold text-[var(--primary-ink)]">
              Aktif
            </span>
          ) : null}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
