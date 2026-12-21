"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { clearPwaCaches } from "@/components/shared/pwa-provider";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/server/actions/auth.actions";

export function LogoutButton() {
  const router = useRouter();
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
      router.replace("/login");
      router.refresh();
    });
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleLogout}
      disabled={isPending}
      className="min-h-11 gap-2 rounded-xl px-3.5 text-sm"
    >
      {isPending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        <LogOut className="size-4" aria-hidden="true" />
      )}
      <span>Çıkış Yap</span>
    </Button>
  );
}
