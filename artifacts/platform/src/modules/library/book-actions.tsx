// Bitta kitob bilan qilinadigan ishlar: olish, o'qish, tinglash, test, topshirish.
//   Bosh ro'yxat ham, 3D javon ham shu oynani ochadi.
import { useState } from "react";
import { Link } from "wouter";
import { BookOpen, CheckCircle2, Headphones, Loader2, Lock } from "lucide-react";
import { ASOSIY, Muqova, ODDIY, Shell, audioOf, canBorrow, pdfOf, type Book, type BooksResp } from "./library-shared";

export interface BookHandlers {
  data: BooksResp;
  busy: string;
  onBorrow: (b: Book) => void;
  onReturn: (b: Book) => void;
  onQuiz: (b: Book) => void;
}

export function BookActions({ book, data, busy, onBorrow, onReturn, onQuiz }: BookHandlers & { book: Book }) {
  const [listening, setListening] = useState(false);
  const mine = book.my_borrow;
  const reading = mine && !canBorrow(book);
  const pdf = pdfOf(book), audio = audioOf(book);
  const kutish = busy === book.id && <Loader2 className="h-4 w-4 animate-spin" />;
  const oqish = <Link href={`/kutubxona/oqish/${book.id}`} className={`${book.ochiq ? ASOSIY : ODDIY} flex-1`}><BookOpen className="h-4 w-4" /> {book.oqish && !book.oqish.tugatdi ? "Davom ettirish" : "O'qish"}</Link>;
  const tinglash = audio && <button onClick={() => setListening(!listening)} className={`${ODDIY} flex-1`}><Headphones className="h-4 w-4" /> Tinglash</button>;
  const pleyer = listening && audio && <audio controls autoPlay src={audio} className="h-10 w-full" />;
  if (book.ochiq) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">{pdf && oqish}{tinglash}</div>
        {pleyer}
        {mine?.quiz_passed ? <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-4 w-4" /> Testdan o'tdingiz</p>
          : book.question_count > 0 && (book.oqish?.tugatdi
            ? <button onClick={() => onQuiz(book)} className={ODDIY}>Test yechish, {book.question_count} savol</button>
            : <p className="text-center text-sm text-muted-foreground">Oxirigacha o'qisangiz, test ochiladi va tanga olasiz</p>)}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {(reading || data.can_manage) && (pdf || audio) && (
        <div className="flex gap-2">
          {pdf && oqish}{tinglash}
        </div>
      )}
      {pleyer}
      {!reading ? (
        <button onClick={() => onBorrow(book)} disabled={!!busy || data.locked} className={ASOSIY}>
          {kutish || (data.locked && <Lock className="h-4 w-4" />)}
          {data.locked ? "Avval qo'lingizdagi kitobni tugating" : `${data.borrow_days} kunga olish`}
        </button>
      ) : (
        <>
          {!pdf && !audio && <p className="text-center text-sm text-muted-foreground">Elektron nusxasi yo'q, kutubxonadan oling</p>}
          {!mine.quiz_passed && book.question_count > 0 && <button onClick={() => onQuiz(book)} className={ASOSIY}>Test yechish, {book.question_count} savol</button>}
          {!mine.returned_at && <button onClick={() => onReturn(book)} disabled={!!busy} className={ODDIY}>{kutish} Kitobni topshirish</button>}
          {mine.quiz_passed && <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-4 w-4" /> Testdan o'tdingiz</p>}
        </>
      )}
    </div>
  );
}

export function BookDialog({ book, onClose, ...handlers }: BookHandlers & { book: Book; onClose: () => void }) {
  return (
    <Shell title={book.title} onClose={onClose}>
      <div className="mx-auto w-36"><Muqova nom={book.title} url={book.cover_url} /></div>
      {book.author && <p className="text-center text-sm text-muted-foreground">{book.author}</p>}
      {book.description && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{book.description}</p>}
      {book.excerpt && <p className="whitespace-pre-wrap break-words rounded-xl bg-muted/50 p-3 text-sm italic leading-relaxed text-muted-foreground">{book.excerpt}</p>}
      <BookActions book={book} {...handlers} />
      {(book.sahifa || book.manba) && <p className="text-center text-xs text-muted-foreground">{[book.sinf, book.sahifa && `${book.sahifa} sahifa`, book.manba && `Manba: ${book.manba}`, book.litsenziya].filter(Boolean).join(", ")}</p>}
    </Shell>
  );
}
