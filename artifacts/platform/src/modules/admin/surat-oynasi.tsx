// Maktab suratini qo'yish (faqat bosh admin)
import { useQueryClient } from "@tanstack/react-query";
import { SuratTanlash } from "@/components/surat-tanlash";
import { api } from "@/lib/face";
import { LAVHA_KALIT, maktabSurati, useLavhalar } from "@/lib/maktab-surati";

export function SuratOynasi({ school, onClose }: { school: { id: number; nom: string }; onClose: () => void }) {
  const qc = useQueryClient();
  const versiya = useLavhalar().data?.find((m) => m.id === school.id)?.rasm;
  const yol = `/maktablar/${school.id}/rasm`;
  const ish = async (init: RequestInit) => { await api(yol, init); await qc.invalidateQueries({ queryKey: LAVHA_KALIT }); };
  return (
    <SuratTanlash nom={`${school.nom}: surati`} izoh="Kirish sahifasida va shu maktabning bosh sahifasida ko'rinadi." maslahat="Suratni surib, maktab nomini o'rtaga keltiring."
      hozirgi={maktabSurati(school.id, versiya)} bosh={<img src={`${import.meta.env.BASE_URL}imagine/stiker-maktab.webp`} alt="" className="h-28" />}
      en={1280} boy={720} eng={1_400_000}
      saqla={(rasm) => ish({ method: "PUT", body: JSON.stringify({ rasm }) })}
      olibTashla={!!versiya && { matn: school.id === 3 ? "O'rniga saytdagi dastlabki surat turadi." : "O'rniga maktab stikeri turadi.", bajar: () => ish({ method: "DELETE" }) }}
      onClose={onClose} />
  );
}
