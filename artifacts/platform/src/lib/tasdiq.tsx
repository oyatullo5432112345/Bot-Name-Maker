// Brauzer oynalari (confirm, prompt) o'rniga umumiy so'rov oynasi: `if (!(await tasdiqla({...}))) return;`
import { useEffect, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";

interface Sorov { savol: string; matn?: string; tugma: string; xavfsiz?: boolean }
type Ochiq = Sorov & { yozuv: boolean; hal: (v: string | null) => void };

let och: ((s: Ochiq) => void) | null = null;
const sora = (s: Sorov, yozuv: boolean) => new Promise<string | null>((hal) => (och ? och({ ...s, yozuv, hal }) : hal(null)));

/** Ha yoki yo'q. Tugma qizil, `xavfsiz` bo'lsa oddiy */
export const tasdiqla = async (s: Sorov) => (await sora(s, false)) !== null;
/** Matn so'raydi. Bekor qilinsa null */
export const matnSora = (s: Sorov) => sora({ xavfsiz: true, ...s }, true);

export function TasdiqOyna() {
  const [s, setS] = useState<Ochiq | null>(null);
  const [ochiq, setOchiq] = useState(false);
  const [matn, setMatn] = useState("");
  useEffect(() => {
    och = (yangi) => { setMatn(""); setS(yangi); setOchiq(true); };
    return () => { och = null; };
  }, []);
  return (
    <AlertDialog open={ochiq} onOpenChange={(o) => { if (!o) { setOchiq(false); s?.hal(null); } }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="break-words">{s?.savol}</AlertDialogTitle>
          <AlertDialogDescription className={s?.matn ? "whitespace-pre-line" : "sr-only"}>{s?.matn ?? s?.savol}</AlertDialogDescription>
        </AlertDialogHeader>
        {s?.yozuv && <Textarea aria-label={s.matn ?? s.savol} value={matn} onChange={(e) => setMatn(e.target.value)} rows={3} className="text-base" />}
        <AlertDialogFooter>
          <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
          <AlertDialogAction onClick={() => s?.hal(matn)} className={s?.xavfsiz ? "" : "bg-destructive text-destructive-foreground hover:bg-destructive/90"}>{s?.tugma}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
