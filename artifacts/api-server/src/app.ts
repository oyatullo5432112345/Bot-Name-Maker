import path from "path";
import fs from "fs";
import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { BOT_YOLI, botYoli } from "./lib/bot-yoli";
import { logger, safeUrl } from "./lib/logger";
import { oxirgiXato } from "./lib/reply-error";
import { getAuthUser } from "./modules/auth/session";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: safeUrl(req.url),
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
const allowedOrigins = process.env["ALLOWED_ORIGINS"]
  ? process.env["ALLOWED_ORIGINS"].split(",").map((o) => o.trim())
  : undefined;

app.use(
  cors({
    origin: allowedOrigins ?? true,
    credentials: true,
  })
);
// Turniket xabari o'z joyida, kaliti tekshirilgandan keyin o'qiladi (routes/turniket.ts)
const tanaOqi = (oqi: express.RequestHandler): express.RequestHandler =>
  (req, res, next) => (/^\/api\/(turniket\/hodisa|tolov\/payme)(\/|$)/i.test(req.path) ? next() : oqi(req, res, next));
// Katta fayl (kutubxona PDF/audio) faqat kirgan odamdan, ota-onadan ariza rasmi olinadi. Qolgan ochiq so'rovlar kichik
const jsonOqi = { katta: express.json({ limit: "50mb" }), rasm: express.json({ limit: "15mb" }), kichik: express.json({ limit: "1mb" }) };
app.use(tanaOqi((req, res, next) =>
  jsonOqi[getAuthUser(req.headers.authorization) ? "katta" : req.headers["x-ota-ona"] ? "rasm" : "kichik"](req, res, next)));
app.use(tanaOqi(express.urlencoded({ extended: true, limit: "1mb" })));
// Tanasiz yoki "null" yuborilgan so'rov: yo'llar req.body maydonlarini tekshirmasdan o'qiydi
app.use((req, _res, next) => { req.body ??= {}; next(); });

app.use("/api", router);
app.use(BOT_YOLI, botYoli);
app.use("/api", (_req, res) => { res.status(404).json({ error: "Bunday manzil yo'q" }); });

// APK to'g'ridan-to'g'ri yuklab olish
const apkPath = path.resolve(
  import.meta.dirname ?? __dirname,
  "../talim-platform.apk"
);
if (fs.existsSync(apkPath)) {
  app.get("/download/apk", (_req, res) => {
    res.setHeader("Content-Disposition", 'attachment; filename="talim-platform.apk"');
    res.setHeader("Content-Type", "application/vnd.android.package-archive");
    res.sendFile(apkPath);
  });
}

// Production: platform frontend static fayllarni serve qilish
const platformDist = path.resolve(
  import.meta.dirname ?? __dirname,
  "../../platform/dist/public"
);

if (fs.existsSync(platformDist)) {
  logger.info({ platformDist }, "Frontend static fayllar topildi — serve qilinmoqda");
  // Eski versiya telefonda qolib ketmasin: sahifa, version.json va sw.js har safar serverdan so'raladi.
  // assets/ dagi fayl nomida xeshi bor, u o'zgarmaydi
  app.use(express.static(platformDist, {
    setHeaders: (res, fayl) => {
      if (fayl.startsWith(path.join(platformDist, "assets") + path.sep)) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      else if (/\.html$|version\.json$|sw\.js$|\.webmanifest$/.test(fayl)) res.setHeader("Cache-Control", "no-cache");
    },
  }));
  // Oldingi versiyaning fayli: o'rniga sahifa qaytarilsa, brauzer uni kod deb o'qib adashadi
  app.use("/assets", (_req, res) => { res.status(404).set("Cache-Control", "no-store").type("text").send("Fayl topilmadi"); });
  // SPA fallback: barcha yo'llar uchun index.html (Express 5 syntax)
  app.get("/{*splat}", (_req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(platformDist, "index.html"));
  });
}

app.use(oxirgiXato);

export default app;
