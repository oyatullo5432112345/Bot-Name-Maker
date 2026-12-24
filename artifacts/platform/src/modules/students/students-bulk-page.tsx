// Bitta sinfga birdaniga ko'p o'quvchi qo'shish
import { useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { getListStudentsQueryKey } from "@workspace/api-client-react";
import { Eslatma, FormaKarta, FormaSahifa, Natija, Saqlash, ismlar } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { ClassPick } from "./class-pick";
import { StudentIdsList } from "./student-ids-list";

interface BulkResult {
  created: { full_name: string; login_id: string; class_name: string }[];
  errors: { full_name: string; error: string }[];
}

export default function BulkNewStudents() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [namesText, setNamesText] = useState("");
  const [className, setClassName] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BulkResult | null>(null);
  const names = ismlar(namesText);

  const submit = async () => {
    setLoading(true);
    try {
      const data = await api<BulkResult>("/students/bulk", {
        method: "POST",
        body: JSON.stringify({ students: names.map((full_name) => ({ full_name, class_name: className.trim() })) }),
      });
      setResult(data);
      if (data.created.length) queryClient.invalidateQueries({ queryKey: getListStudentsQueryKey({}) });
    } catch (e) {
      toast({ variant: "destructive", title: "Qo'shib bo'lmadi", description: (e as Error).message });
    }
    setLoading(false);
  };

  return (
    <FormaSahifa rasm="oquvchi" nom="Bir nechta o'quvchi" izoh={!result && "Bitta sinfga birdaniga qo'shish"} orqaga={{ href: "/students", nom: "O'quvchilar" }}>
      {result ? (
        <>
          <Natija soni={result.created.length} kim="o'quvchi" xatolar={result.errors}>
            {result.created.length > 0 && <StudentIdsList items={result.created} />}
          </Natija>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button className="h-12" onClick={() => { setResult(null); setNamesText(""); }}>Yana qo'shish</Button>
            <Button variant="outline" className="h-12" onClick={() => setLocation("/students")}>O'quvchilar ro'yxati</Button>
          </div>
        </>
      ) : (
        <FormaKarta>
          <div className="space-y-2"><Label htmlFor="sinf">Sinf</Label><ClassPick id="sinf" value={className} onChange={setClassName} /></div>
          <div className="space-y-2">
            <Label htmlFor="names">O'quvchilar, har qatorda bittadan</Label>
            <Textarea id="names" rows={9} className="text-base" placeholder={"Aliyev Abror Akmal o'g'li\nValiyeva Malika Anvar qizi"} value={namesText} onChange={(e) => setNamesText(e.target.value)} />
          </div>
          <Eslatma>Har bir o'quvchiga 4 xonali Kirish ID beriladi. O'quvchi saytga Face ID yoki shu ID bilan kiradi.</Eslatma>
          <Saqlash band={loading} disabled={!names.length || !className.trim()} onClick={() => void submit()}>
            {!className.trim() ? "Avval sinfni tanlang" : !names.length ? "Ismlarni yozing" : `${names.length} ta o'quvchini qo'shish`}
          </Saqlash>
        </FormaKarta>
      )}
    </FormaSahifa>
  );
}
