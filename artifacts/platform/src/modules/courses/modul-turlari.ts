export interface Sertifikat { kod: string; modul_id: string; modul_nom: string; kurs_rol: string; ball: number; jami: number; berilgan: string }
export interface ModulQisqa { id: string; nom: string; rasm: string; daqiqa: number; bosqich: number; soniya: number }
export interface Modullar { rol: string; kurs_nomi: string; modullar: ModulQisqa[]; sertifikatlar: Sertifikat[] }

export interface Slayd { sarlavha: string; matn: string; rasm: string; ovozlar?: Record<"ayol" | "erkak", { fayl: string; /** Har gap nechanchi soniyada boshlanadi */ vaqt: number[] }> }
export interface Savol { id: string; savol: string; variantlar: string[] }
/** Bosqich hali ochilmagan bo'lsa, uning qismi null keladi */
export interface ModulToliq extends ModulQisqa {
  /** Modulda qatnashilgan va sertifikat uchun kerakli vaqt */
  soniya: number; kerak_soniya: number;
  sertifikat: string | null; otish: number; qolgan_urinish: number;
  /** Yakuniy tekshiruv yopilgan bo'lsa, qachon ochilishi */
  qulf: string | null; maqsad: string[];
  dars: { video: string | null; slaydlar: Slayd[] } | null;
  misol: { vaziyat: string; qadamlar: string[]; xato: string; togri: string } | null;
  savollar: { oqitish: Savol[]; keys: { nom: string; holat: string; dalil: string; bosqichlar: Savol[] }; togrilar: string[] } | null;
  yakuniy: Savol[] | null;
}

export const BOSQICHLAR = ["Maqsad", "Dars", "Misol", "Savollar", "Yakun"];
