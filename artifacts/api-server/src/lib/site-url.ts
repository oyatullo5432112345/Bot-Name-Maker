// Saytning tashqi manzili. Faqat ENV'dan olinadi, kodga domen yozilmaydi.
type Env = Record<string, string | undefined>;

const clean = (url: string | undefined): string => {
  const u = url?.trim().replace(/\/+$/, "") ?? "";
  return /^https?:\/\/[^/\s]+/i.test(u) ? u : "";
};
const host = (list: string | undefined): string => {
  const h = list?.split(",")[0]?.trim();
  return h ? `https://${h}` : "";
};

/** WEBSITE_URL; u bo'lmasa server o'zi beradigan manzil (Render, Replit). Hech biri bo'lmasa bo'sh matn */
export function siteUrl(env: Env = process.env): string {
  return clean(env["WEBSITE_URL"]) || clean(env["RENDER_EXTERNAL_URL"])
    || (env["NODE_ENV"] === "production" ? "" : host(env["REPLIT_DEV_DOMAIN"])) || host(env["REPLIT_DOMAINS"]);
}

export const NO_SITE_URL = "Sayt manzili topilmadi: WEBSITE_URL sozlamasi yo'q yoki https:// bilan boshlanmagan. Xabarlar sayt tugmasisiz ketadi.";
