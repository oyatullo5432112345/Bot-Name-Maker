// Bitta kitob oynasi: elektronini o'qish va tinglash, qog'oziga ariza, kutubxonachi uchun nusxalar va berish.
//   Bosh ro'yxat ham, 3D xona ham shu oynani ochadi.
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { BookOpen, CheckCircle2, Clock, Hand, Headphones, ImagePlus, Loader2, Pencil, Search } from "lucide-react";
import { AmalMenyu } from "@/components/royxat";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import {
  ASOSIY, Muqova, ODDIY, Shell, audioOf, pdfOf, qolganKun, qolidami, sana, useMaktab, type Ariza, type Book, type BooksResp, type Nusxa,
} from "./library-shared";
import { shrinkCover } from "./muqova-rasm";
import { Soni } from "./maktab-kitobi";

export interface BookHandlers {
  data: BooksResp;
  yangila: () => Promise<void>;
  onQuiz: (b: Book) => void;
  onTahrir: (b: Book) => void;
}

/** So'rov yuborish: tugma bandligi, xato xabari va ro'yxatni yangilash bitta joyda */
export function useAmal(yangila: () => Promise<void>) {
  const { toast } = useToast();
  const [busy, setBusy] = useState("");
  const amal = async (kalit: string, yol: string, method: string, body?: unknown, xabar?: { title: string; description?: string }): Promise<boolean> => {
    setBusy(kalit);
    try { await api(yol, { method, ...(body ? { body: JSON.stringify(body) } : {}) }); if (xabar) toast(xabar); await yangila(); return true; }
    catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); return false; }
    finally { setBusy(""); }
  };
  return { busy, amal };
}

const Aylana = () => <Loader2 className="h-4 w-4 animate-spin" />;
const OTGAN = "flex items-center justify-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300";

/** Yuborilgan ariza: qayerga borish va qachongacha kuchda ekani */
export function ArizaHolati({ ariza, yangila }: { ariza: Ariza; yangila: () => Promise<void> }) {
  const { busy, amal } = useAmal(yangila);
  return (
    <div className="space-y-2.5 rounded-2xl border border-blue-500/30 bg-blue-500/10 p-3 text-sm">
      <p className="flex items-center gap-2 font-bold"><Hand className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" /> Arizangiz yuborildi</p>
      <p className="leading-snug"><span>{`${ariza.maktab} kutubxonasiga boring.`}</span> <span>Kutubxonachi kitobni qo'lingizga berib, tasdiqlaydi.</span> <span className="text-muted-foreground">{`Kitob siz uchun ${sana(ariza.tugaydi)} kunigacha turadi.`}</span></p>
      <button onClick={() => void amal("bekor", "/elib/ariza/bekor", "POST", {}, { title: "Ariza bekor qilindi" })} disabled={!!busy} className={ODDIY}>{busy && <Aylana />} Arizani bekor qilish</button>
    </div>
  );
}

/** Qo'ldagi kitobni qaytarish muddati */
export function Muddat({ muddat }: { muddat: string }) {
  const kun = qolganKun(muddat);
  return kun > 0
    ? <span className="flex items-center gap-1.5 text-sm text-muted-foreground"><Clock className="h-4 w-4 shrink-0" /> {`${sana(muddat)} gacha, ${kun} kun qoldi`}</span>
    : <span className="flex items-center gap-1.5 text-sm font-semibold text-red-600 dark:text-red-400"><Clock className="h-4 w-4 shrink-0" /> {kun === 0 ? "Bugun qaytarish kerak" : `Muddati ${-kun} kun o'tgan`}</span>;
}

function Elektron({ book }: { book: Book }) {
  const [tingla, setTingla] = useState(false);
  const pdf = pdfOf(book), audio = audioOf(book);
  return (
    <>
      <div className="flex gap-2">
        {pdf && <Link href={`/kutubxona/oqish/${book.id}`} className={`${ASOSIY} flex-1`}><BookOpen className="h-4 w-4" /> {book.oqish && !book.oqish.tugatdi ? "Davom ettirish" : "O'qish"}</Link>}
        {audio && <button onClick={() => setTingla(!tingla)} className={`${ODDIY} flex-1`}><Headphones className="h-4 w-4" /> Tinglash</button>}
      </div>
      {tingla && audio && <audio controls autoPlay src={audio} className="h-10 w-full" />}
    </>
  );
}

