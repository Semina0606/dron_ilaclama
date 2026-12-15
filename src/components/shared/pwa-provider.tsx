"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

export async function clearPwaCaches(): Promise<void> {
  try {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "CLEAR_ALL_CACHES",
      });
    }
    if ("caches" in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
  } catch {
    // Tarayıcı kısıtlamalarında sessizce geç
  }
}

export function PwaProvider() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const syncStatus = () => {
      setIsOffline(typeof navigator !== "undefined" && !navigator.onLine);
    };
    syncStatus();

    window.addEventListener("online", syncStatus);
    window.addEventListener("offline", syncStatus);

    if ("serviceWorker" in navigator && window.isSecureContext) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch(() => undefined);
    }

    return () => {
      window.removeEventListener("online", syncStatus);
      window.removeEventListener("offline", syncStatus);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-50 flex items-center justify-center gap-2 border-b border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)]"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden="true" />
      <span>
        Çevrimdışı moddasın — Kayıt ekleme ve düzenleme işlemleri için internet
        bağlantısı gerekir.
      </span>
    </div>
  );
}
