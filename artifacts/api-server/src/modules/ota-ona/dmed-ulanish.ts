// DMED bilan ulanish: Sog'liqni saqlash vazirligining yagona kirish tizimi (sso.dhp.uz) va ma'lumotlar serveri (fhir.dhp.uz).
// Qoidalari: https://sso.dhp.uz/docs va https://dhp.uz/fhir/integrations. Ilova kaliti faqat server sozlamasida turadi.
import crypto from "node:crypto";
import { logger } from "../../lib/logger.js";
import { siteUrl } from "../../lib/site-url.js";
import { sohaImzosi } from "../auth/session.js";

const env = (nom: string, odatiy = "") => (process.env[nom] ?? odatiy).trim().replace(/\/+$/, "");
const SSO = env("DMED_SSO", "https://sso.dhp.uz"), FHIR = env("DMED_FHIR", "https://fhir.dhp.uz");
const ID = env("DMED_CLIENT_ID"), SIR = env("DMED_CLIENT_SECRET");
/** patient: 16 yoshdan katta o'quvchi o'zi ulaydi; children: ota-ona farzandini tanlaydi */
const RUXSATLAR = "openid profile patient children";
/** Vazirlik bergan ilova kaliti kiritilmaguncha bo'lim hech kimga ko'rinmaydi */
export const DMED_YOQILGAN = !!ID && !!SIR;
const qaytish = () => `${siteUrl()}/api/ota-ona/dmed/qayt`;

