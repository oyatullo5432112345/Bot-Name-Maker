// Bosh admin: Adsgram'ni ulash. Hisobni egasi o'zi ochadi, kerakli qiymatlar tayyor turadi.
import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, ExternalLink, Loader2, Play } from "lucide-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Eslatma, Tanlov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { tasdiqla } from "@/lib/tasdiq";
import { getTelegramWebApp, isInTelegram } from "@/lib/telegram-webapp";
import { reklamaKorsat } from "./adsgram";

interface Boshqaruv {
  yoqilgan: boolean; tanga: number; kunlik: number; blok: string | null; sayt: string; mukofot_url: string; bot_id: string | null;
  bugun: { soni: number; bola: number; tanga: number; server: boolean };
}
const SONLAR = ["1", "2", "3", "4", "5"].map((n) => [n, n] as const);
const KUNLIK = ["1", "2", "3", "5", "10"].map((n) => [n, n] as const);
const xat = (bot: string, sayt: string) => `Hello! Our Mini App is a school platform, the audience is children (grades 1-11). Please turn off Gambling and Adult advertisers on our platform, and also crypto, betting and game ads if possible. Bot ID: ${bot}, web app: ${sayt}. Please confirm in writing when it is done. Thank you!`;

function Nusxa({ nom, qiymat }: { nom: string; qiymat: string }) {
  const { toast } = useToast();
  return (
    <div>
      <p className="text-sm font-medium">{nom}</p>
      <div className="mt-1 flex items-center gap-2"><code className="min-w-0 flex-1 truncate rounded-xl bg-muted px-3 py-3 text-sm">{qiymat}</code>
        <Button type="button" variant="outline" size="icon" aria-label={`${nom}: nusxa olish`} className="h-11 w-11 shrink-0" onClick={() => void navigator.clipboard.writeText(qiymat).then(() => toast({ title: "Nusxa olindi" }), () => toast({ variant: "destructive", title: "Nusxa olinmadi" }))}><Copy className="h-4 w-4" /></Button></div>
    </div>
  );
}
const Qadam = ({ n, nom, children }: { n: number; nom: string; children: ReactNode }) => (
  <li className="flex gap-3 py-4 first:pt-0 last:pb-0">
    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{n}</span>
    <div className="min-w-0 flex-1 space-y-3"><h3 className="font-semibold leading-7">{nom}</h3>{children}</div>
  </li>
);
const Havola = ({ href, children }: { href: string; children: ReactNode }) => (
  <Button asChild variant="outline" className="h-11"><a href={href} target="_blank" rel="noreferrer">{children} <ExternalLink className="h-4 w-4" /></a></Button>
);

