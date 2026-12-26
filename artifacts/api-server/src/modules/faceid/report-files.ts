// Hisobot fayllari: Word (.doc — HTML asosida, Word o'zi ochadi) va Excel.
import * as XLSX from "xlsx";
import { toNewUzbekAlphabet as alifbo } from "../../lib/alifbo.js";
import { esc } from "../../lib/tg-shared.js";
import type { DailyReport } from "./daily-report.js";
import { dotDate } from "./clock.js";
import type { HourOffender } from "./hour-limits.js";
import { otishMatni, type Otish } from "./otishlar.js";
import { normalizeReason } from "./reasons.js";

const WORD_USLUB = `
  body { font-family: "Times New Roman", serif; font-size: 12pt; color: #111; }
  h1 { font-size: 16pt; text-align: center; margin: 0 0 2pt; }
  h2 { font-size: 13pt; margin: 18pt 0 6pt; border-bottom: 1px solid #999; padding-bottom: 3pt; }
  .sub { text-align: center; color: #555; margin: 0 0 12pt; }
  table { border-collapse: collapse; width: 100%; margin: 6pt 0; }
  table.box td { border: 1px solid #bbb; padding: 4pt 8pt; }
  table.box td:last-child { text-align: center; width: 90pt; font-weight: bold; }
  table.list th, table.list td { border: 1px solid #bbb; padding: 4pt 6pt; font-size: 11pt; }
  table.list th { background: #eee; }
  table.list td:first-child { text-align: center; width: 28pt; }
  .muted { color: #777; font-style: italic; }
  .foot { margin-top: 20pt; color: #777; font-size: 10pt; }
`;

const guruhla = (lines: AttendanceLine[]): [string, AttendanceLine[]][] => {
  const m = new Map<string, AttendanceLine[]>();
  for (const l of lines) m.set(l.group, [...(m.get(l.group) ?? []), l]);
  return [...m];
};
const keldiSoni = (l: AttendanceLine[]) => l.filter((x) => x.arrived).length;

