import { useOrqaga } from "@/lib/orqaga";
import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { Check, ChevronLeft, Copy, FileText, Gift, HelpCircle, Loader2, Skull, TrendingDown, Upload, Zap } from "lucide-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { FormaKarta, FormaSahifa, Tanlov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useListClasses } from "@workspace/api-client-react";
import { api } from "@/lib/face";
import { useToast } from "@/hooks/use-toast";

type CellType = "question" | "bonus" | "penalty" | "lose" | "steal";
type QuestionVariant = "choice" | "open";

interface DraftCell {
  type: CellType;
  question: string;
  variant: QuestionVariant;
  options: string[];
  correct_index: number;
  correct_text: string;
  difficulty: "oson" | "orta" | "qiyin";
  points: number;
  steal_percent: number;
}

const TYPE_META: Record<CellType, { label: string; icon: typeof HelpCircle; color: string }> = {
  question: { label: "Savol", icon: HelpCircle, color: "border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  bonus: { label: "Bonus", icon: Gift, color: "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  penalty: { label: "Jarima", icon: TrendingDown, color: "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  lose: { label: "Yutqazish", icon: Skull, color: "border-red-500 bg-red-500/15 text-red-700 dark:text-red-300" },
  steal: { label: "O'g'irlash", icon: Zap, color: "border-purple-500 bg-purple-500/15 text-purple-700 dark:text-purple-300" },
};

const DEFAULT_POINTS = { oson: 10, orta: 20, qiyin: 30 };

const emptyCell = (): DraftCell => ({
  type: "question", question: "", variant: "choice", options: ["", "", "", ""], correct_index: 0, correct_text: "",
  difficulty: "orta", points: 20, steal_percent: 25,
});

function cellOptions(teamCount: 2 | 3) {
  return teamCount === 2 ? [8, 16] : [9, 18, 30];
}

export default function BoardGameNewPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { data: classesData } = useListClasses({ query: { queryKey: ["classes", "list"] } });
  const classNames = ((classesData as { name: string }[] | undefined) ?? []).map(c => c.name).sort();

  const [step, setStep] = useState<1 | 2>(1);
  useOrqaga(step === 2 ? () => setStep(1) : null);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [className, setClassName] = useState("__all__");
  const [teamCount, setTeamCount] = useState<2 | 3>(2);
  const [cellCount, setCellCount] = useState(8);
  const [cells, setCells] = useState<DraftCell[]>([]);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // AI Import Modali
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [rawText, setRawText] = useState("");
  const [copied, setCopied] = useState(false);

  const startBuilding = () => {
    setCells(Array.from({ length: cellCount }, () => emptyCell()));
    setStep(2);
  };

  const updateCell = (idx: number, patch: Partial<DraftCell>) => {
    setCells(cs => cs.map((c, i) => i === idx ? { ...c, ...patch } : c));
  };

  const updateOption = (idx: number, oi: number, val: string) => {
    setCells(cs => cs.map((c, i) => {
      if (i !== idx) return c;
      const options = [...c.options]; options[oi] = val;
      return { ...c, options };
    }));
  };

  // AI Promptini hosil qilish
  const generatedPrompt = `Menga ${subject || "Umumiy"} fani bo'yicha ${cellCount} ta savol tuzib ber. Format aynan quyidagicha bo'lsin:

1. Savol matni?
a) Variant A
b) Variant B
c) Variant C
d) Variant D
Javob: B

2. Keyingi savol?
a) Variant 1
b) Variant 2
c) Variant 3
d) Variant 4
Javob: A`;

  const copyPrompt = () => {
    navigator.clipboard.writeText(generatedPrompt);
    setCopied(true);
    toast({ title: "Topshiriq nusxalandi!", description: "ChatGPT yoki Gemini'ga yuborib, javobini oling." });
    setTimeout(() => setCopied(false), 2000);
  };

  // Matndan avto-to'ldirish — endi savol bloklaridan tashqari
  // BONUS / JARIMA / YUTQAZISH / OG'IRLASH kalit so'zlari bilan
  // maxsus katak turlarini ham ketma-ket joylash mumkin.
  const handleParseRawText = () => {
    if (!rawText.trim()) return;
    const blocks = rawText.trim().split(/\n\s*\n|\n(?=\d+[\.\)])/g).filter(b => b.trim().length > 0);

    setCells(prevCells => {
      const nextCells = [...prevCells];
      let ci = 0;

      for (const block of blocks) {
        if (ci >= nextCells.length) break;

        const lines = block.split("\n").map(l => l.trim()).filter(Boolean);
        if (lines.length === 0) continue;
        const firstLine = lines[0];

        const bonusMatch = firstLine.match(/^bonus\s*:?\s*(\d+)?/i);
        const jarimaMatch = firstLine.match(/^jarima\s*:?\s*(\d+)?/i);
        const ogirlashMatch = firstLine.match(/^o'?g'?irlash\s*:?\s*(\d+)?/i);
        const yutqazishMatch = firstLine.match(/^(?:yutqazish|mag'?lubiyat)\b/i);

        if (bonusMatch) {
          nextCells[ci] = { ...emptyCell(), type: "bonus", points: bonusMatch[1] ? Number(bonusMatch[1]) : 20 };
          ci++; continue;
        }
        if (jarimaMatch) {
          nextCells[ci] = { ...emptyCell(), type: "penalty", points: jarimaMatch[1] ? Number(jarimaMatch[1]) : 15 };
          ci++; continue;
        }
        if (ogirlashMatch) {
          nextCells[ci] = { ...emptyCell(), type: "steal", steal_percent: ogirlashMatch[1] ? Number(ogirlashMatch[1]) : 25 };
          ci++; continue;
        }
        if (yutqazishMatch) {
          nextCells[ci] = { ...emptyCell(), type: "lose" };
          ci++; continue;
        }

        // Aks holda — bu oddiy savol bloki (variantli yoki variantsiz bo'lishi mumkin)
        let questionText = firstLine.replace(/^\d+[\.\)]\s*/, "").trim();
        const options: string[] = [];
        let correctIndex = 0;
        let correctText = "";

        lines.slice(1).forEach(line => {
          const letterAnsMatch = line.match(/^(?:javob|javobi|ans|correct)\s*:?\s*([a-d1-4])\s*$/i);
          if (letterAnsMatch) {
            const val = letterAnsMatch[1]!.toLowerCase();
            if (val === 'a' || val === '1') correctIndex = 0;
            else if (val === 'b' || val === '2') correctIndex = 1;
            else if (val === 'c' || val === '3') correctIndex = 2;
            else if (val === 'd' || val === '4') correctIndex = 3;
            return;
          }

          const freeAnsMatch = line.match(/^(?:javob|javobi|ans|correct)\s*:\s*(.+)$/i);
          if (freeAnsMatch) {
            correctText = freeAnsMatch[1]!.trim();
            return;
          }

          const optMatch = line.match(/^([a-d1-4])[\.\)]\s*(.*)/i);
          if (optMatch) {
            options.push(optMatch[2]!.trim());
          } else {
            questionText += " " + line;
          }
        });

        const isOpen = options.length === 0;
        while (options.length < 4) options.push("");

        nextCells[ci] = {
          ...emptyCell(),
          type: "question",
          variant: isOpen ? "open" : "choice",
          question: questionText,
          options: isOpen ? ["", "", "", ""] : options.slice(0, 4),
          correct_index: isOpen ? 0 : Math.min(correctIndex, 3),
          correct_text: isOpen ? correctText : "",
        };
        ci++;
      }
      return nextCells;
    });

    setAiModalOpen(false);
    setRawText("");
    toast({ title: "Kataklar to'ldirildi!", description: "Turlari, savollari va ballarini tekshirib chiqing." });
  };

  const handleImportFile = async (file: File | null) => {
    if (!file) return;
    setImporting(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(",")[1] ?? "");
        reader.onerror = () => reject(new Error("Faylni o'qib bo'lmadi"));
        reader.readAsDataURL(file);
      });
      const questionCellCount = cells.filter(c => c.type === "question").length || cellCount;
      const { questions: imported } = await api<{ questions: { question: string; options: string[]; correct_index: number; difficulty: "oson"|"orta"|"qiyin" }[] }>("/board-games/import", {
        method: "POST",
        body: JSON.stringify({ file_base64: base64, media_type: file.type, count: questionCellCount }),
      });
      let qi = 0;
      setCells(cs => cs.map(c => {
        if (c.type !== "question" || qi >= imported.length) return c;
        const q = imported[qi++]!;
        return { ...c, question: q.question, variant: "choice", options: q.options, correct_index: q.correct_index, difficulty: q.difficulty, points: DEFAULT_POINTS[q.difficulty] };
      }));
      toast({ title: "Savollar yuklandi", description: `${Math.min(qi, imported.length)} ta savol to'ldirildi` });
    } catch (e) {
      toast({ variant: "destructive", title: "Savollar yuklanmadi", description: (e as Error).message });
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSave = async () => {
    if (!title.trim()) { toast({ variant: "destructive", title: "Sarlavhani kiriting" }); return; }
    const invalidQuestion = cells.find(c => c.type === "question" && (
      !c.question.trim() || (c.variant === "choice" ? c.options.some(o => !o.trim()) : !c.correct_text.trim())
    ));
    if (invalidQuestion) { toast({ variant: "destructive", title: "To'ldirilmagan savol bor", description: "Har bir savol katagida matn, va variantli bo'lsa barcha variantlar, variantsiz bo'lsa to'g'ri javob to'ldirilishi kerak" }); return; }

    setSaving(true);
    try {
      const { id } = await api<{ id: string }>("/board-games", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(), subject: subject.trim() || undefined,
          class_name: className === "__all__" ? null : className,
          team_count: teamCount, cell_count: cellCount,
          cells: cells.map((c, i) => ({
            position: i, type: c.type,
            ...(c.type === "question" ? {
              question: c.question, difficulty: c.difficulty, points: DEFAULT_POINTS[c.difficulty],
              ...(c.variant === "choice" ? { options: c.options, correct_index: c.correct_index } : { correct_text: c.correct_text }),
            } : {}),
            ...(c.type === "bonus" || c.type === "penalty" ? { points: c.points } : {}),
            ...(c.type === "steal" ? { steal_percent: c.steal_percent } : {}),
          })),
        }),
      });
      toast({ title: "O'yin yaratildi!" });
      setLocation(`/games/board/${id}`);
    } catch (e) {
      toast({ variant: "destructive", title: "Saqlanmadi", description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  if (step === 1) {
    return (
      <FormaSahifa rasm="oyinlar" nom="Yangi o'yin" izoh="Zukko jamoalar" orqaga={{ href: "/games/board", nom: "O'yinlar" }}>
        <FormaKarta>
          <div className="space-y-1.5">
            <Label htmlFor="oy-nom">O'yin nomi</Label>
            <Input id="oy-nom" placeholder="Matematika, 5-sinf" value={title} onChange={(e) => setTitle(e.target.value)} className="h-11" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="oy-fan">Fan</Label>
            <Input id="oy-fan" placeholder="Matematika" value={subject} onChange={(e) => setSubject(e.target.value)} className="h-11" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="oy-sinf">Sinf</Label>
            <Select value={className} onValueChange={setClassName}>
              <SelectTrigger id="oy-sinf" className="h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Hamma sinf uchun</SelectItem>
                {classNames.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Jamoalar soni</Label>
            <Tanlov nom="Jamoalar soni" qiymat={String(teamCount)} variantlar={[["2", "2 ta jamoa"], ["3", "3 ta jamoa"]]}
              tanla={(v) => { const n = Number(v) as 2 | 3; setTeamCount(n); setCellCount(cellOptions(n)[0]!); }} />
          </div>
          <div className="space-y-1.5">
            <Label>Kataklar soni</Label>
            <Tanlov nom="Kataklar soni" qiymat={String(cellCount)} tanla={(v) => setCellCount(Number(v))} variantlar={cellOptions(teamCount).map((n) => [String(n), `${n} ta`] as const)} />
          </div>
          <Button className="h-12 w-full text-base" onClick={startBuilding} disabled={!title.trim()}>Kataklarga o'tish</Button>
        </FormaKarta>
      </FormaSahifa>
    );
  }

  const tolgan = cells.filter((c) => c.type !== "question" || c.question.trim()).length;
  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-12">
      <button type="button" onClick={() => setStep(1)} className="orqaga-havola -ml-1 inline-flex min-h-11 items-center gap-1 pr-3 text-sm font-medium text-primary cursor-pointer"><ChevronLeft className="h-5 w-5" /> Sozlamalar</button>
      <BolimSarlavha rasm="oyinlar" nom={title} izoh={`${teamCount} jamoa, ${cellCount} katak. To'ldirildi: ${tolgan}/${cellCount}`} />

      <div className="grid gap-2 sm:grid-cols-2">
        <Button variant="outline" onClick={() => setAiModalOpen(true)} className="h-12"><FileText className="h-4 w-4" /> Matndan to'ldirish</Button>
        <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => void handleImportFile(e.target.files?.[0] ?? null)} />
        <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={importing} className="h-12">
          {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Rasm yoki PDF dan o'qish
        </Button>
      </div>

      <ol className="space-y-3">
        {cells.map((c, i) => (
          <li key={i} className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm">
            <h2 className="font-semibold">{i + 1}-katak</h2>
            <div role="group" aria-label={`${i + 1}-katak turi`} className="flex flex-wrap gap-1.5">
              {(Object.keys(TYPE_META) as CellType[]).map((t) => {
                const { icon: Icon, label, color } = TYPE_META[t];
                return (
                  <button key={t} type="button" aria-pressed={c.type === t} onClick={() => updateCell(i, { type: t })}
                    className={`flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors cursor-pointer ${c.type === t ? color : "text-muted-foreground hover:bg-muted"}`}>
                    <Icon className="h-4 w-4" /> {label}
                  </button>
                );
              })}
            </div>

            {c.type === "question" && (
              <div className="space-y-3">
                <Textarea aria-label={`${i + 1}-savol`} rows={2} placeholder="Savol" value={c.question} onChange={(e) => updateCell(i, { question: e.target.value })} className="text-base" />
                <Tanlov nom="Javob turi" qiymat={c.variant} tanla={(v) => updateCell(i, { variant: v })} variantlar={[["choice", "4 ta variant"], ["open", "Og'zaki javob"]]} />
                {c.variant === "choice" ? (
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">To'g'ri javobni belgilang</p>
                    {c.options.map((opt, oi) => (
                      <div key={oi} className="flex items-center gap-1">
                        <label className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center">
                          <input type="radio" name={`correct-${i}`} aria-label={`${oi + 1}-variant to'g'ri`} checked={c.correct_index === oi} onChange={() => updateCell(i, { correct_index: oi })} className="h-5 w-5 accent-primary" />
                        </label>
                        <Input aria-label={`${oi + 1}-variant`} placeholder={`${oi + 1}-variant`} value={opt} onChange={(e) => updateOption(i, oi, e.target.value)} className={`h-11 ${c.correct_index === oi ? "border-emerald-500" : ""}`} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <Input aria-label="To'g'ri javob" placeholder="To'g'ri javob (o'qituvchi uchun)" value={c.correct_text} onChange={(e) => updateCell(i, { correct_text: e.target.value })} className="h-11" />
                )}
                <Tanlov nom="Qiyinligi" qiymat={c.difficulty} tanla={(d) => updateCell(i, { difficulty: d, points: DEFAULT_POINTS[d] })}
                  variantlar={([["oson", "Oson"], ["orta", "O'rta"], ["qiyin", "Qiyin"]] as const).map(([d, nom]) => [d, `${nom}, ${DEFAULT_POINTS[d]}`] as const)} />
              </div>
            )}
            {(c.type === "bonus" || c.type === "penalty") && (
              <label className="flex items-center justify-between gap-3">{c.type === "bonus" ? "Qo'shiladigan ball" : "Ayiriladigan ball"}
                <Input type="number" inputMode="numeric" min={5} max={100} step={5} value={c.points} onChange={(e) => updateCell(i, { points: Number(e.target.value) })} className="h-11 w-24 text-center" /></label>
            )}
            {c.type === "steal" && (
              <label className="flex items-center justify-between gap-3">Raqibdan olinadigan foiz
                <Input type="number" inputMode="numeric" min={10} max={100} step={5} value={c.steal_percent} onChange={(e) => updateCell(i, { steal_percent: Number(e.target.value) })} className="h-11 w-24 text-center" /></label>
            )}
            {c.type === "lose" && <p className="text-muted-foreground">Bu katakni ochgan jamoaning ballari nolga tushadi.</p>}
          </li>
        ))}
      </ol>

      <Button className="h-12 w-full text-base" onClick={handleSave} disabled={saving}>{saving && <Loader2 className="h-5 w-5 animate-spin" />} Saqlash va boshlash</Button>

      <Dialog open={aiModalOpen} onOpenChange={setAiModalOpen}>
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto [&>*]:min-w-0">
          <DialogHeader><DialogTitle>Matndan to'ldirish</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2 rounded-2xl bg-muted p-4">
              <p>Savollarni ChatGPT yoki Gemini tuzib berishi mumkin: topshiriqni nusxalab, unga yuboring.</p>
              <Button variant="outline" onClick={copyPrompt} className="h-11 w-full bg-background">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Nusxalandi" : "Topshiriqni nusxalash"}</Button>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="oy-matn">Savollar matni</Label>
              <Textarea id="oy-matn" rows={9} value={rawText} onChange={(e) => setRawText(e.target.value)} className="text-base"
                placeholder={"1. O'zbekiston poytaxti qaysi?\na) Samarqand\nb) Toshkent\nc) Buxoro\nd) Xiva\nJavob: B"} />
            </div>
            <Button onClick={handleParseRawText} disabled={!rawText.trim()} className="h-12 w-full text-base">Kataklarga joylash</Button>
            <details className="rounded-2xl border p-4">
              <summary className="min-h-6 cursor-pointer font-medium">Maxsus kataklar qanday yoziladi?</summary>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="font-semibold">BONUS: 20</dt><dd>ball qo'shiladi</dd>
                <dt className="font-semibold">JARIMA: 15</dt><dd>ball ayiriladi</dd>
                <dt className="font-semibold">OG'IRLASH: 30</dt><dd>raqibdan 30 foiz olinadi</dd>
                <dt className="font-semibold">YUTQAZISH</dt><dd>ballar nolga tushadi</dd>
              </dl>
              <p className="mt-3 text-sm text-muted-foreground">Har birini alohida qatorga yozing, oralarida bo'sh qator qoldiring. Variantsiz savolda faqat savol va "Javob: matn" yoziladi.</p>
            </details>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
