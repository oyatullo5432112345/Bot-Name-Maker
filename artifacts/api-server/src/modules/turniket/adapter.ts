// Turniket xabarini bitta umumiy ko'rinishga keltiradi. Yangi rusum chiqsa, ADAPTERLAR ga bitta qator qo'shiladi.
export type Tur = "kirish" | "chiqish" | "nomalum";
export interface Hodisa {
  format: string;
  heartbeat: boolean;
  tur: Tur;
  shaxs: string;
  tashqi_id: string;
  vaqt: Date | null;
}
type Obj = Record<string, unknown>;
interface Adapter { format: string; mos: (d: Obj) => boolean; oqi: (d: Obj) => Omit<Hodisa, "format"> }

const MATN_CHEGARA = 16_384;
const str = (v: unknown, max = 64) => (typeof v === "string" || typeof v === "number" ? String(v).trim().slice(0, max) : "");
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});

const KIRISH = /^(in|entry|enter|kirish|checkin|check_in|breakin|overtimein|1)$/i;
const CHIQISH = /^(out|exit|leave|chiqish|checkout|check_out|breakout|overtimeout|2)$/i;
const turi = (v: unknown): Tur => (KIRISH.test(str(v)) ? "kirish" : CHIQISH.test(str(v)) ? "chiqish" : "nomalum");

/** Mintaqasiz vaqt Toshkent vaqti deb olinadi */
export function vaqti(v: unknown): Date | null {
  if (typeof v === "number") { const d = new Date(v < 1e12 ? v * 1000 : v); return yaroqli(d); }
  const s = str(v);
  if (!s) return null;
  return yaroqli(new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(s) ? s : `${s.replace(" ", "T")}+05:00`));
}
const yaroqli = (d: Date) => (Number.isFinite(d.getTime()) && d.getFullYear() > 2000 && d.getFullYear() < 2100 ? d : null);

const ADAPTERLAR: Adapter[] = [
  {
    // Hikvision: kirish nazorati (JSON va XML bir xil nomlar bilan keladi)
    format: "hikvision",
    mos: (d) => "eventType" in d,
    oqi: (d) => {
      const e = obj(d["AccessControllerEvent"]);
      return {
        heartbeat: /^heartbeat$/i.test(str(d["eventType"])) || (/^videoloss$/i.test(str(d["eventType"])) && str(d["eventState"]) === "inactive"),
        tur: turi(e["attendanceStatus"]),
        shaxs: str(e["employeeNoString"]) || str(e["employeeNo"]) || str(e["cardNo"]),
        tashqi_id: str(e["serialNo"]),
        vaqt: vaqti(d["dateTime"]),
      };
    },
  },
  {
    // Boshqa har qanday qurilma: { type, person_id, direction, time, id }
    format: "umumiy",
    mos: () => true,
    oqi: (d) => ({
      heartbeat: /^(heartbeat|ping|keepalive)$/i.test(str(d["type"]) || str(d["event"])),
      tur: turi(d["direction"] ?? d["event"] ?? d["type"]),
      shaxs: str(d["person_id"] ?? d["employee_no"] ?? d["user_id"] ?? d["card"]),
      tashqi_id: str(d["event_id"] ?? d["id"]),
      vaqt: vaqti(d["time"] ?? d["timestamp"] ?? d["date"]),
    }),
  },
];

const BELGI: Record<string, string> = { lt: "<", gt: ">", quot: "\"", apos: "'", amp: "&" };
/** Oddiy XML: ichma-ich teglar. Atributlar va nom fazosi tashlanadi. Tashqi manba (DTD) o'qilmaydi. */
export function xmlOqi(xml: string): Obj {
  if (/<!(?:DOCTYPE|ENTITY)/i.test(xml)) throw new Error("XML ichida DTD bor");
  const ildiz: Obj = {};
  const stek: { nom: string; bola: Obj; matn: string }[] = [{ nom: "", bola: ildiz, matn: "" }];
  for (const m of xml.replace(/<\?[^>]*\?>|<!--[\s\S]*?-->/g, "").matchAll(/<(\/?)([\w:.-]+)[^>]*?(\/?)>|([^<]+)/g)) {
    const ust = stek[stek.length - 1]!;
    if (m[4] !== undefined) { ust.matn += m[4]; continue; }
    const nom = m[2]!.split(":").pop()!;
    if (!m[1]) {
      if (stek.length > 20) throw new Error("XML juda chuqur");
      stek.push({ nom, bola: {}, matn: "" });
      if (!m[3]) continue;
    }
    const t = stek.pop()!;
    if (!stek.length || t.nom !== nom) throw new Error("XML teglari mos emas");
    const matn = t.matn.trim().replace(/&(lt|gt|quot|apos|amp);/g, (_, k: string) => BELGI[k]!);
    Object.defineProperty(stek[stek.length - 1]!.bola, nom, { value: Object.keys(t.bola).length ? t.bola : matn, enumerable: true, writable: true, configurable: true });
  }
  if (stek.length !== 1 || !Object.keys(ildiz).length) throw new Error("XML tugallanmagan");
  const k = Object.keys(ildiz);
  return k.length === 1 ? obj(ildiz[k[0]!]) : ildiz;
}

/** Ko'p qismli so'rovdan faqat matnli qismlar olinadi: yuz rasmi shu yerda tashlab yuboriladi */
function matnQismi(tana: Buffer, tur: string): string {
  const b = /multipart\/[^;]+;.*?boundary="?([^";]+)"?/i.exec(tur)?.[1];
  if (!b) return tana.toString("utf8");
  for (const q of tana.toString("latin1").split(`--${b}`)) {
    const i = q.indexOf("\r\n\r\n");
    if (i < 0 || /content-type:\s*(image|audio|video|application\/octet)/i.test(q.slice(0, i))) continue;
    const matn = Buffer.from(q.slice(i + 4), "latin1").toString("utf8").trim();
    if (/^[{<]/.test(matn)) return matn;
  }
  return "";
}

/** Hech qachon xato otmaydi: tushunilmagan xabar ham xom matni va sababi bilan qaytadi */
export function xabarniOqi(tana: Buffer, contentType: string): { xom: string; hodisa: Hodisa; xato: string } {
  const bosh: Hodisa = { format: "", heartbeat: false, tur: "nomalum", shaxs: "", tashqi_id: "", vaqt: null };
  const matn = matnQismi(tana, contentType).replace(/\0/g, "").trim();
  const xom = matn.slice(0, MATN_CHEGARA);
  if (!matn) return { xom, hodisa: bosh, xato: "Matn yo'q" };
  try {
    const d = matn.startsWith("<") ? xmlOqi(matn) : obj(JSON.parse(matn));
    if (!Object.keys(d).length) throw new Error("Bo'sh xabar");
    const a = ADAPTERLAR.find((x) => x.mos(d))!;
    return { xom, hodisa: { format: a.format, ...a.oqi(d) }, xato: "" };
  } catch (err) {
    return { xom, hodisa: bosh, xato: (err as Error).message.slice(0, 200) };
  }
}
