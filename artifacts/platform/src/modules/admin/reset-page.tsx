import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, Gamepad2, KeyRound, Loader2, School, Trash2, Users } from "lucide-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Eslatma, Sorov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { currentViewMaktab } from "@/lib/view-school";

const CATEGORIES = [
  { key: "mahfiy_kodlar", label: "Maxfiy kodlar", desc: "Barcha yaratilgan ro'yxatdan o'tish kodlari", icon: KeyRound },
  { key: "sinflar", label: "Sinflar", desc: "Barcha sinflar, ularning dars jadvali va o'qituvchi biriktiruvlari", icon: School },
  { key: "oyinlar", label: "O'yinlar", desc: "Zukko jamoalar va Omadli charxpalak — barcha o'yinlar va ballar", icon: Gamepad2 },
  { key: "xodimlar", label: "Xodimlar ro'yxati", desc: "Barcha xodimlar: o'qituvchi, zavuch, direktor va boshqalar", icon: Users },
  { key: "monitoring", label: "Monitoring testlari", desc: "Barcha testlar, savollar va natijalar", icon: ClipboardCheck },
] as const;

export default function AdminResetPage() {
  const qc = useQueryClient();
  const [tanlangan, setTanlangan] = useState<(typeof CATEGORIES)[number] | null>(null);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);

  const { data: counts, isLoading, error } = useQuery({
    queryKey: ["admin-reset-counts"],
    queryFn: () => api<Record<string, number>>("/admin/reset/counts"),
    retry: false,
  });
  const { data: schools } = useQuery({
    queryKey: ["maktablar"],
    queryFn: () => api<{ id: number; nom: string }[]>("/maktablar"),
  });
  const viewed = currentViewMaktab();
  const school = schools?.find((s) => String(s.id) === viewed)?.nom ?? (viewed && `${viewed}-maktab`);

  const handleReset = async (key: string) => {
    setLoadingKey(key);
    try {
      await api(`/admin/reset/${key}`, { method: "POST" });
      toast({ title: "Tozalandi", description: school });
      void qc.invalidateQueries({ queryKey: ["admin-reset-counts"] });
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally {
      setLoadingKey(null);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-12">
      <BolimSarlavha rasm="maktablar" nom="Ma'lumotlarni tozalash" izoh="O'chirilgan ma'lumot ortga qaytmaydi" />
      {school
        ? <Eslatma tus="sariq">Tozalanadigan maktab: <b>{school}</b>. Boshqa maktablarga tegilmaydi.</Eslatma>
        : <Eslatma tus="sariq">Avval menyudagi ro'yxatdan maktabni tanlang.</Eslatma>}
      {school && error && <p role="alert" className="text-sm text-destructive">{(error as Error).message}</p>}

      {school && (
        <ul className="divide-y rounded-2xl border bg-card px-4">
          {CATEGORIES.map((c) => {
            const count = counts?.[c.key] ?? 0;
            return (
              <li key={c.key} className="flex items-center gap-3 py-3">
                <c.icon className="h-5 w-5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{c.label}{!isLoading && <span className="ml-2 font-normal text-muted-foreground">{count} ta</span>}</span>
                  <span className="block text-sm leading-snug text-muted-foreground">{c.desc}</span>
                </span>
                <Button variant="outline" size="icon" className="h-11 w-11 shrink-0 text-destructive" aria-label={`${c.label}: tozalash`} disabled={!!loadingKey || count === 0} onClick={() => setTanlangan(c)}>
                  {loadingKey === c.key ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <Sorov savol={tanlangan && `${tanlangan.label} butunlay o'chirilsinmi?`} matn={`${school}: ${tanlangan ? counts?.[tanlangan.key] ?? 0 : 0} ta yozuv o'chiriladi. Bu amalni ortga qaytarib bo'lmaydi.`}
        tugma="Ha, o'chirish" yop={() => setTanlangan(null)} bajar={() => { if (tanlangan) void handleReset(tanlangan.key); }} />
    </div>
  );
}
