// Davomatni yuklab olish: oraliq va fayl turi. O'quvchi o'zinikini, sinf rahbari o'z sinfinikini oladi (server tekshiradi).
import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { API_BASE, authHeaders } from "@/lib/face";
import { addDays, uzToday } from "@/lib/uz-date";

const PERIODS = { kun: "Bugun", hafta: "Bu hafta", oy: "Bu oy", yil: "Bu yil", boshqa: "O'zim tanlayman" };
type Period = keyof typeof PERIODS;

function startOf(period: Exclude<Period, "boshqa">, today: string): string {
  if (period === "hafta") return addDays(today, -((new Date(today).getUTCDay() + 6) % 7)); // dushanba
  if (period === "oy") return `${today.slice(0, 7)}-01`;
  return period === "yil" ? `${today.slice(0, 4)}-01-01` : today;
}

export function AttendanceDownload({ title = "Davomatimni yuklab olish" }: { title?: string }) {
  const { toast } = useToast();
  const today = uzToday();
  const [period, setPeriod] = useState<Period>("oy");
  const [custom, setCustom] = useState({ from: addDays(today, -30), to: today });
  const [busy, setBusy] = useState<"xlsx" | "csv" | null>(null);
  const range = period === "boshqa" ? custom : { from: startOf(period, today), to: today };

  const download = async (format: "xlsx" | "csv") => {
    setBusy(format);
    try {
      const res = await fetch(`${API_BASE}/faceid/mening-davomatim?from=${range.from}&to=${range.to}&format=${format}`, { headers: authHeaders() });
      if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "Yuklab bo'lmadi");
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `davomat_${range.from}_${range.to}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      toast({ variant: "destructive", title: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm"><Download className="mr-1.5 h-4 w-4" /> Yuklab olish</Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Qaysi davr kerakligini tanlang.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(PERIODS) as Period[]).map((p) => (
            <Button key={p} size="sm" variant={period === p ? "default" : "outline"} aria-pressed={period === p} onClick={() => setPeriod(p)}>{PERIODS[p]}</Button>
          ))}
        </div>
        {period === "boshqa" && (
          <div className="grid grid-cols-2 gap-2">
            {(["from", "to"] as const).map((k) => (
              <label key={k} className="min-w-0 text-sm">
                {k === "from" ? "Boshlanishi" : "Tugashi"}
                <Input type="date" className="mt-1 min-w-0" max={today} value={custom[k]} onChange={(e) => setCustom({ ...custom, [k]: e.target.value })} />
              </label>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          {(["xlsx", "csv"] as const).map((f) => (
            <Button key={f} disabled={busy !== null || !range.from || !range.to} onClick={() => void download(f)}>
              {busy === f && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}{f === "xlsx" ? "Excel" : "CSV"}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
