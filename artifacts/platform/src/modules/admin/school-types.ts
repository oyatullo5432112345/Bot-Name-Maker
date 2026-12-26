import { toast } from "@/hooks/use-toast";

export interface School {
  id: number; nom: string; tuman: string; manzil: string; direktor: string;
  is_active: boolean; ikki_smena?: boolean; turniket_bor?: boolean; planshet_bor?: boolean; tatil?: boolean; faceid_soni: number; kamera_soni: number; lat: number | null; lng: number | null;
  counts: { oquvchi: number; xodim: number; sinf: number };
}

export const showError = (e: unknown) =>
  toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
export const post = (body?: unknown): RequestInit => ({ method: "POST", ...(body ? { body: JSON.stringify(body) } : {}) });
export const son = (n: number) => n.toLocaleString("ru-RU");