function Maktabda({ n, oz, children }: { n: Nusxa; oz: boolean; children?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl border bg-muted/40 px-3 py-2.5">
      <span className="min-w-0">
        <span className="block break-words font-semibold leading-snug">{n.nom}{oz && <span className="font-normal text-muted-foreground"> (bizda)</span>}</span>
        <span className={`text-sm ${n.bosh ? "text-muted-foreground" : "font-medium text-amber-700 dark:text-amber-300"}`}>{n.bosh ? `${n.soni} tadan ${n.bosh} tasi bo'sh` : "Hozir hammasi band"}</span>
      </span>
      {children}
    </li>
  );
}

function Qogoz({ book, data, yangila }: { book: Book } & Pick<BookHandlers, "data" | "yangila">) {
  const { busy, amal } = useAmal(yangila);
  if (book.nusxalar.length === 0) return null;
  const royxat = [...book.nusxalar].sort((a, b) => Number(b.maktab_id === data.maktab) - Number(a.maktab_id === data.maktab));
  const tosiq = data.ariza ? "Bitta arizangiz bor. Avval o'sha kitobni oling yoki arizani bekor qiling."
    : data.tosiq === "qolida" ? "Qo'lingizdagi kitobni qaytarsangiz, yangisiga ariza berasiz."
    : data.tosiq === "testi" ? "Oldingi kitobning testidan o'tsangiz, yangisiga ariza berasiz." : "";
  const oladi = !data.can_manage && !qolidami(book) && data.ariza?.book_id !== book.id;
  return (
    <section className="space-y-2">
      <h3 className="font-bold">Qog'oz kitob</h3>
      {data.ariza?.book_id === book.id && <ArizaHolati ariza={data.ariza} yangila={yangila} />}
      {qolidami(book) && <div className="rounded-xl bg-muted/50 px-3 py-2.5"><p className="text-sm font-semibold">Kitob sizda</p><Muddat muddat={book.my_borrow!.due_at} /></div>}
      <ul className="space-y-2">
        {royxat.map((n) => (
          <Maktabda key={n.maktab_id} n={n} oz={n.maktab_id === data.maktab}>
            {oladi && !tosiq && n.bosh > 0 && (
              <button onClick={() => void amal(String(n.maktab_id), "/elib/ariza", "POST", { book_id: book.id, maktab_id: n.maktab_id }, { title: "Ariza yuborildi", description: "Endi kutubxonaga borib, kitobni oling" })}
                disabled={!!busy} className={book.ochiq ? ODDIY : ASOSIY}>{busy === String(n.maktab_id) && <Aylana />} Ariza berish</button>
            )}
          </Maktabda>
        ))}
      </ul>
      {oladi && tosiq && <p className="text-sm text-muted-foreground">{tosiq}</p>}
    </section>
  );
}

