// Jonli kuzatuv: tuman xodimini maktab kioski yoki kuzatuv kamerasi bilan ulaydi.
// Server faqat ruxsatni tekshiradi, jurnalga yozadi va ulanish xabarlarini uzatadi:
// video va ovoz ikki brauzer orasida (WebRTC) yuradi, bu yerdan o'tmaydi va saqlanmaydi.
import type { Server } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { isRealTelegramId, sendToChat } from "../../lib/tg-shared.js";
import { korishda } from "../admin/korish.js";
import { getAuthUser, schoolOf } from "../auth/session.js";
import { rahbarFaol, TUMAN_ROL } from "../tuman/rahbarlar.js";
import { MANAGE, nameOf, type AuthUser } from "./access.js";
import { qurilmaBelgila } from "../kamera/qurilmalar.js";
import { aloqadaBelgila, koprikTop, royxatOl, type KoprikKamera, kameraId } from "../kamera/koprik.js";
import { dutyOf, logAnswer, logCall, openLog, touchLog, type Answer } from "./watch-log.js";

/** Kim hamma maktabni masofadan ko'ra oladi. Direktor esa faqat o'z maktabining kuzatuv kameralarini (kioskni emas) */
export const WATCHERS = ["admin", TUMAN_ROL];
export const DIREKTOR = "director";

const PATH = "/api/kuzatuv/ws";
const HELLO_MS = 10_000; // ulangan zahoti o'zini tanitmasa, uziladi
const PING_MS = 25_000;
const LOG_MS = 60_000;
const MAX_WATCH_MS = 30 * 60_000; // yopish esdan chiqsa, kamera ochiq qolib ketmasin
const RING_MS = 45_000;
const TELEGRAM_GAP_MS = 60_000; // qayta-qayta bosilsa ham navbatchiga daqiqada bitta xabar
const MAX_KIOSKS = 10;
const MAX_KORUVCHI = 4; // bitta kamerani birdaniga ko'radiganlar: maktab interneti va kamera ko'tarsin

/** Manba: Face ID kioski yoki (kam bo'lsa) maktabdagi dastur orqali ulangan kuzatuv kamerasi */
interface Kiosk { id: string; mid: number; ws: WebSocket; yubor: (msg: object) => void; camera: boolean; watch: Watch | null; kam?: KoprikKamera; /** Face ID qurilmasining doimiy belgisi va turi (iPad, Android) */ qurilma?: { id: string; tur: string };
  /** Kamerani bir necha kishi ko'ra oladi: har biriga alohida manba. Joy qolmasa null */ ulush?: () => Kiosk | null; koruvchi?: () => number; yop?: () => void }
interface Watch { ws: WebSocket; kim: string; kiosk: Kiosk; logId: string; ring: NodeJS.Timeout | null; talking: boolean; timers: NodeJS.Timeout[] }
type Msg = Record<string, unknown> & { t?: unknown };

const kiosks = new Map<string, Kiosk>(); // "maktab:qurilma"
const kopriklar = new Map<string, WebSocket>(); // maktabdagi kamera dasturi: bitta ulanishda bir nechta kamera
const lastTelegram = new Map<number, number>();

const send = (ws: WebSocket, msg: object) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg)); };
const refuse = (ws: WebSocket, matn: string) => { send(ws, { t: "xato", matn }); ws.close(4001); };

export const kameralarOf = (mid: number) => kiosksOf(mid).filter((k) => "nom" in k);
export const kiosksOf = (mid: number) =>
  [...kiosks.values()].filter((k) => k.mid === mid).map((k) => ({ id: k.id, kamera: k.camera, band: k.koruvchi ? k.koruvchi() >= MAX_KORUVCHI : !!k.watch, ...(k.qurilma && { qurilma: k.qurilma.id }), ...(k.kam && { nom: k.kam.nom, ptz: k.kam.ptz }) }));

