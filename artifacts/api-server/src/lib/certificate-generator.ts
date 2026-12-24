import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import qrcode from "qrcode-generator";
import { Resvg } from "@resvg/resvg-js";
import { muhrSVG } from "./muhr.js";

const ROLE_TEXTS: Record<string, string> = {
  student: "O'quvchi",
  teacher: "O'qituvchi",
  sinf_rahbari: "Sinf rahbari",
  director: "Direktor",
  zam_direktor: "MMTB",
  zavuch: "O'quv ishlari mudiri",
  kutubxonachi: "Kutubxonachi",
  admin: "Administrator",
};

function esc(t: string): string {
  return t
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export interface CertParams {
  fullName: string;
  role: string;
  className?: string;
  subjects?: string[];
  date: string;
  /** Maktab nomi, masalan "4-maktab" */
  school: string;
  /** Tuman nomi "tumani" so'zisiz, masalan "Toshloq" */
  tuman?: string | null;
  /** Onlayn kurs sertifikati. `tekshir`: haqiqiyligini tekshirish sahifasi manzili, QR kodga yoziladi */
  course?: { name: string; code: string; tekshir?: string; modul?: { ball: number; jami: number } };
}

const YASHIL = "#0f5132", OCH = "#146c43", OLTIN = "#c89d3c";

/** Matn eni sig'maguncha harf o'lchamini kichraytiradi (DejaVu Sans Bold o'rtacha eni 0,7) */
const olcham = (matn: string, eng: number, en: number) => Math.min(eng, Math.floor(en / (Math.max(1, matn.length) * 0.7)));

function qrSVG(matn: string, x: number, y: number, en: number): string {
  const qr = qrcode(0, "M");
  qr.addData(matn);
  qr.make();
  const n = qr.getModuleCount(), k = en / (n + 4);
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
  return `<g transform="translate(${x} ${y})"><rect width="${en}" height="${en}" rx="6" fill="#fff" stroke="${OLTIN}" stroke-width="1.5"/><path transform="scale(${k})" d="${d}" fill="${YASHIL}" shape-rendering="crispEdges"/></g>`;
}

/** Burchak bezagi: chapdagi yuqori burchak chiziladi, qolganlari aks ettiriladi */
const burchaklar = [[1, 1, 0, 0], [-1, 1, 1200, 0], [1, -1, 0, 840], [-1, -1, 1200, 840]].map(([sx, sy, x, y]) =>
  `<g transform="translate(${x} ${y}) scale(${sx} ${sy})" fill="none" stroke="${OLTIN}" stroke-width="2.5" stroke-linecap="round">
    <path d="M40,118 V62 Q40,40 62,40 H118"/><path d="M50,96 Q50,50 96,50"/><path d="M40,78 Q66,66 78,40" stroke-width="1.5"/><circle cx="59" cy="59" r="4.5" fill="${OLTIN}" stroke="none"/></g>`).join("");

export function generateCertificateSVG(p: CertParams): string {
  const rol = ROLE_TEXTS[p.role] ?? p.role;
  const tuman = p.tuman && !p.school.toLowerCase().includes(p.tuman.toLowerCase()) ? `${p.tuman} tumani` : "";
  const { course } = p, modul = course?.modul;
  const maktabQatori = [tuman, p.school].filter(Boolean).join(" — ") + (course ? "da onlayn kursni tamomlagan" : "");
  const asosiy = !course ? rol : modul ? `"${course.name}" modulini tugatgani uchun` : `"${course.name}"ni tugatgani uchun`;
  const qoshimcha = modul ? `${rol}. Yakuniy tekshiruv: ${modul.ball}/${modul.jami}`
    : course ? rol
    : p.role === "student" ? (p.className ? `${p.className} sinf` : "") : (p.subjects ?? []).slice(0, 5).join(", ");
  const sarlavha = p.school.toUpperCase();
  const matn = (y: number, olch: number, rang: string, m: string, boshqa = "") =>
    `<text x="600" y="${y}" text-anchor="middle" font-size="${olch}" fill="${rang}" ${boshqa}>${esc(m)}</text>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="840" viewBox="0 0 1200 840" font-family="DejaVu Sans,Arial,sans-serif">
  <defs>
    <linearGradient id="fon" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e9f4ec"/></linearGradient>
    <linearGradient id="bosh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${YASHIL}"/><stop offset="0.5" stop-color="${OCH}"/><stop offset="1" stop-color="${YASHIL}"/></linearGradient>
  </defs>
  <rect width="1200" height="840" fill="#f2f8f4"/>
  <rect x="22" y="22" width="1156" height="796" fill="url(#fon)"/>
  <g fill="none">
    <rect x="8" y="8" width="1184" height="824" stroke="${YASHIL}" stroke-width="10"/>
    <rect x="20" y="20" width="1160" height="800" stroke="${OLTIN}" stroke-width="3"/>
    <rect x="28" y="28" width="1144" height="784" stroke="${OCH}" stroke-width="1.2"/>
  </g>
  ${burchaklar}

  <path d="M150,28 H1050 V120 L1026,140 H174 L150,120 Z" fill="url(#bosh)"/>
  <path d="M150,120 L174,140 H1026 L1050,120" fill="none" stroke="${OLTIN}" stroke-width="3"/>
  ${matn(79, olcham(sarlavha, 32, 780), "#ffffff", sarlavha, 'font-weight="bold" letter-spacing="1"')}
  ${matn(116, 19, "#f3d98b", "★ ★ ★   TA'LIM PLATFORMASI   ★ ★ ★", 'letter-spacing="3" xml:space="preserve"')}

  ${matn(222, 66, YASHIL, "SERTIFIKAT", 'font-weight="bold" letter-spacing="13"')}
  <path d="M300,246 H570 M630,246 H900" stroke="${OLTIN}" stroke-width="2.5"/><path d="M600,236 l10,10 l-10,10 l-10,-10 z" fill="${OLTIN}"/>

  ${matn(294, 21, "#4b5a52", "Ushbu sertifikat")}
  ${matn(356, olcham(p.fullName, 50, 1000), YASHIL, p.fullName, 'font-weight="bold"')}
  ${matn(400, 21, "#4b5a52", "ga beriladi")}
  ${matn(446, olcham(maktabQatori, 23, 1050), "#27382f", maktabQatori)}
  ${matn(496, olcham(asosiy, 30, 1040), OCH, asosiy, 'font-weight="bold"')}
  ${qoshimcha ? matn(534, olcham(qoshimcha, 20, 900), "#4b5a52", qoshimcha) : ""}
  ${matn(570, 20, "#27382f", `Sana: ${p.date}`)}

  <!-- Imzo: chiziq ustida ruchka belgisi, imzoni direktor o'zi qo'yadi -->
  <g fill="none" stroke="${YASHIL}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M136,722 l5,-17 l31,-31 l12,12 l-31,31 z M164,682 l12,12 M136,722 l10,-10"/></g>
  <path d="M130,734 H400 M800,734 H1070" stroke="#33463b" stroke-width="1.6"/>
  <g font-size="17" fill="#4b5a52" text-anchor="middle"><text x="265" y="760">Maktab direktori</text><text x="935" y="760">Muhr / M.O'.</text></g>
  ${muhrSVG(935, 641)}

  ${course?.tekshir ? qrSVG(course.tekshir, 538, 592, 124) : ""}
  ${course ? matn(738, 15, "#27382f", `№ ${course.code}`, 'font-weight="bold"') : ""}
  ${course?.tekshir ? matn(758, 13.5, "#4b5a52", "Haqiqiyligini QR kod orqali tekshiring") : ""}
  ${matn(796, 19, YASHIL, "Ta'lim platformasi tomonidan berildi", 'font-weight="bold"')}
</svg>`;
}

// Serverda shrift bo'lmasa ham matn ko'rinishi uchun repodagi DejaVu ishlatiladi
const FONT_DIR = [path.dirname(fileURLToPath(import.meta.url)), process.cwd()]
  .flatMap((d) => ["../assets/fonts", "../../assets/fonts", "artifacts/api-server/assets/fonts", "assets/fonts"].map((r) => path.resolve(d, r)))
  .find((d) => existsSync(d));

export async function generateCertificatePNG(p: CertParams): Promise<Buffer> {
  const svg = generateCertificateSVG(p);
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: 2400 },
    ...(FONT_DIR ? { font: { fontDirs: [FONT_DIR], loadSystemFonts: false, defaultFontFamily: "DejaVu Sans" } } : {}),
  });
  const rendered = resvg.render();
  return Buffer.from(rendered.asPng());
}

export function todayUzDate(): string {
  const now = new Date();
  const uz = new Date(now.getTime() + 5 * 60 * 60 * 1000);
  const d = uz.getUTCDate().toString().padStart(2, "0");
  const m = (uz.getUTCMonth() + 1).toString().padStart(2, "0");
  const y = uz.getUTCFullYear();
  return `${d}.${m}.${y}`;
}
