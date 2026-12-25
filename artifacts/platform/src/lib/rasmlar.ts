// Profil va sinf suratlari: kalitlar bir marta olinadi, surat /api/rasm/<kalit> dan keladi
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { API_BASE, api } from "./face";
import { useAuth } from "./use-auth";
import { currentViewMaktab } from "./view-school";

interface Rasmlar { men: string | null; oquvchi: Record<string, string>; xodim: Record<string, string>; sinf: Record<string, string> }

/** Har birining manzili; surat qo'yilmagan bo'lsa undefined */
export function useRasmlar() {
  const { user } = useAuth();
  const { data } = useQuery<Rasmlar>({ queryKey: ["rasmlar", user?.login, currentViewMaktab()], queryFn: () => api("/rasmlar"), enabled: !!user && user.role !== "tuman_rahbari", staleTime: 5 * 60_000 });
  const url = (k?: string | null) => (k ? `${API_BASE}/rasm/${k}` : undefined);
  return {
    men: url(data?.men),
    oquvchi: (login: string) => url(data?.oquvchi[login]),
    xodim: (id: string) => url(data?.xodim[id]),
    sinf: (id?: string | null) => url(id ? data?.sinf[id] : null),
  };
}

/** Qo'yish va olib tashlash: `yol` masalan "men" yoki "sinf/<id>" */
export function useRasmAmal(yol: string) {
  const qc = useQueryClient();
  const ish = async (init: RequestInit) => { await api(`/rasmlar/${yol}`, init); await qc.invalidateQueries({ queryKey: ["rasmlar"] }); };
  return { saqla: (rasm: string) => ish({ method: "PUT", body: JSON.stringify({ rasm }) }), ochir: () => ish({ method: "DELETE" }) };
}
