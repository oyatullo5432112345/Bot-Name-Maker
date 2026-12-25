// Umumiy fond kitoblarini yasaydi: matn/<fayl>.txt + kitoblar.json -> PDF, muqova va api-server uchun fond.json
//   Ishga tushirish: node scripts/kitoblar/yasa.mjs [fayl ...]   (fayl berilmasa, hammasi)
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { muqova, tasma } from "./muqova.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const joy = import.meta.dirname, ildiz = path.join(joy, "../..");
const CHIQISH = path.join(ildiz, "artifacts/platform/public/kitoblar");
const FOND = path.join(ildiz, "artifacts/api-server/src/modules/library/fond.json");
const kitoblar = JSON.parse(readFileSync(path.join(joy, "kitoblar.json"), "utf8"));
const tanlangan = process.argv.slice(2);

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const b64 = (f) => readFileSync(path.join(joy, "shrift", f)).toString("base64");
const shriftlar = [["400", "normal"], ["400", "italic"], ["700", "normal"]].flatMap(([w, s]) => [["latin", "U+0000-024F,U+2000-206F"], ["latin-ext", "U+0250-02FF,U+1E00-1EFF"]]
  .map(([q, r]) => `@font-face{font-family:Literata;font-weight:${w};font-style:${s};unicode-range:${r};src:url(data:font/woff2;base64,${b64(`literata-${q}-${w}-${s}.woff2`)})}`)).join("");

/** `# ` bob, `## ` ichki sarlavha, `| ` she'r satri, `* ` izoh, `! rasm.jpg | izoh` rasm, qolgani abzas */
const rasmUrl = (f) => `data:image/jpeg;base64,${readFileSync(path.join(joy, "rasm", f)).toString("base64")}`;
/** Och qog'ozli muqovada asosiy rang och bo'ladi: bob nomi to'q rangda yoziladi */
const bobRangi = ({ muqova: { uslub, rang } }) => rang[uslub === "oq" ? 1 : 0];
function html(matn, rang) {
  const bob = tasma(rang);
  return matn.trim().split(/\n\s*\n/).map((b) => {
    if (b.startsWith("## ")) return `<h3>${esc(b.slice(3))}</h3>`;
    if (b.startsWith("# ")) return `<h2>${bob}${esc(b.slice(2))}</h2>`;
    if (b.startsWith("! ")) { const [f, izoh = ""] = b.slice(2).split("|").map((q) => q.trim()); return `<figure><img src="${rasmUrl(f)}"><figcaption>${esc(izoh)}</figcaption></figure>`; }
    if (b.startsWith("| ")) return `<p class="sher">${b.split("\n").map((q) => `<span>${esc(q.replace(/^\| ?/, ""))}</span>`).join("")}</p>`;
    if (b.startsWith("* ")) return `<p class="izoh">${esc(b.slice(2))}</p>`;
    return `<p${b.length < 60 ? ' class="qisqa"' : ""}>${esc(b.replace(/\n/g, " "))}</p>`;
  }).join("\n");
}

const CSS = `${shriftlar}
@page{size:120mm 180mm;margin:14mm 12mm 16mm;@bottom-center{content:counter(page);font:9pt Literata;color:#777}}
@page:first{margin:0;@bottom-center{content:none}}
*{box-sizing:border-box}body{margin:0;font:13pt/1.55 Literata,serif;color:#1c1917}
.muqova{width:120mm;height:179.8mm;break-after:page;overflow:hidden}.muqova svg{display:block;width:100%;height:100%}
.haqida{break-after:page;font-size:10.5pt;line-height:1.5;color:#444}.haqida h1{font-size:19pt;line-height:1.2;margin:22mm 0 2mm;color:#111}
h2{break-before:page;break-after:avoid;font-size:17pt;line-height:1.25;margin:0 0 7mm;text-align:center;text-wrap:balance}h2.bosh{break-before:auto}
h3{break-after:avoid;font-size:14pt;line-height:1.3;margin:7mm 0 3mm;text-align:center}
p{margin:0 0 2.2mm;text-indent:5mm;orphans:2;widows:2;overflow-wrap:break-word}
.sher{text-indent:0;margin:3mm 0 4mm;break-inside:avoid;font-size:12pt;line-height:1.5}.sher span{display:block;padding-left:6mm;text-indent:-6mm}.izoh{text-indent:0;font-size:10pt;color:#555;font-style:italic}
.haqida p{text-indent:0}
h2{color:var(--r)}h3{color:var(--r)}.tasma{display:block;width:62mm;height:8.3mm;margin:0 auto 3mm}
h2+p:not(.sher,.izoh,.qisqa)::first-letter,h2+h3+p:not(.sher,.izoh,.qisqa)::first-letter{float:left;font-size:35pt;line-height:.86;font-weight:700;color:var(--r);padding:1mm 1.6mm 0 0}h2+p,h2+h3+p{text-indent:0}
figure{margin:4mm 0 5mm;break-inside:avoid;text-align:center}figure img{display:block;max-width:100%;max-height:112mm;margin:0 auto;border-radius:2mm;border:.4mm solid var(--r)}figcaption{font-size:9.5pt;line-height:1.35;color:#555;margin-top:2mm}`;

