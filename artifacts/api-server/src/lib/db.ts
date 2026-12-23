import pg from "pg";

const { Pool, types } = pg;

// TIMESTAMPTZ (1184), TIMESTAMP (1114), DATE (1082) larni string sifatida qaytarish
// Zod sxemasi string kutadi, lekin pg default Date ob'ekt qaytaradi
types.setTypeParser(1184, (val: string) => val);
types.setTypeParser(1114, (val: string) => val);
types.setTypeParser(1082, (val: string) => val);

// BIGINT (OID 20) — masalan telegram_id ustuni. "pg" kutubxonasi BIGINT'ni
// standart holda STRING sifatida qaytaradi (JS number 64-bitni to'liq
// sig'dira olmasligi mumkinligi uchun). Ammo LoginResponse/GetMeResponse
// zod sxemasi telegram_id'ni number deb kutadi — shu nomuvofiqlik
// tufayli LoginResponse.parse() xato (ZodError) berib, kirish 500 xatosi
// bilan qulab tushardi (frontendda esa bu "Login yoki parol noto'g'ri"
// deb ko'rsatilardi). Telegram ID'lar JS xavfsiz butun son doirasidan
// chiqmagani uchun uni songa aylantiramiz.
types.setTypeParser(20, (val: string) => parseInt(val, 10));

if (!process.env["DATABASE_URL"]) {
  throw new Error("DATABASE_URL environment variable is required");
}

export const pool = new Pool({
  connectionString: process.env["DATABASE_URL"],
  ssl: process.env["NODE_ENV"] === "production" ? { rejectUnauthorized: false } : false,
});

export type QueryResult<T = Record<string, unknown>> = T[];

export async function query<T = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  const result = await pool.query(text, params);
  return result.rows as QueryResult<T>;
}

export async function queryOne<T = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<T | null> {
  const result = await pool.query(text, params);
  return (result.rows[0] as T) ?? null;
}

export async function queryCount(text: string, params?: unknown[]): Promise<number> {
  const result = await pool.query(text, params);
  const row = result.rows[0] as { count?: string } | undefined;
  return parseInt(row?.count ?? "0", 10);
}

export type Db = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

/** Bir nechta so'rovni bitta tranzaksiyada bajaradi: xato bo'lsa hammasi bekor bo'ladi. */
export async function inTransaction<R>(fn: (db: Db) => Promise<R>): Promise<R> {
  const client = await pool.connect();
  let broken: Error | undefined;
  try {
    await client.query("BEGIN");
    const db: Db = async <T>(text: string, params?: unknown[]) => (await client.query(text, params)).rows as T[];
    const result = await fn(db);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch((e: Error) => { broken = e; });
    throw err;
  } finally {
    client.release(broken);
  }
}
