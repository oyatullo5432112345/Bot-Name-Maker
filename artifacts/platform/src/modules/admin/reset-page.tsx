import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, KeyRound, School, Gamepad2, Users, ClipboardCheck, Loader2, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { currentViewMaktab } from "@/lib/view-school";

const CATEGORIES = [
  { key: "mahfiy_kodlar", label: "Mahfiy kodlar", desc: "Barcha yaratilgan ro'yxatdan o'tish kodlari", icon: KeyRound },
  { key: "sinflar", label: "Sinflar", desc: "Barcha sinflar, ularning dars jadvali va o'qituvchi biriktiruvlari", icon: School },
  { key: "oyinlar", label: "O'yinlar", desc: "Zukko jamoalar va Omadli charxpalak — barcha o'yinlar va ballar", icon: Gamepad2 },
  { key: "xodimlar", label: "Xodimlar ro'yxati", desc: "Barcha xodimlar: o'qituvchi, zavuch, direktor va boshqalar", icon: Users },
  { key: "monitoring", label: "Monitoring testlari", desc: "Barcha testlar, savollar va natijalar", icon: ClipboardCheck },
] as const;

export default function AdminResetPage() {
  const qc = useQueryClient();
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
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <AlertTriangle className="w-6 h-6 text-red-500" /> Xavfli zona
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Sinov (test) maqsadida ma'lumotlarni tezda tozalash uchun. Har bir tugma faqat o'sha toifani butunlay o'chiradi — ortga qaytarib bo'lmaydi.
        </p>
      </div>

      {school
        ? <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm">Tozalanadigan maktab: <b>{school}</b>. Boshqa maktablarga tegilmaydi.</p>
        : <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">Avval yuqoridagi ro'yxatdan maktabni tanlang.</p>}
      {school && error && <p className="text-sm text-destructive">{(error as Error).message}</p>}

      <div className="space-y-3">
        {school && CATEGORIES.map(cat => {
          const Icon = cat.icon;
          const count = counts?.[cat.key] ?? 0;
          return (
            <Card key={cat.key} className="border-red-500/20">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-red-500/10 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-red-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold">{cat.label}</p>
                  <p className="text-xs text-muted-foreground">{cat.desc}</p>
                  {!isLoading && <p className="text-xs text-red-500 font-medium mt-0.5">{count} ta yozuv</p>}
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm" disabled={loadingKey === cat.key || count === 0} className="gap-1.5 shrink-0">
                      {loadingKey === cat.key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      Tozalash
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{cat.label} butunlay o'chirilsinmi?</AlertDialogTitle>
                      <AlertDialogDescription>
                        {school}: {count} ta yozuv butunlay o'chiriladi. Bu amalni ortga qaytarib bo'lmaydi.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
                      <AlertDialogAction onClick={() => handleReset(cat.key)} className="bg-destructive hover:bg-destructive/90">
                        Ha, o'chirish
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
