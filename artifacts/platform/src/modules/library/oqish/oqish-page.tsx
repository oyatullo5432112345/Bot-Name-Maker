// Kitob o'qish oynasi (/kutubxona/oqish/:id): butun ekranda, kitob yoki matn ko'rinishida
import { useOrqaga } from "@/lib/orqaga";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Bookmark, BookmarkCheck, BookOpen, ChevronLeft, ChevronRight, Clock, Highlighter, List, Loader2, Settings2, Type, X } from "lucide-react";
import { api } from "@/lib/face";
import { ASOSIY, ODDIY, Muqova, pdfOf, vaqti, type Belgi, type Book, type BooksResp } from "../library-shared";
import { QuizDialog } from "../quiz-dialog";
import { telefondagi, useOqish } from "./holat";
import { Izlar, RANGLAR, TOXTADIM, oraliqSatri, qoy } from "./marker";
import { Kitob, type Abzas, type Bob } from "./pdf";
import { OchiqKitob, QOGOZ, type Rang } from "./varaq";

interface Sozlama { rejim: "kitob" | "matn"; rang: Rang; shrift: number; zoom: number }
const SOZLAMA = "talim_oqish_sozlama";
const ODATIY: Sozlama = { rejim: "kitob", rang: "oq", shrift: 19, zoom: 1 };
const FON: Record<Rang, string> = { oq: "#e4e1dc", sepia: "#d9c7a3", tun: "#0d0d10" };
const MATN: Record<Rang, string> = { oq: "#1c1917", sepia: "#43341f", tun: "#d6d3d1" };
const NOMI: Record<Rang, string> = { oq: "Oq", sepia: "Sariq", tun: "Tungi" };

export default function KitobOqish() {
  const { id = "" } = useParams<{ id: string }>();
  const [, git] = useLocation();
  const [book, setBook] = useState<Book | null>(null);
  const [kitob, setKitob] = useState<Kitob | null>(null);
  const [foiz, setFoiz] = useState(0);
  const [xato, setXato] = useState("");

  useEffect(() => {
    let k: Kitob | null = null, faol = true;
    (async () => {
      const { books } = await api<BooksResp>("/elib/books");
      const b = books.find((x) => x.id === id);
      if (!faol) return;
      if (!b || !pdfOf(b)) { setXato("Bu kitobning elektron nusxasi topilmadi."); return; }
      setBook(b);
      try { localStorage.setItem("talim_oxirgi_kitob", id); } catch { /* xotira yopiq */ }
      k = await Kitob.och(pdfOf(b), setFoiz);
      if (faol) setKitob(k); else k.yop();
    })().catch(() => faol && setXato("Kitob ochilmadi. Internetni tekshirib, qayta urining."));
    return () => { faol = false; k?.yop(); };
  }, [id]);
  useEffect(() => {
    const eski = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = eski; };
  }, []);

  // Sahifa qolipidan tashqarida: menyu va qor ustida turadi
  if (book && kitob) return createPortal(<Oyna book={book} kitob={kitob} chiq={() => git("/kutubxona")} />, document.body);
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-background p-6 text-center">
      {book && <div className="w-32"><Muqova nom={book.title} url={book.cover_url} /></div>}
      {xato ? (
        <>
          <p>{xato}</p>
          {book && /^https?:/.test(book.pdf_url) && <a href={book.pdf_url} target="_blank" rel="noreferrer" className={ASOSIY}>Boshqa oynada ochish</a>}
          <button onClick={() => git("/kutubxona")} className={ODDIY}>Kutubxonaga qaytish</button>
        </>
      ) : (
        <>
          <p className="font-semibold">{book?.title ?? "Kitob ochilmoqda"}</p>
          <div className="h-1.5 w-40 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${foiz}%` }} /></div>
        </>
      )}
    </div>, document.body);
}

