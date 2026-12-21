import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { PwaProvider } from "@/components/shared/pwa-provider";
import { ThemeProvider } from "@/components/shared/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    default: "DROTAR — Dron İlaçlama Yönetim ve Ön Muhasebe",
    template: "%s | DROTAR",
  },
  description:
    "Dron ilaçlama operasyonları, randevu yönetimi ve ön muhasebe platformu.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "DROTAR",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/brand/drotar-logo.svg",
    shortcut: "/brand/drotar-logo.svg",
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#15803D",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-dvh bg-[var(--bg)] font-sans text-[var(--text)] antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <PwaProvider />
          {children}
          <Toaster position="top-right" duration={4000} richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
