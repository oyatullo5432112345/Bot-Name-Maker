// Direktor bosh sahifasi: o'z maktabining kuzatuv kameralariga kirish. Kamera dasturi o'rnatilmagan maktabda chiqmaydi.
import { Cctv, ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { useKameralar } from "./kuzatuv-types";

export function MaktabKameralari() {
  const { data } = useKameralar("meniki", 60_000);
  if (!data?.kameralar) return null;
  const ulangan = data.kameralar.filter((k) => k.ulangan).length;
  return (
    <Link href={`/kuzatuv/${data.id}`} className="flex min-h-16 items-center gap-3 rounded-2xl border bg-card px-4 py-3 transition-colors hover:border-primary/50">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary"><Cctv className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1"><b className="block font-semibold">Kuzatuv kameralari</b>
        <span className="block text-sm text-muted-foreground">{ulangan ? `${ulangan} ta kamera ulangan` : "Hozir ulanmagan"}</span></span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
    </Link>
  );
}
