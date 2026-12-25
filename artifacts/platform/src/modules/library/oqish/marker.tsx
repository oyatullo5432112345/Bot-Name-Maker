// Rangli marker: satrni bosib yoki surib bo'yash, "shu yerda to'xtadim" belgisi
import { useEffect, useState } from "react";
import type { Belgi } from "../library-shared";
import type { Kitob, Satr } from "./pdf";
import type { Rang } from "./varaq";

export const TOXTADIM = 3;
export const RANGLAR = [
  { nom: "Sariq", rang: "#facc15" }, { nom: "Yashil", rang: "#4ade80" }, { nom: "Ko'k", rang: "#60a5fa" }, { nom: "Shu yerda to'xtadim", rang: "#fb7185" },
] as const;
const ustma = (a: { t: number; p: number }, b: { t: number; p: number }) => a.t < b.p && b.t < a.p;

/** Bo'yalgan oraliqqa tushgan satrlar. Rasm holidagi sahifada satr yo'q: oddiy tasma chiziladi */
export function oraliqSatri(satr: Satr[], a: number, b: number): Satr[] {
  const t = Math.min(a, b), p = Math.max(a, b);
  const ichida = satr.filter((q) => { const m = (q.t + q.p) / 2; return m >= t && m <= p; });
  if (ichida.length || !satr.length) return ichida.length ? ichida : [{ matn: "", t: Math.max(0, t - 0.012), p: Math.min(1, p + 0.012), x1: 0.08, x2: 0.92 }];
  const o = (a + b) / 2, eng = satr.reduce((x, y) => (Math.abs((y.t + y.p) / 2 - o) < Math.abs((x.t + x.p) / 2 - o) ? y : x));
  return Math.abs((eng.t + eng.p) / 2 - o) < 0.05 ? [eng] : [];
}

/** Sahifadagi belgilarga yangisini qo'shadi. Bir joyni qayta bossa, belgi o'chadi */
export function qoy(hammasi: Belgi[], s: number, satrlar: Satr[], r: number, surildi: boolean): Belgi[] {
  if (!satrlar.length) return hammasi;
  const t = Math.min(...satrlar.map((q) => q.t)), p = Math.max(...satrlar.map((q) => q.p)), kichik = { t: t + 0.004, p: p - 0.004 };
  const bor = hammasi.find((b) => b.s === s && ustma(b, kichik) && (r === TOXTADIM) === (b.r === TOXTADIM));
  if (bor && !surildi) return hammasi.filter((b) => b !== bor);
  const qolgan = hammasi.filter((b) => (r === TOXTADIM ? b.r !== TOXTADIM : b.r === TOXTADIM || b.s !== s || b.t < t - 0.004 || b.p > p + 0.004));
  const yaxlit = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 1e4) / 1e4;
  return [...qolgan, { s, t: yaxlit(t), p: yaxlit(p), r, m: satrlar.map((q) => q.matn).join(" ").slice(0, 80) }].sort((a, b) => a.s - b.s || a.t - b.t).slice(-200);
}

/** Sahifa ustidagi rangli izlar */
export function Izlar({ kitob, n, belgilar, rang }: { kitob: Kitob; n: number; belgilar: Belgi[]; rang: Rang }) {
  const [satr, setSatr] = useState<Satr[] | null>(null);
  const kerak = belgilar.length > 0;
  useEffect(() => { let f = true; if (kerak) kitob.satr(n).then((x) => f && setSatr(x), () => f && setSatr([])); return () => { f = false; }; }, [kitob, n, kerak]);
  if (!satr) return null;
  return (
    <div className="pointer-events-none absolute inset-0" style={{ mixBlendMode: rang === "tun" ? "screen" : "multiply", opacity: rang === "tun" ? 0.45 : 0.62 }}>
      {belgilar.flatMap((b, i) => {
        const ichida = satr.filter((q) => (q.t + q.p) / 2 > b.t && (q.t + q.p) / 2 < b.p);
        return (ichida.length ? ichida : [{ t: b.t, p: b.p, x1: 0.08, x2: 0.92 }]).map((q, k) => (
          <span key={`${i}-${k}`} className="absolute rounded-[3px]" style={{ left: `${(q.x1 - 0.008) * 100}%`, width: `${(q.x2 - q.x1 + 0.016) * 100}%`, top: `${q.t * 100}%`, height: `${(q.p - q.t) * 100}%`, background: RANGLAR[b.r]!.rang }} />
        ));
      })}
      {belgilar.filter((b) => b.r === TOXTADIM).map((b) => <span key="t" className="absolute right-0 h-6 w-7" style={{ top: `calc(${((b.t + b.p) / 2) * 100}% - 12px)`, background: "#e11d48", clipPath: "polygon(100% 0,0 0,35% 50%,0 100%,100% 100%)" }} />)}
    </div>
  );
}
