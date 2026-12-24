import { Eslatma } from "@/components/forma";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { uzSana } from "@/lib/uz-date";
import { useAuth } from "@/lib/use-auth";

const NARX = [["Bir yil", "5 000 so'm"], ["Bir chorak", "2 000 so'm"]] as const;

export default function ProPage() {
  const { user } = useAuth();
  const muddat = user?.pro_expires_at ? new Date(user.pro_expires_at) : null;
  const faol = !!muddat && muddat.getTime() > Date.now();

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-12">
      <BolimSarlavha rasm="tanga" nom="Pro versiya" izoh={faol ? "Sizda Pro faol" : "Hozir sizda oddiy versiya"} />
      {faol && <p className="rounded-2xl border bg-card p-4 font-semibold">Pro muddati: {uzSana(muddat.toISOString().slice(0, 10))}gacha</p>}
      <Eslatma>Hozircha hamma o'yin va bo'limlar bepul, Pro'siz ham ochiq. Pro uchun alohida imkoniyatlar keyin qo'shiladi.</Eslatma>
      {!faol && (
        <section className="rounded-2xl border bg-card p-4">
          <h2 className="font-semibold">Narxi</h2>
          <dl className="mt-2 divide-y">
            {NARX.map(([m, n]) => <div key={m} className="flex items-baseline justify-between py-3"><dt className="text-muted-foreground">{m}</dt><dd className="text-xl font-bold">{n}</dd></div>)}
          </dl>
          <p className="border-t pt-3 text-sm text-muted-foreground">Pro olish uchun maktab administratsiyasiga ayting.</p>
        </section>
      )}
    </div>
  );
}
