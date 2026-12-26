// Maktablar reytingi va bitta maktab ichida sinflar reytingi: qo'lidagi, ishlagan yoki sarflagan tanga bo'yicha
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link, useLocation, useSearch } from "wouter";
import { api } from "@/lib/face";
import { Chiplar, Holat, Qator, Sarlavha, son } from "./reyting-qismlari";

interface Tangalar { nom: string; oquvchi: number; qatnashdi: number; qoldi: number; ishlagan: number; sarflagan: number }
interface Maktab extends Tangalar { id: number }

const TURLAR = [["qoldi", "Qo'lidagi"], ["ishlagan", "Ishlagan"], ["sarflagan", "Sarflagan"]] as const;
type Tur = (typeof TURLAR)[number][0];
const IZOH: Record<Tur, string> = {
  qoldi: "O'quvchilar qo'lida hozir turgan tanga",
  ishlagan: "O'quvchilar shu paytgacha ishlab topgan tanga",
  sarflagan: "O'quvchilar o'yin va do'konga sarflagan tanga",
};

/** Tanlangan tur manzilda turadi: maktab ichiga kirib qaytganda ham saqlanadi */
function useTur(asos: string): [Tur, (t: Tur) => void] {
  const [, otish] = useLocation();
  const t = new URLSearchParams(useSearch()).get("tur");
  const tur = TURLAR.find(([id]) => id === t)?.[0] ?? "qoldi";
  return [tur, (yangi) => otish(`${asos}&tur=${yangi}`, { replace: true })];
}

/** Ko'pdan kamga; teng bo'lsa o'rni ham teng, tangasi yo'qlar oxirida o'rinsiz */
function orinla<T extends Tangalar>(list: T[], tur: Tur): (T & { orin: number | null })[] {
  const t = [...list].sort((a, b) => b[tur] - a[tur] || a.nom.localeCompare(b.nom, "uz", { numeric: true }));
  return t.map((m) => ({ ...m, orin: m[tur] > 0 ? 1 + t.filter((x) => x[tur] > m[tur]).length : null }));
}

const izohi = (m: Tangalar) => `${son(m.qatnashdi)} / ${son(m.oquvchi)} o'quvchi yig'gan`;

export function MaktablarReytingi({ maktabim }: { maktabim: number | null }) {
  const [tur, setTur] = useTur("/reyting?tab=maktablar");
  const { data = [], isLoading, error } = useQuery<Maktab[]>({ queryKey: ["tanga-maktablar"], queryFn: () => api("/tanga/maktablar"), staleTime: 60_000 });
  return (
    <section className="space-y-3">
      <Chiplar nom="Nima bo'yicha" qiymat={tur} variantlar={TURLAR} tanla={setTur} />
      <Sarlavha nom="Maktablar reytingi" izoh={IZOH[tur]} />
      {!data.length ? <Holat yuklanmoqda={isLoading} xato={(error as Error | null)?.message} bosh="Maktablar yo'q" /> : (
        <div className="space-y-2">
          {orinla(data, tur).map((m) => (
            <Qator key={m.id} orin={m.orin} nom={m.nom} izoh={izohi(m)} qiymat={m[tur]} birlik="tanga" men={m.id === maktabim} belgi="Maktabim"
              href={`/reyting?tab=maktablar&maktab=${m.id}&tur=${tur}`} />
          ))}
        </div>
      )}
    </section>
  );
}

export function SinflarReytingi({ id, sinfim, ochiladi }: { id: number; sinfim: string | null; /** Sinf bosilsa o'quvchilari chiqadi */ ochiladi: boolean }) {
  const [tur, setTur] = useTur(`/reyting?tab=maktablar&maktab=${id}`);
  const { data, isLoading, error } = useQuery<{ nom: string; sinflar: Tangalar[] }>({ queryKey: ["tanga-maktablar", id], queryFn: () => api(`/tanga/maktablar/${id}`), staleTime: 60_000, retry: false });
  return (
    <section className="space-y-3">
      <Link href={`/reyting?tab=maktablar&tur=${tur}`} className="orqaga-havola inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-amber-300"><ArrowLeft className="h-4 w-4" /> Hamma maktablar</Link>
      <Chiplar nom="Nima bo'yicha" qiymat={tur} variantlar={TURLAR} tanla={setTur} />
      <Sarlavha nom={data ? `${data.nom}: sinflar` : "Sinflar"} izoh={IZOH[tur]} />
      {!data?.sinflar.length ? <Holat yuklanmoqda={isLoading} xato={(error as Error | null)?.message} bosh="Bu maktabda sinflar hali yo'q" /> : (
        <div className="space-y-2">
          {orinla(data.sinflar, tur).map((s) => (
            <Qator key={s.nom} orin={s.orin} nom={`${s.nom} sinf`} izoh={izohi(s)} qiymat={s[tur]} birlik="tanga" men={s.nom === sinfim} belgi="Sinfim"
              href={ochiladi ? `/reyting?tab=maktablar&maktab=${id}&sinf=${encodeURIComponent(s.nom)}` : undefined} />
          ))}
        </div>
      )}
    </section>
  );
}
