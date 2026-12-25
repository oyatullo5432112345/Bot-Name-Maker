// "Ulash" bosqichi: xodim botni sinf guruhiga ulaydi. Holat Telegramdan qaytganda o'zi yangilanadi
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2, RefreshCw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/face";

interface Holat { sinflar: { id: string; nom: string; guruh: string | null; havola: string | null }[]; tayyor: boolean }
const QADAMLAR = ["\"Guruhni tanlash\" tugmasini bosing, Telegram ochiladi.", "Sinf guruhingizni tanlang va botni qo'shishni tasdiqlang.", "Shu sahifaga qayting. Yashil belgi chiqsa, guruh ulandi."];

export function GuruhUlash({ tr, davom }: { tr: (s: string) => string; davom: (tayyor: boolean) => ReactNode }) {
  const { data, isError, isFetching, refetch } = useQuery<Holat>({
    queryKey: ["kurs-guruh"], queryFn: () => api<Holat>("/kurs/guruh-holati"), staleTime: 0, refetchOnWindowFocus: "always",
    refetchInterval: (q) => (q.state.data?.tayyor ? false : 4000),
  });
  const { sinflar = [], tayyor = false } = data ?? {};
  const yagona = sinflar.length === 1;
  return (
    <section className="space-y-5 rounded-3xl border bg-card p-5">
      <h2 className="text-xl font-bold">{tr(tayyor && sinflar.length ? "Sinf guruhi ulandi" : "Botni sinf guruhingizga ulang")}</h2>
      {!data ? (
        isError ? <Button variant="outline" className="h-12 w-full" onClick={() => void refetch()}><RefreshCw className="h-4 w-4" /> {tr("Qayta yuklash")}</Button>
          : <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
      ) : sinflar.length === 0 ? (
        <p className="rounded-2xl bg-muted p-4 leading-snug">{tr("Sizga hali sinf biriktirilmagan, shuning uchun hozir ulaydigan guruh yo'q. Sinf berilgach, botda /guruh deb yozib ulaysiz.")}</p>
      ) : (
        <>
          {!tayyor && (
            <ol className="space-y-3">
              {QADAMLAR.map((q, i) => (
                <li key={q} className="flex gap-3 leading-snug"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/15 font-bold text-primary">{i + 1}</span><span className="pt-1">{tr(q)}</span></li>
              ))}
            </ol>
          )}
          <ul className="divide-y rounded-2xl border">
            {sinflar.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
                <div className="min-w-0 flex-1 basis-32">
                  <p className="text-lg font-bold leading-tight">{s.nom} {tr("sinf")}</p>
                  {s.guruh ? <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-4 w-4 shrink-0" /><span className="min-w-0 truncate">{s.guruh}</span></p>
                    : <p className="mt-0.5 text-sm text-muted-foreground">{tr("Guruhi ulanmagan")}</p>}
                </div>
                {s.havola && <Button asChild variant={tayyor ? "outline" : "default"} className={yagona ? "h-12 w-full text-base sm:w-auto" : "h-11"}><a href={s.havola} target="_blank" rel="noreferrer"><Send className="h-4 w-4" /> {tr("Guruhni tanlash")}</a></Button>}
              </li>
            ))}
          </ul>
          {!tayyor && (
            <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className={`h-4 w-4 shrink-0 ${isFetching ? "animate-spin" : ""}`} />{tr(sinflar.some((s) => s.havola) ? (yagona ? "Guruh ulanishi kutilmoqda." : "Kamida bitta sinf guruhini ulang.") : "Telegram bot hozir javob bermayapti. Birozdan keyin qayta urinib ko'ring.")}</p>
          )}
        </>
      )}
      {data && davom(tayyor)}
    </section>
  );
}
