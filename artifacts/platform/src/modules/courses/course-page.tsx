// Onlayn kurs: roli bo'yicha modullar. Hamma modul tugagach bitta sertifikat beriladi.
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { BarChart3, PlayCircle } from "lucide-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { CLASS_HEADS } from "./modul-hisobot";
import { ModullarRoyxat, useModullar } from "./modullar-royxat";
import { useYozuv } from "./yozuv";

export default function KursPage() {
  const { user } = useAuth();
  const { data } = useModullar();
  const [videoBor, setVideoBor] = useState(false);
  const { yozuv, almashtir, tr } = useYozuv();
  const rol = user?.role ?? "";

  useEffect(() => {
    api<Record<string, string>>("/settings/role-videos").then((v) => setVideoBor(Object.values(v).some(Boolean))).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <BolimSarlavha rasm="kurs" nom={tr(data?.kurs_nomi ?? "Onlayn kurs")} izoh={tr("Videoni ko'ring, mashq qiling, sertifikat oling")} />
      <div className="flex flex-wrap gap-2">
        {videoBor && (
          <Button asChild variant="outline" className="h-11">
            <Link href="/qollanmalar"><PlayCircle className="mr-2 h-4 w-4" />{tr("Videolar")}</Link>
          </Button>
        )}
        {["admin", "director", "zam_direktor", "zavuch", ...CLASS_HEADS].includes(rol) && (
          <Button asChild variant="outline" className="h-11">
            <Link href="/kurs/hisobot"><BarChart3 className="mr-2 h-4 w-4" />{tr(CLASS_HEADS.includes(rol) ? "Sinfim natijalari" : "Kim tugatgan?")}</Link>
          </Button>
        )}
        <Button variant="outline" className="h-11" onClick={almashtir}>{yozuv === "lat" ? "Кирилл" : "Lotin"}</Button>
      </div>
      <ModullarRoyxat tr={tr} />
    </div>
  );
}
