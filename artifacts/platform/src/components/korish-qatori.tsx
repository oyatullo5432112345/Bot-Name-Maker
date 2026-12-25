// Admin boshqa odamning sahifasini ko'rayotganda tepada turadigan qator
import { useEffect } from "react";
import { ArrowLeft, Eye } from "lucide-react";
import { adminga, korishGacha } from "@/lib/korish";

export function KorishQatori({ ism }: { ism: string }) {
  const gacha = korishGacha();
  useEffect(() => {
    if (gacha === null) return;
    const t = setInterval(() => { if (Date.now() >= gacha) adminga(); }, 5000);
    return () => clearInterval(t);
  }, [gacha]);
  if (gacha === null) return null;
  return (
    <div role="status" className="sticky top-0 z-40 flex h-12 items-center gap-2 bg-amber-400 pl-3 pr-1.5 text-black print:hidden">
      <Eye className="h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1 leading-tight"><p className="truncate text-sm font-bold" translate="no">{ism}</p><p className="text-xs">Sahifasini ko'ryapsiz</p></div>
      <button type="button" onClick={adminga} className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-black px-3 text-sm font-semibold text-white"><ArrowLeft className="h-4 w-4" /> Qaytish</button>
    </div>
  );
}