/** Har sinf alohida jadvalda: kim nechida keldi, nechida ketdi, hamma o'tishlari */
const sinfJadvallari = (lines: AttendanceLine[]) => guruhla(lines).map(([sinf, l]) =>
  `<h2>${esc(sinf)}: ${keldiSoni(l)} / ${l.length} keldi</h2><table class="list"><tr>${["#", "Familya, ism", "Keldi", "Ketdi", "Holat", "Face ID o'tishlari"].map((h) => `<th>${h}</th>`).join("")}</tr>` +
  l.map((x, i) => `<tr>${[String(i + 1), x.name, x.arrived ?? "—", x.left ?? "—", x.state, otishMatni(x.otishlar)].map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("") + "</table>").join("");

/** Bitta sinfning kuni — Word */
export const classDayDoc = (date: string, lines: AttendanceLine[]) => `<!doctype html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>Davomat ${dotDate(date)}</title><style>${WORD_USLUB}</style></head>
<body><h1>Kunlik davomat</h1><div class="sub">Face ID · ${dotDate(date)}</div>${sinfJadvallari(lines)}</body></html>`;

/** Kunlik davomat — Word. lines berilsa, oxirida har sinf ro'yxati ham bo'ladi */
export function dailyReportDoc(a: DailyReport, lines: AttendanceLine[] = []): string {
  const dateStr = dotDate(a.date);
  const qStr = dotDate(a.quarterStart);
  const row = (cells: string[]) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
  const head = (cells: string[]) => `<tr>${cells.map((c) => `<th>${c}</th>`).join("")}</tr>`;

  const countTable =
    `<table class="box"><tbody>` +
    row([`<b>Maktabdagi jami o'quvchi</b>`, String(a.counts.total)]) +
    row([`Bugun kelganlar`, String(a.counts.arrived)]) +
    row([`Sababli kelmaganlar`, String(a.counts.excusedAbsent)]) +
    row([`Sababsiz kelmaganlar`, String(a.counts.unexcusedAbsent)]) +
    row([`Erta / ruxsatsiz ketganlar`, String(a.counts.leftEarly)]) +
    row([`Chiqishi belgilanmaganlar`, String(a.counts.noExit)]) +
    row([`Sababli (ruxsat bilan) ketganlar`, String(a.counts.excusedOut)]) +
    `</tbody></table>`;

  const excusedTable = a.excused.length
    ? `<table class="list">${head(["#", "Sinf", "Familya, ism", "Sabab"])}` +
      a.excused.map((e, i) => row([String(i + 1), esc(e.class_name), esc(e.full_name), esc(normalizeReason(e.reason) || "—")])).join("") +
      `</table>`
    : `<p class="muted">Sababli kelmaganlar yo'q.</p>`;

  const unexcusedTable = a.unexcused.length
    ? `<table class="list">${head(["#", "Sinf", "Familya, ism", "Chorakda qoldirilgan soat"])}` +
      a.unexcused.map((e, i) => row([String(i + 1), esc(e.class_name), esc(e.full_name), String(e.hours)])).join("") +
      `</table>`
    : `<p class="muted">Sababsiz kelmaganlar yo'q.</p>`;

  const chronicTable = a.chronic.length
    ? `<table class="list">${head(["#", "Sinf", "Familya, ism", "Izoh"])}` +
      a.chronic.map((e, i) => row([String(i + 1), esc(e.class_name), esc(e.full_name), esc(e.note || "—")])).join("") +
      `</table>`
    : `<p class="muted">Muntazam kelmaydigan deb belgilangan o'quvchilar yo'q.</p>`;

  return `<!doctype html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>Davomat ${dateStr}</title>
<style>${WORD_USLUB}</style></head>
<body>
  <h1>Kunlik davomat hisoboti</h1>
  <div class="sub">Face ID · ${dateStr}</div>
  ${countTable}
  <h2>Sababli kelmaganlar</h2>
  ${excusedTable}
  <h2>Sababsiz kelmaganlar (chorakda qoldirilgan soat — ${qStr} dan)</h2>
  ${unexcusedTable}
  <h2>Muntazam kelmaydigan o'quvchilar (nazoratda)</h2>
  ${chronicTable}
  ${sinfJadvallari(lines)}
  <div class="foot">Avtomatik yaratildi — Ta'lim platformasi, Face ID davomat tizimi.</div>
</body></html>`;
}

export interface AttendanceLine {
  shift: string; group: string; name: string; arrived: string | null; left: string | null; state: string; otishlar: Otish[];
}

/**
 * Davomat — Excel. Birinchi varaqda hamma bir qatordan; report berilsa (o'quvchilar), xulosa va ro'yxatlar ham qo'shiladi.
 * sinflar: sinflar jadvali va har sinfga alohida varaq. Smena ustuni faqat ikki smenali maktabda to'ladi.
 */
export function attendanceXlsx(date: string, groupTitle: string, lines: AttendanceLine[], report?: DailyReport, sinflar = false): Buffer {
  const wb = XLSX.utils.book_new();
  const varaq = (nom: string, table: (string | number)[][], eni: number[], saralash = false) => {
    const ws = XLSX.utils.aoa_to_sheet(table);
    ws["!cols"] = eni.map((wch) => ({ wch }));
    if (saralash) ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: table.length - 1, c: table[0]!.length - 1 } }) };
    XLSX.utils.book_append_sheet(wb, ws, nom);
  };
  const otish = (l: AttendanceLine) => [l.otishlar.length || "", otishMatni(l.otishlar)];
  varaq("Davomat", [["Sana", "Smena", groupTitle, "F.I.O", "Kelgan vaqt", "Ketgan vaqt", "Holat", "Necha marta o'tdi", "Face ID o'tishlari"],
    ...lines.map((l) => [dotDate(date), l.shift, alifbo(l.group), alifbo(l.name), l.arrived ?? "", l.left ?? "", l.state, ...otish(l)])],
    [12, 10, groupTitle === "Sinf" ? 8 : 30, 36, 12, 12, 18, 18, 60], true);
  const guruhlar = sinflar ? guruhla(lines) : [];
  if (sinflar) {
    const sana = (l: AttendanceLine[], h: string) => l.filter((x) => x.state === h).length;
    varaq("Sinflar", [["Sinf", "Jami", "Keldi", "Shundan kech", "Sababli", "Kelmagan"],
      ...guruhlar.map(([g, l]) => [alifbo(g), l.length, keldiSoni(l), sana(l, "kech"), sana(l, "sababli"), sana(l, "kelmagan")])], [10, 8, 8, 14, 10, 12]);
  }
  if (report) {
    const oldin = wb.SheetNames.length;
    addSummarySheets(wb, report);
    for (const nom of wb.SheetNames.slice(oldin)) wb.Sheets[nom]!["!cols"] = [{ wch: 32 }, { wch: 12 }, { wch: 36 }, { wch: 30 }]; // matn kesilmasin
  }
  // Har sinf o'z varag'ida: nomida Excel qabul qilmaydigan belgi bo'lmasin
  for (const [g, l] of guruhlar) {
    let nom = alifbo(g).replace(/[\\/?*[\]:']/g, " ").trim().slice(0, 28) || "Sinf";
    while (wb.SheetNames.some((n) => n.toLowerCase() === nom.toLowerCase())) nom += "_";
    varaq(nom, [["#", "F.I.O", "Kelgan vaqt", "Ketgan vaqt", "Holat", "Necha marta o'tdi", "Face ID o'tishlari"],
      ...l.map((x, i) => [i + 1, alifbo(x.name), x.arrived ?? "", x.left ?? "", x.state, ...otish(x)])], [5, 36, 12, 12, 18, 18, 60]);
  }
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Uint8Array);
}

