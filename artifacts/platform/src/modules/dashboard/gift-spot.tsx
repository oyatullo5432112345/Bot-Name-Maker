// Yangi yil sovg'asi bosh sahifada: 31-dekabrda eng yuqorida ochiladi, dekabrning boshqa kunlarida yopiq turadi
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/face";
import { uzToday } from "@/lib/uz-date";
import { StudentGift, type Gift } from "@/modules/rating/new-year-gift";
import { Yolak } from "./yolak";

/** place — bosh sahifadagi ikki joy: kun kelganda tepadagisi, qolganda pastdagisi ko'rinadi */
export function GiftSpot({ place }: { place: "top" | "below" }) {
  const { data: gift } = useQuery<Gift>({ queryKey: ["tanga-gift"], queryFn: () => api("/tanga/gift"), refetchInterval: 5 * 60_000 });
  if (!gift) return null;
  if (gift.open) return place === "top" ? <StudentGift /> : null;
  if (place === "top" || uzToday().slice(0, 7) !== gift.opens_at.slice(0, 7)) return null;
  return (
    <Yolak href="/reyting?tab=sovgalar" rang="yashil" nom="Bayram sovg'asi" izoh="31-dekabrda ochiladi"
      rasm={<img src={`${import.meta.env.BASE_URL}imagine/qish/sovga2.webp`} alt="" className="h-16 w-16 object-contain drop-shadow-lg" />} />
  );
}
