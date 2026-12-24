import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Plus, Eye, EyeOff, Megaphone } from "lucide-react";
import { AmalMenyu, Karta, Royxat } from "@/components/royxat";
import { Fold } from "@/components/fold";
import { api } from "@/lib/face";
import { failToast } from "./olympiad-api";
import { Guruh, Nishon, type Rang } from "./qismlar";

interface Ann {
  id: string; title: string; start_time: string;
  end_time: string | null; active: boolean; created_by: string; created_at: string;
}

function formatUz(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth()+1)}-${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getStatus(a: Ann): "active" | "pending" | "ended" | "disabled" {
  if (!a.active) return "disabled";
  const now = Date.now();
  const start = new Date(a.start_time).getTime();
  const end = a.end_time ? new Date(a.end_time).getTime() : null;
  if (start > now) return "pending";
  if (end && end < now) return "ended";
  return "active";
}

const HOLAT: Record<ReturnType<typeof getStatus>, { nom: string; rang: Rang }> = {
  active: { nom: "Hozir ko'rinmoqda", rang: "yashil" }, pending: { nom: "Kutilmoqda", rang: "sariq" },
  ended: { nom: "Tugagan", rang: "kulrang" }, disabled: { nom: "Yashirilgan", rang: "qizil" },
};

export default function ElonTab() {
  const { toast } = useToast();
  const [list, setList] = useState<Ann[]>([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setList(await api<Ann[]>("/olimpiada-announce/all"));
    } catch (e) { toast(failToast("Yuklab bo'lmadi", e)); }
    setLoading(false);
  }, [toast]);

  useEffect(() => { void load(); }, [load]);

  // Local datetime string for input default (now + 1h, UZ tz)
  const defaultStart = () => {
    const now = new Date();
    now.setHours(now.getHours() + 5); // UZT = UTC+5
    now.setHours(now.getHours() + 1);
    return now.toISOString().slice(0, 16);
  };

  const handleCreate = async () => {
    if (!title.trim() || !startTime) {
      toast({ variant: "destructive", title: "Xatolik", description: "Sarlavha va boshlanish vaqti kerak" });
      return;
    }
    setSaving(true);
    try {
      await api("/olimpiada-announce", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          start_time: new Date(startTime).toISOString(),
          end_time: endTime ? new Date(endTime).toISOString() : null,
        }),
      });
      toast({ title: "E'lon qo'shildi ✅" });
      setTitle(""); setStartTime(""); setEndTime("");
      void load();
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    }
    setSaving(false);
  };

  const handleToggle = async (id: string, active: boolean) => {
    try {
      await api(`/olimpiada-announce/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !active }),
      });
      void load();
    } catch (e) { toast(failToast("Xatolik", e)); }
  };

  const handleDelete = async (id: string) => {
    try {
      await api(`/olimpiada-announce/${id}`, { method: "DELETE" });
      toast({ title: "O'chirildi" });
      void load();
    } catch (e) { toast(failToast("Xatolik", e)); }
  };

  return (
    <div className="space-y-6">
      <Fold icon={<Megaphone className="h-5 w-5" />} title="Yangi e'lon qo'shish" hint="Belgilangan vaqtda bosh sahifada chiqadi">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Olimpiada nomi</Label>
            <Input
              placeholder="Masalan: Matematika olimpiadasi 2026"
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Boshlanish vaqti *</Label>
              <Input
                type="datetime-local"
                value={startTime}
                onChange={e => setStartTime(e.target.value)}
                onFocus={e => { if (!e.target.value) setStartTime(defaultStart()); }}
              />
              <p className="text-xs text-muted-foreground">Bu vaqtda bosh sahifada banner chiqadi</p>
            </div>
            <div className="space-y-1.5">
              <Label>Tugash vaqti (ixtiyoriy)</Label>
              <Input
                type="datetime-local"
                value={endTime}
                onChange={e => setEndTime(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Bo'sh qolsa, o'zingiz yashirguningizcha turadi</p>
            </div>
          </div>
          <Button onClick={handleCreate} disabled={saving || !title.trim() || !startTime} className="h-11 w-full sm:w-auto">
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
            E'lon qo'shish
          </Button>
        </div>
      </Fold>

      <Guruh nom="Barcha e'lonlar">
        <Royxat rasm="elon" yuklanmoqda={loading} bosh={list.length === 0 && "Hali e'lon qo'shilmagan"}>
          {list.map((a) => {
            const h = HOLAT[getStatus(a)];
            return (
              <Karta key={a.id}
                belgi={<span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Megaphone className="h-5 w-5" /></span>}
                menyu={<AmalMenyu kim={a.title} amallar={[{ nom: a.active ? "Yashirish" : "Ko'rsatish", icon: a.active ? EyeOff : Eye, bajar: () => void handleToggle(a.id, a.active) }]}
                  ochirish={{ matn: `"${a.title}" e'loni o'chadi.`, bajar: () => void handleDelete(a.id) }} />}>
                <p className="break-words font-bold leading-snug">{a.title}</p>
                <div className="mt-1"><Nishon rang={h.rang}>{h.nom}</Nishon></div>
                <p className="mt-1.5 text-sm text-muted-foreground">Boshlanadi: {formatUz(a.start_time)}</p>
                {a.end_time && <p className="text-sm text-muted-foreground">Tugaydi: {formatUz(a.end_time)}</p>}
              </Karta>
            );
          })}
        </Royxat>
      </Guruh>
    </div>
  );
}
