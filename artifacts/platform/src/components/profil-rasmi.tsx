// O'z profil surati: bosilganda surat qo'yish oynasi ochiladi
import { useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { SuratTanlash } from "@/components/surat-tanlash";
import { RamkaRasmi, frameStyle, type Look } from "@/modules/games/player-look";
import { useRasmAmal, useRasmlar } from "@/lib/rasmlar";
import { useAuth } from "@/lib/use-auth";

const bosHarf = (ism?: string | null) => ism?.trim()[0]?.toUpperCase() ?? "U";

export function ProfilRasmi({ className, style, belgi = true, bosilganda }: { className: string; style?: CSSProperties; /** Burchakdagi kamera belgisi */ belgi?: boolean; /** Berilsa surat oynasi emas, shu ish bajariladi */ bosilganda?: () => void }) {
  const { user } = useAuth();
  const { men } = useRasmlar();
  // Do'kondan olingan ramka: layout.tsx yuklagan tanga ma'lumotidan olinadi, alohida so'rov ketmaydi
  const ramka = useQuery<{ look?: Look } | null>({ queryKey: ["tanga-layout"], queryFn: () => null, enabled: false }).data?.look?.frame;
  const [ochiq, setOchiq] = useState(false);
  if (!user) return null;
  if (user.role === "tuman_rahbari" && !bosilganda) return <span className={`flex shrink-0 items-center justify-center font-bold ${className}`} style={style}>{bosHarf(user.full_name)}</span>;
  return (
    <>
      <button type="button" onClick={bosilganda ?? (() => setOchiq(true))} aria-label={bosilganda ? "Mening hisobim" : "Profil suratini qo'yish"} title={bosilganda ? "Mening hisobim" : "Profil suratini qo'yish"}
        className={`relative flex shrink-0 items-center justify-center font-bold transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${className}`} style={{ ...style, ...frameStyle(ramka) }}>
        {men ? <img src={men} alt="" className="h-full w-full rounded-[inherit] object-cover" /> : bosHarf(user.full_name)}
        <RamkaRasmi frame={ramka} />
        {belgi && <span className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full bg-white text-[#1c4ba8] shadow-md"><Camera className="h-3.5 w-3.5" /></span>}
      </button>
      {ochiq && <ProfilOynasi hozirgi={men} ism={user.full_name} onClose={() => setOchiq(false)} />}
    </>
  );
}

function ProfilOynasi({ hozirgi, ism, onClose }: { hozirgi?: string; ism?: string | null; onClose: () => void }) {
  const { saqla, ochir } = useRasmAmal("men");
  return (
    <SuratTanlash nom="Profil surati" izoh="O'z suratingizni yoki yoqtirgan rasmingizni qo'ying. Uni faqat maktabingizdagilar ko'radi." maslahat="Suratni surib, o'rtaga keltiring."
      hozirgi={hozirgi} bosh={<span className="text-7xl font-extrabold text-[#1c4ba8]">{bosHarf(ism)}</span>}
      en={320} boy={320} eng={78_000} doira saqla={saqla} olibTashla={!!hozirgi && { matn: "O'rniga ismingizning bosh harfi turadi.", bajar: ochir }} onClose={onClose} />
  );
}
