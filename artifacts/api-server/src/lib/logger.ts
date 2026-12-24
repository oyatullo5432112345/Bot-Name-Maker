import pino from "pino";

const isProduction = process.env.NODE_ENV === "production";

const BOT_TOKEN_RE = /bot\d+:[\w-]+/g; // Telegram manzilidagi token (tarmoq xatosi matnida keladi)

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: [
    "req.headers.authorization",
    "req.headers.cookie",
    "res.headers['set-cookie']",
  ],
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
