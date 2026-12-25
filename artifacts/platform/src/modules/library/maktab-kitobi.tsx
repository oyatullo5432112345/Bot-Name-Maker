// Maktabdagi qog'oz kitobni qo'shish: bittalab, bir nechta muqova rasmi bilan yoki Exceldan ro'yxat bilan
import { useMemo, useRef, useState } from "react";
import { Check, ImagePlus, Loader2, Minus, Plus, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { useBandlik } from "@/lib/yangilanish";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MuqovaTanlash } from "./add-book-dialog";
import { shrinkCover } from "./muqova-rasm";
import { ASOSIY, Muqova, ODDIY, Shell, useMaktab, type Book, type BooksResp } from "./library-shared";

export function Soni({ soni, setSoni, eng = 1 }: { soni: number; setSoni: (n: number) => void; eng?: number }) {
  const tugma = "flex h-11 w-10 shrink-0 items-center justify-center rounded-xl border bg-background hover:bg-muted disabled:opacity-40";
  return (
    <div className="flex items-center gap-1">
      <button onClick={() => setSoni(soni - 1)} disabled={soni <= eng} aria-label="Kamaytirish" className={tugma}><Minus className="h-4 w-4" /></button>
      <input inputMode="numeric" aria-label="Nusxalar soni" value={soni} onChange={(e) => setSoni(Math.min(5000, Math.max(eng, Number(e.target.value.replace(/\D/g, "")) || eng)))}
        className="h-11 w-14 rounded-xl border bg-background text-center text-base font-bold tabular-nums" />
      <button onClick={() => setSoni(soni + 1)} disabled={soni >= 5000} aria-label="Ko'paytirish" className={tugma}><Plus className="h-4 w-4" /></button>
    </div>
  );
}

const tozala = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

