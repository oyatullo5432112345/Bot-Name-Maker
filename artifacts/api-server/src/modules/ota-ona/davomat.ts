// Ota-onaga ko'rinadigan davomat. Aniq bilinmagan kun (kiosk sinfda ishlamagan, bolaning yuzi kiritilmagan) "kelmagan" deyilmaydi.
import { periodLines } from "../faceid/own-attendance.routes.js";
import { ishonchliKunlar } from "../etibor/hisob.js";
import type { Bola } from "./kalit.js";

export async function bolaDavomati(bola: Bola, dan: string, gacha: string) {
  const [kunlar, ishonchli] = await Promise.all([periodLines(bola.maktab_id, [bola], dan, gacha), ishonchliKunlar(bola, dan, gacha)]);
  return kunlar.map((k) => (k.state === "kelmagan" && !ishonchli.has(k.date) ? { ...k, state: "belgilanmagan" } : k));
}
