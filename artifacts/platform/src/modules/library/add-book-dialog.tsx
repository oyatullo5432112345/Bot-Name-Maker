// Elektron kitob qo'shish (PDF yoki audio) va kitob kartasini tahrirlash
import { useEffect, useState } from "react";
import { ImagePlus, Loader2, Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { useBandlik } from "@/lib/yangilanish";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ASOSIY, Muqova, ODDIY, Shell, type Book } from "./library-shared";
import { readDataUrl, shrinkCover } from "./muqova-rasm";
import { Savollar, chala, type QDraft } from "./savollar";

const MAX_MB = 20;
const MAX_TOTAL = 47_000_000; // server bitta so'rovda 50 MB gacha qabul qiladi (base64)
type Fayl = { mime: string; b64: string; nom: string };

/** Muqova rasmi: bosilsa kamera yoki galereya ochiladi, tanlangani shu yerda ko'rinadi */
export function MuqovaTanlash({ nom, url, onTanla }: { nom: string; url: string; onTanla: (rasm: string) => void }) {
  const { toast } = useToast();
  const tanla = async (f: File | undefined) => {
    if (!f) return;
    try { onTanla(await shrinkCover(f)); } catch { toast({ variant: "destructive", title: "Rasmni o'qib bo'lmadi", description: "Boshqa rasm tanlang" }); }
  };
  return (
    <label className="block w-24 shrink-0 cursor-pointer">
      {url ? <Muqova nom={nom} url={url} /> : (
        <span className="flex aspect-[2/3] w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed bg-muted/40 px-1 text-center text-xs font-medium leading-tight text-muted-foreground">
          <ImagePlus className="h-6 w-6 text-primary" /> Muqova rasmi
        </span>
      )}
      {url && <span className="mt-1 block text-center text-xs font-medium text-primary">Almashtirish</span>}
      <input type="file" accept="image/*" className="hidden" onChange={(e) => { void tanla(e.target.files?.[0]); e.target.value = ""; }} />
    </label>
  );
}

function FaylTanlash({ nom, fayl, accept, onTanla }: { nom: string; fayl: Fayl | null; accept: string; onTanla: (f: Fayl) => void }) {
  const { toast } = useToast();
  const tanla = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_MB * 1024 * 1024) { toast({ variant: "destructive", title: "Fayl juda katta", description: `Eng ko'pi ${MAX_MB} MB` }); return; }
    try { const url = await readDataUrl(f); onTanla({ mime: f.type, b64: url.slice(url.indexOf(",") + 1), nom: f.name }); }
    catch { toast({ variant: "destructive", title: "Faylni o'qib bo'lmadi" }); }
  };
  return (
    <label className={`${ODDIY} min-w-0 cursor-pointer border-dashed py-2`}>
      <Upload className="h-4 w-4 shrink-0 text-primary" /> <span className="min-w-0 break-all">{fayl?.nom ?? nom}</span>
      <input type="file" accept={accept} className="hidden" onChange={(e) => void tanla(e.target.files?.[0])} />
    </label>
  );
}

export function AddBookDialog({ book, onClose, onDone }: { /** Berilsa, shu kitob tahrirlanadi */ book?: Book; onClose: () => void; onDone: () => void }) {
  const { toast } = useToast();
  const [f, setF] = useState({ title: book?.title ?? "", author: book?.author ?? "", description: book?.description ?? "", janr: book?.janr ?? "", pdf_url: "", audio_url: "" });
  const [muqova, setMuqova] = useState("");
  const [pdf, setPdf] = useState<Fayl | null>(null);
  const [audio, setAudio] = useState<Fayl | null>(null);
  const [qs, setQs] = useState<QDraft[] | null>(book ? null : []);
  const [busy, setBusy] = useState(false);
  useBandlik(true);
  useEffect(() => { if (book) api<QDraft[]>(`/elib/books/${book.id}/savollar`).then(setQs, () => setQs([])); }, [book]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));

  const save = async () => {
    const xato = (title: string, description?: string) => toast({ variant: "destructive", title, description });
    if (!f.title.trim()) { xato("Kitob nomini yozing"); return; }
    if (!book && !pdf && !audio && !f.pdf_url.trim() && !f.audio_url.trim()) { xato("PDF yoki audio qo'shing", "Qog'oz kitob \"Maktab kitoblari\" bo'limida qo'shiladi"); return; }
    const notoliq = chala(qs ?? []);
    if (notoliq.length) { xato(`${notoliq.join(", ")}-savol to'liq emas`, "Savol va 4 ta variantni to'ldiring yoki savolni olib tashlang"); return; }
    if ((pdf?.b64.length ?? 0) + (audio?.b64.length ?? 0) > MAX_TOTAL) { xato("Fayllar birga juda katta", "PDF va audio birga 35 MB dan oshmasin yoki birini havola bilan qo'shing"); return; }
    setBusy(true);
    const { pdf_url, audio_url, ...karta } = f;
    const fayli = (x: Fayl | null) => (x ? { mime: x.mime, b64: x.b64 } : undefined);
    try {
      if (book) await api(`/elib/books/${book.id}`, { method: "PATCH", body: JSON.stringify({ ...karta, cover_url: muqova || undefined, questions: qs ?? undefined }) });
      else await api("/elib/books", { method: "POST", body: JSON.stringify({ ...karta, cover_url: muqova, pdf_url, audio_url, pdf_data: fayli(pdf), audio_data: fayli(audio), questions: qs ?? [] }) });
      toast({ title: book ? "Saqlandi" : "Kitob qo'shildi" });
      onDone();
    } catch (e) { xato("Bo'lmadi", (e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <Shell title={book ? "Kitobni tahrirlash" : "Elektron kitob qo'shish"} onClose={onClose} wide>
      <div className="flex gap-3">
        <MuqovaTanlash nom={f.title} url={muqova || (book?.cover_url ?? "")} onTanla={setMuqova} />
        <div className="min-w-0 flex-1 space-y-2">
          <Input className="h-11" placeholder="Kitob nomi" value={f.title} onChange={set("title")} />
          <Input className="h-11" placeholder="Muallif" value={f.author} onChange={set("author")} />
          <Input className="h-11" placeholder="Janri: hikoya, ertak, darslik" value={f.janr} maxLength={40} onChange={set("janr")} />
        </div>
      </div>
      {!book && (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            <FaylTanlash nom="PDF yuklash" fayl={pdf} accept="application/pdf,.pdf" onTanla={setPdf} />
            <Input className="h-11" placeholder="yoki PDF havolasi" value={f.pdf_url} onChange={set("pdf_url")} />
            <FaylTanlash nom="Audio yuklash" fayl={audio} accept="audio/*" onTanla={setAudio} />
            <Input className="h-11" placeholder="yoki audio havolasi" value={f.audio_url} onChange={set("audio_url")} />
          </div>
          <p className="text-sm text-muted-foreground">Kitob hamma maktabga ochiladi. Bitta fayl 20 MB dan oshmasin. Muallifi yoki nashriyoti ruxsat bergan kitobni yuklang.</p>
        </>
      )}
      <Textarea rows={3} placeholder="Kitob haqida qisqacha" value={f.description} onChange={set("description")} />
      {qs ? <Savollar qs={qs} setQs={setQs} /> : <Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" />}
      <button onClick={() => void save()} disabled={busy || !qs} className={ASOSIY}>{busy ? "Saqlanmoqda" : "Saqlash"}</button>
    </Shell>
  );
}
