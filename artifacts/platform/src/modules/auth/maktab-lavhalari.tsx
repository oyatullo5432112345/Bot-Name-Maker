// Kirish sahifasida tuman maktablari: devordagi lavhadek bitta karta, navbat bilan aylanib keyingi maktabni ko'rsatadi.
// Chapda maktab surati (yo'q bo'lsa stiker), o'ngda nomi, o'quvchilar soni va direktori.
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/face";
import { lavhaSurati } from "@/lib/maktab-surati";

interface Lavha { id: number; nom: string; direktor: string; tatil: boolean; keldi: number; jami: number }
const SARLAVHA = "Toshloq tumani maktablari";
const HAR = 5500;

export function MaktabLavhalari() {
  const { data: hamma = [] } = useQuery<Lavha[]>({ queryKey: ["maktab-lavhalari"], queryFn: () => api("/maktablar/lavha"), refetchInterval: 5 * 60_000 });
  // Surati bor maktab birinchi ko'rinadi
  const data = [...hamma].sort((a, b) => Number(!lavhaSurati(a.id)) - Number(!lavhaSurati(b.id)));
  const [n, setN] = useState(0);
  useEffect(() => {
    if (hamma.length < 2) return;
    const t = setInterval(() => { if (!document.hidden) setN((x) => x + 1); }, HAR);
    return () => clearInterval(t);
  }, [hamma.length]);

  return (
    <div className="mx-auto w-full max-w-md px-4 lg:max-w-lg">
      <h2 aria-label={SARLAVHA} className="mt-3 text-center text-lg font-bold tracking-wide lg:mt-6 lg:text-2xl">
        <span aria-hidden>{[...SARLAVHA].map((h, i) => <span key={i} className="lavha-harf" style={{ animationDelay: `${600 + i * 85}ms` }}>{h}</span>)}</span>
      </h2>
      {/* Joyi oldindan band: maktablar yuklanganda sahifa sakramaydi */}
      <div className="mt-3 h-36 lg:mt-5 lg:h-48" aria-hidden>
        {data.length > 0 && <Aylanuvchi data={data} n={n} />}
      </div>
      <ul className="sr-only">{data.map((m) => <li key={m.id}>{[m.nom, m.jami > 0 && `${m.jami} o'quvchi`, m.direktor && `direktor ${m.direktor}`, m.keldi > 0 && `bugun ${m.keldi} tasi keldi`].filter(Boolean).join(", ")}</li>)}</ul>
    </div>
  );
}

/** Kartaning ikki yuzi bor: orqa yuzida keyingi maktab tayyor turadi va karta yarim aylanadi */
function Aylanuvchi({ data, n }: { data: Lavha[]; n: number }) {
  const ol = (k: number) => data[k % data.length]!;
  const old = n % 2 === 0 ? n : n + 1, orqa = n % 2 === 0 ? n + 1 : n;
  const [kech, setKech] = useState({ old, orqa });
  // Ko'rinmay qolgan yuz aylanish tugagach almashadi, aks holda matn ko'z oldida o'zgarib ketardi
  useEffect(() => { const t = setTimeout(() => setKech({ old, orqa }), 1300); return () => clearTimeout(t); }, [old, orqa]);
  return (
    <div className="h-full [perspective:1100px]">
      <div className="lavha-karta relative h-full" style={{ transform: `rotateY(${n * 180}deg)` }}>
        <Yuz m={ol(n % 2 === 0 ? old : kech.old)} />
        <Yuz m={ol(n % 2 === 1 ? orqa : kech.orqa)} orqa />
      </div>
    </div>
  );
}

function Yuz({ m, orqa }: { m: Lavha; orqa?: boolean }) {
  const surat = lavhaSurati(m.id);
  return (
    <div className={`lavha-yuz absolute inset-0 grid grid-cols-[46%_1fr] overflow-hidden rounded-xl text-white ${orqa ? "[transform:rotateY(180deg)]" : ""}`}>
      {surat ? <img src={surat} alt="" className="h-full w-full object-cover object-top" />
        : <span className="grid place-items-center overflow-hidden bg-[radial-gradient(circle_at_50%_60%,#e6f1ff,#9cc3f5)]"><img src={`${import.meta.env.BASE_URL}imagine/stiker-maktab.webp`} alt="" className="h-24 w-auto drop-shadow-[0_6px_6px_rgba(15,42,95,.35)] lg:h-32" /></span>}
      <div className="flex min-w-0 flex-col justify-center gap-1 py-2 pl-3.5 pr-4 text-left lg:gap-2 lg:pl-5">
        <b className="break-words text-xl font-extrabold leading-tight lg:text-3xl">{m.nom}</b>
        {m.jami > 0 && <span className="text-sm font-semibold tabular-nums text-blue-50 lg:text-lg">{m.jami} o'quvchi{m.keldi > 0 && <span className="block text-emerald-300">Bugun {m.keldi} tasi keldi</span>}</span>}
        {m.direktor && <span className="text-sm font-semibold leading-snug lg:text-base"><span className="block text-xs font-medium text-blue-200 lg:text-sm">Direktor</span><span className="line-clamp-2 break-words">{m.direktor}</span></span>}
      </div>
    </div>
  );
}
