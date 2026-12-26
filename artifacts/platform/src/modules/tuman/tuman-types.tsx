// Tuman ko'rinishi uchun umumiy: turlar va kichik bo'laklar
import { Card, CardContent } from "@/components/ui/card";
import { bolimRasmi } from "@/components/bolim-sarlavha";

export interface TumanMaktab {
  id: number; nom: string; direktor: string; ikki_smena: boolean; tatil: boolean;
  oquvchi: number; xodim: number; sinf: number; guruh: number; oquvchi_faol: number; xodim_faol: number;
  faceid_soni: number; kamera_soni: number;
  lat: number | null; lng: number | null;
  davomat: { sana: string; keldi: number; kechikdi: number } | null;
}

export const son = (n: number) => n.toLocaleString("ru-RU");
export const foiz = (n: number, jami: number) => (jami ? Math.min(100, Math.round((n / jami) * 100)) : 0);

/** Sonlar bitta qatorda, ostida ulushlar */
export function SonlarKartasi({ sonlar, ulushlar }: { sonlar: [rasm: string, nom: string, son: number][]; ulushlar: [nom: string, bor: number, jami: number][] }) {
  return (
    <Card>
      <CardContent className="p-4">
        <dl className="grid auto-cols-fr grid-flow-col divide-x">
          {sonlar.map(([rasm, nom, n]) => (
            <div key={nom} className="flex min-w-0 flex-col items-center px-1 text-center">
              <img src={bolimRasmi(rasm)} alt="" width={48} height={48} className="h-10 w-10 object-contain sm:h-12 sm:w-12" />
              <dd className="text-xl font-extrabold leading-tight tabular-nums sm:text-3xl">{son(n)}</dd>
              <dt className="order-last max-w-full truncate text-[13px] text-muted-foreground">{nom}</dt>
            </div>
          ))}
        </dl>
        <div className="mt-4 grid gap-x-8 gap-y-3 border-t pt-4 sm:grid-cols-2">
          {ulushlar.map(([nom, bor, jami]) => (
            <div key={nom}>
              <p className="flex justify-between gap-3 text-sm"><span className="text-muted-foreground">{nom}</span><b className="shrink-0 tabular-nums">{son(bor)} / {son(jami)}</b></p>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"><i className="block h-full rounded-full bg-primary" style={{ width: `${foiz(bor, jami)}%` }} /></div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
