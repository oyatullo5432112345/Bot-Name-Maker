import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { API_BASE, authHeaders } from "@/lib/face";

interface Tatil { id: string; sana: string; izoh: string }

// Maktab bayram kunlari. Admin va maktab rahbariyati belgilaydi; Face ID kechikish va
// sababsiz soat hisobida bu kunlar e'tiborga olinmaydi.
export function HolidayManager() {
  const [items, setItems] = useState<Tatil[]>([]);
  const [dan, setDan] = useState("");
  const [gacha, setGacha] = useState("");
  const [izoh, setIzoh] = useState("");
  const [band, setBand] = useState(false);

  const xato = (description: string) =>
    toast({ variant: "destructive", title: "Xatolik", description });

  const yuklash = async () => {
    try {
      const res = await fetch(`${API_BASE}/kurs/tatillar`, { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Bayram kunlari yuklanmadi");
      setItems(data);
    } catch (e) {
      xato(e instanceof Error ? e.message : "Xatolik");
    }
  };

  useEffect(() => { void yuklash(); }, []);

  const qoshish = async () => {
    if (!dan) { xato("Boshlanish sanasini tanlang"); return; }
    setBand(true);
    try {
      const res = await fetch(`${API_BASE}/kurs/tatillar`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ dan, gacha: gacha || dan, izoh }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Saqlanmadi");
      toast({ title: `Bayram saqlandi (${data.kunlar} kun)` });
      setDan(""); setGacha(""); setIzoh("");
      await yuklash();
    } catch (e) {
      xato(e instanceof Error ? e.message : "Xatolik");
    } finally {
      setBand(false);
    }
  };

  const ochirish = async (id: string) => {
    try {
      const res = await fetch(`${API_BASE}/kurs/tatillar/${id}`, { method: "DELETE", headers: authHeaders() });
      if (!res.ok) throw new Error("O'chirilmadi");
      await yuklash();
    } catch (e) {
      xato(e instanceof Error ? e.message : "Xatolik");
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Bayram va tatil kunlarida Face ID kechikish va sababsiz qoldirilgan soatni hisoblamaydi.
      </p>
      <div className="grid gap-2 sm:grid-cols-4">
        <Input type="date" value={dan} onChange={(e) => setDan(e.target.value)} aria-label="Boshlanish" />
        <Input type="date" value={gacha} onChange={(e) => setGacha(e.target.value)} aria-label="Tugash (ixtiyoriy)" />
        <Input placeholder="Masalan: Yangi yil" value={izoh} onChange={(e) => setIzoh(e.target.value)} aria-label="Izoh" />
        <Button onClick={qoshish} disabled={band}>Saqlash</Button>
      </div>
      {items.length > 0 && (
        <ul className="divide-y rounded-md border">
          {items.map((t) => (
            <li key={t.id} className="flex items-center justify-between px-3 py-2 text-sm">
              <span>{t.sana.split("-").reverse().join(".")}{t.izoh ? ` — ${t.izoh}` : ""}</span>
              <Button variant="ghost" size="sm" onClick={() => ochirish(t.id)} aria-label="O'chirish">
                <Trash2 className="w-4 h-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
