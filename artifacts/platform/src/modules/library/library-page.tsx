// Kutubxona (/kutubxona): kitoblar ro'yxati yoki 3D xona va oynalar
import { useEffect, useMemo, useState, lazy, Suspense } from "react";
import { Loader2, Trophy, Plus, Send, MessageSquare, Lock, Clock, BookMarked, History, Building2, Box, LayoutGrid, CheckCircle2, Search, type LucideIcon } from "lucide-react";
import { useLocation } from "wouter";
import { BolimSarlavha, BoshRasm } from "@/components/bolim-sarlavha";
import { AmalMenyu } from "@/components/royxat";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { AddBookDialog } from "./add-book-dialog";
import { BookActions, BookDialog, type BookHandlers } from "./book-actions";
import { InboxDialog, OverviewDialog, ReadersDialog } from "./librarian-dialogs";
import { DavomEt, Seriya } from "./oqish-lavha";
import { Muqova, canBorrow, foizi, type Book, type BooksResp } from "./library-shared";
import { QuizDialog } from "./quiz-dialog";
import { LeaderboardDialog, MessageDialog, MyHistoryDialog } from "./reader-dialogs";

const Xona3D = lazy(() => import("./xona-3d"));

type DialogName = "leaderboard" | "add" | "message" | "inbox" | "mine" | "readers" | "overview";
type Tugma = { nom: string; icon: LucideIcon; oyna: DialogName };
const daysLeft = (due: string) => Math.ceil((new Date(due).getTime() - Date.now()) / 86_400_000);

