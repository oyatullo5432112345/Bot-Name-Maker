// Unvonlar: 13 ta medal. Nomi va tangasi server bilan bir xil (api-server: games/coins.ts)
import { Check, Lock } from "lucide-react";
import { bolimRasmi } from "@/components/bolim-sarlavha";

const UNVONLAR: [id: string, nom: string, tanga: number][] = [
  ["boshlangich", "Boshlang'ich", 0], ["zukko", "Zukko", 30], ["intiluvchan", "Intiluvchan", 80],
  ["tafakkur_sohibi", "Tafakkur Sohibi", 150], ["ilgor", "Ilg'or", 250], ["alloma", "Alloma", 400],
  ["zafarli", "Zafarli", 600], ["ustoz_daraja", "Ustoz Daraja", 900], ["sinf_yetakchisi", "Sinf Yetakchisi", 1300],
  ["maktab_akademigi", "Maktab Akademigi", 2000], ["tuman_chempioni", "Tuman Chempioni", 3000],
  ["olimp_choqqisi", "Olimp Cho'qqisi", 5000], ["buyuk_afsona", "Buyuk Afsona", 8000],
];

const Tanga = ({ n }: { n: number }) => (
  <span className="inline-flex items-center gap-1 text-sm font-bold tabular-nums text-amber-700 dark:text-amber-300">
    <img src={`${import.meta.env.BASE_URL}imagine/bolim/tanga.webp`} alt="" width={18} height={18} className="h-[18px] w-[18px] object-contain" />{n.toLocaleString("ru-RU")}
  </span>
);

/** tanga null: xodim ko'ryapti, qulf va hisobsiz */
export function UnvonlarList({ tanga, joriyId, keyingiId, olimpiada }: { tanga: number | null; joriyId?: string; keyingiId?: string; olimpiada: boolean }) {
  const joriy = UNVONLAR.findIndex(([id]) => id === joriyId);
  // "Zafarli" uchun tangadan tashqari olimpiadada qatnashish kerak
  const shartli = (id: string) => id === "zafarli" && !olimpiada;
  const olingan = UNVONLAR.filter(([id], i) => i <= joriy && !shartli(id)).length;
  return (
    <section className="rounded-3xl border bg-card p-3 sm:p-5">
      <div className="flex items-baseline justify-between gap-3 px-1 pb-3">
        <h2 className="text-lg font-bold">Unvonlar</h2>
        {tanga !== null && <span className="text-sm font-semibold text-muted-foreground tabular-nums">{`${olingan} / ${UNVONLAR.length}`}</span>}
      </div>
      <ol className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6">
        {UNVONLAR.map(([id, nom, kerak], i) => {
          const ochiq = tanga === null || (i <= joriy && !shartli(id)), hozir = id === joriyId, keyingi = tanga !== null && id === keyingiId;
          const oxirgi = i === UNVONLAR.length - 1;
          return (
            <li key={id} aria-current={hozir ? "true" : undefined}
              className={`relative flex min-w-0 flex-col items-center rounded-2xl px-1.5 pb-2.5 pt-3 text-center ${
                hozir ? "bg-amber-400/15 ring-2 ring-amber-400" : keyingi ? "bg-primary/10 ring-1 ring-primary/50" : "bg-muted/50"} ${
                oxirgi ? "col-span-full flex-row justify-center gap-4 py-3 text-left" : ""}`}>
              <span className="relative shrink-0">
                <img src={`${import.meta.env.BASE_URL}imagine/unvon/${id}.webp`} alt="" width={256} height={256} loading="lazy"
                  className={`object-contain ${oxirgi ? "h-24 w-24" : "h-[4.75rem] w-[4.75rem] sm:h-24 sm:w-24"} drop-shadow-[0_6px_8px_rgba(0,0,0,.35)] ${ochiq || keyingi ? "" : "brightness-[.82]"}`} />
                {tanga !== null && !hozir && !keyingi && (
                  <span className={`absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-full ring-2 ring-card ${ochiq ? "bg-emerald-600 text-white" : "bg-secondary text-muted-foreground"}`}>
                    {ochiq ? <Check aria-label="Olingan" className="h-3.5 w-3.5" strokeWidth={3} /> : <Lock aria-label="Yopiq" className="h-3 w-3" />}
                  </span>
                )}
              </span>
              <span className={`flex min-w-0 flex-col ${oxirgi ? "items-start" : "mt-2 w-full flex-1 items-center justify-between gap-1"}`}>
                <b className={`break-words leading-tight ${oxirgi ? "text-lg" : "text-sm"}`}>{nom}</b>
                {hozir ? <span className="text-sm font-bold text-amber-700 dark:text-amber-300">Hozirgi</span>
                  : keyingi ? <span className="text-sm font-bold text-primary">{`Yana ${kerak - tanga}`}</span>
                  : <span className="flex items-center gap-1"><Tanga n={kerak} />{!ochiq && shartli(id) && <><span className="text-sm font-bold text-muted-foreground">+</span><img src={bolimRasmi("olimpiada")} alt="olimpiada" width={18} height={18} className="h-[18px] w-[18px] object-contain" /></>}</span>}
              </span>
            </li>
          );
        })}
      </ol>
      {tanga !== null && shartli("zafarli") && (
        <p className="mt-3 flex items-center gap-2 px-1 text-sm text-muted-foreground"><img src={bolimRasmi("olimpiada")} alt="" width={20} height={20} className="h-5 w-5 shrink-0 object-contain" /> Zafarli uchun olimpiadada qatnashish ham kerak</p>
      )}
    </section>
  );
}
