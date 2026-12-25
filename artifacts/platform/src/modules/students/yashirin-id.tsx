// Ro'yxatdagi Kirish ID: nuqtalar bilan yashirilgan, ko'zcha bosilganda 15 soniya ko'rinadi.
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";

const KORINISH_MS = 15_000;

export function Yashirin({ ism, ol }: { ism: string; ol: () => Promise<string> }) {
  const [id, setId] = useState<string | null>(null);
  const [band, setBand] = useState(false);
  useEffect(() => {
    if (id === null) return;
    const t = setTimeout(() => setId(null), KORINISH_MS);
    return () => clearTimeout(t);
  }, [id]);
  return (
    <button type="button" disabled={band} aria-label={`${ism}: kirish ID ni ${id === null ? "ko'rsatish" : "yashirish"}`}
      onClick={async () => {
        if (id !== null) { setId(null); return; }
        setBand(true);
        try { setId((await ol()) || "yo'q"); } catch (e) { toast({ variant: "destructive", title: "ID ochilmadi", description: (e as Error).message }); } finally { setBand(false); }
      }}
      className="-my-2 inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-1.5 text-muted-foreground hover:text-foreground">
      <span className="text-xs">ID</span>
      <b className={`font-mono tracking-widest ${id === null ? "" : "text-foreground"}`}>{id ?? "••••"}</b>
      {band ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : id === null ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
    </button>
  );
}

export function YashirinId({ login, sinf, ism }: { login: string; sinf: string; ism: string }) {
  const qc = useQueryClient();
  return <Yashirin ism={ism} ol={async () => {
    const r = await qc.fetchQuery({ queryKey: ["yashirin-idlar", sinf], staleTime: 30_000, queryFn: () => api<{ students: { login: string; login_id: string }[] }>(`/auth/student-ids?class_name=${encodeURIComponent(sinf)}`) });
    return r.students.find((s) => s.login === login)?.login_id ?? "";
  }} />;
}

/** Qiymat ro'yxat bilan birga kelgan joyda (xodimlar) */
export const YashirinQiymat = ({ qiymat, ism }: { qiymat?: string | null; ism: string }) => (qiymat ? <Yashirin ism={ism} ol={() => Promise.resolve(qiymat)} /> : null);