export default function Kutubxona() {
  const { toast } = useToast();
  const [, git] = useLocation();
  const [data, setData] = useState<BooksResp | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [quizBook, setQuizBook] = useState<Book | null>(null);
  const [openId, setOpenId] = useState("");
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [janr, setJanr] = useState("");
  const [soz, setSoz] = useState("");
  const [oxirgisi] = useState(() => { try { return localStorage.getItem("talim_oxirgi_kitob") ?? ""; } catch { return ""; } });
  const [use3D, setUse3D] = useState(false);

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
    setBusy(b.id);
    try { await api(`/elib/books/${b.id}`, { method: "DELETE" }); await load(); }
    catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBusy(""); }
  };

  const close = () => setDialog(null);
  const books = useMemo(() => data?.books ?? [], [data]);
  const openBook = books.find((b) => b.id === openId);
  const reading = books.filter((b) => !b.ochiq && b.my_borrow && !b.my_borrow.quiz_passed && !canBorrow(b));
  const davom = books.find((b) => b.id === oxirgisi && b.ochiq && b.oqish && !b.oqish.tugatdi) ?? books.find((b) => b.ochiq && b.oqish && !b.oqish.tugatdi);
  const janrlar = [...new Set(books.map((b) => b.janr).filter(Boolean))];
  const qidir = soz.trim().toLowerCase();
  const korinadi = useMemo(() => books.filter((b) => (!janr || b.janr === janr) && (!qidir || `${b.title} ${b.author}`.toLowerCase().includes(qidir))), [books, janr, qidir]);
  const handlers: Omit<BookHandlers, "data"> = {
    busy,
    onBorrow: (b) => void borrow(b),
    onReturn: (b) => void giveBack(b),
    onQuiz: (b) => { setOpenId(""); setQuizBook(b); },
  };
  const tugmalar: Tugma[] = [
    { nom: "Reyting", icon: Trophy, oyna: "leaderboard" },
    { nom: "O'qiganlarim", icon: BookMarked, oyna: "mine" },
    ...(data?.can_manage ? [
      { nom: "Umumiy", icon: Building2, oyna: "overview" },
      { nom: "Kim nima o'qigan", icon: History, oyna: "readers" },
      { nom: "Xabarlar", icon: MessageSquare, oyna: "inbox" },
      { nom: "Kitob qo'shish", icon: Plus, oyna: "add" },
    ] as Tugma[] : [{ nom: "Xabar yozish", icon: Send, oyna: "message" } as Tugma]),
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      <BolimSarlavha rasm="kutubxona" nom="Kutubxona" izoh="Kitob o'qing, testdan o'ting va tanga oling" />

      <div className={`grid grid-cols-3 gap-2 ${data?.can_manage ? "lg:grid-cols-6" : ""}`}>
        {tugmalar.map(({ nom, icon: Icon, oyna }) => (
          <button key={oyna} onClick={() => setDialog(oyna)}
            className="flex min-h-[68px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border bg-card px-1 py-2 text-center text-[13px] font-semibold leading-tight transition-colors hover:bg-muted/50">
            <Icon className="h-5 w-5 text-primary" /> {nom}
          </button>
        ))}
      </div>

      {data?.locked && (
        <p className="flex items-center gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
          <Lock className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" /> Qo'lingizdagi kitobni tugatsangiz, yangisini olasiz.
        </p>
      )}

      {davom && <DavomEt book={davom} />}
      <Seriya />

      {data && reading.map((b) => {
        const kun = daysLeft(b.my_borrow!.due_at), testi = !!b.my_borrow!.returned_at;
        return (
          <section key={b.id} className="space-y-3 rounded-2xl border bg-card p-3 shadow-sm">
            <div className="flex items-center gap-3">
              <Muqova nom={b.title} url={b.cover_url} kichik />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted-foreground">{testi ? "Topshirilgan, testi qolgan" : "Hozir o'qiyapsiz"}</p>
                <h2 className="break-words font-bold leading-snug">{b.title}</h2>
                {!testi && <p className={`mt-0.5 flex items-center gap-1.5 text-sm ${kun > 0 ? "text-muted-foreground" : "font-semibold text-red-600 dark:text-red-400"}`}><Clock className="h-4 w-4" /> {kun > 0 ? `${kun} kun qoldi` : "Muddati o'tgan"}</p>}
              </div>
            </div>
            <BookActions book={b} data={data} {...handlers} />
          </section>
        );
      })}

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
      ) : !data || books.length === 0 ? (
        <div className="rounded-2xl border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
          <BoshRasm rasm="kutubxona" /> {data?.can_manage ? "Hali kitob yo'q. \"Kitob qo'shish\" tugmasi orqali qo'shing." : "Hali kitob qo'shilmagan"}
        </div>
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">{books.length} ta kitob</h2>
            <div className="flex gap-1 rounded-xl bg-muted p-1">
              {([[false, "Ro'yxat", LayoutGrid], [true, "3D xona", Box]] as const).map(([v, nom, Icon]) => (
                <button key={nom} onClick={() => setUse3D(v)} aria-pressed={use3D === v}
                  className={`flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium ${use3D === v ? "bg-background shadow-sm" : "text-muted-foreground"}`}><Icon className="h-4 w-4" /> {nom}</button>
              ))}
            </div>
          </div>
          {books.length > 6 && (
            <div className="space-y-2">
              <label className="relative block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input value={soz} onChange={(e) => setSoz(e.target.value)} placeholder="Kitob yoki muallif" aria-label="Kitob qidirish" className="h-11 w-full rounded-xl border bg-card pl-9 pr-3 text-base sm:text-sm" /></label>
              {janrlar.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {["", ...janrlar].map((j) => <button key={j} onClick={() => setJanr(j)} aria-pressed={janr === j} className={`min-h-9 rounded-full border px-3.5 text-sm font-medium ${janr === j ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>{j || "Hammasi"}</button>)}
                </div>
              )}
            </div>
          )}
          {korinadi.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Bunday kitob topilmadi</p> : use3D ? (
            <Suspense fallback={<div className="flex h-[62vh] min-h-[400px] items-center justify-center rounded-2xl border"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}>
              <Xona3D books={korinadi} davom={davom} onSelect={(b) => setOpenId(b.id)} onDavom={() => davom && git(`/kutubxona/oqish/${davom.id}`)}
                onXato={() => { setUse3D(false); toast({ title: "Bu qurilmada 3D ishlamadi", description: "Kitoblar ro'yxatda ochildi" }); }} />
            </Suspense>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
              {korinadi.map((b) => (
                <li key={b.id} className="relative min-w-0 rounded-2xl border bg-card p-2.5 shadow-sm">
                  <button onClick={() => setOpenId(b.id)} className="block w-full text-left">
                    <Muqova nom={b.title} url={b.cover_url} />
                    <span className="mt-2 block break-words font-bold leading-snug">{b.title}</span>
                    {b.author && <span className="block break-words text-sm text-muted-foreground">{b.author}</span>}
                    {b.my_borrow?.quiz_passed ? <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-4 w-4" /> O'qilgan</span>
                      : b.ochiq && b.oqish ? <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${foizi(b)}%` }} /></span>
                      : reading.includes(b) && <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-amber-700 dark:text-amber-300"><Clock className="h-4 w-4" /> {b.my_borrow?.returned_at ? "Testi qolgan" : "O'qiyapsiz"}</span>}
                  </button>
                  {data.can_manage && !b.fond && (!b.ochiq || data.hammaga) && (
                    <span className="absolute right-3.5 top-3.5 rounded-xl bg-background/90 shadow">
                      <AmalMenyu kim={b.title} amallar={[]} ochirish={{ matn: `"${b.title}" va o'quvchilarning shu kitob bo'yicha natijalari o'chadi.`, bajar: () => void del(b) }} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {openBook && data && <BookDialog book={openBook} data={data} {...handlers} onClose={() => setOpenId("")} />}
      {quizBook && <QuizDialog book={quizBook} onClose={() => setQuizBook(null)} onDone={() => { setQuizBook(null); void load(); }} />}
      {dialog === "leaderboard" && <LeaderboardDialog onClose={close} />}
      {dialog === "mine" && <MyHistoryDialog onClose={close} />}
      {dialog === "message" && <MessageDialog onClose={close} />}
      {dialog === "overview" && <OverviewDialog onClose={close} />}
      {dialog === "readers" && <ReadersDialog onClose={close} />}
      {dialog === "inbox" && <InboxDialog onClose={close} />}
      {dialog === "add" && <AddBookDialog hammaga={!!data?.hammaga} onClose={close} onDone={() => { close(); void load(); }} />}
    </div>
  );
}
