// Bosh admin maktab ichiga kirganda bosh sahifadagi surat burchagida turadi: shu maktab suratini qo'yish
import { useState } from "react";
import { Camera } from "lucide-react";
import { useLavhalar } from "@/lib/maktab-surati";
import { currentViewMaktab } from "@/lib/view-school";
import { SuratOynasi } from "@/modules/admin/surat-oynasi";

export function SuratTugma() {
  const id = Number(currentViewMaktab());
  const { data } = useLavhalar();
  const [ochiq, setOchiq] = useState(false);
  if (!id) return null;
  return (
    <>
      <button type="button" onClick={() => setOchiq(true)} aria-label="Maktab suratini qo'yish" title="Maktab suratini qo'yish"
        className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full bg-[#0f2a66]/85 text-white shadow-lg ring-1 ring-white/30 transition hover:bg-[#0f2a66] active:scale-95">
        <Camera className="h-5 w-5" />
      </button>
      {ochiq && <SuratOynasi school={{ id, nom: data?.find((m) => m.id === id)?.nom ?? `${id}-maktab` }} onClose={() => setOchiq(false)} />}
    </>
  );
}
