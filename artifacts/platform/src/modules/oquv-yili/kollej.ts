// 9-sinfdan keyin kollej yoki litseyga chiqadigan o'quvchilar belgisi
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { currentViewMaktab } from "@/lib/view-school";

export const toqqizmi = (sinf: string) => /^\s*9(?!\d)/.test(sinf);

export function useKollej(yoqilgan: boolean) {
  const qc = useQueryClient();
  const key = ["kollej", currentViewMaktab()];
  const { data = [] } = useQuery<string[]>({ queryKey: key, queryFn: () => api("/oquv-yili/kollej"), enabled: yoqilgan, retry: false });
  return {
    chiqadi: (login: string) => data.includes(login),
    belgila: async (login: string, chiqadi: boolean) => {
      try {
        await api("/oquv-yili/kollej", { method: "PUT", body: JSON.stringify({ login, chiqadi }) });
        await Promise.all([qc.invalidateQueries({ queryKey: key }), qc.invalidateQueries({ queryKey: ["oquv-yili"] })]);
      } catch (e) { toast({ variant: "destructive", title: "Belgilanmadi", description: (e as Error).message }); }
    },
  };
}
