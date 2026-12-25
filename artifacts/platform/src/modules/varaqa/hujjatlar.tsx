// Varaqadagi hujjatlar: qulflangan holatda soni ko'rinadi, Face ID dan keyin ro'yxat, ko'rish va qo'shish ochiladi.
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, BadgeCheck, FileText, GraduationCap, Loader2, LockKeyhole, Plus, ScanFace, ScrollText, Trash2, type LucideIcon } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { API_BASE } from "@/lib/face";
import { tasdiqla } from "@/lib/tasdiq";
import { ochqichOl, qulfliApi } from "./ochqich";
import type { Varaqa } from "./varaqa-page";
import { YuzOynasi } from "./yuz-oynasi";

const TUR: Record<string, { nom: string; icon: LucideIcon }> = {
  sertifikat: { nom: "Sertifikat", icon: Award },
  shahodatnoma: { nom: "Shahodatnoma (9-sinf)", icon: ScrollText },
  attestat: { nom: "Attestat (11-sinf)", icon: GraduationCap },
  diplom: { nom: "Diplom", icon: GraduationCap },
  toifa: { nom: "Toifa hujjati", icon: BadgeCheck },
  boshqa: { nom: "Boshqa hujjat", icon: FileText },
};
interface Hujjat { id: string; tur: string; nom: string; sana: string | null; mime: string; kim_ism: string; qoshildi: string; manzil: string; ochirsa: boolean }
const RASM_ENG = 430_000, PDF_ENG = 1_500_000, TOMON = 1800;
const kun = (s: string) => s.split("-").reverse().join(".");

/** Surat o'qiladigan darajada kichraytiriladi, PDF o'z holicha */
async function tayyorla(f: File): Promise<string> {
  if (f.type === "application/pdf") {
    if (f.size > PDF_ENG) throw new Error("PDF 1,5 MB dan oshmasin. Hujjatni suratga olib yuklang");
    return new Promise((ok, yoq) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => yoq(new Error("Fayl o'qilmadi")); r.readAsDataURL(f); });
  }
  const url = URL.createObjectURL(f);
  try {
    const i = new Image();
    i.src = url;
    await i.decode().catch(() => { throw new Error("Bu faylni ochib bo'lmadi. JPG, PNG yoki PDF tanlang"); });
    const c = document.createElement("canvas");
    let natija = "";
    for (const kichik of [1, 0.75, 0.55]) {
      const s = Math.min(1, TOMON / Math.max(i.naturalWidth, i.naturalHeight)) * kichik;
      c.width = Math.round(i.naturalWidth * s); c.height = Math.round(i.naturalHeight * s);
      const g = c.getContext("2d")!;
      g.imageSmoothingQuality = "high"; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
      for (let q = 0.82; q > 0.45; q -= 0.12) { natija = c.toDataURL("image/jpeg", q); if (natija.length * 0.75 < RASM_ENG) return natija; }
    }
    return natija;
  } finally { URL.revokeObjectURL(url); }
}

