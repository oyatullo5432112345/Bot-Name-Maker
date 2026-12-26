// Maktabning kuzatuv va PTZ kameralarini "Jonli kuzatuv"ga ulash. Kamera manzili va paroli saytga kiritilmaydi, ular maktab kompyuterida qoladi.
import { useCallback, useEffect, useState } from "react";
import { Cctv, Copy, KeyRound, Loader2, MonitorDown, Move, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VideoQator } from "@/components/qurilma-videosi";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Eslatma, Sorov } from "@/components/forma";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { Creds } from "./school-dialogs";
import { post, showError, type School } from "./school-types";

interface Koprik { id: string; nom: string; faol: boolean; ulangan: boolean; oxirgi_aloqa: string | null; kameralar: { id: string; nom: string; ptz: boolean }[] }
const payt = (iso: string) => new Date(iso).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const YANGILASH_MS = 5000; // kompyuterda ulanayotganda shu yerda ko'rinib tursin

export function KameraDialog({ school, onClose }: { school: School; onClose: () => void }) {
  const [list, setList] = useState<Koprik[] | null>(null);
  const [kalit, setKalit] = useState("");
  const [yangila, setYangila] = useState<Koprik | null>(null);
  const [band, setBand] = useState(false);
  const [yana, setYana] = useState(false);
  const dastur = `${window.location.origin}/api/kamera/dastur`;

  const yukla = useCallback(async () => setList((await api<{ kopriklar: Koprik[] }>(`/maktablar/${school.id}/kameralar`)).kopriklar), [school.id]);
  useEffect(() => {
    yukla().catch(showError);
    const t = setInterval(() => void yukla().catch(() => {}), YANGILASH_MS);
    return () => clearInterval(t);
  }, [yukla]);

  async function bajar(ish: () => Promise<unknown>) {
    setBand(true);
    try { await ish(); await yukla(); } catch (e) { showError(e); }
    setBand(false);
  }
  const kalitOl = () => bajar(async () => { setKalit((await api<{ token: string }>(`/maktablar/${school.id}/kameralar`, post({}))).token); setYana(false); });
  const nusxa = async () => {
    try { await navigator.clipboard.writeText(dastur); toast({ title: "Nusxa olindi" }); } catch { toast({ variant: "destructive", title: "Nusxa olinmadi, manzilni qo'lda yozing" }); }
  };

  return (
    <>
      <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
        <DialogContent aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto [&>*]:min-w-0" onInteractOutside={(e) => { if (kalit) e.preventDefault(); }}>
          <DialogHeader className="pr-8 text-left"><DialogTitle>{school.nom}: kuzatuv kameralari</DialogTitle></DialogHeader>
          {kalit ? (
            <>
              <Eslatma tus="sariq">Kalitni hozir saqlang. Oyna yopilgach u qayta ko'rsatilmaydi.</Eslatma>
              <Creds rows={[["Kalit", kalit]]} />
              <p className="text-sm text-muted-foreground">Maktab kompyuteridagi dasturga shu kalitni kiriting, keyin kameralarni qo'shing.</p>
              <Button className="h-11" onClick={() => setKalit("")}>Saqlab oldim</Button>
            </>
          ) : !list ? <Loader2 className="mx-auto my-8 h-6 w-6 animate-spin text-muted-foreground" /> : (
            <>
              <VideoQator tur="kamera" />
              {list.map((k) => (
                <section key={k.id} className="overflow-hidden rounded-2xl border">
                  <div className="flex items-center gap-3 p-4">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${k.ulangan ? "bg-emerald-500" : "bg-muted-foreground/40"}`} />
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-medium">{k.nom}</p>
                      <p className="text-sm text-muted-foreground">{!k.faol ? "O'chirib qo'yilgan" : k.ulangan ? "Aloqada" : k.oxirgi_aloqa ? `Oxirgi aloqa: ${payt(k.oxirgi_aloqa)}` : "Hali ulanmagan"}</p>
                    </div>
                    <Switch checked={k.faol} disabled={band} aria-label={`${k.nom}: ishlaydi`}
                      onCheckedChange={(faol) => void bajar(() => api(`/kameralar/${k.id}`, { method: "PATCH", body: JSON.stringify({ faol }) }))} />
                  </div>
                  {k.kameralar.length > 0 && (
                    <ul className="divide-y border-t">
                      {k.kameralar.map((c) => (
                        <li key={c.id} className="flex min-h-11 items-center gap-3 px-4 py-2 text-sm">
                          <Cctv className="h-4 w-4 shrink-0 text-primary" /><span className="min-w-0 flex-1 break-words">{c.nom}</span>
                          {c.ptz && <span className="flex shrink-0 items-center gap-1 text-muted-foreground"><Move className="h-3.5 w-3.5" /> Buriladi</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                  <button type="button" disabled={band} onClick={() => setYangila(k)} className="flex min-h-11 w-full items-center justify-center gap-2 border-t text-sm font-semibold text-primary hover:bg-muted/50"><KeyRound className="h-4 w-4" /> Yangi kalit</button>
                </section>
              ))}

              {list.length > 0 && !yana ? <Button variant="outline" className="h-11" onClick={() => setYana(true)}><Plus className="h-4 w-4" /> Yana bir kompyuter ulash</Button> : <ol className="space-y-4">
                <Qadam n={1} nom="Dasturni maktab kompyuteriga o'rnating">
                  <p>Kompyuter kameralar bilan bitta tarmoqda bo'lsin va doim yoqiq tursin. Windows 10 yoki yangisi kerak.</p>
                  <p className="break-all rounded-xl bg-muted px-3 py-2 font-mono text-foreground">{dastur}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="outline" className="h-11 px-2" onClick={() => void nusxa()}><Copy className="h-4 w-4" /> Nusxa olish</Button>
                    <Button asChild variant="outline" className="h-11 px-2"><a href={dastur}><MonitorDown className="h-4 w-4" /> Yuklab olish</a></Button>
                  </div>
                </Qadam>
                <Qadam n={2} nom="Dasturga kalit kiriting">
                  <p>Shu sahifani o'sha kompyuterda ochsangiz, kalitni nusxalab qo'yasiz.</p>
                  <Button className="h-11 w-full" disabled={band} onClick={() => void kalitOl()}><KeyRound className="h-4 w-4" /> Kalit olish</Button>
                </Qadam>
                <Qadam n={3} nom="Kameralarni dasturning o'zida qo'shing">
                  <p>Kamera paroli faqat o'sha kompyuterda qoladi. Kameralar shu maktabning "Jonli kuzatuv" qatorida chiqadi, video yozib olinmaydi.</p>
                </Qadam>
              </ol>}
            </>
          )}
        </DialogContent>
      </Dialog>
      {yangila && (
        <Sorov savol="Yangi kalit olinsinmi?" matn={`${yangila.nom} eski kalit bilan darrov uziladi. Yangisini dasturga kiritish kerak bo'ladi.`} tugma="Yangi kalit olish"
          yop={() => setYangila(null)} bajar={() => { const k = yangila; setYangila(null); void bajar(async () => setKalit((await api<{ token: string }>(`/kameralar/${k.id}/kalit`, post())).token)); }} />
      )}
    </>
  );
}

const Qadam = ({ n, nom, children }: { n: number; nom: string; children: React.ReactNode }) => (
  <li className="flex gap-3">
    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-bold text-primary">{n}</span>
    <div className="min-w-0 flex-1 space-y-2 text-sm text-muted-foreground"><p className="pt-0.5 text-base font-medium leading-snug text-foreground">{nom}</p>{children}</div>
  </li>
);
