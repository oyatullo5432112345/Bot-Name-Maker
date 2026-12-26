// Platformaga taklif: tayyor video yoki rasm va matn. E'lon bo'limida tanlanadi, avval yuboruvchining o'ziga ko'rinadi.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { InlineKeyboard, InputFile, type Api } from "grammy";
import { siteUrl } from "../lib/site-url.js";
import { tilda, type Til } from "../lib/til.js";
import { esc, uzDateStr } from "../lib/tg-shared.js";
import { PRO_REJALAR } from "../modules/tolov/pro.js";

export type Taklif = "oquvchi" | "ustoz" | "sertifikat" | "tanga" | "kundalik" | "qoldirgan";
type Rasmli = "sertifikat" | "tanga" | "kundalik"; // qolganlari video
const rasmli = (t: Taklif): t is Rasmli => t === "sertifikat" || t === "tanga" || t === "kundalik";

/** Kundalik.com tahlili haqidagi xabar va video hozircha faqat shu maktablarda: qolganlarida baholar hali yuklanmagan */
export const KUNDALIK_MAKTABLARI = [3];
/** "qoldirgan" xabari uchun: sinf ikki chorakda jami nechta dars qoldirgani. Ismlar yozilmaydi */
export interface SinfDarslari { sinf: string; soat: number }

const SONIYA: Record<Exclude<Taklif, Rasmli>, number> = { oquvchi: 54, ustoz: 44, qoldirgan: 44 };
const OLCHAM: Partial<Record<Taklif, [number, number]>> = { qoldirgan: [720, 1280] };
const idlar = new Map<Taklif, string>(); // Telegram bergan fayl raqami: fayl bir marta yuklanadi
export const taklifFayli = (t: Taklif) => path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/bot/video", `taklif-${t}.${rasmli(t) ? "jpg" : "mp4"}`); // dist/ ichidan

const RU: Record<Exclude<Taklif, "ustoz">, (bugun: string, s?: SinfDarslari) => string> = {
  kundalik: () => `📊 <b>Ваши баллы за 1 и 2 четверть проанализированы!</b>

Оценки из электронного журнала eMaktab (Kundalik.com) перенесены на платформу Ta'lim.

<b>Что вы увидите:</b>
📈 Процент усвоения по каждому предмету
🏆 Самый сильный предмет и предмет, над которым стоит поработать
🗓 1 и 2 четверть рядом
⏰ Сколько уроков пропущено

<b>Как посмотреть?</b>
1. Нажмите «Войти на платформу»
2. В первый раз: «Регистрация», ID даёт классный руководитель
3. Откройте раздел «Kundalik.com»

❓ Ваших оценок нет? Напишите на платформе в «Поддержку».`,
  qoldirgan: (_, s) => `😱 <b>Ого, сколько уроков пропущено!</b>
${s?.soat ? `
${esc(s.sinf)} класс за 1 и 2 четверть пропустил уроков: <b>${s.soat}</b>.
` : ""}
🤔 А сколько из них ваших? Посмотрите сами:

1. Войдите на платформу
2. Откройте раздел «Kundalik.com»
3. Нажмите «Пропуски»: видно по каждому предмету

📈 Там же процент усвоения по всем предметам. На видео показано, как посмотреть.

❓ Ваших данных нет? Напишите на платформе в «Поддержку».`,
  sertifikat: () => `🎓 <b>Такой сертификат может быть и у вас!</b>

Пройдите онлайн-курс на платформе Ta'lim, и в сертификате будет ваше имя.

🎬 К каждому уроку есть видео (на узбекском языке)
⏱ Один модуль занимает 10 минут
✅ Прошли все модули, и сертификат сразу готов
📥 Его можно сохранить в телефон или распечатать

<b>С чего начать?</b>
Войдите на платформу и откройте раздел «Онлайн-курс».

Кто в классе получит первый сертификат? 🏆`,
  tanga: () => `🪙 <b>Зарабатывайте монеты, получайте Pro!</b>

Монеты даются за учёбу:

📖 Хорошие оценки: до 15 в день
📚 Прочитали книгу и сдали тест: +25
📅 Неделя без пропусков: +10, месяц: +30
🏆 1-е место на олимпиаде: +100
🚀 Каждый день, когда вы заходите: +2

<b>Обменяйте монеты на Pro:</b>
👑 7 дней Pro за ${PRO_REJALAR[0].tanga} монет
👑 30 дней Pro за ${PRO_REJALAR[1].tanga} монет

Рядом с вашим именем появится золотой знак PRO. Дни Pro не сгорают: они включатся сами, когда понадобятся.

<b>Где это?</b>
Откройте на платформе раздел «Мои монеты», затем «Магазин».

Кто в классе первым получит Pro? 🔥`,
  oquvchi: (bugun) => `🎓 <b>Дорогие ученики и родители, добро пожаловать на платформу Ta'lim!</b>

📅 Расписание, оценки и домашнее задание в вашем телефоне
🪙 Заходите каждый день, копите монеты, поднимайтесь в рейтинге района
${bugun < "2026-12-31" ? "🎁 31 декабря откроется праздничный подарок\n" : ""}${bugun < "2027-01-01" ? "🎮 С 1 января начинаются игры для ума" : "🎮 Проверьте знания в играх для ума"}
👨‍👩‍👧 Отдельная страница для родителей: оценки и посещаемость ребёнка

<b>Первый вход:</b>
1. Нажмите «Войти на платформу»
2. «Регистрация», затем «Я ученик»
3. Выберите школу, класс и своё имя
4. Введите 4-значный ID и номер телефона

ID и ссылку для родителей даёт классный руководитель. Не пишите ID в группу и никому не говорите.`,
};

