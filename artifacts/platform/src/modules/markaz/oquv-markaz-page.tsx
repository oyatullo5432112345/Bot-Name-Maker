// O'quv markazlari: o'quvchi o'z kursini, sinf rahbari va rahbariyat bugun kim kursdaligini, admin markazlar ro'yxatini ko'radi
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Tanlov } from "@/components/forma";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { tokendagiMaktab } from "@/lib/view-school";
import { davom, HOLAT, KursKarta, type Kurs } from "./shared";
import { Markazlar } from "./markazlar";

const TARTIB = ["kelmadi", "kursda", "tugadi", "ketdi", "kutilmoqda", "belgilanmagan", "dars yo'q"];

export default function OquvMarkazPage() {
  const { user } = useAuth();
  const admin = user?.role === "admin", maktabli = !admin || tokendagiMaktab() !== null;
  const [tab, setTab] = useState<"markazlar" | "bugun">("markazlar");
  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-12">
      <BolimSarlavha rasm="kutubxona" nom="O'quv markazlari" izoh={user?.role === "student" ? "Kursga borgan kunlaringiz" : "Kim kursga keldi va qachon chiqadi"} />
      {admin && maktabli && <Tanlov nom="Ko'rinishi" qiymat={tab} tanla={(v: "markazlar" | "bugun") => setTab(v)} variantlar={[["markazlar", "Markazlar"], ["bugun", "Bugun kursda"]]} />}
      {admin && (tab === "markazlar" || !maktabli) ? <Markazlar /> : <Bugun oquvchi={user?.role === "student"} />}
    </div>
  );
}

function Bugun({ oquvchi }: { oquvchi: boolean }) {
  const { data, error } = useQuery<Kurs[], Error>({ queryKey: ["oquv-markaz-bugun"], queryFn: () => api("/oquv-markaz/bugun"), refetchInterval: 60_000 });
  const [ochiq, setOchiq] = useState("");
  if (error) return <p role="alert" className="py-8 text-center text-muted-foreground">{error.message}</p>;
  if (!data) return <Loader2 className="mx-auto my-12 h-7 w-7 animate-spin text-primary" />;
  if (!data.length) return <p className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">{oquvchi ? "Hali kurs qo'shilmagan. Uni ota-onangiz o'z sahifasida qo'shadi." : "Hali hech kim kurs qo'shmagan. Ota-ona uni o'z sahifasida qo'shadi."}</p>;
  if (oquvchi) return <>{data.map((k) => <div key={k.id} className="rounded-2xl border bg-card p-4"><KursKarta k={k} /></div>)}</>;
  const list = [...data].sort((a, b) => TARTIB.indexOf(a.holat) - TARTIB.indexOf(b.holat));
  return (
    <ul className="divide-y rounded-2xl border bg-card">
      {list.map((k) => (
        <li key={k.id}>
          <button type="button" aria-expanded={ochiq === k.id} onClick={() => setOchiq(ochiq === k.id ? "" : k.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/50">
            <span className="min-w-0 flex-1"><b className="block break-words font-medium">{k.ism}</b><span className="text-sm text-muted-foreground">{k.sinf}, {k.fan}</span></span>
            <span className={`shrink-0 text-right text-sm font-semibold ${HOLAT[k.holat].rang}`}>{HOLAT[k.holat].nom}<span className="block font-normal tabular-nums text-muted-foreground">{k.qoldi !== null ? `${davom(k.qoldi)} qoldi` : k.ketdi ?? `${k.boshlanish}–${k.tugash}`}</span></span>
          </button>
          {ochiq === k.id && <div className="px-4 pb-4"><KursKarta k={k} ichki /></div>}
        </li>
      ))}
    </ul>
  );
}
