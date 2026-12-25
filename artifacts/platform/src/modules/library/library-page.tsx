// Kutubxona (/kutubxona): elektron kitoblar, maktabdagi qog'oz kitoblar va o'quvchining o'zi yoki kutubxonachi ish stoli
import { useCallback, useEffect, useState } from "react";
import { BookOpen, ChevronRight, ClipboardCheck, Hand, Library, Loader2, Plus, Send, Trophy, UserRound, type LucideIcon } from "lucide-react";
import { useLocation } from "wouter";
import { BolimSarlavha, BoshRasm } from "@/components/bolim-sarlavha";
import { api } from "@/lib/face";
import { AddBookDialog } from "./add-book-dialog";
import { ArizaHolati, BookDialog, Muddat } from "./book-actions";
import { IshStoli, useStol } from "./ish-stoli";
import { Kitoblar } from "./kitoblar";
import { InboxDialog, OverviewDialog, ReadersDialog } from "./librarian-dialogs";
import { ASOSIY, Muqova, ODDIY, Pending, qolidami, testiQolgan, type Book, type BooksResp } from "./library-shared";
import { MaktabKitobiDialog } from "./maktab-kitobi";
import { DavomEt, Seriya } from "./oqish-lavha";
import { QuizDialog } from "./quiz-dialog";
import { LeaderboardDialog, MessageDialog, Tarixim } from "./reader-dialogs";

type Bolim = "elektron" | "maktab" | "meniki" | "arizalar";
type Oyna = "leaderboard" | "message" | "inbox" | "readers" | "overview" | "elektron" | "maktab";

function Olingan({ b, onTest }: { b: Book; onTest: () => void }) {
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-3 shadow-sm">
      <div className="flex items-center gap-3">
        <Muqova nom={b.title} url={b.cover_url} kichik />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">{qolidami(b) ? "Qo'lingizdagi kitob" : "Topshirilgan, testi qolgan"}</p>
          <h2 className="break-words font-bold leading-snug">{b.title}</h2>
          {qolidami(b) && <Muddat muddat={b.my_borrow!.due_at} />}
        </div>
      </div>
      {b.question_count > 0 && !b.my_borrow!.quiz_passed && <button onClick={onTest} className={`${ASOSIY} w-full`}>{`Test yechish, ${b.question_count} savol`}</button>}
    </section>
  );
}

