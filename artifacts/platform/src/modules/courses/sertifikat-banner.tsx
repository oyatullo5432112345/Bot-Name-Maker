// Bosh sahifadagi ixcham chorlov: kurs modullari va sertifikatlar. Hamma modul tugagach ko'rinmaydi.
import { Link } from "wouter";
import { ChevronRight } from "lucide-react";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { useModullar } from "./modullar-royxat";

export function SertifikatBanner() {
  const { data } = useModullar();
  if (!data) return null;
  const olingan = data.modullar.filter((m) => m.bosqich >= 5).length;
  if (olingan === data.modullar.length) return null;
  return (
    <Link href="/kurs" className="flex min-h-16 items-center gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 transition-colors hover:border-amber-500">
      <img src={bolimRasmi("kurs")} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl object-cover" />
      <span className="min-w-0 flex-1">
        <span className="block font-bold leading-tight">Platforma sertifikatini oling</span>
        <span className="block text-sm text-muted-foreground">{olingan ? `${data.modullar.length} moduldan ${olingan} tasi tugadi` : "Qisqa ovozli dars va 5 bosqich"}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
    </Link>
  );
}
