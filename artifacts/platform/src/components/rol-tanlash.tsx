// Bosh admin uchun rollar: bittasi bosilsa, platforma shu rolning namuna profili bilan ochiladi
import { useState } from "react";
import { BookOpen, BriefcaseBusiness, ClipboardList, GraduationCap, HeartHandshake, Landmark, Loader2, Presentation, School, Shapes, Trophy, UsersRound, type LucideIcon } from "lucide-react";
import { namunaRol, rolniOch } from "@/lib/korish";

const YASHIL = "from-emerald-500 to-emerald-700", KOK = "from-blue-500 to-blue-700", SARIQ = "from-amber-500 to-orange-600", QIZIL = "from-rose-500 to-rose-700";
export const ROLLAR: { rol: string; nom: string; Belgi: LucideIcon; rang: string }[] = [
  { rol: "student", nom: "O'quvchi", Belgi: GraduationCap, rang: YASHIL },
  { rol: "ota_ona", nom: "Ota-ona", Belgi: HeartHandshake, rang: YASHIL },
  { rol: "teacher", nom: "Fan o'qituvchisi", Belgi: Presentation, rang: KOK },
  { rol: "sinf_rahbari", nom: "Sinf rahbari", Belgi: UsersRound, rang: KOK },
  { rol: "boshlangich_oqituvchi", nom: "Boshlang'ich o'qituvchi", Belgi: Shapes, rang: KOK },
  { rol: "kutubxonachi", nom: "Kutubxonachi", Belgi: BookOpen, rang: KOK },
  { rol: "zavuch", nom: "O'quv ishlari mudiri", Belgi: ClipboardList, rang: SARIQ },
  { rol: "zam_direktor", nom: "MMTB", Belgi: BriefcaseBusiness, rang: SARIQ },
  { rol: "director", nom: "Direktor", Belgi: School, rang: SARIQ },
  { rol: "mudir", nom: "Olimpiada mudiri", Belgi: Trophy, rang: QIZIL },
  { rol: "tuman_rahbari", nom: "Tuman rahbari", Belgi: Landmark, rang: QIZIL },
];

export function RolTanlash() {
  const [band, setBand] = useState("");
  const och = async (rol: string) => { setBand(rol); await rolniOch(rol); setBand(""); };
  const hozir = namunaRol();

  return (
    <div className="grid grid-cols-2 gap-2 min-[560px]:grid-cols-3">
      {ROLLAR.map(({ rol, nom, Belgi, rang }) => (
        <button key={rol} type="button" disabled={!!band} aria-pressed={hozir === rol} onClick={() => void och(rol)}
          className={`flex min-h-14 min-w-0 items-center gap-2 rounded-2xl border px-2 py-2 text-left text-sm font-semibold leading-tight transition active:scale-[.97] ${hozir === rol ? "border-primary bg-primary/10" : "bg-card hover:bg-accent"}`}>
          <span className={`grid h-8 w-8 shrink-0 min-[400px]:h-9 min-[400px]:w-9 place-items-center rounded-xl bg-gradient-to-br text-white shadow-[inset_0_1px_0_rgba(255,255,255,.3),0_2px_5px_rgba(0,0,0,.25)] ${rang}`}>
            {band === rol ? <Loader2 className="h-5 w-5 animate-spin" /> : <Belgi className="h-5 w-5" />}
          </span>
          <span className="min-w-0 break-words">{nom}</span>
        </button>
      ))}
    </div>
  );
}
