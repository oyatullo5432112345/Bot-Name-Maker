// Direktor bosh sahifasi: o'z maktabining Face ID qurilmalari va kuzatuv kameralariga kirish. Na kamera, na Face ID qurilmasi bor maktabda chiqmaydi.
import { Cctv, ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { hammaOynalar, useKameralar } from "./kuzatuv-types";

export function MaktabKameralari() {
  const { data } = useKameralar("meniki", 60_000);
  const oynalar = hammaOynalar(data);
  if (!data || !oynalar.length) return null;
  const ulangan = oynalar.filter((k) => k.ulangan);
  const yuz = ulangan.filter((k) => k.faceid).length, kam = ulangan.length - yuz;
  return (
    <Link href={`/kuzatuv/${data.id}`} className="flex min-h-16 items-center gap-3 rounded-2xl border bg-card px-4 py-3 transition-colors hover:border-primary/50">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary"><Cctv className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1"><b className="block font-semibold">Kuzatuv</b>
        <span className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">{!ulangan.length && "Hozir ulanmagan"}{yuz > 0 && <span>{`${yuz} ta Face ID ulangan`}</span>}{kam > 0 && <span>{`${kam} ta kamera ulangan`}</span>}</span></span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
    </Link>
  );
}
