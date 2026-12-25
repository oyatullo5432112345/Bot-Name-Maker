// Admin xalq ta'limi bo'limi rahbarini qo'shadi yoki ruxsatini oladi. Rahbar Telegram bot orqali kiradi.
import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, Copy, Eye, Loader2 } from "lucide-react";
import { Link } from "wouter";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Eslatma, FormaKarta, Saqlash } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { tasdiqla } from "@/lib/tasdiq";
import { uzSana } from "@/lib/uz-date";
import { post, showError } from "./school-types";

interface Rahbar { id: string; full_name: string; telefon: string; qoshildi: string; ulandi: string | null }
const KALIT = ["tuman-rahbarlari"];
const raqam = (d: string) => `+${d.replace(/^998(\d\d)(\d{3})(\d\d)(\d\d)$/, "998 $1 $2 $3 $4")}`;

export default function TumanRahbariPage() {
  const qc = useQueryClient();
  const [ism, setIsm] = useState("");
  const [telefon, setTelefon] = useState("+998 ");
  const [band, setBand] = useState(false);
  const { data, isLoading } = useQuery<{ havola: string | null; rahbarlar: Rahbar[] }>({ queryKey: KALIT, queryFn: () => api("/admin/tuman-rahbarlari"), refetchOnMount: "always" });

  async function bajar(ish: () => Promise<unknown>, tayyor: string) {
    setBand(true);
    try { await ish(); toast({ title: tayyor }); await qc.invalidateQueries({ queryKey: KALIT }); return true; }
    catch (e) { showError(e); return false; }
    finally { setBand(false); }
  }
  async function qosh(e: FormEvent) {
    e.preventDefault();
    if (await bajar(() => api("/admin/tuman-rahbarlari", post({ full_name: ism, telefon })), "Rahbar qo'shildi")) { setIsm(""); setTelefon("+998 "); }
  }
  async function olish(r: Rahbar) {
    if (!(await tasdiqla({ savol: `${r.full_name} ruxsati olinsinmi?`, matn: "U platformaga boshqa kira olmaydi. Keyin qayta qo'shish mumkin.", tugma: "Ruxsatni olish" }))) return;
    void bajar(() => api(`/admin/tuman-rahbarlari/${r.id}/bekor`, post()), "Ruxsat olindi");
  }
  const nusxa = (h: string) => void navigator.clipboard.writeText(h).then(() => toast({ title: "Havola nusxalandi" }), () => toast({ variant: "destructive", title: "Nusxalab bo'lmadi", description: h }));

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-12">
      <BolimSarlavha rasm="maktablar" nom="Tuman rahbari" izoh="Xalq ta'limi bo'limi rahbari maktablarni va jonli kamerani ko'radi, navbatchini chaqiradi" />

      {isLoading ? <Loader2 className="mx-auto my-8 h-6 w-6 animate-spin text-muted-foreground" /> : data?.rahbarlar.map((r) => (
        <article key={r.id} className="rounded-2xl border bg-card p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="break-words text-lg font-semibold leading-tight">{r.full_name}</h2>
              <p className="mt-0.5 text-sm tabular-nums text-muted-foreground">{raqam(r.telefon)}</p>
            </div>
            <Button variant="outline" className="h-11 shrink-0 text-destructive" disabled={band} onClick={() => void olish(r)}>Ruxsatni olish</Button>
          </div>
          {r.ulandi
            ? <p className="mt-3 flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-4 w-4 shrink-0" /> Telegrami ulangan, {uzSana(r.ulandi)}</p>
            : (
              <div className="mt-3 space-y-3 border-t pt-3">
                <p className="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-200"><Clock className="mt-0.5 h-4 w-4 shrink-0" /> Hali kirmagan. Unga shu havolani yuboring: START bosadi, raqamini tasdiqlaydi va kiradi.</p>
                {data.havola && <Button variant="outline" className="h-11 w-full justify-between gap-2" onClick={() => nusxa(data.havola!)}><span className="min-w-0 truncate">{data.havola.replace("https://", "")}</span><Copy className="h-4 w-4 shrink-0" /></Button>}
              </div>
            )}
        </article>
      ))}

      <form onSubmit={(e) => void qosh(e)}>
        <FormaKarta>
          <h2 className="font-semibold">Rahbar qo'shish</h2>
          <div className="space-y-2"><Label htmlFor="tr-ism">Ism-familiyasi</Label><Input id="tr-ism" className="h-12" value={ism} onChange={(e) => setIsm(e.target.value)} maxLength={80} autoComplete="off" required /></div>
          <div className="space-y-2"><Label htmlFor="tr-tel">Telegram ochilgan telefon raqami</Label><Input id="tr-tel" type="tel" inputMode="tel" className="h-12" value={telefon} onChange={(e) => setTelefon(e.target.value)} maxLength={24} autoComplete="off" required /></div>
          <Eslatma>U maktablar soni, davomati va sinflarini ko'radi. Hech narsani o'zgartira olmaydi, ID va parollarni ko'rmaydi.</Eslatma>
          <Saqlash band={band}>Qo'shish</Saqlash>
        </FormaKarta>
      </form>
      <Link href="/tuman" className="flex min-h-11 items-center justify-center gap-2 text-sm font-medium text-primary"><Eye className="h-4 w-4" /> Rahbar nimani ko'rishini ochish</Link>
    </div>
  );
}
