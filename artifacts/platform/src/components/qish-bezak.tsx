// Qish bezaklari: tepada chiroqli archa guirlandasi, sahifa ostida archazor
import { useSeason } from "@/lib/season";

const RASM = import.meta.env.BASE_URL + "imagine/qish/";

/** Chiroqlar sekin yonib-o'chadi: ikki rasm ustma-ust. ustida: telefonda alohida qator olmaydi, bosh sahifa surati ustida osilib turadi */
export function Guirlanda({ className = "", ustida = false }: { className?: string; ustida?: boolean }) {
  const { winter } = useSeason();
  if (!winter) return null;
  const fon = (n: number) => ({ backgroundImage: `url(${RASM}gir${n}.webp)`, backgroundSize: "auto 100%", backgroundPosition: "center" });
  return (
    <div aria-hidden className={`pointer-events-none relative z-10 -mb-4 h-[4.25rem] shrink-0 sm:h-20 print:hidden ${ustida ? "max-md:-mb-[4.25rem]" : ""} ${className}`}>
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
