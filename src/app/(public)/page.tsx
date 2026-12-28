import Image from "next/image";
import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-6 flex items-center gap-3">
        <Image
          src="/brand/drotar-logo.png"
          alt="DROTAR logosu"
          width={56}
          height={56}
          priority
        />
        <span className="text-3xl font-extrabold tracking-[0.08em] text-[var(--text)]">
          DROTAR
        </span>
      </div>
      <h1 className="text-2xl font-bold text-[var(--text)] sm:text-3xl">
        Dron İlaçlama Yönetim ve Ön Muhasebe Platformu
      </h1>
      <p className="mt-3 max-w-xl text-base text-[var(--text-muted)]">
        Tarlanızın ilaçlaması, randevularınız ve hesabınız tek yerde.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/randevu"
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--on-primary)] shadow-sm hover:opacity-95"
        >
          Randevu Talebi Oluştur
        </Link>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
        >
          Panel / Portal Girişi
        </Link>
      </div>
    </main>
  );
}
