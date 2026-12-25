// Qish bezaklari: tepada chiroqli archa guirlandasi, sahifa ostida archazor
import { useSeason } from "@/lib/season";

const RASM = import.meta.env.BASE_URL + "imagine/qish/";

/** Chiroqlar navbat bilan yonadi: ikki rasm ustma-ust, bittasi miltillaydi */
export function Guirlanda({ className = "" }: { className?: string }) {
  const { winter } = useSeason();
  if (!winter) return null;
  const fon = (n: number) => ({ backgroundImage: `url(${RASM}gir${n}.webp)`, backgroundSize: "auto 100%" });
  return (
    <div aria-hidden className={`pointer-events-none relative h-11 shrink-0 sm:h-14 print:hidden ${className}`}>
      <div className="absolute inset-0 bg-repeat-x" style={fon(0)} />
      <div className="winter-bulb absolute inset-0 bg-repeat-x" style={fon(1)} />
    </div>
  );
}

// Bosh sahifada yo'q, o'yin, test va suhbat paytida ham chalg'itmaydi
const YOQ = /^\/(dashboard$|intellektual\/|oyin|monitoring\/(?!admin|analytics)|games\/|sayohat\/(?!admin)|chat|qollanmalar)/;

export function Archazor({ path }: { path: string }) {
  const { winter } = useSeason();
  if (!winter || YOQ.test(path)) return null;
  return (
    <img aria-hidden src={RASM + "manzara.webp"} alt="" width={1100} height={520} loading="lazy"
      className="pointer-events-none mx-auto mt-10 h-auto w-full max-w-3xl print:hidden [mask-image:linear-gradient(#000_80%,transparent)]" />
  );
}
