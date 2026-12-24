// Kutubxona (/kutubxona): kitoblar javoni (3D yoki ro'yxat) va oynalar
import { BoshRasm } from "@/components/bolim-sarlavha";
import { useEffect, useState, lazy, Suspense } from "react";
import { Link } from "wouter";
import { ArrowLeft, Loader2, BookOpen, Trophy, Plus, Trash2, Send, MessageSquare, Lock, Clock, BookMarked, History, Building2, Box } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { AddBookDialog } from "./add-book-dialog";
import { BookActions, BookDialog, type BookHandlers } from "./book-actions";
import { InboxDialog, OverviewDialog, ReadersDialog } from "./librarian-dialogs";
import { CREAM, GOLD, INK, INK2, PANEL, TEAL, btn, type Book, type BooksResp } from "./library-shared";
import { QuizDialog } from "./quiz-dialog";
import { LeaderboardDialog, MessageDialog, MyHistoryDialog } from "./reader-dialogs";

const BookShelf3D = lazy(() => import("./book-shelf-3d"));

type DialogName = "leaderboard" | "add" | "message" | "inbox" | "mine" | "readers" | "overview";
const daysLeft = (due: string) => Math.ceil((new Date(due).getTime() - Date.now()) / 86_400_000);

export default function Kutubxona() {
  const { toast } = useToast();
  const [data, setData] = useState<BooksResp | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [quizBook, setQuizBook] = useState<Book | null>(null);
  const [openId, setOpenId] = useState("");
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [use3D, setUse3D] = useState(true); // 3D rejim boshqaruvi

  const load = async () => { try { setData(await api<BooksResp>("/elib/books")); } catch (e) { toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message }); } finally { setLoading(false); } };
  useEffect(() => { void load(); }, []); // eslint-disable-line

  const borrow = async (b: Book) => {
    setBusy(b.id);
    try { await api("/elib/borrow", { method: "POST", body: JSON.stringify({ book_id: b.id }) }); toast({ title: "Olindi!", description: `${data?.borrow_days} kun muddatga berildi` }); await load(); }
    catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBusy(""); }
  };
  const giveBack = async (b: Book) => {
    if (!b.my_borrow) return;
    setBusy(b.id);
    try { await api("/elib/return", { method: "POST", body: JSON.stringify({ borrow_id: b.my_borrow.id }) }); toast({ title: "Topshirildi" }); await load(); }
    catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBusy(""); }
  };
  const del = async (b: Book) => {
    if (!confirm(`"${b.title}" o'chirilsinmi? O'quvchilarning shu kitob bo'yicha natijalari ham o'chadi.`)) return;
    setBusy(b.id);
    try { await api(`/elib/books/${b.id}`, { method: "DELETE" }); await load(); }
    catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBusy(""); }
  };

  const close = () => setDialog(null);
  const openBook = data?.books.find((b) => b.id === openId);
  const handlers: Omit<BookHandlers, "data"> = {
    busy,
    onBorrow: (b) => void borrow(b),
    onReturn: (b) => void giveBack(b),
    onQuiz: (b) => { setOpenId(""); setQuizBook(b); },
  };

  return (
    <div style={{ minHeight: "100vh", background: `linear-gradient(180deg, #241B4A 0%, ${INK2} 42%, ${INK} 100%)`, color: CREAM }}>
      <div style={{ maxWidth: 1000, margin: "0 auto", padding: "16px 16px 48px" }}>
        {/* Yuqori panel */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
          <Link href="/oyin" style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "rgba(243,238,226,0.7)", fontSize: 14 }}><ArrowLeft size={18} /> Shaharcha</Link>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
            {/* 3D / 2D rejim almashtirgich */}
            <button onClick={() => setUse3D(!use3D)} style={btn(use3D ? GOLD : PANEL, use3D ? INK : CREAM)}>
              <Box size={14} /> {use3D ? "2D Ko'rinish" : "3D Ko'rinish"}
            </button>
            <button onClick={() => setDialog("leaderboard")} style={btn(PANEL, CREAM)}><Trophy size={14} color={GOLD} /> Reyting</button>
            <button onClick={() => setDialog("mine")} style={btn(PANEL, CREAM)}><BookMarked size={14} /> O'qiganlarim</button>
            {data?.can_manage
              ? <><button onClick={() => setDialog("overview")} style={btn(PANEL, CREAM)}><Building2 size={14} /> Umumiy</button>
                  <button onClick={() => setDialog("readers")} style={btn(PANEL, CREAM)}><History size={14} /> Tarix</button>
                  <button aria-label="Xabarlar" onClick={() => setDialog("inbox")} style={btn(PANEL, CREAM)}><MessageSquare size={14} /></button>
                  <button onClick={() => setDialog("add")} style={btn(`linear-gradient(135deg, ${TEAL}, ${GOLD})`)}><Plus size={14} /> Kitob</button></>
              : <button onClick={() => setDialog("message")} style={btn(PANEL, CREAM)}><Send size={14} /> Xabar</button>}
          </div>
        </div>

        <div style={{ textAlign: "center", marginBottom: 8 }}>
          <BoshRasm rasm="kutubxona" />
          <h1 style={{ fontSize: 28, fontWeight: 800, margin: 0 }}>Maktab Kutubxonasi</h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "rgba(243,238,226,0.6)" }}>Kitob o'qish mutlaqo bepul · 10 kunga ol · o'qi yoki tingla · testdan o't · keyingisini och</p>
        </div>

        {data?.locked && (
          <div style={{ marginTop: 10, borderRadius: 12, padding: "10px 14px", background: "rgba(232,176,75,0.12)", border: `1px solid ${GOLD}44`, fontSize: 13, display: "flex", alignItems: "center", gap: 8 }}>
            <Lock size={15} color={GOLD} /> Sizda tugatilmagan kitob bor. Uni tugatsangiz, yangisini olasiz.
          </div>
        )}

        {loading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 60 }}><Loader2 className="animate-spin" color={GOLD} /></div>
        ) : !data || data.books.length === 0 ? (
          <div style={{ textAlign: "center", padding: 50, color: "rgba(243,238,226,0.55)" }}>
            <BookOpen size={40} color={GOLD} style={{ opacity: 0.5, margin: "0 auto" }} />
            <p style={{ marginTop: 10 }}>Hali kitob yo'q.{data?.can_manage ? " \"Kitob\" tugmasi orqali qo'shing." : ""}</p>
          </div>
        ) : use3D ? (
          // ── 3D Javon ────────────────────────────────────────────────
          <div style={{ marginTop: 14, height: "65vh", minHeight: 420, borderRadius: 16, overflow: "hidden", border: "1px solid rgba(255,255,255,0.1)", background: "#0E1230" }}>
            <Suspense fallback={
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 12 }}>
                <Loader2 className="animate-spin" color={GOLD} size={32} />
                <div style={{ color: GOLD, fontSize: 14, fontWeight: 600 }}>3D sahna yuklanmoqda...</div>
              </div>
            }>
              <BookShelf3D books={data.books} onSelect={(b) => setOpenId(b.id)} />
            </Suspense>
          </div>
        ) : (
          // ── Ro'yxat ──────────────────────────────────────
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12, marginTop: 14 }}>
            {data.books.map((b) => {
              const mb = b.my_borrow;
              const active = mb && !mb.quiz_passed && !mb.returned_at;
              const passed = mb?.quiz_passed;
              const dl = mb ? daysLeft(mb.due_at) : 0;
              return (
                <div key={b.id} style={{ borderRadius: 16, overflow: "hidden", background: "rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.08)", display: "flex", flexDirection: "column" }}>
                  <div style={{ position: "relative", aspectRatio: "3/4", background: `linear-gradient(135deg, ${PANEL}, ${INK})`, display: "grid", placeItems: "center", overflow: "hidden" }}>
                    {b.cover_url
                      ? <img src={b.cover_url} alt={b.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                      : <BookOpen size={34} color={GOLD} style={{ opacity: 0.6 }} />}
                    {passed && <span style={{ position: "absolute", top: 6, right: 6, background: TEAL, color: INK, fontSize: 10, fontWeight: 800, borderRadius: 999, padding: "2px 7px" }}>✓ O'qilgan</span>}
                    {active && <span style={{ position: "absolute", top: 6, right: 6, background: GOLD, color: INK, fontSize: 10, fontWeight: 800, borderRadius: 999, padding: "2px 7px", display: "inline-flex", alignItems: "center", gap: 3 }}><Clock size={10} /> {dl > 0 ? `${dl} kun` : "muddati o'tgan"}</span>}
                    {data.can_manage && <button aria-label="O'chirish" onClick={() => void del(b)} style={{ position: "absolute", bottom: 6, right: 6, background: "rgba(0,0,0,0.5)", border: "none", borderRadius: 8, padding: 5, cursor: "pointer" }}><Trash2 size={13} color="#F08A8A" /></button>}
                  </div>
                  <div style={{ padding: "8px 10px 10px", display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
                    <button onClick={() => setOpenId(b.id)} style={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.25, textAlign: "left", background: "none", border: "none", padding: 0, color: CREAM, cursor: "pointer" }}>{b.title}</button>
                    {b.author && <div style={{ fontSize: 11.5, color: "rgba(243,238,226,0.55)" }}>{b.author}</div>}
                    {b.excerpt && <div style={{ fontSize: 11, color: "rgba(243,238,226,0.5)", lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{b.excerpt}</div>}
                    <div style={{ marginTop: "auto" }}><BookActions book={b} data={data} {...handlers} /></div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {openBook && data && <BookDialog book={openBook} data={data} {...handlers} onClose={() => setOpenId("")} />}
      {quizBook && <QuizDialog book={quizBook} onClose={() => setQuizBook(null)} onDone={() => { setQuizBook(null); void load(); }} />}
      {dialog === "leaderboard" && <LeaderboardDialog onClose={close} />}
      {dialog === "mine" && <MyHistoryDialog onClose={close} />}
      {dialog === "message" && <MessageDialog onClose={close} />}
      {dialog === "overview" && <OverviewDialog onClose={close} />}
      {dialog === "readers" && <ReadersDialog onClose={close} />}
      {dialog === "inbox" && <InboxDialog onClose={close} />}
      {dialog === "add" && <AddBookDialog onClose={close} onDone={() => { close(); void load(); }} />}
    </div>
  );
}