/** To'g'ridan-to'g'ri ulanmaydigan tarmoqlar uchun TURN manzilini Render sozlamasidan berish mumkin */
function iceServers() {
  const list: object[] = [{ urls: "stun:stun.l.google.com:19302" }];
  const urls = process.env["TURN_URL"];
  if (urls) list.push({ urls, username: process.env["TURN_USER"] ?? "", credential: process.env["TURN_PASSWORD"] ?? "" });
  return list;
}

function userOf(msg: Msg): AuthUser | null {
  const u = getAuthUser(`Bearer ${String(msg["token"] ?? "")}`);
  return korishda(u) ? null : u as AuthUser | null; // birovning nomidan kiosk ham, kuzatuv ham ochilmaydi
}

// ── Kiosk ────────────────────────────────────────────────────────────────────
function joinKiosk(ws: WebSocket, msg: Msg): Kiosk | null {
  const u = userOf(msg);
  const mid = u && schoolOf(u);
  const id = String(msg["id"] ?? "");
  if (!u || !MANAGE.includes(u.role) || !mid || !/^[\w-]{8,40}$/.test(id)) { refuse(ws, "Ruxsat yo'q"); return null; }
  const key = `${mid}:${id}`;
  const old = kiosks.get(key);
  if (!old && [...kiosks.values()].filter((k) => k.mid === mid && !k.kam).length >= MAX_KIOSKS) { refuse(ws, "Qurilmalar juda ko'p"); return null; }
  if (old?.kam) { refuse(ws, "Ruxsat yo'q"); return null; }
  if (old) { if (old.watch) stop(old.watch, "Kiosk qayta ulandi. Yana bir marta bosing"); old.ws.close(); }
  const k: Kiosk = { id, mid, ws, yubor: (m) => send(ws, m), camera: msg["kamera"] === true, watch: null };
  const qid = String(msg["qurilma"] ?? "");
  if (/^[\w-]{8,40}$/.test(qid)) k.qurilma = { id: qid, tur: String(msg["tur"] ?? "").slice(0, 20) };
  qurilmaYoz(k);
  kiosks.set(key, k);
  ws.on("close", () => {
    qurilmaYoz(k);
    if (kiosks.get(key) === k) kiosks.delete(key);
    if (k.watch) stop(k.watch, "Kiosk bilan aloqa uzildi");
  });
  return k;
}

/** Faqat Face ID kamerasi ochilgan qurilma sanaladi, sahifani shunchaki ochgan telefon emas */
const qurilmaYoz = (k: Kiosk) => { if (k.camera && k.qurilma) qurilmaBelgila(k.mid, k.qurilma.id, k.qurilma.tur); };

function fromKiosk(k: Kiosk, msg: Msg): void {
  if (msg.t === "holat") {
    const kamera = msg["kamera"] === true;
    if (!k.kam && k.camera !== kamera) { qurilmaYoz(k); k.camera = kamera; qurilmaYoz(k); } // kuzatuv kamerasining uzilishi faqat shu ko'rishga tegishli, keyingi safar qayta ulanadi
    if (k.watch) send(k.watch.ws, { t: "holat", kamera, sabab: String(msg["sabab"] ?? "") });
    return;
  }
  const w = k.watch;
  if (!w) return;
  if (msg.t === "signal") send(w.ws, { t: "signal", data: msg["data"] });
  if (msg.t === "javob" && w.ring) {
    const tur = msg["tur"];
    if (tur === "ovoz" || tur === "tugma" || tur === "rad") answered(w, tur);
  }
  if (msg.t === "tamom") hangUp(w);
}

