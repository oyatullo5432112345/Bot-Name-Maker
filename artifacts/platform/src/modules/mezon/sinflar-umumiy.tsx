// Rahbariyat: hamma sinf bitta jadvalda va bahosi tushmagan o'quvchilar
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { Royxat } from "@/components/royxat";
import { api } from "@/lib/face";

interface Sinf { sinf: string; oquvchi: number; baho_soni: number; baho: number; yaxshi: number; ball_soni: number; ball: number; sababsiz: number; qoldirgan: number }
interface Umumiy { sinflar: Sinf[]; bahosiz: { sinf: string; ism: string }[] }
const bol = (a: number, b: number) => (b ? (a / b).toFixed(1) : "–");

export function SinflarUmumiy({ chorak, och }: { chorak: string; och: (sinf: string) => void }) {
  const { data, isLoading, error } = useQuery<Umumiy, Error>({ queryKey: ["mezon-umumiy", chorak], queryFn: () => api(`/mezon/umumiy?chorak=${chorak}`), placeholderData: (eski) => eski });
  if (error) return <p role="alert" className="text-destructive">{error.message}</p>;
  if (!data?.sinflar.length) return <Royxat rasm="baho" yuklanmoqda={isLoading} bosh="Sinflar hali ochilmagan">{null}</Royxat>;
  const l = data.sinflar, yig = (k: Exclude<keyof Sinf, "sinf">) => l.reduce((a, s) => a + s[k], 0);
  // Chorak baholari asosan qo'yilmaguncha (har bolaga kamida beshta) 10 ballik kundalik o'rtacha ko'rinadi
  const bahoda = yig("baho_soni") >= yig("oquvchi") * 5, orta = (s: Pick<Sinf, "baho" | "baho_soni" | "ball" | "ball_soni">) => (bahoda ? bol(s.baho, s.baho_soni) : bol(s.ball, s.ball_soni));
  const foiz = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
  const maktab = { baho: yig("baho"), baho_soni: yig("baho_soni"), ball: yig("ball"), ball_soni: yig("ball_soni") };
  const guruh = [...new Set(data.bahosiz.map((b) => b.sinf))].map((sinf) => { const n = data.bahosiz.filter((b) => b.sinf === sinf).map((b) => b.ism); return { sinf, ismlar: [...new Set(n)].map((ism) => ({ ism, hisob: n.filter((x) => x === ism).length })) }; });
  const korsatkich: [string, string][] = [["O'quvchi", String(yig("oquvchi"))], ["O'rtacha", orta(maktab)], ...(bahoda ? [["4 va 5", foiz(yig("yaxshi"), yig("baho_soni"))]] as [string, string][] : []), ["Sababsiz", String(yig("sababsiz"))]];
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-4">
        <dl className="grid auto-cols-fr grid-flow-col divide-x rounded-2xl border bg-card py-3 text-center">
          {korsatkich.map(([k, v]) => <div key={k} className="flex flex-col-reverse px-1"><dt className="text-xs text-muted-foreground sm:text-sm">{k}</dt><dd className="text-2xl font-bold tabular-nums">{v}</dd></div>)}
        </dl>
        {guruh.length > 0 && <a href="#bahosizlar" onClick={(e) => { e.preventDefault(); document.getElementById("bahosizlar")?.scrollIntoView({ behavior: "smooth", block: "center" }); }} className="flex min-h-11 items-center justify-between gap-3 rounded-xl bg-amber-500/15 px-4 text-sm font-semibold text-amber-800 lg:hidden dark:text-amber-200"><span>Bahosi tushmaganlar</span> <span className="tabular-nums">{data.bahosiz.length}</span></a>}
        <table className="w-full table-fixed overflow-hidden rounded-2xl border bg-card text-center">
          <thead className="bg-muted text-xs sm:text-sm"><tr className="h-10"><th scope="col" className="w-[4.5rem] pl-4 text-left font-semibold sm:w-32">Sinf</th><th scope="col" className="font-semibold">O'rtacha</th>{bahoda && <th scope="col" className="font-semibold">4 va 5</th>}<th scope="col" className="font-semibold">Sababsiz</th><th className="w-9"><span className="sr-only">Ochish</span></th></tr></thead>
          <tbody className="divide-y">{l.map((s) => (
            <tr key={s.sinf} className="cursor-pointer transition-colors hover:bg-muted/60" onClick={() => och(s.sinf)}>
              <th scope="row" className="pl-4 text-left"><button type="button" className="min-h-12 text-base font-bold">{s.sinf}</button></th>
              <td className="font-semibold tabular-nums">{orta(s)}</td>{bahoda && <td className="tabular-nums">{foiz(s.yaxshi, s.baho_soni)}</td>}
              <td className={`tabular-nums ${s.sababsiz ? "text-rose-700 dark:text-rose-300" : "text-muted-foreground"}`}>{s.sababsiz}</td>
              <td><ChevronRight aria-hidden className="h-4 w-4 text-muted-foreground" /></td></tr>
          ))}</tbody>
        </table>
        {!bahoda && maktab.ball_soni > 0 && <p className="text-sm text-muted-foreground">Chorak baholari hali to'liq qo'yilmagan. O'rtacha kundalik ballardan, 10 ballik.</p>}
      </div>
      {guruh.length > 0 && (
        <section id="bahosizlar" className="rounded-2xl border bg-card p-4">
          <h2 className="flex items-baseline justify-between gap-3 font-bold"><span>Bahosi tushmaganlar</span> <span className="tabular-nums text-amber-700 dark:text-amber-300">{data.bahosiz.length}</span></h2>
          <p className="mt-1 text-sm text-muted-foreground">Faylni qayta yuklang va ismini ro'yxatdan tanlang. Oldingi baholar ikki marta yozilmaydi.</p>
          <ul className="mt-2 divide-y">{guruh.map((g) => (
            <li key={g.sinf} className="flex gap-3 py-2"><b className="w-12 shrink-0">{g.sinf}</b><ul className="min-w-0 flex-1">{g.ismlar.map((i) => <li key={i.ism} className="break-words leading-snug">{i.ism}{i.hisob > 1 && <span className="text-sm text-amber-700 dark:text-amber-300">{` (${i.hisob} ta hisob)`}</span>}</li>)}</ul></li>
          ))}</ul>
        </section>
      )}
    </div>
  );
}
