// eMaktab'ning "Fan jurnali" faylini o'qish (.xls yoki hamma jurnallar bitta .zip arxivda).
// Tuzilishi: "Sinf: 11-A 2026/2027", "Fan: ...", keyin oy va kun qatorlari. Kun ustunida kundalik baho (10 ballik),
// "12.12 / BSB / 50" ustunida BSB, CHSB yoki loyiha ishi. k, s, dq (kelmagan) belgilari ball emas.
import * as XLSX from "xlsx";
import type { Tur } from "./fan-natija";

export interface EmaktabJurnal {
  sinf: string; fan: string; ustoz: string; yil: number; chorak: number;
  ishlar: { tur: Tur; max: number; sana: string }[];
  qatorlar: { ism: string; ballar: (number | null)[] }[];
}
export interface Oqilgan { jurnallar: EmaktabJurnal[]; xatolar: { nom: string; sabab: string }[] }

const OYLAR = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const matn = (v: unknown) => String(v ?? "").trim();
const oyRaqami = (v: string) => OYLAR.findIndex((o) => v.toLowerCase().replace("sentyabr", "sentabr").replace("oktyabr", "oktabr").startsWith(o)) + 1;

function qism(r: unknown[][]): EmaktabJurnal | string {
  const bosh = (re: RegExp) => { for (const q of r.slice(0, 8)) for (const c of q) { const m = re.exec(matn(c)); if (m) return m; } return null; };
  const sinf = bosh(/^Sinf:\s*(.+?)\s+(\d{4})\s*\/\s*\d{4}/i), fan = bosh(/^Fan:\s*(.+)$/i), ustoz = bosh(/FIO:\s*(.+)$/i);
  const oyQ = r.findIndex((q) => q.some((c) => /^oy$/i.test(matn(c)))), kunQ = oyQ + 1;
  if (!sinf || !fan || oyQ < 0) return "Bu eMaktab jurnali emas";
  const yil = Number(sinf[2]), sana = (oy: number, kun: number) => `${oy >= 9 ? yil : yil + 1}-${String(oy).padStart(2, "0")}-${String(kun).padStart(2, "0")}`;
  const oylar = r[oyQ]!, kunlar = r[kunQ] ?? [], eng = r[kunQ + 1] ?? [], choraklar = oylar.map((c) => /^([1-4])\s*-?\s*chorak/i.exec(matn(c))?.[1]).filter(Boolean);
  if (choraklar.length !== 1) return choraklar.length ? "Yillik jurnal. Bitta chorakni tanlab yuklab oling" : "Chorak ko'rsatilmagan";
  if (!oylar.some((c) => /^FB$/i.test(matn(c)))) return "Bu jurnal 100 ballik emas";

  const ustunlar: { n: number; tur: Tur; max: number; sana: string }[] = [];
  let oy = 0;
  for (let n = 2; n < Math.max(oylar.length, kunlar.length); n++) {
    const tepa = matn(oylar[n]), past = matn(kunlar[n]), kun = /^(\d{1,2})[./](\d{1,2})/.exec(tepa);
    if (kun) {
      const tur: Tur | null = /^(chsb|соч)/i.test(past) ? "chsb" : /^(bsb|сор)/i.test(past) ? "bsb" : /loyiha|проект/i.test(past) ? "loyiha" : null, max = parseInt(matn(eng[n]), 10);
      if (tur && max >= 1 && max <= 50) ustunlar.push({ n, tur, max, sana: sana(Number(kun[2]), Number(kun[1])) });
      oy = 0;
    } else if (tepa) oy = oyRaqami(tepa);
    if (!kun && oy && /^\d{1,2}$/.test(past)) ustunlar.push({ n, tur: "fb", max: 10, sana: sana(oy, Number(past)) });
  }
  const korilgan = new Map<string, number>();
  const qatorlar = r.slice(kunQ + 1).filter((q) => /^\d+$/.test(matn(q[0])) && matn(q[1])).map((q) => {
    const ism = matn(q[1]), marta = (korilgan.get(ism) ?? 0) + 1;
    korilgan.set(ism, marta);
    // Katakda ikki baho bo'lsa oxirgisi
    return { ism: marta > 1 ? `${ism} ${marta}` : ism, ballar: ustunlar.map((u) => { const s = matn(q[u.n]).match(/\d+/g); const b = s ? Number(s[s.length - 1]) : NaN; return b <= u.max ? b : null; }) };
  });
  if (!qatorlar.length) return "O'quvchilar ro'yxati topilmadi";
  return { sinf: sinf[1]!, fan: matn(fan[1]), ustoz: matn(ustoz?.[1]), yil, chorak: Number(choraklar[0]), ishlar: ustunlar.map(({ n: _, ...u }) => u), qatorlar };
}

function kitob(baytlar: Uint8Array, nom: string, natija: Oqilgan): void {
  try {
    const w = XLSX.read(baytlar, { type: "array" });
    for (const varaq of w.SheetNames) {
      const r = XLSX.utils.sheet_to_json<unknown[]>(w.Sheets[varaq]!, { header: 1, raw: true, defval: "" });
      const qismlar: unknown[][][] = [[]];
      for (const q of r) if (matn(q[0]) === "^next_part^") qismlar.push([]); else qismlar[qismlar.length - 1]!.push(q);
      for (const q of qismlar.filter((x) => x.some((y) => y.some((c) => matn(c))))) {
        const j = qism(q);
        if (typeof j === "string") natija.xatolar.push({ nom, sabab: j }); else natija.jurnallar.push(j);
      }
    }
  } catch { natija.xatolar.push({ nom, sabab: "Fayl ochilmadi" }); }
}

export async function emaktabOqi(fayllar: File[]): Promise<Oqilgan> {
  const natija: Oqilgan = { jurnallar: [], xatolar: [] };
  for (const f of fayllar) {
    const b = new Uint8Array(await f.arrayBuffer());
    // xlsx ham zip: ichida [Content_Types].xml bo'lsa u kitobning o'zi
    const arxiv = b[0] === 0x50 && b[1] === 0x4b ? (() => { try { return XLSX.CFB.read(b, { type: "array" }); } catch { return null; } })() : null;
    const ichi = arxiv?.FileIndex.filter((x: { name: string; size: number }) => /\.xlsx?$/i.test(x.name) && x.size > 0) ?? [];
    if (!ichi.length) { kitob(b, f.name, natija); continue; }
    for (const x of ichi) kitob(new Uint8Array(x.content as unknown as ArrayLike<number>), x.name, natija);
  }
  return natija;
}
