// Bosh sahifadan Qorbobo sovg'alariga kirish. Telefonda manzaradagi qor ustida turadi, planshet va kompyuterda alohida karta.
import { ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { ICHIDA, ochsaBoladi, useSovgalar } from "@/lib/qorbobo-sovga";
import { useAuth } from "@/lib/use-auth";

const A = `${import.meta.env.BASE_URL}imagine/`;

export function Sovgalarim({ className = "" }: { className?: string }) {
  const { user } = useAuth();
  const { yopiq, ochilgan } = useSovgalar(user?.login ?? "");
  const son = yopiq.length, xil = ICHIDA.filter((_, i) => ochilgan[i]).length;
  const tayyor = son > 0 && ochsaBoladi();
  const izoh = tayyor ? `${son} ta sovg'a sizni kutyapti!`
    : son ? `${son} ta sovg'a, 1-dekabrda ochiladi`
    : xil ? `${xil} / ${ICHIDA.length} xil topildi`
    : "Qorboboni ushlab qoling!";
  return (
    <div className={`relative ${className}`}>
      <Link href="/reyting?tab=sovgalar" className="flex h-full min-h-24 flex-col justify-center rounded-2xl bg-[radial-gradient(circle_at_85%_0%,#f0475d,transparent_60%),linear-gradient(135deg,#c3192f,#8d0f24)] py-3 pl-4 pr-32 text-white shadow-lg shadow-red-950/30 transition hover:brightness-110 active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 min-[350px]:pr-36 min-[400px]:pr-44 md:pl-5 md:pr-52">
        <span className="flex items-center gap-0.5 whitespace-nowrap text-lg font-extrabold leading-tight md:text-2xl">Sovg'alarim <ChevronRight className="hidden h-5 w-5 shrink-0 min-[350px]:block" /></span>
        <span className="mt-0.5 text-sm leading-snug text-red-50">{izoh}</span>
      </Link>
      <button type="button" onClick={() => window.dispatchEvent(new Event("talim:qorbobo"))} aria-label="Qorboboni chaqirish"
        className={`absolute bottom-1.5 right-1.5 w-[7.75rem] transition-transform active:scale-95 min-[350px]:w-36 min-[400px]:w-44 md:right-3 md:w-48 ${tayyor ? "sovga-qimir" : ""}`}>
        <img src={`${A}qorbobo.webp`} alt="" width={520} height={346} className="w-full drop-shadow-[0_6px_8px_rgba(40,0,10,.5)]" />
        {son > 0 && <b className="absolute left-0 top-4 grid h-7 min-w-7 place-items-center rounded-full border-2 border-[#a3142a] bg-amber-300 px-1 text-sm font-extrabold tabular-nums text-[#5b0a16]">{son}</b>}
      </button>
    </div>
  );
}
