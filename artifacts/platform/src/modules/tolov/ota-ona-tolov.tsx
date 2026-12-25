// Ota-ona sahifasidagi to'lov kartasi: faqat shu farzand uchun
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RejaTanlash, TolashTugmasi, useQaytish } from "./reja";
import { kun, tolovApi, type OziHolati, type Oy, type TolovMalumot } from "./shared";

export function OtaOnaTolov({ kalit, holat, yangila }: { kalit: string; holat: OziHolati; yangila: () => Promise<unknown> }) {
  const [ochiq, setOchiq] = useState(false);
  const [oy, setOy] = useState<Oy>(12);
  const kutyapti = useQaytish(kalit, yangila);
  const korinadi = holat.yopiq || ochiq;
  const { data, error } = useQuery<TolovMalumot, Error>({ queryKey: ["tolov", kalit], enabled: korinadi, retry: 1, queryFn: () => tolovApi("", { kalit }) });
  return (
    <section className={`rounded-3xl border bg-card p-4 ${holat.yopiq ? "border-amber-500/60" : ""}`}>
      <h2 className="text-lg font-bold">To'lov</h2>
      <p className="mt-1 text-muted-foreground">{holat.yopiq ? "Muddat tugadi. Baholar, uy vazifasi va dars jadvali to'lovdan keyin darrov ochiladi. Davomat va ariza doim ochiq."
        : holat.oxiri ? `${kun(holat.oxiri)} gacha to'langan.` : holat.bepul_gacha ? `${kun(holat.bepul_gacha)} gacha bepul.` : ""}</p>
      {kutyapti && <p role="status" className="mt-2 flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> To'lov tekshirilmoqda</p>}
      {!korinadi ? <Button variant="outline" className="mt-3 h-12 w-full text-base" onClick={() => setOchiq(true)}>{holat.oxiri ? "Muddatni uzaytirish" : "Oldindan to'lash"}</Button>
        : error ? <p role="alert" className="mt-3 text-destructive">{error.message}</p>
          : data ? <div className="mt-3 space-y-3"><RejaTanlash narxlar={data.narxlar} oy={oy} tanla={setOy} /><TolashTugmasi m={data} oy={oy} soni={1} kimga={{}} kalit={kalit} tayyor={yangila} /></div>
            : <Loader2 className="mx-auto my-6 h-6 w-6 animate-spin" />}
    </section>
  );
}
