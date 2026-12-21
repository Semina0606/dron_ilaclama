import Image from "next/image";
import { BellRing, CalendarClock, ReceiptText } from "lucide-react";

const FEATURES = [
  {
    icon: CalendarClock,
    title: "Randevu",
    description: "Tarla bazlı ilaçlama planlama ve günlük ekip takibi",
  },
  {
    icon: ReceiptText,
    title: "Muhasebe",
    description: "Alacak, tahsilat ve dönüm/saat bazlı şeffaf hesap takibi",
  },
  {
    icon: BellRing,
    title: "Hatırlatma",
    description: "Vade, sezon ve operasyon bilgilendirmeleri tek merkezde",
  },
] as const;

export function AuthBrandPanel() {
  return (
    <aside
      aria-label="DROTAR tanıtım"
      className="relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex"
      style={{ background: "var(--grad-brand)" }}
    >
      {/* Yumuşak aurora ışık lekeleri (%20 opaklık) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 size-96 rounded-full bg-emerald-300 opacity-20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-12 size-96 rounded-full bg-amber-300 opacity-20 blur-3xl"
      />

      {/* İnce tarla sırası SVG çizgi deseni (%8 opaklık) */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full opacity-[0.08]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="field-rows"
            width="48"
            height="48"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-18)"
          >
            <line
              x1="0"
              y1="24"
              x2="48"
              y2="24"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#field-rows)" />
      </svg>

      <div className="relative z-10 flex items-center gap-3.5">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-white/15 p-2 ring-1 ring-white/25">
          <Image
            src="/brand/drotar-logo.svg"
            alt="DROTAR logosu"
            width={36}
            height={36}
            priority
          />
        </div>
        <span className="text-xl font-extrabold tracking-[0.08em]">DROTAR</span>
      </div>

      <div className="relative z-10 max-w-md space-y-8">
        <div className="space-y-3">
          <h1 className="text-3xl leading-tight font-bold tracking-tight">
            Tarlanızın ilaçlaması, hesabınız tek yerde.
          </h1>
          <p className="text-base leading-relaxed text-white/85">
            Dron ilaçlama operasyonları, randevu akışı ve ön muhasebe
            süreçleriniz için güvenli yönetim platformu.
          </p>
        </div>

        <ul className="space-y-4">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <li key={title} className="flex items-start gap-3.5">
              <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
                <Icon className="size-5 text-white" aria-hidden="true" />
              </span>
              <div>
                <p className="font-semibold text-white">{title}</p>
                <p className="text-sm text-white/80">{description}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <p className="relative z-10 text-xs text-white/75">
        © {new Date().getFullYear()} DROTAR · Güvenli Oturum Altyapısı
      </p>
    </aside>
  );
}
