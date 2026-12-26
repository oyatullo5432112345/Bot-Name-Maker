// Direktor bosh sahifasi: o'z maktabining kuzatuv kameralari. Kamera dasturi o'rnatilmagan maktabda chiqmaydi.
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/lib/face";
import { JonliQator, type JonliMaktab } from "./jonli-qator";

export function MaktabKameralari() {
  const { data } = useQuery<{ maktab: (JonliMaktab & { nom: string }) | null }>({
    queryKey: ["kuzatuv-kameralar"], queryFn: () => api("/kuzatuv/kameralar"), retry: false,
    refetchInterval: (q) => (q.state.data?.maktab ? 10_000 : false),
  });
  if (!data?.maktab) return null;
  return (
    <Card>
      <CardContent className="p-4">
        <JonliQator school={data.maktab} kiosklar={data.maktab.kiosklar} yoq="Kameralar ulanmagan. Maktabdagi kompyuter yoniqligini va internetini tekshiring" />
      </CardContent>
    </Card>
  );
}
