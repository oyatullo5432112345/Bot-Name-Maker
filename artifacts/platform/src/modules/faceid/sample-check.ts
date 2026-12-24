// Yuz namunalari sifati: kimni qayta suratga olish kerak. Hammasi brauzerda hisoblanadi, hech narsa o'chirilmaydi.
import { buildIndex, type Person } from "@/lib/face";
import { PRECISION } from "./kiosk-model";

export interface SampleIssue<P extends Person> {
  p: P;
  kind: "twin" | "weak" | "few"; // boshqa ismda ham bor | kiosk adashadi | namuna kam
  other: P | null; // kimga o'xshaydi
  bad: number; // ishonchsiz namunalar soni
}

const TWIN = 0.3; // ikki ismdagi to'g'ri qaragan yuzlar shundan yaqin — bitta bola ikki nomda yoki egizaklar
const FRONT = 3; // o'xshashlik faqat to'g'ri qaragan namunalarda ko'riladi (serverdagi kabi)
const MIN_SAMPLES = 3;
const BATCH = 25; // shuncha odamdan keyin sahifaga nafas beramiz

/**
 * Har bir namuna kioskka kelgan kadrdek sinaladi: o'zining boshqa namunalariga (own) va eng yaqin begonaga (alien)
 * masofa kioskning standart qoidasi bilan solishtiriladi. Namunalarining kamida yarmi o'tmagan odam ro'yxatga tushadi.
 */
export async function checkSamples<P extends Person>(people: P[], onProgress?: (done: number) => void): Promise<SampleIssue<P>[]> {
  const { threshold, margin } = PRECISION.standart;
  const { mat, start, end } = buildIndex(people);
  const dist2 = (a: number, b: number, bound: number) => {
    let s = 0;
    for (let j = 0; j < 128 && s < bound; j++) {
      const x = mat[a * 128 + j]! - mat[b * 128 + j]!;
      s += x * x;
    }
    return s;
  };
  const issues: SampleIssue<P>[] = [];
  for (let i = 0; i < people.length; i++) {
    if (i % BATCH === 0) {
      onProgress?.(i);
      await new Promise((r) => setTimeout(r));
    }
    const p = people[i]!;
    const from = start[i]!, to = end[i]!;
    const n = to - from;
    if (!n) continue;
    let bad = 0, twin = -1, twinD = TWIN * TWIN;
    const near = new Map<number, number>(); // begona → nechta namunada eng yaqin chiqdi
    for (let a = from; a < to; a++) {
      let own = Infinity, alien = Infinity, who = -1;
      for (let b = from; b < to; b++) if (b !== a) own = Math.min(own, dist2(a, b, own));
      for (let k = 0; k < people.length; k++) {
        if (k === i) continue;
        for (let b = start[k]!; b < end[k]!; b++) {
          const v = dist2(a, b, alien);
          if (v >= alien) continue;
          alien = v;
          who = k;
        }
        if (a - from >= FRONT) continue;
        for (let b = start[k]!; b < Math.min(end[k]!, start[k]! + FRONT); b++) {
          const v = dist2(a, b, twinD);
          if (v < twinD) { twinD = v; twin = k; }
        }
      }
      const close = Math.sqrt(alien) - Math.sqrt(own) <= margin;
      if (n > 1 && (Math.sqrt(own) >= threshold || close)) bad++;
      if (close && who >= 0) near.set(who, (near.get(who) ?? 0) + 1);
    }
    const top = [...near].sort((x, y) => y[1] - x[1])[0];
    if (twin >= 0) issues.push({ p, kind: "twin", other: people[twin]!, bad });
    else if (n < MIN_SAMPLES) issues.push({ p, kind: "few", other: null, bad });
    else if (bad * 2 >= n) issues.push({ p, kind: "weak", other: top ? people[top[0]]! : null, bad });
  }
  onProgress?.(people.length);
  const order = { twin: 0, weak: 1, few: 2 };
  return issues.sort((x, y) => order[x.kind] - order[y.kind] || y.bad - x.bad || x.p.name.localeCompare(y.p.name));
}
