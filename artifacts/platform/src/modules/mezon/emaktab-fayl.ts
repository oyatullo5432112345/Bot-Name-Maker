// eMaktab jurnalini o'qish. Ikki ko'rinishi bor:
//   1) "Fan jurnali" (.xls): bitta sinf, bitta fan, bitta chorak. "12.12 / BSB / 50" ustunlarida BSB, CHSB, loyiha ishi.
//   2) Yillik jurnallar arxivi (.zip): har sinf bitta .xlsx, har fan (yoki guruh) bitta varaq. "1 Chorak" ustunida chorak bahosi, ism "Familya I.O.".
// Kun ustunida kundalik baho (10 ballik) va davomat belgisi turadi, "s8" ikkalasi birga.
import * as XLSX from "xlsx";
import type { Tur } from "./fan-natija";

export interface Kelmadi { sababsiz: number; sababli: number; kech: number; boshqa: number }
export interface EmaktabJurnal {
  sinf: string; fan: string; ustoz: string; yil: number; chorak: number;
  ishlar: { tur: Tur; max: number; sana: string }[];
  qatorlar: { ism: string; ballar: (number | null)[]; baho: number | null; kelmadi: Kelmadi | null }[];
}
export interface Oqilgan { jurnallar: EmaktabJurnal[]; xatolar: { nom: string; sabab: string }[] }

const OYLAR = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const matn = (v: unknown) => String(v ?? "").trim();
const oyRaqami = (v: string) => OYLAR.findIndex((o) => v.toLowerCase().replace("sentyabr", "sentabr").replace("oktyabr", "oktabr").startsWith(o)) + 1;
/** Chorak ustuni bo'lmagan varaqda (haftada bir soatlik fan) sanadan: kuzgi, qishki va bahorgi ta'til oralig'i */
const chorakOf = (oy: number, kun: number) => (oy === 9 || oy === 10 || (oy === 11 && kun < 8) ? 1 : oy >= 11 ? 2 : oy < 3 || (oy === 3 && kun < 25) ? 3 : 4);

/** eMaktab belgilari: s, n sababsiz; dq, k (kasal) sababli; kq kechikkan; m, ch, q, ns, tq boshqa */
const BELGI: Record<string, keyof Kelmadi> = { s: "sababsiz", n: "sababsiz", dq: "sababli", k: "sababli", kq: "kech", m: "boshqa", ch: "boshqa", q: "boshqa", ns: "boshqa", tq: "boshqa" };

interface Ustun { n: number; tur: Tur; max: number; sana: string; chorak: number }

function qism(r: unknown[][]): EmaktabJurnal[] | string {
  const bosh = (re: RegExp) => { for (const q of r.slice(0, 8)) for (const c of q) { const m = re.exec(matn(c)); if (m) return m; } return null; };
  const sinf = bosh(/^Sinf:\s*(\d{1,2}\s*-?\s*\p{L}+)/iu), yilM = bosh(/(\d{4})\s*\/\s*\d{4}/), fan = bosh(/^Fan(?:ning nomi)?:\s*(.+)$/i), ustoz = bosh(/^o.qituvchining.*?:\s*(.+)$/i);
  const oyQ = r.findIndex((q) => q.some((c) => /^oy$/i.test(matn(c)))), kunQ = oyQ + 1;
  if (!sinf || !yilM || !fan || oyQ < 0) return "Bu eMaktab jurnali emas";
  const yil = Number(yilM[1]), oylar = r[oyQ]!, kunlar = r[kunQ] ?? [], eng = r[kunQ + 1] ?? [];
  const sana = (oy: number, kun: number) => `${oy >= 9 ? yil : yil + 1}-${String(oy).padStart(2, "0")}-${String(kun).padStart(2, "0")}`;
  const choraklar = oylar.flatMap((c, n) => { const m = /^([1-4])\s*-?\s*chorak/i.exec(matn(c)); return m ? [{ n, chorak: Number(m[1]) }] : []; });
  // Bitta chorakli faylda chorak nomi oxirida turadi, yillikda har chorak o'z kunlaridan keyin
  const yillik = !oylar.some((c) => /^FB$/i.test(matn(c))) && oylar.some((c) => /^yil$/i.test(matn(c)));
  if (!yillik && !oylar.some((c) => /^FB$/i.test(matn(c)))) return "Bu jurnal 100 ballik emas";
  if (!yillik && choraklar.length !== 1) return "Chorak ko'rsatilmagan";
  const chorakTop = (n: number, oy: number, kun: number) => (!yillik ? choraklar[0]!.chorak : choraklar.length ? choraklar.find((c) => c.n > n)?.chorak ?? chorakOf(oy, kun) : chorakOf(oy, kun));

  const ustunlar: Ustun[] = [];
  let oy = 0;
  for (let n = 2; n < Math.max(oylar.length, kunlar.length); n++) {
    const tepa = matn(oylar[n]), past = matn(kunlar[n]), kun = /^(\d{1,2})[./](\d{1,2})/.exec(tepa);
    if (kun) {
      const tur: Tur | null = /^(chsb|соч)/i.test(past) ? "chsb" : /^(bsb|сор)/i.test(past) ? "bsb" : /loyiha|проект/i.test(past) ? "loyiha" : null, max = parseInt(matn(eng[n]), 10);
      if (tur && max >= 1 && max <= 50) ustunlar.push({ n, tur, max, sana: sana(Number(kun[2]), Number(kun[1])), chorak: chorakTop(n, Number(kun[2]), Number(kun[1])) });
      oy = 0;
    } else if (tepa) oy = oyRaqami(tepa);
    if (!kun && oy && /^\d{1,2}$/.test(past)) ustunlar.push({ n, tur: "fb", max: 10, sana: sana(oy, Number(past)), chorak: chorakTop(n, oy, Number(past)) });
  }

  const bolalar = r.slice(kunQ + 1).filter((q) => /^\d+$/.test(matn(q[0])) && matn(q[1])).map((q) => {
    const ism = matn(q[1]);
    // Katakda ikki baho bo'lsa oxirgisi
    const ball = (u: Ustun) => { const s = matn(q[u.n]).match(/\d+/g), b = s ? Number(s[s.length - 1]) : NaN; return b <= u.max ? b : null; };
    return { ism, q, ball };
  });
  if (!bolalar.length) return "O'quvchilar ro'yxati topilmadi";
  if (yillik) {
    const hammasi = bolalar.flatMap((b) => ustunlar.map(b.ball).filter((x) => x !== null));
    if (hammasi.length > 9 && Math.max(...hammasi) <= 5) return "Bu jurnal 100 ballik emas";
  }
  return [1, 2, 3, 4].flatMap((chorak) => {
    const u = ustunlar.filter((x) => x.chorak === chorak), bahoUstuni = choraklar.find((c) => c.chorak === chorak)?.n;
    if (!u.length) return [];
    return [{
      sinf: sinf[1]!.replace(/\s+/g, ""), fan: matn(fan[1]), ustoz: matn(ustoz?.[1]), yil, chorak, ishlar: u.map(({ tur, max, sana: s }) => ({ tur, max, sana: s })),
      qatorlar: bolalar.map(({ ism, q, ball }) => {
        const k: Kelmadi = { sababsiz: 0, sababli: 0, kech: 0, boshqa: 0 };
        let bor = false;
        for (const x of u.filter((y) => y.tur === "fb")) {
          const v = matn(q[x.n]), b = BELGI[/^\p{L}+/u.exec(v)?.[0].toLowerCase() ?? ""];
          if (v) bor = true;
          if (b) k[b]++;
        }
        const baho = bahoUstuni === undefined ? NaN : Number(matn(q[bahoUstuni]));
        return { ism, ballar: u.map(ball), baho: baho >= 2 && baho <= 5 ? baho : null, kelmadi: bor ? k : null };
      }),
    }];
  });
}

