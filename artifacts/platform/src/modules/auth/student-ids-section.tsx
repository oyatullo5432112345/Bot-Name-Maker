// O'quvchilarning 4 xonali IDlari: sinf bo'yicha ko'rish, chop etib tarqatish, yangilash.
// Rahbariyat sinfni tanlaydi; sinf rahbariga server faqat o'z sinfini beradi.

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getListClassesQueryKey, useListClasses } from "@workspace/api-client-react";
import { Loader2, Printer, RefreshCw, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { PrintSheet } from "./print-sheet";

interface Row { login: string; full_name: string; login_id: string; registered: boolean }
interface Resp { class_name: string; students: Row[] }

export function StudentIdsSection({ pickClass, ownClass }: { pickClass: boolean; ownClass: string | null }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [picked, setPicked] = useState("");
  const [busy, setBusy] = useState("");
  const { data: classes } = useListClasses({ query: { queryKey: getListClassesQueryKey(), enabled: pickClass } });

  const className = pickClass ? picked : ownClass ?? "";
  const key = ["student-ids", className];
  const { data, isLoading, error } = useQuery<Resp, Error>({
    queryKey: key,
    queryFn: () => api<Resp>(`/auth/student-ids?class_name=${encodeURIComponent(className)}`),
    enabled: !!className,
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

  function regenerate(r: Row) {
    if (!confirm(`${r.full_name} uchun yangi ID berilsinmi?\n\nEski ID ishlamay qoladi, o'quvchi yangi ID bilan qayta ro'yxatdan o'tadi.`)) return;
    void run(r.login, "/auth/student-ids/regenerate", { login: r.login }, "Yangi ID berildi");
  }

  if (!pickClass && !ownClass) {
    return <p className="rounded-xl border p-6 text-center text-muted-foreground">Sizga sinf biriktirilmagan. Maktab ma'muriyatiga murojaat qiling.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {pickClass ? (
          <select value={picked} onChange={(e) => setPicked(e.target.value)} aria-label="Sinf"
            className="h-10 rounded-md border bg-background px-3 text-sm min-w-40">
            <option value="">Sinfni tanlang</option>
            {(classes ?? []).map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
          </select>
        ) : <h2 className="text-lg font-bold">{ownClass} sinf</h2>}
        <div className="flex-1" />
        {missing > 0 && (
          <Button size="sm" variant="outline" disabled={!!busy} onClick={() => void run("fill", "/auth/student-ids/fill", {}, "IDlar berildi")}>
            {busy === "fill" ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Wand2 className="w-4 h-4 mr-1.5" />}
            {missing} ta o'quvchiga ID berish
          </Button>
        )}
        <Button size="sm" onClick={() => window.print()} disabled={rows.length === 0 || missing > 0}>
          <Printer className="w-4 h-4 mr-1.5" /> Chop etish
        </Button>
      </div>

      {isLoading && <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>}
      {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
      {data && rows.length === 0 && <p className="text-muted-foreground">Bu sinfda o'quvchi yo'q.</p>}

      {rows.length > 0 && (
        <>
          <p className="text-sm text-muted-foreground">
            {rows.length} o'quvchidan {registered} tasi ro'yxatdan o'tgan. ID ni har bir o'quvchiga shaxsan bering.
          </p>
          <div className="rounded-xl border divide-y">
            {rows.map((r) => (
              <div key={r.login} className="flex items-center gap-3 px-3 py-2">
                <div className="flex-1 min-w-0">
                  <div className="font-medium break-words">{r.full_name}</div>
                  <div className={`text-xs ${r.registered ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}>
                    {r.registered ? "Ro'yxatdan o'tgan" : "Hali ro'yxatdan o'tmagan"}
                  </div>
                </div>
                <span className="font-mono text-lg font-bold tracking-widest">{r.login_id || "—"}</span>
                <Button size="icon" variant="ghost" disabled={!!busy} onClick={() => regenerate(r)} aria-label={`${r.full_name}: yangi ID berish`} title="Yangi ID berish">
                  {busy === r.login ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                </Button>
              </div>
            ))}
          </div>
        </>
      )}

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
