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

export interface Borrow { id: string; borrowed_at: string; due_at: string; returned_at: string | null; quiz_passed: boolean; quiz_score: number; /** Qog'oz kitobni bergan maktab */ nusxa_maktab: number | null }
/** Bitta maktabdagi qog'oz nusxalar: jami va bo'shi */
export interface Nusxa { maktab_id: number; nom: string; soni: number; bosh: number }
export interface Maktab { id: number; nom: string }
export interface Ariza { id: string; book_id: string; maktab_id: number; maktab: string; yuborildi: string; tugaydi: string }
export interface Book {
  id: string; title: string; author: string; cover_url: string; pdf_url: string; audio_url: string;
  pdf_uploaded: boolean; audio_uploaded: boolean;
  excerpt: string; description: string; question_count: number; pass_score: number; my_borrow: Borrow | null;
  /** Elektron nusxasi bor: olinmaydi, darhol o'qiladi */
  ochiq: boolean; fond: boolean; nusxalar: Nusxa[]; /** Shu maktab qo'shgan: tahrirlash va o'chirish mumkin */ meniki: boolean; oqish: Oqish | null;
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
export interface BooksResp {
  books: Book[]; borrow_days: number; quiz_total: number; can_manage: boolean;
  /** O'z maktabi; admin maktab tanlamagan bo'lsa null */ maktab: number | null; /** Faqat shu admin uchun: kitob qaysi maktabniki ekanini tanlaydi */ maktablar: Maktab[];
  ariza: Ariza | null; /** Yangi kitob olishga nima to'sqinlik qilyapti */ tosiq: "qolida" | "testi" | null;
}

export const localTime = (iso: string, dateOnly = false) =>
  new Date(iso).toLocaleString("sv-SE", { timeZone: "Asia/Tashkent" }).slice(0, dateOnly ? 10 : 16);

const fileUrl = (id: string, kind: "pdf" | "audio") => `${API_BASE}/elib/file/${id}/${kind}?t=${encodeURIComponent(localStorage.getItem("talim_auth_token") ?? "")}`;
export const pdfOf = (b: Book) => b.pdf_url || (b.pdf_uploaded ? fileUrl(b.id, "pdf") : "");
export const audioOf = (b: Book) => b.audio_url || (b.audio_uploaded ? fileUrl(b.id, "audio") : "");

/** O'quvchining qo'lida turgan qog'oz kitob */
export const qolidami = (b: Book) => !!b.my_borrow?.nusxa_maktab && !b.my_borrow.returned_at;
/** Qog'ozi topshirilgan, testi qolgan */
export const testiQolgan = (b: Book) => !!b.my_borrow?.nusxa_maktab && !!b.my_borrow.returned_at && !b.my_borrow.quiz_passed && b.question_count > 0;
export const qolganKun = (muddat: string) => Math.ceil((new Date(muddat).getTime() - Date.now()) / 86_400_000);
export const sana = (iso: string) => localTime(iso, true).split("-").reverse().join(".");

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
    : ["Qo'lida", "bg-amber-500/15 text-amber-700 dark:text-amber-300"];
  return <span className={`inline-block shrink-0 rounded-lg px-2 py-0.5 text-xs font-semibold ${rang}`}>{matn}</span>;
}