// ── Shifr: tokenlar bazada ochiq turmaydi ─────────────────────────────────────
const SHIFR = crypto.createHash("sha256").update(sohaImzosi("dmed", "shifr")).digest();
export function muhrla(v: unknown): string {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", SHIFR, iv);
  const m = Buffer.concat([c.update(JSON.stringify(v), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), m]).toString("base64url");
}
export function muhrniOch<T>(s: string): T | null {
  try {
    const b = Buffer.from(s, "base64url"), d = crypto.createDecipheriv("aes-256-gcm", SHIFR, b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8")) as T;
  } catch { return null; }
}

// ── Kirish ───────────────────────────────────────────────────────────────────
/** Ruxsat bekor qilingan yoki muddati o'tgan: ota-ona qayta ulashi kerak */
export class RuxsatTugadi extends Error {}

export function kirishManzili(state: string, tasdiq: string): string {
  const q = new URLSearchParams({
    response_type: "code", client_id: ID, redirect_uri: qaytish(), scope: RUXSATLAR, state,
    code_challenge: crypto.createHash("sha256").update(tasdiq).digest("base64url"), code_challenge_method: "S256",
  });
  return `${SSO}/oauth/authorize?${q}`;
}

export interface Farzandi { ref: string; given_name?: string; family_name?: string }
interface Kontekst { type: string; patient_refs?: string[]; children?: Farzandi[] }
export interface Tokenlar { access: string; refresh: string; ozi: string[]; tanlangan: string | null; bolalar: Farzandi[] }

async function tokenSora(maydonlar: Record<string, string>): Promise<Tokenlar> {
  const r = await fetch(`${SSO}/oauth/token`, {
    method: "POST", signal: AbortSignal.timeout(15_000), redirect: "error",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json", Authorization: `Basic ${Buffer.from(`${encodeURIComponent(ID)}:${encodeURIComponent(SIR)}`).toString("base64")}` },
    body: new URLSearchParams(maydonlar),
  });
  const j = (await r.json().catch(() => null)) as { access_token?: string; refresh_token?: string; ctx?: Kontekst[]; error?: string } | null;
  if (j?.error === "invalid_grant") throw new RuxsatTugadi("DMED ruxsati tugagan");
  if (!r.ok || !j?.access_token) throw new Error(`DMED kirish tizimi: ${r.status} ${String(j?.error ?? "").slice(0, 60)}`);
  const ctx = Array.isArray(j.ctx) ? j.ctx : [];
  return {
    access: j.access_token, refresh: j.refresh_token ?? maydonlar["refresh_token"] ?? "",
    ozi: ctx.find((c) => c.type === "patient")?.patient_refs ?? [],
    tanlangan: ctx.find((c) => c.type === "child")?.patient_refs?.[0] ?? null,
    bolalar: ctx.find((c) => c.type === "children")?.children ?? [],
  };
}
export const koddan = (code: string, tasdiq: string) => tokenSora({ grant_type: "authorization_code", code, redirect_uri: qaytish(), code_verifier: tasdiq });
export const yangila = (refresh: string) => tokenSora({ grant_type: "refresh_token", refresh_token: refresh });
/** Boshqa farzandga o'tish: ota-ona qayta kirmaydi */
export const farzandgaOt = (refresh: string, ref: string) => tokenSora({ grant_type: "patch_token", refresh_token: refresh, scope: RUXSATLAR, patch_child_ref: ref });

export async function kirganOdam(access: string): Promise<Farzandi> {
  const r = await fetch(`${SSO}/oauth/userinfo`, { headers: { Authorization: `Bearer ${access}` }, signal: AbortSignal.timeout(15_000), redirect: "error" });
  if (!r.ok) throw new Error(`DMED userinfo: ${r.status}`);
  return { ref: "", ...((await r.json()) as object) };
}

/** Ruxsatni DMED tomonida ham bekor qiladi; javob bermasa ham bizdagi yozuv o'chadi */
export async function ruxsatniQaytar(refresh: string): Promise<void> {
  await fetch(`${SSO}/oauth/revoke`, {
    method: "POST", signal: AbortSignal.timeout(10_000), redirect: "error",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Basic ${Buffer.from(`${encodeURIComponent(ID)}:${encodeURIComponent(SIR)}`).toString("base64")}` },
    body: new URLSearchParams({ token: refresh, token_type_hint: "refresh_token" }),
  }).catch((err) => logger.warn({ err }, "DMED ruxsatini bekor qilishda xato"));
}

// ── Kasallik varaqalari ──────────────────────────────────────────────────────
export interface Varaqa { id: string; boshi: string; oxiri: string | null; bekor: boolean }
const TURKUM = "https://terminology.dhp.uz/fhir/integrations/CodeSystem/sick-leave-category-cs";
/** 00001 — kasallik varaqasi, 00003 — ta'lim olayotganlar uchun. Kasal bolaga qarash va mastlik varaqalari davomatga tegishli emas */
const KERAKLI = new Set(["mserv-0005-00001", "mserv-0005-00003"]);
/** Toshkent kuni */
const kuni = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const t = /^\d{4}-\d{2}-\d{2}T/.test(v) ? Date.parse(v) : NaN;
  return Number.isNaN(t) ? null : new Date(t + 5 * 3_600_000).toISOString().slice(0, 10);
};
interface CarePlan {
  resourceType?: string; id?: string; status?: string; subject?: { reference?: string }; period?: { start?: string; end?: string };
  category?: { coding?: { system?: string; code?: string }[] }[];
}

/** Bemorning varaqalari. Faqat kunlari va holati olinadi, tashxis o'qilmaydi va saqlanmaydi */
export async function varaqalar(access: string, bemor: string): Promise<Varaqa[]> {
  const sora = (ortiqcha: Record<string, string>) => fetch(`${FHIR}/CarePlan?${new URLSearchParams({ subject: bemor, _sort: "-date", _count: "100", ...ortiqcha })}`,
    { headers: { Authorization: `Bearer ${access}`, Accept: "application/fhir+json" }, signal: AbortSignal.timeout(20_000), redirect: "error" });
  let r = await sora({ _elements: "status,category,subject,period" });
  // Server tavsifida `_elements` yo'q: qabul qilmasa, usiz so'raladi, ortiqcha maydonlar baribir o'qilmaydi
  if (r.status === 400) r = await sora({});
  if (!r.ok) throw new Error(`DMED ma'lumotlar serveri: ${r.status}`);
  const j = (await r.json()) as { resourceType?: string; entry?: { resource?: CarePlan }[] };
  if (j.resourceType !== "Bundle") throw new Error("DMED ma'lumotlar serveri: kutilmagan javob");
  const natija: Varaqa[] = [];
  for (const { resource: c } of j.entry ?? []) {
    if (c?.resourceType !== "CarePlan" || !c.id || c.subject?.reference !== bemor) continue;
    if (!c.category?.some((k) => k.coding?.some((x) => x.system === TURKUM && KERAKLI.has(x.code ?? "")))) continue;
    const boshi = kuni(c.period?.start), bekor = c.status === "revoked" || c.status === "entered-in-error";
    if (bekor || (boshi && (c.status === "active" || c.status === "completed"))) natija.push({ id: c.id, boshi: boshi ?? "", oxiri: kuni(c.period?.end), bekor });
  }
  return natija;
}

/** Server ishga tushganda: DMED serverlari shu yerdan ochiladimi (soliq sayti chet eldan ochilmagan edi) */
export async function aloqaniSina(): Promise<void> {
  for (const u of [`${SSO}/.well-known/openid-configuration`, `${FHIR}/metadata`]) {
    await fetch(u, { signal: AbortSignal.timeout(15_000) }).then((r) => logger.info({ u, holat: r.status }, "DMED aloqasi bor"), (err: Error) => logger.warn({ u, sabab: String((err.cause as Error | undefined)?.message ?? err.message) }, "DMED aloqasi yo'q"));
  }
}
