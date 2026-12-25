// Kutubxona sahifasi va oynalari uchun umumiy: tugmalar, turlar, oyna qobig'i, yuklash
import { useEffect, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { API_BASE, api } from "@/lib/face";

const TUGMA = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-colors disabled:opacity-50 ";
export const ASOSIY = TUGMA + "bg-primary text-primary-foreground hover:bg-primary/90";
export const ODDIY = TUGMA + "border bg-background hover:bg-muted";
/** Oynalardagi bitta qator */
export const QATOR = "rounded-xl border bg-muted/40 px-3 py-2.5";

export interface Borrow { id: string; borrowed_at: string; due_at: string; returned_at: string | null; quiz_passed: boolean; quiz_score: number }
export interface Book {
  id: string; title: string; author: string; cover_url: string; pdf_url: string; audio_url: string;
  pdf_uploaded: boolean; audio_uploaded: boolean;
  excerpt: string; description: string; question_count: number; pass_score: number; my_borrow: Borrow | null;
  /** Hamma maktabga ochiq: olinmaydi, darhol o'qiladi */
  ochiq: boolean; fond: boolean; oqish: Oqish | null;
  sahifa: number | null; janr: string; sinf: string; manba: string; litsenziya: string;
}
export interface Oqish { sahifa: number; sahifalar: number; oqilgan: number; xatchoplar: number[]; belgilar: Belgi[]; soniya: number; tugatdi: boolean }
/** Rangli marker izi: t va p sahifaning tepasi va pasti (0..1), r rang raqami, m belgilangan matn boshi */
export interface Belgi { s: number; t: number; p: number; r: number; m: string }

/** O'qilgan vaqt: "1 soat 5 daq" */
export function vaqti(soniya: number): string {
  const d = Math.floor(soniya / 60), s = Math.floor(d / 60);
  return s ? `${s} soat ${d % 60} daq` : `${d} daq`;
}
export interface BooksResp { books: Book[]; locked: boolean; borrow_days: number; quiz_total: number; can_manage: boolean; hammaga: boolean }

export const localTime = (iso: string, dateOnly = false) =>
  new Date(iso).toLocaleString("sv-SE", { timeZone: "Asia/Tashkent" }).slice(0, dateOnly ? 10 : 16);

const fileUrl = (id: string, kind: "pdf" | "audio") => `${API_BASE}/elib/file/${id}/${kind}?t=${encodeURIComponent(localStorage.getItem("talim_auth_token") ?? "")}`;
export const pdfOf = (b: Book) => b.pdf_url || (b.pdf_uploaded ? fileUrl(b.id, "pdf") : "");
export const audioOf = (b: Book) => b.audio_url || (b.audio_uploaded ? fileUrl(b.id, "audio") : "");

/** Kitobni (qayta) olish mumkinmi: testi yo'q kitob topshirilgach yana olinadi */
export const canBorrow = (b: Book) => !b.my_borrow || (!!b.my_borrow.returned_at && !b.my_borrow.quiz_passed && b.question_count === 0);

/** O'qilgan sahifalar foizi */
export const foizi = (b: Book) => (b.oqish ? Math.min(100, Math.round((b.oqish.oqilgan / b.oqish.sahifalar) * 100)) : 0);

export function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<T>(path).then(setData, (e: Error) => setError(e.message)); }, [path]);
  return { data, error };
}

export function Pending({ error }: { error: string }) {
  return (
    <div className="flex justify-center p-8 text-center text-sm">
      {error ? <p className="text-red-600 dark:text-red-400">{error}</p> : <Loader2 className="h-6 w-6 animate-spin text-primary" />}
    </div>
  );
}

export const Bosh = ({ children }: { children: ReactNode }) => <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>;

/** Holat yorlig'i: test natijasi, topshirilgan yoki o'qilmoqda */
export function StatusChip({ h }: { h: { quiz_passed: boolean; quiz_score: number; question_count: number; returned_at: string | null; oqilgan?: number | null; sahifalar?: number | null; soniya?: number | null } }) {
  const [matn, rang] = h.quiz_passed ? [`Testdan o'tgan, ${h.quiz_score}/${h.question_count}`, "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"]
    : h.sahifalar ? [`${h.oqilgan} / ${h.sahifalar} sahifa${h.soniya && h.soniya >= 60 ? `, ${vaqti(h.soniya)}` : ""}`, "bg-blue-500/15 text-blue-700 dark:text-blue-300"]
    : h.returned_at ? ["Topshirilgan", "bg-muted text-muted-foreground"]
    : ["O'qilmoqda", "bg-amber-500/15 text-amber-700 dark:text-amber-300"];
  return <span className={`inline-block shrink-0 rounded-lg px-2 py-0.5 text-xs font-semibold ${rang}`}>{matn}</span>;
}

const YUZLAR = ["from-blue-500 to-blue-800", "from-emerald-500 to-emerald-800", "from-amber-500 to-orange-700", "from-rose-500 to-rose-800", "from-cyan-500 to-cyan-800"];

/** Muqova: rasm bo'lmasa yoki ochilmasa, kitob nomi yozilgan rangli muqova */
export function Muqova({ nom, url, kichik }: { nom: string; url: string; kichik?: boolean }) {
  const [xato, setXato] = useState(false);
  const rang = YUZLAR[[...nom].reduce((a, h) => a + h.charCodeAt(0), 0) % YUZLAR.length];
  return (
    <span aria-hidden className={`relative block overflow-hidden bg-gradient-to-br shadow-md ${kichik ? "h-16 w-11 shrink-0 rounded-md" : "aspect-[2/3] w-full rounded-xl"} ${rang}`}>
      {url && !xato
        ? <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setXato(true)} />
        : <span className={`flex h-full items-center justify-center text-center font-bold text-white ${kichik ? "text-lg" : "break-words p-3 pl-5 text-lg leading-snug"}`}>{kichik ? nom[0] : nom}</span>}
      <span className={`absolute inset-y-0 left-0 bg-black/20 ${kichik ? "w-1" : "w-2"}`} />
    </span>
  );
}

export function Shell({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent aria-describedby={undefined} className={`max-h-[90vh] grid-cols-1 overflow-y-auto ${wide ? "max-w-xl" : "max-w-md"}`}>
        <DialogHeader><DialogTitle className="break-words px-6 leading-snug">{title}</DialogTitle></DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
