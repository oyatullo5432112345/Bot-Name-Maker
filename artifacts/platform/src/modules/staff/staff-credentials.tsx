// Xodimga beriladigan ID va parol. Parol bazada xeshlangan, shuning uchun faqat shu yerda bir marta ko'rinadi.
// Parol bo'sh bo'lsa — o'qituvchi uni "Ro'yxatdan o'tish"da o'zi yaratadi.

import { Copy, Printer } from "lucide-react";
import { Eslatma } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { PrintSheet } from "@/modules/auth/print-sheet";

export interface Credentials { full_name: string; login_id: string; password: string }

const SIGNUP = "Ro'yxatdan o'tish → O'qituvchiman: maktab va ismingizni tanlang, shu ID ni yozing va parol yarating";
const line = (c: Credentials) => `${c.full_name} | Kirish ID: ${c.login_id} | ${c.password ? `Parol: ${c.password}` : SIGNUP}`;

export function StaffCredentials({ items }: { items: Credentials[] }) {
  const { toast } = useToast();
  const copy = (list: Credentials[]) => {
    navigator.clipboard.writeText(list.map(line).join("\n")).then(
      () => toast({ title: "Nusxalandi" }),
      () => toast({ variant: "destructive", title: "Nusxalab bo'lmadi" }),
    );
  };

  return (
    <div className="space-y-3">
      <Eslatma tus="sariq">
        {items.some((c) => c.password)
          ? "Parol faqat hozir ko'rinadi. Chop eting yoki nusxalang va xodimning o'ziga bering."
          : "ID ni faqat o'qituvchining o'ziga bering. U saytda \"Ro'yxatdan o'tish\" → \"O'qituvchiman\" ni bosib, parolni o'zi yaratadi."}
      </Eslatma>
      <div className="grid grid-cols-2 gap-2">
        <Button className="h-11" onClick={() => window.print()}><Printer className="w-4 h-4 mr-1.5" /> Chop etish</Button>
        <Button className="h-11" variant="outline" onClick={() => copy(items)}>
          <Copy className="w-4 h-4 mr-1.5" /> {items.length > 1 ? "Hammasini nusxalash" : "Nusxalash"}
        </Button>
      </div>
      <div className="divide-y rounded-2xl border bg-card px-1">
        {items.map((c) => (
          <div key={c.login_id} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-3 py-2.5">
            <span className="font-medium flex-1 min-w-40 break-words">{c.full_name}</span>
            <span className="text-sm text-muted-foreground">Kirish ID <b className="font-mono text-lg text-foreground">{c.login_id}</b></span>
            <span className="text-sm text-muted-foreground">{c.password ? <>Parol <b className="font-mono text-lg text-foreground">{c.password}</b></> : "Parolni o'zi yaratadi"}</span>
          </div>
        ))}
      </div>

      <PrintSheet>
        <div className="grid grid-cols-2">
          {items.map((c) => (
            <div key={c.login_id} className="border border-dashed border-slate-400 p-3" style={{ breakInside: "avoid" }}>
              <div className="font-bold">{c.full_name}</div>
              <div>Kirish ID: <span className="font-mono text-xl font-black tracking-widest">{c.login_id}</span></div>
              {c.password && <div>Parol: <span className="font-mono text-xl font-black tracking-widest">{c.password}</span></div>}
              <div className="text-xs mt-1">{window.location.host}: {c.password ? "\"O'qituvchi\" tugmasini bosing, ID va parolni yozing." : `${SIGNUP}.`} Hech kimga bermang.</div>
            </div>
          ))}
        </div>
      </PrintSheet>
    </div>
  );
}
