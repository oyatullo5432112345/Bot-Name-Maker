// Umumiy fond: hamma maktabga ochiq kitoblar. Ro'yxati, testlari va PDF fayllari repozitoriyada turadi, bazaga yozilmaydi.
//   PDF va muqova: platform/public/kitoblar/<fayl>.pdf va .webp. Qo'shish tartibi: scripts/kitoblar/README.md
import royxat from "./fond.json" with { type: "json" };
import type { Book } from "./library.js";

interface FondKitob {
  id: string; fayl: string; v: string; nom: string; muallif: string; janr: string; sinf: string; sahifa: number;
  tavsif: string; parcha: string; manba: string; litsenziya: string; savollar: { q: string; options: string[]; correct: number }[];
}
export interface FondBook extends Book { sahifa: number; janr: string; sinf: string; manba: string; litsenziya: string; savolSoni: number }

export const FOND: FondBook[] = (royxat as FondKitob[]).map((k) => ({
  id: k.id, title: k.nom, author: k.muallif, description: k.tavsif, excerpt: k.parcha, questions: k.savollar,
  cover_url: `/kitoblar/${k.fayl}.webp?v=${k.v}`, pdf_url: `/kitoblar/${k.fayl}.pdf?v=${k.v}`, audio_url: "", maktab_id: null,
  sahifa: k.sahifa, janr: k.janr, sinf: k.sinf, manba: k.manba, litsenziya: k.litsenziya, savolSoni: k.savollar.length,
}));

const boyicha = new Map(FOND.map((k) => [k.id, k]));
export const fonddan = (id: unknown): FondBook | null => boyicha.get(String(id)) ?? null;

interface Nomsiz { book_id: string; title: string | null; author: string | null; question_count: number | null; cover_url?: string | null }
/** Bazadagi yozuvga kitob nomini qo'shadi: fond kitobi elib_books jadvalida yo'q */
export function nomla<T extends Nomsiz>(rows: T[]) {
  return rows.flatMap((r) => {
    if (r.title !== null) return [r];
    const k = fonddan(r.book_id);
    return k ? [{ ...r, title: k.title, author: k.author, cover_url: k.cover_url, question_count: k.savolSoni }] : [];
  });
}
