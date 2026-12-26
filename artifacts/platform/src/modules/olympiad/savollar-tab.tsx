// Olimpiada va nazorat uchun qog'oz varaqa: savollar tanlanadi, chop etiladi, javoblar alohida betda
import { useOrqaga } from "@/lib/orqaga";
import { useEffect, useState } from "react";
import { ChevronLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PrintSheet } from "@/modules/auth/print-sheet";
import { SavolTanlash, TekshirishKerak, type BankSavol } from "@/modules/savollar/savol-tanlash";

const harf = (i: number) => "ABCD"[i] ?? "";

export default function SavollarTab() {
  const [savollar, setSavollar] = useState<BankSavol[]>([]);
  const [nom, setNom] = useState("Matematika olimpiadasi");
  useOrqaga(savollar.length ? () => setSavollar([]) : null);
  useEffect(() => { if (savollar.length) window.scrollTo({ top: 0 }); }, [savollar]);

  if (!savollar.length) return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold">Savollar varaqasi</h2>
        <p className="text-muted-foreground">Savollarni tanlang, tayyor varaqani chop eting. Javoblar alohida betda chiqadi.</p>
      </div>
      <SavolTanlash boshTur="olimpiada" tugma="Varaqa tuzish" bajar={(s) => { setSavollar(s); if (s.every((x) => x.fan === s[0]!.fan)) setNom(`${s[0]!.fan} olimpiadasi`); }} />
    </div>
  );

  const shubhali = savollar.filter((s) => s.holat !== "tekshirilgan").length;
  return (
    <div className="space-y-4">
      <button type="button" onClick={() => setSavollar([])} className="orqaga-havola -ml-1 inline-flex min-h-11 cursor-pointer items-center gap-1 pr-3 text-sm font-medium text-primary"><ChevronLeft className="h-5 w-5" /> Qayta tanlash</button>
      <div className="space-y-1.5">
        <Label htmlFor="varaqa-nomi">Varaqa nomi</Label>
        <Input id="varaqa-nomi" value={nom} onChange={(e) => setNom(e.target.value)} className="h-11" />
      </div>
      <Button className="h-12 w-full text-base" onClick={() => window.print()}><Printer className="h-5 w-5" /> Chop etish</Button>
      {shubhali > 0 && <p className="rounded-2xl bg-amber-500/15 p-3 text-amber-900 dark:text-amber-200">{shubhali} ta savolning javobi hali tekshirilmagan. Chop etishdan oldin o'qituvchi ko'rib chiqsin.</p>}
      <ol className="space-y-3">
        {savollar.map((s, i) => (
          <li key={s.id} className="rounded-2xl border bg-card p-4">
            <p className="font-medium leading-snug">{i + 1}. {s.savol}</p>
            <ul className="mt-2 grid gap-1 sm:grid-cols-2">{s.variantlar.map((v, j) => <li key={v} className={j === s.togri ? "font-semibold text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}>{harf(j)}) {v}</li>)}</ul>
            {s.izoh && <p className="mt-2 text-sm text-muted-foreground">{s.izoh}</p>}
            {s.holat !== "tekshirilgan" && <p className="mt-2"><TekshirishKerak /></p>}
          </li>
        ))}
      </ol>
      <PrintSheet>
        <h1 style={{ fontSize: 20, fontWeight: 700, textAlign: "center" }}>{nom}</h1>
        <p style={{ margin: "14px 0", fontSize: 14 }}>F.I.Sh.: ______________________________ &nbsp; Sinf: ________ &nbsp; Sana: ____________</p>
        {savollar.map((s, i) => (
          <div key={s.id} style={{ breakInside: "avoid", marginBottom: 14, fontSize: 14 }}>
            <p style={{ fontWeight: 600 }}>{i + 1}. {s.savol}</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2px 16px", marginTop: 4 }}>{s.variantlar.map((v, j) => <span key={v}>{harf(j)}) {v}</span>)}</div>
          </div>
        ))}
        <div style={{ breakBefore: "page", fontSize: 14 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 10 }}>Javoblar (o'qituvchi uchun): {nom}</h2>
          {savollar.map((s, i) => <p key={s.id} style={{ marginBottom: 5, breakInside: "avoid" }}><b>{i + 1}. {harf(s.togri)}</b>, {s.variantlar[s.togri]}. {s.izoh}{s.holat !== "tekshirilgan" && " (tekshirish kerak)"}</p>)}
        </div>
      </PrintSheet>
    </div>
  );
}
