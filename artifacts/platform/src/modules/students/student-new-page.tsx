// Bitta o'quvchi qo'shish
import { useState } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useCreateStudent, getListStudentsQueryKey } from "@workspace/api-client-react";
import { FormaKarta, FormaSahifa, Natija, Saqlash } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { ClassPick } from "./class-pick";
import { StudentIdsList } from "./student-ids-list";

const studentSchema = z.object({
  full_name: z.string().trim().min(2, "F.I.O ni kiriting"),
  phone_number: z.string().min(5, "Telefon raqamni kiriting"),
  class_name: z.string().trim().min(1, "Sinfni tanlang"),
  birthday: z.string().optional(),
});
type StudentFormValues = z.infer<typeof studentSchema>;
const EMPTY: StudentFormValues = { full_name: "", phone_number: "+998", class_name: "", birthday: "" };

export default function NewStudent() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [created, setCreated] = useState<{ full_name: string; login_id: string; class_name: string } | null>(null);
  const createMutation = useCreateStudent();
  const form = useForm<StudentFormValues>({ resolver: zodResolver(studentSchema), defaultValues: EMPTY });

  const onSubmit = (data: StudentFormValues) => {
    createMutation.mutate({ data }, {
      onSuccess: (res) => {
        queryClient.invalidateQueries({ queryKey: getListStudentsQueryKey({}) });
        setCreated({ full_name: data.full_name, class_name: data.class_name, login_id: (res as unknown as { login_id?: string }).login_id ?? "—" });
        form.reset({ ...EMPTY, class_name: data.class_name }); // odatda bir sinfga ketma-ket qo'shiladi
      },
      onError: (err: unknown) => toast({
        variant: "destructive", title: "O'quvchini qo'shib bo'lmadi",
        description: (err as { data?: { error?: string } }).data?.error ?? "Qayta urinib ko'ring",
      }),
    });
  };

  return (
    <FormaSahifa rasm="oquvchi" nom="Yangi o'quvchi" izoh={!created && "Saqlangach, Kirish ID beriladi"} orqaga={{ href: "/students", nom: "O'quvchilar" }}>
      {created ? (
        <>
          <Natija soni={1} kim="o'quvchi" xatolar={[]}><StudentIdsList items={[created]} /></Natija>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button className="h-12" onClick={() => setCreated(null)}>Yana qo'shish</Button>
            <Button variant="outline" className="h-12" onClick={() => setLocation("/students")}>O'quvchilar ro'yxati</Button>
          </div>
        </>
      ) : (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <FormaKarta>
              <FormField control={form.control} name="full_name" render={({ field }) => (
                <FormItem><FormLabel>F.I.O</FormLabel><FormControl><Input className="h-11" autoComplete="off" placeholder="Aliyev Abror Akmal o'g'li" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField control={form.control} name="class_name" render={({ field }) => (
                  <FormItem><FormLabel htmlFor="sinf">Sinf</FormLabel><ClassPick id="sinf" value={field.value} onChange={field.onChange} /><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="phone_number" render={({ field }) => (
                  <FormItem><FormLabel>Telefon raqami</FormLabel><FormControl><Input className="h-11" type="tel" inputMode="tel" placeholder="+998901234567" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
              <FormField control={form.control} name="birthday" render={({ field }) => (
                <FormItem><FormLabel>Tug'ilgan sana (ixtiyoriy)</FormLabel><FormControl><Input className="h-11" type="date" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <Saqlash band={createMutation.isPending}>Qo'shish</Saqlash>
            </FormaKarta>
          </form>
        </Form>
      )}
    </FormaSahifa>
  );
}