export default function ReklamaBoshqaruv() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data, error } = useQuery<Boshqaruv, Error>({ queryKey: ["reklama", "boshqaruv"], queryFn: () => api("/reklama/boshqaruv"), staleTime: 0 });
  const [blok, setBlok] = useState<string | null>(null), [band, setBand] = useState(false);
  const saqla = async (body: object) => {
    setBand(true);
    try { await api("/reklama/sozlama", { method: "PUT", body: JSON.stringify(body) }); await qc.invalidateQueries({ queryKey: ["reklama"] }); setBlok(null); toast({ title: "Saqlandi" }); }
    catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    setBand(false);
  };
  if (error) return <p role="alert" className="rounded-2xl border bg-card p-4 text-destructive">{error.message}</p>;
  if (!data) return <Loader2 className="mx-auto my-16 h-7 w-7 animate-spin text-muted-foreground" />;
  const yoq = async (v: boolean) => {
    if (v && !(await tasdiqla({ savol: "Reklama yoqilsinmi?", matn: "Adsgram qimor va kattalar reklamasini o'chirganini yozma tasdiqladimi? Javob kelmagan bo'lsa, kuting: usiz bolalarga qimor reklamasi chiqishi mumkin.", tugma: "Ha, tasdiqladi" }))) return;
    await saqla({ yoqilgan: v, tasdiq: v });
  };
  const sinov = async () => {
    setBand(true);
    await getTelegramWebApp();
    const n = await reklamaKorsat(data.blok!, true);
    toast({ title: n === "korildi" ? "Reklama ishlayapti" : n === "yopildi" ? "Reklama ochildi, oxirigacha ko'rilmadi" : "Reklama ochilmadi. BlockID va sayt manzilini tekshiring", variant: n === "yoq" ? "destructive" : "default" });
    setBand(false);
  };
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 pb-12">
      <BolimSarlavha rasm="video" nom="Adsgram reklama" izoh={data.yoqilgan ? "Ishlayapti" : data.blok ? "Ulangan, hali yoqilmagan" : "Hali ulanmagan"} />

      <section className={`space-y-4 rounded-2xl border bg-card p-4 ${data.blok ? "" : "order-last"}`}>
        <div className="flex min-h-11 items-center justify-between gap-3"><Label htmlFor="r-yoq" className="text-base font-semibold">O'quvchilarga ko'rsatish</Label><Switch id="r-yoq" checked={data.yoqilgan} disabled={band || !data.blok} onCheckedChange={(v) => void yoq(v)} /></div>
        <div className="space-y-2"><p className="text-sm font-medium">Bitta video uchun tanga</p><Tanlov nom="Bitta video uchun tanga" qiymat={String(data.tanga)} tanla={(v) => void saqla({ tanga: Number(v) })} variantlar={SONLAR} /></div>
        <div className="space-y-2"><p className="text-sm font-medium">Bir kunda nechta video</p><Tanlov nom="Bir kunda nechta video" qiymat={String(data.kunlik)} tanla={(v) => void saqla({ kunlik: Number(v) })} variantlar={KUNLIK} /></div>
        {data.yoqilgan && <p className="border-t pt-3 text-sm text-muted-foreground">Bugun {data.bugun.bola} o'quvchi {data.bugun.soni} marta ko'rdi, {data.bugun.tanga} tanga berildi.</p>}
        {data.yoqilgan && data.bugun.soni > 0 && !data.bugun.server && <Eslatma tus="sariq">Adsgram serveridan tasdiq kelmayapti. 3-qadamdagi Reward URL qo'yilganini tekshiring.</Eslatma>}
      </section>

      <section className="rounded-2xl border bg-card p-4">
        <h2 className="mb-4 text-lg font-bold">Qanday ulanadi</h2>
        <ol className="divide-y">
          <Qadam n={1} nom="Hisob oching va platformani qo'shing">
            <p className="text-muted-foreground">Create platform, keyin Telegram Mini-app ni tanlang va shularni qo'ying:</p>
            <Nusxa nom="App name" qiymat="Ta'lim" />
            <Nusxa nom="Web app url" qiymat={data.sayt} />
            {data.bot_id && <Nusxa nom="Bot ID" qiymat={data.bot_id} />}
            <p className="text-sm text-muted-foreground">Telegram direct link ni @BotFather dan olasiz: /myapps. U yerda ilova bo'lmasa, avval /newapp bilan yarating.</p>
            <Havola href="https://partner.adsgram.ai/registration">Adsgram kabineti</Havola>
          </Qadam>
          <Qadam n={2} nom="Qimor va kattalar reklamasini o'chirtiring">
            <p className="text-muted-foreground">Shu matnni Adsgram yordam botiga yuboring va yozma javobini kuting.</p>
            <Nusxa nom="Tayyor matn" qiymat={xat(data.bot_id ?? "", data.sayt)} />
            <Havola href="https://t.me/adsgram_supportbot">Yordam boti</Havola>
          </Qadam>
          <Qadam n={3} nom="Reklama blokini yarating">
            <p className="text-muted-foreground">Block tugmasini bosing, turini Reward qiling va Reward URL qatoriga shuni qo'ying:</p>
            <Nusxa nom="Reward URL" qiymat={data.mukofot_url} />
            <p className="text-sm text-muted-foreground">Bu manzil maxfiy, boshqa hech kimga bermang. Keyin Start ni bosing: tekshiruv odatda 4-10 soat oladi.</p>
          </Qadam>
          <Qadam n={4} nom="BlockID ni shu yerga yozing">
            <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); void saqla({ blok: blok ?? "" }); }}>
              <Input aria-label="BlockID" inputMode="numeric" placeholder="Masalan: 12345" className="h-12 min-w-0 flex-1 text-base" value={blok ?? data.blok ?? ""} onChange={(e) => setBlok(e.target.value)} />
              <Button type="submit" className="h-12" disabled={band || blok === null}>Saqlash</Button>
            </form>
            {data.blok && (isInTelegram() ? <Button type="button" variant="outline" className="h-11" disabled={band} onClick={() => void sinov()}><Play className="h-4 w-4" /> Sinab ko'rish</Button>
              : <p className="text-sm text-muted-foreground">Sinab ko'rish uchun shu sahifani Telegram ichida oching.</p>)}
          </Qadam>
        </ol>
      </section>
    </div>
  );
}
