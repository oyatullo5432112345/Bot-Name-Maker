// Maktablar sahifasining oynalari: ma'lumot, obuna, direktor.
import { useEffect, useState } from "react";
import { Check, Copy, Infinity as InfinityIcon, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { post, showError, type School } from "./school-types";
import { tasdiqla } from "@/lib/tasdiq";

const warn = (title: string) => { toast({ variant: "destructive", title }); };

const FIELDS = [
  ["nom", "Maktab nomi", "7-maktab"], ["tuman", "Tuman", ""],
  ["direktor", "Direktor (ixtiyoriy)", ""], ["manzil", "Manzil (ixtiyoriy)", ""],
] as const;

/** Yangi maktab (school yo'q) yoki mavjudini tahrirlash */
export function SchoolForm({ school, onClose, onSaved }: { school?: School; onClose: () => void; onSaved: () => Promise<void> }) {
  const [id, setId] = useState("");
  const [form, setForm] = useState({
    nom: school?.nom ?? "", tuman: school?.tuman ?? "Toshloq", manzil: school?.manzil ?? "", direktor: school?.direktor ?? "",
  });
  const [saving, setSaving] = useState(false);

  async function save() {
    const raqam = Number(id);
    if (!school && (!Number.isInteger(raqam) || raqam < 1)) return warn("Maktab raqami butun son bo'lsin");
    if (!form.nom.trim()) return warn("Maktab nomi bo'sh");
    setSaving(true);
    try {
      if (school) await api(`/maktablar/${school.id}`, { method: "PUT", body: JSON.stringify(form) });
      else await api("/maktablar", post({ id: raqam, ...form }));
      toast({ title: school ? "O'zgarishlar saqlandi" : "Maktab qo'shildi" });
      onClose();
      await onSaved();
    } catch (e) { showError(e); setSaving(false); }
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{school ? `${school.nom}: ma'lumoti` : "Yangi maktab"}</DialogTitle>
          <DialogDescription>{school ? "Maktab raqami o'zgarmaydi." : "Raqam keyin o'zgarmaydi, to'g'ri yozing."}</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          {!school && (
            <div className="space-y-1.5"><Label htmlFor="m-id">Maktab raqami</Label>
              <Input id="m-id" type="number" inputMode="numeric" min={1} max={999} placeholder="7" value={id} onChange={(e) => setId(e.target.value)} /></div>
          )}
          {FIELDS.map(([k, label, ph]) => (
            <div key={k} className="space-y-1.5"><Label htmlFor={`m-${k}`}>{label}</Label>
              <Input id={`m-${k}`} placeholder={ph} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></div>
          ))}
          <Button type="submit" disabled={saving} className="h-11 w-full">{saving && <Loader2 className="h-4 w-4 animate-spin" />} Saqlash</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Obunani uzaytirish, cheksiz qilish yoki qulflash */
export function SubscriptionDialog({ school, onClose, onPick }: {
  school: School; onClose: () => void; onPick: (body: { months: number } | { unlimited: true }) => void;
}) {
  const [oy, setOy] = useState("");
  const sub = school.sub;
  const pick = (body: { months: number } | { unlimited: true }) => { onClose(); onPick(body); };
  const custom = () => {
    if (!/^\d{1,3}$/.test(oy) || Number(oy) < 1) return warn("Oy sonini to'g'ri kiriting");
    pick({ months: Number(oy) });
  };
  const lock = async () => {
    if (await tasdiqla({ savol: `${school.nom} hoziroq qulflansinmi?`, matn: "O'quvchi, o'qituvchi va direktor kira olmay qoladi.", tugma: "Qulflash" })) pick({ months: 0 });
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{school.nom}: obuna</DialogTitle>
          <DialogDescription>
            Hozir: {!sub || sub.pro_until === null ? "cheksiz" : sub.active ? `${sub.days_left} kun qoldi` : "tugagan, maktab qulflangan"}. Necha oyga uzaytirasiz?
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-4 gap-2">
          {[1, 3, 6, 12].map((m) => <Button key={m} variant="outline" className="h-12" onClick={() => pick({ months: m })}>{m} oy</Button>)}
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); custom(); }}>
          <Input type="number" inputMode="numeric" min={1} max={999} placeholder="Boshqa oy soni" aria-label="Boshqa oy soni" value={oy} onChange={(e) => setOy(e.target.value)} />
          <Button type="submit" variant="outline">Uzaytirish</Button>
        </form>
        <div className="grid gap-2 border-t pt-4">
          <Button variant="outline" className="h-11" onClick={() => pick({ unlimited: true })}><InfinityIcon className="h-4 w-4" /> Cheksiz qilish</Button>
          <Button variant="outline" className="h-11 text-destructive hover:text-destructive" onClick={lock}><Lock className="h-4 w-4" /> Hoziroq qulflash</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface Director { full_name: string; login: string; login_id: string }

/** Direktorni ko'rish yoki yangi direktor yaratish. Parol faqat bir marta ko'rinadi. */
export function DirectorDialog({ school, onClose, onSaved, openStaff }: {
  school: School; onClose: () => void; onSaved: () => Promise<void>; openStaff: () => void;
}) {
  const [now, setNow] = useState<Director | null | undefined>(undefined); // undefined — yuklanmoqda, null — yo'q
  const [creds, setCreds] = useState<{ login: string; password: string; login_id: string } | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<Director | null>(`/maktablar/${school.id}/director`).then(setNow).catch((e) => { showError(e); onClose(); });
  }, [school.id]);

  async function create() {
    if (name.trim().length < 3) return warn("Ism-familiyani to'liq kiriting");
    setSaving(true);
    try {
      setCreds(await api(`/maktablar/${school.id}/director`, post({ full_name: name.trim() })));
      await onSaved();
    } catch (e) { showError(e); }
    setSaving(false);
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      {/* Parol qayta ko'rsatilmaydi: tashqariga tasodifan tegib ketish oynani yopmasin */}
      <DialogContent onInteractOutside={(e) => { if (creds) e.preventDefault(); }}>
        <DialogHeader>
          <DialogTitle>{school.nom}: direktor</DialogTitle>
          <DialogDescription>
            {creds ? "Direktor yaratildi. Ma'lumotlarni saqlang: oyna yopilgach parol qayta ko'rsatilmaydi."
              : now ? "Parolni yangilash yoki direktorni almashtirish shu maktabning \"Xodimlar\" bo'limida."
              : now === null ? "Ism-familiyasini yozing. Login, parol va 5 xonali ID o'zi yaratiladi." : "Yuklanmoqda…"}
          </DialogDescription>
        </DialogHeader>
        {creds ? (
          <>
            <Creds rows={[["Login", creds.login], ["Parol", creds.password], ["5 xonali ID", creds.login_id]]} />
            <Button className="h-11" onClick={onClose}>Yopish</Button>
          </>
        ) : now === undefined ? <Loader2 className="mx-auto my-4 h-6 w-6 animate-spin text-muted-foreground" />
        : now ? (
          <>
            <Creds rows={[["Ism", now.full_name], ["Login", now.login], ["5 xonali ID", now.login_id]]} />
            <Button className="h-11" onClick={openStaff}>Xodimlarni ochish</Button>
          </>
        ) : (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void create(); }}>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Aliyev Vali" aria-label="Direktor ism-familiyasi" />
            <Button type="submit" disabled={saving} className="h-11 w-full">{saving && <Loader2 className="h-4 w-4 animate-spin" />} Direktor yaratish</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export const Creds = ({ rows }: { rows: [string, string][] }) => (
  <div className="divide-y rounded-xl border bg-muted/40">{rows.filter(([, v]) => v).map(([k, v]) => <CredRow key={k} label={k} value={v} />)}</div>
);

function CredRow({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex items-center gap-2 px-3 py-2.5">
      <span className="w-24 shrink-0 text-sm text-muted-foreground">{label}</span>
      <span className="flex-1 min-w-0 font-mono font-semibold break-all">{value}</span>
      <button
        onClick={async () => { try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* jim */ } }}
        aria-label={`${label} nusxalash`}
        className="p-2.5 rounded-lg bg-secondary hover:bg-secondary/80 cursor-pointer shrink-0 transition" title="Nusxa olish">
        {done ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  );
}
