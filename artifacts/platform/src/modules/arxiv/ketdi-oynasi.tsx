// Xodim ishdan yoki o'quvchi maktabdan ketganda: sana va sabab so'raladi, ma'lumot arxivga o'tadi.
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";

export interface Ketuvchi { tur: "xodim" | "oquvchi"; id: string; ism: string }
const SABAB = {
  xodim: ["O'z xohishi bilan", "Boshqa maktabga o'tdi", "Nafaqaga chiqdi", "Dekret ta'tili"],
  oquvchi: ["Kollej yoki litseyga o'tdi", "Boshqa maktabga ko'chdi", "Boshqa tumanga ko'chdi", "Chet elga ketdi", "Xato kiritilgan"],
};
const bugun = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" });

export function KetdiOynasi({ kim, yop }: { kim: Ketuvchi; yop: () => void }) {
  const qc = useQueryClient();
  const [sana, setSana] = useState(bugun);
  const [izoh, setIzoh] = useState("");
  const xodim = kim.tur === "xodim";
  const saqla = useMutation({
    mutationFn: () => api(`/${xodim ? "staff" : "students"}/${kim.id}`, { method: "DELETE", body: JSON.stringify({ sana, izoh }) }),
    onSuccess: async () => { toast({ title: "Arxivga o'tkazildi", description: kim.ism }); yop(); await qc.invalidateQueries(); },
    onError: (e: Error) => toast({ variant: "destructive", title: "Bajarilmadi", description: e.message }),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && !saqla.isPending && yop()}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto p-5">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="break-words">{kim.ism} {xodim ? "ishdan ketdimi?" : "maktabdan ketdimi?"}</DialogTitle>
          <DialogDescription>Ro'yxatdan chiqadi va saytga kira olmaydi. Ma'lumoti va hujjatlari arxivda qoladi, keyin qaytarish mumkin.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); saqla.mutate(); }}>
          <div className="space-y-1.5"><Label htmlFor="k-sana">Ketgan sana</Label><Input id="k-sana" type="date" required min="1990-01-01" max={bugun()} value={sana} onChange={(e) => setSana(e.target.value)} className="h-11" /></div>
          <div className="space-y-2"><Label htmlFor="k-izoh">Sababi</Label>
            <div className="flex flex-wrap gap-2">{SABAB[kim.tur].map((s) => <button key={s} type="button" aria-pressed={izoh === s} onClick={() => setIzoh(s)} className={`min-h-10 rounded-xl border px-3 text-sm ${izoh === s ? "border-primary bg-primary/10 font-medium" : ""}`}>{s}</button>)}</div>
            <Input id="k-izoh" maxLength={200} value={izoh} onChange={(e) => setIzoh(e.target.value)} placeholder="Yoki o'zingiz yozing" className="h-11" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="h-11" onClick={yop}>Bekor qilish</Button>
            <Button className="h-11" disabled={saqla.isPending || !sana}>{saqla.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Arxivga o'tkazish</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
