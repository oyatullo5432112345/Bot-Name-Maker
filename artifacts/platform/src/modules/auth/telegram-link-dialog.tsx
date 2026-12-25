// Botning /start havolasidan (/login?tg=...) kelgan odam kirgach: "Telegramingizni ulaymizmi?"
// Tasdiq so'raladi — begona odam yuborgan havola hisobni uning Telegramiga ulab qo'ymasin.
import { useState } from "react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { korishda } from "@/lib/korish";
import { useAuth } from "@/lib/use-auth";

const KEY = "talim_tg_link";

function telegramName(token: string): string {
  try {
    const b64 = token.split(".")[0]!.replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return String((JSON.parse(new TextDecoder().decode(bytes)) as { name?: string }).name ?? "");
  } catch {
    return "";
  }
}

/** Havoladagi tokenni kirish tugaguncha saqlaydi va manzildan olib tashlaydi (sahifa ochilganda bir marta) */
export function captureTelegramLink(): void {
  const url = new URL(window.location.href);
  const tg = url.searchParams.get("tg");
  if (!tg) return;
  try { sessionStorage.setItem(KEY, tg); } catch { return; }
  url.searchParams.delete("tg");
  window.history.replaceState(null, "", url);
}

export function TelegramLinkDialog() {
  const { user } = useAuth();
  const [closed, setClosed] = useState(false);
  const [busy, setBusy] = useState(false);
  let token: string | null = null;
  try { token = sessionStorage.getItem(KEY); } catch { /* yopiq */ }
  if (!user || !token || closed || korishda()) return null;

  const close = () => {
    try { sessionStorage.removeItem(KEY); } catch { /* yopiq */ }
    setClosed(true);
  };
  const link = async () => {
    setBusy(true);
    try {
      await api("/auth/telegram-link", { method: "POST", body: JSON.stringify({ tg: token }) });
      toast({ title: "Telegram ulandi", description: "Botga qaytib, /start yuboring." });
      close();
    } catch (e) {
      toast({ variant: "destructive", title: "Ulanmadi", description: (e as Error).message });
      if ((e as { status?: number }).status) close();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog open>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Telegramni ulaymizmi?</AlertDialogTitle>
          <AlertDialogDescription>
            <b>{user.full_name}</b> hisobi Telegramdagi <b>{telegramName(token) || "akkauntingiz"}</b> ga ulanadi. Xabarlar o'sha yerga
            keladi va u bot orqali parolsiz kira oladi. Bu sizning akkauntingiz bo'lmasa, ulamang.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={close} disabled={busy}>Yo'q</AlertDialogCancel>
          <Button onClick={() => void link()} disabled={busy}>Ha, bu mening akkauntim</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