function Qoshish({ turlar, sorov, yop }: { turlar: string[]; sorov: string; yop: () => void }) {
  const qc = useQueryClient();
  const [tur, setTur] = useState(turlar[0]!);
  const [nom, setNom] = useState("");
  const [sana, setSana] = useState("");
  const [fayl, setFayl] = useState<{ nom: string; data: string } | null>(null);
  const [oqilmoqda, setOqilmoqda] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const saqla = useMutation({
    mutationFn: () => qulfliApi(`/varaqa/hujjatlar${sorov}`, { method: "POST", body: JSON.stringify({ tur, nom, sana, fayl: fayl!.data }) }),
    onSuccess: async () => { toast({ title: "Hujjat saqlandi" }); yop(); await qc.invalidateQueries({ queryKey: ["varaqa"] }); },
    onError: (e: Error) => toast({ variant: "destructive", title: "Saqlanmadi", description: e.message }),
  });
  async function tanla(f?: File) {
    if (!f) return;
    setOqilmoqda(true);
    try { setFayl({ nom: f.name, data: await tayyorla(f) }); }
    catch (e) { toast({ variant: "destructive", title: "Fayl olinmadi", description: (e as Error).message }); }
    finally { setOqilmoqda(false); if (input.current) input.current.value = ""; }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && !saqla.isPending && yop()}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto p-5">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle>Hujjat qo'shish</DialogTitle>
          <DialogDescription>Suratga oling yoki tayyor faylni tanlang (JPG, PNG, PDF).</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (fayl) saqla.mutate(); }}>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Hujjat turi">
            {turlar.map((t) => {
              const { nom: n, icon: Icon } = TUR[t]!;
              return (
                <button key={t} type="button" role="radio" aria-checked={tur === t} onClick={() => setTur(t)}
                  className={`flex min-h-12 items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm font-medium leading-tight ${tur === t ? "border-primary bg-primary/10" : ""}`}>
                  <Icon className="h-5 w-5 shrink-0 text-primary" />{n}
                </button>
              );
            })}
          </div>
          <div className="space-y-1.5"><Label htmlFor="h-nom">Nomi</Label><Input id="h-nom" maxLength={120} value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Masalan: Ingliz tili B2" className="h-11" /></div>
          <div className="space-y-1.5"><Label htmlFor="h-sana">Berilgan sana</Label><Input id="h-sana" type="date" min="1950-01-01" max={new Date().toLocaleDateString("en-CA")} value={sana} onChange={(e) => setSana(e.target.value)} className="h-11" /></div>
          <input ref={input} type="file" accept="image/*,application/pdf" className="hidden" aria-label="Hujjat fayli" onChange={(e) => void tanla(e.target.files?.[0])} />
          {fayl?.data.startsWith("data:image") && <img src={fayl.data} alt="Tanlangan hujjat" className="mx-auto max-h-56 rounded-lg border object-contain" />}
          {fayl && !fayl.data.startsWith("data:image") && <p className="flex items-center gap-2 break-all rounded-lg border p-3 text-sm"><FileText className="h-5 w-5 shrink-0 text-primary" />{fayl.nom}</p>}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="h-11" disabled={oqilmoqda || saqla.isPending} onClick={() => input.current?.click()}>{oqilmoqda && <Loader2 className="h-4 w-4 animate-spin" />}{fayl ? "Almashtirish" : "Fayl tanlash"}</Button>
            <Button className="h-11" disabled={!fayl || saqla.isPending}>{saqla.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Saqlash</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function Hujjatlar({ v, sorov }: { v: Varaqa; sorov: string }) {
  const qc = useQueryClient();
  const [ochiq, setOchiq] = useState(() => !!ochqichOl());
  const [oyna, setOyna] = useState<"yuz" | "qosh" | null>(null);
  const [korish, setKorish] = useState<Hujjat | null>(null);
  const { data = [], isPending, error } = useQuery<Hujjat[]>({ queryKey: ["varaqa", "hujjatlar", sorov], queryFn: () => qulfliApi(`/varaqa/hujjatlar${sorov}`), enabled: ochiq, retry: false, gcTime: 0 });

  // Vaqti tugashi bilan qulf o'zi yopiladi
  useEffect(() => {
    if (!ochiq) return;
    const qoldi = (ochqichOl()?.gacha ?? 0) - Date.now() - 5000;
    const t = setTimeout(() => { setOchiq(false); setKorish(null); setOyna(null); }, Math.max(0, qoldi));
    return () => clearTimeout(t);
  }, [ochiq]);
  useEffect(() => { if ((error as { status?: number } | null)?.status === 423) setOchiq(false); }, [error]);

  const ochir = async (h: Hujjat) => {
    if (!(await tasdiqla({ savol: "Hujjat olib tashlansinmi?", matn: h.nom || TUR[h.tur]?.nom, tugma: "Olib tashlash" }))) return;
    try { await qulfliApi(`/varaqa/hujjatlar/${h.id}${sorov}`, { method: "DELETE" }); await qc.invalidateQueries({ queryKey: ["varaqa"] }); }
    catch (e) { toast({ variant: "destructive", title: "Bajarilmadi", description: (e as Error).message }); }
  };

  return (
    <section className="rounded-2xl border bg-card p-4">
      <div className="flex min-h-10 items-center justify-between gap-3">
        <h2 className="font-semibold">Hujjatlar {v.hujjat_soni > 0 && <span className="text-muted-foreground">{v.hujjat_soni}</span>}</h2>
        {ochiq && <Button size="sm" className="h-10" onClick={() => setOyna("qosh")}><Plus className="h-4 w-4" /> Qo'shish</Button>}
      </div>

      {!ochiq ? (
        <div className="mt-2 flex flex-col items-center gap-3 py-3 text-center">
          <LockKeyhole className="h-8 w-8 text-primary" />
          <p className="max-w-sm text-sm text-muted-foreground">
            {v.usul === "yoq" ? "Hujjatlarni ko'rish va qo'shish uchun yuzingiz Face ID ga kiritilgan bo'lishi kerak."
              : v.egasi === "xodim" ? "Diplom, toifa va sertifikatlar shu yerda saqlanadi. Bir marta ochsangiz, 30 daqiqa ishlaydi." : "Sertifikat, attestat va shahodatnoma shu yerda saqlanadi. Bir marta ochsangiz, 30 daqiqa ishlaydi."}
          </p>
          {v.usul === "yoq"
            ? v.yuz_qoshadi ? <Button asChild className="h-11"><Link href="/faceid/enroll"><ScanFace className="h-5 w-5" /> Yuz qo'shish</Link></Button> : <p className="text-sm font-medium">Sinf rahbari yoki rahbariyatga ayting, bir daqiqada kiritib beradi.</p>
            : <Button className="h-11" onClick={() => setOyna("yuz")}><ScanFace className="h-5 w-5" /> {v.usul === "yuz" ? "Face ID bilan ochish" : "Parol bilan ochish"}</Button>}
        </div>
      ) : isPending ? <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        : error ? <p className="py-6 text-center text-sm text-destructive">{(error as Error).message}</p>
        : data.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Hali hujjat qo'shilmagan</p> : (
          <ul className="mt-2 divide-y">
            {data.map((h) => {
              const { nom, icon: Icon } = TUR[h.tur] ?? TUR["boshqa"]!;
              const ichi = <><Icon className="h-6 w-6 shrink-0 text-primary" /><span className="min-w-0 flex-1"><span className="block break-words font-medium">{h.nom || nom}</span>
                <span className="block text-sm text-muted-foreground">{[h.nom && nom, h.sana && kun(h.sana)].filter(Boolean).join(", ") || `Qo'shildi: ${h.qoshildi}`}</span></span></>;
              const sinf = "flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 text-left";
              return (
                <li key={h.id} className="flex items-center gap-1">
                  {h.mime === "application/pdf" ? <a className={sinf} href={API_BASE + h.manzil} target="_blank" rel="noreferrer">{ichi}</a> : <button type="button" className={sinf} onClick={() => setKorish(h)}>{ichi}</button>}
                  {h.ochirsa && <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0 text-muted-foreground" aria-label={`${h.nom || nom}: olib tashlash`} onClick={() => void ochir(h)}><Trash2 className="h-4 w-4" /></Button>}
                </li>
              );
            })}
          </ul>
        )}

      {oyna === "yuz" && v.usul !== "yoq" && <YuzOynasi usul={v.usul} izoh={v.ozi ? "Hujjatlaringizni ochish uchun." : "Bir marta tekshiruv, 30 daqiqa davomida hamma varaqa ochiladi."} yop={() => setOyna(null)} tayyor={() => { setOyna(null); setOchiq(true); }} />}
      {oyna === "qosh" && <Qoshish turlar={v.turlar} sorov={sorov} yop={() => setOyna(null)} />}
      {korish && (
        <Dialog open onOpenChange={(o) => !o && setKorish(null)}>
          <DialogContent className="flex max-h-[94dvh] max-w-3xl flex-col gap-3 p-4">
            <DialogHeader className="pr-8 text-left">
              <DialogTitle>{korish.nom || TUR[korish.tur]?.nom}</DialogTitle>
              <DialogDescription>{korish.kim_ism ? `${korish.kim_ism} qo'shgan, ${korish.qoshildi}` : `Qo'shildi: ${korish.qoshildi}`}</DialogDescription>
            </DialogHeader>
            <a href={API_BASE + korish.manzil} target="_blank" rel="noreferrer" className="min-h-0 overflow-auto"><img src={API_BASE + korish.manzil} alt={korish.nom || TUR[korish.tur]?.nom} className="mx-auto max-h-[75dvh] rounded-lg object-contain" /></a>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
