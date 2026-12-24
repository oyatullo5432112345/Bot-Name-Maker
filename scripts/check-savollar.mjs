// Savollar banki tekshiruvi: tuzilishi, takrorlar va hisobli savollarning javobi (`hisob` boshqatdan bajariladi).
// Ishga tushirish: node scripts/check-savollar.mjs   (ci-smoke.mjs ham chaqiradi)
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const qator = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const ekub = (a, b) => (b ? ekub(b, a % b) : a);
const mos = (variantlar, shart) => Object.entries(variantlar).filter(([, v]) => shart(v)).map(([k]) => k).join(" | ");
const yordam = {
  qator, ekub,
  ekuk: (a, b) => (a * b) / ekub(a, b),
  yigindi: (a, b, f) => qator(a, b).reduce((s, n) => s + f(n), 0),
  butun: (f) => qator(-1000, 1000).filter(f),
  yech: (f) => qator(-1000, 1000).filter(f).join(" | "),
  manfiy: (n) => String(n).replace("-", "−"),
  // Variantlardan aynan bittasi mos kelishi kerak, aks holda natija " | " bilan chiqadi va xato bo'ladi
  soni: (n, v) => mos(v, (x) => Math.abs(x - n) < 1e-9),
  teng: (f, v) => mos(v, (g) => qator(-9, 9).every((x) => f(x) === g(x))),
  oraliq: (f, v) => mos(v, (g) => qator(-900, 900).every((x) => f(x / 100) === g(x / 100))),
};
const hisobla = (ifoda) => String(new Function(...Object.keys(yordam), `return (${ifoda})`)(...Object.values(yordam))).replace(/^-/, "−");

export function checkSavollar(papka) {
  const errs = [], idlar = new Set(), matnlar = new Set();
  const soni = { jami: 0, hisob: 0, manba: 0, kutmoqda: 0 };
  for (const tur of ["monitoring", "olimpiada", "zakovat"]) {
    for (const s of JSON.parse(fs.readFileSync(path.join(papka, tur + ".json"), "utf8"))) {
      const xato = (m) => errs.push(`savollar banki ${tur} ${s.id}: ${m}`);
      soni.jami++;
      if (!s.id || idlar.has(s.id)) xato("id yo'q yoki takror");
      idlar.add(s.id);
      const matn = String(s.savol ?? "").trim().toLowerCase();
      if (matn.length < 5 || matnlar.has(matn)) xato("savol bo'sh yoki takror");
      matnlar.add(matn);
      if (!s.mavzu || !["oson", "orta", "qiyin"].includes(s.qiyinlik)) xato("mavzu yoki qiyinlik noto'g'ri");
      let javob = s.javob;
      if (tur !== "zakovat") {
        if (!s.fan || !(s.sinf >= 1 && s.sinf <= 11)) xato("fan yoki sinf noto'g'ri");
        if (!Array.isArray(s.variantlar) || s.variantlar.length !== 4 || new Set(s.variantlar.map((v) => v.trim())).size !== 4) xato("4 ta har xil variant bo'lishi kerak");
        javob = s.variantlar?.[s.togri];
      }
      if (typeof javob !== "string" || !javob.trim()) xato("to'g'ri javob yo'q");
      if (s.holat === "tekshirish kerak") { soni.kutmoqda++; continue; }
      if (s.holat !== "tekshirilgan") xato("holat noto'g'ri");
      if (s.hisob) {
        soni.hisob++;
        try { const n = hisobla(s.hisob); if (n !== javob) xato(`hisobda ${n}, faylda ${javob}`); } catch (e) { xato("hisob bajarilmadi: " + e.message); }
      } else if (s.manba) soni.manba++;
      else xato("tekshirilgan deyilgan, lekin hisob ham, manba ham yo'q");
    }
  }
  return { errs, info: `${soni.jami} ta savol: ${soni.hisob} hisoblangan, ${soni.manba} manbali, ${soni.kutmoqda} tekshirish kerak` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { errs, info } = checkSavollar(path.resolve(import.meta.dirname, "../artifacts/api-server/src/modules/savollar"));
  errs.forEach((e) => console.error("❌ " + e));
  if (errs.length) process.exit(1);
  console.log("✅ Savollar banki: " + info);
}
