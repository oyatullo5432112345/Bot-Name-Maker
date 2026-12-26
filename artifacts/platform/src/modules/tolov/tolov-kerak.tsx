// To'lov muddati tugagan yoki tugayotgan o'quvchiga ko'rinadigan xabarlar
import { CreditCard } from "lucide-react";
import { Link } from "wouter";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { Button } from "@/components/ui/button";
import { kun } from "./shared";

export function TolovKerak() {
  return (
    <section className="mx-auto max-w-md space-y-4 rounded-3xl border bg-card p-6 text-center">
      <img src={bolimRasmi("qulf")} alt="" width={96} height={96} className="mx-auto h-24 w-24 object-contain" />
      <h1 className="text-2xl font-extrabold tracking-tight">To'lov muddati tugadi</h1>
      <p className="text-muted-foreground">To'lovdan keyin hammasi darrov ochiladi. Baho, tanga va natijalaring saqlanib turibdi.</p>
      <Button asChild className="h-12 w-full text-base"><Link href="/tolov"><CreditCard className="h-5 w-5" /> To'lash</Link></Button>
      <Button asChild variant="outline" className="h-12 w-full text-base"><Link href="/tanga?bolim=dokon">Tangani Pro ga almashtirish</Link></Button>
      <p className="text-sm text-muted-foreground">Monitoring testlari, e'lonlar va davomat to'lovsiz ham ishlaydi.</p>
    </section>
  );
}

export const MuddatYaqin = ({ gacha }: { gacha: string }) => (
  <Link href="/tolov" className="mb-4 flex min-h-12 items-center justify-between gap-3 rounded-2xl border border-amber-500/50 bg-amber-500/15 px-4 py-3 font-semibold">
    <span>{kun(gacha)} gacha ochiq</span><span className="shrink-0 text-primary">To'lash</span>
  </Link>
);
