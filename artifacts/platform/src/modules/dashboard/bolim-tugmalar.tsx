// Bosh sahifa va telefon menyusidagi bo'limlar: nomi chapda, rasmi o'ngda turgan past kartalar. Har rol faqat o'zi ocha oladigan bo'limlarni ko'radi.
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

// Tartib hamma rolda bir xil: odamlar, dars, baho, natija, keyin qo'shimcha bo'limlar
const RAHBARIYAT = [B.sinf, B.xodim, B.jadval, B.baho, B.monitoring, B.faollik, B.olimpiada, B.elon];
const DARS = [B.jadval, B.baho, B.monitoring, B.olimpiada, B.oyin];

function bolimlar(role: string): Bolim[] {
  switch (role) {
    case "student": return [...DARS, B.tanga, B.kurs, B.kutubxona];
    case "teacher": return [...DARS, B.kurs, B.kutubxona, B.elon];
    case "sinf_rahbari":
    case "boshlangich_oqituvchi": return [B.oquvchi, ...DARS, B.kurs, B.kutubxona];
    // Admin menyusida jadval doim ko'rinmaydi, o'rnida Maktablar
    case "admin": return [B.maktab, ...RAHBARIYAT.filter((b) => b !== B.jadval)];
    case "director":
    case "zam_direktor":
    case "zavuch": return RAHBARIYAT;
    case "kutubxonachi":
    case "mudir": return [B.kutubxona, B.jadval, B.monitoring, B.elon];
    default: return [];
  }
}

export function BolimTugmalar({ role, elon = 0 }: { role: string; /** O'qilmagan e'lonlar soni */ elon?: number }) {
  const list = bolimlar(role);
  if (!list.length) return null;
  return (
    <nav aria-label="Bo'limlar" className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
      {list.map(([href, rasm, nom]) => (
        <Link key={href} href={href} className="relative flex h-[4.5rem] min-w-0 items-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#1d4182] to-[#122a58] pl-3.5 text-white shadow-md shadow-black/15 transition hover:brightness-110 active:scale-[.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {rasm === "elon" && elon > 0 && <span className="absolute right-1.5 top-1.5 z-10 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold ring-2 ring-[#122a58]">{elon > 9 ? "9+" : elon}</span>}
          <span className="min-w-0 flex-1 truncate text-[13px] font-bold leading-tight min-[350px]:text-sm min-[390px]:text-base">{nom}</span>
          <img src={bolimRasmi(rasm)} alt="" width={108} height={108} className="mr-1.5 h-12 w-12 shrink-0 object-contain drop-shadow-[0_4px_4px_rgba(0,0,0,.35)] min-[350px]:h-14 min-[350px]:w-14 md:h-12 md:w-12 lg:h-14 lg:w-14" />
        </Link>
      ))}
    </nav>
  );
}