interface Oquvchi { login: string; name: string; class_name: string }
/** Arizasiz kelgan o'quvchi: ismi bilan topib, kitob shu yerda beriladi */
function Berish({ book, maktab, yangila }: { book: Book; maktab: number; yangila: () => Promise<void> }) {
  const { busy, amal } = useAmal(yangila);
  const [q, setQ] = useState("");
  const [topildi, setTopildi] = useState<Oquvchi[] | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setTopildi(null); return; }
    let joriy = true;
    const t = setTimeout(() => { api<Oquvchi[]>(`/elib/oquvchilar?q=${encodeURIComponent(q.trim())}&maktab_id=${maktab}`).then((r) => { if (joriy) setTopildi(r); }, () => { if (joriy) setTopildi([]); }); }, 300);
    return () => { joriy = false; clearTimeout(t); };
  }, [q, maktab]);
  return (
    <div className="space-y-2">
      <label className="relative block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="O'quvchining ismi" aria-label="O'quvchini qidirish" className="h-11 w-full rounded-xl border bg-background pl-9 pr-3 text-base sm:text-sm" /></label>
      {topildi && (topildi.length === 0 ? <p className="text-sm text-muted-foreground">Bunday o'quvchi topilmadi</p> : (
        <ul className="space-y-1.5">
          {topildi.map((u) => (
            <li key={u.login} className="flex items-center gap-2 rounded-xl border px-3 py-2">
              <span className="min-w-0 flex-1 text-sm"><b className="block break-words leading-snug">{u.name}</b><span className="text-muted-foreground">{u.class_name}</span></span>
              <button onClick={() => void amal(u.login, "/elib/berish", "POST", { book_id: book.id, login: u.login, maktab_id: maktab }, { title: "Kitob berildi", description: u.name }).then((ok) => { if (ok) setQ(""); })} disabled={!!busy} className={ASOSIY}>{busy === u.login && <Aylana />} Berdim</button>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

function Boshqaruv({ book, data, yangila }: { book: Book } & Pick<BookHandlers, "data" | "yangila">) {
  const { busy, amal } = useAmal(yangila);
  const { maktab, tanlash } = useMaktab(data);
  const bizda = book.nusxalar.find((n) => n.maktab_id === maktab);
  const [soni, setSoni] = useState(bizda?.soni ?? 0);
  const [ber, setBer] = useState(false);
  useEffect(() => setSoni(bizda?.soni ?? 0), [bizda?.soni, maktab]);
  return (
    <section className="space-y-3 rounded-2xl border p-3">
      {tanlash}
      {maktab > 0 && <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold">{data.maktab === null ? "Shu maktabda nechta bor" : "Bizda nechta bor"}</span>
        <Soni soni={soni} setSoni={setSoni} eng={0} />
      </div>}
      {soni !== (bizda?.soni ?? 0) && <button onClick={() => void amal("soni", `/elib/nusxa/${book.id}`, "PUT", { soni, maktab_id: maktab }, { title: "Saqlandi" })} disabled={!!busy} className={`${ASOSIY} w-full`}>{busy === "soni" && <Aylana />} Sonini saqlash</button>}
      {!!bizda?.bosh && (ber ? <Berish book={book} maktab={maktab} yangila={yangila} /> : <button onClick={() => setBer(true)} className={`${ODDIY} w-full`}><Hand className="h-4 w-4 text-primary" /> O'quvchiga berish</button>)}
    </section>
  );
}

export function BookDialog({ book, data, yangila, onQuiz, onTahrir, onClose }: BookHandlers & { book: Book; onClose: () => void }) {
  const { busy, amal } = useAmal(yangila);
  const { toast } = useToast();
  const muqova = async (f: File) => {
    let cover_url: string;
    try { cover_url = await shrinkCover(f); } catch { toast({ variant: "destructive", title: "Rasmni o'qib bo'lmadi", description: "Boshqa rasm tanlang" }); return; }
    const { title, author, description, janr } = book;
    await amal("muqova", `/elib/books/${book.id}`, "PATCH", { title, author, description, janr, cover_url }, { title: "Muqova saqlandi" });
  };
  const otgan = !!book.my_borrow?.quiz_passed;
  // Elektronini o'qib tugatgan yoki qog'ozini olgan o'quvchi testga kiradi
  const testga = book.oqish?.tugatdi || !!book.my_borrow?.nusxa_maktab;
  return (
    <Shell title={book.title} onClose={onClose}>
      <div className="relative">
        <div className="mx-auto w-36"><Muqova nom={book.title} muallif={book.author} url={book.cover_url} /></div>
        {book.meniki && !book.cover_url && (
          <div className="mt-2 text-center"><label className={`${ODDIY} cursor-pointer`}>
            {busy === "muqova" ? <Aylana /> : <ImagePlus className="h-4 w-4 text-primary" />} Muqova rasmini qo'yish
            <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void muqova(f); }} />
          </label></div>
        )}
        {book.meniki && (
          <div className="absolute right-0 top-0">
            <AmalMenyu kim={book.title} amallar={[{ nom: "Tahrirlash va test", icon: Pencil, bajar: () => onTahrir(book) }]}
              ochirish={{ matn: `"${book.title}" va o'quvchilarning shu kitob bo'yicha natijalari o'chadi.`, bajar: () => void amal("och", `/elib/books/${book.id}`, "DELETE", undefined, { title: "O'chirildi" }).then((ok) => { if (ok) onClose(); }) }} />
          </div>
        )}
      </div>
      {book.author && <p className="text-center text-sm text-muted-foreground">{book.author}</p>}
      {book.description && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{book.description}</p>}
      {book.excerpt && <p className="whitespace-pre-wrap break-words rounded-xl bg-muted/50 p-3 text-sm italic leading-relaxed text-muted-foreground">{book.excerpt}</p>}
      {book.ochiq && <Elektron book={book} />}
      {otgan ? <p className={OTGAN}><CheckCircle2 className="h-4 w-4" /> Testdan o'tdingiz</p>
        : book.question_count > 0 && (testga
          ? <button onClick={() => onQuiz(book)} className={ODDIY}>{`Test yechish, ${book.question_count} savol`}</button>
          : !data.can_manage && <p className="text-center text-sm text-muted-foreground">Oxirigacha o'qisangiz, test ochiladi va tanga olasiz</p>)}
      <Qogoz book={book} data={data} yangila={yangila} />
      {data.can_manage && <Boshqaruv book={book} data={data} yangila={yangila} />}
      {(book.sahifa || book.manba) && <p className="text-center text-xs text-muted-foreground">{[book.sinf, book.sahifa && `${book.sahifa} sahifa`, book.manba && `Manba: ${book.manba}`, book.litsenziya].filter(Boolean).join(", ")}</p>}
    </Shell>
  );
}
