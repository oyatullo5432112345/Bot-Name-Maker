// Kim qaysi modulni tugatgani va kim sertifikat olgani (hamma modul tugasa). Sinf rahbari faqat o'z sinfini ko'radi (server cheklaydi).
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tanlov } from "@/components/forma";
import { Harflar, Karta, Royxat } from "@/components/royxat";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { csvSaqla } from "./csv";
import { SertifikatOlgan } from "./sertifikat-oyna";

interface Qator { full_name: string; sinf: string; maktab: string | null; holat: Record<string, { bosqich: number; qulf: boolean }>; olgan: Record<string, { sana: string; ball: number; jami: number }>; sertifikat: string | null; kod: string | null }
interface Hisobot { rol: string; sinf: string | null; bosqichlar: number; modullar: { id: string; nom: string; olgan: number }[]; qatorlar: Qator[] }

const ROLLAR: [string, string][] = [["oquvchi", "O'quvchilar"], ["oqituvchi", "O'qituvchilar"], ["sinf_rahbari", "Sinf rahbarlari"], ["rahbariyat", "Rahbariyat"]];
export const SAHIFA = 60;
/** O'z sinfiga javobgarlar */
export const CLASS_HEADS = ["sinf_rahbari", "boshlangich_oqituvchi"];

/** Bosh admin hamma maktabni birga ko'rgandagina to'ladi */
export const maktabNomlari = (qatorlar: { maktab: string | null }[] = []) =>
  [...new Set(qatorlar.flatMap((q) => q.maktab ?? []))].sort((a, b) => a.localeCompare(b, "uz", { numeric: true }));

