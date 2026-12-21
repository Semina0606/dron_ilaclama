"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2, Users } from "lucide-react";
import {
  getNavItemsForRole,
  getQuickActionsForRole,
} from "@/components/layout/navigation";
import { NavIcon } from "@/components/layout/nav-icon";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import {
  searchCommandPaletteAction,
  type CommandSearchCustomer,
} from "@/server/actions/search.actions";
import type { Role } from "@/server/dal/guards";

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: Role;
}

export function CommandPalette({
  open,
  onOpenChange,
  role,
}: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [customers, setCustomers] = useState<CommandSearchCustomer[]>([]);
  const [searching, setSearching] = useState(false);

  const navItems = getNavItemsForRole(role);
  const quickActions = getQuickActionsForRole(role);

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 2) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setSearching(true);
      void (async () => {
        const result = await searchCommandPaletteAction({ query: trimmed });
        if (cancelled) return;
        setSearching(false);
        if (result.ok) {
          setCustomers(result.data.customers);
        } else {
          setCustomers([]);
        }
      })();
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  function handleQueryChange(nextValue: string) {
    setQuery(nextValue);
    if (nextValue.trim().length < 2) {
      setCustomers([]);
      setSearching(false);
    }
  }

  function handleSelect(href: string) {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) {
          setQuery("");
          setCustomers([]);
        }
      }}
      title="Komut Paleti"
      description="Sayfalara gidin, hızlı işlem başlatın veya müşteri arayın."
      className="sm:max-w-[560px]"
    >
      <Command shouldFilter={true} className="rounded-[20px]">
        <CommandInput
          value={query}
          onValueChange={handleQueryChange}
          placeholder="Müşteri, sayfa veya hızlı eylem ara…"
          aria-label="Komut paleti araması"
        />
        <CommandList className="max-h-80 p-1">
          <CommandEmpty>
            {searching ? (
              <span className="inline-flex items-center gap-2 text-[var(--text-muted)]">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Aranıyor…
              </span>
            ) : (
              "Eşleşen sonuç bulunamadı."
            )}
          </CommandEmpty>

          {query.trim().length >= 2 && (searching || customers.length > 0) ? (
            <>
              <CommandGroup heading="Müşteriler">
                {searching ? (
                  <div className="flex items-center gap-2 px-3 py-2 text-xs text-[var(--text-muted)]">
                    <Loader2
                      className="size-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Müşteriler aranıyor…</span>
                  </div>
                ) : (
                  customers.map((customer) => (
                    <CommandItem
                      key={customer.id}
                      value={`${customer.name} ${customer.maskedContact} ${query}`}
                      onSelect={() => handleSelect(customer.href)}
                      className="min-h-11 rounded-[12px] px-3"
                    >
                      <Users className="size-4" aria-hidden="true" />
                      <span className="truncate font-medium">
                        {customer.name}
                      </span>
                      <span className="ml-auto text-xs text-[var(--text-muted)]">
                        {customer.maskedContact}
                      </span>
                    </CommandItem>
                  ))
                )}
              </CommandGroup>
              <CommandSeparator />
            </>
          ) : null}

          <CommandGroup heading="Hızlı Eylemler">
            {quickActions.map((action) => (
              <CommandItem
                key={action.id}
                value={`${action.label} ${action.description}`}
                onSelect={() => handleSelect(action.href)}
                className="min-h-11 rounded-[12px] px-3"
              >
                <NavIcon icon={action.icon} className="size-4" />
                <span>{action.label}</span>
                {action.shortcut ? (
                  <CommandShortcut>{action.shortcut}</CommandShortcut>
                ) : null}
              </CommandItem>
            ))}
          </CommandGroup>

          <CommandSeparator />

          <CommandGroup heading="Sayfalar">
            {navItems.map((item) => (
              <CommandItem
                key={item.id}
                value={`${item.label} ${item.shortLabel}`}
                onSelect={() => handleSelect(item.href)}
                className="min-h-11 rounded-[12px] px-3"
              >
                <NavIcon icon={item.icon} className="size-4" />
                <span>{item.label}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
