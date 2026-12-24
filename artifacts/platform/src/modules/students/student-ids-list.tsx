// Yangi qo'shilgan o'quvchilarning Kirish ID lari: nusxalab, o'quvchiga beriladi
import { Copy } from "lucide-react";
import { Eslatma } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

interface Item { full_name: string; login_id: string; class_name: string }
const line = (s: Item) => `${s.full_name} | Kirish ID: ${s.login_id} | Sinf: ${s.class_name}`;

export function StudentIdsList({ items }: { items: Item[] }) {
  const { toast } = useToast();
  const copy = (list: Item[]) => {
    navigator.clipboard.writeText(list.map(line).join("\n")).then(
      () => toast({ title: "Nusxalandi" }),
      () => toast({ variant: "destructive", title: "Nusxalab bo'lmadi" }),
    );
  };
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <Eslatma>ID ni faqat o'quvchining o'ziga bering: u saytda "Ro'yxatdan o'tish"ni bosib, shu ID ni yozadi. ID keyin "Kirish IDlari" sahifasida ham ko'rinadi.</Eslatma>
      <ul className="divide-y">
        {items.map((s) => (
          <li key={s.login_id} className="flex items-center gap-3 py-2.5">
            <span className="min-w-0 flex-1"><span className="block break-words font-medium">{s.full_name}</span><span className="text-sm text-muted-foreground">{s.class_name}</span></span>
            <b className="font-mono text-2xl tracking-widest">{s.login_id}</b>
            <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={`${s.full_name}: nusxalash`} onClick={() => copy([s])}><Copy className="h-4 w-4" /></Button>
          </li>
        ))}
      </ul>
      {items.length > 1 && <Button variant="outline" className="h-11 w-full" onClick={() => copy(items)}><Copy className="h-4 w-4" /> Hammasini nusxalash</Button>}
    </section>
  );
}
