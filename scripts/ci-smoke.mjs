// CI tekshiruvi: build natijasi va muhim fayllar to'liqmi.
// Ishga tushirish: node scripts/ci-smoke.mjs   (build'dan keyin)
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { checkAll } from "./check-aql.mjs";
import { checkSavollar } from "./check-savollar.mjs";

const root = path.resolve(import.meta.dirname, "..");
const fails = [];
const ok = (msg) => console.log("✅ " + msg);
const bad = (msg) => { console.error("❌ " + msg); fails.push(msg); };

// 1) Migratsiya ro'yxatidagi har bir fayl repoda bo'lishi shart (019 kabi yo'qolish xatosi takrorlanmasin)
const migrateSrc = fs.readFileSync(path.join(root, "artifacts/api-server/migrate.mjs"), "utf-8");
const listMatch = migrateSrc.match(/const SQL_FILES = \[([\s\S]*?)\];/);
if (!listMatch) bad("migrate.mjs ichida SQL_FILES ro'yxati topilmadi");
else {
  const files = [...listMatch[1].matchAll(/"([^"]+\.sql)"/g)].map((m) => m[1]);
  for (const f of files) {
    if (fs.existsSync(path.join(root, "migrations", f))) ok(`migratsiya bor: ${f}`);
    else bad(`migratsiya fayli yo'q: migrations/${f}`);
  }
}

// 2) Platforma build natijasi va Face ID modellari
const pub = path.join(root, "artifacts/platform/dist/public");
if (fs.existsSync(path.join(pub, "index.html"))) ok("platforma build: index.html bor");
else bad("platforma build topilmadi (artifacts/platform/dist/public/index.html)");
for (const m of [
  "tiny_face_detector_model.bin", "face_landmark_68_model.bin",
  "face_recognition_model.bin", "ssd_mobilenetv1_model.bin",
]) {
  const p = path.join(pub, "models", m);
  if (fs.existsSync(p) && fs.statSync(p).size > 0) ok(`Face ID model: ${m}`);
  else bad(`Face ID model yo'q yoki bo'sh: ${m}`);
}

// 3) API build natijasi
if (fs.existsSync(path.join(root, "artifacts/api-server/dist/index.mjs"))) ok("API build: index.mjs bor");
else bad("API build topilmadi (artifacts/api-server/dist/index.mjs)");

// 4) Har bir route fayli routes/index.ts ga ulangan bo'lishi shart (fayl bor-u, endpoint ishlamay qolishi takrorlanmasin)
const routesDir = path.join(root, "artifacts/api-server/src/routes");
const routesIndex = fs.readFileSync(path.join(routesDir, "index.ts"), "utf-8");
const modulesDir = path.join(root, "artifacts/api-server/src/modules");
const routeFiles = [
  // Router yaratmaydigan fayl (yo'naltiruvchi) ulanishi shart emas
  ...fs.readdirSync(routesDir).filter((f) => f.endsWith(".ts") && f !== "index.ts"
    && /\bRouter\(/.test(fs.readFileSync(path.join(routesDir, f), "utf-8"))).map((f) => `./${f}`),
  ...fs.readdirSync(modulesDir, { recursive: true }).filter((f) => f.endsWith(".routes.ts"))
    .map((f) => `../modules/${f.split(path.sep).join("/")}`),
];
for (const file of routeFiles) {
  const spec = file.slice(0, -3).replaceAll(".", "\\.");
  const imp = routesIndex.match(new RegExp(`^import (\\w+).* from "${spec}\\.js";`, "m"));
  if (imp && new RegExp(`^router\\.use\\(${imp[1]}\\);`, "m").test(routesIndex)) ok(`route ulangan: ${file}`);
  else bad(`route routes/index.ts ga ulanmagan: ${file}`);
}

// 4b) Bot manzili "Bunday manzil yo'q" javobidan oldin turishi shart (aks holda bot butunlay jim qoladi)
const appSrc = fs.readFileSync(path.join(root, "artifacts/api-server/src/app.ts"), "utf-8");
const botJoyi = appSrc.indexOf("app.use(BOT_YOLI, botYoli)"), yoqJoyi = appSrc.indexOf("Bunday manzil yo'q");
if (botJoyi > 0 && (yoqJoyi < 0 || botJoyi < yoqJoyi) && /botYoli\.use\(/.test(fs.readFileSync(path.join(root, "artifacts/api-server/src/bot/webhook.ts"), "utf-8"))) ok("bot manzili ochiq");
else bad("app.ts: bot manzili (BOT_YOLI) 404 javobidan oldin ulanmagan, bot javob bermaydi");

// 5) Endpointlar va sahifalar ro'yxati o'zgarmagan bo'lishi shart
const routesCheck = spawnSync(process.execPath, [path.join(root, "scripts/check-routes.mjs")], { stdio: "inherit" });
if (routesCheck.status !== 0) bad("route'lar ro'yxati scripts/routes.snapshot.txt bilan mos emas");

// 6) "Aql o'yinlari" savollarining javoblari to'g'ri bo'lishi shart
const { errs, info } = checkAll(path.join(root, "artifacts/platform/src/modules/brain/data"));
if (errs.length) errs.forEach(bad);
else ok("aql o'yinlari savollari: " + info);

// 7) Savollar banki: tuzilishi va hisobli javoblari
const bank = checkSavollar(path.join(root, "artifacts/api-server/src/modules/savollar"));
if (bank.errs.length) bank.errs.forEach(bad);
else ok("savollar banki: " + bank.info);

if (fails.length) { console.error(`\n${fails.length} ta tekshiruv muvaffaqiyatsiz.`); process.exit(1); }
console.log("\nHammasi o'tdi.");
