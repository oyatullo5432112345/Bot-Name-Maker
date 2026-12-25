// O'yinlar 2027-yil 1-yanvardan har kuni 2 tadan, shu tartibda ochiladi. Reyting va Sovg'alar doim ochiq.
import type { ReactNode } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { addDays, uzSana, uzToday } from "@/lib/uz-date";
import type { GameId } from "@/modules/brain/games";

export type OyinId = GameId | "olam" | "hunar" | "jamoa" | "charx";

const BOSHLANISH = "2027-01-01";
const KUNIGA = 2;
const TARTIB: OyinId[] = ["hisob", "sonlar", "sudoku", "xotira", "sozlar", "suv", "zukko", "olam", "hunar", "jamoa", "charx"];

const ochilishKuni = (id: OyinId) => addDays(BOSHLANISH, Math.floor(TARTIB.indexOf(id) / KUNIGA));

/** Bugungi sana serverdan olinadi: telefon soatini oldinga surib o'yinni ochib bo'lmaydi */
async function serverKuni(): Promise<string> {
  const sana = (await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: "no-store" })).headers.get("date");
  return sana ? new Date(sana).toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" }) : uzToday();
}

/** qulf: o'yin hali yopiq bo'lsa ochiladigan sanasi ("2027-yil 1-yanvar"), ochiq bo'lsa null */
export function useOyinQulfi(): { tayyor: boolean; qulf: (id: OyinId) => string | null } {
  const { data, isError } = useQuery({ queryKey: ["server-kuni"], queryFn: serverKuni, staleTime: 60_000, refetchInterval: 5 * 60_000, retry: 1 });
  // Server javob bermaguncha hammasi yopiq turadi, internet bo'lmasa telefon sanasi olinadi
  const bugun = data ?? (isError ? uzToday() : "");
  return { tayyor: !!bugun, qulf: (id) => { const kun = ochilishKuni(id); return bugun >= kun ? null : uzSana(kun); } };
}

function Matn({ sana }: { sana: string }) {
  return <>Bu o'yin <b className="text-foreground">{sana}</b> kuni ochiladi. Har kuni 2 ta yangi o'yin ochiladi.</>;
}

export function QulfOynasi({ oyin, yop }: { oyin: { nom: string; sana: string } | null; yop: () => void }) {
  return (
    <Dialog open={!!oyin} onOpenChange={(o) => { if (!o) yop(); }}>
      <DialogContent className="max-w-sm rounded-3xl text-center">
        <img src={bolimRasmi("qulf")} alt="" className="mx-auto h-28 w-28 object-contain" />
        <DialogHeader className="sm:text-center">
          <DialogTitle className="text-xl">{oyin?.nom}</DialogTitle>
          <DialogDescription className="text-base leading-snug"><Matn sana={oyin?.sana ?? ""} /></DialogDescription>
        </DialogHeader>
        <Button className="h-12 rounded-xl text-base font-bold" onClick={yop}>Tushunarli</Button>
      </DialogContent>
    </Dialog>
  );
}

/** O'yin sahifasiga havola orqali kirilganda ham qulf turadi */
export function OyinDarvozasi({ id, children }: { id: OyinId; children: ReactNode }) {
  const { tayyor, qulf } = useOyinQulfi();
  const sana = qulf(id);
  if (!tayyor) return null;
  if (!sana) return children;
  return (
    <section className="mx-auto mt-6 max-w-sm space-y-4 rounded-3xl border bg-card p-6 text-center">
      <img src={bolimRasmi("qulf")} alt="" className="mx-auto h-28 w-28 object-contain" />
      <h1 className="text-xl font-extrabold">O'yin hali yopiq</h1>
      <p className="leading-snug text-muted-foreground"><Matn sana={sana} /></p>
      <Button asChild className="h-12 w-full rounded-xl text-base font-bold"><Link href="/intellektual"><ArrowLeft className="h-5 w-5" /> O'yinlarga qaytish</Link></Button>
    </section>
  );
}
