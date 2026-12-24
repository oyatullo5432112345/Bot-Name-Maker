import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/use-auth";
import { Plus, CalendarDays, Users, Pencil, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AmalMenyu, Karta, Royxat } from "@/components/royxat";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import EventDetail from "./event-detail";
import { api } from "@/lib/face";
import { uzSana } from "@/lib/uz-date";
import { BOSQICHLAR, FANLAR, failToast, send } from "./olympiad-api";
import { Filtr, Nishon, Qidiruv, TANLA, type Rang } from "./qismlar";

export interface OlimpiadEvent {
  id: string; nomi: string; fan: string; bosqich: string; holat: string;
  sana_boshlanish: string | null; sana_tugash: string | null; roy_tugash: string | null;
  joy: string; max_qatnashchi: number; sinf_from: number; sinf_to: number;
  tavsif: string; yil: number; created_by: string; created_at: string;
  qatnashchi_soni: number | string;
}

const FAN_ICON: Record<string, string> = {
  Matematika: "∑", Fizika: "⚛", Kimyo: "🧪", Biologiya: "🧬",
  Informatika: "💻", "Ingliz tili": "🌐", "Rus tili": "📖",
  "Ona tili va adabiyot": "📝", Tarix: "📜", Geografiya: "🗺",
  Huquq: "⚖", Iqtisodiyot: "📊", Astronomiya: "🔭",
  Chizmachilik: "📐", Texnologiya: "🔧",
};
export const HOLATLAR: Record<string, { nom: string; rang: Rang }> = {
  royhat_ochiq:    { nom: "Ro'yxat ochiq", rang: "yashil" },
  tugagan:         { nom: "Tugagan", rang: "kulrang" },
  natijalar_ellon: { nom: "Natijalar e'lon qilindi", rang: "sariq" },
};
export const BOSQICH_NOMI: Record<string, string> = { maktab: "Maktab", tuman: "Tuman", viloyat: "Viloyat", respublika: "Respublika" };

export function HolatNishon({ holat, bosqich }: { holat: string; bosqich: string }) {
  const h = HOLATLAR[holat];
  return <><Nishon rang={h?.rang ?? "kulrang"}>{h?.nom ?? holat}</Nishon><Nishon rang="kok">{BOSQICH_NOMI[bosqich] ?? bosqich}</Nishon></>;
}

interface FormState {
  nomi: string; fan: string; bosqich: string; holat: string;
  sana_boshlanish: string; sana_tugash: string; roy_tugash: string;
  joy: string; max_qatnashchi: string; sinf_from: string; sinf_to: string;
  tavsif: string; yil: string;
}
const EMPTY_FORM: FormState = {
  nomi: "", fan: FANLAR[0], bosqich: "maktab", holat: "royhat_ochiq",
  sana_boshlanish: "", sana_tugash: "", roy_tugash: "",
  joy: "", max_qatnashchi: "0", sinf_from: "1", sinf_to: "11",
  tavsif: "", yil: String(new Date().getFullYear()),
};

