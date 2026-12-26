// Bosh admin platformani istalgan rol ko'zi bilan ko'radi: haqiqiy odam emas, namuna profil ochiladi
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { RolTanlash } from "@/components/rol-tanlash";

export default function RolPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-12">
      <BolimSarlavha rasm="xodim" nom="Rol bo'yicha ko'rish" izoh="Rolni bosing, platforma uning ko'zi bilan ochiladi" />
      <RolTanlash />
    </div>
  );
}
