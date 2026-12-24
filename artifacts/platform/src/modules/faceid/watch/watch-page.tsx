// Jonli kuzatuv — tuman boshqaruvi maktabni tanlab, Face ID kioskini ko'radi va navbatchini chaqiradi.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Loader2, ShieldCheck } from "lucide-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/face";
import { WatchLog } from "./watch-log";
import { WatchView } from "./watch-view";

interface School { id: number; nom: string; navbatchi: string | null; kiosklar: { id: string; kamera: boolean; band: boolean }[] }
const status = (k: School["kiosklar"][number]) => (k.band ? "ko'rilyapti" : k.kamera ? "kamera ochiq" : "kamera yopiq");

export default function WatchPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState<{ school: School; kiosk: string; n: number } | null>(null);
  const list = useQuery<School[]>({ queryKey: ["kuzatuv-maktablar"], queryFn: () => api<School[]>("/kuzatuv/maktablar"), refetchInterval: 8000 });
  const schools = [...(list.data ?? [])].sort((a, b) => Number(!!b.kiosklar.length) - Number(!!a.kiosklar.length) || a.id - b.id);
  const online = schools.filter((s) => s.kiosklar.length).length;

  const watch = (school: School, kiosk: string) => {
    setOpen((o) => ({ school, kiosk, n: (o?.n ?? 0) + 1 }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const close = () => {
    setOpen(null);
    // Server uzilishni qayd etib bo'lsin
    setTimeout(() => { for (const k of ["kuzatuv-maktablar", "kuzatuv-jurnal"]) void qc.invalidateQueries({ queryKey: [k] }); }, 600);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-12">
      <BolimSarlavha rasm="maktablar" nom="Jonli kuzatuv" izoh={list.data && (online ? `${online} ta maktabda kiosk ulangan` : "Hozir ulangan kiosk yo'q")} />
      {open && <WatchView key={open.n} school={open.school} kiosk={open.kiosk} onClose={close} />}

      {list.isLoading && <Loader2 className="mx-auto my-12 h-6 w-6 animate-spin text-muted-foreground" />}
      {list.isError && <p className="text-destructive">{(list.error as Error).message}</p>}
      <ul className="space-y-2.5">
        {schools.map((s) => (
          <li key={s.id} className="rounded-2xl border bg-card p-4">
            <div className="flex items-center gap-3">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${s.kiosklar.length ? "bg-emerald-500" : "bg-muted-foreground/40"}`} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{s.nom}</p>
                <p className="text-sm text-muted-foreground">{s.navbatchi ? `Navbatchi: ${s.navbatchi}` : "Navbatchi belgilanmagan"}</p>
              </div>
              {!s.kiosklar.length && <span className="shrink-0 text-sm text-muted-foreground">Ulanmagan</span>}
            </div>
            {s.kiosklar.length > 0 && (
              <div className="mt-3 space-y-2">
                {s.kiosklar.map((k, i) => (
                  <div key={k.id} className="flex items-center justify-between gap-3">
                    <span className="min-w-0 text-sm text-muted-foreground">{s.kiosklar.length > 1 ? `${i + 1}-qurilma, ` : "Kiosk: "}{status(k)}</span>
                    <Button className="h-11 shrink-0" disabled={k.band} onClick={() => watch(s, k.id)}><Eye className="h-4 w-4" /> Jonli ko'rish</Button>
                  </div>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>

      <section className="rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Kuzatuv jurnali</h2>
        <WatchLog withSchool />
      </section>
      <p className="flex items-start gap-2 text-sm text-muted-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> Video va ovoz yozib olinmaydi. Ko'rish paytida kioskda "Tuman kuzatmoqda" yozuvi turadi.</p>
    </div>
  );
}
