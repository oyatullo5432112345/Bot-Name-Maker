// Sinflar sahifasidagi "Fayl orqali ommaviy qo'shish" bo'limi.
// Fayl → tahlil (yangi / to'ldiriladi / joyida / rad) → tasdiqlash → saqlash → Kirish IDlari. Yuklangan ro'yxatlar shu yerda saqlanadi.

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Fold } from "@/components/fold";
import { Sorov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  FileSpreadsheet, Upload, Download, Loader2, CheckCircle2, AlertTriangle, Info, RotateCcw,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { idlarYukla, parseImportFile, royxatYukla, shablonYukla, type ImportRow } from "./bulk-import-file";

interface Analyzed {
  index: number;
  class_name: string;
  full_name: string;
  birth_date: string;
  gender: string;
  status: "new" | "update" | "exists" | "rejected";
  reason: string;
}
interface PreviewResp {
  rows: Analyzed[];
  new_classes: string[];
  counts: { new: number; update: number; exists: number; rejected: number };
}
interface CommitResp {
  classes_created: string[];
  created: { full_name: string; class_name: string; login_id: string }[];
  updated: number;
  errors: { full_name: string; error: string }[];
  counts: { new: number; update: number; exists: number; rejected: number };
}

const STATUS_STYLE: Record<Analyzed["status"], { label: string; cls: string }> = {
  new: { label: "Yangi", cls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" },
  update: { label: "To'ldiriladi", cls: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30" },
  exists: { label: "Joyida", cls: "bg-muted text-muted-foreground" },
  rejected: { label: "Olinmaydi", cls: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30" },
};

interface Yuklangan { id: string; fayl: string; kim: string; qator: number; vaqt: string; natija: { qoshildi?: number; toldirildi?: number } }

export function BulkImportSection() {
  const qc = useQueryClient();
  const [fileName, setFileName] = useState("");
  const [parsing, setParsing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [preview, setPreview] = useState<PreviewResp | null>(null);
  const [result, setResult] = useState<CommitResp | null>(null);

  const call = <T,>(path: string, body: unknown) => api<T>(path, { method: "POST", body: JSON.stringify(body) });
  const { data: tarix = [] } = useQuery<Yuklangan[]>({ queryKey: ["bulk-tarix"], queryFn: () => api("/bulk/tarix"), retry: false });

  const reset = () => {
    setFileName("");
    setRows([]);
    setPreview(null);
    setResult(null);
  };

  const onFile = async (file: File) => {
    setParsing(true);
    setResult(null);
    setPreview(null);
    setFileName(file.name);
    try {
      const parsed = await parseImportFile(file);
      if (parsed.length === 0) throw new Error("Faylda qator topilmadi");
      setRows(parsed);
      setPreview(await call<PreviewResp>("/bulk/preview", { rows: parsed }));
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
      setRows([]);
    } finally {
      setParsing(false);
    }
  };

  const commit = async () => {
    if (!preview || !ish) return;
    setBusy(true);
    try {
      const r = await call<CommitResp>("/bulk/commit", { rows, fayl: fileName });
      setResult(r);
      setPreview(null);
      toast({ title: "Ro'yxat saqlandi", description: `${r.created.length} ta qo'shildi, ${r.updated} tasi to'ldirildi` });
      await qc.invalidateQueries();
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const ish = preview ? preview.counts.new + preview.counts.update : 0;
  const tugma = !preview ? "" : [preview.counts.new && `${preview.counts.new} ta qo'shish`, preview.counts.update && `${preview.counts.update} ta to'ldirish`].filter(Boolean).join(", ") || "O'zgarish yo'q";
  // Ish talab qiladigani oldin, joyida turgani oxirida
  const tartib = { new: 0, update: 1, rejected: 2, exists: 3 };

  return (
    <Fold icon={<FileSpreadsheet className="h-5 w-5" />} title="Excel ro'yxatdan yuklash" hint="O'quvchi qo'shish va ma'lumotini to'ldirish">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Maktab ro'yxatini (E-maktab Excel fayli ham bo'ladi) yuklang. Ismlar o'zi tartiblanadi, tug'ilgan sana va jinsi saqlanadi, bor o'quvchi takror qo'shilmaydi. Faqat <b>5–11 sinflar</b>.
          </p>
          <Button variant="outline" size="sm" className="shrink-0" onClick={shablonYukla}><Download className="w-4 h-4 mr-2" /> Namuna fayl</Button>
        </div>

        {!preview && !result && (
          <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 cursor-pointer hover:bg-muted/40 transition">
            {parsing ? <Loader2 className="w-8 h-8 animate-spin text-primary" /> : <Upload className="w-8 h-8 text-muted-foreground" />}
            <span className="text-sm font-medium">{parsing ? "Tahlil qilinmoqda…" : "Excel yoki CSV faylni tanlang"}</span>
            <span className="text-xs text-muted-foreground">.xlsx, .xls, .csv</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              disabled={parsing}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onFile(f);
                e.target.value = "";
              }}
            />
          </label>
        )}

        {preview && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">{fileName}:</span>
              <Badge variant="outline" className={STATUS_STYLE.new.cls}>Yangi: {preview.counts.new}</Badge>
              <Badge variant="outline" className={STATUS_STYLE.update.cls}>To'ldiriladi: {preview.counts.update}</Badge>
              <Badge variant="outline" className={STATUS_STYLE.exists.cls}>Joyida: {preview.counts.exists}</Badge>
              {preview.counts.rejected > 0 && <Badge variant="outline" className={STATUS_STYLE.rejected.cls}>Olinmaydi: {preview.counts.rejected}</Badge>}
              {preview.new_classes.length > 0 && (
                <span className="text-xs text-muted-foreground">
                  Yangi sinflar: {preview.new_classes.join(", ")}
                </span>
              )}
            </div>

            <ul className="max-h-96 divide-y overflow-y-auto rounded-xl border px-3 text-sm">
              {[...preview.rows].sort((a, b) => tartib[a.status] - tartib[b.status]).map((r) => (
                <li key={r.index} className="flex items-start justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block break-words font-medium">{r.full_name}</span>
                    <span className="text-muted-foreground">{r.class_name}{r.reason && `, ${r.reason}`}</span>
                  </span>
                  <Badge variant="outline" className={`shrink-0 ${STATUS_STYLE[r.status].cls}`}>{STATUS_STYLE[r.status].label}</Badge>
                </li>
              ))}
            </ul>

            <div className="flex flex-col sm:flex-row gap-2 sm:justify-end">
              <Button variant="outline" onClick={reset} disabled={busy}>
                <RotateCcw className="w-4 h-4 mr-2" /> Boshqa fayl
              </Button>
              <Button onClick={() => setAsk(true)} disabled={busy || !ish}>
                {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                {tugma}
              </Button>
            </div>
          </div>
        )}

        {result && (
          <div className="space-y-3">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm space-y-1">
              <div className="font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Yakunlandi
              </div>
              <div>Qo'shildi: <b>{result.created.length}</b>, to'ldirildi: <b>{result.updated}</b>{result.classes_created.length > 0 && <>, yangi sinf: <b>{result.classes_created.join(", ")}</b></>}</div>
              <div className="text-muted-foreground">O'zgarmadi: {result.counts.exists}, olinmadi: {result.counts.rejected}</div>
              {result.errors.length > 0 && (
                <div className="text-rose-600 dark:text-rose-400 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" /> Xatolik: {result.errors.length} ta
                </div>
              )}
            </div>

            {result.created.length > 0 && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 space-y-2">
                <div className="flex items-start gap-2 text-sm">
                  <Info className="w-4 h-4 mt-0.5 text-amber-600 shrink-0" />
                  <span>
                    Yangi o'quvchilar shu ID bilan ro'yxatdan o'tadi. ID lar keyin "Kirish IDlari" bo'limida ham turadi.
                  </span>
                </div>
                <Button onClick={() => idlarYukla(result.created)}>
                  <Download className="w-4 h-4 mr-2" /> Kirish IDlarini yuklab olish
                </Button>
              </div>
            )}

            <div className="flex justify-end">
              <Button variant="outline" onClick={reset}>
                <RotateCcw className="w-4 h-4 mr-2" /> Yangi fayl yuklash
              </Button>
            </div>
          </div>
        )}

        {tarix.length > 0 && !preview && (
          <div>
            <h3 className="text-sm font-semibold">Yuklangan ro'yxatlar</h3>
            <ul className="mt-1 max-h-60 divide-y overflow-y-auto text-sm">
              {tarix.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-medium">{t.fayl || "Ro'yxat"}</span>
                    <span className="block text-muted-foreground">{t.vaqt}, {t.kim}. {t.qator} qator, {t.natija.qoshildi ?? 0} ta qo'shilgan, {t.natija.toldirildi ?? 0} ta to'ldirilgan</span>
                  </span>
                  <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label="Excel qilib yuklab olish"
                    onClick={() => void api<ImportRow[]>(`/bulk/tarix/${t.id}`).then((q) => royxatYukla(q, `royxat-${t.vaqt.slice(0, 10)}.xlsx`), (e: Error) => toast({ variant: "destructive", title: "Xatolik", description: e.message }))}>
                    <Download className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <Sorov savol={ask && preview ? "Ro'yxat saqlansinmi?" : null} tugma="Saqlash" xavfsiz yop={() => setAsk(false)} bajar={() => void commit()}
        matn={`${tugma}.${preview?.new_classes.length ? ` Yangi sinflar ochiladi: ${preview.new_classes.join(", ")}.` : ""}`} />
    </Fold>
  );
}