export function MaktabTanlash({ maktablar, qiymat, tanla }: { maktablar: string[]; qiymat: string; tanla: (m: string) => void }) {
  if (maktablar.length < 2) return null;
  return (
    <Select value={qiymat || "hamma"} onValueChange={(v) => tanla(v === "hamma" ? "" : v)}>
      <SelectTrigger className="h-11" aria-label="Maktab"><SelectValue /></SelectTrigger>
      <SelectContent><SelectItem value="hamma">Hamma maktablar</SelectItem>{maktablar.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
    </Select>
  );
}

export function ModulHisobot() {
  const { user } = useAuth();
  const sinfRahbari = CLASS_HEADS.includes(user?.role ?? "");
  const [rol, setRol] = useState("oquvchi");
  const [modul, setModul] = useState("");
  const [sinf, setSinf] = useState("");
  const [maktab, setMaktab] = useState("");
  const [holat, setHolat] = useState<"" | "bor" | "yoq">("");
  const [izla, setIzla] = useState("");
  const [soni, setSoni] = useState(SAHIFA);
  const { data: h, error, refetch } = useQuery<Hisobot, Error>({ queryKey: ["kurs-modul-hisobot", rol], queryFn: () => api<Hisobot>(`/kurs/modul-hisobot?rol=${rol}`), retry: false });

  useEffect(() => { setModul(""); setSinf(""); }, [rol]);
  useEffect(() => { setSinf(""); }, [maktab]);
  useEffect(() => { setSoni(SAHIFA); }, [rol, modul, sinf, maktab, holat, izla]);

  const maktablar = useMemo(() => maktabNomlari(h?.qatorlar), [h]);
  const sinflar = useMemo(() => [...new Set((h?.qatorlar ?? []).filter((q) => !maktab || q.maktab === maktab).map((q) => q.sinf).filter(Boolean))].sort((a, b) => a.localeCompare(b, "uz", { numeric: true })), [h, maktab]);
  const m = h?.modullar.find((x) => x.id === modul) ?? h?.modullar[0];
  const doira = (h?.qatorlar ?? []).filter((q) => (!sinf || q.sinf === sinf) && (!maktab || q.maktab === maktab));
  const olganlar = m ? doira.filter((q) => q.olgan[m.id]).length : 0;
  const korinadi = m ? doira.filter((q) => (!holat || Boolean(q.olgan[m.id]) === (holat === "bor")) && q.full_name.toLowerCase().includes(izla.trim().toLowerCase())) : [];
  const izoh = (q: Qator): string => {
    const o = m && q.olgan[m.id], x = m && q.holat[m.id];
    if (o) return `Tugatgan: ${o.sana}, natija ${o.ball}/${o.jami}`;
    if (x?.qulf) return "Testdan 3 marta o'tolmadi, 1 kunga yopilgan";
    return x?.bosqich ? `${x.bosqich}-bosqichgacha o'tgan` : "Hali boshlamagan";
  };

  if (error) return <div role="alert" className="space-y-3 rounded-2xl border bg-card p-5 text-center"><p>{error.message}</p><Button className="h-11" onClick={() => void refetch()}>Qayta yuklash</Button></div>;
  return (
    <div className="space-y-4">
      {!sinfRahbari && (
        <Select value={rol} onValueChange={setRol}>
          <SelectTrigger className="h-11" aria-label="Kimlar"><SelectValue /></SelectTrigger>
          <SelectContent>{ROLLAR.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
        </Select>
      )}

      {h && m && (
        <>
          <Select value={m.id} onValueChange={setModul}>
            <SelectTrigger className="h-auto min-h-11 text-left [&>span]:line-clamp-none [&>span]:whitespace-normal" aria-label="Modul"><SelectValue /></SelectTrigger>
            <SelectContent className="max-w-[calc(100vw-2rem)]">{h.modullar.map((x) => <SelectItem key={x.id} value={x.id}>{x.nom} ({x.olgan})</SelectItem>)}</SelectContent>
          </Select>
          <MaktabTanlash maktablar={maktablar} qiymat={maktab} tanla={setMaktab} />
          <section className="rounded-2xl border bg-card p-4 shadow-sm">
            <p className="text-sm text-muted-foreground">Modulni tugatgan{h.sinf || sinf ? `, ${h.sinf || sinf}` : ""}</p>
            <p className="mt-1 text-3xl font-extrabold tabular-nums">{olganlar} <span className="text-lg font-medium text-muted-foreground">/ {doira.length}</span></p>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${doira.length ? (olganlar / doira.length) * 100 : 0}%` }} /></div>
          </section>
          <div className="flex gap-2">
            <label className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="h-11 pl-9" placeholder="Ism bo'yicha izlash" aria-label="Ism bo'yicha izlash" value={izla} onChange={(e) => setIzla(e.target.value)} />
            </label>
            {!sinfRahbari && sinflar.length > 0 && (
              <Select value={sinf || "hamma"} onValueChange={(v) => setSinf(v === "hamma" ? "" : v)}>
                <SelectTrigger className="h-11 w-32 shrink-0" aria-label="Sinf"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="hamma">Sinflar</SelectItem>{sinflar.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            )}
          </div>
          <Tanlov nom="Modul holati" qiymat={holat} tanla={(v) => setHolat(v)} variantlar={[["", "Hammasi"], ["bor", "Tugatgan"], ["yoq", "Tugatmagan"]]} />
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{korinadi.length} kishi</p>
            <Button variant="outline" className="h-11" disabled={!korinadi.length}
              onClick={() => csvSaqla("modul-hisobot.csv", [["F.I.O.", ...(maktablar.length ? ["Maktab"] : []), "Sinf", "Modul", "Modul tugadi", "Holati", "Sertifikat"], ...korinadi.map((q) => [q.full_name, ...(maktablar.length ? [q.maktab ?? ""] : []), q.sinf, m.nom, q.olgan[m.id] ? "Ha" : "Yo'q", izoh(q), q.sertifikat ?? ""])])}>
              <Download className="h-4 w-4" /> Excel
            </Button>
          </div>
        </>
      )}

      <Royxat rasm="kurs" yuklanmoqda={!h} bosh={korinadi.length === 0 && "Hech kim topilmadi"}>
        {korinadi.slice(0, soni).map((q, i) => (
          <Karta key={`${q.sinf}-${q.full_name}-${i}`} belgi={<Harflar ism={q.full_name} />}>
            <p className="break-words font-semibold leading-snug">{q.full_name}</p>
            {q.maktab && <p className="text-sm">{q.maktab}</p>}
            <p className="text-sm text-muted-foreground">{q.sinf && <b className="mr-1.5 text-foreground">{q.sinf}</b>}{izoh(q)}</p>
            {q.sertifikat && q.kod && <SertifikatOlgan kod={q.kod} sana={q.sertifikat} egasi={q.full_name} />}
          </Karta>
        ))}
      </Royxat>
      {korinadi.length > soni && <Button variant="outline" className="h-11 w-full" onClick={() => setSoni(soni + SAHIFA)}>Yana ko'rsatish ({korinadi.length - soni})</Button>}
    </div>
  );
}
