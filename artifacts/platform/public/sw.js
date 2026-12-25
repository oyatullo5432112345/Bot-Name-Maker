// Service Worker: sahifa doim serverdan olinadi, shuning uchun eski versiya ochilib qolmaydi.
// Telefonda saqlangani faqat internet yo'q yoki juda sekin bo'lsa ishlatiladi.
// Bu fayl har versiyada o'zgarmaydi. Yangi versiya chiqqanini sahifaning o'zi biladi (src/lib/yangilanish.ts).
const SAHIFA = "talim-sahifa"; // nomi src/lib/yangilanish.ts va index.html da ham bor
const FAYLLAR = "talim-fayllar"; // nomida xeshi bor: mazmuni hech qachon o'zgarmaydi
const RASMLAR = "talim-rasmlar";
const KITOBLAR = "talim-kitoblar"; // o'qilgan kitob internetsiz ham ochiladi
const YUZ = "faceid-models"; // ~12 MB, planshet bir marta yuklaydi
const KUTISH = 6000; // server shuncha javob bermasa, saqlangani ochiladi
const CHEGARA = { [FAYLLAR]: 400, [RASMLAR]: 150, [KITOBLAR]: 15 };

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(fetch("/", { cache: "no-store" }).then((r) => sahifaniSaqla(r)).catch(() => {}));
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

const htmlmi = (r) => (r.headers.get("content-type") || "").includes("text/html");

async function saqla(kesh, kalit, javob) {
  const c = await caches.open(kesh);
  await c.put(kalit, javob);
  const eng = CHEGARA[kesh];
  const bor = eng ? await c.keys() : [];
  await Promise.all(bor.slice(0, Math.max(0, bor.length - eng)).map((k) => c.delete(k)));
}
const sahifaniSaqla = async (r) => { if (r.ok && !r.redirected && htmlmi(r)) await saqla(SAHIFA, "/", r); };

/** Avvalgi Service Worker keshi: yangi sahifa ochilgach kerak emas */
const eskiniTozala = async () => {
  for (const k of await caches.keys()) if (k.startsWith("workbox-") || k === "api-cache") await caches.delete(k);
};

async function sahifa(e) {
  const server = fetch(e.request).then((r) => {
    if (r.ok) e.waitUntil(sahifaniSaqla(r.clone()).then(eskiniTozala).catch(() => {}));
    return r;
  });
  server.catch(() => {});
  const saqlangan = () => caches.match("/", { cacheName: SAHIFA });
  const sekin = new Promise((r) => setTimeout(r, KUTISH)).then(saqlangan);
  try {
    const r = await Promise.race([server, sekin.then((s) => s || server)]);
    return r.status >= 500 ? (await saqlangan()) || r : r;
  } catch (xato) {
    const s = await saqlangan();
    if (s) return s;
    throw xato;
  }
}

/** Bir marta yuklanadi, keyin xotiradan */
async function keshdan(e, kesh) {
  const bor = await caches.match(e.request, { ignoreVary: true });
  if (bor) return bor;
  const r = await fetch(e.request);
  if (r.status === 200 && !htmlmi(r)) e.waitUntil(saqla(kesh, e.request, r.clone()).catch(() => {}));
  return r;
}

/** Xotiradagisi darhol ko'rinadi, orqada yangisi olinadi */
async function rasm(e) {
  const bor = await caches.match(e.request, { ignoreVary: true });
  const yangi = fetch(e.request).then((r) => {
    if (r.status === 200 && !htmlmi(r)) e.waitUntil(saqla(RASMLAR, e.request, r.clone()).catch(() => {}));
    return r;
  });
  if (!bor) return yangi;
  e.waitUntil(yangi.catch(() => {}));
  return bor;
}

self.addEventListener("fetch", (e) => {
  const { request: q } = e, u = new URL(q.url), yol = u.pathname;
  if (q.method !== "GET" || u.origin !== location.origin || q.headers.has("range")) return;
  if (yol.startsWith("/api/") || yol.startsWith("/download/")) return;
  if (q.mode === "navigate") e.respondWith(sahifa(e));
  else if (yol.startsWith("/models/") || yol.startsWith("/assets/face-api-")) e.respondWith(keshdan(e, YUZ));
  else if (yol.startsWith("/kitoblar/") && yol.endsWith(".pdf")) e.respondWith(keshdan(e, KITOBLAR));
  else if (yol.startsWith("/assets/")) e.respondWith(keshdan(e, FAYLLAR));
  else if (q.destination === "image") e.respondWith(rasm(e));
});
