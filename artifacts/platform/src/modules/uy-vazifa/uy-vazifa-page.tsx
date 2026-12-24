import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { useAuth } from "@/lib/use-auth";
import { OquvchiVazifalar } from "./oquvchi-vazifalar";
import { UstozVazifalar } from "./ustoz-vazifalar";

export default function UyVazifaSahifa() {
  const { user } = useAuth();
  const oquvchi = user?.role === "student";
  const rahbariyat = ["admin", "director", "zam_direktor", "zavuch"].includes(user?.role ?? "");
  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-12">
      <BolimSarlavha rasm="baho" nom="Uy vazifasi" izoh={oquvchi ? "Bajarganingizni belgilab boring" : rahbariyat ? "Maktabda berilgan vazifalar" : "Siz bergan vazifalar"} />
      {oquvchi ? <OquvchiVazifalar /> : <UstozVazifalar rahbariyat={rahbariyat} />}
    </div>
  );
}
