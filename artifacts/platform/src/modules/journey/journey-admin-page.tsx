import { useState, useEffect } from "react";
import { Link } from "wouter";
import { ChevronDown, ChevronRight, ListChecks, Loader2 } from "lucide-react";
import { Eslatma, FormaSahifa } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { uzKun } from "@/lib/uz-date";
import {
  loadAdminRegions, setRegion, loadStats,
  type AdminRegion, type SayohatStats,
} from "./journey-api";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/use-auth";

const MGMT_ROLES = ["admin", "director", "zam_direktor", "zavuch"];

function toInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
const fmt = (iso: string) => `${uzKun(iso)}, ${toInput(iso).slice(11)}`;

export default function SayohatAdmin() {
  const { user } = useAuth();
  const { toast } = useToast();
  const allowed = !!user && MGMT_ROLES.includes(user.role);

  // Viloyat va savollar hamma maktab uchun bitta: rahbariyat faqat natijani ko'radi
  const admin = user?.role === "admin";

  const [regions, setRegions] = useState<AdminRegion[]>([]);
  const [stats, setStats] = useState<SayohatStats | null>(null);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [ochiq, setOchiq] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    const [rs, st] = await Promise.all([loadAdminRegions(), loadStats()]);
    setRegions(rs);
    setStats(st);
    const v: Record<string, string> = {};
    for (const r of rs) v[r.id] = toInput(r.unlock_at);
    setVals(v);
    setLoading(false);
  }

  useEffect(() => { void refresh(); }, []);

  async function change(id: string, patch: { unlock_at?: string | null; is_active?: boolean }) {
    setBusy(id);
    const ok = await setRegion(id, patch);
    if (ok) { await refresh(); toast({ title: "Saqlandi" }); }
    else toast({ variant: "destructive", title: "Saqlanmadi", description: "Internetni tekshirib, qayta urining" });
    setBusy(null);
  }

  if (!allowed) return <p className="py-16 text-center text-muted-foreground">Bu sahifa faqat rahbariyat uchun.</p>;

  return (
    <FormaSahifa rasm="faollik" nom={admin ? "Sayohat boshqaruvi" : "Sayohat natijalari"} izoh={stats && `${stats.players} o'yinchi, ${stats.questions} savol`} orqaga={{ href: "/sayohat", nom: "Xarita" }}>
      {admin && <Link href="/sayohat/admin/savollar" className="flex min-h-14 items-center gap-3 rounded-2xl border bg-card px-4 font-semibold hover:bg-muted">
        <ListChecks className="h-5 w-5 text-primary" /> <span className="flex-1">Savollarni boshqarish</span> <ChevronRight className="h-5 w-5 text-muted-foreground" />
      </Link>}
      {admin && <Eslatma>Viloyat odatda oldingisi tugagach ochiladi. Sana qo'yilsa, o'sha kundan hammaga ochiladi. O'chirib qo'yilgan viloyat o'quvchiga ko'rinmaydi.</Eslatma>}

      {loading ? <Loader2 className="mx-auto my-12 h-7 w-7 animate-spin text-primary" /> : (
        <ul className="divide-y rounded-2xl border bg-card px-4">
          {regions.map((r) => {
            const isSaving = busy === r.id;
            const fin = stats?.per_region.find((x) => x.region_id === r.id)?.finishers ?? 0;
            return (
              <li key={r.id} className="py-2">
                <div className="flex items-center gap-3">
                  <button type="button" disabled={!admin} aria-expanded={admin ? ochiq === r.id : undefined} onClick={() => setOchiq(ochiq === r.id ? null : r.id)} className="flex min-h-12 min-w-0 flex-1 items-center gap-2 text-left">
                    {admin && <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${ochiq === r.id ? "rotate-180" : ""}`} />}
                    <span className="min-w-0">
                      <span className={`block font-semibold ${r.is_active ? "" : "text-muted-foreground"}`}>{r.order_index + 1}. {r.title}</span>
                      <span className="block text-sm text-muted-foreground">{r.questions} savol, {fin} kishi tugatgan</span>
                      {r.unlock_at && <span className="block text-sm font-medium text-amber-700 dark:text-amber-300">{fmt(r.unlock_at)} da ochiladi</span>}
                    </span>
                  </button>
                  {admin && <Switch checked={r.is_active} disabled={isSaving} aria-label={`${r.title}: o'quvchiga ko'rinsin`} onCheckedChange={(on) => void change(r.id, { is_active: on })} />}
                </div>
                {ochiq === r.id && (
                  <div className="space-y-2 pb-3 pt-1">
                    <Label htmlFor={`v-${r.id}`}>Ochilish vaqti</Label>
                    <Input id={`v-${r.id}`} type="datetime-local" className="h-11" value={vals[r.id] ?? ""} onChange={(e) => setVals((v) => ({ ...v, [r.id]: e.target.value }))} />
                    <div className="flex gap-2">
                      <Button className="h-11 flex-1" disabled={isSaving || !vals[r.id]} onClick={() => void change(r.id, { unlock_at: new Date(vals[r.id]!).toISOString() })}>{isSaving && <Loader2 className="h-4 w-4 animate-spin" />} Saqlash</Button>
                      {r.unlock_at && <Button variant="outline" className="h-11 flex-1" disabled={isSaving} onClick={() => void change(r.id, { unlock_at: null })}>Sanani olib tashlash</Button>}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {stats && stats.top.length > 0 && (
        <section className="rounded-2xl border bg-card p-4">
          <h2 className="font-semibold">Eng faol o'yinchilar</h2>
          <ol className="mt-2 divide-y">
            {stats.top.map((t, i) => (
              <li key={i} className="flex items-center gap-3 py-2.5">
                <b className="w-6 text-center text-muted-foreground">{i + 1}</b>
                <span className="min-w-0 flex-1"><span className="block break-words font-medium">{t.full_name}</span><span className="text-sm text-muted-foreground">{t.class_name && `${t.class_name}, `}{t.completed} viloyat</span></span>
                <b>{t.total_score} ball</b>
              </li>
            ))}
          </ol>
        </section>
      )}
    </FormaSahifa>
  );
}
