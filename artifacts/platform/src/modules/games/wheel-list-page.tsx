import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Clock, FileText, Loader2, Play, Plus, Users, X } from "lucide-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Tanlov } from "@/components/forma";
import { AmalMenyu, Royxat, Yorliq } from "@/components/royxat";
import { Switch } from "@/components/ui/switch";
import { uzKun } from "@/lib/uz-date";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/face";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/use-auth";

interface WheelGame {
  id: string; title: string; segments: { label: string; weight: number; color: string; question?: string }[];
  time_limit_seconds: number | null; team_count: number;
  created_by_login: string | null; play_count: number; last_played_at: string | null;
}
interface DraftSegment {
  label: string; weight: number; hasQuestion: boolean; question: string; correct_answer: string; points: number;
}

const emptySegment = (): DraftSegment => ({ label: "", weight: 1, hasQuestion: false, question: "", correct_answer: "", points: 10 });

// "Nomi | Savol | Javob | Ball" formatidagi matnni bo'limlar ro'yxatiga o'giradi.
// Savol/javob/ball ixtiyoriy — faqat "Nomi" yozilsa, savolsiz oddiy bo'lim yaratiladi.
function parseRawTextToSegments(text: string): DraftSegment[] {
  const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
  const parsed: DraftSegment[] = [];

  for (const line of lines) {
    const parts = line.split("|").map(p => p.trim());
    const label = (parts[0] ?? "").replace(/^\d+[\.\)]\s*/, "").trim();
    if (!label) continue;

    const question = parts[1] ?? "";
    const correct_answer = parts[2] ?? "";
    const pointsRaw = parts[3];
    const points = pointsRaw && !isNaN(Number(pointsRaw)) ? Number(pointsRaw) : 10;

    parsed.push({
      label,
      weight: 1,
      hasQuestion: Boolean(question),
      question,
      correct_answer,
      points,
    });
  }

  return parsed.length > 0 ? parsed : [emptySegment()];
}

