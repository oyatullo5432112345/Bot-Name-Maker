// Face ID sozlamasi: tuman chaqirganda javob beradigan navbatchi va maktab qachon kuzatilgani
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Loader2 } from "lucide-react";
import { Fold } from "@/components/fold";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { WatchLog } from "./watch-log";

interface Duty { navbatchi: string | null; xodimlar: { id: string; full_name: string; role: string; telegram: boolean }[] }

export function DutyFold() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const duty = useQuery<Duty>({ queryKey: ["kuzatuv-navbatchi"], queryFn: () => api<Duty>("/kuzatuv/navbatchi"), retry: false });
  const cur = duty.data?.xodimlar.find((x) => x.id === duty.data?.navbatchi);
  const canSet = user?.role === "admin" || user?.role === "director";

  const save = async (staff_id: string) => {
    setSaving(true);
    try {
      await api("/kuzatuv/navbatchi", { method: "PUT", body: JSON.stringify({ staff_id }) });
      await qc.invalidateQueries({ queryKey: ["kuzatuv-navbatchi"] });
      toast({ title: "Navbatchi belgilandi" });
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally { setSaving(false); }
  };

  return (
    <Fold icon={<Eye className="h-5 w-5" />} title="Navbatchi va kuzatuv" hint={cur ? cur.full_name : "Navbatchi belgilanmagan"}>
      {duty.isLoading ? <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
        : duty.isError ? <p className="text-sm text-muted-foreground">{(duty.error as Error).message}</p> : (
          <div className="space-y-2">
            <Label htmlFor="navbatchi">Navbatchi xodim</Label>
            <Select value={duty.data!.navbatchi ?? undefined} onValueChange={(v) => void save(v)} disabled={!canSet || saving}>
              <SelectTrigger id="navbatchi" className="h-11"><SelectValue placeholder="Xodimni tanlang" /></SelectTrigger>
              <SelectContent>
                {duty.data!.xodimlar.map((x) => <SelectItem key={x.id} value={x.id}>{x.full_name}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              {!canSet ? "Navbatchini direktor belgilaydi."
                : cur && !cur.telegram ? "Bu xodim Telegram botga ulanmagan: chaqiruv faqat kioskda jiringlaydi."
                : "Tuman yoki direktor chaqirganda kiosk jiringlaydi va shu xodimga Telegram xabar boradi."}
            </p>
          </div>
        )}
      <h3 className="mt-5 text-sm font-semibold">Kim qachon kuzatgan</h3>
      <WatchLog />
    </Fold>
  );
}
