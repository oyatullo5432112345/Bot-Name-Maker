// Bazadagi barcha matnli ustunlarni eski o'zbek lotin yozuvidan yangi alifboga o'tkazadi.
//   node scripts/alifbo-migrate.mjs            — QURUQ SINOV: faqat nechta qator o'zgarishini hisoblaydi
//   node scripts/alifbo-migrate.mjs --apply    — zaxira (JSON) yozib, o'zgartiradi
// Login, parol, token, telefon, URL va boshqa texnik ustunlarga TEGMAYDI.
import pg from "pg";
import fs from "node:fs";

const APPLY = process.argv.includes("--apply");
const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL kerak"); process.exit(1); }

// Alifbo qoidalari (lib/alifbo.ts bilan bir xil)
const RULES = [
  [/Ch/g, "Ç"], [/CH/g, "Ç"], [/ch/g, "ç"],
  [/Sh/g, "Ş"], [/SH/g, "Ş"], [/sh/g, "ş"],
  [/O['ʻ’`]/g, "Ö"], [/o['ʻ’`]/g, "ö"],
  [/G['ʻ’`]/g, "Ğ"], [/g['ʻ’`]/g, "ğ"],
];
const convert = (t) => { let o = t; for (const [re, to] of RULES) o = o.replace(re, to); return o; };

// Texnik ustunlar — o'zgartirilmaydi
const SKIP = /(pass|token|secret|hash|login|telegram|phone|tel|url|key|code|email|mail|id$|_id$|uuid|otp|salt|cookie|session|ip|device|iso|date|time|color|hex|slug)/i;
const SKIP_TABLES = /^(drizzle|_|pg_|schema_)/i;

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();

const cols = (await client.query(`
  SELECT table_name, column_name FROM information_schema.columns
   WHERE table_schema = 'public' AND data_type IN ('text','character varying','character')
   ORDER BY table_name, ordinal_position`)).rows
  .filter((r) => !SKIP_TABLES.test(r.table_name) && !SKIP.test(r.column_name));

let total = 0;
// Har jadval uchun: bitta SELECT (ctid + barcha matnli ustunlar), so'ng har qator BIR MARTA yangilanadi.
// (ctid qator yangilanganda o'zgaradi — shuning uchun ustunlarni alohida-alohida yangilab bo'lmaydi.)
const plan = [];
const byTable = new Map();
for (const { table_name: t, column_name: c } of cols) {
  if (!byTable.has(t)) byTable.set(t, []);
  byTable.get(t).push(c);
}
for (const [t, columns] of byTable) {
  const selectList = ["ctid::text AS __k", ...columns.map((c) => `"${c}" AS "${c}"`)].join(", ");
  const rows = (await client.query(`SELECT ${selectList} FROM "${t}"`)).rows;
  const updates = [];
  for (const r of rows) {
    const set = {};
    for (const c of columns) {
      const v = r[c];
      if (typeof v === "string" && v && convert(v) !== v) set[c] = convert(v);
    }
    if (Object.keys(set).length) updates.push({ k: r.__k, old: Object.fromEntries(Object.keys(set).map((c) => [c, r[c]])), set });
  }
  if (updates.length) {
    plan.push({ table: t, updates });
    total += updates.length;
  }
}

console.log(`Tekshirildi: ${cols.length} ustun. O'zgarishi kerak: ${total} qator.`);
for (const p of plan) console.log(`  ${p.table}: ${p.updates.length} qator`);
if (!APPLY) { console.log("Quruq sinov. O'zgartirish uchun --apply bilan qayta ishga tushiring."); await client.end(); process.exit(0); }

// Zaxira: o'zgarishdan oldin eski qiymatlar
const backupPath = `alifbo-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
fs.writeFileSync(backupPath, JSON.stringify(plan.map((p) => ({ table: p.table, rows: p.updates.map((u) => ({ k: u.k, old: u.old })) })), null, 2));
console.log(`Zaxira yozildi: ${backupPath}`);

await client.query("BEGIN");
try {
  for (const p of plan) {
    for (const u of p.updates) {
      const keys = Object.keys(u.set);
      const assigns = keys.map((c, i) => `"${c}" = $${i + 1}`).join(", ");
      const vals = keys.map((c) => u.set[c]);
      const res = await client.query(`UPDATE "${p.table}" SET ${assigns} WHERE ctid = $${keys.length + 1}::tid`, [...vals, u.k]);
      if (res.rowCount !== 1) throw new Error(`${p.table}: qator topilmadi (${u.k})`);
    }
  }
  await client.query("COMMIT");
  console.log(`Tayyor: ${total} qator yangilandi.`);
} catch (err) {
  await client.query("ROLLBACK");
  console.error("Xato, o'zgarish bekor qilindi:", err.message);
  process.exitCode = 1;
}
await client.end();
