// Yangi o'quv yili: sinflar qanday ko'tarilishi, kimlar bitirishi. 1-avgustda o'zi bo'ladi, iyundan qo'lda ham o'tkazsa bo'ladi.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ChevronLeft, GraduationCap, Loader2, School, Undo2, Users } from "lucide-react";
import { Link } from "wouter";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { tasdiqla } from "@/lib/tasdiq";
import { currentViewMaktab } from "@/lib/view-school";

interface Holat {
  yil: number; avto: string; ochiq: boolean; otdi: { vaqt: string; kim: string; hisob: { kochdi: number; bitirdi: number; kollej: number } } | null;
  reja: { sinflar: { eski: string; yangi: string; soni: number }[]; kochadi: number; bitiruvchi: number; yangi: number; kollej: { full_name: string; sinf: string }[] } | null;
}
const yilNomi = (y: number) => `${y}–${y + 1}`;

export default function OquvYiliSahifa() {
  const qc = useQueryClient();
  const { data: h, isPending, error } = useQuery<Holat>({ queryKey: ["oquv-yili", currentViewMaktab()], queryFn: () => api("/oquv-yili"), retry: false });
  const ish = useMutation({
    mutationFn: (nima: "otkaz" | "qaytar") => api(`/oquv-yili/${nima}`, { method: "POST" }),
    onSuccess: async (_r, nima) => { toast({ title: nima === "otkaz" ? "Yangi o'quv yiliga o'tildi" : "Oldingi holatiga qaytarildi" }); await qc.invalidateQueries(); },
    onError: (e: Error) => toast({ variant: "destructive", title: "Bajarilmadi", description: e.message }),
  });
  const otkaz = async () => {
    if (h && await tasdiqla({ savol: `${yilNomi(h.yil)} o'quv yiliga o'tilsinmi?`, matn: "Sinflar bir pog'ona ko'tariladi, 11-sinf arxivga o'tadi, eski dars jadvali olib qo'yiladi. O'quvchi va o'qituvchilar saytga qayta kiradi. Xato bo'lsa ortga qaytarish mumkin.", tugma: "O'tkazish", xavfsiz: true })) ish.mutate("otkaz");
  };
  const qaytar = async () => {
    if (await tasdiqla({ savol: "Oldingi o'quv yiliga qaytarilsinmi?", matn: "Sinflar, bitiruvchilar va dars jadvali avvalgi holiga keladi.", tugma: "Ortga qaytarish" })) ish.mutate("qaytar");
  };
  const band = ish.isPending && <Loader2 className="h-4 w-4 animate-spin" />;

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-8">
      <Link href="/classes" className="orqaga-havola -ml-1 inline-flex min-h-11 items-center gap-1 pr-3 text-sm font-medium text-primary"><ChevronLeft className="h-5 w-5" /> Sinflar</Link>
      <BolimSarlavha rasm="sinflar" nom={h ? `${yilNomi(h.yil)} o'quv yili` : "Yangi o'quv yili"} izoh="Sinflar o'zi ko'tariladi, bitiruvchilar arxivda qoladi" />
      {isPending ? <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
        : error || !h ? <p className="rounded-2xl border bg-card p-6 text-center text-muted-foreground">{(error as Error | null)?.message ?? "Yuklab bo'lmadi"}</p>
        : h.otdi ? (
          <section className="space-y-3 rounded-2xl border bg-card p-4">
            <h2 className="font-semibold">O'tildi: {h.otdi.vaqt}{h.otdi.kim && h.otdi.kim !== "Avtomat" ? `, ${h.otdi.kim}` : ""}</h2>
            <p className="text-sm">{h.otdi.hisob.kochdi} o'quvchi yangi sinfda, {h.otdi.hisob.bitirdi} bitiruvchi arxivda{h.otdi.hisob.kollej > 0 && `, ${h.otdi.hisob.kollej} kishi kollej yoki litseyga chiqdi`}.</p>
            <p className="text-sm text-muted-foreground">Endi yangi 5-sinflar ro'yxatini Excel orqali yuklang va dars jadvalini kiriting. Keyinroq kollejga ketgan o'quvchini ro'yxatdagi "Maktabdan ketdi" orqali belgilang.</p>
            <div className="grid grid-cols-2 gap-2">
              <Button asChild variant="outline" className="h-11"><Link href="/arxiv">Arxiv</Link></Button>
              <Button variant="outline" className="h-11" disabled={ish.isPending} onClick={() => void qaytar()}>{band || <Undo2 className="h-4 w-4" />} Ortga qaytarish</Button>
            </div>
          </section>
        ) : h.reja && (
          <>
            <dl className="grid grid-cols-3 gap-2 text-center">
              {([[Users, h.reja.kochadi, "keyingi sinfga"], [GraduationCap, h.reja.bitiruvchi, "11-sinf bitiradi"], [School, h.reja.kollej.length, "kollej, litseyga"]] as const).map(([Icon, son, nom]) => (
                <div key={nom} className="flex flex-col-reverse items-center rounded-2xl border bg-card px-1 py-3"><dt className="text-xs leading-tight text-muted-foreground sm:text-sm">{nom}</dt><dd className="flex items-center gap-1.5 text-xl font-bold tabular-nums"><Icon className="h-4 w-4 text-primary" />{son}</dd></div>
              ))}
            </dl>
            <section className="space-y-3 rounded-2xl border bg-card p-4">
              <h2 className="font-semibold">{h.avto.split("-").reverse().join(".")} kuni o'zi o'tadi</h2>
              <p className="text-sm text-muted-foreground">Sinf rahbari, surati va Telegram guruhi sinf bilan birga ko'tariladi. Baho va tangalar o'zgarmaydi.{h.reja.yangi > 0 && ` Yozda qo'shilgan ${h.reja.yangi} o'quvchi o'z sinfida qoladi.`}</p>
              {h.reja.sinflar.length > 0 && (
                <ul className="grid grid-cols-2 gap-x-4 text-sm sm:grid-cols-3">
                  {h.reja.sinflar.map((s) => <li key={s.eski} className="flex min-h-9 items-center gap-1.5 border-b"><span>{s.eski}</span><ArrowRight className="h-3.5 w-3.5 text-primary" /><b>{s.yangi}</b><span className="ml-auto text-muted-foreground tabular-nums">{s.soni}</span></li>)}
                </ul>
              )}
              {h.ochiq && <Button className="h-11 w-full sm:w-auto" disabled={ish.isPending} onClick={() => void otkaz()}>{band} Hozir o'tkazish</Button>}
            </section>
            <section className="space-y-2 rounded-2xl border bg-card p-4">
              <h2 className="font-semibold">9-sinfdan kollej yoki litseyga</h2>
              {h.reja.kollej.length === 0 ? <p className="text-sm text-muted-foreground">Hali hech kim belgilanmagan. O'quvchilar ro'yxatida 9-sinf o'quvchisi yonidagi menyudan "Kollej yoki litseyga chiqadi" ni bosing. Belgilanmaganlar 10-sinfga o'tadi.</p>
                : <ul className="divide-y text-sm">{h.reja.kollej.map((o) => <li key={o.full_name + o.sinf} className="flex min-h-10 items-center justify-between gap-3 py-1.5"><span className="min-w-0 break-words">{o.full_name}</span><span className="shrink-0 text-muted-foreground">{o.sinf}</span></li>)}</ul>}
            </section>
          </>
        )}
    </div>
  );
}
