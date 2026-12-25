// Bosh sahifadagi bo'limlar: rasmli katta kartalar. Har rol faqat o'zi ocha oladigan bo'limlarni ko'radi.
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { Link } from "wouter";

/** Har bo'limning o'z rangi bor: ko'z bilan tez topiladi */
const RANG: Record<string, string> = {
  jadval: "from-[#e4574a] to-[#8f1f2b]", baho: "from-[#2f86ea] to-[#164a9e]", oyinlar: "from-[#8a63f2] to-[#4a2aa8]", olimpiada: "from-[#e39a1b] to-[#8d5207]",
  kurs: "from-[#17a2b8] to-[#0b5c74]", kutubxona: "from-[#2ba36a] to-[#0f5c3c]", monitoring: "from-[#ee7f35] to-[#9b410f]", tanga: "from-[#c98a12] to-[#6f4604]",
  elon: "from-[#e0487c] to-[#8c1c4b]", oquvchi: "from-[#2f86ea] to-[#164a9e]", sinflar: "from-[#2ba36a] to-[#0f5c3c]", xodim: "from-[#ee7f35] to-[#9b410f]",
  faollik: "from-[#8a63f2] to-[#4a2aa8]", maktablar: "from-[#17a2b8] to-[#0b5c74]",
};

type Bolim = [href: string, rasm: string, nom: string];

const B = {
  jadval: ["/dars-jadvali", "jadval", "Jadval"],
  baho: ["/baholash", "baho", "Baholar"],
  oyin: ["/intellektual", "oyinlar", "O'yinlar"],
  olimpiada: ["/olimpiada", "olimpiada", "Olimpiada"],
  kurs: ["/kurs", "kurs", "Kurs"],
  kutubxona: ["/kutubxona", "kutubxona", "Kutubxona"],
  monitoring: ["/monitoring", "monitoring", "Monitoring"],
  tanga: ["/tanga", "tanga", "Tanga"],
  elon: ["/announcements", "elon", "E'lonlar"],
  oquvchi: ["/students", "oquvchi", "O'quvchilar"],
  sinf: ["/classes", "sinflar", "Sinflar"],
  xodim: ["/staff", "xodim", "Xodimlar"],
  faollik: ["/analytics", "faollik", "Faollik"],
  maktab: ["/admin/maktablar", "maktablar", "Maktablar"],
} satisfies Record<string, Bolim>;

const OQITUVCHI = [B.jadval, B.baho, B.monitoring, B.oyin, B.olimpiada, B.kurs, B.kutubxona];
const RAHBARIYAT = [B.sinf, B.xodim, B.baho, B.jadval, B.monitoring, B.faollik, B.olimpiada, B.elon];

function bolimlar(role: string): Bolim[] {
  switch (role) {
    case "student": return [B.jadval, B.baho, B.oyin, B.tanga, B.monitoring, B.olimpiada, B.kurs, B.kutubxona];
    case "teacher": return [...OQITUVCHI, B.elon];
    case "sinf_rahbari":
    case "boshlangich_oqituvchi": return [B.oquvchi, ...OQITUVCHI];
    // Admin menyusida jadval doim ko'rinmaydi, o'rnida Maktablar
    case "admin": return RAHBARIYAT.map((b) => (b === B.jadval ? B.maktab : b));
    case "director":
    case "zam_direktor":
    case "zavuch": return RAHBARIYAT;
    default: return [];
  }
}

export function BolimTugmalar({ role }: { role: string }) {
  const list = bolimlar(role);
  if (!list.length) return null;
  return (
    <nav aria-label="Bo'limlar" className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-3">
      {list.map(([href, rasm, nom]) => (
        <Link key={href} href={href} className={`relative flex h-[10.5rem] min-w-0 overflow-hidden rounded-3xl bg-gradient-to-br p-4 text-white shadow-lg shadow-black/15 transition hover:brightness-110 active:scale-[.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${RANG[rasm] ?? ""}`}>
          <span aria-hidden className="absolute -bottom-10 -right-10 h-44 w-44 rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,.4),transparent)]" />
          <span className="relative z-10 truncate text-base font-bold leading-tight min-[360px]:text-lg">{nom}</span>
          <img src={bolimRasmi(rasm)} alt="" width={104} height={104} className="absolute bottom-3 right-3 h-[6.75rem] w-[6.75rem] object-contain drop-shadow-[0_8px_8px_rgba(0,0,0,.35)]" />
        </Link>
      ))}
    </nav>
  );
}
