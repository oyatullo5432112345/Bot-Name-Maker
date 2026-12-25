// Kutubxona bosh qismi: to'xtagan joyidan davom etish va haftalik o'qish
import { BookOpen, Clock, Flame } from "lucide-react";
import { Link } from "wouter";
import { ASOSIY, Muqova, foizi, useLoad, vaqti, type Book } from "./library-shared";

interface Oqishim { seriya: number; bugun: number; bugunSoniya: number; hafta: number[]; sahifa: number; soniya: number; tugatgan: number }
const KUNLAR = ["Ya", "Du", "Se", "Ch", "Pa", "Ju", "Sh"];

export function DavomEt({ book }: { book: Book }) {
  const f = foizi(book);
  return (
    <section className="flex items-center gap-3 rounded-2xl border bg-card p-3 shadow-sm">
      <div className="w-16 shrink-0"><Muqova nom={book.title} url={book.cover_url} /></div>
      <div className="min-w-0 flex-1">
        <h2 className="break-words font-bold leading-snug">{book.title}</h2>
        <p className="text-sm text-muted-foreground"><span>{book.oqish!.sahifa}-sahifada to'xtagansiz</span>{book.oqish!.soniya >= 60 && <>, <span>{vaqti(book.oqish!.soniya)}</span></>}</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${f}%` }} /></div>
        <Link href={`/kutubxona/oqish/${book.id}`} className={`${ASOSIY} mt-2.5 w-full sm:w-auto`}><BookOpen className="h-4 w-4" /> Davom ettirish</Link>
      </div>
    </section>
  );
}

export function Seriya() {
  const { data } = useLoad<Oqishim>("/elib/oqishim");
  if (!data || data.sahifa === 0) return null;
  const eng = Math.max(...data.hafta, 1), bugun = new Date().getDay();
  return (
    <section className="rounded-2xl border bg-card p-3 shadow-sm">
      <div className="flex items-center gap-4">
      <div className="shrink-0 text-center">
        <p className="flex items-center justify-center gap-1 text-2xl font-extrabold tabular-nums"><Flame className={`h-6 w-6 ${data.seriya ? "text-orange-500" : "text-muted-foreground"}`} /> {data.seriya}</p>
        <p className="text-xs text-muted-foreground">kun ketma-ket</p>
      </div>
      <ol className="flex min-w-0 flex-1 items-end justify-between gap-1">
        {data.hafta.map((s, i) => (
          <li key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${s} sahifa`}>
            <span className="flex h-9 w-full max-w-6 items-end overflow-hidden rounded-md bg-muted"><span className="w-full rounded-md bg-orange-500" style={{ height: `${(s / eng) * 100}%` }} /></span>
            <span className={`text-[11px] ${i === 6 ? "font-bold" : "text-muted-foreground"}`}>{KUNLAR[(bugun + 1 + i) % 7]}</span>
          </li>
        ))}
      </ol>
      <p className="shrink-0 text-right text-sm text-muted-foreground"><b className="block text-foreground tabular-nums">{data.sahifa}</b> sahifa</p>
      </div>
      <p className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t pt-2.5 text-sm text-muted-foreground">
        <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-primary" /> Jami <b className="tabular-nums text-foreground">{vaqti(data.soniya)}</b></span>
        <span>Bugun <b className="tabular-nums text-foreground">{vaqti(data.bugunSoniya)}</b></span>
      </p>
    </section>
  );
}
