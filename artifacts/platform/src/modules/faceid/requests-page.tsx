// Face ID — sababli kelmaslik (bugun yoki ertaga) va dars vaqtida ketish so'rovi.
// Ketish faqat direktor, zavuch yoki MMTB tasdiqlagandan keyin ruxsat etiladi.
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Check, Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { TanlovMaydoni } from "@/components/tanlov-maydoni";
import { api } from "@/lib/face";
import { addDays, uzToday } from "@/lib/uz-date";
import { Arizalar, useKutayotgan } from "@/modules/ariza/arizalar";
import { toast } from "@/hooks/use-toast";
import { Holat, KARTA, Qidiruv, Xato } from "./report-parts";

interface Student { login: string; full_name: string; class_name: string }
interface ExitReq {
  id: number; student_name: string; class_name: string; leave_time: string; reason: string;
  requested_by: string; status: string; decided_by: string;
}
type Tur = "absence" | "exit";
const TOPILGAN = 6; // qidiruvda ko'rinadigan ismlar
const SABABLAR = ["Kasal", "Oilaviy sabab", "Musobaqa"];
const xatoBer = (title: string, e: unknown) => toast({ variant: "destructive", title, description: (e as Error).message });

/** Teng bo'lakli tanlov */
const Tanlov = <K extends string>({ qator, qiymat, tanla }: { qator: (readonly [NoInfer<K>, string, number?])[]; qiymat: K; tanla: (k: NoInfer<K>) => void }) => (
  <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
    {qator.map(([k, nom, soni]) => (
      <button key={k} type="button" aria-pressed={qiymat === k} onClick={() => tanla(k)}
        className={`flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-lg px-1 text-sm font-semibold transition-colors ${qiymat === k ? "bg-background shadow-sm" : "text-muted-foreground"}`}>
        <span className="truncate">{nom}</span>{!!soni && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-amber-500 px-1 text-xs font-bold text-black">{soni}</span>}
      </button>
    ))}
  </div>
);

function YangiOyna({ boshlangich, yop, yuborildi }: { boshlangich: Tur; yop: () => void; yuborildi: (t: Tur) => void }) {
  const [students, setStudents] = useState<Student[] | null>(null);
  const [tur, setTur] = useState(boshlangich);
  const [kim, setKim] = useState<Student | null>(null);
  const [izlash, setIzlash] = useState("");
  const [kun, setKun] = useState<"bugun" | "ertaga">("ertaga");
  const [vaqt, setVaqt] = useState("");
  const [sabab, setSabab] = useState("");
  const [band, setBand] = useState(false);

  useEffect(() => {
    api<{ students: Student[] }>(`/faceid/hisobot?date=${uzToday()}`).then((j) => setStudents(j.students)).catch((e) => { setStudents([]); xatoBer("O'quvchilar yuklanmadi", e); });
  }, []);

  const q = izlash.trim().toLowerCase();
  const topildi = q ? (students ?? []).filter((s) => `${s.class_name} ${s.full_name}`.toLowerCase().includes(q)) : [];
  const tayyor = !!kim && !!sabab.trim() && (tur === "absence" || !!vaqt);

  const yubor = async () => {
    if (!kim) return;
    setBand(true);
    try {
      if (tur === "absence") {
        const j = await api<{ kutadi?: boolean }>("/faceid/absence-notice", { method: "POST", body: JSON.stringify({ student_login: kim.login, date: addDays(uzToday(), kun === "bugun" ? 0 : 1), reason: sabab }) });
        toast(j.kutadi ? { title: "Rahbariyatga yuborildi", description: "Tasdiqlansa, davomatda sababli bo'ladi" } : { title: "Sababli kelmaslik belgilandi" });
      } else {
        await api("/faceid/exit-request", { method: "POST", body: JSON.stringify({ student_login: kim.login, leave_time: vaqt, reason: sabab }) });
        toast({ title: "So'rov yuborildi", description: "Tasdiqlanmaguncha ketish ruxsat etilmaydi" });
      }
      yuborildi(tur);
    } catch (e) { xatoBer("Bo'lmadi", e); }
    finally { setBand(false); }
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) yop(); }}>
      <DialogContent aria-describedby={undefined} className="max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-2xl p-4">
        <DialogHeader className="pr-8 text-left"><DialogTitle>Yangi so'rov</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <Tanlov qator={[["absence", "Kelmaydi"], ["exit", "Darsdan ketadi"]]} qiymat={tur} tanla={setTur} />
          {kim ? (
            <div className="flex min-h-14 items-center gap-3 rounded-xl border border-primary bg-primary/10 py-2 pl-3 pr-1">
              <span className="min-w-0 flex-1"><b className="block break-words font-semibold leading-snug">{kim.full_name}</b><span className="text-sm text-muted-foreground">{kim.class_name}</span></span>
              <button type="button" aria-label="Boshqa o'quvchini tanlash" onClick={() => setKim(null)} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg hover:bg-muted"><X className="h-5 w-5" /></button>
            </div>
          ) : (
            <div>
              <Qidiruv qiymat={izlash} yoz={setIzlash} nom="O'quvchi ismi yoki sinfi" />
              {!!q && (
                <ul className="mt-2 divide-y rounded-xl border">
                  {topildi.slice(0, TOPILGAN).map((s) => (
                    <li key={s.login}><button type="button" onClick={() => setKim(s)} className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted"><span className="min-w-0 flex-1 break-words leading-snug">{s.full_name}</span><span className="shrink-0 text-sm text-muted-foreground">{s.class_name}</span></button></li>
                  ))}
                  {topildi.length > TOPILGAN && <li className="px-3 py-2 text-sm text-muted-foreground">{`Yana ${topildi.length - TOPILGAN} ta bor, ismini to'liqroq yozing`}</li>}
                  {!topildi.length && <li className="px-3 py-3 text-sm text-muted-foreground">{students ? "O'quvchi topilmadi" : "Yuklanmoqda…"}</li>}
                </ul>
              )}
            </div>
          )}
          {tur === "absence" ? (
            <div><p className="mb-1.5 text-sm font-medium">Qaysi kun</p><Tanlov qator={[["bugun", "Bugun"], ["ertaga", "Ertaga"]]} qiymat={kun} tanla={setKun} /></div>
          ) : (
            <div><p className="mb-1.5 text-sm font-medium">Bugun soat nechada ketadi</p><TanlovMaydoni tur="time" nom="Ketish vaqti" bosh="Vaqtni tanlang" qiymat={vaqt} yoz={setVaqt} /></div>
          )}
          <div>
            <p className="mb-1.5 text-sm font-medium">Sababi</p>
            <div className="mb-2 flex flex-wrap gap-2">
              {SABABLAR.map((s) => <button key={s} type="button" aria-pressed={sabab === s} onClick={() => setSabab(s)} className={`h-10 rounded-full border px-3.5 text-sm ${sabab === s ? "border-primary bg-primary/15" : "hover:bg-muted"}`}>{s}</button>)}
            </div>
            <Textarea aria-label="Sababi" value={sabab} onChange={(e) => setSabab(e.target.value)} maxLength={300} rows={2} placeholder="Yoki o'zingiz yozing" className="rounded-xl" />
          </div>
          <Button onClick={() => void yubor()} disabled={band || !tayyor} className="h-12 w-full rounded-xl text-base">{band && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Yuborish</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Ketishlar({ list, halQiladi, yangila }: { list: ExitReq[]; halQiladi: boolean; yangila: () => Promise<void> }) {
  const [band, setBand] = useState(0);
  const qaror = async (id: number, approve: boolean) => {
    setBand(id);
    try { await api(`/faceid/exit-request/${id}/decide`, { method: "POST", body: JSON.stringify({ approve }) }); await yangila(); }
    catch (e) { xatoBer("Bo'lmadi", e); }
    finally { setBand(0); }
  };
  const tartibli = [...list].sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));
  return (
    <section className={KARTA}>
      {!list.length && <p className="px-4 py-8 text-center text-muted-foreground">Bugun ketish so'rovi yo'q</p>}
      <ul className="divide-y">
        {tartibli.map((r) => (
          <li key={r.id} className="p-4">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold leading-snug">{r.student_name}</p>
                <p className="mt-0.5 break-words text-sm"><span>{r.reason}</span><span className="block text-muted-foreground"><span>{r.class_name}</span>, <span>so'radi</span>: {r.requested_by}</span></p>
              </div>
              <span className="shrink-0 text-lg font-bold tabular-nums">{r.leave_time}</span>
            </div>
            {r.status === "pending" && halQiladi ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button disabled={band === r.id} onClick={() => void qaror(r.id, true)} className="h-11 rounded-xl px-2"><Check className="h-4 w-4" /> Ruxsat berish</Button>
                <Button variant="outline" disabled={band === r.id} onClick={() => void qaror(r.id, false)} className="h-11 rounded-xl px-2"><X className="h-4 w-4" /> Rad etish</Button>
              </div>
            ) : (
              <p className="mt-1.5 flex flex-wrap gap-x-2 text-sm">
                {r.status === "pending" ? <Holat nom="Rahbariyat javobini kutyapti" rang="sariq" /> : r.status === "approved" ? <Holat nom="Ruxsat berilgan" rang="yashil" /> : <Holat nom="Rad etilgan" rang="qizil" />}
                {r.status !== "pending" && <span className="text-muted-foreground">{r.decided_by}</span>}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function FaceSorovPage() {
  const [bolim, setBolim] = useState<Tur>("absence");
  const [yangi, setYangi] = useState(false);
  const [data, setData] = useState<{ requests: ExitReq[]; can_decide: boolean } | null>(null);
  const [error, setError] = useState("");
  const arizalar = useKutayotgan();
  const yangila = async () => {
    try { setData(await api(`/faceid/exit-requests?date=${uzToday()}`)); setError(""); } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { void yangila(); }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="flex items-center gap-2">
        <Link href="/faceid/hisobot" aria-label="Kunlik hisobotga qaytish" className="orqaga-havola -ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-muted"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="min-w-0 flex-1 text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">So'rovlar</h1>
        <Button onClick={() => setYangi(true)} className="h-11 shrink-0 rounded-xl"><Plus className="mr-1 h-4 w-4" /> Yangi so'rov</Button>
      </header>
      <Tanlov qator={[["absence", "Kelmaydiganlar", arizalar], ["exit", "Darsdan ketish", data?.requests.filter((r) => r.status === "pending").length]]} qiymat={bolim} tanla={setBolim} />
      {bolim === "absence" ? <Arizalar />
        : error ? <Xato matn={error} />
        : !data ? <Loader2 className="mx-auto my-10 h-7 w-7 animate-spin text-primary" />
        : <Ketishlar list={data.requests} halQiladi={data.can_decide} yangila={yangila} />}
      {yangi && <YangiOyna boshlangich={bolim} yop={() => setYangi(false)} yuborildi={(t) => { setYangi(false); setBolim(t); void yangila(); }} />}
    </div>
  );
}
