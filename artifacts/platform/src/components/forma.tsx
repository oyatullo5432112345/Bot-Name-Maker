// Qo'shish formalari uchun umumiy ko'rinish: sarlavha, karta, tanlov tugmalari, eslatma, natija
import { useState, type ReactNode } from "react";
import { Link } from "wouter";
import { CheckCircle2, ChevronLeft, Info, Loader2, Plus, TriangleAlert } from "lucide-react";
import { BolimSarlavha, type BolimRasm } from "@/components/bolim-sarlavha";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function FormaSahifa({ rasm, nom, izoh, orqaga, children }: {
  rasm: BolimRasm; nom: ReactNode; izoh?: ReactNode; orqaga: { href: string; nom: string }; children: ReactNode;
}) {
  return (
  <div className="space-y-4 pb-12">
      <Link href={orqaga.href} className="orqaga-havola -ml-1 inline-flex min-h-11 items-center gap-1 pr-3 text-sm font-medium text-primary"><ChevronLeft className="h-5 w-5" /> {orqaga.nom}</Link>
      <BolimSarlavha rasm={rasm} nom={nom} izoh={izoh} />
      {children}
    </div>
  );
}

export const FormaKarta = ({ children }: { children: ReactNode }) => <div className="space-y-5 rounded-2xl border bg-card p-4 sm:p-6 [&_label:not(.flex)]:inline-block">{children}</div>;

const TUS = {
  kok: "bg-blue-500/10 text-blue-900 dark:text-blue-100 [&_svg]:text-blue-600 dark:[&_svg]:text-blue-300",
  sariq: "bg-amber-500/15 text-amber-950 dark:text-amber-100 [&_svg]:text-amber-600 dark:[&_svg]:text-amber-300",
};
export function Eslatma({ tus = "kok", children }: { tus?: keyof typeof TUS; children: ReactNode }) {
  return <p className={`flex items-start gap-2.5 rounded-xl p-3 text-sm leading-snug ${TUS[tus]}`}><Info className="mt-px h-4 w-4 shrink-0" /><span className="min-w-0">{children}</span></p>;
}

export function Saqlash({ band, children, onClick, disabled }: { band: boolean; children: ReactNode; onClick?: () => void; disabled?: boolean }) {
  return (
    <Button type={onClick ? "button" : "submit"} onClick={onClick} disabled={band || disabled} className="h-12 w-full text-base min-[600px]:w-auto min-[600px]:min-w-56">
      {band ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />} {children}
    </Button>
  );
}

const CHIP = "min-h-11 rounded-xl border px-3.5 text-sm font-medium transition-colors";
const chip = (on: boolean) => `${CHIP} ${on ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted"}`;

/** Bittasini tanlash */
export function Tanlov<T extends string>({ nom, qiymat, tanla, variantlar }: { nom: string; qiymat: T; tanla: (v: T) => void; variantlar: readonly (readonly [T, string])[] }) {
  return (
    <div role="group" aria-label={nom} className="flex flex-wrap gap-2">
      {variantlar.map(([v, matn]) => <button key={v} type="button" aria-pressed={qiymat === v} onClick={() => tanla(v)} className={chip(qiymat === v)}>{matn}</button>)}
    </div>
  );
}

/** Bir nechtasini tanlash; ro'yxatda yo'g'ini qo'lda yozish mumkin */
export function KopTanlov({ nom, variantlar, tanlangan, ozgartir, yangi }: { nom: string; variantlar: string[]; tanlangan: string[]; ozgartir: (v: string[]) => void; yangi: string }) {
  const [matn, setMatn] = useState("");
  const almashtir = (v: string) => ozgartir(tanlangan.includes(v) ? tanlangan.filter((x) => x !== v) : [...tanlangan, v]);
  const qosh = () => {
    const v = matn.trim();
    if (v && !tanlangan.includes(v)) ozgartir([...tanlangan, v]);
    setMatn("");
  };
  return (
    <div className="space-y-3">
      <div role="group" aria-label={nom} className="flex flex-wrap gap-2">
        {[...variantlar, ...tanlangan.filter((t) => !variantlar.includes(t))].map((v) => (
          <button key={v} type="button" aria-pressed={tanlangan.includes(v)} onClick={() => almashtir(v)} className={chip(tanlangan.includes(v))}>{v}</button>
        ))}
      </div>
      <div className="flex gap-2">
        <Input className="h-11 min-w-0" placeholder={yangi} aria-label={yangi} value={matn} onChange={(e) => setMatn(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); qosh(); } }} />
        <Button type="button" variant="outline" className="h-11 shrink-0" onClick={qosh} disabled={!matn.trim()}>Qo'shish</Button>
      </div>
    </div>
  );
}

/** Nechtasi qo'shilgani va qo'shilmaganlari sababi bilan */
export function Natija({ soni, kim, xatolar, children }: { soni: number; kim: string; xatolar: { full_name: string; error: string }[]; children?: ReactNode }) {
  return (
    <>
      {soni > 0 && <p role="status" className="flex items-center gap-3 rounded-2xl border bg-card p-4 text-lg font-bold"><CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-500" /> {soni} ta {kim} qo'shildi</p>}
      {children}
      {xatolar.length > 0 && (
        <section className="rounded-2xl border border-destructive/40 bg-card p-4">
          <h2 className="flex items-center gap-2 font-semibold text-destructive"><TriangleAlert className="h-5 w-5" /> {xatolar.length} ta {kim} qo'shilmadi</h2>
          <ul className="mt-2 divide-y text-sm">
            {xatolar.map((x, i) => <li key={i} className="py-2"><b className="font-medium">{x.full_name}</b><span className="block text-muted-foreground">{x.error}</span></li>)}
          </ul>
        </section>
      )}
    </>
  );
}

/** Muhim amaldan oldingi so'rov. Tugma qizil, `xavfsiz` bo'lsa oddiy */
export function Sorov({ savol, matn, tugma, xavfsiz, yop, bajar }: { savol: string | null; matn: ReactNode; tugma: string; xavfsiz?: boolean; yop: () => void; bajar: () => void }) {
  return (
    <AlertDialog open={savol !== null} onOpenChange={(o) => { if (!o) yop(); }}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{savol}</AlertDialogTitle><AlertDialogDescription>{matn}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
          <AlertDialogAction onClick={bajar} className={xavfsiz ? "" : "bg-destructive hover:bg-destructive/90"}>{tugma}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Har qatorda bitta ism */
export const ismlar = (matn: string) => matn.split("\n").map((n) => n.trim()).filter(Boolean);
