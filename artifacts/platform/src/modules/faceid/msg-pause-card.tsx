// Face ID davomat xabarlarini pauza qilish: global (faqat admin) va har maktab uchun.
import { useEffect, useState } from "react";
import { Fold } from "@/components/fold";
import { Switch } from "@/components/ui/switch";
import { BellOff, Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const authJson = (): HeadersInit => {
  const t = localStorage.getItem("talim_auth_token");
  return t ? { Authorization: `Bearer ${t}`, "Content-Type": "application/json" } : { "Content-Type": "application/json" };
};

interface PauseState { global: boolean; school: boolean; can_global: boolean; has_school: boolean }

export function MsgPauseCard() {
  const [st, setSt] = useState<PauseState | null>(null);
  const [busy, setBusy] = useState("");

  const load = async () => {
    try {
      const r = await fetch(`${API_BASE}/faceid/msg-pause`, { headers: authJson() });
      if (r.ok) setSt(await r.json());
    } catch { /* jim */ }
  };
  useEffect(() => { void load(); }, []);

  const set = async (scope: "global" | "school", paused: boolean) => {
    setBusy(scope);
    try {
      const r = await fetch(`${API_BASE}/faceid/msg-pause`, {
        method: "POST", headers: authJson(), body: JSON.stringify({ scope, paused }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error((d as { error?: string }).error ?? `Xatolik (${r.status})`);
      toast({ title: paused ? "Xabarlar pauzaga qo'yildi" : "Xabarlar yoqildi" });
      await load();
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally {
      setBusy("");
    }
  };

  if (!st) return null;
  const pauzada = st.global || st.school;
  const qatorlar = [
    ...(st.has_school ? [["school", "Bu maktabda to'xtatish", "Faqat shu maktab xabarlari", st.school] as const] : []),
    ...(st.can_global ? [["global", "Hamma maktabda to'xtatish", "Faqat admin o'zgartiradi", st.global] as const] : []),
  ];

  return (
    <Fold icon={<BellOff className={`h-5 w-5 ${pauzada ? "text-amber-500" : ""}`} />} title="Xabarlarni vaqtincha to'xtatish"
      hint={st.global ? "Hamma maktabda to'xtatilgan" : st.school ? "Bu maktabda to'xtatilgan" : "Xabarlar yuborilyapti"}>
      <p className="text-sm text-muted-foreground">Keldi-ketdi, sinf guruhi, kunlik xulosa va kelmaganlar xabari bormaydi. Davomat baribir yoziladi.</p>
      <div className="mt-2 divide-y">
        {qatorlar.map(([k, nom, izoh, yoqilgan]) => (
          <label key={k} className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
            <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{nom}</span><span className="block text-[13px] text-muted-foreground">{izoh}</span></span>
            {busy === k && <Loader2 className="h-4 w-4 animate-spin" />}
            <Switch checked={yoqilgan} disabled={busy !== ""} onCheckedChange={(v) => void set(k, v)} />
          </label>
        ))}
      </div>
    </Fold>
  );
}
