// Bosh sahifadagi bo'limlar: stikerli tugmalar. Har rol faqat o'zi ocha oladigan bo'limlarni ko'radi.
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { Link } from "wouter";

/** Har bo'limning o'z rangi bor: ko'z bilan tez topiladi */
const RANG: Record<string, string> = {
  jadval: "from-[#ffd9d2] to-[#ff9d8f]", baho: "from-[#d3e6ff] to-[#86b9ff]", oyinlar: "from-[#e6dbff] to-[#b79bff]", olimpiada: "from-[#ffeeb5] to-[#ffc94a]",
  kurs: "from-[#c9f2f5] to-[#6fd0dc]", kutubxona: "from-[#d4f3d8] to-[#86d393]", monitoring: "from-[#ffe3c4] to-[#ffb56e]", tanga: "from-[#fff0bd] to-[#f7c948]",
  elon: "from-[#ffd6e2] to-[#ff94b4]", oquvchi: "from-[#d3e6ff] to-[#86b9ff]", sinflar: "from-[#d4f3d8] to-[#86d393]", xodim: "from-[#ffe0d0] to-[#f5a582]",
  faollik: "from-[#e6dbff] to-[#b79bff]", maktablar: "from-[#c9f2f5] to-[#6fd0dc]",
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
    <nav aria-label="Bo'limlar" className="grid grid-cols-4 gap-x-2 gap-y-4 rounded-2xl border bg-card px-2.5 py-4 shadow-sm sm:px-4 lg:grid-cols-8">
      {list.map(([href, rasm, nom]) => (
        <Link key={href} href={href} className="group flex min-w-0 flex-col items-center gap-1.5 rounded-2xl transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className={`grid aspect-square w-full max-w-[4.5rem] place-items-center rounded-[1.25rem] bg-gradient-to-b shadow-[inset_0_2px_2px_rgba(255,255,255,.7),0_4px_10px_rgba(0,0,0,.2)] transition group-hover:-translate-y-0.5 ${RANG[rasm] ?? ""}`}>
            <img src={bolimRasmi(rasm)} alt="" width={56} height={56} className="h-[78%] w-[78%] object-contain drop-shadow-[0_3px_3px_rgba(0,0,0,.25)]" />
          </span>
          <span className="max-w-full truncate text-[11px] font-semibold min-[350px]:text-xs sm:text-sm">{nom}</span>
        </Link>
      ))}
    </nav>
  );
}
