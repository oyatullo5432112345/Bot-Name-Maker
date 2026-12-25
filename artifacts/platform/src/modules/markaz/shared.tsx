// Kurs kartasi: ota-ona, o'quvchi va maktab sahifalarida bir xil ko'rinadi
import { Phone } from "lucide-react";
import { XaritadaOchish } from "@/components/xarita";

export type KursHolati = "kursda" | "tugadi" | "ketdi" | "kelmadi" | "kutilmoqda" | "belgilanmagan" | "dars yo'q";
export interface Kurs {
  id: string; ism: string; sinf: string; kod?: string; fan: string; kunlar: number[]; boshlanish: string; tugash: string;
  markaz: string; manzil: string; telefon: string; lat: number | null; lng: number | null;
  keldi: string | null; ketdi: string | null; holat: KursHolati; qoldi: number | null;
}
const KUN = ["Yak", "Du", "Se", "Chor", "Pay", "Ju", "Shan"];
export const HAFTA = [1, 2, 3, 4, 5, 6, 0].map((n) => [n, KUN[n]!] as const);
export const kunlarMatni = (k: number[]) => HAFTA.filter(([n]) => k.includes(n)).map(([, m]) => m).join(", ");
export const davom = (m: number) => [m >= 60 && `${Math.floor(m / 60)} soat`, (m % 60 || m < 60) && `${m % 60} daqiqa`].filter(Boolean).join(" ");

const YASHIL = "text-emerald-700 dark:text-emerald-300", SARIQ = "text-amber-700 dark:text-amber-300", KULRANG = "text-muted-foreground";
export const HOLAT: Record<KursHolati, { nom: string; rang: string }> = {
  kursda: { nom: "Kursda", rang: YASHIL }, tugadi: { nom: "Dars tugadi", rang: SARIQ }, ketdi: { nom: "Kursdan chiqdi", rang: "text-blue-700 dark:text-blue-300" },
  kelmadi: { nom: "Kelmadi", rang: "text-rose-700 dark:text-rose-300" }, kutilmoqda: { nom: "Bugun dars bor", rang: KULRANG },
  belgilanmagan: { nom: "Markaz belgilamagan", rang: KULRANG }, "dars yo'q": { nom: "Bugun dars yo'q", rang: KULRANG },
};

export function KursKarta({ k, ichki, children }: { k: Kurs; ichki?: boolean; children?: React.ReactNode }) {
  const h = HOLAT[k.holat];
  return (
    <article className="space-y-3">
      {ichki ? <p className="text-sm font-medium">{k.markaz}</p> : <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><h3 className="break-words font-semibold leading-snug">{k.fan}</h3><p className="break-words text-sm text-muted-foreground">{k.markaz}</p></div>
        <b className={`shrink-0 text-right ${h.rang}`}>{h.nom}</b>
      </div>}
      {(k.keldi || k.ketdi) && (
        <dl className="grid grid-cols-3 gap-2 text-center tabular-nums">
          {[["Keldi", k.keldi ?? "–"], ["Dars tugaydi", k.tugash], k.qoldi !== null ? ["Qoldi", davom(k.qoldi)] : ["Chiqdi", k.ketdi ?? "–"]].map(([n, v]) => <div key={n} className="flex flex-col-reverse justify-end rounded-xl bg-muted/60 px-1 py-2"><dt className="text-xs text-muted-foreground">{n}</dt><dd className="font-bold leading-tight">{v}</dd></div>)}
        </dl>
      )}
      <p className="text-sm">{kunlarMatni(k.kunlar)}, {k.boshlanish}–{k.tugash}</p>
      <div className="space-y-2 text-sm">
        {k.manzil && <p className="break-words text-muted-foreground">{k.manzil}</p>}
        <XaritadaOchish joy={k.lat !== null && k.lng !== null ? { lat: k.lat, lng: k.lng } : null} matn={`${k.markaz}, ${k.manzil}`} />
        {k.telefon && <a href={`tel:${k.telefon.replace(/[^\d+]/g, "")}`} className="inline-flex min-h-11 items-center gap-2 font-medium text-primary"><Phone className="h-4 w-4" /> {k.telefon}</a>}
      </div>
      {children}
    </article>
  );
}
