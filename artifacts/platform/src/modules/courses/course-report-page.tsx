import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Sorov, Tanlov } from "@/components/forma";
import { Harflar, Karta, Royxat } from "@/components/royxat";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Download, RotateCcw, Search } from "lucide-react";
import { HolidayManager } from "@/modules/faceid/holiday-manager";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { csvSaqla } from "./csv";
import { CLASS_HEADS, ModulHisobot } from "./modul-hisobot";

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
  kurs_rol: string;
  kurs_nomi: string;
  urinish: number;
  eng_yuqori: number;
  sertifikat: boolean;
  sertifikat_sana: string | null;
}
interface Hisobot { jami: number; sertifikatli: number; sertifikatsiz: number; qatorlar: Qator[] }

const MAX_URINISH = 3;

const BOLIMLAR: ["modul" | "umumiy", string][] = [["modul", "Modullar"], ["umumiy", "Umumiy kurs"]];

export default function KursHisobotPage() {
  const { user } = useAuth();
  const [bolim, setBolim] = useState<"modul" | "umumiy">("modul");
  const sinfRahbari = CLASS_HEADS.includes(user?.role ?? "");
  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-12">
      <BolimSarlavha rasm="kurs" nom={sinfRahbari ? "Sinfim natijalari" : "Kurs hisoboti"} izoh="Kim sertifikat olgani va kim olmagani" />
      {!sinfRahbari && <Tanlov nom="Bo'lim" qiymat={bolim} tanla={(v) => setBolim(v)} variantlar={BOLIMLAR} />}
      {sinfRahbari || bolim === "modul" ? <ModulHisobot /> : <UmumiyHisobot />}
    </div>
  );
}

function UmumiyHisobot() {
  const { toast } = useToast();
  const [rol, setRol] = useState("");
  const [hisobot, setHisobot] = useState<Hisobot | null>(null);
  const [band, setBand] = useState(false);
  const [izla, setIzla] = useState("");
  const [holat, setHolat] = useState<"" | "bor" | "yoq">("");
  const [qayta, setQayta] = useState<Qator | null>(null);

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

  const qaytaRuxsat = async (q: Qator) => {
    setBand(true);
    try {
      await api("/kurs/qayta-ruxsat", { method: "POST", body: JSON.stringify({ login: q.login, kurs_rol: q.kurs_rol }) });
      toast({ title: "Test qaytadan ochildi" });
      await hisobotniYuklash();
    } catch (e) {
      xatolik(e instanceof Error ? e.message : "Xatolik");
    } finally {
      setBand(false);
    }
  };

  const csvYuklash = () => {
    if (!hisobot) return;
    const sarlavha = ["F.I.O.", "Sinf", "Kurs", "Urinishlar", "Eng yuqori ball", "Sertifikat", "Sertifikat sanasi"];
    csvSaqla("kurs-hisobot.csv", [sarlavha, ...hisobot.qatorlar.map((q) => [q.full_name, q.sinf, q.kurs_nomi, q.urinish, q.eng_yuqori, q.sertifikat ? "Ha" : "Yo'q", q.sertifikat_sana ?? ""])]);
  };

  const korinadi = (hisobot?.qatorlar ?? []).filter((q) => (holat === "" || q.sertifikat === (holat === "bor")) && q.full_name.toLowerCase().includes(izla.trim().toLowerCase()));
  const foiz = hisobot?.jami ? Math.round((hisobot.sertifikatli / hisobot.jami) * 100) : 0;

  return (
    <div className="space-y-4">
      {hisobot && (
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-sm text-muted-foreground">Sertifikat olgan</p>
          <p className="mt-1 text-3xl font-bold">{hisobot.sertifikatli} <span className="text-lg font-medium text-muted-foreground">/ {hisobot.jami}</span></p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${foiz}%` }} /></div>
        </div>
      )}

      <Select value={rol || "hamma"} onValueChange={(v) => setRol(v === "hamma" ? "" : v)}>
        <SelectTrigger className="h-11" aria-label="Kimlar"><SelectValue /></SelectTrigger>
        <SelectContent>{ROL_OPTIONS.map(([v, l]) => <SelectItem key={v} value={v || "hamma"}>{l}</SelectItem>)}</SelectContent>
      </Select>
      <div className="flex gap-2">
        <label className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="h-11 pl-9" placeholder="Ism bo'yicha izlash" aria-label="Ism bo'yicha izlash" value={izla} onChange={(e) => setIzla(e.target.value)} />
        </label>
        <Button variant="outline" className="h-11 shrink-0" onClick={csvYuklash} disabled={!hisobot}><Download className="h-4 w-4" /> Excel</Button>
      </div>
      <Tanlov nom="Sertifikat" qiymat={holat} tanla={(v) => setHolat(v)} variantlar={[["", "Hammasi"], ["bor", "Olgan"], ["yoq", "Olmagan"]]} />

      <Royxat rasm="kurs" yuklanmoqda={!hisobot} bosh={korinadi.length === 0 && "Hech kim topilmadi"}>
        {korinadi.map((q) => (
          <Karta key={`${q.kurs_rol}-${q.login}`} belgi={<Harflar ism={q.full_name} />}>
            <p className="break-words font-semibold leading-snug">{q.full_name}</p>
            <p className="text-sm text-muted-foreground">{[q.sinf, q.kurs_nomi].filter(Boolean).join(", ")}</p>
            <p className="mt-1 text-sm">
              {q.sertifikat ? <span className="font-medium text-emerald-600 dark:text-emerald-400">Sertifikat olgan, {q.sertifikat_sana}</span>
                : q.urinish ? `${q.urinish} marta urindi, eng yuqori ball ${q.eng_yuqori}` : <span className="text-muted-foreground">Hali topshirmagan</span>}
            </p>
            {!q.sertifikat && q.urinish >= MAX_URINISH && (
              <Button variant="outline" className="mt-2 h-11" disabled={band} onClick={() => setQayta(q)}><RotateCcw className="h-4 w-4" /> Qayta ochish</Button>
            )}
          </Karta>
        ))}
      </Royxat>

      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Bayram va tatil kunlari</h2>
        <HolidayManager />
      </section>
      <Sorov savol={qayta && "Test qayta ochilsinmi?"} matn={`${qayta?.full_name} testni yana ${MAX_URINISH} marta topshira oladi. Eski urinishlari o'chadi.`} tugma="Qayta ochish"
        yop={() => setQayta(null)} bajar={() => { if (qayta) void qaytaRuxsat(qayta); }} />
    </div>
  );
}
