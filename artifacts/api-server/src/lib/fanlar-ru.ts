// Fan nomlarining ruschasi. Bazadagi yozuv har xil (harf xatolari ham bor), shuning uchun sodda ko'rinishga keltirib solishtiriladi.
const RU: Record<string, string> = {
  onatili: "Родной язык", onatilivaadabiyot: "Родной язык и литература", adabiyot: "Литература", ozbektili: "Узбекский язык", davlattili: "Государственный язык",
  ingliztili: "Английский язык", rustili: "Русский язык", nemistili: "Немецкий язык", fransuztili: "Французский язык", chettili: "Иностранный язык",
  matematika: "Математика", algebra: "Алгебра", geometriya: "Геометрия", geometrya: "Геометрия", informatika: "Информатика", infarmatika: "Информатика",
  fizika: "Физика", kimyo: "Химия", biologiya: "Биология", geografiya: "География", astronomiya: "Астрономия", astranomiya: "Астрономия",
  tabiiy: "Естественные науки", tabiiyfan: "Естественные науки", tabiiyfanlar: "Естественные науки",
  tarix: "История", ozbekistontarixi: "История Узбекистана", jahontarixi: "Всемирная история", jaxontarixi: "Всемирная история",
  huquq: "Право", iqtisodiyot: "Экономика", iqtisodiyotasoslari: "Основы экономики", iqtisodiyotvabiznes: "Экономика и бизнес", tadbirkorlik: "Предпринимательство",
  jismoniytarbiya: "Физкультура", musiqa: "Музыка", tasviriysanat: "Изобразительное искусство", texnologiya: "Технология", texnalogiya: "Технология",
  chizmachilik: "Черчение", tarbiya: "Воспитание", tarbiyasoati: "Воспитательный час", kelajaksoat: "Час будущего", kelajaksoati: "Час будущего",
  kasbiytalim: "Профессиональное обучение", kasibtalimi: "Профессиональное обучение", chqbt: "ДПМ", sinfsoati: "Классный час",
  // eMaktab'dagi nomlari
  informatikavaaxborottexnalogiya: "Информатика", informatikavaaxborottexnologiya: "Информатика", informatikavaaxborottexnologiyalari: "Информатика", rustilionatilidaemas: "Русский язык",
  musiqamadanyati: "Музыка", musiqamadaniyati: "Музыка", davlatvahuquqasoslari: "Право", kasibiytalimi: "Профессиональное обучение", chaqiruvgaqadarboshlangichtayyorgarlik: "ДПМ",
};
export const fanKaliti = (s: string) => s.toLowerCase().replace(/ç/g, "ch").replace(/ö/g, "o").replace(/ş/g, "sh").replace(/[^a-z]/g, "");

/** Noma'lum fan o'z holicha qoladi */
export const fanRu = (fan: string): string => (Object.hasOwn(RU, fanKaliti(fan)) ? RU[fanKaliti(fan)]! : fan);

/** Jadvalda xato yozilgan nomning to'g'risi. Faqat ko'rsatish uchun: bazadagi yozuvga tegilmaydi */
const TOGRI: Record<string, string> = {
  infarmatika: "Informatika", astranomiya: "Astronomiya", geometrya: "Geometriya", jaxontarixi: "Jahon tarixi", kelajaksoat: "Kelajak soati", texnalogiya: "Texnologiya",
  chizmachilik: "Chizmachilik", chqbt: "ChQBT", ozbekistontarixi: "O'zbekiston tarixi", ozbektili: "O'zbek tili", musiqamadanyati: "Musiqa madaniyati", kasibtalimi: "Kasbiy ta'lim", kasibiytalimi: "Kasbiy ta'lim",
};
export const fanYozuvi = (fan: string): string => (Object.hasOwn(TOGRI, fanKaliti(fan)) ? TOGRI[fanKaliti(fan)]! : fan);
