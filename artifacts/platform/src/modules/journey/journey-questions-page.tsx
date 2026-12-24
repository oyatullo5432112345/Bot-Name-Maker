import { useState, useEffect } from "react";
import { Check, Loader2, Pencil, Plus, X } from "lucide-react";
import { BoshRasm } from "@/components/bolim-sarlavha";
import { FormaKarta, FormaSahifa, Tanlov } from "@/components/forma";
import { AmalMenyu } from "@/components/royxat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { REGIONS, DIFFICULTIES } from "./journey-data";
import {
  loadAdminQuestions, createQuestion, updateQuestion, deleteQuestion,
  type AdminQuestion, type QuestionInput,
} from "./journey-api";
import { useAuth } from "@/lib/use-auth";
import { toast } from "@/hooks/use-toast";

const MGMT_ROLES = ["admin", "director", "zam_direktor", "zavuch"];
const SORTED = [...REGIONS].sort((a, b) => a.order - b.order);

function emptyForm(regionId: string): QuestionInput {
  return {
    region_id: regionId,
    difficulty: "oson",
    question_text: "",
    options: ["", ""],
    correct_index: 0,
    explanation: "",
    hint: "",
    points: 10,
    is_active: true,
  };
}

export default function SayohatAdminQuestions() {
  const { user } = useAuth();
  const allowed = !!user && MGMT_ROLES.includes(user.role);

  const [regionId, setRegionId] = useState<string>(SORTED[0]!.id);
  const [list, setList] = useState<AdminQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<QuestionInput | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null); // null = yangi
  const [saving, setSaving] = useState(false);
  const [delId, setDelId] = useState<number | null>(null);

  async function refresh(rid: string) {
    setLoading(true);
    const qs = await loadAdminQuestions(rid);
    setList(qs);
    setLoading(false);
  }

  useEffect(() => { void refresh(regionId); }, [regionId]);

  function startNew() {
    setEditingId(null);
    setEditing(emptyForm(regionId));
  }
  function startEdit(q: AdminQuestion) {
    setEditingId(q.id);
    const { id: _id, ...rest } = q;
    void _id;
    setEditing({ ...rest });
  }
  function cancel() { setEditing(null); setEditingId(null); }

  async function save() {
    if (!editing) return;
    // Tekshiruv
    const opts = editing.options.map((o) => o.trim());
    if (!editing.question_text.trim()) { toast({ variant: "destructive", title: "Savol matni bo'sh" }); return; }
    if (opts.length < 2 || opts.some((o) => !o)) { toast({ variant: "destructive", title: "Kamida 2 ta to'liq variant kerak" }); return; }
    if (editing.correct_index >= opts.length) { toast({ variant: "destructive", title: "To'g'ri variantni tanlang" }); return; }

    const payload: QuestionInput = { ...editing, points: editing.points || 1, options: opts, region_id: regionId };
    setSaving(true);
    const res = editingId == null ? await createQuestion(payload) : await updateQuestion(editingId, payload);
    setSaving(false);
    if (res.ok) {
      toast({ title: editingId == null ? "Savol qo'shildi" : "Saqlandi" });
      cancel();
      await refresh(regionId);
    } else {
      toast({ variant: "destructive", title: "Xatolik", description: res.error });
    }
  }

  async function remove(id: number) {
    setDelId(id);
    const ok = await deleteQuestion(id);
    setDelId(null);
    if (ok) { toast({ title: "O'chirildi" }); await refresh(regionId); }
    else toast({ variant: "destructive", title: "O'chirib bo'lmadi" });
  }

  if (!allowed) return <p className="py-16 text-center text-muted-foreground">Bu sahifa faqat rahbariyat uchun.</p>;

  return (
    <FormaSahifa rasm="baho" nom="Sayohat savollari" izoh={`${list.length} ta savol`} orqaga={{ href: "/sayohat/admin", nom: "Sayohat boshqaruvi" }}>
      {editing ? (
        <QuestionForm value={editing} onChange={setEditing} onSave={() => void save()} onCancel={cancel} saving={saving} isNew={editingId == null} />
      ) : (
        <>
          <div className="flex gap-2">
            <Select value={regionId} onValueChange={setRegionId}>
              <SelectTrigger className="h-11 min-w-0 flex-1" aria-label="Viloyat"><SelectValue /></SelectTrigger>
              <SelectContent>{SORTED.map((r) => <SelectItem key={r.id} value={r.id}>{r.order + 1}. {r.name}</SelectItem>)}</SelectContent>
            </Select>
            <Button className="h-11 shrink-0" onClick={startNew}><Plus className="h-4 w-4" /> Yangi savol</Button>
          </div>

          {loading ? <Loader2 className="mx-auto my-12 h-7 w-7 animate-spin text-primary" />
            : list.length === 0 ? <div className="rounded-2xl border bg-card px-4 py-8 text-center text-sm text-muted-foreground"><BoshRasm rasm="baho" />Bu viloyatda hali savol yo'q</div>
            : DIFFICULTIES.map((d) => {
              const qs = list.filter((q) => q.difficulty === d.id);
              return qs.length > 0 && (
                <section key={d.id} className="space-y-2">
                  <h2 className="px-1 font-semibold">{d.title} <span className="font-normal text-muted-foreground">{qs.length} ta</span></h2>
                  <ul className="space-y-2">
                    {qs.map((q) => (
                      <li key={q.id} className="flex items-start gap-2 rounded-2xl border bg-card p-4">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold leading-snug">{q.question_text}</p>
                          <ul className="mt-2 space-y-1 text-sm">
                            {q.options.map((o, i) => (
                              <li key={i} className={`flex items-start gap-2 ${i === q.correct_index ? "font-semibold text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}>
                                {i === q.correct_index ? <Check aria-label="To'g'ri javob" className="mt-0.5 h-4 w-4 shrink-0" /> : <span className="w-4 shrink-0" />}{o}
                              </li>
                            ))}
                          </ul>
                          <p className="mt-2 text-sm text-muted-foreground">{q.points} ball{!q.is_active && ", yashirilgan"}</p>
                        </div>
                        <AmalMenyu kim={q.question_text} amallar={[{ nom: "Tahrirlash", icon: Pencil, bajar: () => startEdit(q), band: delId === q.id }]} ochirish={{ matn: "Savol o'yindan butunlay olib tashlanadi.", bajar: () => void remove(q.id) }} />
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
        </>
      )}
    </FormaSahifa>
  );
}

function QuestionForm({ value, onChange, onSave, onCancel, saving, isNew }: {
  value: QuestionInput; onChange: (v: QuestionInput) => void; onSave: () => void; onCancel: () => void; saving: boolean; isNew: boolean;
}) {
  function set<K extends keyof QuestionInput>(k: K, v: QuestionInput[K]) { onChange({ ...value, [k]: v }); }
  const setOption = (i: number, text: string) => set("options", value.options.map((o, n) => (n === i ? text : o)));
  function removeOption(i: number) {
    const options = value.options.filter((_, n) => n !== i);
    let correct = value.correct_index;
    if (correct >= options.length) correct = options.length - 1;
    else if (i < correct) correct -= 1;
    onChange({ ...value, options, correct_index: correct });
  }

  return (
    <FormaKarta>
      <h2 className="text-lg font-bold">{isNew ? "Yangi savol" : "Savolni tahrirlash"}</h2>
      <div className="space-y-2">
        <Label htmlFor="savol">Savol matni</Label>
        <Textarea id="savol" rows={3} className="text-base" value={value.question_text} onChange={(e) => set("question_text", e.target.value)} placeholder="Masalan: Marg'ilon nima bilan mashhur?" />
      </div>
      <div className="space-y-2">
        <Label>Variantlar. To'g'risini belgilang</Label>
        {value.options.map((opt, i) => (
          <div key={i} className="flex items-center gap-1">
            <button type="button" role="radio" aria-checked={value.correct_index === i} aria-label={`${String.fromCharCode(65 + i)} varianti to'g'ri`} onClick={() => set("correct_index", i)} className="grid h-11 w-11 shrink-0 place-items-center">
              <span className={`grid h-7 w-7 place-items-center rounded-full border-2 ${value.correct_index === i ? "border-emerald-500 bg-emerald-500 text-white" : "border-muted-foreground/50"}`}>{value.correct_index === i && <Check className="h-4 w-4" strokeWidth={3} />}</span>
            </button>
            <Input className="h-11 min-w-0" value={opt} onChange={(e) => setOption(i, e.target.value)} placeholder={`${String.fromCharCode(65 + i)} variant`} aria-label={`${String.fromCharCode(65 + i)} variant`} />
            {value.options.length > 2 && <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={`${String.fromCharCode(65 + i)} variantni olib tashlash`} onClick={() => removeOption(i)}><X className="h-4 w-4" /></Button>}
          </div>
        ))}
        {value.options.length < 6 && <Button type="button" variant="outline" className="h-11 w-full" onClick={() => set("options", [...value.options, ""])}><Plus className="h-4 w-4" /> Variant qo'shish</Button>}
      </div>
      <div className="space-y-2">
        <Label>Darajasi</Label>
        <Tanlov nom="Darajasi" qiymat={value.difficulty} tanla={(d) => set("difficulty", d)} variantlar={DIFFICULTIES.map((d) => [d.id, d.title] as const)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="ball">Ball (1 dan 100 gacha)</Label>
        <Input id="ball" type="number" inputMode="numeric" min={1} max={100} className="h-11 w-28" value={value.points || ""}
          onChange={(e) => set("points", Math.min(100, Math.max(0, Number(e.target.value) || 0)))} onBlur={() => { if (!value.points) set("points", 1); }} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="ishora">Ishora (ixtiyoriy)</Label>
        <Input id="ishora" className="h-11" value={value.hint} onChange={(e) => set("hint", e.target.value)} placeholder="Javobni topishga yordam beradi" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="izoh">Javobdan keyingi tushuntirish (ixtiyoriy)</Label>
        <Textarea id="izoh" rows={2} className="text-base" value={value.explanation} onChange={(e) => set("explanation", e.target.value)} />
      </div>
      <label className="flex min-h-11 items-center justify-between gap-3">
        <span className="text-sm font-medium">O'quvchiga ko'rinsin</span>
        <Switch checked={value.is_active} onCheckedChange={(on) => set("is_active", on)} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="h-12" onClick={onCancel}>Bekor qilish</Button>
        <Button type="button" className="h-12" onClick={onSave} disabled={saving}>{saving && <Loader2 className="h-4 w-4 animate-spin" />} Saqlash</Button>
      </div>
    </FormaKarta>
  );
}