export default function Kutubxona() {
  const [, git] = useLocation();
  const [data, setData] = useState<BooksResp | null>(null);
  const [xato, setXato] = useState("");
  const [bolim, setBolim] = useState<Bolim>(() => (new URLSearchParams(location.search).get("bolim") === "arizalar" ? "arizalar" : "elektron"));
  const [openId, setOpenId] = useState("");
  const [oyna, setOyna] = useState<Oyna | null>(null);
  const [quizBook, setQuizBook] = useState<Book | null>(null);
  const [tahrir, setTahrir] = useState<Book | null>(null);
  const [oxirgisi] = useState(() => { try { return localStorage.getItem("talim_oxirgi_kitob") ?? ""; } catch { return ""; } });
  const boshqaradi = !!data?.can_manage;
  const { stol, xato: stolXato, yangila: stolYangila } = useStol(!boshqaradi);

  const load = useCallback(async () => {
    try { setData(await api<BooksResp>("/elib/books")); setXato(""); } catch (e) { setXato((e as Error).message); }
  }, []);
  useEffect(() => {
    void load();
    // Kutubxonachi tasdiqlagani o'quvchi sahifaga qaytganda ko'rinadi
    const qaytdi = () => { if (!document.hidden) void load(); };
    document.addEventListener("visibilitychange", qaytdi);
    return () => document.removeEventListener("visibilitychange", qaytdi);
  }, [load]);
  const hammasi = useCallback(async () => { await Promise.all([load(), boshqaradi ? stolYangila() : null]); }, [load, stolYangila, boshqaradi]);

  const books = data?.books ?? [];
  const elektron = books.filter((b) => b.ochiq), qogoz = books.filter((b) => b.nusxalar.length > 0 || (boshqaradi && !b.ochiq && b.meniki));
  const openBook = books.find((b) => b.id === openId), arizadagi = books.find((b) => b.id === data?.ariza?.book_id);
  const olingan = books.filter((b) => qolidami(b) || testiQolgan(b));
  const yarim = (b: Book) => b.ochiq && b.oqish && !b.oqish.tugatdi;
  const davom = books.find((b) => b.id === oxirgisi && yarim(b)) ?? books.find(yarim);
  const joriy: Bolim = boshqaradi ? (bolim === "meniki" ? "arizalar" : bolim) : bolim === "arizalar" ? "meniki" : bolim;
  const yangi = boshqaradi ? stol?.arizalar.length ?? 0 : olingan.length + (data?.ariza ? 1 : 0);
  const bolimlar: [Bolim, string, LucideIcon, number][] = [
    ["elektron", "Elektron", BookOpen, 0], ["maktab", "Maktabda", Library, 0],
    boshqaradi ? ["arizalar", "Arizalar", ClipboardCheck, yangi] : ["meniki", "Meniki", UserRound, yangi],
  ];
  const yop = () => setOyna(null);
  const ochDavom = () => { if (davom) git(`/kutubxona/oqish/${davom.id}`); };
  const bosh = (matn: string) => <div className="rounded-2xl border bg-card px-4 py-8 text-center text-sm text-muted-foreground"><BoshRasm rasm="kutubxona" /> {matn}</div>;

  return (
    <div className="space-y-4 animate-fade-in-up">
      <BolimSarlavha rasm="kutubxona" nom="Kutubxona" izoh="Platformada o'qing yoki maktabdan kitob oling" />

      {!data ? (xato ? <Pending error={xato} /> : <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>) : (
        <>
          <nav className="grid grid-cols-3 gap-1 rounded-2xl bg-muted p-1">
            {bolimlar.map(([k, nom, Icon, n]) => (
              <button key={k} onClick={() => setBolim(k)} aria-pressed={joriy === k} className={`flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-xl px-1 text-sm font-semibold ${joriy === k ? "bg-background shadow-sm" : "text-muted-foreground"}`}>
                <Icon className={`h-4 w-4 shrink-0 ${joriy === k ? "text-primary" : ""}`} /> <span>{nom}</span>
                {n > 0 && <span className="rounded-full bg-red-600 px-1.5 text-xs font-bold leading-5 text-white tabular-nums">{n}</span>}
              </button>
            ))}
          </nav>

          {joriy === "elektron" && (
            <>
              {davom && <DavomEt book={davom} />}
              <Kitoblar key="e" books={elektron} data={data} qogoz={false} davom={davom} onOch={(b) => setOpenId(b.id)} onDavom={ochDavom} bosh={bosh("Hali elektron kitob yo'q")}
                tugma={boshqaradi && <button onClick={() => setOyna("elektron")} className={`${ODDIY} w-full sm:w-auto`}><Plus className="h-4 w-4 text-primary" /> Elektron kitob qo'shish</button>} />
            </>
          )}

          {joriy === "maktab" && (
            <>
              {arizadagi && (
                <button onClick={() => setOpenId(arizadagi.id)} className="flex min-h-12 w-full items-center gap-2.5 rounded-2xl border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-left text-sm">
                  <Hand className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
                  <span className="min-w-0 flex-1 leading-snug"><span>Arizangiz:</span> <b className="break-words">{arizadagi.title}</b></span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              )}
              <Kitoblar key="m" books={qogoz} data={data} qogoz onOch={(b) => setOpenId(b.id)} onDavom={ochDavom}
                bosh={bosh(boshqaradi ? "Maktabingizdagi kitoblarni qo'shing: muqovasini suratga oling yoki Exceldan ro'yxatni ko'chiring" : "Maktab kitoblari hali qo'shilmagan")}
                tugma={boshqaradi && (data.maktab === null ? <p className="rounded-xl bg-muted px-3 py-2.5 text-sm">Kitob qo'shish uchun avval maktabni tanlang.</p>
                  : <button onClick={() => setOyna("maktab")} className={`${ASOSIY} w-full sm:w-auto`}><Plus className="h-4 w-4" /> Maktab kitobini qo'shish</button>)} />
            </>
          )}

          {joriy === "arizalar" && <IshStoli stol={stol} xato={stolXato} yangila={hammasi} admin={data.maktab === null} onOyna={setOyna} />}

          {joriy === "meniki" && (
            <>
              {arizadagi && (
                <div className="space-y-2">
                  <button onClick={() => setOpenId(arizadagi.id)} className="flex w-full items-center gap-3 rounded-2xl border bg-card p-3 text-left shadow-sm"><Muqova nom={arizadagi.title} url={arizadagi.cover_url} kichik /><span className="min-w-0 break-words font-bold leading-snug">{arizadagi.title}</span></button>
                  <ArizaHolati ariza={data.ariza!} yangila={hammasi} />
                </div>
              )}
              {olingan.map((b) => <Olingan key={b.id} b={b} onTest={() => setQuizBook(b)} />)}
              <Seriya />
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setOyna("leaderboard")} className={ODDIY}><Trophy className="h-4 w-4 text-primary" /> Bellashuv</button>
                <button onClick={() => setOyna("message")} className={ODDIY}><Send className="h-4 w-4 text-primary" /> Xabar yozish</button>
              </div>
              <h2 className="text-lg font-bold">O'qigan kitoblarim</h2>
              <Tarixim />
            </>
          )}
        </>
      )}

      {openBook && data && <BookDialog book={openBook} data={data} yangila={hammasi} onQuiz={(b) => { setOpenId(""); setQuizBook(b); }} onTahrir={(b) => { setOpenId(""); setTahrir(b); }} onClose={() => setOpenId("")} />}
      {quizBook && <QuizDialog book={quizBook} onClose={() => setQuizBook(null)} onDone={() => { setQuizBook(null); void load(); }} />}
      {tahrir && <AddBookDialog book={tahrir} onClose={() => setTahrir(null)} onDone={() => { setTahrir(null); void load(); }} />}
      {oyna === "elektron" && <AddBookDialog onClose={yop} onDone={() => { yop(); void load(); }} />}
      {oyna === "maktab" && data && <MaktabKitobiDialog books={books} onClose={yop} onSaqlandi={() => void load()} />}
      {oyna === "leaderboard" && <LeaderboardDialog onClose={yop} />}
      {oyna === "message" && <MessageDialog onClose={yop} />}
      {oyna === "overview" && <OverviewDialog onClose={yop} />}
      {oyna === "readers" && <ReadersDialog onClose={yop} />}
      {oyna === "inbox" && <InboxDialog onClose={yop} />}
    </div>
  );
}
