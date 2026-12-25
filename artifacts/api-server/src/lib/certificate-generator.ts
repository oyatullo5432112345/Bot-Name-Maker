// Kurs sertifikati: tayyor fon (scripts/sertifikat/fon.cjs) ustiga ism, maktab, sana va QR kod yoziladi.
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import qrcode from "qrcode-generator";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";

const ROLE_TEXTS: Record<string, string> = {
  oquvchi: "O'quvchilar uchun onlayn kursning",
  oqituvchi: "O'qituvchilar uchun onlayn kursning",
  sinf_rahbari: "Sinf rahbarlari uchun onlayn kursning",
  rahbariyat: "Maktab rahbariyati uchun onlayn kursning",
};

export interface SertifikatMalumoti {
  ism: string;
  /** Kurs roli: oquvchi, oqituvchi, sinf_rahbari, rahbariyat */
  rol: string;
  sana: string;
  /** Maktab nomi, masalan "4-maktab" */
  maktab: string;
  /** Tuman nomi "tumani" so'zisiz, masalan "Toshloq" */
  tuman: string | null;
  /** Tugatilgan modullar nomi */
  modullar: string[];
  kod: string;
  /** Haqiqiyligini tekshirish sahifasi manzili, QR kodga yoziladi. Sayt manzili sozlanmagan bo'lsa yo'q */
  tekshir: string | undefined;
}

const EN = 1200, BOYI = 849, KOK = "#1b2a6b", MATN = "#3b3f52", OLTIN = "#8a6316";

const esc = (t: string): string => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Matn eni sig'maguncha harf o'lchamini kichraytiradi. koef: harfning o'rtacha eni */
const olcham = (matn: string, eng: number, en: number, koef: number) => Math.min(eng, Math.floor((en / (Math.max(1, matn.length) * koef)) * 2) / 2);

function qrSVG(matn: string, x: number, y: number, en: number): string {
  const qr = qrcode(0, "M");
  qr.addData(matn);
  qr.make();
  const n = qr.getModuleCount(), k = en / (n + 4);
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
  return `<g transform="translate(${x} ${y})"><rect width="${en}" height="${en}" fill="#fff" stroke="${OLTIN}" stroke-width="1.2"/><path transform="scale(${k})" d="${d}" fill="#0d1533" shape-rendering="crispEdges"/></g>`;
}

/** Modul nomlari: bitta qatorga sig'masa, ikkita teng qatorga bo'linadi */
function qatorlar(nomlar: string[], sigim: number): string[] {
  const birlash = (n: string[]) => n.join("  •  "), yarim = Math.ceil(nomlar.length / 2);
  return birlash(nomlar).length <= sigim ? [birlash(nomlar)] : [birlash(nomlar.slice(0, yarim)), birlash(nomlar.slice(yarim))];
}

export function sertifikatSVG(p: SertifikatMalumoti): string {
  const tuman = p.tuman && !p.maktab.toLowerCase().includes(p.tuman.toLowerCase()) ? `${p.tuman} tumani, ` : "";
  const maktab = tuman + p.maktab;
  const matn = (y: number, olch: number, rang: string, m: string, boshqa = "", x = 600) =>
    `<text x="${x}" y="${y}" text-anchor="middle" font-size="${olch}" fill="${rang}" ${boshqa}>${esc(m)}</text>`;
  const qalin = 'font-weight="700"', ism = 'font-family="Playfair Display, DejaVu Sans" font-weight="700" font-style="italic"';
  const nomlar = qatorlar(p.modullar, 92);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${EN}" height="${BOYI}" viewBox="0 0 ${EN} ${BOYI}" font-family="Montserrat, DejaVu Sans" font-weight="500">
  ${matn(355, 18, MATN, "Sertifikat egasi")}
  ${matn(415, olcham(p.ism, 56, 900, 0.53), KOK, p.ism, ism)}
  <path d="M170 434H1030" stroke="${OLTIN}" stroke-width="1"/>
  ${matn(463, olcham(maktab, 18, 900, 0.62), MATN, maktab)}
  ${matn(502, 18, MATN, ROLE_TEXTS[p.rol] ?? "Onlayn kursning")}
  ${matn(532, 22, KOK, `${p.modullar.length} ta modulini to'liq tugatdi`, qalin)}
  ${nomlar.map((q, i) => matn(562 + i * 19, nomlar.length > 1 ? 13 : 14, OLTIN, q, `${qalin} xml:space="preserve"`)).join("")}

  ${matn(660, 20, KOK, p.sana, qalin, 300)}
  <path d="M190 670H410" stroke="${MATN}" stroke-width="1"/>
  ${matn(688, 13, MATN, "Berilgan sana", "", 300)}
  <path d="M190 731H410" stroke="${MATN}" stroke-width="1"/>
  ${matn(748, 13, MATN, "Maktab direktori imzosi", "", 300)}

  ${p.tekshir ? qrSVG(p.tekshir, 842, 612, 108) : ""}
  ${matn(738, 14, KOK, `№ ${p.kod}`, qalin, 896)}
  ${p.tekshir ? matn(755, 11, MATN, "Haqiqiyligini QR kod orqali tekshiring", "", 896) : ""}
</svg>`;
}

export const topAsset = (nom: string): string | undefined => [path.dirname(fileURLToPath(import.meta.url)), process.cwd()]
  .flatMap((d) => ["../assets", "../../assets", "artifacts/api-server/assets", "assets"].map((r) => path.resolve(d, r, nom)))
  .find((d) => existsSync(d));

export async function sertifikatRasmi(p: SertifikatMalumoti): Promise<Buffer> {
  const shrift = topAsset("fonts"), fon = topAsset("sertifikat/fon.jpg");
  if (!shrift || !fon) throw new Error("Sertifikat foni yoki shriftlari topilmadi");
  const yozuv = new Resvg(sertifikatSVG(p), {
    fitTo: { mode: "width", value: EN * 2 },
    font: { fontDirs: [shrift], loadSystemFonts: false, defaultFontFamily: "DejaVu Sans" },
  }).render().asPng();
  return sharp(fon).composite([{ input: Buffer.from(yozuv), blend: "multiply" }]).jpeg({ quality: 90 }).toBuffer();
}