/** login faylga chiqmaydi, faqat o'quvchilarni ajratish uchun */
export interface PeriodLine { login: string; date: string; name: string; arrived: string | null; left: string | null; state: string }

/** withName — sinf rahbariga har qatorda o'quvchi ismi ham kerak */
const periodTable = (lines: PeriodLine[], withName: boolean): string[][] => [
  ["Sana", ...(withName ? ["F.I.O"] : []), "Kelgan vaqt", "Ketgan vaqt", "Holat"],
  ...lines.map((l) => [dotDate(l.date), ...(withName ? [alifbo(l.name)] : []), l.arrived ?? "", l.left ?? "", l.state]),
];

export function periodXlsx(lines: PeriodLine[], withName: boolean): Buffer {
  const table = periodTable(lines, withName);
  const ws = XLSX.utils.aoa_to_sheet(table);
  ws["!cols"] = [{ wch: 12 }, ...(withName ? [{ wch: 36 }] : []), { wch: 12 }, { wch: 12 }, { wch: 18 }];
  ws["!autofilter"] = { ref: `A1:${withName ? "E" : "D"}${table.length}` };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Davomat");
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Uint8Array);
}

/** Boshidagi belgi (BOM) va nuqtali vergul: Excel harflarni va ustunlarni to'g'ri ochadi */
export function periodCsv(lines: PeriodLine[], withName: boolean): string {
  const cell = (v: string) => {
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; // jadval dasturi uni formula deb bajarmasin
    return /[";\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  return "\uFEFF" + periodTable(lines, withName).map((row) => row.map(cell).join(";")).join("\r\n") + "\r\n";
}

function addSummarySheets(wb: XLSX.WorkBook, a: DailyReport): void {
  const dateLabel = dotDate(a.date);

  const summary = [
    ["Kunlik davomat hisoboti", dateLabel],
    [],
    ["Ko'rsatkich", "Soni"],
    ["Maktabdagi jami o'quvchi", a.counts.total],
    ["Bugun kelganlar", a.counts.arrived],
    ["Sababli kelmaganlar", a.counts.excusedAbsent],
    ["Sababsiz kelmaganlar", a.counts.unexcusedAbsent],
    ["Erta / ruxsatsiz ketganlar", a.counts.leftEarly],
    ["Chiqishi belgilanmaganlar", a.counts.noExit],
    ["Sababli (ruxsat bilan) ketganlar", a.counts.excusedOut],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), "Xulosa");

  const excused = [["#", "Sinf", "F.I.Sh.", "Sabab"],
    ...a.excused.map((e, i) => [i + 1, alifbo(e.class_name), alifbo(e.full_name), alifbo(normalizeReason(e.reason)) || "—"])];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(excused), "Sababli");

  const unexcused = [["#", "Sinf", "F.I.Sh.", "Chorakda qoldirilgan soat"],
    ...a.unexcused.map((e, i) => [i + 1, alifbo(e.class_name), alifbo(e.full_name), e.hours])];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(unexcused), "Sababsiz");

  const chronic = [["#", "Sinf", "F.I.Sh.", "Izoh"],
    ...a.chronic.map((e, i) => [i + 1, alifbo(e.class_name), alifbo(e.full_name), alifbo(e.note)])];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(chronic), "Muntazam");
}

/** Sababsiz soat chegarasidan o'tganlar — Word */
export function hourLimitDoc(rows: HourOffender[], sName: string, quarterStart: string, limit: number): string {
  const qStr = dotDate(quarterStart);
  const row = (cells: string[]) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
  const head = (cells: string[]) => `<tr>${cells.map((c) => `<th>${c}</th>`).join("")}</tr>`;
  const table =
    `<table class="list">${head(["#", "Maktab", "Sinf", "Familya, ism", "Qoldirilgan soat"])}` +
    rows.map((r, i) => row([String(i + 1), esc(sName), esc(r.class_name), esc(r.full_name), String(r.hours)])).join("") +
    `</table>`;
  return `<!doctype html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${limit} soat chegara</title>
<style>
  body { font-family: "Times New Roman", serif; font-size: 12pt; color: #111; }
  h1 { font-size: 16pt; text-align: center; margin: 0 0 2pt; }
  .sub { text-align: center; color: #555; margin: 0 0 12pt; }
  table { border-collapse: collapse; width: 100%; margin: 6pt 0; }
  table.list th, table.list td { border: 1px solid #bbb; padding: 4pt 6pt; font-size: 11pt; }
  table.list th { background: #eee; }
  table.list td:first-child { text-align: center; width: 28pt; }
  table.list td:last-child { text-align: center; font-weight: bold; }
</style></head>
<body>
  <h1>${limit} soat chegarasidan o'tgan o'quvchilar</h1>
  <div class="sub">${esc(sName)} · chorak: ${qStr} dan</div>
  ${table}
</body></html>`;
}

