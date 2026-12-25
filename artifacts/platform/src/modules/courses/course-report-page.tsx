// Kurs hisoboti: modullar bo'yicha va sertifikat bo'yicha
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Tanlov } from "@/components/forma";
import { Harflar, Karta, Royxat } from "@/components/royxat";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Download, Search } from "lucide-react";
import { HolidayManager } from "@/modules/faceid/holiday-manager";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { csvSaqla } from "./csv";
import { SertifikatOlgan } from "./sertifikat-oyna";
import { CLASS_HEADS, MaktabTanlash, maktabNomlari, ModulHisobot, SAHIFA } from "./modul-hisobot";

const ROL_OPTIONS: [string, string][] = [
  ["", "Barchasi"],
  ["oquvchi", "O'quvchilar"],
  ["oqituvchi", "O'qituvchilar"],
  ["sinf_rahbari", "Sinf rahbarlari"],
  ["rahbariyat", "Rahbariyat (MMTB, direktor, zavuch)"],
];

interface Qator {
  login: string;
  full_name: string;
  sinf: string;
  maktab: string | null;
  kurs_rol: string;
  kurs_nomi: string;
  jami: number;
  tugagan: number;
  sertifikat: boolean;
  sertifikat_sana: string | null;
  kod: string | null;
}
interface Hisobot { qatorlar: Qator[] }

const BOLIMLAR: ["modul" | "sertifikat", string][] = [["modul", "Modullar"], ["sertifikat", "Sertifikat"]];

export default function KursHisobotPage() {
  const { user } = useAuth();
  const [bolim, setBolim] = useState<"modul" | "sertifikat">("modul");
  const sinfRahbari = CLASS_HEADS.includes(user?.role ?? "");
  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-12">
      <BolimSarlavha rasm="kurs" nom={sinfRahbari ? "Sinfim natijalari" : "Kurs hisoboti"} izoh="Kim sertifikat olgani va kim olmagani" />
      {!sinfRahbari && <Tanlov nom="Bo'lim" qiymat={bolim} tanla={(v) => setBolim(v)} variantlar={BOLIMLAR} />}
      {sinfRahbari || bolim === "modul" ? <ModulHisobot /> : <SertifikatHisoboti />}
    </div>
  );
}

function SertifikatHisoboti() {
  const { toast } = useToast();
  const [rol, setRol] = useState("");
  const [hisobot, setHisobot] = useState<Hisobot | null>(null);
  const [izla, setIzla] = useState("");
  const [maktab, setMaktab] = useState("");
  const [soni, setSoni] = useState(SAHIFA);
  const [holat, setHolat] = useState<"" | "bor" | "yoq">("");

  const xatolik = (matn: string) => toast({ variant: "destructive", title: "Xatolik", description: matn });

  const hisobotniYuklash = async () => {
    try {
      const q = rol ? `?rol=${encodeURIComponent(rol)}` : "";
      setHisobot(await api<Hisobot>(`/kurs/hisobot${q}`));
    } catch (e) {
      xatolik(e instanceof Error ? e.message : "Xatolik");
    }
  };

  useEffect(() => {
    void hisobotniYuklash();
  }, [rol]);
  useEffect(() => { setSoni(SAHIFA); }, [rol, maktab, izla, holat]);

  const maktablar = maktabNomlari(hisobot?.qatorlar);
  const doira = (hisobot?.qatorlar ?? []).filter((q) => !maktab || q.maktab === maktab);
  const sertifikatli = doira.filter((q) => q.sertifikat).length;

  const csvYuklash = () => {
    if (!hisobot) return;
    const sarlavha = ["F.I.O.", ...(maktablar.length ? ["Maktab"] : []), "Sinf", "Kurs", "Tugatgan modullari", "Jami modul", "Sertifikat", "Sertifikat sanasi"];
    csvSaqla("kurs-hisobot.csv", [sarlavha, ...doira.map((q) => [q.full_name, ...(maktablar.length ? [q.maktab ?? ""] : []), q.sinf, q.kurs_nomi, q.tugagan, q.jami, q.sertifikat ? "Ha" : "Yo'q", q.sertifikat_sana ?? ""])]);
  };

  const korinadi = doira.filter((q) => (holat === "" || q.sertifikat === (holat === "bor")) && q.full_name.toLowerCase().includes(izla.trim().toLowerCase()));
  const foiz = doira.length ? Math.round((sertifikatli / doira.length) * 100) : 0;

  return (
    <div className="space-y-4">
      {hisobot && (
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Sertifikat olgan</p>
          <p className="mt-1 text-3xl font-bold">{sertifikatli} <span className="text-lg font-medium text-muted-foreground">/ {doira.length}</span></p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${foiz}%` }} /></div>
        </div>
      )}

      <Select value={rol || "hamma"} onValueChange={(v) => setRol(v === "hamma" ? "" : v)}>
        <SelectTrigger className="h-11" aria-label="Kimlar"><SelectValue /></SelectTrigger>
        <SelectContent>{ROL_OPTIONS.map(([v, l]) => <SelectItem key={v} value={v || "hamma"}>{l}</SelectItem>)}</SelectContent>
      </Select>
      <MaktabTanlash maktablar={maktablar} qiymat={maktab} tanla={setMaktab} />
      <div className="flex gap-2">
        <label className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="h-11 pl-9" placeholder="Ism bo'yicha izlash" aria-label="Ism bo'yicha izlash" value={izla} onChange={(e) => setIzla(e.target.value)} />
        </label>
        <Button variant="outline" className="h-11 shrink-0" onClick={csvYuklash} disabled={!hisobot}><Download className="h-4 w-4" /> Excel</Button>
      </div>
      <Tanlov nom="Sertifikat" qiymat={holat} tanla={(v) => setHolat(v)} variantlar={[["", "Hammasi"], ["bor", "Olgan"], ["yoq", "Olmagan"]]} />

      <Royxat rasm="kurs" yuklanmoqda={!hisobot} bosh={korinadi.length === 0 && "Hech kim topilmadi"}>
        {korinadi.slice(0, soni).map((q) => (
          <Karta key={`${q.kurs_rol}-${q.login}`} belgi={<Harflar ism={q.full_name} />}>
            <p className="break-words font-semibold leading-snug">{q.full_name}</p>
            {q.maktab && <p className="text-sm">{q.maktab}</p>}
            <p className="text-sm text-muted-foreground">{[q.sinf, q.kurs_nomi].filter(Boolean).join(", ")}</p>
            {q.sertifikat && q.kod ? <SertifikatOlgan kod={q.kod} sana={q.sertifikat_sana ?? ""} egasi={q.full_name} />
              : <p className="mt-1 text-sm">{q.tugagan ? `${q.jami} moduldan ${q.tugagan} tasini tugatgan` : <span className="text-muted-foreground">Hali modul tugatmagan</span>}</p>}
          </Karta>
        ))}
      </Royxat>
      {korinadi.length > soni && <Button variant="outline" className="h-11 w-full" onClick={() => setSoni(soni + SAHIFA)}>Yana ko'rsatish ({korinadi.length - soni})</Button>}

      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Bayram va tatil kunlari</h2>
        <HolidayManager />
      </section>
    </div>
  );
}
