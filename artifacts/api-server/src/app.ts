import path from "path";
import fs from "fs";
import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger, safeUrl } from "./lib/logger";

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
  (req, res, next) => (/^\/api\/turniket\/hodisa(\/|$)/i.test(req.path) ? next() : oqi(req, res, next));
app.use(tanaOqi(express.json({ limit: "50mb" })));          // kutubxona: fayl (PDF/audio) base64 yuklash uchun
app.use(tanaOqi(express.urlencoded({ extended: true, limit: "50mb" })));

app.use("/api", router);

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
  app.use(express.static(platformDist));
  // SPA fallback: barcha yo'llar uchun index.html (Express 5 syntax)
  app.get("/{*splat}", (_req, res) => {
    res.sendFile(path.join(platformDist, "index.html"));
  });
}

export default app;
