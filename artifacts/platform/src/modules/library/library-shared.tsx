// Kutubxona sahifasi va oynalari uchun umumiy: ranglar, turlar, oyna qobig'i, yuklash
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";
import { API_BASE, api } from "@/lib/face";

export const INK = "#0E1230", INK2 = "#161B3C", PANEL = "#1B2150", GOLD = "#E8B04B", CREAM = "#F3EEE2", TEAL = "#1EA896";

export const btn = (background: string, color = INK): CSSProperties => ({ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5, borderRadius: 10, padding: "8px 12px", fontSize: 13, fontWeight: 700, border: "1px solid rgba(255,255,255,0.12)", background, color, cursor: "pointer" });

export interface Borrow { id: string; borrowed_at: string; due_at: string; returned_at: string | null; quiz_passed: boolean; quiz_score: number }
export interface Book {
  id: string; title: string; author: string; cover_url: string; pdf_url: string; audio_url: string;
  pdf_uploaded: boolean; audio_uploaded: boolean;
  excerpt: string; description: string; question_count: number; pass_score: number; my_borrow: Borrow | null;
}
export interface BooksResp { books: Book[]; locked: boolean; borrow_days: number; quiz_total: number; can_manage: boolean }

export const localTime = (iso: string, dateOnly = false) =>
  new Date(iso).toLocaleString("sv-SE", { timeZone: "Asia/Tashkent" }).slice(0, dateOnly ? 10 : 16);

const fileUrl = (id: string, kind: "pdf" | "audio") => `${API_BASE}/elib/file/${id}/${kind}?t=${encodeURIComponent(localStorage.getItem("talim_auth_token") ?? "")}`;
export const pdfOf = (b: Book) => b.pdf_url || (b.pdf_uploaded ? fileUrl(b.id, "pdf") : "");
export const audioOf = (b: Book) => b.audio_url || (b.audio_uploaded ? fileUrl(b.id, "audio") : "");

/** Kitobni (qayta) olish mumkinmi: testi yo'q kitob topshirilgach yana olinadi */
export const canBorrow = (b: Book) => !b.my_borrow || (!!b.my_borrow.returned_at && !b.my_borrow.quiz_passed && b.question_count === 0);

export function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<T>(path).then(setData, (e: Error) => setError(e.message)); }, [path]);
  return { data, error };
}

export function Pending({ error }: { error: string }) {
  return (
    <div style={{ display: "grid", placeItems: "center", padding: 30 }}>
      {error ? <p style={{ textAlign: "center", color: "#F08A8A", margin: 0 }}>{error}</p> : <Loader2 className="animate-spin" color={GOLD} />}
    </div>
  );
}

/** Holat yorlig'i: test natijasi, topshirilgan yoki o'qilmoqda */
export function statusChip(h: { quiz_passed: boolean; quiz_score: number; question_count: number; returned_at: string | null }): { text: string; color: string } {
  if (h.quiz_passed) return { text: `✓ Test o'tdi (${h.quiz_score}/${h.question_count})`, color: TEAL };
  if (h.returned_at) return { text: "Topshirilgan", color: "rgba(243,238,226,0.55)" };
  return { text: "O'qilmoqda", color: GOLD };
}

export function Shell({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  // Sahifa ustiga chiqariladi: aks holda telefonda pastki menyu tugmalarni yopadi
  return createPortal(
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", display: "grid", placeItems: "center", padding: 16, zIndex: 90 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: PANEL, borderRadius: 20, padding: 18, width: "100%", maxWidth: wide ? 560 : 420, maxHeight: "88vh", overflowY: "auto", border: `1px solid ${GOLD}33`, color: CREAM }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <b style={{ fontSize: 17 }}>{title}</b>
          <button onClick={onClose} aria-label="Yopish" style={{ background: "none", border: "none", color: CREAM, cursor: "pointer" }}><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
