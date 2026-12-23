// O'quvchi oynalari: o'qigan kitoblari, kitobxonlar reytingi, kutubxonachiga xabar
import { useState } from "react";
import { BookOpen } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { CREAM, GOLD, INK, Pending, Shell, TEAL, btn, localTime, statusChip, useLoad } from "./library-shared";

interface HistRow { id: string; title: string; author: string; cover_url: string; borrowed_at: string; returned_at: string | null; quiz_passed: boolean; quiz_score: number; question_count: number }
export function MyHistoryDialog({ onClose }: { onClose: () => void }) {
  const { data: rows, error } = useLoad<HistRow[]>("/elib/my-history");
  return (
    <Shell title="O'qigan kitoblarim" onClose={onClose}>
      {!rows ? <Pending error={error} />
        : rows.length === 0 ? <p style={{ textAlign: "center", color: "rgba(243,238,226,0.6)" }}>Hali kitob olmagansiz.</p>
        : <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {rows.map((h) => { const s = statusChip(h); return (
              <div key={h.id} style={{ display: "flex", gap: 10, padding: 8, borderRadius: 12, background: "rgba(0,0,0,0.22)", border: "1px solid rgba(255,255,255,0.06)" }}>
                <div style={{ width: 40, height: 54, borderRadius: 6, overflow: "hidden", flexShrink: 0, background: INK, display: "grid", placeItems: "center" }}>
                  {h.cover_url ? <img src={h.cover_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} /> : <BookOpen size={16} color={GOLD} style={{ opacity: 0.6 }} />}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>{h.title}</div>
                  {h.author && <div style={{ fontSize: 11.5, color: "rgba(243,238,226,0.55)" }}>{h.author}</div>}
                  <div style={{ fontSize: 11.5, marginTop: 3 }}><span style={{ color: s.color, fontWeight: 600 }}>{s.text}</span> <span style={{ color: "rgba(243,238,226,0.4)" }}>· {localTime(h.borrowed_at, true)}</span></div>
                </div>
              </div>
            ); })}
          </div>}
    </Shell>
  );
}

interface LbRow { rank: number; name: string; class_name: string; books: number; me: boolean }
export function LeaderboardDialog({ onClose }: { onClose: () => void }) {
  const { data: rows, error } = useLoad<LbRow[]>("/elib/leaderboard");
  return (
    <Shell title="Eng yaxshi kitobxonlar" onClose={onClose}>
      {!rows ? <Pending error={error} />
        : rows.length === 0 ? <p style={{ textAlign: "center", color: "rgba(243,238,226,0.6)" }}>Hali hech kim testdan o'tmagan.</p>
        : <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {rows.map((r) => (
              <div key={r.rank} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 10, background: r.me ? `${GOLD}1f` : "rgba(0,0,0,0.22)", border: r.me ? `1px solid ${GOLD}66` : "1px solid rgba(255,255,255,0.06)" }}>
                <span style={{ width: 24, fontWeight: 800, color: r.rank <= 3 ? GOLD : "rgba(243,238,226,0.6)" }}>{r.rank <= 3 ? ["🥇", "🥈", "🥉"][r.rank - 1] : r.rank}</span>
                <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 13.5, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.name || "O'quvchi"}</div><div style={{ fontSize: 11, color: "rgba(243,238,226,0.5)" }}>{r.class_name}</div></div>
                <span style={{ fontWeight: 800, color: GOLD }}>{r.books} <span style={{ fontSize: 11, fontWeight: 400, color: "rgba(243,238,226,0.55)" }}>kitob</span></span>
              </div>
            ))}
          </div>}
    </Shell>
  );
}

export function MessageDialog({ onClose }: { onClose: () => void }) {
  const { toast } = useToast();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (body.trim().length < 2) return;
    setBusy(true);
    try { await api("/elib/message", { method: "POST", body: JSON.stringify({ body }) }); toast({ title: "Yuborildi", description: "Kutubxonachi xabaringizni ko'radi" }); onClose(); }
    catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBusy(false); }
  };
  return (
    <Shell title="Kutubxonachiga xabar" onClose={onClose}>
      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} placeholder="Qaysi kitobni so'ramoqchisiz yoki savolingiz..." style={{ width: "100%", borderRadius: 10, padding: 10, background: "rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.12)", color: CREAM, fontSize: 14, resize: "vertical" }} />
      <button onClick={() => void send()} disabled={busy || body.trim().length < 2} style={{ ...btn(`linear-gradient(135deg, ${TEAL}, ${GOLD})`), width: "100%", marginTop: 10, opacity: body.trim().length < 2 ? 0.5 : 1 }}>{busy ? "…" : "Yuborish"}</button>
    </Shell>
  );
}
