// Bitta kitob bilan qilinadigan ishlar: olish, o'qish, tinglash, test, topshirish.
//   Ro'yxatdagi karta ham, 3D javonda ochiladigan oyna ham shu tugmalarni ishlatadi.
import { useState, type CSSProperties } from "react";
import { BookOpen, CheckCircle2, Headphones } from "lucide-react";
import { CREAM, GOLD, INK, Shell, TEAL, audioOf, btn, canBorrow, pdfOf, type Book, type BooksResp } from "./library-shared";

export interface BookHandlers {
  data: BooksResp;
  busy: string;
  onBorrow: (b: Book) => void;
  onReturn: (b: Book) => void;
  onQuiz: (b: Book) => void;
}

const half: CSSProperties = { ...btn("rgba(255,255,255,0.08)", CREAM), flex: 1, textDecoration: "none" };

export function BookActions({ book, data, busy, onBorrow, onReturn, onQuiz }: BookHandlers & { book: Book }) {
  const [listening, setListening] = useState(false);
  const mine = book.my_borrow;
  const reading = mine && !canBorrow(book);
  const pdf = pdfOf(book), audio = audioOf(book);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {(reading || data.can_manage) && (pdf || audio) && (
        <div style={{ display: "flex", gap: 6 }}>
          {pdf && <a href={pdf} target="_blank" rel="noreferrer" style={half}><BookOpen size={13} /> O'qish</a>}
          {audio && <button onClick={() => setListening(!listening)} style={half}><Headphones size={13} /> Audio</button>}
        </div>
      )}
      {listening && audio && <audio controls autoPlay src={audio} style={{ width: "100%", height: 34 }} />}
      {!reading ? (
        <button onClick={() => onBorrow(book)} disabled={!!busy || data.locked} style={{ ...btn(data.locked ? "rgba(255,255,255,0.07)" : `linear-gradient(135deg, ${TEAL}, ${GOLD})`, data.locked ? "rgba(243,238,226,0.5)" : INK), cursor: data.locked ? "not-allowed" : "pointer" }}>
          {busy === book.id ? "…" : data.locked ? "Qulf" : `Bepul olish · ${data.borrow_days} kun`}
        </button>
      ) : (
        <>
          {!pdf && !audio && <span style={{ fontSize: 11.5, color: "rgba(243,238,226,0.6)", textAlign: "center" }}>Elektron nusxasi yo'q, kutubxonadan oling</span>}
          {!mine.quiz_passed && book.question_count > 0 && <button onClick={() => onQuiz(book)} style={btn(`linear-gradient(135deg, ${GOLD}, #D97706)`)}>Test ({book.question_count} savol)</button>}
          {!mine.returned_at && <button onClick={() => onReturn(book)} disabled={!!busy} style={btn("rgba(255,255,255,0.06)", "rgba(243,238,226,0.8)")}>{busy === book.id ? "…" : "Topshirish"}</button>}
          {mine.quiz_passed && <span style={{ fontSize: 12, color: TEAL, fontWeight: 600, display: "flex", justifyContent: "center", alignItems: "center", gap: 4 }}><CheckCircle2 size={13} /> Testdan o'tdingiz</span>}
        </>
      )}
    </div>
  );
}

export function BookDialog({ book, onClose, ...handlers }: BookHandlers & { book: Book; onClose: () => void }) {
  return (
    <Shell title={book.title} onClose={onClose}>
      {book.cover_url && <img src={book.cover_url} alt="" style={{ display: "block", maxHeight: 220, maxWidth: "100%", borderRadius: 12, margin: "0 auto 12px" }} onError={(e) => { e.currentTarget.style.display = "none"; }} />}
      {book.author && <div style={{ fontSize: 13, color: "rgba(243,238,226,0.6)", marginBottom: 8 }}>{book.author}</div>}
      {book.description && <p style={{ fontSize: 13.5, lineHeight: 1.5, margin: "0 0 10px", whiteSpace: "pre-wrap" }}>{book.description}</p>}
      {book.excerpt && <p style={{ fontSize: 13, lineHeight: 1.5, margin: "0 0 14px", paddingLeft: 10, borderLeft: `2px solid ${GOLD}66`, color: "rgba(243,238,226,0.75)", whiteSpace: "pre-wrap" }}>{book.excerpt}</p>}
      <BookActions book={book} {...handlers} />
    </Shell>
  );
}
