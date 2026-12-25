// A4 varaq: jadvalli rasmiy hujjat. SVG'dan rasm, rasmdan bir betli PDF chiqadi, shuning uchun hamma telefonda bir xil ko'rinadi.
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import { topAsset } from "./certificate-generator.js";

export interface Katak { nom: string; matn: string[] }
export interface VaraqMalumoti { tashkilot: string; sarlavha: string; ostida: string[]; kataklar: Katak[]; izoh: string[]; imzolar: string[] }

const EN = 1000, BOYI = 1414, CHET = 60, YARIM = (EN - CHET * 2) / 2;
const esc = (t: string): string => t.replace(/[^\t\n\r\x20-\uFFFD]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** So'zlarni katak eniga sig'diradi; juda uzun so'z bo'linadi */
function qatorla(s: string, sigim: number): string[] {
  const q: string[] = [];
  let joriy = "";
  for (const xom of s.trim().split(/\s+/)) for (const soz of xom.match(new RegExp(`.{1,${sigim}}`, "gu")) ?? []) {
    if (joriy && joriy.length + soz.length + 1 > sigim) { q.push(joriy); joriy = soz; } else joriy = joriy ? `${joriy} ${soz}` : soz;
  }
  return joriy ? [...q, joriy] : q;
}

export function varaqSVG(v: VaraqMalumoti): string {
  const yoz = (x: number, y: number, olch: number, m: string, boshqa = "") => `<text x="${x}" y="${y}" font-size="${olch}" ${boshqa}>${esc(m)}</text>`;
  const orta = 'text-anchor="middle"', qalin = 'font-weight="700"', chiq: string[] = [];
  let y = 80;
  for (const q of qatorla(v.tashkilot, 60)) { chiq.push(yoz(EN / 2, y, 21, q, `${orta} ${qalin}`)); y += 30; }
  y += 44;
  for (const q of qatorla(v.sarlavha, 40)) { chiq.push(yoz(EN / 2, y, 31, q, `${orta} ${qalin}`)); y += 40; }
  for (const q of v.ostida) { chiq.push(yoz(EN / 2, y, 20, q, orta)); y += 30; }
  y += 20;
  for (let i = 0; i < v.kataklar.length; i += 2) {
    const juft = v.kataklar.slice(i, i + 2).map((k) => ({ nom: k.nom, q: k.matn.flatMap((m) => qatorla(m, 32)) }));
    const h = Math.max(...juft.map((k) => 58 + Math.max(1, k.q.length) * 28));
    juft.forEach((k, j) => {
      const x = CHET + j * YARIM;
      chiq.push(`<rect x="${x}" y="${y}" width="${YARIM}" height="${h}" fill="none" stroke="#111" stroke-width="1.6"/>`,
        `<path d="M${x + 48} ${y}v${h}" stroke="#111" stroke-width="1.6"/>`, yoz(x + 24, y + h / 2 + 6, 18, String(i + j + 1), orta),
        yoz(x + 62, y + 32, 18, k.nom, qalin), ...(k.q.length ? k.q : ["-"]).map((q, n) => yoz(x + 62, y + 62 + n * 28, 19, q)));
    });
    y += h;
  }
  y += 44;
  for (const i of v.izoh) for (const q of qatorla(i, 98)) { chiq.push(yoz(CHET, y, 17, q)); y += 25; }
  y = Math.max(y + 80, 900);
  for (const i of v.imzolar) { chiq.push(yoz(CHET, y, 19, i), `<path d="M${CHET + 330} ${y + 4}H${EN - CHET - 200}" stroke="#111" stroke-width="1.4"/>`); y += 58; }
  chiq.push(yoz(EN - CHET - 100, y - 58, 17, "M.O'.", `${orta} fill="#555"`));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${EN}" height="${BOYI}" viewBox="0 0 ${EN} ${BOYI}" font-family="Montserrat, DejaVu Sans" font-weight="500" fill="#111"><rect width="${EN}" height="${BOYI}" fill="#fff"/>${chiq.join("")}</svg>`;
}

export async function varaqRasmi(v: VaraqMalumoti): Promise<Buffer> {
  const shrift = topAsset("fonts");
  if (!shrift) throw new Error("Hujjat shriftlari topilmadi");
  const png = new Resvg(varaqSVG(v), { fitTo: { mode: "width", value: 1654 }, font: { fontDirs: [shrift], loadSystemFonts: false, defaultFontFamily: "DejaVu Sans" } }).render().asPng();
  return sharp(png).jpeg({ quality: 86 }).toBuffer();
}

/** Bitta rasmli, bir betli A4 PDF */
export async function rasmdanPdf(jpeg: Buffer): Promise<Buffer> {
  const { width, height } = await sharp(jpeg).metadata();
  const chiz = "q 595.28 0 0 841.89 0 0 cm /R Do Q";
  const obyektlar: Buffer[] = [
    "<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /R 4 0 R >> >> /Contents 5 0 R >>",
  ].map((s) => Buffer.from(s));
  obyektlar.push(Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`), jpeg, Buffer.from("\nendstream")]));
  obyektlar.push(Buffer.from(`<< /Length ${chiz.length} >>\nstream\n${chiz}\nendstream`));
  const qismlar = [Buffer.from("%PDF-1.4\n")], joylar: number[] = [];
  let n = qismlar[0]!.length;
  obyektlar.forEach((o, i) => {
    const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), o, Buffer.from("\nendobj\n")]);
    joylar.push(n); n += b.length; qismlar.push(b);
  });
  qismlar.push(Buffer.from(`xref\n0 ${obyektlar.length + 1}\n0000000000 65535 f \n${joylar.map((j) => `${String(j).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${obyektlar.length + 1} /Root 1 0 R >>\nstartxref\n${n}\n%%EOF\n`));
  return Buffer.concat(qismlar);
}