// Suratsiz kitob uchun muqova: matosi, gardishi va naqshi nomiga qarab tanlanadi, bir kitob doim bir xil ko'rinadi
const MATO = ["#1f3f77", "#1d5b46", "#7a2a2e", "#5a3a1c", "#4a2a63", "#11566b", "#8a4a16", "#37424f"];
const NAQSH = [
  // Girih yulduzi, islimiy barg, to'lqin, romb
  "<path d='M20 4l4.7 11.3L36 20l-11.3 4.7L20 36l-4.7-11.3L4 20l11.3-4.7z M8.7 8.7h22.6v22.6H8.7z'/>",
  "<path d='M20 38C8 30 8 14 20 2c12 12 12 28 0 36zM20 2v36M0 20c8-6 14-6 20 0 6 6 12 6 20 0'/>",
  "<path d='M0 10c10-10 10 10 20 0s10 10 20 0M0 30c10-10 10 10 20 0s10 10 20 0'/>",
  "<path d='M20 0l20 20-20 20L0 20zM20 10l10 10-10 10-10-10z'/>",
];
export function muqovaTuri(nom: string): { mato: string; naqsh: string } {
  const n = [...nom].reduce((a, h) => (a * 31 + h.codePointAt(0)!) >>> 0, 7);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40' fill='none' stroke='#e8c877'>${NAQSH[(n >>> 4) % NAQSH.length]}</svg>`;
  return { mato: MATO[n % MATO.length]!, naqsh: `url("data:image/svg+xml,${encodeURIComponent(svg)}")` };
}

/** Muqova: rasm bo'lmasa yoki ochilmasa, kitob nomi yozilgan naqshli muqova */
export function Muqova({ nom, muallif, url, kichik }: { nom: string; muallif?: string; url: string; kichik?: boolean }) {
  const [xato, setXato] = useState("");
  const { mato, naqsh } = muqovaTuri(nom);
  return (
    <span aria-hidden className={`relative block overflow-hidden shadow-md ${kichik ? "h-16 w-11 shrink-0 rounded-md" : "aspect-[2/3] w-full rounded-xl"}`} style={{ background: mato }}>
      {url && xato !== url
        ? <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setXato(url)} />
        : (
          <>
            <span className="absolute inset-0 opacity-25" style={{ backgroundImage: naqsh, backgroundSize: kichik ? "14px" : "34px" }} />
            <span className="absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,.18),transparent_40%,rgba(0,0,0,.35))]" />
            {kichik ? <span className="absolute inset-0 flex items-center justify-center font-serif text-xl font-bold text-[#f3dfa8]">{nom[0]}</span> : (
              <span className="absolute inset-[7%] left-[11%] flex flex-col justify-between rounded-md border-2 border-[#e8c877]/80 p-[3px]">
                <span className="flex flex-1 flex-col items-center justify-between rounded-sm border border-[#e8c877]/50 px-1.5 py-2.5 text-center text-[#f8ecc8]">
                  <span className="line-clamp-2 text-[11px] leading-tight opacity-90">{muallif}</span>
                  <span className="line-clamp-5 w-full break-words font-serif text-[17px] font-bold leading-tight [text-shadow:0_1px_2px_rgba(0,0,0,.6)]" style={{ background: mato }}>{nom}</span>
                  <span className="text-[#e8c877]">❖</span>
                </span>
              </span>
            )}
          </>
        )}
      <span className={`absolute inset-y-0 left-0 bg-gradient-to-r from-black/35 to-black/5 ${kichik ? "w-1" : "w-[5%]"}`} />
    </span>
  );
}

/** Bosh admin uchun maktab tanlash. Oxirgi tanlangani eslab qolinadi, ketma-ket kitob qo'shganda qayta tanlanmaydi */
export function useMaktab(data: { maktab: number | null; maktablar: Maktab[] }) {
  const [tanlangan, setTanlangan] = useState(() => { try { return Number(sessionStorage.getItem("elib_maktab")) || 0; } catch { return 0; } });
  const tanla = (id: number) => { setTanlangan(id); try { sessionStorage.setItem("elib_maktab", String(id)); } catch { /* eslanmaydi */ } };
  const maktab = data.maktab ?? (data.maktablar.some((m) => m.id === tanlangan) ? tanlangan : 0);
  const tanlash = data.maktab === null && (
    <select value={maktab} onChange={(e) => tanla(Number(e.target.value))} aria-label="Qaysi maktabda" className="h-11 w-full rounded-xl border bg-background px-3 text-base font-medium sm:text-sm">
      <option value={0}>Qaysi maktabda? Tanlang</option>
      {data.maktablar.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
    </select>
  );
  return { maktab, tanlash };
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
