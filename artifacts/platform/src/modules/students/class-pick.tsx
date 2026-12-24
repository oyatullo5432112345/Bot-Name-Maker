// Sinfni maktabdagi ro'yxatdan tanlash. Sinflar hali ochilmagan maktabda qo'lda yoziladi.
import { getListClassesQueryKey, useListClasses } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function ClassPick({ id, value, onChange }: { id?: string; value: string; onChange: (v: string) => void }) {
  const { data, isLoading } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });
  const names = [...new Set((data ?? []).map((c) => c.name))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (!isLoading && !names.length) return <Input id={id} className="h-11" placeholder="Masalan: 10-A" value={value} onChange={(e) => onChange(e.target.value)} />;
  return (
    <Select value={value} onValueChange={onChange} disabled={isLoading}>
      <SelectTrigger id={id} className="h-11"><SelectValue placeholder={isLoading ? "Yuklanmoqda…" : "Sinfni tanlang"} /></SelectTrigger>
      <SelectContent>{names.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent>
    </Select>
  );
}