// ── Kuzatuv kameralari ───────────────────────────────────────────────────────
/** Maktabdagi dastur kaliti bilan ulanadi va kameralarini aytadi. Kamera manzili va paroli bu yerga kelmaydi */
async function joinKoprik(ws: WebSocket, msg: Msg): Promise<((m: Msg) => void) | null> {
  const k = await koprikTop(String(msg["token"] ?? ""));
  if (!k) { refuse(ws, "Kalit noto'g'ri yoki o'chirilgan. Saytdan yangisini oling"); return null; }
  if (ws.readyState !== ws.OPEN) return null;
  uzKoprik(k.id);
  kopriklar.set(k.id, ws);
  const royxat = royxatOl(msg["royxat"], k.nomlar);
  const meniki: Kiosk[] = [];
  const korishlar = new Map<string, Kiosk>(); // "kor": bitta kuzatuvchining bitta kamerasi
  let oxirgi = 0;
  for (const kam of royxat) {
    const id = kameraId(k.id, kam.id);
    const koruvchi = () => [...korishlar.values()].filter((x) => x.kam === kam).length;
    const manba: Kiosk = { id, mid: k.maktab_id, ws, yubor: () => {}, camera: true, watch: null, kam, koruvchi,
      ulush: () => {
        if (koruvchi() >= MAX_KORUVCHI) return null;
        const kor = String(++oxirgi);
        const u: Kiosk = { id, mid: k.maktab_id, ws, yubor: (m) => send(ws, { ...m, kam: kam.id, kor }), camera: true, watch: null, kam, yop: () => korishlar.delete(kor) };
        korishlar.set(kor, u);
        return u;
      } };
    meniki.push(manba);
    kiosks.set(`${k.maktab_id}:${id}`, manba);
  }
  const belgila = () => aloqadaBelgila(k.id, royxat, String(msg["versiya"] ?? "").slice(0, 20));
  belgila();
  const har = setInterval(belgila, 5 * LOG_MS);
  ws.on("close", () => {
    clearInterval(har);
    belgila();
    if (kopriklar.get(k.id) === ws) kopriklar.delete(k.id);
    for (const m of meniki) {
      const key = `${m.mid}:${m.id}`;
      if (kiosks.get(key) === m) kiosks.delete(key);
    }
    for (const m of [...korishlar.values()]) if (m.watch) stop(m.watch, "Maktabdagi kamera dasturi bilan aloqa uzildi");
  });
  send(ws, { t: "tayyor", maktab: k.maktab });
  return (m) => { const manba = korishlar.get(String(m["kor"] ?? "")); if (manba) fromKiosk(manba, m); };
}

/** Saytda nom berildi: ulanib turgan kamerada ham darrov o'zgaradi */
export function kameraNomi(mid: number, id: string, nom: string): void {
  const kam = kiosks.get(`${mid}:${id}`)?.kam;
  if (kam) kam.nom = nom;
}

export const koprikUlangan = (id: string) => kopriklar.has(id);
/** Kalit almashsa, o'chirilsa yoki dastur qayta ulansa, eski ulanish yopiladi */
export function uzKoprik(id: string): void {
  const ws = kopriklar.get(id);
  kopriklar.delete(id);
  ws?.close(4002);
}

/** Ruxsati olingan rahbar yoki lavozimi o'zgargan direktor tokeni eskirmagan bo'lsa ham ko'ra olmaydi */
async function hanuzRuxsatli(u: AuthUser): Promise<boolean> {
  try {
    if (u.role === TUMAN_ROL) return await rahbarFaol(String(u["id"]));
    if (u.role !== DIREKTOR) return true;
    return (await query("SELECT 1 FROM staff WHERE id::text = $1 AND role = $2 AND maktab_id = $3", [String(u["id"]), DIREKTOR, schoolOf(u)])).length > 0;
  } catch (err) { logger.error({ err }, "Kuzatuv ruxsati tekshiruvi"); return false; }
}

