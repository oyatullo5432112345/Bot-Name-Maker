// O'qituvchi bosh sahifasi: boshqa o'qituvchi o'rniga o'tadigan darslari. Yo'q bo'lsa ko'rinmaydi.
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/face";
import { muddatMatni } from "@/modules/uy-vazifa/shared";

interface Dars { sana: string; sinf: string; dars: number; fan: string; ustoz: string; vaqt: string }

export function OrinbosarKarta() {
  const { data } = useQuery<{ darslar: Dars[] }>({ queryKey: ["orinbosar-mening"], queryFn: () => api("/orinbosar/mening"), refetchInterval: 5 * 60_000, retry: false });
  if (!data?.darslar.length) return null;
  return (
    <section className="rounded-2xl border border-amber-500/50 bg-amber-500/15 p-4">
      <h2 className="text-lg font-bold">Sizga o'rinbosar dars berildi</h2>
      <ul className="mt-1 divide-y divide-amber-500/30">
        {data.darslar.map((d, i) => (
          <li key={i} className="py-2"><p className="font-semibold">{d.sinf} sinf, {d.dars}-dars{d.vaqt && `, ${d.vaqt}`}</p><p className="text-sm first-letter:uppercase">{muddatMatni(d.sana)}. {d.fan}{d.ustoz && `, ${d.ustoz} o'rniga`}</p></li>
        ))}
      </ul>
    </section>
  );
}
