// O'quvchilar reytingi: tuman, maktab yoki sinf ichida (/tanga/leaderboard)
import { UnvonMedal } from "@/components/unvon-medal";
import type { CSSProperties, ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { GoldCoin } from "@/components/gold-coin";
import { api } from "@/lib/face";
import { ProBelgi, backgroundStyle, type Look } from "@/modules/games/player-look";
import { Holat, Qator, Sarlavha } from "./reyting-qismlari";

interface LeaderEntry { rank: number; men: boolean; name: string; class_name: string; maktab: string; total: number; unvon: { id: string; title: string }; look: Look }

/** Bosh sahifadagi karta ham shu so'rovni (`savol` bo'sh) ishlatadi */
const kalit = (savol: string) => (savol ? ["tanga-leaderboard", savol] : ["tanga-leaderboard"]);

export function OquvchilarReytingi({ nom, izoh, savol, tepa, orqaga, maktabKorinsin, meniki }: {
  nom: string; izoh: string; savol: string; tepa?: ReactNode; orqaga?: string; maktabKorinsin?: boolean; /** O'quvchining o'z o'rni */ meniki?: boolean;
}) {
  const { data = [], isLoading, error } = useQuery<LeaderEntry[]>({ queryKey: kalit(savol), queryFn: () => api(`/tanga/leaderboard${savol}`), staleTime: 60_000, retry: false });
  const { data: hamyon } = useQuery<{ total: number }>({ queryKey: ["tanga-my"], queryFn: () => api("/tanga/my"), enabled: !!meniki });
  const men = data.find((e) => e.men);
  return (
    <section className="space-y-3">
      {orqaga && <Link href={orqaga} className="orqaga-havola inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-amber-300"><ArrowLeft className="h-4 w-4" /> Sinflar reytingi</Link>}
      {tepa}
      <Sarlavha nom={nom} izoh={izoh} />
      {meniki && !isLoading && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-300/40 bg-[#1d2338] px-4 py-3">
          <p className="text-lg font-extrabold">{men ? <>Siz <span className="text-amber-300">{men.rank}-o'rindasiz</span></> : "Reytingda hali yo'qsiz"}</p>
          <GoldCoin value={hamyon?.total ?? 0} className="h-12 w-12 shrink-0" />
        </div>
      )}
      {!data.length ? <Holat yuklanmoqda={isLoading} xato={(error as Error | null)?.message} bosh="Bu yerda hali hech kim tanga yig'magan" /> : (
        <div className="grid gap-2 lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-[repeat(var(--qator),auto)]" style={{ "--qator": Math.ceil(data.length / 2) } as CSSProperties}>
          {data.map((e) => (
            <Qator key={e.rank} orin={e.rank} men={e.men} belgi="Siz" qiymat={e.total} birlik="tanga"
              nom={<><UnvonMedal id={e.unvon.id} nom={e.unvon.title} className="mr-1 h-6 w-6 align-middle" />{e.name} {e.look.emoji}</>}
              izoh={<>{[maktabKorinsin && e.maktab, e.class_name].filter(Boolean).join(", ")}{e.look.boost_until && <span className="text-amber-200"> 📈 Ro'yxat boshida</span>}</>}
              style={backgroundStyle(e.look.bg)} ramka={e.look.frame} yonida={e.look.pro && <ProBelgi />} />
          ))}
        </div>
      )}
    </section>
  );
}
