import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "KVKK Aydınlatma Metni — DROTAR",
};

export default function KvkkPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-6 py-12 text-[var(--text)]">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--primary-ink)] underline underline-offset-4"
      >
        ← Ana Sayfaya Dön
      </Link>
      <h1 className="text-2xl font-extrabold sm:text-3xl">
        Kişisel Verilerin Korunması (KVKK) Aydınlatma Metni
      </h1>
      <section className="space-y-3 text-sm leading-7 text-[var(--text-muted)]">
        <p>
          6698 sayılı Kişisel Verilerin Korunması Kanunu (&ldquo;KVKK&rdquo;) uyarınca,
          tarımsal dron ilaçlama hizmetleri, randevu planlaması, saha güvenliği ve ön
          muhasebe süreçlerinin yürütülmesi amacıyla ad-soyad, telefon numarası, e-posta,
          bölge ve tarla konum bilgileriniz işlenmektedir.
        </p>
        <p>
          Verileriniz yalnızca randevu bilgilendirmesi, ilaçlama operasyon planlaması ve
          yasal saklama yükümlülüklerinin yerine getirilmesi için kullanılır; izniniz
          olmaksızın üçüncü kişilerle pazarlama amacıyla paylaşılmaz.
        </p>
        <p>
          KVKK kapsamındaki başvuru, düzeltme, bilgilendirme ve silme/anonimleştirme
          talepleriniz için işletmemizle doğrudan iletişime geçebilirsiniz. Finansal
          kayıtlar yasal saklama süreleri boyunca muhafaza edilir.
        </p>
      </section>
    </main>
  );
}