function Oyna({ book, kitob, chiq }: { book: Book; kitob: Kitob; chiq: () => void }) {
  const jami = kitob.sahifalar;
  const [sahifa, setSahifa] = useState(() => Math.min(jami, telefondagi(book.id)?.sahifa ?? book.oqish?.sahifa ?? 1));
  const [soz, setSoz] = useState<Sozlama>(() => { try { return { ...ODATIY, ...JSON.parse(localStorage.getItem(SOZLAMA) ?? "{}") as Partial<Sozlama> }; } catch { return ODATIY; } });
  const [panel, setPanel] = useState(true);
  const [oyna, setOyna] = useState<"mundarija" | "sozlama" | "tamom" | "test" | null>(null);
  const [boblar, setBoblar] = useState<Bob[]>([]);
  const maydon = useRef<HTMLDivElement>(null);
  const [joy, setJoy] = useState({ eni: 0, boyi: 0 });

  const ozgar = (p: Partial<Sozlama>) => setSoz((s) => {
    const y = { ...s, ...p };
    try { localStorage.setItem(SOZLAMA, JSON.stringify(y)); } catch { /* xotira yopiq */ }
    return y;
  });

  useEffect(() => { kitob.mundarija().then(setBoblar, () => {}); }, [kitob]);
  useEffect(() => {
    const el = maydon.current;
    if (!el) return;
    const o = new ResizeObserver(() => setJoy({ eni: el.clientWidth, boyi: el.clientHeight }));
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const juft = soz.rejim === "kitob" && joy.eni >= 760 && joy.eni > joy.boyi;
  // Muqova yolg'iz turadi, keyin 2-3, 4-5
  const boshi = juft ? (sahifa <= 1 ? 0 : sahifa - (sahifa % 2)) : sahifa;
  const ochiq = useMemo(() => (juft ? [boshi, boshi + 1] : [sahifa]).filter((n) => n >= 1 && n <= jami), [juft, boshi, sahifa, jami]);
  const { tugatdi, xatchoplar, xatchop, belgilar, belgila, soniya, yubor } = useOqish(book.id, jami, ochiq, { xatchoplar: book.oqish?.xatchoplar ?? [], belgilar: book.oqish?.belgilar ?? [], soniya: book.oqish?.soniya ?? 0 }, !!book.oqish?.tugatdi);
  const [marker, setMarker] = useState<number | null>(null);
  const [chizilmoqda, setChizilmoqda] = useState<Belgi | null>(null);
  const oxiri = ochiq.includes(jami);
  useOrqaga(oyna ? () => setOyna(null) : chiq);

  const olcham = useMemo(() => {
    const eni = joy.eni - (juft ? 32 : 0), boyi = joy.boyi - (juft ? 24 : 0);
    const e = Math.min(eni / (juft ? 2 : 1), boyi / kitob.nisbat);
    const z = soz.zoom;
    return { eni: Math.max(1, Math.floor(e * z)), boyi: Math.max(1, Math.floor(e * z * kitob.nisbat)) };
  }, [joy, juft, kitob, soz.zoom]);

  const keyingi = useCallback(() => {
    if (oxiri) { setOyna("tamom"); void yubor(); return; }
    setSahifa(juft ? Math.min(jami, boshi + 2) : sahifa + 1);
  }, [oxiri, juft, boshi, sahifa, jami, yubor]);
  const oldingi = useCallback(() => setSahifa(Math.max(1, juft ? boshi - 2 : sahifa - 1)), [juft, boshi, sahifa]);

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (oyna) return;
      if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); keyingi(); }
      else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); oldingi(); }
      else if (e.key === "Escape") chiq();
    };
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  }, [keyingi, oldingi, oyna, chiq]);
  useEffect(() => { maydon.current?.scrollTo({ top: 0 }); }, [sahifa]);

  // Barmoq bilan surish yoki ekran chetini bosish: varaqlash; o'rtasini bosish: tugmalarni yashirish
  const bosh = useRef<{ x: number; y: number } | null>(null);
  // Marker yoqilgan: bosilgan satr bo'yaladi, surilsa bir nechta satr
  const iz = useRef<{ bet: HTMLElement; s: number; y: number } | null>(null);
  const nisbiy = (bet: HTMLElement, y: number) => { const r = bet.getBoundingClientRect(); return Math.min(1, Math.max(0, (y - r.top) / r.height)); };
  const tushdi = (e: PointerEvent) => {
    bosh.current = { x: e.clientX, y: e.clientY };
    const bet = marker === null ? null : (e.target as Element).closest<HTMLElement>("[data-bet]");
    iz.current = bet ? { bet, s: Number(bet.dataset["bet"]), y: nisbiy(bet, e.clientY) } : null;
  };
  const surildi = (e: PointerEvent) => {
    const i = iz.current;
    if (!i || marker === null || Math.abs(e.clientY - bosh.current!.y) < 10) return;
    const y = nisbiy(i.bet, e.clientY);
    setChizilmoqda({ s: i.s, t: Math.min(i.y, y), p: Math.max(i.y, y), r: marker, m: "" });
  };
  const bekor = () => { bosh.current = null; iz.current = null; setChizilmoqda(null); };
  const boya = async (r: number, i: { s: number; y: number }, y: number, surdi: boolean) => {
    const satr = await kitob.satr(i.s).catch(() => []);
    setChizilmoqda(null);
    belgila(qoy(belgilar, i.s, oraliqSatri(satr, i.y, y), r, surdi));
  };
  const kotarildi = (e: PointerEvent) => {
    const b = bosh.current;
    bosh.current = null;
    if (!b || (e.target as Element).closest("button")) return;
    const dx = e.clientX - b.x, dy = e.clientY - b.y, i = iz.current;
    if (marker !== null && soz.rejim === "kitob") {
      iz.current = null;
      if (i) void boya(marker, i, nisbiy(i.bet, e.clientY), Math.abs(dy) > 10);
      return;
    }
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) { if (soz.zoom === 1 || soz.rejim === "matn") { if (dx < 0) keyingi(); else oldingi(); } return; }
    if (marker !== null || Math.abs(dx) > 10 || Math.abs(dy) > 10 || window.getSelection()?.toString()) return;
    const x = (e.clientX - maydon.current!.getBoundingClientRect().left) / joy.eni;
    if (x > 0.7) keyingi(); else if (x < 0.3) oldingi(); else setPanel((p) => !p);
  };

  const belgili = ochiq.some((n) => xatchoplar.includes(n));
  const daqiqa = Math.max(1, Math.round((jami - (ochiq[ochiq.length - 1] ?? 1)) * 0.9));
  const tugma = "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-muted";

  return (
    <div className="fixed inset-0 z-50 flex flex-col" style={{ background: FON[soz.rang] }}>
      <header className={`flex shrink-0 items-center gap-1 border-b bg-background px-1.5 py-1 ${panel ? "" : "hidden"}`}>
        <button onClick={chiq} aria-label="Kutubxonaga qaytish" className={tugma}><ArrowLeft className="h-5 w-5" /></button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-bold">{book.title}</h1>
          <Soat soniya={soniya} />
        </div>
        <button onClick={() => { setMarker(marker === null ? 0 : null); setChizilmoqda(null); }} aria-label="Marker" aria-pressed={marker !== null} className={`${tugma} ${marker !== null ? "bg-muted" : ""}`}><Highlighter className="h-5 w-5" style={marker !== null ? { color: RANGLAR[marker]!.rang } : undefined} /></button>
        <button onClick={() => xatchop(ochiq[0]!)} aria-label="Xatcho'p" aria-pressed={belgili} className={tugma}>{belgili ? <BookmarkCheck className="h-5 w-5 text-primary" /> : <Bookmark className="h-5 w-5" />}</button>
        <button onClick={() => setOyna("mundarija")} aria-label="Mundarija" className={tugma}><List className="h-5 w-5" /></button>
        <button onClick={() => setOyna("sozlama")} aria-label="Ko'rinish" className={tugma}><Settings2 className="h-5 w-5" /></button>
      </header>
      {marker !== null && (
        <div role="toolbar" aria-label="Marker rangi" className="flex shrink-0 flex-wrap items-center justify-center gap-1 border-b bg-background px-2 py-1.5">
          {RANGLAR.map((q, i) => (
            <button key={q.nom} onClick={() => setMarker(i)} aria-pressed={marker === i} aria-label={q.nom}
              className={`flex min-h-10 items-center gap-1.5 rounded-xl border-2 px-1.5 text-[13px] font-semibold ${marker === i ? "border-foreground" : "border-transparent"}`}>
              <span className="h-6 w-6 rounded-full" style={{ background: q.rang }} />{i === TOXTADIM && <span>To'xtadim</span>}</button>
          ))}
          <button onClick={() => { setMarker(null); setChizilmoqda(null); }} className="min-h-10 rounded-xl bg-primary px-3 text-[13px] font-semibold text-primary-foreground">Tayyor</button>
          <p className="w-full text-center text-xs text-muted-foreground">Satrni bosing yoki suring. Qayta bossangiz, o'chadi.</p>
        </div>
      )}

      <div ref={maydon} onPointerDown={tushdi} onPointerMove={surildi} onPointerUp={kotarildi} onPointerCancel={bekor}
        className="relative min-h-0 flex-1 overflow-auto" style={{ cursor: marker !== null ? "text" : undefined, touchAction: marker !== null && soz.rejim === "kitob" ? "none" : soz.zoom > 1 && soz.rejim === "kitob" ? "auto" : "pan-y" }}>
        {joy.eni > 0 && (soz.rejim === "kitob"
          ? <div className="flex min-h-full min-w-full items-center justify-center" style={{ width: "max-content" }}><OchiqKitob kitob={kitob} n={boshi} juft={juft} olcham={olcham} rang={soz.rang}
              ustida={(k) => <Izlar kitob={kitob} n={k} rang={soz.rang} belgilar={[...belgilar, ...(chizilmoqda ? [chizilmoqda] : [])].filter((b) => b.s === k)} />} /></div>
          : <MatnBet kitob={kitob} n={sahifa} soz={soz} keyingi={keyingi} belgilar={belgilar.filter((b) => b.s === sahifa)}
              boya={marker === null ? null : (a) => belgila(qoy(belgilar, sahifa, [{ matn: a.matn, t: a.t, p: a.p, x1: 0, x2: 1 }], marker, false))} />)}
      </div>

      <footer className={`shrink-0 border-t bg-background px-2 pb-[max(.35rem,env(safe-area-inset-bottom))] pt-1 ${panel ? "" : "hidden"}`}>
        <div className="mx-auto flex max-w-3xl items-center gap-1">
          <button onClick={oldingi} disabled={ochiq[0] === 1} aria-label="Oldingi sahifa" className={`${tugma} disabled:opacity-30`}><ChevronLeft className="h-6 w-6" /></button>
          <div className="min-w-0 flex-1">
            <input type="range" min={1} max={jami} value={sahifa} onChange={(e) => setSahifa(Number(e.target.value))} aria-label="Sahifa" className="block h-7 w-full accent-primary" />
            <p className="flex justify-between text-xs tabular-nums text-muted-foreground"><span>{ochiq.join("-")} / {jami}</span>{oxiri ? <span>Oxirgi sahifa</span> : <span>{daqiqa} daqiqacha qoldi</span>}</p>
          </div>
          <button onClick={keyingi} aria-label="Keyingi sahifa" className={tugma}><ChevronRight className="h-6 w-6" /></button>
        </div>
      </footer>

      {oyna === "mundarija" && (
        <Pastdan nom="Mundarija" yop={() => setOyna(null)}>
          {xatchoplar.length > 0 && (
            <div className="mb-3">
              <h3 className="mb-1.5 text-sm font-semibold text-muted-foreground">Xatcho'plar</h3>
              <div className="flex flex-wrap gap-2">{xatchoplar.map((n) => <button key={n} onClick={() => { setSahifa(n); setOyna(null); }} className={ODDIY}><Bookmark className="h-4 w-4 text-primary" /> {n}-sahifa</button>)}</div>
            </div>
          )}
          {belgilar.length > 0 && (
            <div className="mb-3">
              <h3 className="mb-1.5 text-sm font-semibold text-muted-foreground">Belgilarim</h3>
              <ul className="divide-y rounded-xl border">
                {[...belgilar].sort((a, b) => Number(b.r === TOXTADIM) - Number(a.r === TOXTADIM)).map((b, i) => (
                  <li key={i}><button onClick={() => { setSahifa(b.s); setOyna(null); }} className="flex min-h-11 w-full items-center gap-2.5 px-3 py-2 text-left text-sm">
                    <span className="h-4 w-4 shrink-0 rounded-full" style={{ background: RANGLAR[b.r]!.rang }} />
                    <span className="min-w-0 flex-1">{b.r === TOXTADIM && <b className="block">Shu yerda to'xtadim</b>}<span className="block truncate">{b.m || `${b.s}-sahifa`}</span></span>
                    <span className="tabular-nums text-muted-foreground">{b.s}</span></button></li>
                ))}
              </ul>
            </div>
          )}
          {boblar.length === 0 ? <p className="py-4 text-center text-sm text-muted-foreground">Bu kitobda mundarija yo'q. Pastdagi chiziqni surib, kerakli sahifaga o'ting.</p> : (
            <ul className="divide-y">
              {boblar.map((b, i) => {
                const shu = b.sahifa <= sahifa && (boblar[i + 1]?.sahifa ?? Infinity) > sahifa;
                return (
                  <li key={i}><button onClick={() => { setSahifa(b.sahifa); setOyna(null); }} className={`flex min-h-11 w-full items-center gap-3 py-2 text-left text-sm ${b.ichki ? "pl-4" : ""} ${shu ? "font-bold text-primary" : ""}`}>
                    <span className="min-w-0 flex-1 break-words">{b.nom}</span><span className="tabular-nums text-muted-foreground">{b.sahifa}</span></button></li>
                );
              })}
            </ul>
          )}
        </Pastdan>
      )}
      {oyna === "sozlama" && (
        <Pastdan nom="Ko'rinish" yop={() => setOyna(null)}>
          <div className="space-y-4 pb-2">
            <div className="grid grid-cols-2 gap-2">
              {([["kitob", "Kitob", BookOpen], ["matn", "Yirik matn", Type]] as const).map(([k, nom, Icon]) => (
                <button key={k} onClick={() => ozgar({ rejim: k })} aria-pressed={soz.rejim === k} className={`${ODDIY} ${soz.rejim === k ? "border-primary bg-primary/10" : ""}`}><Icon className="h-4 w-4" /> {nom}</button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(NOMI) as Rang[]).map((r) => (
                <button key={r} onClick={() => ozgar({ rang: r })} aria-pressed={soz.rang === r} style={{ background: QOGOZ[r], color: MATN[r] }}
                  className={`min-h-11 rounded-xl border-2 text-sm font-semibold ${soz.rang === r ? "border-primary" : "border-border"}`}>{NOMI[r]}</button>
              ))}
            </div>
            {soz.rejim === "matn"
              ? <Sozgich nom="Harf kattaligi" qiymat={`${soz.shrift}`} kam={() => ozgar({ shrift: Math.max(15, soz.shrift - 2) })} kop={() => ozgar({ shrift: Math.min(33, soz.shrift + 2) })} />
              : <Sozgich nom="Kattalashtirish" qiymat={`${Math.round(soz.zoom * 100)}%`} kam={() => ozgar({ zoom: Math.max(1, soz.zoom - 0.25) })} kop={() => ozgar({ zoom: Math.min(3, soz.zoom + 0.25) })} />}
          </div>
        </Pastdan>
      )}
      {oyna === "tamom" && (
        <Pastdan nom={tugatdi ? "Kitobni tugatdingiz" : "Oxirgi sahifa"} yop={() => setOyna(null)}>
          <div className="space-y-3 pb-2 text-center">
            <div className="mx-auto w-24"><Muqova nom={book.title} url={book.cover_url} /></div>
            <Soat soniya={soniya} />
            <p className="text-sm text-muted-foreground">
              {!tugatdi ? "Ba'zi sahifalar o'tkazib yuborilgan. Hammasini o'qisangiz, kitob tugatilgan hisoblanadi."
                : book.question_count > 0 && !book.my_borrow?.quiz_passed ? "Endi qisqa testni yechib, tanga oling." : "Barakalla! Keyingi kitobni tanlang."}
            </p>
            {tugatdi && book.question_count > 0 && !book.my_borrow?.quiz_passed && <button onClick={() => setOyna("test")} className={`${ASOSIY} w-full`}>Test yechish, {book.question_count} savol</button>}
            <button onClick={chiq} className={`${ODDIY} w-full`}>Kutubxonaga qaytish</button>
          </div>
        </Pastdan>
      )}
      {oyna === "test" && <QuizDialog book={book} onClose={() => setOyna(null)} onDone={chiq} />}
    </div>
  );
}

/** Shu kitobga ketgan vaqt, daqiqa sayin yangilanadi */
function Soat({ soniya }: { soniya: { current: number } }) {
  const [s, setS] = useState(soniya.current);
  useEffect(() => { const t = setInterval(() => setS(soniya.current), 1000); return () => clearInterval(t); }, [soniya]);
  return <p className="flex items-center gap-1 text-xs tabular-nums text-muted-foreground [.text-center>&]:justify-center"><Clock className="h-3.5 w-3.5 shrink-0" /> <span className="sr-only">O'qidingiz:</span><span className="truncate">{vaqti(s)}</span></p>;
}

function Sozgich({ nom, qiymat, kam, kop }: { nom: string; qiymat: string; kam: () => void; kop: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex-1 text-sm font-medium">{nom}</span>
      <button onClick={kam} aria-label={`${nom}: kamaytirish`} className={`${ODDIY} w-12 text-lg`}>−</button>
      <span className="w-14 text-center text-sm font-bold tabular-nums">{qiymat}</span>
      <button onClick={kop} aria-label={`${nom}: oshirish`} className={`${ODDIY} w-12 text-lg`}>+</button>
    </div>
  );
}

function Pastdan({ nom, yop, children }: { nom: string; yop: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-10 flex items-end justify-center bg-black/50 sm:items-center" onClick={yop}>
      <div role="dialog" aria-label={nom} onClick={(e) => e.stopPropagation()} className="max-h-[75vh] w-full overflow-y-auto rounded-t-3xl border bg-background px-4 pb-4 sm:max-w-md sm:rounded-3xl">
        <div className="sticky top-0 flex items-center justify-between bg-background py-2"><h2 className="font-bold">{nom}</h2>
          <button onClick={yop} aria-label="Yopish" className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-muted"><X className="h-5 w-5" /></button></div>
        {children}
      </div>
    </div>
  );
}

/** Telefon uchun: sahifadagi matn ekran eniga moslab, tanlangan kattalikda yoziladi */
function MatnBet({ kitob, n, soz, keyingi, belgilar, boya }: { kitob: Kitob; n: number; soz: Sozlama; keyingi: () => void; belgilar: Belgi[]; boya: ((a: Abzas) => void) | null }) {
  const [matn, setMatn] = useState<{ n: number; abzas: Abzas[] } | null>(null);
  useEffect(() => { let f = true; kitob.matn(n).then((abzas) => f && setMatn({ n, abzas }), () => f && setMatn({ n, abzas: [] })); return () => { f = false; }; }, [kitob, n]);
  return (
    <article className="mx-auto min-h-full max-w-2xl px-5 py-6 sm:px-10" style={{ background: QOGOZ[soz.rang], color: MATN[soz.rang], fontSize: soz.shrift, lineHeight: 1.65, fontFamily: "Georgia, 'Noto Serif', serif" }}>
      {matn?.n !== n ? <Loader2 className="mx-auto mt-20 h-6 w-6 animate-spin opacity-50" />
        : matn.abzas.length === 0 ? <p className="mt-16 text-center text-base opacity-70">Bu sahifada matn yo'q, u rasm holida. "Ko'rinish" tugmasidan "Kitob"ni tanlang.</p>
        : matn.abzas.map((a, i) => a.sarlavha ? <h2 key={i} className="mb-3 mt-2 break-words text-center font-bold" style={{ fontSize: "1.25em", lineHeight: 1.3 }}>{a.matn}</h2> : (() => {
          const b = belgilar.find((x) => x.t < a.p - 0.004 && a.t < x.p - 0.004);
          return <p key={i} onClick={boya ? () => boya(a) : undefined} className="mb-3 break-words"><span className="box-decoration-clone rounded-sm" style={b ? { background: `${RANGLAR[b.r]!.rang}${soz.rang === "tun" ? "55" : "99"}` } : undefined}>{a.matn}</span></p>;
        })())}
      {matn?.n === n && <button onClick={keyingi} className="mt-4 flex min-h-12 w-full items-center justify-center gap-1 rounded-xl border border-current/30 text-base font-semibold">{n < kitob.sahifalar ? "Keyingi sahifa" : "Tugatish"} <ChevronRight className="h-5 w-5" /></button>}
    </article>
  );
}
