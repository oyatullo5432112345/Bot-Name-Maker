// "Avto xabarlar": bot guruhlarga nimani, qaysi kun va soatda o'zi yuborishini rahbariyat belgilaydi
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Loader2, Send } from "lucide-react";
import { BolimSarlavha, bolimRasmi } from "@/components/bolim-sarlavha";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { tasdiqla } from "@/lib/tasdiq";
import { Korinish, type Namuna } from "@/modules/announcements/tayyor-xabar";

type Kimga = "sinf" | "maktab" | "hammasi";
interface Xabar { tur: string; yoqilgan: boolean; kun: number; vaqt: string; kimga: Kimga; oxirgi: string | null; natija: string | null; sabab: string | null }
interface Javob { maktab: number; maktablar: { id: number; nom: string }[]; guruh: { sinf: number; maktab: number }; turlar: Xabar[] }

const BOLIMLAR: { nom: string; izoh: string; turlar: { tur: string; nom: string; izoh: string; rasm: string; reyting?: boolean }[] }[] = [
  { nom: "Statistika", izoh: "Raqamlar o'zgarmagan bo'lsa, qayta yuborilmaydi. O'quvchi ismi chiqmaydi.", turlar: [
    { tur: "kop_qoldirgan", nom: "Ko'p dars qoldirgan sinflar", izoh: "Hamma sinf reytingi, rasm bilan", rasm: "faollik", reyting: true },
    { tur: "ozlashtirish", nom: "O'zlashtirish reytingi", izoh: "Eng kuchli sinflar, rasm bilan", rasm: "olimpiada", reyting: true },
    { tur: "sinf_hisobi", nom: "Sinf hisobi", izoh: "Har sinfga o'zining raqamlari", rasm: "monitoring" },
    { tur: "bellashuv", nom: "Sinflar bellashuvi", izoh: "Platformaga kim ko'p kirgan", rasm: "sinflar" },
  ] },
  { nom: "Qiziqarli xabarlar", izoh: "O'quvchilarni platformaga qaytaradi.", turlar: [
    { tur: "savol", nom: "Kun savoli", izoh: "Sinfiga mos, har kuni yangi test", rasm: "oyinlar" },
    { tur: "tanga", nom: "Tanga ishlang, Pro oling", izoh: "Rasm va qoidalar", rasm: "tanga" },
    { tur: "sertifikat", nom: "Sertifikat oling", izoh: "Onlayn kursga taklif", rasm: "sertifikat" },
  ] },
];
const KUNLAR = ["Har kuni", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];
const VAQTLAR = Array.from({ length: 28 }, (_, i) => `${String(7 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
const sana = (s: string) => new Date(s).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function AvtoXabarSahifa() {
  const qc = useQueryClient();
  const [maktab, setMaktab] = useState<number | null>(null);
  const [ochiq, setOchiq] = useState<string | null>(null);
  const kalit = ["avto-xabar", maktab];
  const { data, error, refetch } = useQuery<Javob, Error>({ queryKey: kalit, queryFn: () => api(`/avto-xabar${maktab ? `?maktab=${maktab}` : ""}`), staleTime: 0 });
  const mid = data?.maktab;

  const saqla = useMutation({
    mutationFn: ({ x }: { x: Xabar; yoqildi: boolean }) => api(`/avto-xabar/${x.tur}`, { method: "PUT", body: JSON.stringify({ maktab: mid, yoqilgan: x.yoqilgan, kun: x.kun, vaqt: x.vaqt, kimga: x.kimga }) }),
    onMutate: ({ x }) => {
      const eski = qc.getQueryData<Javob>(kalit);
      qc.setQueryData<Javob>(kalit, (d) => d && { ...d, turlar: d.turlar.map((t) => (t.tur === x.tur ? x : t)) });
      return eski;
    },
    onSuccess: (_, { x, yoqildi }) => { if (yoqildi) toast({ title: "Yoqildi", description: `${KUNLAR[x.kun]}, soat ${x.vaqt}. Bot o'zi yuboradi.` }); },
    onError: (e: Error, _, eski) => { qc.setQueryData(kalit, eski); toast({ variant: "destructive", title: "Saqlanmadi", description: e.message }); },
  });

  if (error) return <div role="alert" className="space-y-3 rounded-2xl border bg-card p-6 text-center"><p>{error.message}</p><Button variant="outline" onClick={() => void refetch()}>Qayta urinish</Button></div>;
  const ozgart = (x: Xabar, y: Partial<Xabar>) => saqla.mutate({ x: { ...x, ...y }, yoqildi: y.yoqilgan === true });
  const guruhlar = (x: Xabar) => !data ? 0 : x.kimga === "sinf" ? data.guruh.sinf : x.kimga === "maktab" ? data.guruh.maktab : data.guruh.sinf + data.guruh.maktab;
  const tanlangan = data?.turlar.find((t) => t.tur === ochiq);

  return (
    <div className="flex flex-col gap-5 pb-12">
      <BolimSarlavha rasm="xabar" nom="Avto xabarlar" izoh="Yoqib qo'ying, bot belgilangan kunda guruhlarga o'zi yuboradi" />
      {!data ? <Loader2 className="mx-auto my-12 h-7 w-7 animate-spin text-muted-foreground" /> : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{data.guruh.sinf ? `Sinf guruhlari: ${data.guruh.sinf} ta. Yakshanba va ta'til kunlari yuborilmaydi.` : "Botga sinf guruhi ulanmagan. Avval botni sinf guruhiga qo'shib, sinfga ulang."}</p>
            {data.maktablar.length > 1 && (
              <Select value={String(data.maktab)} onValueChange={(v) => setMaktab(Number(v))}>
                <SelectTrigger aria-label="Maktab" className="h-11 w-full min-[600px]:w-56"><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-72">{data.maktablar.map((m) => <SelectItem key={m.id} value={String(m.id)}>{m.nom}</SelectItem>)}</SelectContent>
              </Select>
            )}
          </div>
          {BOLIMLAR.map((b) => (
            <section key={b.nom} className="space-y-3">
              <div><h2 className="text-lg font-bold">{b.nom}</h2><p className="text-sm text-muted-foreground">{b.izoh}</p></div>
              <ul className={`grid items-start gap-3 md:grid-cols-2 ${b.turlar.length % 3 ? "" : "xl:grid-cols-3"}`}>
                {b.turlar.map((t) => {
                  const x = data.turlar.find((q) => q.tur === t.tur)!;
                  return (
                    <li key={t.tur} className="rounded-2xl border bg-card p-3.5">
                      <div className="flex items-center gap-3">
                        <img src={bolimRasmi(t.rasm)} alt="" width={44} height={44} className="h-11 w-11 shrink-0 object-contain" />
                        <div className="min-w-0 flex-1"><h3 className="font-semibold leading-tight">{t.nom}</h3><p className="mt-0.5 text-sm leading-snug text-muted-foreground">{t.izoh}</p></div>
                        <label className="-m-2 flex h-12 shrink-0 cursor-pointer items-center p-2"><Switch className="scale-125" aria-label={`${t.nom}: avto yuborish`} checked={x.yoqilgan} disabled={!x.yoqilgan && (!!x.sabab || !data.guruh.sinf)} onCheckedChange={(v) => ozgart(x, { yoqilgan: v })} /></label>
                      </div>
                      {x.yoqilgan && (
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <Select value={String(x.kun)} onValueChange={(v) => ozgart(x, { kun: Number(v) })}>
                            <SelectTrigger aria-label={`${t.nom}: kuni`} className="h-11"><SelectValue /></SelectTrigger>
                            <SelectContent>{KUNLAR.map((k, i) => <SelectItem key={k} value={String(i)}>{k}</SelectItem>)}</SelectContent>
                          </Select>
                          <Select value={x.vaqt} onValueChange={(v) => ozgart(x, { vaqt: v })}>
                            <SelectTrigger aria-label={`${t.nom}: soati`} className="h-11"><SelectValue /></SelectTrigger>
                            <SelectContent className="max-h-72">{VAQTLAR.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
                          </Select>
                          {t.reyting && data.guruh.maktab > 0 && (
                            <Select value={x.kimga} onValueChange={(v) => ozgart(x, { kimga: v as Kimga })}>
                              <SelectTrigger aria-label={`${t.nom}: kimga`} className="col-span-2 h-11"><SelectValue /></SelectTrigger>
                              <SelectContent><SelectItem value="sinf">Sinf guruhlariga</SelectItem><SelectItem value="maktab">Faqat maktab guruhiga</SelectItem><SelectItem value="hammasi">Hamma guruhlarga</SelectItem></SelectContent>
                            </Select>
                          )}
                        </div>
                      )}
                      <div className="mt-3 flex items-center gap-3">
                        <p className="min-w-0 flex-1 break-words text-sm leading-snug text-muted-foreground">{x.sabab ?? (x.natija ? <>{x.oxirgi && <span className="whitespace-nowrap">{sana(x.oxirgi)}: </span>}{x.natija}</> : "Hali yuborilmagan")}</p>
                        {!x.sabab && <Button variant="outline" className="h-11 shrink-0" onClick={() => setOchiq(t.tur)}><Eye className="h-4 w-4" /> Ko'rish</Button>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {tanlangan && <Oyna key={tanlangan.tur} x={tanlangan} nom={BOLIMLAR.flatMap((b) => b.turlar).find((t) => t.tur === ochiq)!.nom} maktab={data.maktab} soni={guruhlar(tanlangan)} yop={() => setOchiq(null)} />}
        </>
      )}
    </div>
  );
}

function Oyna({ x, nom, maktab, soni, yop }: { x: Xabar; nom: string; maktab: number; soni: number; yop: () => void }) {
  const qc = useQueryClient();
  const { data, error } = useQuery<Namuna, Error>({ queryKey: ["avto-xabar-namuna", maktab, x.tur], queryFn: () => api(`/avto-xabar/${x.tur}/namuna?maktab=${maktab}`), staleTime: 0 });
  const yubor = useMutation({
    mutationFn: () => api<{ ketdi: number; ketmadi: string[] }>(`/avto-xabar/${x.tur}/yubor`, { method: "POST", body: JSON.stringify({ maktab }) }),
    onSuccess: (r) => { toast({ title: `✅ ${r.ketdi} ta guruhga yuborildi`, description: r.ketmadi.length ? `Yetib bormadi: ${r.ketmadi.join(", ")}` : undefined }); yop(); },
    onError: (e: Error) => toast({ variant: "destructive", title: "Yuborilmadi", description: e.message }),
    onSettled: () => void qc.invalidateQueries({ queryKey: ["avto-xabar"] }),
  });
  return (
    <Dialog open onOpenChange={(o) => { if (!o) yop(); }}>
      <DialogContent className="flex max-h-[92dvh] max-w-md flex-col gap-3 p-4 sm:p-6">
        <DialogHeader className="pr-6 text-left"><DialogTitle>{nom}</DialogTitle><DialogDescription>Guruhga shunday boradi</DialogDescription></DialogHeader>
        <div className="-mr-2 min-h-0 flex-1 space-y-2 overflow-y-auto pr-2">
          {error ? <p className="py-6 text-center text-sm text-destructive">{error.message}</p> : !data ? <Loader2 className="mx-auto my-10 h-7 w-7 animate-spin text-primary" /> : <Korinish n={data} />}
          {data?.sinf && <p className="text-xs text-muted-foreground">Bu {data.sinf} sinfniki. Har guruhga o'z sinfiniki boradi.</p>}
        </div>
        <Button className="h-12" disabled={!data || !soni || yubor.isPending} onClick={async () => {
          if (await tasdiqla({ savol: `«${nom}» hozir yuborilsinmi?`, matn: `Guruhlar: ${soni} ta.\nYuborilgan xabarni saytdan qaytarib bo'lmaydi.`, tugma: "Yuborish", xavfsiz: true })) yubor.mutate();
        }}>{yubor.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {yubor.isPending ? "Yuborilmoqda" : `Hozir yuborish: ${soni} ta guruh`}</Button>
      </DialogContent>
    </Dialog>
  );
}
