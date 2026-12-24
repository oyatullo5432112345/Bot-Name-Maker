// Bir lavozimdagi bir nechta xodimni birdaniga qo'shish
import { useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { getListStaffQueryKey } from "@workspace/api-client-react";
import { Eslatma, FormaKarta, FormaSahifa, KopTanlov, Natija, Saqlash, Tanlov, ismlar } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { COMMON_SUBJECTS, ROLE_LABELS, SELF_SIGNUP_ROLES, TEACHING_ROLES } from "./staff-common";
import { StaffCredentials, type Credentials } from "./staff-credentials";

const ROLES = ["teacher", "sinf_rahbari", "boshlangich_oqituvchi", "director", "zavuch", "zam_direktor", "kutubxonachi"].map((r) => [r, ROLE_LABELS[r]!] as const);

interface BulkResult { created: Credentials[]; errors: { full_name: string; error: string }[] }

export default function BulkNewStaff() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [role, setRole] = useState("teacher");
  const [canTeach, setCanTeach] = useState(false);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [namesText, setNamesText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BulkResult | null>(null);
  const names = ismlar(namesText);
  const isTeacher = TEACHING_ROLES.includes(role);

  const submit = async () => {
    setLoading(true);
    try {
      const data = await api<BulkResult>("/staff/bulk", {
        method: "POST",
        body: JSON.stringify({ staff: names.map((full_name) => ({ full_name, role, subjects, can_teach: isTeacher || canTeach })) }),
      });
      setResult(data);
      if (data.created.length) queryClient.invalidateQueries({ queryKey: getListStaffQueryKey() });
    } catch (e) {
      toast({ variant: "destructive", title: "Qo'shib bo'lmadi", description: (e as Error).message });
    }
    setLoading(false);
  };

  return (
    <FormaSahifa rasm="xodim" nom="Bir nechta xodim" izoh={!result && "Bitta lavozimdagilarni birdaniga qo'shish"} orqaga={{ href: "/staff", nom: "Xodimlar" }}>
      {result ? (
        <>
          <Natija soni={result.created.length} kim="xodim" xatolar={result.errors}>
            {result.created.length > 0 && <StaffCredentials items={result.created} />}
          </Natija>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button variant="outline" className="h-12" onClick={() => { setResult(null); setNamesText(""); }}>Yana qo'shish</Button>
            <Button variant="outline" className="h-12" onClick={() => setLocation("/staff")}>Xodimlar ro'yxati</Button>
          </div>
        </>
      ) : (
        <FormaKarta>
          <div className="space-y-2">
            <Label>Lavozimi</Label>
            <Tanlov nom="Lavozimi" qiymat={role} tanla={(r) => { setRole(r); setCanTeach(false); setSubjects([]); }} variantlar={ROLES} />
          </div>
          {!isTeacher && role !== "kutubxonachi" && (
            <label className="flex min-h-11 items-center justify-between gap-3">
              <span className="text-sm font-medium">Dars ham o'tadi</span>
              <Switch checked={canTeach} onCheckedChange={(on) => { setCanTeach(on); if (!on) setSubjects([]); }} />
            </label>
          )}
          {canTeach && (
            <div className="space-y-2">
              <Label>O'qitadigan fanlari (ixtiyoriy)</Label>
              <KopTanlov nom="Fanlar" variantlar={COMMON_SUBJECTS} tanlangan={subjects} ozgartir={setSubjects} yangi="Boshqa fan nomi" />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="names">Xodimlar, har qatorda bittadan</Label>
            <Textarea id="names" rows={7} className="text-base" placeholder={"Aliyeva Malika Anvarovna\nKarimov Bobur Karimovich"} value={namesText} onChange={(e) => setNamesText(e.target.value)} />
          </div>
          <Eslatma>
            {SELF_SIGNUP_ROLES.includes(role)
              ? "Har biriga 5 xonali Kirish ID beriladi. Parolni o'zi \"Ro'yxatdan o'tish\"da yaratadi."
              : "Har biriga 5 xonali Kirish ID va parol beriladi. Ular keyingi oynada bir marta ko'rinadi."}
          </Eslatma>
          <Saqlash band={loading} disabled={!names.length} onClick={() => void submit()}>{names.length ? `${names.length} ta xodimni qo'shish` : "Ismlarni yozing"}</Saqlash>
        </FormaKarta>
      )}
    </FormaSahifa>
  );
}
