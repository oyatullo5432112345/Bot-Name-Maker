// Bosh sahifadagi bo'limlar: stikerli tugmalar. Har rol faqat o'zi ocha oladigan bo'limlarni ko'radi.
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { Link } from "wouter";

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
    <nav aria-label="Bo'limlar" className="grid grid-cols-4 gap-2 sm:gap-3 lg:grid-cols-8">
      {list.map(([href, rasm, nom]) => (
        <Link key={href} href={href}
          className="flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border bg-card px-0.5 pb-2.5 pt-3 shadow-sm transition active:scale-95 hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <img src={bolimRasmi(rasm)} alt="" width={52} height={52} className="h-12 w-12 object-contain drop-shadow-[0_4px_5px_rgba(0,0,0,.3)] min-[360px]:h-14 min-[360px]:w-14" />
          <span className="max-w-full truncate text-[10px] font-semibold min-[350px]:text-xs">{nom}</span>
        </Link>
      ))}
    </nav>
  );
}
