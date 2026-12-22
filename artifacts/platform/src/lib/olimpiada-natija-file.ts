// Olimpiada natijalarini Excel/CSV fayldan o'qish va shablon yaratish.
// Ustun sarlavhalari aniq yozilmagan bo'lsa ham, kalit so'zlar bo'yicha topiladi.

import * as XLSX from "xlsx";

export interface NatijaRow {
  student_name: string;
  sinf: string;
  maktab: string;
  ball: string;
  orin: string;
}

export interface NatijaParseResult {
  rows: NatijaRow[];
  errors: string[];
}

const HEADERS = ["O'quvchi F.I.O", "Sinf", "Maktab", "Ball", "O'rin (bo'sh qoldirsangiz ball bo'yicha avtomatik)"];

export function downloadNatijaTemplate(eventTitle = "olimpiada") {
  const ws = XLSX.utils.aoa_to_sheet([
    HEADERS,
    ["Aliyev Ali Valiyevich", "9-A", "3-maktab", 92, 1],
    ["Karimova Malika Rustamovna", "9-B", "5-maktab", 88, ""],
  ]);
  ws["!cols"] = [{ wch: 34 }, { wch: 10 }, { wch: 16 }, { wch: 10 }, { wch: 44 }];
  const guide = XLSX.utils.aoa_to_sheet([
    ["Qanday to'ldiriladi"],
    ["1. Har bir qator — bitta o'quvchi."],
    ["2. F.I.O, Sinf va Maktab matn ko'rinishida."],
    ["3. Ball — raqam (masalan 92 yoki 87.5)."],
    ["4. O'rin ixtiyoriy: bo'sh qoldirsangiz ball bo'yicha tartib avtomatik qo'yiladi."],
    ["5. Ikki-uchta misol qatorini o'chirib, o'z ma'lumotlaringizni yozing."],
  ]);
  guide["!cols"] = [{ wch: 80 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Natijalar");
  XLSX.utils.book_append_sheet(wb, guide, "Yo'riqnoma");
  const safe = eventTitle.replace(/[^\p{L}\p{N}]+/gu, "_").slice(0, 40) || "olimpiada";
  XLSX.writeFile(wb, `natijalar_shablon_${safe}.xlsx`);
}

// Sarlavhani kalit so'z bo'yicha ustunga moslash
function columnOf(header: string): keyof NatijaRow | null {
  const h = header.toLowerCase().replace(/['’ʻʼ`]/g, "");
  if (/f\.?i\.?o|ism|nom|oquvchi|o?quvchi/.test(h)) return "student_name";
  if (/sinf|class/.test(h)) return "sinf";
  if (/maktab|school/.test(h)) return "maktab";
  if (/^ball|ball|score|upoint|natija/.test(h) && !/orin/.test(h)) return "ball";
  if (/orin|rank|place|urin/.test(h)) return "orin";
  return null;
}

function cellText(v: unknown): string {
  return v === null || v === undefined ? "" : String(v).trim();
}

export async function parseNatijaFile(file: File): Promise<NatijaParseResult> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const sheet = wb.Sheets[wb.SheetNames[0]!];
  if (!sheet) return { rows: [], errors: ["Faylda varaq topilmadi"] };

  const table = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", blankrows: false }) as unknown[][];
  if (!table.length) return { rows: [], errors: ["Fayl bo'sh"] };

  // Sarlavha qatorini topish: birinchi 5 qator ichida ustun nomlari bor qator
  let headerIdx = -1;
  let map: Partial<Record<keyof NatijaRow, number>> = {};
  for (let i = 0; i < Math.min(table.length, 5); i++) {
    const cols = (table[i] ?? []).map(c => cellText(c));
    const m: Partial<Record<keyof NatijaRow, number>> = {};
    cols.forEach((c, idx) => {
      const k = columnOf(c);
      if (k && m[k] === undefined) m[k] = idx;
    });
    if (m.student_name !== undefined && m.ball !== undefined) { headerIdx = i; map = m; break; }
  }
  // Sarlavha topilmasa: tartib bo'yicha (F.I.O, Sinf, Maktab, Ball, O'rin)
  if (headerIdx === -1) {
    map = { student_name: 0, sinf: 1, maktab: 2, ball: 3, orin: 4 };
    headerIdx = -1;
  }

  const rows: NatijaRow[] = [];
  const errors: string[] = [];
  table.forEach((r, i) => {
    if (i <= headerIdx) return;
    const cells = r ?? [];
    const get = (k: keyof NatijaRow) => (map[k] !== undefined ? cellText(cells[map[k]!]) : "");
    const name = get("student_name");
    const ball = get("ball").replace(",", ".");
    const orin = get("orin");
    if (!name && !ball) return; // bo'sh qator
    const line = i + 1;
    if (!name) { errors.push(`${line}-qator: F.I.O yo'q`); return; }
    if (!ball || Number.isNaN(Number(ball))) { errors.push(`${line}-qator (${name}): ball raqam emas`); return; }
    if (orin && (Number.isNaN(Number(orin)) || Number(orin) < 1)) { errors.push(`${line}-qator (${name}): o'rin noto'g'ri`); return; }
    rows.push({ student_name: name, sinf: get("sinf"), maktab: get("maktab"), ball, orin });
  });

  // O'rin ko'rsatilmagan qatorlarga ball bo'yicha avtomatik o'rin (teng ballga bir xil o'rin)
  if (rows.some(r => !r.orin)) {
    const sorted = [...rows].map(r => Number(r.ball)).sort((a, b) => b - a);
    rows.forEach(r => {
      if (!r.orin) r.orin = String(sorted.indexOf(Number(r.ball)) + 1);
    });
  }
  return { rows, errors };
}
