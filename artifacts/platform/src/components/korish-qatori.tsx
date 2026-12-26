// Admin boshqa odamning yoki namuna rolning sahifasini ko'rayotganda tepada turadigan qator
import { useEffect, useState } from "react";
import { ArrowLeft, ChevronDown, Eye, X } from "lucide-react";
import { RolTanlash, ROLLAR } from "@/components/rol-tanlash";
import { adminga, korishGacha, namunaRol } from "@/lib/korish";
import { token } from "@/lib/view-school";

export function KorishQatori({ ism }: { ism: string }) {
  const gacha = korishGacha();
  const [ochiq, setOchiq] = useState(false);
  useEffect(() => {
    if (gacha === null) return;
    const t = setInterval(() => { if (Date.now() >= gacha) adminga(); }, 5000);
    return () => clearInterval(t);
  }, [gacha]);
  if (gacha === null) return null;
  const rol = ROLLAR.find((r) => r.rol === namunaRol());
  const sinf = token().class_name;
  return (
    <>
      <div role="status" className="sticky top-0 z-40 flex h-12 items-center gap-2 bg-amber-400 pl-3 pr-1.5 text-black print:hidden">
        <Eye className="h-4 w-4 shrink-0" />
        {rol ? (
          <button type="button" aria-haspopup="dialog" onClick={() => setOchiq(true)} className="flex h-10 min-w-0 flex-1 items-center gap-1 text-left">
            <span className="truncate text-sm font-bold">{rol.nom}</span>
            {typeof sinf === "string" && <span className="shrink-0 text-sm" translate="no">{sinf}</span>}
            <ChevronDown aria-label="Boshqa rolga o'tish" className="h-5 w-5 shrink-0" />
          </button>
        ) : <div className="min-w-0 flex-1 leading-tight"><p className="truncate text-sm font-bold" translate="no">{ism}</p><p className="text-xs">Sahifasini ko'ryapsiz</p></div>}
        <button type="button" onClick={adminga} className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-black px-3 text-sm font-semibold text-white"><ArrowLeft className="h-4 w-4" /> Qaytish</button>
      </div>
      {ochiq && (
        <div className="print:hidden">
          <div className="fixed inset-0 z-50 bg-black/60" onClick={() => setOchiq(false)} />
          <div role="dialog" aria-modal="true" aria-label="Boshqa rolga o'tish" className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[90dvh] max-w-3xl space-y-3 overflow-y-auto rounded-t-3xl border-t bg-background px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 text-foreground shadow-2xl duration-200 animate-in slide-in-from-bottom-8 motion-reduce:animate-none">
            <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Boshqa rolga o'tish</h2>
              <button type="button" onClick={() => setOchiq(false)} aria-label="Yopish" className="grid h-11 w-11 place-items-center rounded-xl bg-secondary active:scale-95"><X className="h-5 w-5" /></button></div>
            <RolTanlash />
          </div>
        </div>
      )}
    </>
  );
}
