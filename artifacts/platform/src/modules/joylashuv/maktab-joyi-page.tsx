// Direktor sahifasi: o'z maktabining joylashuvi
import { FormaKarta, FormaSahifa } from "@/components/forma";
import { tokendagiMaktab } from "@/lib/view-school";
import { MaktabJoyi } from "./maktab-joyi";

export default function MaktabJoyiPage() {
  const id = tokendagiMaktab();
  return (
    <FormaSahifa rasm="maktablar" nom="Maktab joylashuvi" izoh="Maktab va qurilmalar xaritada" orqaga={{ href: "/faceid", nom: "Face ID" }}>
      <FormaKarta>{id ? <MaktabJoyi id={id} /> : <p className="py-6 text-center text-muted-foreground">Avval maktabni tanlang.</p>}</FormaKarta>
    </FormaSahifa>
  );
}
