// Bosh admin istalgan odamni hamma maktabdan topadi va sahifasini uning ko'zi bilan ochadi
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, Loader2, Search } from "lucide-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Harflar, Karta, Royxat } from "@/components/royxat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/face";
import { sahifasiniOch } from "@/lib/korish";
import { ROLE_LABELS } from "@/modules/announcements/support-umumiy";

interface Odam { id: string; ism: string; rol: string; sinf: string | null; maktab: string | null }

export default function FoydalanuvchilarPage() {
  const [matn, setMatn] = useState(() => new URLSearchParams(window.location.search).get("q") ?? "");
  const [q, setQ] = useState(matn.trim());
  const [band, setBand] = useState("");
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(matn.trim());
      window.history.replaceState(null, "", matn.trim() ? `?q=${encodeURIComponent(matn.trim())}` : window.location.pathname); // qaytganda natija joyida tursin
    }, 300);
    return () => clearTimeout(t);
  }, [matn]);
  const yetarli = q.replace(/\s/g, "").length >= 3;
  const { data, error, isFetching } = useQuery<Odam[], Error>({ queryKey: ["foydalanuvchilar", q], queryFn: () => api(`/admin/foydalanuvchilar?q=${encodeURIComponent(q)}`), enabled: yetarli, retry: false });
  const och = async (id: string) => { setBand(id); await sahifasiniOch({ id }); setBand(""); };

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-12">
      <BolimSarlavha rasm="oquvchi" nom="Foydalanuvchilar" izoh="Istalgan odamning sahifasini uning ko'zi bilan ko'rasiz" />
      <label className="relative block">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" className="h-12 pl-9 text-base" placeholder="Familiya yoki ism" aria-label="Familiya yoki ism" autoComplete="off" value={matn} onChange={(e) => setMatn(e.target.value)} />
      </label>
      {error ? <p role="alert" className="text-center text-destructive">{error.message}</p> : yetarli && (
        <Royxat rasm="oquvchi" yuklanmoqda={!data} bosh={data?.length === 0 && !isFetching && "Hech kim topilmadi"}>
          {data?.map((o) => (
            <Karta key={o.id} belgi={<Harflar ism={o.ism} />}
              menyu={<Button variant="outline" size="icon" className="h-11 w-11 shrink-0" aria-label={`${o.ism}: sahifasini ochish`} disabled={!!band} onClick={() => void och(o.id)}>{band === o.id ? <Loader2 className="h-5 w-5 animate-spin" /> : <Eye className="h-5 w-5" />}</Button>}>
              <p className="break-words font-semibold leading-snug" translate="no">{o.ism}</p>
              <p className="text-sm">{o.maktab}</p>
              <p className="text-sm text-muted-foreground">{o.sinf && <b className="mr-1.5 text-foreground">{o.sinf}</b>}<span>{ROLE_LABELS[o.rol] ?? o.rol}</span></p>
            </Karta>
          ))}
        </Royxat>
      )}
      {data?.length === 40 && <p className="text-center text-sm text-muted-foreground">Birinchi 40 kishi ko'rsatildi. Aniqroq yozing.</p>}
    </div>
  );
}