export function taklifMatni(t: Taklif, bugun = uzDateStr(), til: Til = "uz", s?: SinfDarslari): string {
  if (til === "ru" && t !== "ustoz") return RU[t](bugun, s);
  if (t === "kundalik") return `📊 <b>1 va 2-chorak ballaringiz tahlil qilindi!</b>

eMaktab (Kundalik.com) jurnalidagi baholaringiz Ta'lim platformasiga o'tkazildi.

<b>Nimalarni ko'rasiz?</b>
📈 Har bir fandan o'zlashtirish foizi
🏆 Eng kuchli faningiz va ko'proq ishlash kerak bo'lgani
🗓 1 va 2-chorak yonma-yon
⏰ Nechta dars qoldirganingiz

<b>Qanday ko'raman?</b>
1. «Platformaga kirish»ni bosing
2. Birinchi marta bo'lsa, «Ro'yxatdan o'tish». ID ni sinf rahbari beradi
3. «Kundalik.com» bo'limini oching

❓ Sizniki chiqmasa, platformadagi «Qo'llab-quvvatlash»ga yozing.`;
  if (t === "qoldirgan") return `😱 <b>Voy-bo', shuncha soat dars qoldirib yuboribsizku!</b>
${s?.soat ? `
${esc(s.sinf)} sinf 1 va 2-chorakda jami <b>${s.soat} soat</b> dars qoldiribdi.
` : ""}
🤔 Shundan nechtasi sizniki? O'zingiz ko'ring:

1. Platformaga kiring
2. «Kundalik.com» bo'limini oching
3. «Davomat»ni bosing, har bir fandan ko'rinadi

📈 O'sha yerda hamma fandan o'zlashtirish foizingiz ham bor. Qanday ko'rish videoda.

❓ Sizniki chiqmasa, platformadagi «Qo'llab-quvvatlash»ga yozing.`;
  if (t === "sertifikat") return `🎓 <b>Bunday sertifikat sizda ham bo'lishi mumkin!</b>

Ta'lim platformasidagi onlayn kursni tugating, sertifikatga ismingiz yoziladi.

🎬 Har darsning videosi bor, hammasi o'zbekcha
⏱ Bitta modul 10 daqiqa
✅ Hamma modulni tugatsangiz, sertifikat o'sha zahoti tayyor
📥 Telefonga saqlaysiz yoki chop etasiz

<b>Qanday boshlanadi?</b>
Platformaga kiring va «Onlayn kurs» bo'limini oching.

Sinfda birinchi sertifikatni kim oladi? 🏆`;
  if (t === "tanga") return `🪙 <b>Tanga ishlang, Pro oling!</b>

Tanga o'qiganingiz uchun beriladi:

📖 Yaxshi baholar: bir kunda 15 tagacha
📚 Kitobni o'qib, testdan o'tsangiz: +25
📅 Bir hafta dars qoldirmasangiz: +10, bir oy: +30
🏆 Olimpiadada 1-o'rin: +100
🚀 Har kuni platformaga kirsangiz: +2

<b>Tangani Pro ga almashtiring:</b>
👑 7 kun Pro: ${PRO_REJALAR[0].tanga} tanga
👑 30 kun Pro: ${PRO_REJALAR[1].tanga} tanga

Ismingiz yonida oltin PRO belgisi turadi. Pro kunlaringiz kuymaydi, kerak bo'lganda o'zi yoqiladi.

<b>Qayerda?</b>
Platformada «Tangalarim» sahifasini, keyin «Do'kon»ni oching.

Sinfda birinchi Pro kim bo'ladi? 🔥`;
  if (t === "ustoz") return `👩‍🏫 <b>Hurmatli ustozlar, Ta'lim platformasiga marhamat!</b>

✅ Bahoni telefondan qo'yasiz
📝 Uy vazifasini bir marta yozasiz, kim bajarganini ko'rasiz
🤖 Dars jadvali va davomatni sinf guruhiga bot o'zi yozadi
🎓 Onlayn kursda o'qib, sertifikat olasiz

<b>Birinchi marta kirish:</b>
1. Pastdagi «Platformaga kirish»ni bosing
2. «Ro'yxatdan o'tish», keyin «O'qituvchi yoki rahbarman»
3. Rahbariyat bergan 5 xonali ID ni yozing
4. Telefon raqamingizni yozib, o'zingizga parol yarating

ID yo'qmi? Direktor yoki zavuchdan so'rang.`;
  return `🎓 <b>Aziz o'quvchilar va ota-onalar, Ta'lim platformasiga marhamat!</b>

📅 Dars jadvali, baholar va uy vazifasi telefoningizda
🪙 Har kuni kiring, tanga yig'ing, tuman reytingida ko'tariling
${bugun < "2026-12-31" ? "🎁 31-dekabrda bayram sovg'asi ochiladi\n" : ""}${bugun < "2027-01-01" ? "🎮 1-yanvardan aql o'yinlari boshlanadi" : "🎮 Aql o'yinlarida bilimingizni sinang"}
👨‍👩‍👧 Ota-onalarga alohida sahifa: farzandingiz baholari va davomati

<b>Birinchi marta kirish:</b>
1. Pastdagi «Platformaga kirish»ni bosing
2. «Ro'yxatdan o'tish», keyin «O'quvchiman»
3. Maktab, sinf va ismingizni tanlang
4. 4 xonali ID va telefon raqamingizni yozing

ID va ota-ona havolasini sinf rahbari beradi. ID ni guruhga yozmang, hech kimga aytmang.`;
}

