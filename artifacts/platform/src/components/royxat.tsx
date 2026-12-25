// O'quvchilar, xodimlar va sinflar ro'yxati uchun umumiy karta, amallar menyusi va o'chirish so'rovi
import { useState, type ReactNode } from "react";
import { Link } from "wouter";
import { Loader2, MoreVertical, Trash2, type LucideIcon } from "lucide-react";
import { BoshRasm, type BolimRasm } from "@/components/bolim-sarlavha";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function Royxat({ rasm, yuklanmoqda, bosh, children }: {
  rasm: BolimRasm; yuklanmoqda: boolean;
  /** Ro'yxat bo'sh bo'lsa chiqadigan matn */
  bosh?: ReactNode; children: ReactNode;
}) {
  if (yuklanmoqda) return <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;
  if (bosh) return <div className="rounded-2xl border bg-card px-4 py-8 text-center text-sm text-muted-foreground"><BoshRasm rasm={rasm} />{bosh}</div>;
  return <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2 2xl:grid-cols-3">{children}</ul>;
}

export function Karta({ belgi, children, menyu }: { belgi: ReactNode; children: ReactNode; menyu?: ReactNode }) {
  return (
    <li className="flex min-w-0 items-start gap-3 rounded-2xl border bg-card p-3 shadow-sm">
      {belgi}
      <div className="min-w-0 flex-1">{children}</div>
      {menyu}
    </li>
  );
}

/** Ismning bosh harflari */
export function Harflar({ ism, rasm }: { ism: string; /** Profil surati bo'lsa harflar o'rnida turadi */ rasm?: string }) {
  if (rasm) return <img src={rasm} alt="" loading="lazy" width={48} height={48} className="h-12 w-12 shrink-0 rounded-2xl object-cover shadow-[0_3px_6px_rgba(15,40,120,.35)]" />;
  const h = ism.trim().split(/\s+/).slice(0, 2).map((s) => s[0]).join("").toUpperCase();
  return (
    <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-blue-800 text-base font-bold text-white shadow-[inset_0_1px_1px_rgba(255,255,255,.45),0_3px_6px_rgba(15,40,120,.35)]">{h}</span>
  );
}

export function Yorliq({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center rounded-lg bg-blue-500/15 px-2 py-0.5 text-xs font-semibold text-blue-700 dark:text-blue-300">{children}</span>;
}

export interface Amal { nom: string; icon: LucideIcon; href?: string; bajar?: () => void; band?: boolean }

export function AmalMenyu({ kim, amallar, ochirish }: {
  kim: string; amallar: Amal[];
  /** Berilsa, menyu oxirida "O'chirish" chiqadi va avval tasdiq so'raladi */
  ochirish?: { matn: string; bajar: () => void };
}) {
  const [sorov, setSorov] = useState(false);
  if (!amallar.length && !ochirish) return null;
  const band = amallar.some((a) => a.band);
  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="-mr-1 h-11 w-11 shrink-0" aria-label={`${kim}: amallar`} disabled={band}>
            {band ? <Loader2 className="h-5 w-5 animate-spin" /> : <MoreVertical className="h-5 w-5" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          {amallar.map(({ nom, icon: Icon, href, bajar }) => href ? (
            <DropdownMenuItem key={nom} asChild className="min-h-11 gap-3">
              <Link href={href}><Icon className="h-4 w-4 text-primary" /> {nom}</Link>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem key={nom} onSelect={() => bajar?.()} className="min-h-11 gap-3">
              <Icon className="h-4 w-4 text-primary" /> {nom}
            </DropdownMenuItem>
          ))}
          {ochirish && (
            <DropdownMenuItem onSelect={() => setSorov(true)} className="min-h-11 gap-3 text-red-600 focus:text-red-600 dark:text-red-400 dark:focus:text-red-400">
              <Trash2 className="h-4 w-4" /> O'chirish
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {ochirish && (
        <AlertDialog open={sorov} onOpenChange={setSorov}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Haqiqatan ham o'chirmoqchimisiz?</AlertDialogTitle>
              <AlertDialogDescription>Bu amalni ortga qaytarib bo'lmaydi. {ochirish.matn}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
              <AlertDialogAction onClick={ochirish.bajar} className="bg-destructive hover:bg-destructive/90">O'chirish</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
