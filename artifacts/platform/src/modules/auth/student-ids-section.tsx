// O'quvchilarning 4 xonali IDlari: sinf bo'yicha ko'rish, chop etib tarqatish, yangilash.
// Rahbariyat sinfni tanlaydi; sinf rahbariga server faqat o'z sinfini beradi.

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Printer, RefreshCw, Wand2 } from "lucide-react";
import { BoshRasm } from "@/components/bolim-sarlavha";
import { Eslatma, Sorov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { ClassPick } from "@/modules/students/class-pick";
import { PrintSheet } from "./print-sheet";

interface Row { login: string; full_name: string; login_id: string; registered: boolean }
interface Resp { class_name: string; students: Row[] }

export function StudentIdsSection({ pickClass }: { pickClass: boolean }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [picked, setPicked] = useState("");
  const [busy, setBusy] = useState("");
  const [almash, setAlmash] = useState<Row | null>(null);

  const className = pickClass ? picked : ""; // rahbarning o'z sinfini server biladi
  const key = ["student-ids", className];
  const { data, isLoading, error } = useQuery<Resp, Error>({
    queryKey: key,
    queryFn: () => api<Resp>(`/auth/student-ids?class_name=${encodeURIComponent(className)}`),
    enabled: !pickClass || !!className,
    retry: false,
  });
  const rows = data?.students ?? [];
  const missing = rows.filter((r) => !r.login_id).length;
  const registered = rows.filter((r) => r.registered).length;

  async function run(id: string, path: string, body: object, title: string) {
    setBusy(id);
    try {
      await api(path, { method: "POST", body: JSON.stringify({ class_name: className, ...body }) });
      await qc.invalidateQueries({ queryKey: key });
      toast({ title });
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-4">
      {pickClass ? <ClassPick value={picked} onChange={setPicked} /> : <h2 className="text-lg font-bold">{data ? `${data.class_name} sinf` : "Mening sinfim"}</h2>}

      {isLoading && <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>}
      {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
      {pickClass && !picked && <div className="rounded-2xl border bg-card px-4 py-8 text-center text-sm text-muted-foreground"><BoshRasm rasm="sinflar" />Sinfni tanlang, o'quvchilar IDsi chiqadi</div>}
      {data && rows.length === 0 && <div className="rounded-2xl border bg-card px-4 py-8 text-center text-sm text-muted-foreground"><BoshRasm rasm="oquvchi" />Bu sinfda o'quvchi yo'q</div>}

      {rows.length > 0 && (
        <>
          {missing > 0 ? (
            <Button className="h-12 w-full" disabled={!!busy} onClick={() => void run("fill", "/auth/student-ids/fill", {}, "IDlar berildi")}>
              {busy === "fill" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />} {missing} ta o'quvchiga ID berish
            </Button>
          ) : <Button className="h-12 w-full" onClick={() => window.print()}><Printer className="h-4 w-4" /> Kartochkalarni chop etish</Button>}
          <Eslatma>{rows.length} o'quvchidan {registered} tasi ro'yxatdan o'tgan. ID ni har bir o'quvchiga shaxsan bering.</Eslatma>
          <ul className="divide-y rounded-2xl border bg-card px-4">
            {rows.map((r) => (
              <li key={r.login} className="flex items-center gap-2 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-medium leading-snug">{r.full_name}</span>
                  <span className={`text-sm ${r.registered ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}>{r.registered ? "Ro'yxatdan o'tgan" : "Hali o'tmagan"}</span>
                </span>
                <b className="font-mono text-xl tracking-widest">{r.login_id || "—"}</b>
                <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0" disabled={!!busy} onClick={() => setAlmash(r)} aria-label={`${r.full_name}: yangi ID berish`} title="Yangi ID berish">
                  {busy === r.login ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
      <Sorov savol={almash && `${almash.full_name}: yangi ID berilsinmi?`} matn="Eski ID ishlamay qoladi, o'quvchi yangi ID bilan qayta ro'yxatdan o'tadi." tugma="Yangi ID berish"
        yop={() => setAlmash(null)} bajar={() => { if (almash) void run(almash.login, "/auth/student-ids/regenerate", { login: almash.login }, "Yangi ID berildi"); }} />

      {/* Chop etish: har o'quvchiga alohida qirqib beriladigan kartochka */}
      <PrintSheet>
        <div className="grid grid-cols-2">
        {rows.map((r) => (
          <div key={r.login} className="border border-dashed border-slate-400 p-3" style={{ breakInside: "avoid" }}>
            <div className="font-bold">{r.full_name}</div>
            <div className="text-sm">{data?.class_name} sinf</div>
            <div className="my-1">Kirish ID: <span className="font-mono text-2xl font-black tracking-widest">{r.login_id}</span></div>
            <div className="text-xs">{window.location.host}: "Ro'yxatdan o'tish" tugmasini bosing, ismingizni tanlang va ID ni yozing. ID ni hech kimga aytmang.</div>
          </div>
        ))}
        </div>
      </PrintSheet>
    </div>
  );
}
