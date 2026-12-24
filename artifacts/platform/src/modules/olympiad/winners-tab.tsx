import { useState, useEffect, useCallback } from "react";
import { Karta, Royxat } from "@/components/royxat";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { BOSQICHLAR, FANLAR, failToast } from "./olympiad-api";
import { BOSQICH_NOMI } from "./events-tab";
import { Ball, Filtr, Guruh, Nishon, Orin, Qidiruv } from "./qismlar";

interface GolibItem {
  id: string; student_name: string; sinf: string; maktab: string;
  ball: number; orin: number;
  event_nomi: string; event_fan: string; bosqich: string; yil: number;
}

export default function GoliblarTab() {
  const { toast } = useToast();
  const [goliblar, setGoliblar] = useState<GolibItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterFan, setFilterFan] = useState("");
  const [filterBosqich, setFilterBosqich] = useState("");
  const [filterYil, setFilterYil] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterFan) params.set("fan", filterFan);
      if (filterBosqich) params.set("bosqich", filterBosqich);
      if (filterYil) params.set("yil", filterYil);
      setGoliblar(await api<GolibItem[]>(`/olimpiada/goliblar?${params}`));
    } catch (e) { toast(failToast("Yuklab bo'lmadi", e)); }
    finally { setLoading(false); }
  }, [filterFan, filterBosqich, filterYil, toast]);

  useEffect(() => { void load(); }, [load]);

  const filtered = goliblar.filter(g =>
    !search || g.student_name.toLowerCase().includes(search.toLowerCase()) ||
    g.event_nomi.toLowerCase().includes(search.toLowerCase())
  );

  const top3 = filtered.filter(g => g.orin <= 3);
  const rest  = filtered.filter(g => g.orin > 3);

  const years = [...new Set(goliblar.map(g => g.yil))].sort((a,b) => b-a);

  const royxat = (items: GolibItem[]) => (
    <Royxat rasm="olimpiada" yuklanmoqda={false}>
      {items.map((g) => (
        <Karta key={g.id} belgi={<Orin orin={g.orin} />} menyu={<Ball ball={g.ball} />}>
          <p className="break-words font-bold leading-snug">{g.student_name}</p>
          <p className="text-sm text-muted-foreground">{[g.sinf, g.maktab].filter(Boolean).join(", ") || "—"}</p>
          <p className="mt-1 text-sm">{g.event_nomi}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5"><Nishon rang="kok">{g.event_fan}</Nishon><Nishon rang="kulrang">{g.yil}</Nishon></div>
        </Karta>
      ))}
    </Royxat>
  );

  return (
    <div className="space-y-5">
      <div className="space-y-2.5">
        <Qidiruv matn="Ism yoki tanlov nomi" qiymat={search} yoz={setSearch} />
        <div className="grid grid-cols-3 gap-2">
          <Filtr nom="Fan" qiymat={filterFan} tanla={setFilterFan} variantlar={FANLAR} />
          <Filtr nom="Bosqich" qiymat={filterBosqich} tanla={setFilterBosqich} variantlar={BOSQICHLAR.map((b) => [b, BOSQICH_NOMI[b] ?? b])} />
          <Filtr nom="Yil" qiymat={filterYil} tanla={setFilterYil} variantlar={years} />
        </div>
      </div>

      {loading || filtered.length === 0 ? (
        <Royxat rasm="olimpiada" yuklanmoqda={loading} bosh={search || filterFan || filterBosqich || filterYil ? "Bunday natija topilmadi" : "Olimpiada natijalari e'lon qilingach, g'oliblar shu yerda ko'rinadi"}>{null}</Royxat>
      ) : (
        <>
          {top3.length > 0 && <Guruh nom="Mukofot o'rinlari">{royxat(top3)}</Guruh>}
          {rest.length > 0 && <Guruh nom="Boshqa natijalar">{royxat(rest)}</Guruh>}
        </>
      )}
    </div>
  );
}