export default function EventsTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canEdit = user?.role === "admin" || user?.role === "mudir";

  const [events, setEvents] = useState<OlimpiadEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [filterFan, setFilterFan] = useState("");
  const [filterBosqich, setFilterBosqich] = useState("");
  const [filterHolat, setFilterHolat] = useState("");

  const [dialog, setDialog] = useState(false);
  const [editing, setEditing] = useState<OlimpiadEvent | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterFan) params.set("fan", filterFan);
      if (filterBosqich) params.set("bosqich", filterBosqich);
      if (filterHolat) params.set("holat", filterHolat);
      setEvents(await api<OlimpiadEvent[]>(`/olimpiada/events?${params}`));
    } catch (e) { toast(failToast("Yuklab bo'lmadi", e)); }
    finally { setLoading(false); }
  }, [filterFan, filterBosqich, filterHolat, toast]);

  useEffect(() => { void load(); }, [load]);

  const filtered = events.filter(e =>
    !search || e.nomi.toLowerCase().includes(search.toLowerCase()) ||
    e.fan.toLowerCase().includes(search.toLowerCase())
  );

  function openAdd() { setEditing(null); setForm(EMPTY_FORM); setDialog(true); }
  function openEdit(e: OlimpiadEvent) {
    setEditing(e);
    setForm({
      nomi: e.nomi, fan: e.fan, bosqich: e.bosqich, holat: e.holat,
      sana_boshlanish: e.sana_boshlanish ? e.sana_boshlanish.slice(0,10) : "",
      sana_tugash: e.sana_tugash ? e.sana_tugash.slice(0,10) : "",
      roy_tugash: e.roy_tugash ? e.roy_tugash.slice(0,10) : "",
      joy: e.joy, max_qatnashchi: String(e.max_qatnashchi),
      sinf_from: String(e.sinf_from), sinf_to: String(e.sinf_to),
      tavsif: e.tavsif, yil: String(e.yil),
    });
    setDialog(true);
  }

  async function save() {
    if (!form.nomi.trim() || !form.fan) {
      toast({ variant: "destructive", title: "Nomi va fan majburiy" }); return;
    }
    setSaving(true);
    const body = {
      nomi: form.nomi.trim(), fan: form.fan, bosqich: form.bosqich, holat: form.holat,
      sana_boshlanish: form.sana_boshlanish || null, sana_tugash: form.sana_tugash || null,
      roy_tugash: form.roy_tugash || null, joy: form.joy,
      max_qatnashchi: Number(form.max_qatnashchi), sinf_from: Number(form.sinf_from),
      sinf_to: Number(form.sinf_to), tavsif: form.tavsif, yil: Number(form.yil),
    };
    try {
      if (editing) {
        await send(`/events/${editing.id}`, "PATCH", body);
        toast({ title: "Yangilandi ✅" });
      } else {
        await send("/events", "POST", body);
        toast({ title: "Tanlov yaratildi ✅" });
      }
      setDialog(false);
      void load();
    } catch (e) { toast(failToast("Saqlab bo'lmadi", e)); }
    finally { setSaving(false); }
  }

  async function del(e: OlimpiadEvent) {
    try {
      await send(`/events/${e.id}`, "DELETE");
      toast({ title: "O'chirildi" });
    } catch (err) { toast(failToast("O'chirib bo'lmadi", err)); }
    void load();
  }

  if (selectedId) {
    return <EventDetail eventId={selectedId} onBack={() => { setSelectedId(null); void load(); }} />;
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <div className="flex gap-2">
          <Qidiruv matn="Tanlov yoki fan nomi" qiymat={search} yoz={setSearch} />
          {canEdit && <Button onClick={openAdd} className="h-11 shrink-0 rounded-xl"><Plus className="mr-1 h-4 w-4" /> Yangi</Button>}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Filtr nom="Fan" qiymat={filterFan} tanla={setFilterFan} variantlar={FANLAR} />
          <Filtr nom="Bosqich" qiymat={filterBosqich} tanla={setFilterBosqich} variantlar={BOSQICHLAR.map((b) => [b, BOSQICH_NOMI[b] ?? b])} />
          <Filtr nom="Holat" qiymat={filterHolat} tanla={setFilterHolat} variantlar={Object.entries(HOLATLAR).map(([k, h]) => [k, h.nom])} />
        </div>
      </div>

      <Royxat rasm="olimpiada" yuklanmoqda={loading} bosh={filtered.length === 0 && (
        <>
          <p className="font-medium">{search || filterFan || filterBosqich || filterHolat ? "Bunday tanlov topilmadi" : "Hali tanlov yaratilmagan"}</p>
          {canEdit && !search && !filterFan && !filterBosqich && !filterHolat && <Button className="mt-4" onClick={openAdd}><Plus className="mr-1.5 h-4 w-4" /> Birinchi tanlovni qo'shish</Button>}
        </>
      )}>
        {filtered.map((e) => (
          <Karta key={e.id}
            belgi={<span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-blue-800 text-2xl text-white">{FAN_ICON[e.fan] ?? "🏆"}</span>}
            menyu={canEdit && <AmalMenyu kim={e.nomi} amallar={[{ nom: "Tahrirlash", icon: Pencil, bajar: () => openEdit(e) }]}
              ochirish={{ matn: `"${e.nomi}" tanlovi, uning ro'yxati va natijalari o'chadi.`, bajar: () => void del(e) }} />}>
            <button onClick={() => setSelectedId(e.id)} className="block w-full text-left">
              <span className="block break-words font-bold leading-snug">{e.nomi}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">{e.fan}, {e.sinf_from}–{e.sinf_to}-sinf</span>
              <span className="mt-2 flex flex-wrap gap-1.5"><HolatNishon holat={e.holat} bosqich={e.bosqich} /></span>
              <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4" /> {uzSana(e.sana_boshlanish)}</span>
                <span className="flex items-center gap-1.5"><Users className="h-4 w-4" /> {Number(e.qatnashchi_soni)}{e.max_qatnashchi > 0 ? ` / ${e.max_qatnashchi}` : ""}</span>
              </span>
            </button>
          </Karta>
        ))}
      </Royxat>

      {/* Create/Edit dialog */}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Tanlovni tahrirlash" : "Yangi tanlov yaratish"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <div>
              <label className="text-sm font-medium mb-1 block">Nomi *</label>
              <Input value={form.nomi} onChange={e => setForm(f=>({...f, nomi: e.target.value}))} placeholder="Masalan: Matematika olimpiadasi 2026" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium mb-1 block">Fan *</label>
                <select className={TANLA} value={form.fan} onChange={e => setForm(f=>({...f, fan: e.target.value}))}>
                  {FANLAR.map(f => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Bosqich</label>
                <select className={TANLA} value={form.bosqich} onChange={e => setForm(f=>({...f, bosqich: e.target.value}))}>
                  {BOSQICHLAR.map(b => <option key={b} value={b}>{BOSQICH_NOMI[b] ?? b}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium mb-1 block">Sinf (dan)</label>
                <Input type="number" min={1} max={11} value={form.sinf_from} onChange={e => setForm(f=>({...f, sinf_from: e.target.value}))} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Sinf (gacha)</label>
                <Input type="number" min={1} max={11} value={form.sinf_to} onChange={e => setForm(f=>({...f, sinf_to: e.target.value}))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium mb-1 block">Boshlanish sanasi</label>
                <Input type="date" value={form.sana_boshlanish} onChange={e => setForm(f=>({...f, sana_boshlanish: e.target.value}))} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Tugash sanasi</label>
                <Input type="date" value={form.sana_tugash} onChange={e => setForm(f=>({...f, sana_tugash: e.target.value}))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium mb-1 block">Ro'yxat tugash muddati</label>
                <Input type="date" value={form.roy_tugash} onChange={e => setForm(f=>({...f, roy_tugash: e.target.value}))} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Max qatnashchi (0 = cheksiz)</label>
                <Input type="number" min={0} value={form.max_qatnashchi} onChange={e => setForm(f=>({...f, max_qatnashchi: e.target.value}))} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Joy (manzil)</label>
              <Input value={form.joy} onChange={e => setForm(f=>({...f, joy: e.target.value}))} placeholder="Masalan: 3-maktab aktsiya zali" />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Tavsif</label>
              <textarea
                rows={3}
                className="w-full border rounded-lg px-3 py-2 text-sm bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
                value={form.tavsif}
                onChange={e => setForm(f=>({...f, tavsif: e.target.value}))}
                placeholder="Qo'shimcha ma'lumot..."
              />
            </div>
            {editing && (
              <div>
                <label className="text-sm font-medium mb-1 block">Holat</label>
                <select className={TANLA} value={form.holat} onChange={e => setForm(f=>({...f, holat: e.target.value}))}>
                  <option value="royhat_ochiq">Ro'yxat ochiq</option>
                  <option value="tugagan">Tugagan</option>
                  <option value="natijalar_ellon">Natijalar e'lon qilindi</option>
                </select>
              </div>
            )}
            <div className="flex gap-2 pt-1">
              <Button onClick={save} disabled={saving} className="flex-1">
                {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : null}
                {editing ? "Saqlash" : "Yaratish"}
              </Button>
              <Button variant="outline" onClick={() => setDialog(false)}>
                <X className="w-4 h-4 mr-1" /> Bekor
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
