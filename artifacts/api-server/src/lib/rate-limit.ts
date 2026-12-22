// Xotirada ishlaydigan oddiy tezlik cheklovi (kalit = IP, login va h.k.).
// Bitta jarayon uchun ishlaydi; ko'p nusxada Redis kerak bo'ladi.

interface Bucket { n: number; reset: number }
const buckets = new Map<string, Bucket>();

// true qaytarsa — limit oshgan, so'rov rad etilsin.
export function isRateLimited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now > b.reset) {
    buckets.set(key, { n: 1, reset: now + windowMs });
    return false;
  }
  b.n++;
  return b.n > max;
}

// Muvaffaqiyatli kirishdan keyin hisobni tozalash
export function clearRateLimit(key: string): void {
  buckets.delete(key);
}

// Eskirgan yozuvlarni tozalash (xotira o'smasligi uchun)
setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets) if (now > b.reset) buckets.delete(k);
}, 10 * 60_000).unref();
