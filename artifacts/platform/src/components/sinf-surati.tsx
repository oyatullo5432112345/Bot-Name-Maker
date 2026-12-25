// Sinf kartasi: surat ustida sinf nomi. Rahbariyat va sinf rahbari burchakdagi tugma bilan surat qo'yadi.
import { useState, type ReactNode } from "react";
import { Camera } from "lucide-react";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { SuratTanlash } from "@/components/surat-tanlash";
import { useRasmAmal, useRasmlar } from "@/lib/rasmlar";
import { useAuth } from "@/lib/use-auth";

export function SinfSuratiOynasi({ sinf, onClose }: { sinf: { id: string; nom: string }; onClose: () => void }) {
  const hozirgi = useRasmlar().sinf(sinf.id);
  const { saqla, ochir } = useRasmAmal(`sinf/${sinf.id}`);
  return (
    <SuratTanlash nom={`${sinf.nom} sinf surati`} izoh="Sinf sahifasida, o'quvchilar va sinf rahbarining bosh sahifasida ko'rinadi." maslahat="Suratni surib, hamma sig'adigan qilib joylang."
      hozirgi={hozirgi} bosh={<img src={bolimRasmi("sinflar")} alt="" className="h-28" />}
      en={960} boy={540} eng={240_000} saqla={saqla} olibTashla={!!hozirgi && { matn: "O'rniga sinf stikeri turadi.", bajar: ochir }} onClose={onClose} />
  );
}

export function SinfSurati({ sinf, sarlavha, izoh, bosh }: { sinf: { id: string; nom: string }; sarlavha: ReactNode; izoh?: ReactNode; /** Sahifaning asosiy sarlavhasi (h1) */ bosh?: boolean }) {
  const { user } = useAuth();
  const surat = useRasmlar().sinf(sinf.id);
  const [ochiq, setOchiq] = useState(false);
  const qoyaOladi = ["admin", "director", "zam_direktor", "zavuch"].includes(user?.role ?? "") || (user?.role !== "student" && user?.class_id === sinf.id);
  const H = bosh ? "h1" : "h2";
  return (
    <section className={`relative isolate flex flex-col justify-end overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#1b9a63,#0b4a5a)] p-4 text-white shadow-lg shadow-blue-950/20 sm:p-6 ${surat ? "aspect-video max-h-80 w-full" : "min-h-36"}`}>
      {surat ? (
        <>
          <img src={surat} alt={`${sinf.nom} sinf surati`} className="absolute inset-0 -z-10 h-full w-full object-cover" />
          <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-gradient-to-t from-[#06172f]/90 to-transparent" />
        </>
      ) : <img src={bolimRasmi("sinflar")} alt="" className="absolute bottom-2 right-3 -z-10 h-28 w-28 object-contain drop-shadow-xl sm:right-8 sm:h-28 sm:w-28" />}
      <H className={`break-words text-2xl font-extrabold leading-tight [text-shadow:0_1px_8px_rgba(6,23,47,.7)] sm:text-3xl ${surat ? "" : "pr-28"}`}>{sarlavha}</H>
      {izoh && <p className={`mt-1 text-sm font-medium text-white/95 [text-shadow:0_1px_6px_rgba(6,23,47,.8)] ${surat ? "" : "pr-28"}`}>{izoh}</p>}
      {qoyaOladi && (
        <button type="button" onClick={() => setOchiq(true)} aria-label="Sinf suratini qo'yish"
          className={`flex min-h-11 items-center gap-2 rounded-full bg-white text-sm font-bold text-[#0b4a5a] shadow-md transition active:scale-95 ${surat ? "absolute right-3 top-3 w-11 justify-center" : "mt-3 self-start px-4"}`}>
          <Camera className="h-5 w-5" />{!surat && "Sinf suratini qo'yish"}
        </button>
      )}
      {ochiq && <SinfSuratiOynasi sinf={sinf} onClose={() => setOchiq(false)} />}
    </section>
  );
}
