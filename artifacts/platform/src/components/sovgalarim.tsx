// Bosh sahifadan Qorbobo sovg'alariga kirish. Telefonda Yangi yil kartasi ichidagi tugma, planshet va kompyuterda alohida karta.
import { ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { ICHIDA, ochsaBoladi, useSovgalar } from "@/lib/qorbobo-sovga";
import { useAuth } from "@/lib/use-auth";

const QUTI = (n: number) => `${import.meta.env.BASE_URL}imagine/qish/sovga${n}.webp`;

export function Sovgalarim({ karta }: { karta?: boolean }) {
  const { user } = useAuth();
  const { yopiq, ochilgan } = useSovgalar(user?.login ?? "");
  const son = yopiq.length, xil = ICHIDA.filter((_, i) => ochilgan[i]).length;
  const tayyor = son > 0 && ochsaBoladi();
  const izoh = tayyor ? `${son} ta sovg'a sizni kutyapti!`
    : son ? `${son} ta sovg'a, 1-dekabrda ochiladi`
    : xil ? `${xil} / ${ICHIDA.length} xil topildi`
    : "Qorboboni ushlab qoling!";
  const nishon = son > 0 && <b className="absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full border-2 border-[#a3142a] bg-amber-300 px-1 text-xs font-extrabold tabular-nums text-[#5b0a16]">{son}</b>;
  const rang = "bg-[radial-gradient(circle_at_80%_10%,#f0475d,transparent_60%),linear-gradient(135deg,#c3192f,#8d0f24)] text-white shadow-lg shadow-red-950/30 transition active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300";

  if (!karta) return (
    <Link href="/reyting?tab=sovgalar" className={`relative flex min-h-16 items-center gap-3 rounded-2xl px-3 py-2 md:hidden ${rang}`}>
      <span className="relative shrink-0"><img src={QUTI(1)} alt="" className={`h-12 w-12 object-contain ${tayyor ? "sovga-qimir" : ""}`} />{nishon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-extrabold leading-tight">Sovg'alarim</span>
        <span className="block text-sm leading-snug text-red-50">{izoh}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0" />
    </Link>
  );
  return (
    <Link href="/reyting?tab=sovgalar" className={`relative hidden min-h-40 overflow-hidden rounded-2xl p-5 hover:brightness-110 md:flex md:flex-col md:justify-between ${rang}`}>
      <span className="relative z-10 block pr-28">
        <span className="block text-2xl font-extrabold leading-tight">Sovg'alarim</span>
        <span className="mt-1 block text-sm leading-snug text-red-50">{izoh}</span>
      </span>
      <span className="relative z-10 mt-3 inline-flex min-h-10 items-center gap-1 self-start rounded-full bg-white px-4 text-sm font-bold text-[#8d0f24]">
        {tayyor ? "Ochish" : "Ko'rish"} <ChevronRight className="h-4 w-4" />
      </span>
      <span aria-hidden className="absolute bottom-3 right-3 h-28 w-32">
        <img src={QUTI(2)} alt="" className="absolute bottom-6 left-0 h-16 w-16 -rotate-12 object-contain" />
        <img src={QUTI(0)} alt="" className="absolute right-0 top-0 h-16 w-16 rotate-12 object-contain" />
        <span className="absolute bottom-0 right-4"><img src={QUTI(1)} alt="" className={`h-20 w-20 object-contain drop-shadow-lg ${tayyor ? "sovga-qimir" : ""}`} />{nishon}</span>
      </span>
    </Link>
  );
}
