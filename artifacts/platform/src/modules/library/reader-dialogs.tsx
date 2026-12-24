// O'quvchi oynalari: o'qigan kitoblari, kitobxonlar reytingi, kutubxonachiga xabar
import { useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { ASOSIY, Bosh, Muqova, Pending, QATOR, Shell, StatusChip, localTime, useLoad } from "./library-shared";

interface HistRow { id: string; title: string; author: string; cover_url: string; borrowed_at: string; returned_at: string | null; quiz_passed: boolean; quiz_score: number; question_count: number }
export function MyHistoryDialog({ onClose }: { onClose: () => void }) {
  const { data: rows, error } = useLoad<HistRow[]>("/elib/my-history");
  return (
    <Shell title="O'qigan kitoblarim" onClose={onClose}>
      {!rows ? <Pending error={error} /> : rows.length === 0 ? <Bosh>Hali kitob olmagansiz.</Bosh> : (
        <div className="space-y-2">
          {rows.map((h) => (
            <div key={h.id} className={`${QATOR} flex items-center gap-3`}>
              <Muqova nom={h.title} url={h.cover_url} kichik />
              <div className="min-w-0 flex-1">
                <p className="break-words font-bold leading-snug">{h.title}</p>
                <p className="mb-1 text-sm text-muted-foreground">{[h.author, localTime(h.borrowed_at, true)].filter(Boolean).join(", ")}</p>
                <StatusChip h={h} />
              </div>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}

interface LbRow { rank: number; name: string; class_name: string; books: number; me: boolean }
export function LeaderboardDialog({ onClose }: { onClose: () => void }) {
  const { data: rows, error } = useLoad<LbRow[]>("/elib/leaderboard");
  return (
    <Shell title="Eng yaxshi kitobxonlar" onClose={onClose}>
      {!rows ? <Pending error={error} /> : rows.length === 0 ? <Bosh>Hali hech kim testdan o'tmagan.</Bosh> : (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.rank} className={`${QATOR} flex items-center gap-3 ${r.me ? "border-primary bg-primary/10" : ""}`}>
              <span className={`w-7 shrink-0 text-center font-bold tabular-nums ${r.rank <= 3 ? "text-xl" : "text-sm text-muted-foreground"}`}>{["🥇", "🥈", "🥉"][r.rank - 1] ?? r.rank}</span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold leading-snug">{r.name || "O'quvchi"}{r.me && " (siz)"}</p>
                <p className="text-sm text-muted-foreground">{r.class_name}</p>
              </div>
              <span className="shrink-0 text-sm"><b className="text-base text-primary">{r.books}</b> kitob</span>
            </div>
          ))}
        </div>
      )}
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
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} placeholder="Qaysi kitobni so'ramoqchisiz yoki savolingiz..." />
      <button onClick={() => void send()} disabled={busy || body.trim().length < 2} className={ASOSIY}>{busy ? "Yuborilmoqda" : "Yuborish"}</button>
    </Shell>
  );
}