function Bittalab({ books, maktab, onSaqlandi }: { books: Book[]; maktab: number; onSaqlandi: () => void }) {
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [muqova, setMuqova] = useState("");
  const [soni, setSoni] = useState(1);
  const [tanlangan, setTanlangan] = useState<Book | null>(null);
  const [busy, setBusy] = useState(false);
  const [qoshildi, setQoshildi] = useState<string[]>([]);
  const nomi = useRef<HTMLInputElement>(null);
  useBandlik(!!title.trim());
  const mos = useMemo(() => { const q = tozala(title); return q.length < 3 ? [] : books.filter((b) => tozala(b.title).includes(q)).slice(0, 3); }, [books, title]);

  const save = async () => {
    if (!tanlangan && !title.trim()) { toast({ variant: "destructive", title: "Kitob nomini yozing" }); return; }
    setBusy(true);
    try {
      if (tanlangan) await api(`/elib/nusxa/${tanlangan.id}`, { method: "PUT", body: JSON.stringify({ soni, maktab_id: maktab }) });
      else await api("/elib/books", { method: "POST", body: JSON.stringify({ title, author, cover_url: muqova, soni, maktab_id: maktab }) });
      setQoshildi((q) => [tanlangan?.title ?? title.trim(), ...q]);
      setTitle(""); setAuthor(""); setMuqova(""); setSoni(1); setTanlangan(null);
      onSaqlandi();
      nomi.current?.focus();
    } catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-3">
      {tanlangan ? (
        <div className="flex items-center gap-3 rounded-2xl border border-primary bg-primary/5 p-2.5">
          <Muqova nom={tanlangan.title} url={tanlangan.cover_url} kichik />
          <div className="min-w-0 flex-1"><p className="break-words font-bold leading-snug">{tanlangan.title}</p><p className="text-sm text-muted-foreground">{tanlangan.author}</p></div>
          <button onClick={() => setTanlangan(null)} className="min-h-11 px-2 text-sm font-semibold text-primary">Boshqasi</button>
        </div>
      ) : (
        <>
          <div className="flex gap-3">
            <MuqovaTanlash nom={title} url={muqova} onTanla={setMuqova} />
            <div className="min-w-0 flex-1 space-y-2">
              <Input ref={nomi} className="h-11" placeholder="Kitob nomi" value={title} onChange={(e) => setTitle(e.target.value)} />
              <Input className="h-11" placeholder="Muallif" value={author} onChange={(e) => setAuthor(e.target.value)} />
            </div>
          </div>
          {mos.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-sm text-muted-foreground">Ro'yxatda bor, shu kitob bo'lsa bosing:</p>
              {mos.map((b) => (
                <button key={b.id} onClick={() => setTanlangan(b)} className="flex w-full items-center gap-3 rounded-xl border bg-card p-2 text-left hover:border-primary">
                  <Muqova nom={b.title} url={b.cover_url} kichik />
                  <span className="min-w-0"><span className="block break-words font-semibold leading-snug">{b.title}</span><span className="block text-sm text-muted-foreground">{b.author}</span></span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-medium">Maktabda nechta bor</span>
        <Soni soni={soni} setSoni={setSoni} />
      </div>
      <button onClick={() => void save()} disabled={busy} className={`${ASOSIY} w-full`}>{busy ? "Saqlanmoqda" : "Saqlash va keyingisi"}</button>
      {qoshildi.length > 0 && (
        <ul className="space-y-1 text-sm">
          {qoshildi.slice(0, 5).map((n, i) => <li key={i} className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300"><Check className="h-4 w-4 shrink-0" /> <span className="min-w-0 break-words">{n}</span></li>)}
        </ul>
      )}
    </div>
  );
}

interface Rasmli { n: number; rasm: string; title: string; author: string; soni: number; xato?: string }
/** Fayl nomi odam yozgan bo'lsa, kitob nomi shundan olinadi; kameraniki (IMG_2041, Screenshot...) tashlanadi */
const fayldanNom = (f: string) => {
  const nom = f.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim();
  return /\d{4,}/.test(nom) || /^(img|image|photo|screenshot|dsc|pxl|rasm|file)\b/i.test(nom) ? "" : nom;
};
let raqam = 0;

function RasmlarBilan({ maktab, onSaqlandi }: { maktab: number; onSaqlandi: () => void }) {
  const { toast } = useToast();
  const [q, setQ] = useState<Rasmli[]>([]);
  const [busy, setBusy] = useState("");
  useBandlik(q.length > 0);
  const yoz = (n: number, patch: Partial<Rasmli>) => setQ((l) => l.map((k) => (k.n === n ? { ...k, ...patch } : k)));
  const tanla = async (fayllar: File[]) => {
    setBusy("rasm");
    let otmadi = 0;
    // Telefon xotirasi to'lib qolmasligi uchun bittalab kichraytiriladi
    for (const f of fayllar.slice(0, 50)) {
      try { const rasm = await shrinkCover(f); setQ((l) => [...l, { n: ++raqam, rasm, title: fayldanNom(f.name), author: "", soni: 1 }]); } catch { otmadi++; }
    }
    setBusy("");
    if (otmadi) toast({ variant: "destructive", title: `${otmadi} ta rasmni o'qib bo'lmadi` });
  };
  const save = async () => {
    if (q.some((k) => !k.title.trim())) { toast({ variant: "destructive", title: "Hamma kitobning nomini yozing" }); return; }
    setBusy("saqlash");
    let soni = 0;
    for (const k of q) {
      try { await api("/elib/books", { method: "POST", body: JSON.stringify({ title: k.title, author: k.author, cover_url: k.rasm, soni: k.soni, maktab_id: maktab }) }); soni++; setQ((l) => l.filter((x) => x.n !== k.n)); }
      catch (e) { yoz(k.n, { xato: (e as Error).message }); }
    }
    setBusy("");
    if (soni) { toast({ title: `${soni} ta kitob saqlandi` }); onSaqlandi(); }
  };
  return (
    <div className="space-y-3">
      <label className={`${ODDIY} w-full cursor-pointer border-dashed`}>
        {busy === "rasm" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4 text-primary" />} {q.length ? "Yana rasm qo'shish" : "Muqova rasmlarini tanlash"}
        <input type="file" accept="image/*" multiple disabled={!!busy} className="hidden" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; void tanla(f); }} />
      </label>
      {q.length === 0 && <p className="text-sm text-muted-foreground">Bir nechta rasmni birdan tanlang: har bir rasm bitta kitob bo'ladi, keyin nomini yozasiz.</p>}
      <ul className="space-y-2">
        {q.map((k) => (
          <li key={k.n} className="flex gap-3 rounded-2xl border p-2.5">
            <img src={k.rasm} alt="" className="h-28 w-[74px] shrink-0 rounded-lg object-cover" />
            <div className="min-w-0 flex-1 space-y-2">
              <Input className="h-10" placeholder="Kitob nomi" value={k.title} onChange={(e) => yoz(k.n, { title: e.target.value, xato: undefined })} />
              <Input className="h-10" placeholder="Muallif" value={k.author} onChange={(e) => yoz(k.n, { author: e.target.value })} />
              <div className="flex items-center justify-between gap-1">
                <Soni soni={k.soni} setSoni={(soni) => yoz(k.n, { soni })} />
                <button onClick={() => setQ((l) => l.filter((x) => x.n !== k.n))} aria-label="Olib tashlash" className="flex h-11 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted"><Trash2 className="h-4 w-4" /></button>
              </div>
              {k.xato && <p className="text-sm text-red-600 dark:text-red-400">{k.xato}</p>}
            </div>
          </li>
        ))}
      </ul>
      {q.length > 0 && <button onClick={() => void save()} disabled={!!busy} className={`${ASOSIY} w-full`}>{busy === "saqlash" ? "Saqlanmoqda" : `${q.length} ta kitobni saqlash`}</button>}
    </div>
  );
}

interface Qator { title: string; author: string; soni: number }
/** Exceldan ko'chirilgan (tab), nuqtali vergul yoki vergul bilan ajratilgan qatorlar. Boshidagi tartib raqami tashlanadi */
export function royxatniOqi(matn: string): Qator[] {
  return matn.split(/\r?\n/).flatMap((q) => {
    const ajratgich = q.includes("\t") ? "\t" : q.includes(";") ? ";" : ",";
    const b = q.split(ajratgich).map((x) => x.trim()).filter(Boolean);
    if (b.length > 1 && /^\d+\.?$/.test(b[0]!)) b.shift();
    b[0] = (b[0] ?? "").replace(/^\d+[.)]\s+/, "");
    const soni = b.length > 1 && /^\d{1,4}$/.test(b.at(-1)!) ? Math.max(1, Number(b.pop())) : 1;
    if (!b[0] || /^(kitob(ning)?\s+)?nomi$/i.test(b[0])) return [];
    return [{ title: b[0].slice(0, 300), author: b.slice(1).join(", ").slice(0, 300), soni }];
  });
}

function RoyxatBilan({ maktab, onSaqlandi }: { maktab: number; onSaqlandi: () => void }) {
  const { toast } = useToast();
  const [matn, setMatn] = useState("");
  const [busy, setBusy] = useState(false);
  const q = useMemo(() => royxatniOqi(matn), [matn]);
  useBandlik(q.length > 0);
  const save = async () => {
    setBusy(true);
    try {
      const r = await api<{ jami: number; yangi: number }>("/elib/royxat", { method: "POST", body: JSON.stringify({ kitoblar: q, maktab_id: maktab }) });
      toast({ title: `${r.jami} ta kitob saqlandi`, description: r.yangi < r.jami ? `${r.jami - r.yangi} tasi ro'yxatda bor edi, soni yozildi` : undefined });
      setMatn(""); onSaqlandi();
    } catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBusy(false); }
  };
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Exceldagi ustunlarni belgilab, shu yerga qo'ying: nomi, muallifi, soni. Har qatorda bitta kitob.</p>
      <Textarea rows={7} value={matn} onChange={(e) => setMatn(e.target.value)} placeholder={"O'tkan kunlar; Abdulla Qodiriy; 12\nMehrobdan chayon; Abdulla Qodiriy; 8"} className="text-base sm:text-sm" />
      {q.length > 0 && (
        <ul className="max-h-52 divide-y overflow-y-auto rounded-xl border text-sm">
          {q.slice(0, 100).map((k, i) => (
            <li key={i} className="flex items-center gap-2 px-3 py-2"><span className="min-w-0 flex-1 break-words"><b>{k.title}</b>{k.author && <span className="text-muted-foreground">, {k.author}</span>}</span><b className="shrink-0 tabular-nums text-primary">{k.soni}</b></li>
          ))}
        </ul>
      )}
      {q.length > 500 && <p className="text-sm font-medium text-red-600 dark:text-red-400">Bir martada 500 tagacha kitob qo'shiladi. Ro'yxatni bo'lib yuboring.</p>}
      <button onClick={() => void save()} disabled={busy || q.length === 0 || q.length > 500} className={`${ASOSIY} w-full`}>{busy ? "Saqlanmoqda" : q.length ? `${q.length} ta kitobni saqlash` : "Saqlash"}</button>
    </div>
  );
}

export function MaktabKitobiDialog({ data, onClose, onSaqlandi }: { data: BooksResp; onClose: () => void; onSaqlandi: () => void }) {
  const [usul, setUsul] = useState<"bitta" | "rasm" | "royxat">("bitta");
  const { maktab, tanlash } = useMaktab(data);
  return (
    <Shell title="Maktab kitobini qo'shish" onClose={onClose}>
      {tanlash}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
        {([["bitta", "Bittalab"], ["rasm", "Rasmlar"], ["royxat", "Ro'yxat"]] as const).map(([v, nom]) => (
          <button key={nom} onClick={() => setUsul(v)} aria-pressed={usul === v} className={`min-h-10 rounded-lg text-sm font-medium ${usul === v ? "bg-background shadow-sm" : "text-muted-foreground"}`}>{nom}</button>
        ))}
      </div>
      {!maktab ? <p className="py-4 text-center text-sm text-muted-foreground">Kitob turgan maktabni tanlasangiz, qo'shish ochiladi.</p> : usul === "royxat" ? <RoyxatBilan maktab={maktab} onSaqlandi={onSaqlandi} /> : usul === "rasm" ? <RasmlarBilan maktab={maktab} onSaqlandi={onSaqlandi} /> : <Bittalab books={data.books} maktab={maktab} onSaqlandi={onSaqlandi} />}
      <button onClick={onClose} className={ODDIY}>Tayyor</button>
    </Shell>
  );
}
