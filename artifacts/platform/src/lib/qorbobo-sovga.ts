// Qorbobo tashlagan sovg'alar: har biri Sovg'alar bo'limida turadi, 1-dekabr soat 10:00 dan ochiladi.
// Bezak va tilak, tanga berilmaydi. Shu qurilmada, har foydalanuvchi uchun alohida saqlanadi.
import { useMemo, useSyncExternalStore } from "react";
import { uzToday } from "@/lib/uz-date";

export const ICHIDA: readonly (readonly [string, string, string])[] = [
  ["oyin/m-ayiqcha", "Ayiqcha", "Bugun yaqinlaringizdan birini iliq so'z bilan xursand qiling."],
  ["oyin/m-shokolad", "Shokolad", "Yangi yilingiz shirin va quvnoq o'tsin!"],
  ["oyin/m-mandarin", "Mandarinlar", "Uyingiz mandarin hidiga to'lsin, oilangiz jam bo'lsin!"],
  ["oyin/m-keks", "Keks", "Choy bilan juda mazali. Do'stingizga ham ulashing!"],
  ["oyin/m-qorodam", "Qor odam", "Qor yog'sa, do'stlaringiz bilan haqiqiysini yasang!"],
  ["oyin/m-kitob", "Kitoblar", "Ta'tilda bitta yaxshi kitob o'qib chiqing."],
  ["oyin/m-soat", "Soat", "Vaqtingiz barakali, har kuningiz mazmunli bo'lsin!"],
  ["oyin/m-olma", "Olma", "Sog' bo'ling! Tashqariga issiq kiyinib chiqing."],
  ["oyin/m-mashina", "Sport mashinasi", "Maqsadingiz sari shunday tez boring!"],
  ["oyin/m-ordak", "O'rdakcha", "Bu o'rdakcha suvda emas, qorda suzadi. Bir kulib qo'ying!"],
  ["oyin/m-yulduz", "Tilak yulduzi", "Ko'zingizni yumib, bitta orzu qiling. Yangi yilda ushalsin!"],
  ["oyin/m-choynak", "Issiq choynak", "Sovuq kunda bir piyola issiq choy ichib oling."],
  ["oyin/m-archa", "Archa", "Archa qishda ham yashil. Siz ham doim yosh va quvnoq bo'ling!"],
];

export interface Sovgalar { yopiq: { id: number; rang: number }[]; ochilgan: Record<number, number> }

const ENG_KOP = 60; // ochilmagan sovg'a bundan ko'p yig'ilmaydi
const XABAR = "talim:sovgalar";
const kalit = (login: string) => `talim_qorbobo_sovgalar_${login}`;

function oqi(matn: string | null): Sovgalar {
  try {
    const s = JSON.parse(matn ?? "") as Partial<Sovgalar>;
    return {
      yopiq: Array.isArray(s.yopiq) ? s.yopiq.filter((x) => typeof x?.id === "number" && [0, 1, 2].includes(x.rang)) : [],
      ochilgan: s.ochilgan && typeof s.ochilgan === "object" ? s.ochilgan : {},
    };
  } catch { return { yopiq: [], ochilgan: {} }; }
}
const xom = (login: string) => { try { return localStorage.getItem(kalit(login)); } catch { return null; } };
function yoz(login: string, s: Sovgalar) {
  try { localStorage.setItem(kalit(login), JSON.stringify(s)); } catch { /* brauzer xotirasi yopiq */ }
  window.dispatchEvent(new Event(XABAR));
}

/** Shu mavsumning 1-dekabri, Toshkent vaqti bilan soat 10:00. Yanvar–avgustda o'tgan dekabr */
export function ochilishVaqti(hozir = new Date()): Date {
  const yil = hozir.getUTCFullYear() - (hozir.getUTCMonth() < 8 ? 1 : 0);
  return new Date(`${yil}-12-01T10:00:00+05:00`);
}
export const ochsaBoladi = () => Date.now() >= ochilishVaqti().getTime();

export function sovgaQosh(login: string, id: number, rang: number) {
  const s = oqi(xom(login));
  if (s.yopiq.length < ENG_KOP) yoz(login, { ...s, yopiq: [...s.yopiq, { id, rang }] });
}

// Kunlik me'yor: kunning birinchi kirishida 1 ta, keyingi kirishida 2 ta sovg'a. Keyin Qorbobo sovg'asiz uchib o'tadi.
const KUNLIK = 3;
const kunKalit = (login: string) => `talim_qorbobo_kun_${login}`;
const KIRISH = "talim_qorbobo_kirish"; // shu kirishda jami nechtagacha berilishi (sessionStorage)

/** Bugun nechta sovg'a tashlangani */
function bugunBerildi(login: string): number {
  try {
    const [kun, n] = (localStorage.getItem(kunKalit(login)) ?? "").split(" ");
    return kun === uzToday() ? Number(n) || 0 : 0;
  } catch { return KUNLIK; } // xotira yopiq bo'lsa hisoblab bo'lmaydi
}

/** Shu uchishda tashlanadigan sovg'alarning bugungi tartib raqamlari (0, 1, 2). Bo'sh bo'lsa sovg'asiz uchadi */
export function bugungiSovgalar(login: string): number[] {
  const berildi = bugunBerildi(login);
  let chegara = berildi === 0 ? 1 : KUNLIK;
  try {
    const belgi = `${uzToday()} ${login} `, eski = sessionStorage.getItem(KIRISH);
    if (eski?.startsWith(belgi)) chegara = Number(eski.slice(belgi.length));
    else sessionStorage.setItem(KIRISH, belgi + chegara);
  } catch { return []; }
  return [0, 1, 2].filter((i) => i >= berildi && i < chegara);
}

/** Sovg'a tashlanganini yozadi. Boshqa oynada allaqachon berilgan bo'lsa false */
export function sovgaBerildi(login: string, raqam: number): boolean {
  if (raqam < bugunBerildi(login)) return false;
  try { localStorage.setItem(kunKalit(login), `${uzToday()} ${raqam + 1}`); return true; } catch { return false; }
}

/** Ochadi va ichidagi narsaning ICHIDA dagi raqamini qaytaradi. Hammasi chiqmaguncha takrorlanmaydi */
export function sovgaOch(login: string, id: number): number {
  const s = oqi(xom(login));
  const soni = ICHIDA.map((_, i) => s.ochilgan[i] ?? 0), kam = Math.min(...soni);
  const nomzod = soni.flatMap((n, i) => (n === kam ? [i] : []));
  const i = nomzod[Math.floor(Math.random() * nomzod.length)]!;
  yoz(login, { yopiq: s.yopiq.filter((x) => x.id !== id), ochilgan: { ...s.ochilgan, [i]: soni[i]! + 1 } });
  return i;
}

const tingla = (f: () => void) => {
  window.addEventListener(XABAR, f); window.addEventListener("storage", f);
  return () => { window.removeEventListener(XABAR, f); window.removeEventListener("storage", f); };
};
export function useSovgalar(login: string): Sovgalar {
  const matn = useSyncExternalStore(tingla, () => xom(login));
  return useMemo(() => oqi(matn), [matn]);
}
