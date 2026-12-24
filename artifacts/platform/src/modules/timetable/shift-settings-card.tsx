// Smena vaqtlari (ikki smenali maktab). Tahrirlash: admin va direktor; davomat va jadval shu vaqtga qaraydi.
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Clock, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { shiftTime, useSchoolShifts, type SchoolShifts } from "@/lib/use-school-shifts";

type Times = { start: string; end: string };
const EMPTY: Times = { start: "", end: "" };

export function ShiftSettingsCard() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: shifts } = useSchoolShifts();
  const [form, setForm] = useState({ first: EMPTY, second: EMPTY });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!shifts?.second) return;
    const { first, second } = shifts;
    setForm({ first: { start: first.start, end: first.end ?? "" }, second: { start: second.start, end: second.end ?? "" } });
  }, [shifts]);

  if (!shifts?.second) return null;
  const canEdit = ["admin", "director"].includes(user?.role ?? "");

  const save = async () => {
    setSaving(true);
    try {
      const saved = await api<SchoolShifts>("/maktab-smena", { method: "PUT", body: JSON.stringify(form) });
      qc.setQueryData(["maktab-smena"], saved);
      toast({ title: "Smena vaqtlari saqlandi" });
    } catch (e) {
      toast({ variant: "destructive", title: "Saqlab bo'lmadi", description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base"><Clock className="h-5 w-5 text-primary" /> Smena vaqtlari</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {([["first", "1-smena"], ["second", "2-smena"]] as const).map(([k, title]) => canEdit ? (
          <fieldset key={k} className="space-y-1.5">
            <legend className="text-sm font-semibold">{title}</legend>
            <div className="grid grid-cols-2 gap-3">
              {([["start", "Boshlanishi"], ["end", "Tugashi"]] as const).map(([f, label]) => (
                <label key={f} className="min-w-0 space-y-1 text-sm text-muted-foreground">
                  {label}
                  <Input type="time" className="px-2 text-foreground" value={form[k][f]}
                    onChange={(e) => setForm((v) => ({ ...v, [k]: { ...v[k], [f]: e.target.value } }))} />
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <p key={k} className="text-sm">{title}: <b className="tabular-nums">{shiftTime(shifts[k]!)}</b></p>
        ))}
        <p className="text-sm text-muted-foreground">
          Boshlanishidan keyin kelgan kechikkan, tugashidan oldin ketgan erta ketgan hisoblanadi.
          {canEdit ? " 2-smena tugashini dars jadvaliga qarab belgilang, hozircha bo'sh qoldirish ham mumkin." : " Vaqtni direktor o'zgartiradi."}
        </p>
        {canEdit && (
          <Button className="w-full sm:w-auto" onClick={() => void save()} disabled={saving || !form.first.start || !form.second.start}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />} Smena vaqtini saqlash
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
