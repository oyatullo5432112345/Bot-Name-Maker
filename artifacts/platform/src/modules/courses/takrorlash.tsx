// Takrorlash kartalari: mavzuni eslab ko'rasiz, bosganda darsdagi javobi ochiladi
import { useState } from "react";
import { ArrowRight, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import type { Slayd } from "./modul-turlari";

export function Takrorlash({ slaydlar, tr }: { slaydlar: Slayd[]; tr: (s: string) => string }) {
  const [i, setI] = useState(0);
  const [ochiq, setOchiq] = useState(false);
  const s = slaydlar[i]!;
  return (
    <div className="overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#0d2478,#1d4fd0_70%,#2f7be6)] text-white">
      <button type="button" onClick={() => setOchiq(!ochiq)} aria-expanded={ochiq} className="flex min-h-60 w-full flex-col items-center justify-center gap-2 p-5 text-center">
        <img src={bolimRasmi(s.rasm)} alt="" className="h-20 w-20 object-contain" />
        <span className="text-xl font-bold leading-tight">{tr(s.sarlavha)}</span>
        {ochiq ? <span className="text-base leading-snug text-white/95">{tr(s.matn)}</span>
          : <span className="flex items-center gap-2 text-sm text-white/85"><Eye className="h-4 w-4" /> {tr("Nimani eslaysiz? Bosib tekshiring")}</span>}
      </button>
      <div className="flex items-center justify-between bg-black/20 py-2 pl-5 pr-2">
        <span className="text-sm tabular-nums">{i + 1} / {slaydlar.length}</span>
        <Button variant="ghost" className="h-11 text-white hover:bg-white/15 hover:text-white" onClick={() => { setI((i + 1) % slaydlar.length); setOchiq(false); }}>{tr("Keyingi karta")} <ArrowRight className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}
