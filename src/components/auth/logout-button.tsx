"use client";

import { useTransition } from "react";
import { Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { clearPwaCaches } from "@/components/shared/pwa-provider";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/server/actions/auth.actions";

interface LogoutButtonProps {
  variant?: "outline" | "destructive";
  label?: string;
}

export function LogoutButton({
  variant = "outline",
  label = "Çıkış Yap",
}: LogoutButtonProps) {
  const [isPending, startTransition] = useTransition();

  function handleLogout() {
    startTransition(async () => {
      const result = await logoutAction({});
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      await clearPwaCaches();
      toast.success("Oturumunuz kapatıldı.");
      window.location.assign("/login");
    });
  }

  return (
    <Button
      type="button"
      variant={variant}
      onClick={handleLogout}
      disabled={isPending}
      className="min-h-11 gap-2 rounded-xl px-4 text-sm font-semibold"
    >
      {isPending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        <LogOut className="size-4" aria-hidden="true" />
      )}
      <span>{isPending ? "Çıkış yapılıyor..." : label}</span>
    </Button>
  );
}
