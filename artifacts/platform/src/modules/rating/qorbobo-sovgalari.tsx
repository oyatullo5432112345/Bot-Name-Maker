// Sovg'alar bo'limi: Qorbobo tashlagan, hali ochilmagan qutilar va ochilganlar to'plami
import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { SovgaOynasi, type Ochilgan } from "@/components/sovga-oynasi";
import { ICHIDA, ochilishVaqti, ochsaBoladi, sovgaOch, useSovgalar } from "@/lib/qorbobo-sovga";
import { useAuth } from "@/lib/use-auth";

const RASM = import.meta.env.BASE_URL + "imagine/";

export function QorboboSovgalari() {
  const { user } = useAuth();
  const login = user?.login ?? "";
  const { yopiq, ochilgan } = useSovgalar(login);
  const [oyna, setOyna] = useState<Ochilgan | null>(null);
  const [ochiq, setOchiq] = useState(ochsaBoladi);
  // Sahifa ochiq turganda vaqt kelsa, qulf o'zi ochiladi
  useEffect(() => {
    if (ochiq) return;
    const t = setInterval(() => setOchiq(ochsaBoladi()), 1000);
    return () => clearInterval(t);
  }, [ochiq]);
  const topilgan = ICHIDA.filter((_, i) => ochilgan[i]).length;

  return (
    <section aria-labelledby="qorbobo-nom" className="rounded-3xl border border-white/10 bg-[#0d1834]/75 p-4 backdrop-blur-md sm:p-6">
      <div className="flex items-center gap-3">
        <img src={`${RASM}qorbobo.webp`} alt="" className="h-14 w-14 shrink-0 object-contain" />
        <div className="min-w-0">
          <h3 id="qorbobo-nom" className="text-lg font-bold leading-tight">Qorbobo sovg'alari</h3>
          <p className="text-sm text-slate-300">
            {!yopiq.length ? "Qorbobo Bosh sahifada kuniga 3 ta sovg'a tashlaydi: birinchi kirganingizda 1 ta, keyingisida 2 ta. Ular shu yerga tushadi."
              : ochiq ? `${yopiq.length} ta sovg'a ochilishini kutyapti. Birini bosing.` : `${yopiq.length} ta sovg'a saqlanyapti.`}
          </p>
        </div>
      </div>
      {!ochiq && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-sky-500/15 px-3 py-2.5 text-sm font-semibold text-sky-100">
          <Lock className="h-4 w-4 shrink-0" /> 1-dekabr {ochilishVaqti().getFullYear()}, soat 10:00 da ochiladi
        </p>
      )}
      {yopiq.length > 0 && (
        <ul className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6">
          {yopiq.map((s, i) => (
            <li key={s.id}>
              <button type="button" disabled={!ochiq} aria-label={`${i + 1}-sovg'ani ochish`}
                onClick={() => setOyna({ rang: s.rang, nima: sovgaOch(login, s.id) })}
                className="grid aspect-square w-full place-items-center rounded-2xl bg-white/5 p-1.5 transition active:scale-95 enabled:hover:bg-white/10 disabled:opacity-55">
                <img src={`${RASM}qish/sovga${s.rang}.webp`} alt="" className="h-full w-full object-contain" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {topilgan > 0 && (
        <>
          <h4 className="mt-5 text-sm font-bold text-slate-200">Ochilganlar: {topilgan} / {ICHIDA.length} xil</h4>
          <ul className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
            {ICHIDA.map(([rasm, nom], i) => ochilgan[i] ? (
              <li key={nom} className="relative flex min-w-0 flex-col items-center rounded-2xl bg-white/5 px-1 pb-2 pt-1.5 text-center">
                <img src={`${RASM}${rasm}.webp`} alt="" className="h-14 w-14 rounded-xl object-cover" />
                <span className="mt-1 text-xs leading-tight text-slate-200">{nom}</span>
                {ochilgan[i]! > 1 && <b className="absolute right-1 top-1 rounded-full bg-amber-400 px-1.5 text-xs text-slate-950">×{ochilgan[i]}</b>}
              </li>
            ) : null)}
          </ul>
        </>
      )}
      <SovgaOynasi ochilgan={oyna} yop={() => setOyna(null)} />
    </section>
  );
}
