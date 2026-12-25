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

interface Bel { oquvchilar: { name: string; class_name: string; sahifa: number; me: boolean }[]; sinflar: { class_name: string; maktab: string; sahifa: number; oquvchi: number; me: boolean }[] }
type Qator = { nom: string; izoh: string; son: number; birlik: string; me: boolean };
/** Shu oydagi bellashuv: o'qilgan sahifalar bo'yicha sinflar va o'quvchilar, yoniga testdan o'tilgan kitoblar */
export function LeaderboardDialog({ onClose }: { onClose: () => void }) {
  const bel = useLoad<Bel>("/elib/bellashuv"), test = useLoad<LbRow[]>("/elib/leaderboard");
  const [tur, setTur] = useState<"sinf" | "oquvchi" | "test">("sinf");
  const rows: Qator[] | undefined = tur === "test"
    ? test.data?.map((r) => ({ nom: r.name || "O'quvchi", izoh: r.class_name, son: r.books, birlik: "kitob", me: r.me }))
    : tur === "sinf" ? bel.data?.sinflar.map((s) => ({ nom: s.class_name, izoh: [s.maktab, `${s.oquvchi} o'quvchi o'qigan`].filter(Boolean).join(", "), son: s.sahifa, birlik: "sahifa", me: s.me }))
    : bel.data?.oquvchilar.map((o) => ({ nom: o.name, izoh: o.class_name, son: o.sahifa, birlik: "sahifa", me: o.me }));
  return (
    <Shell title="Kitobxonlar bellashuvi" onClose={onClose}>
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
        {([["sinf", "Sinflar"], ["oquvchi", "O'quvchilar"], ["test", "Testlar"]] as const).map(([k, nom]) => (
          <button key={k} onClick={() => setTur(k)} aria-pressed={tur === k} className={`min-h-10 rounded-lg text-sm font-medium ${tur === k ? "bg-background shadow-sm" : "text-muted-foreground"}`}>{nom}</button>
        ))}
      </div>
      <p className="text-center text-sm text-muted-foreground">{tur === "test" ? "Testdan o'tilgan kitoblar" : "Shu oyda o'qilgan sahifalar"}</p>
      {!rows ? <Pending error={tur === "test" ? test.error : bel.error} /> : rows.length === 0 ? <Bosh>{tur === "test" ? "Hali hech kim testdan o'tmagan." : "Bu oy hali hech kim o'qimagan. Birinchi bo'ling!"}</Bosh> : (
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className={`${QATOR} flex items-center gap-3 ${r.me ? "border-primary bg-primary/10" : ""}`}>
              <span className={`w-7 shrink-0 text-center font-bold tabular-nums ${i < 3 ? "text-xl" : "text-sm text-muted-foreground"}`}>{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold leading-snug">{r.nom}{r.me && tur !== "sinf" && " (siz)"}</p>
                <p className="text-sm text-muted-foreground">{r.izoh}</p>
              </div>
              <span className="shrink-0 text-sm"><b className="text-base text-primary">{r.son}</b> {r.birlik}</span>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}

interface LbRow { rank: number; name: string; class_name: string; books: number; me: boolean }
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
