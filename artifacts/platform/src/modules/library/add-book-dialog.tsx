// Yangi kitob qo'shish: muqova, PDF, audio va test savollari
import { useState, type CSSProperties } from "react";
import { Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { CREAM, GOLD, Shell, TEAL, btn } from "./library-shared";

const MAX_MB = 20;
const MAX_TOTAL = 47_000_000; // server bitta so'rovda 50 MB gacha qabul qiladi (base64)

const readDataUrl = (file: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("o'qilmadi")); r.readAsDataURL(file); });

async function fileToParts(file: File): Promise<{ mime: string; b64: string }> {
  const url = await readDataUrl(file);
  return { mime: file.type, b64: url.slice(url.indexOf(",") + 1) };
}

/** Telefon surati bir necha MB bo'ladi: muqova uchun 480px kifoya */
async function shrinkCover(file: File): Promise<string> {
  const img = new Image();
  img.src = await readDataUrl(file);
  await img.decode();
  const scale = Math.min(1, 480 / img.naturalWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

interface QDraft { q: string; options: string[]; correct: number }
export function AddBookDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { toast } = useToast();
  const [f, setF] = useState({ title: "", author: "", cover_url: "", pdf_url: "", audio_url: "", excerpt: "", description: "" });
  const [coverData, setCoverData] = useState("");
  const [coverName, setCoverName] = useState("");
  const [pdfFile, setPdfFile] = useState<{ mime: string; b64: string } | null>(null);
  const [pdfName, setPdfName] = useState("");
  const [audioFile, setAudioFile] = useState<{ mime: string; b64: string } | null>(null);
  const [audioName, setAudioName] = useState("");
  const [qs, setQs] = useState<QDraft[]>(Array.from({ length: 10 }, () => ({ q: "", options: ["", "", "", ""], correct: 0 })));
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const setQ = (i: number, patch: Partial<QDraft>) => setQs((p) => p.map((q, n) => n === i ? { ...q, ...patch } : q));
  const setOpt = (i: number, oi: number, v: string) => setQs((p) => p.map((q, n) => n === i ? { ...q, options: q.options.map((o, k) => k === oi ? v : o) } : q));

  const pick = async (file: File | null, kind: "cover" | "pdf" | "audio") => {
    if (!file) return;
    if (file.size > MAX_MB * 1024 * 1024) { toast({ variant: "destructive", title: "Fayl juda katta", description: `Eng ko'pi ${MAX_MB} MB` }); return; }
    try {
      if (kind === "cover") { setCoverData(await shrinkCover(file)); setCoverName(file.name); }
      else { const parts = await fileToParts(file); if (kind === "pdf") { setPdfFile(parts); setPdfName(file.name); } else { setAudioFile(parts); setAudioName(file.name); } }
    } catch { toast({ variant: "destructive", title: "Faylni o'qib bo'lmadi" }); }
  };

  const save = async () => {
    if (!f.title.trim()) { toast({ variant: "destructive", title: "Sarlavha kerak" }); return; }
    // Yarim to'ldirilgan savol jimgina tashlab yuborilmaydi
    const touched = qs.map((q, i) => ({ ...q, n: i + 1 })).filter((q) => q.q.trim() || q.options.some((o) => o.trim()));
    const unfinished = touched.filter((q) => !q.q.trim() || q.options.some((o) => !o.trim()));
    if (unfinished.length) { toast({ variant: "destructive", title: `${unfinished.map((q) => q.n).join(", ")}-savol to'liq emas`, description: "Savol va 4 ta variantni to'ldiring yoki savolni bo'shating" }); return; }
    const questions = touched.map(({ q, options, correct }) => ({ q, options, correct }));
    if ((pdfFile?.b64.length ?? 0) + (audioFile?.b64.length ?? 0) > MAX_TOTAL) { toast({ variant: "destructive", title: "Fayllar birga juda katta", description: "PDF va audio birga 35 MB dan oshmasin yoki birini havola bilan qo'shing" }); return; }
    setBusy(true);
    try {
      await api("/elib/books", { method: "POST", body: JSON.stringify({
        ...f, cover_url: coverData || f.cover_url,
        pdf_data: pdfFile ?? undefined, audio_data: audioFile ?? undefined, questions,
      }) });
      toast({ title: "Kitob qo'shildi", description: `${questions.length} ta savol bilan` }); onDone();
    }
    catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBusy(false); }
  };

  const inp: CSSProperties = { width: "100%", borderRadius: 9, padding: "8px 10px", background: "rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.12)", color: CREAM, fontSize: 13, marginBottom: 8 };
  const fileBtn: CSSProperties = { display: "inline-flex", alignItems: "center", gap: 6, borderRadius: 9, padding: "8px 12px", background: "rgba(30,168,150,0.15)", border: `1px dashed ${TEAL}88`, color: CREAM, fontSize: 12.5, cursor: "pointer", whiteSpace: "nowrap" };
  return (
    <Shell title="Yangi kitob" onClose={onClose} wide>
      <input style={inp} placeholder="Kitob nomi *" value={f.title} onChange={(e) => set("title", e.target.value)} />
      <input style={inp} placeholder="Muallif" value={f.author} onChange={(e) => set("author", e.target.value)} />

      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
        {coverData && <img src={coverData} alt="" style={{ width: 40, height: 54, borderRadius: 6, objectFit: "cover", flexShrink: 0 }} />}
        <label style={fileBtn}><Upload size={14} /> {coverName || "Muqova rasmini yuklash"}
          <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => void pick(e.target.files?.[0] ?? null, "cover")} /></label>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
        <label style={fileBtn}><Upload size={14} /> {pdfName || "PDF yuklash"}
          <input type="file" accept="application/pdf,.pdf" style={{ display: "none" }} onChange={(e) => void pick(e.target.files?.[0] ?? null, "pdf")} /></label>
        <span style={{ fontSize: 11, color: "rgba(243,238,226,0.4)" }}>yoki</span>
        <input style={{ ...inp, marginBottom: 0, flex: 1, minWidth: 140 }} placeholder="PDF havolasi (ixtiyoriy)" value={f.pdf_url} onChange={(e) => set("pdf_url", e.target.value)} />
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
        <label style={fileBtn}><Upload size={14} /> {audioName || "Audio yuklash"}
          <input type="file" accept="audio/*" style={{ display: "none" }} onChange={(e) => void pick(e.target.files?.[0] ?? null, "audio")} /></label>
        <span style={{ fontSize: 11, color: "rgba(243,238,226,0.4)" }}>yoki</span>
        <input style={{ ...inp, marginBottom: 0, flex: 1, minWidth: 140 }} placeholder="Audio havolasi (ixtiyoriy)" value={f.audio_url} onChange={(e) => set("audio_url", e.target.value)} />
      </div>

      <textarea style={{ ...inp, resize: "vertical" }} rows={2} placeholder="Kitob haqida qisqacha" value={f.description} onChange={(e) => set("description", e.target.value)} />
      <textarea style={{ ...inp, resize: "vertical" }} rows={2} placeholder="Parcha (kitobdan qisqa ko'chirma)" value={f.excerpt} onChange={(e) => set("excerpt", e.target.value)} />
      <p style={{ fontSize: 11.5, color: "rgba(243,238,226,0.5)", margin: "2px 0 8px" }}>PDF va audio <b>ixtiyoriy</b> — bo'lmasa, qo'shmang. Fayl eng ko'pi {MAX_MB} MB. Testda to'g'ri javobni yashil doira bilan belgilang. O'tish uchun savollarning yarmidan ko'pi to'g'ri bo'lishi kerak.</p>

      <div style={{ fontSize: 13, fontWeight: 700, margin: "6px 0 8px", color: GOLD }}>Test savollari (10 tagacha). Savol bo'lmasa, o'quvchi kitobni topshirib yangisini oladi</div>
      {qs.map((q, i) => (
        <div key={i} style={{ borderRadius: 12, padding: 10, marginBottom: 8, background: "rgba(0,0,0,0.18)", border: "1px solid rgba(255,255,255,0.06)" }}>
          <input style={{ ...inp, marginBottom: 6 }} placeholder={`${i + 1}-savol`} value={q.q} onChange={(e) => setQ(i, { q: e.target.value })} />
          {q.options.map((o, oi) => (
            <div key={oi} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
              <button onClick={() => setQ(i, { correct: oi })} title="To'g'ri javob" style={{ width: 20, height: 20, borderRadius: 999, flexShrink: 0, cursor: "pointer", border: q.correct === oi ? `2px solid ${TEAL}` : "1px solid rgba(255,255,255,0.25)", background: q.correct === oi ? TEAL : "transparent" }} />
              <input style={{ ...inp, marginBottom: 0 }} placeholder={`Variant ${oi + 1}${q.correct === oi ? " (to'g'ri)" : ""}`} value={o} onChange={(e) => setOpt(i, oi, e.target.value)} />
            </div>
          ))}
        </div>
      ))}
      <button onClick={() => void save()} disabled={busy} style={{ ...btn(`linear-gradient(135deg, ${TEAL}, ${GOLD})`), width: "100%", marginTop: 4 }}>{busy ? "…" : "Kitobni saqlash"}</button>
    </Shell>
  );
                                                                            }
