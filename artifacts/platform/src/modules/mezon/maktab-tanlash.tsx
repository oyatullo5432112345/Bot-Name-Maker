// Admin hali maktab tanlamagan: fayl yuklash va jurnal uchun avval shu yerning o'zida tanlaydi
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";

export function MaktabTanlash() {
  const { toast } = useToast();
  const [band, setBand] = useState("");
  const { data = [] } = useQuery<{ id: number; nom: string }[]>({ queryKey: ["mezon-maktablar"], queryFn: () => api("/mezon/maktablar") });
  async function kir(id: string) {
    setBand(id);
    try {
      const { token } = await api<{ token: string }>("/auth/view-school", { method: "POST", body: JSON.stringify({ maktab_id: Number(id) }) });
      localStorage.setItem("talim_auth_token", token);
      window.location.reload();
    } catch (e) { setBand(""); toast({ variant: "destructive", title: "Ochilmadi", description: (e as Error).message }); }
  }
  return (
    <section className="space-y-3 rounded-2xl border-2 border-primary bg-card p-4">
      <div><h2 className="text-lg font-bold leading-snug">Maktabni tanlang</h2><p className="text-sm text-muted-foreground">Shundan keyin eMaktab faylini yuklash, jurnal va davomat ochiladi.</p></div>
      <Select value={band} onValueChange={(v) => void kir(v)} disabled={!!band}>
        <SelectTrigger className="h-12 text-base" aria-label="Maktabni tanlang"><SelectValue placeholder="Maktab" /></SelectTrigger>
        <SelectContent>{data.map((m) => <SelectItem key={m.id} value={String(m.id)}>{m.nom}</SelectItem>)}</SelectContent>
      </Select>
    </section>
  );
}
