// Kirish sahifasida tuman maktablari: devordagi lavhadek ikki karta, navbat bilan aylanib keyingi maktablarni ko'rsatadi.
// Lavhada maktab nomi va bugungi davomat. Ta'til kuni yoki davomat hali yo'q bo'lsa faqat nomi turadi.
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/face";
import { lavhaSurati } from "@/lib/maktab-surati";

interface Lavha { id: number; nom: string; tatil: boolean; keldi: number; jami: number }
const SARLAVHA = "Toshloq tumani maktablari";
const HAR = 4500;

export function MaktabLavhalari() {
  const { data: hamma = [] } = useQuery<Lavha[]>({ queryKey: ["maktab-lavhalari"], queryFn: () => api("/maktablar/lavha"), refetchInterval: 5 * 60_000 });
  // Surati bor maktab birinchi ko'rinadi
  const data = [...hamma].sort((a, b) => Number(!lavhaSurati(a.id)) - Number(!lavhaSurati(b.id)));
  const [n, setN] = useState(0);
  useEffect(() => {
    if (data.length <= 2) return;
    const t = setInterval(() => { if (!document.hidden) setN((x) => x + 1); }, HAR);
    return () => clearInterval(t);
  }, [data.length]);

  return (
    <div className="mx-auto w-full max-w-md px-4 lg:max-w-lg">
      <h2 aria-label={SARLAVHA} className="mt-3 text-center text-lg font-bold tracking-wide lg:mt-6 lg:text-2xl">
        <span aria-hidden>{[...SARLAVHA].map((h, i) => <span key={i} className="lavha-harf" style={{ animationDelay: `${600 + i * 85}ms` }}>{h}</span>)}</span>
      </h2>
      {/* Joyi oldindan band: maktablar yuklanganda sahifa sakramaydi */}
      <div className="mt-3 grid min-h-[104px] grid-cols-2 gap-3 lg:mt-5 lg:min-h-[132px] lg:gap-5" aria-hidden>
        {data.length > 0 && [0, 1].map((joy) => <Aylanuvchi key={joy} data={data} n={n} joy={joy} />)}
      </div>
      <ul className="sr-only">{data.map((m) => <li key={m.id}>{m.nom}{m.keldi > 0 && `, bugun ${m.jami} o'quvchidan ${m.keldi} tasi keldi`}</li>)}</ul>
    </div>
  );
}

/** Kartaning ikki yuzi bor: orqa yuzida keyingi maktab tayyor turadi va karta yarim aylanadi */
function Aylanuvchi({ data, n, joy }: { data: Lavha[]; n: number; joy: number }) {
  const ol = (k: number) => data[(k * 2 + joy) % data.length]!;
  const old = n % 2 === 0 ? n : n + 1, orqa = n % 2 === 0 ? n + 1 : n;
  const [kech, setKech] = useState({ old, orqa });
  // Ko'rinmay qolgan yuz aylanish tugagach almashadi, aks holda matn ko'z oldida o'zgarib ketardi
  useEffect(() => { const t = setTimeout(() => setKech({ old, orqa }), 1300); return () => clearTimeout(t); }, [old, orqa]);
  return (
    <div className="[perspective:900px]">
      <div className="lavha-karta relative h-full" style={{ transform: `rotateY(${n * 180}deg)`, transitionDelay: `${joy * 160}ms` }}>
        <Yuz m={ol(n % 2 === 0 ? old : kech.old)} />
        <Yuz m={ol(n % 2 === 1 ? orqa : kech.orqa)} orqa />
      </div>
    </div>
  );
}

function Yuz({ m, orqa }: { m: Lavha; orqa?: boolean }) {
  const foiz = m.jami ? Math.min(100, Math.round((m.keldi / m.jami) * 100)) : 0;
  const surat = lavhaSurati(m.id);
  return (
    <div className={`lavha-yuz absolute inset-0 flex flex-col items-center ${surat ? "justify-end overflow-hidden" : "justify-center px-2"} rounded-xl text-center text-white ${orqa ? "[transform:rotateY(180deg)]" : ""}`}>
      {surat && <img src={surat} alt="" className="absolute inset-0 h-full w-full rounded-lg object-cover object-top" />}
      {["left-2 top-2", "right-2 top-2", "left-2 bottom-2", "right-2 bottom-2"].map((j) => <i key={j} className={`lavha-mix absolute ${j}`} />)}
      {surat ? <b className="relative w-full rounded-b-lg bg-[#123474]/90 py-1 text-base font-bold leading-tight lg:text-lg">{m.nom}{m.keldi > 0 && <span className="block text-xs font-medium tabular-nums text-blue-100">Bugun {m.keldi} / {m.jami}</span>}</b>
        : <b className="max-w-full break-words px-2 text-xl font-extrabold leading-tight lg:text-3xl">{m.nom}</b>}
      {!surat && m.keldi > 0 && (
        <>
          <span className="mt-1.5 text-sm font-medium tabular-nums text-blue-100 lg:text-base">Bugun {m.keldi} / {m.jami}</span>
          <span className="mt-1.5 h-1.5 w-4/5 overflow-hidden rounded-full bg-black/35"><i className="block h-full rounded-full bg-emerald-400" style={{ width: `${foiz}%` }} /></span>
        </>
      )}
    </div>
  );
}
