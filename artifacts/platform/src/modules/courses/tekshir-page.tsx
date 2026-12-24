// Sertifikat haqiqiyligini tekshirish: QR kod shu sahifani ochadi. Kirish shart emas.
import { useQuery } from "@tanstack/react-query";
import { Loader2, SearchX, ShieldCheck, WifiOff } from "lucide-react";
import { Link, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { API_BASE } from "@/lib/face";

interface Topildi { kod: string; ism: string; nom: string; maktab: string | null; tuman: string | null; ball: number | null; jami: number | null; sana: string }

export default function SertifikatTekshir() {
  const { kod = "" } = useParams<{ kod: string }>();
  const { data: s, isLoading, isError, refetch } = useQuery<Topildi | null>({
    queryKey: ["sertifikat-tekshir", kod], retry: 1,
    queryFn: async () => {
      const r = await fetch(`${API_BASE}/kurs/tekshir/${encodeURIComponent(kod)}`);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error("server");
      return r.json();
    },
  });
  const qatorlar: [string, string][] = s ? [
    ["Kimga berilgan", s.ism],
    ["Nima uchun", s.nom],
    ["Maktab", [s.tuman && `${s.tuman} tumani`, s.maktab].filter(Boolean).join(", ") || "Ta'lim platformasi"],
    ...(s.ball !== null ? [["Yakuniy tekshiruv", `${s.ball}/${s.jami}`] as [string, string]] : []),
    ["Berilgan sana", s.sana],
    ["Raqami", s.kod],
  ] : [];
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-4 text-foreground">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border bg-card shadow-lg">
        {isLoading ? <div className="flex justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
          : isError ? (
            <div className="space-y-3 p-8 text-center"><WifiOff className="mx-auto h-14 w-14 text-muted-foreground" /><h1 className="text-xl font-bold">Tekshirib bo'lmadi</h1><p>Internetni tekshirib, qayta urinib ko'ring.</p><Button className="h-12 w-full" onClick={() => void refetch()}>Qayta tekshirish</Button></div>
          ) : s ? (
            <>
              <header className="bg-[linear-gradient(140deg,#0f5132,#146c43)] p-6 text-center text-white">
                <ShieldCheck className="mx-auto h-16 w-16 text-[#f3d98b]" />
                <h1 className="mt-3 text-2xl font-extrabold tracking-tight">Sertifikat haqiqiy</h1>
                <p className="mt-1 text-white/85">Ta'lim platformasi tomonidan berilgan</p>
              </header>
              <dl className="divide-y px-6 py-2">
                {qatorlar.map(([n, q]) => <div key={n} className="py-3"><dt className="text-sm text-muted-foreground">{n}</dt><dd className="break-words text-lg font-semibold leading-snug">{q}</dd></div>)}
              </dl>
              <p className="border-t px-6 py-4 text-sm text-muted-foreground">Qog'ozdagi ism va raqam shu yerdagi bilan bir xil bo'lishi kerak.</p>
            </>
          ) : (
            <div className="space-y-3 p-8 text-center"><SearchX className="mx-auto h-14 w-14 text-rose-600 dark:text-rose-400" /><h1 className="text-xl font-bold">Bunday sertifikat yo'q</h1><p>Bu raqam platformada topilmadi. Raqamni qaytadan tekshiring.</p><Button asChild variant="outline" className="h-12 w-full"><Link href="/">Saytga o'tish</Link></Button></div>
          )}
      </div>
    </main>
  );
}
