// Maktab eshigi yoki sinf uchun A4 varaqa: umumiy QR kod va uch qadam. Rasm qilib chiziladi, saqlash va chop etish bir xil ko'rinadi.
export interface VaraqaMalumoti { maktab: string; sinf: string | null; rus: boolean; yuz: boolean; havola: string }

const EN = 1240, BOY = 1754, CHET = 96;
const maktabRu = (nom: string) => nom.replace(/^(\d+)-(?:sonli )?maktab$/i, "Школа №$1");

export async function varaqaChiz(m: VaraqaMalumoti, qr: HTMLCanvasElement): Promise<Blob> {
  const c = Object.assign(document.createElement("canvas"), { width: EN, height: BOY });
  const g = c.getContext("2d")!;
  await document.fonts?.ready;
  const shrift = getComputedStyle(document.body).fontFamily || "sans-serif";
  /** Sig'magan matn kichrayadi */
  const yoz = (matn: string, x: number, y: number, olcham: number, o: { qalin?: number; rang?: string; en?: number; orta?: boolean } = {}) => {
    let k = olcham;
    do { g.font = `${o.qalin ?? 400} ${k}px ${shrift}`; k -= 2; } while (g.measureText(matn).width > (o.en ?? EN - 2 * CHET) && k > 16);
    g.fillStyle = o.rang ?? "#14213d"; g.textAlign = o.orta ? "center" : "left"; g.textBaseline = "alphabetic";
    g.fillText(matn, x, y);
  };
  g.fillStyle = "#fff"; g.fillRect(0, 0, EN, BOY);
  g.fillStyle = "#1e2a5a"; g.fillRect(0, 0, EN, 330);
  const [asosiy, ikkinchi] = m.rus && m.sinf ? ["ru", ""] : ["uz", m.rus ? "ru" : ""];
  const L = (uz: string, ru: string) => (asosiy === "ru" ? ru : uz);
  yoz(`${L(m.maktab, maktabRu(m.maktab))}${m.sinf ? `, ${m.sinf} ${L("sinf", "класс")}` : ""}`, CHET, 118, 46, { rang: "#c9d4ff", qalin: 600 });
  yoz(m.yuz ? L("Farzandingiz maktabga keldimi?", "Ребёнок уже в школе?") : L("Hurmatli ota-onalar!", "Уважаемые родители!"), CHET, 206, 70, { rang: "#fff", qalin: 800 });
  yoz(m.yuz ? L("Telegramingizga darrov xabar keladi", "Сообщение сразу придёт в ваш Telegram") : L("Farzandingizga Telegramda ulaning", "Подключитесь к ребёнку в Telegram"), CHET, 274, 44, { rang: "#fff" });

  const Q = 620, qx = (EN - Q) / 2, qy = 400;
  g.strokeStyle = "#1e2a5a"; g.lineWidth = 6; g.beginPath(); g.roundRect(qx - 34, qy - 34, Q + 68, Q + 68, 36); g.stroke();
  g.imageSmoothingEnabled = false; g.drawImage(qr, qx, qy, Q, Q);
  yoz(L("Telefon kamerasini shu kodga tuting", "Наведите камеру телефона на код"), EN / 2, qy + Q + 96, 40, { qalin: 700, orta: true });
  if (ikkinchi) yoz("Наведите камеру телефона на код", EN / 2, qy + Q + 142, 32, { rang: "#5b6785", orta: true });

  const qadamlar: [string, string][] = [
    [L("Telegramda «Boshlash»ni bosing", "Нажмите «Начать» в Telegram"), "Нажмите «Начать» в Telegram"],
    [L("Farzandingizning familiyasi va ismini yozing", "Напишите фамилию и имя ребёнка"), "Напишите фамилию и имя ребёнка"],
    [L("Sinf rahbari tasdiqlaydi, tayyor", "Классный руководитель подтвердит, готово"), "Классный руководитель подтвердит, готово"],
  ];
  qadamlar.forEach(([uz, ru], i) => {
    const y = 1236 + i * 118;
    g.fillStyle = "#1e2a5a"; g.beginPath(); g.arc(CHET + 36, y, 36, 0, Math.PI * 2); g.fill();
    yoz(String(i + 1), CHET + 36, y + 14, 40, { rang: "#fff", qalin: 800, orta: true });
    yoz(uz, CHET + 100, y + (ikkinchi ? 2 : 14), 40, { qalin: 600, en: EN - 2 * CHET - 100 });
    if (ikkinchi) yoz(ru, CHET + 100, y + 40, 29, { rang: "#5b6785", en: EN - 2 * CHET - 100 });
  });
  g.fillStyle = "#e6eaf5"; g.fillRect(CHET, 1580, EN - 2 * CHET, 3);
  yoz(L(m.yuz ? "Keldi-ketdi, baholar, uy vazifasi va kelmaslik arizasi: hammasi botda" : "Baholar, uy vazifasi, davomat va kelmaslik arizasi: hammasi botda", "Посещаемость, оценки, домашнее задание и заявления: всё в боте"), CHET, 1636, 32, { rang: "#33405f" });
  yoz(m.havola.replace(/^https:\/\//, "").replace(/\?.*/, ""), CHET, 1690, 32, { rang: "#1e2a5a", qalin: 700 });
  return new Promise((ok, yoq) => c.toBlob((b) => (b ? ok(b) : yoq(new Error("Varaqa tayyorlanmadi"))), "image/png"));
}
