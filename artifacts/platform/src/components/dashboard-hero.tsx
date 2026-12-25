// Bosh sahifaning yuqorisi: salomlashuv, maktab va qishda Yangi yilgacha vaqt. Telefonda ekranning chetidan chetigacha turadi.
import { useEffect, useState, type ReactNode } from "react";
import { Snowflake } from "lucide-react";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { ProfilRasmi } from "@/components/profil-rasmi";
import { useMaktabimSurati } from "@/lib/maktab-surati";
import { useAuth } from "@/lib/use-auth";
import { useSeason } from "@/lib/season";
import { uzDayText } from "@/lib/uz-date";

function yangiYilgacha() {
  const now = new Date();
  const ms = Math.max(0, new Date(now.getFullYear() + 1, 0, 1).getTime() - now.getTime());
  return [Math.floor(ms / 86_400_000), Math.floor(ms / 3_600_000) % 24, Math.floor(ms / 60_000) % 60, Math.floor(ms / 1000) % 60] as const;
}

function OrqaSanoq() {
  const [vaqt, setVaqt] = useState(yangiYilgacha);
  useEffect(() => {
    const t = setInterval(() => setVaqt(yangiYilgacha()), 1000);
    return () => clearInterval(t);
  }, []);
  if (vaqt[0] > 61) return null; // Bayramgacha uzoq bo'lsa sanalmaydi
  const [kun, ...soat] = vaqt;
  return (
    <p className="mt-3 flex items-center gap-2 self-start rounded-full bg-white/15 py-1 pl-1.5 pr-3.5 text-[13px] font-medium text-blue-50 ring-1 ring-white/20">
      <img src={bolimRasmi("sovga")} alt="" width={28} height={28} className="h-7 w-7 object-contain" />
      Yangi yilgacha
      <b className="whitespace-nowrap text-sm font-extrabold tabular-nums text-amber-300">{kun > 0 && `${kun} kun `}{soat.map((n) => String(n).padStart(2, "0")).join(":")}</b>
    </p>
  );
}

export interface DashboardHeroProps {
  greeting: string;
  /** Yuqori burchakdagi qo'shimcha tugma (admin maktab ichida turganda: surat qo'yish) */
  burchak?: ReactNode;
  /** Sana yonida: sinf */
  badge?: string | null;
}

export function DashboardHero({ greeting, badge, burchak }: DashboardHeroProps) {
  const { winter, setWinter } = useSeason();
  const { user } = useAuth();
  const maktab = useMaktabimSurati();
  const surat = user?.role === "tuman_rahbari" ? null : maktab; // unda bitta maktab yo'q
  const foto = surat && !surat.stiker;

  return (
    <section className="relative isolate -mx-4 -mt-4 overflow-hidden rounded-b-[2rem] bg-[linear-gradient(175deg,#0a1a47,#173a86_55%,#4d80cf)] text-white shadow-xl shadow-blue-950/30 md:mx-0 md:mt-0 md:rounded-3xl">
      {foto && <img src={surat.src} alt="" className={`absolute right-0 ${winter ? "top-[3.75rem] md:top-0" : "top-0"} -z-20 h-48 w-full object-cover object-top [mask-image:linear-gradient(#000_60%,transparent)] md:h-full md:w-3/5 md:[mask-image:linear-gradient(90deg,transparent,#000_35%)]`} />}
      {foto && <div aria-hidden className="absolute inset-0 -z-20 hidden md:block md:bg-[linear-gradient(90deg,#0f2966_40%,rgba(15,41,102,.35)_60%,transparent_80%)]" />}

      <div className={`flex flex-col px-5 pb-5 sm:px-6 md:min-h-44 md:max-w-[56%] md:justify-center md:py-5 ${foto ? (winter ? "pt-52" : "pt-36") : winter ? "pt-[4.75rem]" : "pt-5"}`}>
        <div className="flex items-center gap-4">
        <ProfilRasmi className="h-16 w-16 rounded-full border-[3px] border-white/80 bg-[#2b77e0] text-2xl text-white shadow-lg" />
        <div className="min-w-0 flex-1">
        <p className="pr-9 text-sm font-medium text-blue-100 [text-shadow:0_1px_6px_#0a1a47]">{uzDayText()}{badge && <span className="whitespace-nowrap"> · {badge}</span>}</p>
        <h1 className="mt-1 break-words pr-9 text-xl font-extrabold leading-[1.15] [text-shadow:0_2px_10px_#0a1a47] min-[360px]:text-[1.4rem] min-[400px]:text-2xl md:pr-0">{greeting}</h1>
        </div>
        </div>
        {winter && <OrqaSanoq />}
      </div>

      {/* Suratdagi maktab nomini yopmasin: surat bo'lsa tugmalar pastroqda */}
      <div className={`absolute right-2 flex gap-1.5 ${foto ? `${winter ? "top-[12.25rem]" : "top-[8.25rem]"} md:bottom-2 md:top-auto` : winter ? "top-[4.25rem] md:top-2" : "top-2"}`}>
        {burchak}
        <button type="button" aria-pressed={winter} onClick={() => setWinter(!winter)} title={winter ? "Qishki bezakni o'chirish" : "Qishki bezakni yoqish"} aria-label="Qishki bezak"
          className={`grid h-11 w-11 place-items-center rounded-full ring-1 ring-white/30 transition active:scale-95 ${winter ? "bg-white text-[#1c4ba8]" : "bg-[#0f2a66]/85 text-white"}`}>
          <Snowflake className="h-5 w-5" />
        </button>
      </div>

      {surat?.stiker && <img src={surat.src} alt="" className="absolute bottom-4 right-16 -z-10 hidden h-36 w-auto md:block" />}
    </section>
  );
}
