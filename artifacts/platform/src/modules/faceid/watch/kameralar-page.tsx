// Bitta maktabning kuzatuv kameralari: 2 ta 2 tadan jonli oynalar, bittasi katta ekranda ochiladi, nomi saytda qo'yiladi
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Link, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { BoshRasm } from "@/components/bolim-sarlavha";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { KameraOyna } from "./kamera-oyna";
import { hammaOynalar, useKameralar, type Kamera } from "./kuzatuv-types";
import { WatchView } from "./watch-view";

const BETDA = 4; // birdaniga to'rtta tasvir: maktab va telefon interneti ko'tarsin

function NomOynasi({ maktab, kamera, yop }: { maktab: number; kamera: Kamera; yop: () => void }) {
  const qc = useQueryClient();
  const [nom, setNom] = useState(kamera.nom);
  const [band, setBand] = useState(false);
  const yuz = kamera.faceid;
  const saqla = async (yangi: string | null) => {
    setBand(true);
    try {
      await api(yuz ? `/kuzatuv/qurilmalar/${encodeURIComponent(yuz.qurilma!)}` : `/kuzatuv/kameralar/${encodeURIComponent(kamera.id)}/nom`, { method: "PUT", body: JSON.stringify({ maktab, nom: yangi }) });
      if (yuz) void qc.invalidateQueries({ queryKey: ["tuman-maktab"] });
      await qc.invalidateQueries({ queryKey: ["kuzatuv-kameralar"] });
      yop();
    } catch (e) { toast({ title: (e as Error).message, variant: "destructive" }); setBand(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) yop(); }}>
      <DialogContent className="[&>*]:min-w-0">
        <DialogHeader className="pr-8 text-left"><DialogTitle>{yuz ? "Face ID qurilmasi nomi" : "Kamera nomi"}</DialogTitle><DialogDescription>{yuz ? "Qurilma turgan joyni yozing" : "Kamera turgan joyni yozing: sinf, yo'lak yoki hovli"}</DialogDescription></DialogHeader>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void saqla(nom); }}>
          <Input className="h-12 text-base" autoFocus maxLength={40} placeholder={yuz ? "Masalan: Asosiy eshik" : "Masalan: 9-A sinf"} aria-label="Nomi" value={nom} onChange={(e) => setNom(e.target.value)} />
          <Button type="submit" className="h-12 w-full" disabled={band || !nom.trim()}>{band && <Loader2 className="h-4 w-4 animate-spin" />} Saqlash</Button>
          {yuz && !kamera.ulangan && <Button type="button" variant="ghost" className="h-11 w-full text-destructive" disabled={band} onClick={() => void saqla(null)}>Endi ishlatilmaydi, ro'yxatdan olish</Button>}
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function KameralarPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const direktor = user?.role === "director", admin = user?.role === "admin";
  const { data, error } = useKameralar(direktor ? "meniki" : id);
  const [bet, setBet] = useState(0);
  const [ochiq, setOchiq] = useState<string | null>(null);
  const [nomlanadi, setNomlanadi] = useState<Kamera | null>(null);
  const hammasi = hammaOynalar(data), kameralar = data?.kameralar ?? [], faceid = data?.faceid.length ?? 0;
  const betlar = Math.max(1, Math.ceil(hammasi.length / BETDA)), b = Math.min(bet, betlar - 1);
  useEffect(() => { setBet(0); setOchiq(null); }, [id]);

  const orqaga = (
    <Link href={admin ? "/admin/maktablar?tab=kuzatuv" : direktor ? "/dashboard" : "/kuzatuv"} className="orqaga-havola -ml-1 inline-flex min-h-11 items-center gap-1 pr-3 text-sm font-medium text-primary">
      <ChevronLeft className="h-5 w-5" /> {direktor ? "Bosh sahifa" : "Hamma maktablar"}
    </Link>
  );
  if (!data) return error ? <div>{orqaga}<p className="py-12 text-center text-muted-foreground">{(error as Error).message}</p></div> : <Loader2 className="mx-auto my-16 h-7 w-7 animate-spin text-primary" />;
  const maktab = { id: data.id, nom: data.nom };
  if (ochiq) return <div className="pb-8"><WatchView school={maktab} kiosk={ochiq} nom={hammasi.find((k) => k.id === ochiq)?.nom} onClose={() => setOchiq(null)} /></div>;

  const betda = hammasi.slice(b * BETDA, (b + 1) * BETDA);
  return (
    <div className="space-y-3 pb-8">
      <div>
        {orqaga}
        <h1 className="text-2xl font-bold">{data.nom}</h1>
        {hammasi.length > 0 && <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">{faceid > 0 && <span>{`${faceid} ta Face ID qurilmasi`}</span>}{kameralar.length > 0 && <span>{`${kameralar.length} ta kuzatuv kamerasi`}</span>}</p>}
      </div>
      {hammasi.length > 0 ? (
        <>
          {kameralar.length > 0 && !kameralar.some((k) => k.ulangan) && <p role="status" className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-sm">Kameralar kompyuteri ulanmagan. Yoniqligini va internetini tekshiring</p>}
          <div className="-mx-2 grid grid-cols-2 gap-2 sm:mx-0 sm:gap-4">
            {betda.map((k) => <KameraOyna key={k.id} maktab={data.id} kamera={k} och={() => setOchiq(k.id)} nomla={data.nomlash && (!k.faceid || k.faceid.qurilma) ? () => setNomlanadi(k) : undefined} />)}
          </div>
          {betlar > 1 && (
            <nav aria-label="Kameralar beti" className="flex items-center justify-between gap-3">
              <Button variant="outline" className="h-11" disabled={!b} onClick={() => setBet(b - 1)}><ChevronLeft className="h-4 w-4" /> Oldingi</Button>
              <span className="text-sm font-medium tabular-nums">{`${b + 1} / ${betlar}`}</span>
              <Button variant="outline" className="h-11" disabled={b === betlar - 1} onClick={() => setBet(b + 1)}>Keyingi <ChevronRight className="h-4 w-4" /></Button>
            </nav>
          )}
        </>
      ) : (
        <div className="rounded-2xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
          <BoshRasm rasm="video" />
          {data.kameralar ? "Maktabdagi dasturga hali kamera qo'shilmagan" : "Bu maktabga kamera hali o'rnatilmagan"}
          {admin && <p className="mt-1">Ulash: Maktablar, Boshqarish, Kuzatuv kameralari</p>}
        </div>
      )}
      {nomlanadi && <NomOynasi maktab={data.id} kamera={nomlanadi} yop={() => setNomlanadi(null)} />}
    </div>
  );
}