// ── Kuzatuvchi ───────────────────────────────────────────────────────────────
async function joinWatcher(ws: WebSocket, msg: Msg): Promise<Watch | null> {
  const u = userOf(msg);
  const mid = Number(msg["maktab_id"]);
  const kioskId = String(msg["kiosk"] ?? "");
  const oziniki = u?.role === DIREKTOR && schoolOf(u) === mid && kameralarOf(mid).some((k) => k.id === kioskId);
  if (!u || !(WATCHERS.includes(u.role) || oziniki)) {
    if (u?.role === DIREKTOR && schoolOf(u) === mid && !kiosks.has(`${mid}:${kioskId}`)) { refuse(ws, "Kamera ulanmagan. Maktabdagi kompyuter yoqilgan va internetga ulangan bo'lishi kerak"); return null; }
    logger.warn({ role: u?.role ?? null, maktab: msg["maktab_id"] }, "Jonli kuzatuvga ruxsatsiz urinish");
    refuse(ws, "Jonli ko'rishga ruxsatingiz yo'q");
    return null;
  }
  if (!(await hanuzRuxsatli(u))) { refuse(ws, "Ruxsatingiz bekor qilingan"); return null; }
  if (ws.readyState !== ws.OPEN) return null; // tekshirguncha uzilib ketdi: kiosk band bo'lib qolmasin
  const manba = kiosks.get(`${mid}:${kioskId}`);
  if (!manba) { refuse(ws, "Ulanmagan. Maktabdagi qurilma yoqilgan va internetga ulangan bo'lishi kerak"); return null; }
  const kim = `${u.role}:${String(u["id"])}`;
  if (manba.watch?.kim === kim) stop(manba.watch, "Boshqa oynada ochildi"); // kichik oynadan kattasiga o'tganda o'ziga o'zi xalaqit bermasin
  if (manba.watch) { refuse(ws, "Bu kioskni hozir boshqa odam ko'ryapti"); return null; }
  const kiosk = manba.ulush ? manba.ulush() : manba;
  if (!kiosk) { refuse(ws, "Bu kamerani hozir ko'p odam ko'ryapti. Birozdan keyin oching"); return null; }

  // Jurnalga yozilmasa, kuzatuv ham boshlanmaydi. Joy oldindan band qilinadi: ikki kishi birga kirmasin
  const w: Watch = { ws, kim, kiosk, logId: "", ring: null, talking: false, timers: [] };
  kiosk.watch = w;
  ws.on("close", () => stop(w));
  let duty: string | null;
  try {
    const [school] = await query("SELECT 1 FROM maktablar WHERE id = $1 AND deleted_at IS NULL", [mid]);
    if (!school) { stop(w, "Maktab topilmadi"); return null; }
    duty = (await dutyOf(mid))?.full_name ?? null;
    w.logId = await openLog(mid, nameOf(u) || u.role, kiosk.kam?.nom ?? "");
  } catch (err) {
    logger.error({ err }, "Kuzatuv boshlanmadi");
    stop(w, "Kuzatuv jurnaliga yozib bo'lmadi, shuning uchun ulanmadi");
    return null;
  }
  if (kiosk.watch !== w) { touchLog(w.logId); return null; } // shu orada uzildi
  w.timers = [
    setInterval(() => {
      touchLog(w.logId);
      void hanuzRuxsatli(u).then((ha) => { if (!ha) stop(w, "Ruxsatingiz bekor qilingan"); });
    }, LOG_MS),
    setTimeout(() => stop(w, "30 daqiqa bo'ldi, kuzatuv to'xtadi. Kerak bo'lsa, qayta oching"), MAX_WATCH_MS),
  ];
  const ice = iceServers();
  send(ws, { t: "ulandi", kamera: kiosk.camera, navbatchi: duty, ice, ...(kiosk.kam && { nom: kiosk.kam.nom, ptz: kiosk.kam.ptz, aniq: kiosk.kam.aniq }) });
  kiosk.yubor({ t: "boshla", ice });
  return w;
}

function fromWatcher(w: Watch, msg: Msg): void {
  if (w.kiosk.watch !== w) return;
  if (msg.t === "signal") w.kiosk.yubor({ t: "signal", data: msg["data"] });
  if (msg.t === "korinish") w.kiosk.yubor({ t: "korinish", ekran: msg["ekran"] === true });
  if (msg.t === "bur" && w.kiosk.kam?.ptz) {
    const [x, y, z] = ["x", "y", "z"].map((o) => Math.max(-1, Math.min(1, Number(msg[o]) || 0)));
    w.kiosk.yubor({ t: "bur", x, y, z });
  }
  if (msg.t === "chaqir" && !w.kiosk.kam && !w.ring && !w.talking) void call(w);
  if (msg.t === "tamom") hangUp(w);
}

