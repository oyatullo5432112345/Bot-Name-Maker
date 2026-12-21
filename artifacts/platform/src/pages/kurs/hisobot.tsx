import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Download, Trash2 } from "lucide-react";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const getToken = () => {
  try {
    return localStorage.getItem("talim_auth_token") ?? "";
  } catch {
    return "";
  }
};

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
interface Tatil { id: string; sana: string; izoh: string }

const authHeaders = (json = false): Record<string, string> => {
  const h: Record<string, string> = { Authorization: `Bearer ${getToken()}` };
  if (json) h["Content-Type"] = "application/json";
  return h;
};

export default function KursHisobotPage() {
  const { toast } = useToast();
  const [rol, setRol] = useState("");
  const [hisobot, setHisobot] = useState<Hisobot | null>(null);
  const [tatillar, setTatillar] = useState<Tatil[]>([]);
  const [dan, setDan] = useState("");
  const [gacha, setGacha] = useState("");
  const [izoh, setIzoh] = useState("");
  const [band, setBand] = useState(false);

  const xatolik = (matn: string) => toast({ variant: "destructive", title: "Xatolik", description: matn });
  const muvaffaqiyat = (matn: string) => toast({ title: matn });

  const hisobotniYuklash = async () => {
    try {
      const q = rol ? `?rol=${encodeURIComponent(rol)}` : "";
      const res = await fetch(`${API_BASE}/kurs/hisobot${q}`, { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Hisobot yuklanmadi");
      setHisobot(data);
    } catch (e) {
      xatolik(e instanceof Error ? e.message : "Xatolik");
    }
  };

  const tatillarniYuklash = async () => {
    try {
      const res = await fetch(`${API_BASE}/kurs/tatillar`, { headers: authHeaders() });
      if (!res.ok) throw new Error("Tatil sanalari yuklanmadi");
      setTatillar(await res.json());
    } catch (e) {
      xatolik(e instanceof Error ? e.message : "Xatolik");
    }
  };

  useEffect(() => {
    void hisobotniYuklash();
  }, [rol]);

  useEffect(() => {
    void tatillarniYuklash();
  }, []);

  const tatilQoshish = async () => {
    if (!dan) {
      xatolik("Boshlanish sanasini tanlang");
      return;
    }
    setBand(true);
    try {
      const res = await fetch(`${API_BASE}/kurs/tatillar`, {
        method: "POST",
        headers: authHeaders(true),
        body: JSON.stringify({ dan, gacha: gacha || dan, izoh }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Saqlanmadi");
      muvaffaqiyat(`Tatil sanasi saqlandi (${data.kunlar} kun)`);
      setDan("");
      setGacha("");
      setIzoh("");
      await tatillarniYuklash();
    } catch (e) {
      xatolik(e instanceof Error ? e.message : "Xatolik");
    } finally {
      setBand(false);
    }
  };

  const tatilOchirish = async (id: string) => {
    try {
      const res = await fetch(`${API_BASE}/kurs/tatillar/${id}`, { method: "DELETE", headers: authHeaders() });
      if (!res.ok) throw new Error("O'chirilmadi");
      await tatillarniYuklash();
    } catch (e) {
      xatolik(e instanceof Error ? e.message : "Xatolik");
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
        <CardContent className="space-y-4 p-4">
          <h2 className="font-semibold">Tatil sanalari</h2>
          <p className="text-sm text-muted-foreground">
            Tatil kunlarida Face ID kechikishni belgilamaydi. Bitta kun uchun faqat "Boshlanish" sanasini kiriting.
          </p>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="flex flex-col gap-1 text-sm">
              Boshlanish
              <input type="date" className="rounded-md border bg-background px-2 py-1.5" value={dan} onChange={(e) => setDan(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Tugash (ixtiyoriy)
              <input type="date" className="rounded-md border bg-background px-2 py-1.5" value={gacha} onChange={(e) => setGacha(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              Izoh
              <input type="text" className="rounded-md border bg-background px-2 py-1.5" placeholder="Masalan: Yangi yil tatili" value={izoh} onChange={(e) => setIzoh(e.target.value)} />
            </label>
          </div>
          <Button onClick={tatilQoshish} disabled={band}>Saqlash</Button>

          {tatillar.length > 0 && (
            <ul className="divide-y text-sm">
              {tatillar.map((t) => (
                <li key={t.id} className="flex items-center justify-between py-2">
                  <span>{t.sana}{t.izoh ? ` — ${t.izoh}` : ""}</span>
                  <Button variant="ghost" size="sm" onClick={() => tatilOchirish(t.id)} aria-label="O'chirish">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
