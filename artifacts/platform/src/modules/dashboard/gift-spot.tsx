// Yangi yil sovg'asi bosh sahifada: 31-dekabrda eng yuqorida ochiladi, dekabrning boshqa kunlarida yopiq turadi
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Gift as GiftIcon } from "lucide-react";
import { Link } from "wouter";
import { api } from "@/lib/face";
import { uzToday } from "@/lib/uz-date";
import { StudentGift, type Gift } from "@/modules/rating/new-year-gift";

/** place — bosh sahifadagi ikki joy: kun kelganda tepadagisi, qolganda pastdagisi ko'rinadi */
export function GiftSpot({ place }: { place: "top" | "below" }) {
  const { data: gift } = useQuery<Gift>({ queryKey: ["tanga-gift"], queryFn: () => api("/tanga/gift"), refetchInterval: 5 * 60_000 });
  if (!gift) return null;
  if (gift.open) return place === "top" ? <StudentGift /> : null;
  if (place === "top" || uzToday().slice(0, 7) !== gift.opens_at.slice(0, 7)) return null;
  return (
    <Link href="/reyting?tab=sovgalar" className="flex items-center gap-3 rounded-2xl border border-amber-300/30 bg-[#0d1834]/80 px-4 py-3 text-white">
      <GiftIcon className="h-5 w-5 shrink-0 text-amber-300" />
      <span className="flex-1 text-sm font-semibold">Sovg'a 31-dekabrda ochiladi</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
    </Link>
  );
}