const brauzer = await chromium.launch();
const eski = existsSync(FOND) ? JSON.parse(readFileSync(FOND, "utf8")) : [];
const fond = [];
for (const k of kitoblar) {
  const oldin = eski.find((e) => e.id === k.id);
  let { sahifa, v } = oldin ?? {};
  if (!oldin || !tanlangan.length || tanlangan.includes(k.fayl)) {
    const matn = html(readFileSync(path.join(joy, "matn", `${k.fayl}.txt`), "utf8"), bobRangi(k)).replace("<h2>", '<h2 class="bosh">');
    const rasm = muqova(k, `<style>${shriftlar}</style>`, rasmUrl(`${k.fayl}.jpg`));
    const p = await brauzer.newPage({ viewport: { width: 480, height: 720 } });
    await p.setContent(`<!doctype html><html lang="uz"><head><meta charset="utf-8"><title>${esc(k.nom)}</title><style>${CSS}:root{--r:${bobRangi(k)}}</style></head><body>
<div class="muqova">${rasm}</div>
<section class="haqida"><h1>${esc(k.nom)}</h1><p>${esc(k.muallif)}</p><p>${esc(k.tavsif)}</p><p>Manba: ${esc(k.manba)}.<br>${esc(k.huquq)}</p><p>Muqovada: ${esc(k.muqova.izoh)}. Metropolitan san’at muzeyi (CC0).</p></section>
${matn}</body></html>`);
    await p.evaluate(() => document.fonts.ready);
    const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true, outline: true, tagged: true });
    await p.close();
    writeFileSync(path.join(CHIQISH, `${k.fayl}.pdf`), pdf);
    sahifa = (pdf.toString("latin1").match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length;
    v = createHash("sha1").update(readFileSync(path.join(joy, "matn", `${k.fayl}.txt`))).update(JSON.stringify(k)).update(readFileSync(path.join(joy, "yasa.mjs"))).update(readFileSync(path.join(joy, "muqova.mjs"))).update(readFileSync(path.join(joy, "rasm", `${k.fayl}.jpg`))).digest("hex").slice(0, 8);
    const m = await brauzer.newPage({ viewport: { width: 480, height: 720 } });
    await m.setContent(`<!doctype html><body style="margin:0">${rasm}</body>`);
    await m.addStyleTag({ content: "svg{display:block;width:480px;height:720px}" });
    await m.evaluate(() => document.fonts.ready);
    const png = await m.screenshot();
    await m.close();
    const sharp = createRequire(path.join(ildiz, "artifacts/api-server/package.json"))("sharp");
    await sharp(png).webp({ quality: 82 }).toFile(path.join(CHIQISH, `${k.fayl}.webp`));
    console.log(k.fayl, `${sahifa} sahifa`, `${Math.round(pdf.length / 1024)} KB`);
  }
  const { huquq: _, muqova: _m, ...qolgan } = k;
  fond.push({ ...qolgan, sahifa, v });
}
await brauzer.close();
writeFileSync(FOND, JSON.stringify(fond, null, 1) + "\n");
