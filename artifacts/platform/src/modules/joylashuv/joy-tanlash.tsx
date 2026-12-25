// Joyni belgilash. Ochilganda telefon joylashuvi so'raladi va xarita aniq o'sha yerga boradi.
// gpsShart (direktor): joylashuv yoqilmaguncha belgilab bo'lmaydi. Admin xaritani siljitib yoki havola bilan ham belgilaydi.
import { useEffect, useState } from "react";
import { Link2, Loader2, LocateFixed, MapPinOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TOSHLOQ, Xarita, type Nuqta } from "@/components/xarita";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";

export type Gps = Nuqta & { aniqlik: number };
const ANIQ_M = 100;
const xato = (title: string) => { toast({ variant: "destructive", title }); };

/** Eng aniq joyni kutadi: birinchi javob ko'pincha taxminiy bo'ladi */
function gpsOl(tayyor: (g: Gps) => void, xatoli: (rad: boolean) => void): () => void {
  if (!navigator.geolocation) { xatoli(false); return () => {}; }
  let eng: Gps | null = null, tugadi = false, id = 0;
  const yop = () => { tugadi = true; navigator.geolocation.clearWatch(id); clearTimeout(t); };
  const t = setTimeout(() => { if (tugadi) return; yop(); if (eng) tayyor(eng); else xatoli(false); }, 15_000);
  id = navigator.geolocation.watchPosition((p) => {
    if (tugadi) return;
    const g = { lat: p.coords.latitude, lng: p.coords.longitude, aniqlik: Math.round(p.coords.accuracy) };
    if (!eng || g.aniqlik < eng.aniqlik) eng = g;
    if (g.aniqlik <= 25) { yop(); tayyor(g); }
  }, (e) => { if (tugadi || (e.code !== e.PERMISSION_DENIED && eng)) return; yop(); xatoli(e.code === e.PERMISSION_DENIED); }, { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 });
  return yop;
}

export function JoyTanlash({ boshi, ozgardi, nom, gpsShart = false, avto = false }: {
  boshi: Nuqta | null; ozgardi: (p: Nuqta | null, gps: Gps | null) => void; nom: string; gpsShart?: boolean; avto?: boolean;
}) {
  const [markaz, setMarkaz] = useState<Nuqta>(boshi ?? TOSHLOQ);
  const [gps, setGps] = useState<Gps | null>(null);
  const [havola, setHavola] = useState("");
  const [band, setBand] = useState<"" | "gps" | "havola">(gpsShart || avto ? "gps" : "");
  const [yoq, setYoq] = useState<"" | "rad" | "topilmadi" | "taxminiy">("");

  useEffect(() => {
    if (band !== "gps") return;
    return gpsOl((g) => {
      setBand("");
      if (gpsShart && g.aniqlik > ANIQ_M) { setYoq("taxminiy"); return; }
      setYoq(""); setGps(g); setMarkaz({ lat: g.lat, lng: g.lng }); ozgardi({ lat: g.lat, lng: g.lng }, g);
      if (g.aniqlik > ANIQ_M) toast({ title: "Joy taxminan topildi", description: "Xaritani siljitib aniqlashtiring." });
    }, (rad) => { setBand(""); setYoq(rad ? "rad" : "topilmadi"); });
  }, [band]); // eslint-disable-line react-hooks/exhaustive-deps

  const havoladan = async () => {
    setBand("havola");
    try { const p = await api<Nuqta>("/joylashuv/havola", { method: "POST", body: JSON.stringify({ matn: havola }) }); setMarkaz(p); ozgardi(p, gps); setHavola(""); }
    catch (e) { xato((e as Error).message); }
    setBand("");
  };

  if (gpsShart && !gps) return (
    <div className="space-y-3 rounded-2xl border border-dashed p-6 text-center">
      {band === "gps" ? <><Loader2 className="mx-auto h-9 w-9 animate-spin text-primary" /><p role="status">Turgan joyingiz aniqlanmoqda. Telefon ruxsat so'rasa, ruxsat bering.</p></> : (
        <>
          <MapPinOff className="mx-auto h-9 w-9 text-amber-600" />
          <p role="alert" className="font-semibold">{yoq === "rad" ? "Joylashuvga ruxsat berilmagan" : yoq === "taxminiy" ? "Joylashuv aniq chiqmadi" : "Joylashuv topilmadi"}</p>
          <p className="text-sm text-muted-foreground">{yoq === "rad" ? "Brauzer sozlamasida shu saytga joylashuvni yoqing, keyin qayta urining." : yoq === "taxminiy" ? "Telefonda, ochiq joyda yoki deraza yonida qayta urining." : "Telefonda joylashuvni (GPS) yoqing, keyin qayta urining."}</p>
          <Button type="button" className="h-12 w-full" onClick={() => setBand("gps")}><LocateFixed className="h-4 w-4" /> Qayta urinish</Button>
        </>
      )}
    </div>
  );
  return (
    <div className="space-y-3">
      <Xarita nom={nom} markaz={markaz} tanla={(p) => ozgardi(p, gps)} balandlik={300} />
      <p className="text-sm text-muted-foreground">{gps && `Joyingiz ${gps.aniqlik} m aniqlikda topildi. `}<span>Xaritani siljiting: qizil nina uchi aynan shu joyda tursin.</span></p>
      <Button type="button" variant="outline" className="h-11 w-full" disabled={!!band} onClick={() => setBand("gps")}>{band === "gps" ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />} Hozir shu yerdaman</Button>
      {!gpsShart && yoq && <p role="alert" className="text-sm text-amber-700 dark:text-amber-300">Joylashuv yoqilmagan. Uni telefonda yoqing yoki xaritani siljitib belgilang.</p>}
      {!gpsShart && (
        <div className="flex gap-2">
          <Input className="h-11" aria-label="Xarita havolasi" placeholder="Google yoki Yandex havolasi" value={havola} onChange={(e) => setHavola(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (havola.trim() && !band) void havoladan(); } }} />
          <Button type="button" onClick={() => void havoladan()} variant="outline" className="h-11 shrink-0" aria-label="Havoladan topish" disabled={!!band || !havola.trim()}>{band === "havola" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />} Topish</Button>
        </div>
      )}
    </div>
  );
}
