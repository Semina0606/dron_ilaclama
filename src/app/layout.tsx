import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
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
  icons: {
    icon: "/brand/drotar-logo.svg",
    shortcut: "/brand/drotar-logo.svg",
    apple: "/brand/drotar-logo.svg",
  },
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
          {children}
          <Toaster position="top-right" duration={4000} richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
