// Qorbobo sovg'asini ochish oynasi: quti silkinadi, keyin ichidagi narsa va tilak chiqadi
import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ICHIDA } from "@/lib/qorbobo-sovga";
import { qorSoch } from "@/lib/qor";

const RASM = import.meta.env.BASE_URL + "imagine/";
export interface Ochilgan { rang: number; nima: number }

export function SovgaOynasi({ ochilgan, yop }: { ochilgan: Ochilgan | null; yop: () => void }) {
  const [chiqdi, setChiqdi] = useState(false);
  const joy = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setChiqdi(false);
    if (!ochilgan) return;
    const t = setTimeout(() => { setChiqdi(true); if (joy.current) qorSoch("sovga", joy.current); }, 900);
    return () => clearTimeout(t);
  }, [ochilgan]);
  const ich = ochilgan && ICHIDA[ochilgan.nima];
  return (
    <Dialog open={!!ochilgan} onOpenChange={(o) => { if (!o) yop(); }}>
      <DialogContent className="max-w-[340px] overflow-hidden rounded-3xl border-sky-300/30 bg-[linear-gradient(#1b3f9c,#0b1838)] p-6 text-center text-white">
        {ochilgan && ich && (
          <>
            <div ref={joy} className="relative mx-auto grid h-44 w-44 place-items-center">
              {chiqdi ? (
                <>
                  <span aria-hidden className="absolute inset-0 rounded-full bg-[radial-gradient(closest-side,rgba(255,214,120,.55),transparent)]" />
                  {Array.from({ length: 16 }, (_, i) => (
                    <i key={i} aria-hidden className="qor-sochil absolute left-1/2 top-1/2 h-2.5 w-1.5 rounded-sm" style={{ background: ["#fbbf24", "#f87171", "#34d399", "#7dd3fc"][i % 4], ["--b" as string]: `${i * 22.5}deg`, ["--m" as string]: `${70 + (i % 3) * 18}px` }} />
                  ))}
                  <img src={`${RASM}${ich[0]}.webp`} alt="" className="qor-chiq relative h-36 w-36 rounded-3xl object-cover shadow-xl ring-4 ring-white/90" />
                </>
              ) : <img src={`${RASM}qish/sovga${ochilgan.rang}.webp`} alt="" className="qor-silkin h-36 w-36" />}
            </div>
            <DialogTitle className="text-2xl font-bold">{chiqdi ? ich[1] : "Ichida nima bor ekan?"}</DialogTitle>
            <DialogDescription className="min-h-12 text-base leading-snug text-blue-100">{chiqdi ? ich[2] : "Qorbobodan sovg'a"}</DialogDescription>
            <button type="button" onClick={() => yop()} className="mt-1 h-12 w-full rounded-xl bg-white text-base font-semibold text-[#14307f]">Rahmat, Qorbobo!</button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
