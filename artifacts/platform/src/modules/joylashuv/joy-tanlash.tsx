// Joyni belgilash: xaritani siljitish, telefon turgan joy yoki Google/Yandex havolasi
import { useState } from "react";
import { Link2, Loader2, LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TOSHLOQ, Xarita, type Nuqta } from "@/components/xarita";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";

const xato = (title: string) => { toast({ variant: "destructive", title }); };

export function JoyTanlash({ boshi, ozgardi, nom }: { boshi: Nuqta | null; ozgardi: (p: Nuqta) => void; nom: string }) {
  const [markaz, setMarkaz] = useState<Nuqta>(boshi ?? TOSHLOQ);
  const [havola, setHavola] = useState("");
  const [band, setBand] = useState<"" | "gps" | "havola">("");
  const bor = (p: Nuqta) => { setMarkaz(p); ozgardi(p); };

  const turganJoy = () => {
    if (!navigator.geolocation) return xato("Bu qurilma joyni aniqlay olmaydi");
    setBand("gps");
    navigator.geolocation.getCurrentPosition(
      (p) => { setBand(""); bor({ lat: p.coords.latitude, lng: p.coords.longitude }); if (p.coords.accuracy > 100) toast({ title: "Joy taxminan topildi", description: "Xaritani siljitib aniqlashtiring." }); },
      () => { setBand(""); xato("Joy aniqlanmadi. Brauzerda joylashuvga ruxsat bering"); },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 });
  };
  const havoladan = async () => {
    setBand("havola");
    try { bor(await api<Nuqta>("/joylashuv/havola", { method: "POST", body: JSON.stringify({ matn: havola }) })); setHavola(""); }
    catch (e) { xato((e as Error).message); }
    setBand("");
  };

  return (
    <div className="space-y-3">
      <Xarita nom={nom} markaz={markaz} tanla={ozgardi} balandlik={300} />
      <p className="text-sm text-muted-foreground">Xaritani siljiting: qizil nina uchi aynan shu joyda tursin.</p>
      <Button type="button" variant="outline" className="h-11 w-full" disabled={!!band} onClick={turganJoy}>{band === "gps" ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />} Hozir shu yerdaman</Button>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (havola.trim()) void havoladan(); }}>
        <Input className="h-11" aria-label="Xarita havolasi" placeholder="Google yoki Yandex havolasi" value={havola} onChange={(e) => setHavola(e.target.value)} />
        <Button type="submit" variant="outline" className="h-11 shrink-0" aria-label="Havoladan topish" disabled={!!band || !havola.trim()}>{band === "havola" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />} Topish</Button>
      </form>
    </div>
  );
}
