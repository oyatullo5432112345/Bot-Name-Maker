// Reyting: o'quvchilar (sinf, maktab, tuman), maktablar va har maktab ichida sinflar. Yonida Yangi yil sovg'alari.
// Qaysi ro'yxat ochiqligi manzilda turadi, shuning uchun telefonning "orqaga" tugmasi ham ishlaydi.
import { ArrowLeft, Building2, Gift, Trophy, type LucideIcon } from "lucide-react";
import { Link, useLocation, useSearch } from "wouter";
import { useAuth } from "@/lib/use-auth";
import { tokendagiMaktab } from "@/lib/view-school";
import { NewYearGift } from "./new-year-gift";
import { QorboboSovgalari } from "./qorbobo-sovgalari";
import { Chiplar } from "./reyting-qismlari";
import { MaktablarReytingi, SinflarReytingi } from "./maktablar-reytingi";
import { OquvchilarReytingi } from "./oquvchilar-reytingi";

const BOLIMLAR: [id: string, nom: string, belgi: LucideIcon][] = [["oquvchilar", "O'quvchilar", Trophy], ["maktablar", "Maktablar", Building2], ["sovgalar", "Sovg'alar", Gift]];

export default function ReytingPage() {
  const { user } = useAuth();
  const [, otish] = useLocation();
  const p = new URLSearchParams(useSearch());
  const bolim = BOLIMLAR.some(([id]) => id === p.get("tab")) ? p.get("tab")! : "oquvchilar";
  const oquvchi = user?.role === "student";
  const maktabim = tokendagiMaktab(); // bosh adminda null: u hamma maktabni ko'radi
  const maktab = Number(p.get("maktab")) || null, sinf = p.get("sinf");

  // O'quvchilar ro'yxati qayerniki: sinf ochilgan bo'lsa o'sha, aks holda tanlangan doira
  const sinfim = user?.class_name || null;
  const doiralar = [...(sinfim && maktabim ? [["sinf", "Sinfim"] as const] : []), ...(maktabim ? [["maktab", "Maktabim"] as const] : []), ["tuman", "Tuman"] as const];
  const doira = doiralar.find(([id]) => id === p.get("doira"))?.[0] ?? (maktabim ? "maktab" : "tuman");
  const savol = doira === "tuman" ? "" : `?maktab=${maktabim}${doira === "sinf" ? `&sinf=${encodeURIComponent(sinfim!)}` : ""}`;

  return (
    <div className="relative z-10 mx-auto max-w-2xl space-y-4 pb-12 text-white">
      <Link href="/intellektual" className="orqaga-havola inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-white">
        <ArrowLeft className="h-4 w-4" /> O'yinlarga qaytish
      </Link>

      <nav aria-label="Reyting bo'limlari" className="grid grid-cols-3 gap-1 rounded-2xl border border-white/10 bg-[#0d1834]/90 p-1.5">
        {BOLIMLAR.map(([id, nom, Belgi]) => (
          <Link key={id} href={`/reyting?tab=${id}`} aria-current={bolim === id ? "page" : undefined}
            className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[13px] font-bold transition-colors sm:flex-row sm:gap-2 sm:text-sm ${bolim === id ? "bg-amber-400 text-slate-950" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}>
            <Belgi className="h-4 w-4 shrink-0" />{nom}
          </Link>
        ))}
      </nav>

      {bolim === "sovgalar" ? <><QorboboSovgalari /><NewYearGift /></>
        : bolim === "maktablar" ? (
          maktab && sinf ? <OquvchilarReytingi nom={`${sinf} sinf`} izoh="Sinf o'quvchilari tangasi bo'yicha" savol={`?maktab=${maktab}&sinf=${encodeURIComponent(sinf)}`} orqaga={`/reyting?tab=maktablar&maktab=${maktab}`} />
            : maktab ? <SinflarReytingi id={maktab} sinfim={maktab === maktabim ? sinfim : null} ochiladi={maktabim === null || maktab === maktabim} />
            : <MaktablarReytingi maktabim={maktabim} />
        ) : (
          <OquvchilarReytingi
            nom={doira === "sinf" ? `${sinfim} sinf reytingi` : doira === "maktab" ? "Maktab reytingi" : "Tuman reytingi"}
            izoh={doira === "sinf" ? "Faqat sinfdoshlar" : doira === "maktab" ? "Faqat shu maktab o'quvchilari, eng yaxshi 50 ta" : "Hamma maktab o'quvchilari, eng yaxshi 50 ta"}
            savol={savol} maktabKorinsin={doira === "tuman"} meniki={oquvchi}
            tepa={doiralar.length > 1 && <Chiplar nom="Qayerdagi o'quvchilar" qiymat={doira} variantlar={doiralar} tanla={(d) => otish(`/reyting?doira=${d}`, { replace: true })} />}
          />
        )}
    </div>
  );
}
