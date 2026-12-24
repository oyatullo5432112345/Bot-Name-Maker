// Bitta xodim qo'shish
import { useState } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useCreateStaff, getListStaffQueryKey, useListClasses, getListClassesQueryKey, StaffInputRole } from "@workspace/api-client-react";
import { Eslatma, FormaKarta, FormaSahifa, KopTanlov, Natija, Saqlash } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { COMMON_SUBJECTS, ROLE_LABELS, TEACHING_ROLES } from "./staff-common";
import { StaffCredentials, type Credentials } from "./staff-credentials";

const ROLES = [
  StaffInputRole.teacher, StaffInputRole.sinf_rahbari, StaffInputRole.boshlangich_oqituvchi, StaffInputRole.director,
  StaffInputRole.zavuch, StaffInputRole.zam_direktor, StaffInputRole.mudir, StaffInputRole.kutubxonachi,
] as const;
const MANAGERS: string[] = [StaffInputRole.director, StaffInputRole.zam_direktor, StaffInputRole.zavuch];

const staffSchema = z.object({
  full_name: z.string().trim().min(2, "F.I.O ni kiriting"),
  role: z.enum(ROLES, { required_error: "Lavozimni tanlang" }),
  class_id: z.string().nullable().optional(),
});
type StaffFormValues = z.infer<typeof staffSchema>;

export default function NewStaff() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [subjects, setSubjects] = useState<string[]>([]);
  const [canTeach, setCanTeach] = useState(false);
  const [created, setCreated] = useState<(Credentials & { id: string; teaches: boolean }) | null>(null);
  const createMutation = useCreateStaff();
  const queryClient = useQueryClient();
  const { data: classes } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });
  const form = useForm<StaffFormValues>({ resolver: zodResolver(staffSchema), defaultValues: { full_name: "", class_id: null } });

  const role = form.watch("role");
  const isTeacher = TEACHING_ROLES.includes(role);
  const isManager = MANAGERS.includes(role);
  const showSubjects = isTeacher || (isManager && canTeach);

  const onSubmit = (data: StaffFormValues) => {
    createMutation.mutate({
      data: {
        ...data,
        class_id: isTeacher ? (data.class_id || null) : null,
        can_teach: isTeacher || (isManager && canTeach),
        subjects: showSubjects ? subjects : [],
      },
    }, {
      onSuccess: (result: unknown) => {
        queryClient.invalidateQueries({ queryKey: getListStaffQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListClassesQueryKey() });
        setCreated({ ...(result as Credentials & { id: string }), teaches: showSubjects });
      },
      onError: (err: unknown) => toast({
        variant: "destructive", title: "Xodimni qo'shib bo'lmadi",
        description: (err as { data?: { error?: string } }).data?.error ?? "Qayta urinib ko'ring",
      }),
    });
  };

  const again = () => { form.reset(); setSubjects([]); setCanTeach(false); setCreated(null); };

  return (
    <FormaSahifa rasm="xodim" nom="Yangi xodim" izoh={!created && "Saqlangach, Kirish ID beriladi"} orqaga={{ href: "/staff", nom: "Xodimlar" }}>
      {created ? (
        <>
          <Natija soni={1} kim="xodim" xatolar={[]}><StaffCredentials items={[created]} /></Natija>
          {created.teaches && <Button className="h-12 w-full" onClick={() => setLocation(`/staff/${created.id}/subjects`)}>Fanlarni sinflarga biriktirish</Button>}
          <div className="grid gap-2 sm:grid-cols-2">
            <Button variant="outline" className="h-12" onClick={again}>Yana qo'shish</Button>
            <Button variant="outline" className="h-12" onClick={() => setLocation("/staff")}>Xodimlar ro'yxati</Button>
          </div>
        </>
      ) : (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <FormaKarta>
              <FormField control={form.control} name="full_name" render={({ field }) => (
                <FormItem><FormLabel>F.I.O</FormLabel><FormControl><Input className="h-11" autoComplete="off" placeholder="Aliyeva Malika Anvarovna" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="role" render={({ field }) => (
                <FormItem>
                  <FormLabel>Lavozimi</FormLabel>
                  <Select value={field.value ?? ""} onValueChange={(v) => { field.onChange(v); form.setValue("class_id", null); setSubjects([]); setCanTeach(false); }}>
                    <FormControl><SelectTrigger className="h-11"><SelectValue placeholder="Lavozimni tanlang" /></SelectTrigger></FormControl>
                    <SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>)}</SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />

              {isTeacher && (
                <FormField control={form.control} name="class_id" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{role === StaffInputRole.sinf_rahbari ? "Rahbarlik sinfi" : "Rahbar bo'ladigan sinfi (ixtiyoriy)"}</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ""}>
                      <FormControl><SelectTrigger className="h-11"><SelectValue placeholder="Sinfni tanlang" /></SelectTrigger></FormControl>
                      <SelectContent>{classes?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              )}

              {isManager && (
                <label className="flex min-h-11 items-center justify-between gap-3">
                  <span className="text-sm font-medium">Dars ham o'tadi</span>
                  <Switch checked={canTeach} onCheckedChange={(on) => { setCanTeach(on); if (!on) setSubjects([]); }} />
                </label>
              )}

              {showSubjects && (
                <div className="space-y-2">
                  <Label>O'qitadigan fanlari (keyin ham belgilash mumkin)</Label>
                  <KopTanlov nom="Fanlar" variantlar={COMMON_SUBJECTS} tanlangan={subjects} ozgartir={setSubjects} yangi="Boshqa fan nomi" />
                  <Eslatma>Qo'shilgach, har bir fanga sinflarni biriktirasiz.</Eslatma>
                </div>
              )}
              <Saqlash band={createMutation.isPending}>Qo'shish</Saqlash>
            </FormaKarta>
          </form>
        </Form>
      )}
    </FormaSahifa>
  );
}
