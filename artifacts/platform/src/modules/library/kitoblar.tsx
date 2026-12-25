// Kitoblar ro'yxati: qidiruv, janr, ro'yxat yoki 3D xona. Elektron va maktab kitoblari uchun bitta
import { Suspense, lazy, useMemo, useState, type ReactNode } from "react";
import { Box, CheckCircle2, Clock, LayoutGrid, Loader2, School, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Muqova, ODDIY, foizi, qolidami, testiQolgan, type Book, type BooksResp } from "./library-shared";

const Xona3D = lazy(() => import("./xona-3d"));
const BIR_BET = 48;

/** Muqova ostidagi bitta qator holat */
function Holat({ b, data, qogoz }: { b: Book; data: BooksResp; qogoz: boolean }) {
  const sariq = "mt-1 flex items-center gap-1 text-sm font-semibold text-amber-700 dark:text-amber-300";
  if (qolidami(b)) return <span className={sariq}><Clock className="h-4 w-4 shrink-0" /> Sizda</span>;
  if (testiQolgan(b)) return <span className={sariq}><Clock className="h-4 w-4 shrink-0" /> Testi qolgan</span>;
  if (data.ariza?.book_id === b.id) return <span className="mt-1 block text-sm font-semibold text-blue-700 dark:text-blue-300">Ariza berilgan</span>;
  if (qogoz) {
    const bizda = b.nusxalar.find((n) => n.maktab_id === data.maktab);
    // Qaysi maktabniki va necha nusxa ekani muqova ostida turadi
    const manba = bizda ? [bizda] : b.nusxalar, soni = manba.reduce((s, n) => s + n.soni, 0), bosh = manba.reduce((s, n) => s + n.bosh, 0);
    return (
      <span className="mt-1.5 block space-y-0.5 text-sm">
        <span className="flex items-start gap-1.5"><School className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> <span className="min-w-0 break-words font-medium leading-snug">{manba.length > 1 ? `${manba.length} ta maktabda` : manba[0]?.nom ?? "Nusxasi yo'q"}</span></span>
        {soni > 0 && <span className="block"><b className="tabular-nums">{`${soni} nusxa`}</b>, <span className={`whitespace-nowrap ${bosh ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}`}>{bosh ? `${bosh} tasi bo'sh` : "hammasi band"}</span></span>}
      </span>
    );
  }
  if (b.my_borrow?.quiz_passed) return <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-4 w-4 shrink-0" /> O'qilgan</span>;
  return b.oqish ? <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${foizi(b)}%` }} /></span> : null;
}

const CHIP = (on: boolean) => `min-h-9 rounded-full border px-3.5 text-sm font-medium ${on ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`;

export function Kitoblar({ books, data, qogoz, davom, tugma, bosh, onOch, onDavom }: {
  books: Book[]; data: BooksResp; /** Maktabdagi qog'oz kitoblar */ qogoz: boolean; davom?: Book; tugma?: ReactNode; bosh: ReactNode; onOch: (b: Book) => void; onDavom: () => void;
}) {
  const { toast } = useToast();
  const [janr, setJanr] = useState("");
  const [soz, setSoz] = useState("");
  const [uch, setUch] = useState(false);
  const [soni, setSoni] = useState(BIR_BET);
  const bizda = useMemo(() => books.filter((b) => b.nusxalar.some((n) => n.maktab_id === data.maktab)), [books, data.maktab]);
  const [joy, setJoy] = useState<"biz" | "boshqa" | null>(null);
  // O'z maktabida kitob bo'lsa, avval o'shalar ko'rinadi
  const qayer = !qogoz || data.maktab === null ? "" : joy ?? (bizda.length ? "biz" : "boshqa");
  const manba = useMemo(() => qayer === "biz" ? bizda : qayer === "boshqa" ? books.filter((b) => !bizda.includes(b)) : books, [qayer, bizda, books]);
  const janrlar = [...new Set(manba.map((b) => b.janr).filter(Boolean))];
  const qidir = soz.trim().toLowerCase();
  const korinadi = useMemo(() => manba.filter((b) => (!janr || b.janr === janr) && (!qidir || `${b.title} ${b.author}`.toLowerCase().includes(qidir))), [manba, janr, qidir]);

  if (books.length === 0) return <div className="space-y-4">{tugma}{bosh}</div>;
  return (
    <section className="space-y-3">
      {tugma}
      {qayer && (
        <div className="grid grid-cols-2 gap-2">
          {([["biz", "Bizning maktab", bizda.length], ["boshqa", "Boshqa maktablar", books.length - bizda.length]] as const).map(([k, nom, n]) => (
            <button key={k} onClick={() => { setJoy(k); setJanr(""); }} aria-pressed={qayer === k} className={`${CHIP(qayer === k)} min-w-0 !px-1 whitespace-nowrap !text-[13px] sm:!text-sm`}><span>{nom}</span> <span className="tabular-nums opacity-80">{n}</span></button>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <label className="relative block min-w-0 flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={soz} onChange={(e) => setSoz(e.target.value)} placeholder="Kitob yoki muallif" aria-label="Kitob qidirish" className="h-11 w-full rounded-xl border bg-card pl-9 pr-3 text-base sm:text-sm" /></label>
        <div className="flex shrink-0 gap-1 rounded-xl bg-muted p-1">
          {([[false, "Ro'yxat", LayoutGrid], [true, "3D xona", Box]] as const).map(([v, nom, Icon]) => (
            <button key={nom} onClick={() => setUch(v)} aria-pressed={uch === v} aria-label={nom}
              className={`flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium ${uch === v ? "bg-background shadow-sm" : "text-muted-foreground"}`}><Icon className="h-4 w-4" /> {v ? <span>3D</span> : <span className="hidden sm:inline">Ro'yxat</span>}</button>
          ))}
        </div>
      </div>
      {janrlar.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {["", ...janrlar].map((j) => <button key={j} onClick={() => setJanr(j)} aria-pressed={janr === j} className={CHIP(janr === j)}>{j || "Hammasi"}</button>)}
        </div>
      )}
      {korinadi.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">{qidir || janr ? "Bunday kitob topilmadi" : qayer === "biz" ? "Maktabingizda hali kitob yo'q" : "Hozircha kitob yo'q"}</p> : uch ? (
        <Suspense fallback={<div className="flex h-[62vh] min-h-[400px] items-center justify-center rounded-2xl border"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}>
          <Xona3D books={korinadi} davom={davom} onSelect={onOch} onDavom={onDavom}
            onXato={() => { setUch(false); toast({ title: "Bu qurilmada 3D ishlamadi", description: "Kitoblar ro'yxatda ochildi" }); }} />
        </Suspense>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {korinadi.slice(0, soni).map((b) => (
              <li key={b.id} className="min-w-0">
                <button onClick={() => onOch(b)} className="flex h-full w-full flex-col justify-start rounded-2xl border bg-card p-2.5 text-left shadow-sm transition hover:border-primary/50 active:scale-[.98]">
                  <Muqova nom={b.title} muallif={b.author} url={b.cover_url} />
                  <span className="mt-2 block break-words font-bold leading-snug">{b.title}</span>
                  {b.author && <span className="block break-words text-sm text-muted-foreground">{b.author}</span>}
                  <Holat b={b} data={data} qogoz={qogoz} />
                </button>
              </li>
            ))}
          </ul>
          {korinadi.length > soni && <button onClick={() => setSoni(soni + BIR_BET)} className={`${ODDIY} w-full`}>{`Yana ${Math.min(BIR_BET, korinadi.length - soni)} ta ko'rsatish`}</button>}
        </>
      )}
    </section>
  );
}
