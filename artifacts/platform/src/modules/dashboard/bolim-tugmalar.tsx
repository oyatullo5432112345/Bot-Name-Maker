// Bosh sahifadagi bo'limlar: nomi chapda, rasmi o'ngda turgan past kartalar. Har rol faqat o'zi ocha oladigan bo'limlarni ko'radi.
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { Link } from "wouter";

type Bolim = [href: string, rasm: string, nom: string];

const B = {
  oyin: ["/intellektual", "oyinlar", "O'yinlar"],
  olimpiada: ["/olimpiada", "olimpiada", "Olimpiada"],
  kutubxona: ["/kutubxona", "kutubxona", "Kutubxona"],
  monitoring: ["/monitoring", "monitoring", "Monitoring"],
  dokon: ["/tanga?bolim=dokon", "tanga", "Do'kon"], // "Tanga" ning o'zi yuqoridagi katta kartada (tanga-chorlov.tsx)
  oquvchi: ["/students", "oquvchi", "O'quvchilar"],
  sinf: ["/classes", "sinflar", "Sinflar"],
  xodim: ["/staff", "xodim", "Xodimlar"],
  maktab: ["/admin/maktablar", "maktablar", "Maktablar"],
} satisfies Record<string, Bolim>;

// Telefonda pastki qatorda turgan bo'limlar (components/pastki-qator.tsx) bu yerda takrorlanmaydi
function bolimlar(role: string): Bolim[] {
  switch (role) {
    case "student": return [B.monitoring, B.olimpiada, B.dokon, B.kutubxona];
    case "teacher":
    case "sinf_rahbari":
    case "boshlangich_oqituvchi": return [B.monitoring, B.oyin, B.olimpiada, B.kutubxona];
    case "admin": return [B.maktab, B.sinf, B.xodim, B.oquvchi];
    case "director":
    case "zam_direktor":
    case "zavuch": return [B.sinf, B.xodim, B.oquvchi, B.olimpiada];
    default: return [];
  }
}

export function BolimTugmalar({ role }: { role: string }) {
  const list = bolimlar(role);
  if (!list.length) return null;
  return (
    <nav aria-label="Bo'limlar" className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
      {list.map(([href, rasm, nom]) => (
        <Link key={href} href={href} className="relative flex h-[4.5rem] min-w-0 items-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#1d4182] to-[#122a58] pl-3.5 text-white shadow-md shadow-black/15 transition hover:brightness-110 active:scale-[.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="min-w-0 flex-1 truncate text-[13px] font-bold leading-tight min-[350px]:text-sm min-[390px]:text-base">{nom}</span>
          <img src={bolimRasmi(rasm)} alt="" width={108} height={108} className="mr-1.5 h-12 w-12 shrink-0 object-contain drop-shadow-[0_4px_4px_rgba(0,0,0,.35)] min-[350px]:h-14 min-[350px]:w-14 md:h-12 md:w-12 lg:h-14 lg:w-14" />
        </Link>
      ))}
    </nav>
  );
}
