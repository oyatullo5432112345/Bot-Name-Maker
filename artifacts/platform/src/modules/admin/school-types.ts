import { toast } from "@/hooks/use-toast";

export interface School {
  id: number; nom: string; tuman: string; manzil: string; direktor: string;
  is_active: boolean; ikki_smena?: boolean; turniket_bor?: boolean; planshet_bor?: boolean; tatil?: boolean;
  counts: { oquvchi: number; xodim: number; sinf: number };
  sub?: { pro_until: string | null; active: boolean; days_left: number | null; warn: boolean };
}

export const showError = (e: unknown) =>
  toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
export const post = (body?: unknown): RequestInit => ({ method: "POST", ...(body ? { body: JSON.stringify(body) } : {}) });
export const son = (n: number) => n.toLocaleString("ru-RU");