/** Bosh harflari bir xil egizaklar ("Familya I.O." ikki marta): raqamlanadi, guruh varag'ida esa har fan alohida so'raladi */
function egizaklar(jurnallar: EmaktabJurnal[]): void {
  const takror = (j: EmaktabJurnal) => { const k = new Set<string>(); return j.qatorlar.map((q) => q.ism).filter((i) => k.size === k.add(i).size); };
  const bor = new Set(jurnallar.flatMap((j) => takror(j).map((i) => `${j.sinf}|${i}`)));
  for (const j of jurnallar) {
    const ikki = new Set(takror(j)), n = new Map<string, number>();
    for (const q of j.qatorlar) if (bor.has(`${j.sinf}|${q.ism}`)) {
      const ism = q.ism;
      n.set(ism, (n.get(ism) ?? 0) + 1);
      q.ism = ikki.has(ism) ? `${ism} (${n.get(ism)})` : `${ism} (${j.fan})`;
    }
  }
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
        if (typeof j === "string") natija.xatolar.push({ nom: w.SheetNames.length > 1 ? `${nom}, ${varaq}` : nom, sabab: j }); else natija.jurnallar.push(...j);
      }
    }
  } catch { natija.xatolar.push({ nom, sabab: "Fayl ochilmadi" }); }
}

export async function emaktabOqi(fayllar: File[], qadam: (foiz: number) => void): Promise<Oqilgan> {
  const natija: Oqilgan = { jurnallar: [], xatolar: [] }, kitoblar: [Uint8Array, string][] = [];
  for (const f of fayllar) {
    const b = new Uint8Array(await f.arrayBuffer());
    // xlsx ham zip: ichida boshqa Excel fayl bo'lsagina arxiv
    const arxiv = b[0] === 0x50 && b[1] === 0x4b ? (() => { try { return XLSX.CFB.read(b, { type: "array" }); } catch { return null; } })() : null;
    const ichi = arxiv?.FileIndex.filter((x: { name: string; size: number }) => /\.xlsx?$/i.test(x.name) && x.size > 0) ?? [];
    if (!ichi.length) kitoblar.push([b, f.name]);
    for (const x of ichi) kitoblar.push([new Uint8Array(x.content as unknown as ArrayLike<number>), x.name]);
  }
  for (const [n, [b, nom]] of kitoblar.entries()) {
    kitob(b, nom, natija);
    qadam(Math.round(((n + 1) / kitoblar.length) * 100));
    await new Promise((r) => setTimeout(r)); // ekran qotib qolmasin
  }
  egizaklar(natija.jurnallar);
  const raqam = (s: string) => parseInt(s, 10) || 0;
  natija.jurnallar.sort((a, b) => raqam(a.sinf) - raqam(b.sinf) || a.sinf.localeCompare(b.sinf));
  return natija;
}
