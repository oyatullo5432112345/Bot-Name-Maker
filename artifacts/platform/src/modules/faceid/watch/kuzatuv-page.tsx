// Tuman rahbari uchun "Kuzatuv" sahifasi (admin uchun u Maktablar bo'limida)
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { KuzatuvMaktablari } from "./kuzatuv-maktablari";

export default function KuzatuvPage() {
  return (
    <div className="space-y-4 pb-8">
      <BolimSarlavha rasm="maktablar" nom="Kuzatuv kameralari" izoh="Maktabni tanlang" />
      <KuzatuvMaktablari />
    </div>
  );
}
