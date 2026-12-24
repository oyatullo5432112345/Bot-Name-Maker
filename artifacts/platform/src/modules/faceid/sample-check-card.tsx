// Rahbariyat uchun: butun maktab bo'yicha yuzini qayta olish kerak bo'lganlar ro'yxati.
import { useState } from "react";
import { Camera, Loader2, SearchCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import type { StudentRow } from "./capture-dialog";
import type { KPerson, PeopleReply } from "./kiosk-model";
import { checkSamples, type SampleIssue } from "./sample-check";

const reason = ({ kind, other, p }: SampleIssue<KPerson>) => {
  const who = other && `${other.name} (${other.class_name})`;
  if (kind === "twin") return `Yuzi ${who} bilan deyarli bir xil. Bitta bola ikki ismda olingan bo'lishi mumkin; egizak bo'lsa, qoldiring`;
  if (kind === "few") return `Faqat ${p.d.length} ta namuna bor`;
  return who ? `Kiosk ${who} bilan adashtirishi mumkin` : "Namunalari bir-biriga mos emas";
};

export function SampleCheckCard({ onRetake, retaken }: { onRetake: (s: StudentRow) => void; retaken: ReadonlySet<string> }) {
  const [progress, setProgress] = useState<string | null>(null);
  const [result, setResult] = useState<{ total: number; issues: SampleIssue<KPerson>[] } | null>(null);

  const run = async () => {
    setProgress("Yuklanmoqda…");
    try {
      const people = (await api<PeopleReply>("/faceid/descriptors")).people.filter((p) => p.d.length > 0);
      const issues = await checkSamples(people, (n) => setProgress(`${n} / ${people.length}`));
      setResult({ total: people.length, issues });
    } catch (e) {
      toast({ variant: "destructive", title: "Tekshirib bo'lmadi", description: (e as Error).message });
    } finally {
      setProgress(null);
    }
  };

  const left = result?.issues.filter((x) => !retaken.has(x.p.login)) ?? [];
  return (
    <Card>
      <CardContent className="pt-5 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[12rem]">
            <div className="font-semibold">Kimni qayta suratga olish kerak?</div>
            <p className="text-sm text-muted-foreground">Butun maktab namunalarini tekshiradi. Hech narsa o'chirilmaydi.</p>
          </div>
          <Button variant="outline" disabled={progress !== null} onClick={() => void run()}>
            {progress !== null ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <SearchCheck className="w-4 h-4 mr-1.5" />}
            {progress ?? "Tekshirish"}
          </Button>
        </div>
        {result && (
          <div className="text-sm">
            {left.length ? <>{result.total} kishidan <b>{left.length}</b> tasini qayta olish tavsiya etiladi</> : `${result.total} kishining namunalari yaxshi`}
          </div>
        )}
        {left.length > 0 && (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {left.map((x) => (
              <div key={x.p.login} className="flex items-center gap-3 rounded-xl border px-3 py-2.5">
                <div className="flex-1 min-w-0">
                  <div className="font-medium">{x.p.name} <Badge variant="outline" className="ml-1 text-[11px]">{x.p.class_name}</Badge></div>
                  <div className="text-xs text-muted-foreground">{reason(x)}</div>
                </div>
                <Button size="sm" variant="outline" aria-label={`${x.p.name}: qayta olish`}
                  onClick={() => onRetake({ login: x.p.login, full_name: x.p.name, enrolled: true, samples: x.p.d.length, updated_at: null })}>
                  <Camera className="w-4 h-4 sm:mr-1.5" /><span className="hidden sm:inline">Qayta olish</span>
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
