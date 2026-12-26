// Bitta maktab, tuman rahbari ko'rinishi: sonlar, davomat va sinflar. O'quvchi ismlari ko'rsatilmaydi.
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Loader2 } from "lucide-react";
import { Link, useParams } from "wouter";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Card, CardContent } from "@/components/ui/card";
import { AttendanceCard, ClassRanking, type Attendance } from "@/modules/dashboard/attendance-card";
import { Xarita, XaritadaOchish } from "@/components/xarita";
import { api } from "@/lib/face";
import { QurilmaBelgilari } from "@/modules/admin/school-card";
import { JonliQator, useJonliMaktablar } from "@/modules/faceid/watch/jonli-qator";
import { useAuth } from "@/lib/use-auth";
import { son, SonlarKartasi, type TumanMaktab } from "./tuman-types";

interface Sinf { nom: string; oquvchi: number; ortacha: number | null; rahbar: string | null; guruh: boolean }
type Javob = Omit<TumanMaktab, "davomat" | "tatil"> & { davomat: Attendance; sinflar: Sinf[]; xodim_otgan: number; turniket_bor: boolean; planshet_bor: boolean };

export default function TumanMaktabPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { data: m, isLoading, error } = useQuery<Javob>({ queryKey: ["tuman-maktab", id], queryFn: () => api(`/tuman/maktab/${encodeURIComponent(id)}`), staleTime: 60_000, retry: false });
  const jonli = useJonliMaktablar(!!m);
  const orqaga = (
    <Link href={user?.role === "admin" ? "/tuman" : "/dashboard"} className="orqaga-havola -ml-1 inline-flex min-h-11 items-center gap-1 pr-3 text-sm font-medium text-primary"><ChevronLeft className="h-5 w-5" /> Hamma maktablar</Link>
  );
  if (isLoading) return <Loader2 className="mx-auto my-16 h-7 w-7 animate-spin text-primary" />;
  if (error || !m) return <div>{orqaga}<p className="py-12 text-center text-muted-foreground">{(error as Error | null)?.message ?? "Maktab topilmadi"}</p></div>;

  const sinflar = [...m.sinflar].sort((a, b) => a.nom.localeCompare(b.nom, "uz", { numeric: true }));
  return (
    <div className="space-y-4 pb-8">
      {orqaga}
      <BolimSarlavha rasm="maktablar" nom={m.nom} izoh={<>{m.direktor && <>Direktor: {m.direktor}<br /></>}{m.ikki_smena ? 2 : 1} smena</>} />
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap gap-1.5"><QurilmaBelgilari {...m} /></div>
          <p className="flex flex-wrap gap-x-4 text-sm text-muted-foreground"><span><b className="text-lg font-bold tabular-nums text-foreground">{m.faceid_soni}</b> <span>Face ID qurilma</span></span><span><b className="text-lg font-bold tabular-nums text-foreground">{m.kamera_soni}</b> <span>kamera</span></span></p>
          <JonliQator school={m} kiosklar={jonli.data ? jonli.data.find((j) => j.id === m.id)?.kiosklar ?? [] : undefined} />
        </CardContent>
      </Card>
      <SonlarKartasi
        sonlar={[["oquvchi", "O'quvchi", m.oquvchi], ["xodim", "Xodim", m.xodim], ["sinflar", "Sinf", m.sinf]]}
        ulushlar={[["Haftada kirgan o'quvchilar", m.oquvchi_faol, m.oquvchi], ["Haftada kirgan xodimlar", m.xodim_faol, m.xodim],
          ["Ro'yxatdan o'tgan xodimlar", m.xodim_otgan, m.xodim], ["Telegram guruhi ulangan sinflar", m.guruh, m.sinf]]}
      />
      <AttendanceCard data={m.davomat} students={m.oquvchi} hisobot={false} />
      <ClassRanking data={m.davomat} />
      <Card>
        <CardContent className="space-y-3 p-4">
          <h2 className="font-semibold">Joylashuvi</h2>
          {m.lat !== null && m.lng !== null ? <><Xarita nom={`${m.nom} xaritada`} balandlik={240} belgilar={[{ id: m.id, lat: m.lat, lng: m.lng, matn: m.nom }]} /><XaritadaOchish joy={{ lat: m.lat, lng: m.lng }} /></>
            : <p className="text-sm text-muted-foreground">Maktab joyi hali belgilanmagan. Uni direktor yoki admin belgilaydi.</p>}
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4">
          <h2 className="font-semibold">Sinflar</h2>
          {sinflar.length ? (
            <table className="mt-2 w-full text-sm">
              <thead><tr className="text-left text-muted-foreground">
                <th className="py-2 pr-2 font-normal">Sinf va rahbari</th><th className="px-2 text-right font-normal">O'quvchi</th><th className="pl-2 text-right font-normal">O'rtacha baho</th>
              </tr></thead>
              <tbody>
                {sinflar.map((s) => (
                  <tr key={s.nom} className="border-t">
                    <td className="py-2.5 pr-2"><b className="block text-base">{s.nom}</b><span className={`break-words ${s.rahbar ? "text-muted-foreground" : "text-amber-700 dark:text-amber-300"}`}>{s.rahbar ?? "Rahbari yo'q"}</span></td>
                    <td className="px-2 text-right text-base font-semibold tabular-nums">{son(s.oquvchi)}</td>
                    <td className="pl-2 text-right text-base font-semibold tabular-nums">{s.ortacha?.toFixed(1) ?? "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="py-6 text-center text-sm text-muted-foreground">Sinflar hali kiritilmagan</p>}
          {sinflar.length > 0 && <p className="mt-3 text-xs text-muted-foreground">O'rtacha baho oxirgi 30 kun bo'yicha.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
