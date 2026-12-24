// O'quvchi saytga kirganda yig'ilgan tangalarni oladi (kunlik bonus, davomat, tug'ilgan kun, olimpiada)
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";

const LABELS: Record<string, string> = {
  daily_login: "🔑 Kunlik kirish", attendance: "✅ Qoldirmay kelish", birthday: "🎂 Tug'ilgan kun", olimpiada: "🏟️ Olimpiada",
};
let askedFor = "";

export function useDailyRewards(login: string | null | undefined) {
  const { toast } = useToast();
  const qc = useQueryClient();
  useEffect(() => {
    const key = `${login}:${new Date().toDateString()}`;
    if (!login || askedFor === key) return;
    askedFor = key;
    api<{ ok: boolean; amount: number; rewards: { source: string }[] }>("/tanga/daily-login", { method: "POST" })
      .then((d) => {
        if (!d.ok) return;
        toast({ title: `🪙 +${d.amount} tanga!`, description: [...new Set(d.rewards.map((r) => LABELS[r.source]))].join(" · ") });
        void qc.invalidateQueries({ queryKey: ["tanga-my"] });
        void qc.invalidateQueries({ queryKey: ["tanga-layout"] });
        void qc.invalidateQueries({ queryKey: ["tanga-leaderboard"] });
      })
      .catch(() => { askedFor = ""; });
  }, [login, qc, toast]);
}