/** Kuzatuv tugadi: sabab berilsa, kuzatuvchiga ko'rsatiladi */
function stop(w: Watch, sabab?: string): void {
  if (w.kiosk.watch !== w) return;
  hangUp(w);
  w.kiosk.watch = null;
  for (const t of w.timers) clearTimeout(t);
  if (w.logId) touchLog(w.logId);
  w.kiosk.yubor({ t: "tugat" });
  w.kiosk.yop?.();
  if (sabab) { send(w.ws, { t: "xato", matn: sabab }); w.ws.close(4000); }
}

// ── Chaqiruv ─────────────────────────────────────────────────────────────────
async function call(w: Watch): Promise<void> {
  w.ring = setTimeout(() => answered(w, "javobsiz"), RING_MS);
  w.kiosk.yubor({ t: "chaqiruv" });
  const { mid } = w.kiosk;
  const duty = await dutyOf(mid).catch(() => null);
  logCall(w.logId, duty?.full_name ?? "");
  const chat = Number(duty?.telegram_id);
  let telegram = !!duty && isRealTelegramId(chat);
  if (telegram && Date.now() - (lastTelegram.get(mid) ?? 0) >= TELEGRAM_GAP_MS) {
    lastTelegram.set(mid, Date.now());
    telegram = await sendToChat(chat, "🔔 <b>Tuman boshqaruvi sizni chaqiryapti</b>\n\nMaktabdagi Face ID qurilmasiga boring va <b>Javob berish</b> tugmasini bosing.");
    if (!telegram) lastTelegram.delete(mid);
  }
  send(w.ws, { t: "jiringlayapti", telegram });
}

function answered(w: Watch, tur: Answer): void {
  if (!w.ring) return;
  clearTimeout(w.ring);
  w.ring = null;
  w.talking = tur === "ovoz";
  logAnswer(w.logId, tur);
  send(w.ws, { t: "javob", tur });
  w.kiosk.yubor({ t: "javob", tur });
}

/** Chaqiruv yoki suhbat tugadi, ko'rish davom etadi */
function hangUp(w: Watch): void {
  if (!w.ring && !w.talking) return;
  if (w.ring) { clearTimeout(w.ring); w.ring = null; logAnswer(w.logId, "javobsiz"); }
  w.talking = false;
  send(w.ws, { t: "tamom" });
  w.kiosk.yubor({ t: "tamom" });
}

// ── Ulanish ──────────────────────────────────────────────────────────────────
function onConnection(ws: WebSocket): void {
  let handle: ((msg: Msg) => void) | null = null;
  let greeted = false;
  let alive = true;
  const hello = setTimeout(() => ws.terminate(), HELLO_MS);
  const ping = setInterval(() => {
    if (!alive) { ws.terminate(); return; }
    alive = false;
    ws.ping();
  }, PING_MS);
  ws.on("pong", () => { alive = true; });
  ws.on("error", () => ws.terminate());
  ws.on("close", () => { clearTimeout(hello); clearInterval(ping); });
  ws.on("message", (raw) => {
    let msg: Msg;
    try { msg = JSON.parse(String(raw)) as Msg; } catch { return; }
    if (!msg || typeof msg !== "object") return;
    if (handle) { handle(msg); return; }
    if (greeted) return;
    greeted = true;
    clearTimeout(hello);
    if (msg.t === "kiosk") {
      const k = joinKiosk(ws, msg);
      if (k) handle = (m) => fromKiosk(k, m);
    } else if (msg.t === "kameralar") {
      joinKoprik(ws, msg).then((h) => { handle = h; }).catch((err: unknown) => { logger.error({ err }, "Kamera dasturi ulanmadi"); ws.close(1011); });
    } else if (msg.t === "kor") {
      void joinWatcher(ws, msg).then((w) => { if (w) handle = (m) => fromWatcher(w, m); });
    } else ws.terminate();
  });
}

export function startWatchHub(server: Server): void {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  wss.on("connection", onConnection);
  server.on("upgrade", (req, socket, head) => {
    if (req.url?.split("?")[0] !== PATH) { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  });
}
