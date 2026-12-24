import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Download, RotateCcw } from "lucide-react";
import { HolidayManager } from "@/modules/faceid/holiday-manager";
import { api } from "@/lib/face";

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

export default function KursHisobotPage() {
  const { toast } = useToast();
  const [rol, setRol] = useState("");
  const [hisobot, setHisobot] = useState<Hisobot | null>(null);
  const [band, setBand] = useState(false);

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
    if (!window.confirm(`${q.full_name} testni yana ${MAX_URINISH} marta topshira oladi. Eski urinishlari o'chadi. Davom etamizmi?`)) return;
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
    const satrlar = hisobot.qatorlar.map((q) =>
      [q.full_name, q.sinf, q.kurs_nomi, q.urinish, q.eng_yuqori, q.sertifikat ? "Ha" : "Yo'q", q.sertifikat_sana ?? ""]
        .map((x) => `"${String(x).replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = "\uFEFF" + [sarlavha.join(","), ...satrlar].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "kurs-hisobot.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4">
      <h1 className="text-xl font-bold">Onlayn kurs hisoboti</h1>

      {/* Umumiy ko'rsatkichlar */}
      {hisobot && (
        <div className="grid grid-cols-3 gap-3">
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Jami</p><p className="text-2xl font-bold">{hisobot.jami}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Sertifikat olgan</p><p className="text-2xl font-bold text-green-600">{hisobot.sertifikatli}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Olmagan</p><p className="text-2xl font-bold text-red-600">{hisobot.sertifikatsiz}</p></CardContent></Card>
        </div>
      )}

      {/* Filtr va eksport */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          className="rounded-md border bg-background px-3 py-2 text-sm"
          value={rol}
          onChange={(e) => setRol(e.target.value)}
        >
          {ROL_OPTIONS.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
        <Button variant="outline" size="sm" onClick={csvYuklash} disabled={!hisobot}>
          <Download className="mr-2 h-4 w-4" />
          Excel (CSV)
        </Button>
      </div>

      {/* Jadval */}
      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr>
                <th className="p-2">F.I.O.</th>
                <th className="p-2">Sinf</th>
                <th className="p-2">Kurs</th>
                <th className="p-2 text-center">Urinish</th>
                <th className="p-2 text-center">Eng yuqori</th>
                <th className="p-2">Sertifikat</th>
              </tr>
            </thead>
            <tbody>
              {(hisobot?.qatorlar ?? []).map((q) => (
                <tr key={`${q.kurs_rol}-${q.login}`} className="border-t">
                  <td className="p-2">{q.full_name}</td>
                  <td className="p-2">{q.sinf || "—"}</td>
                  <td className="p-2">{q.kurs_nomi}</td>
                  <td className="p-2 text-center">{q.urinish}</td>
                  <td className="p-2 text-center">{q.eng_yuqori}</td>
                  <td className="p-2">
                    {q.sertifikat ? (
                      <span className="text-green-600">Ha ({q.sertifikat_sana})</span>
                    ) : (
                      <span className="text-red-600">Yo'q</span>
                    )}
                    {!q.sertifikat && q.urinish >= MAX_URINISH && (
                      <Button variant="outline" size="sm" className="ml-2" disabled={band} onClick={() => qaytaRuxsat(q)}>
                        <RotateCcw className="mr-1 h-3 w-3" />Qayta ochish
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {hisobot && hisobot.qatorlar.length === 0 && (
                <tr><td className="p-4 text-center text-muted-foreground" colSpan={6}>Ma'lumot yo'q</td></tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Tatil sanalari */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <h2 className="font-semibold">Bayram va tatil kunlari</h2>
          <HolidayManager />
        </CardContent>
      </Card>
    </div>
  );
}
