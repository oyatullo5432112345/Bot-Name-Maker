// API endpointlari va sahifa yo'llari kutilmaganda o'zgarmaganini tekshiradi.
//   node scripts/check-routes.mjs            — scripts/routes.snapshot.txt bilan solishtiradi
//   node scripts/check-routes.mjs --update   — ataylab o'zgartirilganda ro'yxatni yangilaydi
// Bazaga ulanmaydi: lib/db o'rniga bo'sh qolip qo'yiladi.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
const api = path.join(root, "artifacts/api-server");
const snapshotFile = path.join(root, "scripts/routes.snapshot.txt");
const { build } = createRequire(path.join(api, "package.json"))("esbuild");

// Haqiqiy kalit va manzillar bu jarayonga ta'sir qilmasin
for (const k of ["DATABASE_URL", "TELEGRAM_BOT_TOKEN", "ADMIN_ID"]) delete process.env[k];
process.env.TOKEN_SECRET = process.env.SESSION_SECRET = "route-tekshiruvi";
process.env.LOG_LEVEL = "silent";
process.env.NODE_ENV = "production"; // logger alohida worker ochmasin

const outfile = path.join(api, "dist", `.routes-check-${process.pid}.mjs`);
let router;
try {
  await build({
    entryPoints: [path.join(api, "src/routes/index.ts")],
    outfile, bundle: true, platform: "node", format: "esm", logLevel: "error",
    external: ["sharp", "@resvg/resvg-js", "grammy", "ws", "pg", "*.node"],
    banner: { js: 'import { createRequire as __r } from "node:module"; globalThis.require = __r(import.meta.url); globalThis.__dirname = import.meta.dirname; globalThis.__filename = import.meta.filename;' },
    plugins: [{
      name: "bazasiz",
      setup(b) {
        b.onLoad({ filter: /[\\/]api-server[\\/]src[\\/]lib[\\/]db\.ts$/ }, () => ({
          loader: "js",
          contents: `
            export const query = async () => [];
            export const queryOne = async () => null;
            export const queryCount = async () => 0;
            export const inTransaction = async () => null;
            export const pool = { query: async () => ({ rows: [], rowCount: 0 }), on() {},
              connect: async () => ({ query: async () => ({ rows: [], rowCount: 0 }), release() {} }) };`,
        }));
      },
    }],
  });
  router = (await import(pathToFileURL(outfile).href)).default;
} finally {
  fs.rmSync(outfile, { force: true });
}

// Ro'yxatdan o'tish tartibi bo'yicha barcha endpointlar
const routes = [];
const walk = (stack) => {
  for (const layer of stack) {
    if (layer.route) {
      for (const method of Object.keys(layer.route.methods)) {
        routes.push({ method: method.toUpperCase(), path: layer.route.path, guards: layer.route.stack.map((l) => l.name.replace(/\d+$/, "")).filter((n) => /^require/.test(n)).join(",") });
      }
    } else if (layer.handle?.stack) walk(layer.handle.stack);
  }
};
walk(router.stack);

// Bir so'rovga ikkita endpoint mos kelsa, qaysi biri oldin turgani muhim
const isParam = (s) => s.startsWith(":");
const overlaps = (a, b) => {
  const x = a.split("/"), y = b.split("/");
  return x.length === y.length && x.every((s, i) => s === y[i] || isParam(s) || isParam(y[i]));
};
const order = [];
routes.forEach((a, i) => routes.slice(i + 1).forEach((b) => {
  if (a.method === b.method && overlaps(a.path, b.path)) order.push(`${a.method} ${a.path}  <  ${b.path}`);
}));

const app = fs.readFileSync(path.join(root, "artifacts/platform/src/App.tsx"), "utf-8");
const pages = [...app.matchAll(/<Route path="([^"]+)">([\s\S]*?)<\/Route>/g)]
  .map((m) => `${m[1]}  ${m[2].replace(/\s+/g, " ").trim()}`);

const text = [
  "# Avtomatik yaratiladi: node scripts/check-routes.mjs --update",
  "", `## API endpointlari (metod, yo'l, himoya middleware'i; "-" — tekshiruv handler ichida yoki ochiq)`,
  ...routes.map((r) => `${r.method} ${r.path}  ${r.guards || "-"}`).sort(),
  "", "## Tartibi muhim endpointlar (chapdagisi oldin turadi)", ...order.sort(),
  "", "## Sahifalar (tartibi bilan)", ...pages, "",
].join("\n");

if (process.argv.includes("--update")) {
  fs.writeFileSync(snapshotFile, text);
  console.log(`✅ Yangilandi: ${routes.length} endpoint, ${pages.length} sahifa`);
  process.exit(0);
}

const before = fs.readFileSync(snapshotFile, "utf-8");
if (before === text) {
  console.log(`✅ route'lar o'zgarmagan: ${routes.length} endpoint, ${pages.length} sahifa`);
  process.exit(0);
}
const old = before.split("\n"), now = text.split("\n");
for (const l of old.filter((l) => !now.includes(l))) console.error("❌ yo'qoldi: " + l);
for (const l of now.filter((l) => !old.includes(l))) console.error("❌ yangi:    " + l);
console.error("Route'lar yoki ularning tartibi o'zgargan. Ataylab bo'lsa: node scripts/check-routes.mjs --update");
process.exit(1);
