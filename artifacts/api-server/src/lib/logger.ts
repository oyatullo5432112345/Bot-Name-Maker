import pino from "pino";

const isProduction = process.env.NODE_ENV === "production";

const BOT_TOKEN_RE = /bot\d+:[\w-]+/g; // Telegram manzilidagi token (tarmoq xatosi matnida keladi)

// Odamning Telegram ID si va logini logda to'liq turmaydi; uzunining oxirgi 3 belgisi bir odamning xatolarini solishtirishga yetadi
const PERSONAL = ["chatId", "chat", "tg", "tgId", "telegramId", "userId", "login"];
// Telegram xatosi ichida qabul qiluvchi va xabar matni, baza xatosi ichida ustun qiymati keladi
const HIDDEN = ["err.payload", "err.detail", "err.where", "err.parameters"];
// Qisqa qiymat (4 xonali ID) butunlay yashiriladi
const mask = (v: string): string => (v.length > 6 ? `***${v.slice(-3)}` : "***");
function censor(value: unknown, path: string[]): unknown {
  if (value === undefined || value === null) return value;
  return PERSONAL.includes(path.join(".")) ? mask(String(value)) : "[yashirildi]";
}

/** Manzildagi uzun raqamlar (ID, login) logga yozilmaydi */
export const safeUrl = (url: string | undefined): string | undefined => url?.split("?")[0]!.replace(/(\/turniket\/hodisa\/).+/i, "$1***").replace(/\d{4,}(?=\/|$)/g, "***");

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: {
    paths: ["req.headers.authorization", "req.headers.cookie", "res.headers['set-cookie']", ...PERSONAL, ...HIDDEN],
    censor,
  },
  hooks: { streamWrite: (line) => line.replace(BOT_TOKEN_RE, "bot***") },
  ...(isProduction
    ? {}
    : {
        transport: {
          target: "pino-pretty",
          options: { colorize: true },
        },
      }),
});