export function taklifTugmalari(botNomi: string, til: Til = "uz"): InlineKeyboard {
  const kb = new InlineKeyboard();
  const sayt = siteUrl();
  if (sayt) kb.url(tilda(til)("🚀 Platformaga kirish", "🚀 Войти на платформу"), `${sayt}/login`).row();
  return kb.url(tilda(til)("🤖 Botga ulanish", "🤖 Подключиться к боту"), `https://t.me/${botNomi}?start=sinf`)
    .url(tilda(til)("👨‍👩‍👧 Ota-onalar", "👨‍👩‍👧 Родителям"), `https://t.me/${botNomi}?start=oo`);
}

/** Rus sinf guruhiga ruscha matn bilan boradi, o'zbekchasi pastidan alohida (rasm va video izohiga ikkalasi sig'maydi).
 *  Bitta chatga yuboradi (ko'rib chiqish uchun yuboruvchining o'ziga ham), xabar raqamini qaytaradi */
export async function taklifYubor(api: Api, chatId: number, t: Taklif, botNomi: string, til: Til = "uz", s?: SinfDarslari): Promise<number> {
  const manba = idlar.get(t) ?? new InputFile(taklifFayli(t));
  const [width, height] = OLCHAM[t] ?? [960, 1200];
  const umumiy = { caption: taklifMatni(t, undefined, til, s), parse_mode: "HTML" as const, reply_markup: taklifTugmalari(botNomi, til) };
  const m = await (rasmli(t) ? api.sendPhoto(chatId, manba, umumiy)
    : api.sendVideo(chatId, manba, { ...umumiy, supports_streaming: true, width, height, duration: SONIYA[t] })
  ).catch((err: unknown) => { idlar.delete(t); throw err; });
  const id = "photo" in m ? m.photo.at(-1)?.file_id : m.video?.file_id;
  if (id) idlar.set(t, id);
  if (til === "ru" && t !== "ustoz") await api.sendMessage(chatId, taklifMatni(t, undefined, "uz", s), { parse_mode: "HTML", reply_markup: taklifTugmalari(botNomi) });
  return m.message_id;
}