export default function WheelListPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [teamCount, setTeamCount] = useState(2);
  const [timeLimit, setTimeLimit] = useState<string>("30");
  const [segments, setSegments] = useState<DraftSegment[]>([emptySegment(), emptySegment(), emptySegment()]);
  const [saving, setSaving] = useState(false);
  const [mineOnly, setMineOnly] = useState(false);
  const [importMode, setImportMode] = useState(false);
  const [rawText, setRawText] = useState("");

  const { data: wheels = [], isLoading, error } = useQuery<WheelGame[]>({
    queryKey: ["wheel-games", mineOnly],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (mineOnly) params.set("mine", "true");
      return api<WheelGame[]>(`/wheel-games?${params.toString()}`);
    },
  });

  const resetForm = () => {
    setTitle(""); setTeamCount(2); setTimeLimit("30");
    setSegments([emptySegment(), emptySegment(), emptySegment()]);
    setImportMode(false); setRawText("");
  };

  const handleImportText = () => {
    const parsed = parseRawTextToSegments(rawText);
    setSegments(parsed);
    setImportMode(false);
    toast({ title: `${parsed.length} ta bo'lim ajratildi`, description: "Nomlari va savollarini tekshiring." });
  };

  const updateSegment = (i: number, patch: Partial<DraftSegment>) => {
    setSegments(ss => ss.map((s, si) => si === i ? { ...s, ...patch } : s));
  };

  const handleCreate = async () => {
    const clean = segments.filter(s => s.label.trim());
    if (!title.trim() || clean.length < 2) {
      toast({ variant: "destructive", title: "Kamida 2 ta bo'lim va nom kiriting" });
      return;
    }
    setSaving(true);
    try {
      await api("/wheel-games", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          team_count: teamCount,
          time_limit_seconds: timeLimit ? Number(timeLimit) : null,
          segments: clean.map(s => ({
            label: s.label.trim(),
            weight: s.weight,
            points: s.points,
            ...(s.hasQuestion && s.question.trim() ? { question: s.question.trim(), correct_answer: s.correct_answer.trim() } : {}),
          })),
        }),
      });
      resetForm(); setDialogOpen(false);
      qc.invalidateQueries({ queryKey: ["wheel-games"] });
    } catch (e) {
      toast({ variant: "destructive", title: "Saqlanmadi", description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const ochir = async (id: string) => {
    try { await api(`/wheel-games/${id}`, { method: "DELETE" }); }
    catch (e) { toast({ variant: "destructive", title: "O'chirib bo'lmadi", description: (e as Error).message }); return; }
    void qc.invalidateQueries({ queryKey: ["wheel-games"] });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-10">
      <Link href="/intellektual" className="orqaga-havola -ml-1 inline-flex min-h-11 items-center gap-1 pr-3 text-sm font-medium text-primary"><ChevronLeft className="h-5 w-5" /> Intellektual o'yinlar</Link>
      <BolimSarlavha rasm="oyinlar" nom="Omadli charxpalak" izoh="Charxpalak aylanadi, tushgan bo'limdan savol chiqadi" />

      <div className="flex gap-2">
        <Button onClick={() => setDialogOpen(true)} className="h-12 flex-1 text-base sm:flex-none"><Plus className="h-5 w-5" /> Yangi charxpalak</Button>
        <Button variant={mineOnly ? "default" : "outline"} aria-pressed={mineOnly} onClick={() => setMineOnly(!mineOnly)} className="h-12 shrink-0">Meniki</Button>
      </div>

      <Royxat rasm="oyinlar" yuklanmoqda={isLoading}
        bosh={error ? error.message : wheels.length === 0 && (mineOnly ? "Siz hali charxpalak yaratmagansiz" : "Hali charxpalak yaratilmagan")}>
        {wheels.map((w) => {
          const savollar = w.segments.filter((s) => s.question).length;
          return (
            <li key={w.id} className="flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm">
              <div className="flex items-start gap-2">
                <h2 className="min-w-0 flex-1 break-words text-lg font-bold leading-tight">{w.title}</h2>
                <AmalMenyu kim={w.title} amallar={[]} ochirish={w.created_by_login === user?.login ? { matn: "Charxpalak va uning savollari butunlay o'chadi.", bajar: () => void ochir(w.id) } : undefined} />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Yorliq>{w.segments.length} bo'lim</Yorliq>
                <Yorliq><Users className="mr-1 h-3.5 w-3.5" />{w.team_count} jamoa</Yorliq>
                {savollar > 0 && <Yorliq>{savollar} savol</Yorliq>}
                {w.time_limit_seconds && <Yorliq><Clock className="mr-1 h-3.5 w-3.5" />{w.time_limit_seconds} soniya</Yorliq>}
              </div>
              <p className="text-sm text-muted-foreground">{w.last_played_at ? `${w.play_count ?? 0} marta o'ynalgan, oxirgisi ${uzKun(w.last_played_at)}` : "Hali o'ynalmagan"}</p>
              <Button asChild className="mt-auto h-11 w-full"><Link href={`/games/wheel/${w.id}`}><Play className="h-4 w-4 fill-current" /> O'ynash</Link></Button>
            </li>
          );
        })}
      </Royxat>

      <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) resetForm(); }}>
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto [&>*]:min-w-0">
          <DialogHeader><DialogTitle>Yangi charxpalak</DialogTitle></DialogHeader>
          <div className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="ch-nom">O'yin nomi</Label>
              <Input id="ch-nom" placeholder="Tarix va geografiya" value={title} onChange={(e) => setTitle(e.target.value)} className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label>Jamoalar soni</Label>
              <Tanlov nom="Jamoalar soni" qiymat={String(teamCount)} tanla={(v) => setTeamCount(Number(v))} variantlar={[["2", "2 ta"], ["3", "3 ta"], ["4", "4 ta"]]} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ch-vaqt">Javob vaqti, soniya</Label>
              <Input id="ch-vaqt" type="number" inputMode="numeric" placeholder="30" value={timeLimit} onChange={(e) => setTimeLimit(e.target.value)} className="h-11" />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold">Bo'limlar va savollar</h3>
                <Button variant="outline" onClick={() => setImportMode(!importMode)} className="h-11"><FileText className="h-4 w-4" /> {importMode ? "Orqaga" : "Matndan"}</Button>
              </div>

              {importMode ? (
                <div className="space-y-3">
                  <Label htmlFor="ch-matn" className="block leading-relaxed">Har qatorga bitta bo'lim: nomi | savol | javob | ball. Savolsiz bo'lsa, faqat nomini yozing.</Label>
                  <Textarea id="ch-matn" rows={8} value={rawText} onChange={(e) => setRawText(e.target.value)} className="text-base"
                    placeholder={"Geografiya | Eng katta okean qaysi? | Tinch okeani | 15\nMatematika"} />
                  <Button onClick={handleImportText} disabled={!rawText.trim()} className="h-11 w-full">Bo'limlarga ajratish</Button>
                </div>
              ) : (
                <>
                  {segments.map((s, i) => (
                    <fieldset key={i} className="space-y-3 rounded-2xl border p-3">
                      <legend className="sr-only">{i + 1}-bo'lim</legend>
                      <div className="flex items-center gap-2">
                        <Input aria-label={`${i + 1}-bo'lim nomi`} placeholder={`${i + 1}-bo'lim nomi`} value={s.label} onChange={(e) => updateSegment(i, { label: e.target.value })} className="h-11 min-w-0 flex-1" />
                        <Button variant="ghost" aria-label={`${i + 1}-bo'limni olib tashlash`} onClick={() => setSegments((ss) => ss.filter((_, si) => si !== i))} className="h-11 w-11 shrink-0 p-0"><X className="h-5 w-5" /></Button>
                      </div>
                      <label className="flex min-h-11 items-center justify-between gap-3">
                        <span>Tushish ehtimoli <span className="block text-sm text-muted-foreground">Katta son ko'proq tushadi</span></span>
                        <Input type="number" inputMode="numeric" min={1} max={100} value={s.weight} onChange={(e) => updateSegment(i, { weight: Number(e.target.value) })} className="h-11 w-20 shrink-0 text-center" />
                      </label>
                      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
                        Savoli bor
                        <Switch checked={s.hasQuestion} onCheckedChange={(v) => updateSegment(i, { hasQuestion: v })} />
                      </label>
                      {s.hasQuestion && (
                        <div className="space-y-2">
                          <Input aria-label="Savol" placeholder="Savol" value={s.question} onChange={(e) => updateSegment(i, { question: e.target.value })} className="h-11" />
                          <Input aria-label="To'g'ri javob" placeholder="To'g'ri javob" value={s.correct_answer} onChange={(e) => updateSegment(i, { correct_answer: e.target.value })} className="h-11" />
                          <label className="flex items-center justify-between gap-3">Ball <Input type="number" inputMode="numeric" value={s.points} onChange={(e) => updateSegment(i, { points: Number(e.target.value) })} className="h-11 w-20 text-center" /></label>
                        </div>
                      )}
                    </fieldset>
                  ))}
                  <Button variant="outline" onClick={() => setSegments((ss) => [...ss, emptySegment()])} className="h-11 w-full"><Plus className="h-4 w-4" /> Bo'lim qo'shish</Button>
                </>
              )}
            </div>
            {!importMode && <Button className="h-12 w-full text-base" disabled={saving} onClick={handleCreate}>{saving && <Loader2 className="h-5 w-5 animate-spin" />} Charxpalakni yaratish</Button>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
