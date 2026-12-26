// "Qurilmani noldan ulash" videolarining sahnalari. g = gaplar boshlanish vaqti (soniya).
// uch = Blender sahnalari, yor = ustidagi yozuvlar, tel/tab/komp = platforma ekranlari, ram/bos = ajratish va bosish.
const fs = require("fs"), ISH = process.argv[2] ?? ".";
const oqi = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : {});
const J = Object.assign({}, ...["t", "k", "p"].map((x) => oqi(`${ISH}/ekran/joy-${x}.json`))), H = oqi(`${ISH}/ekran/joy-h.json`);
const NUQ = Object.assign({}, ...(fs.existsSync(`${ISH}/uch`) ? fs.readdirSync(`${ISH}/uch`).filter((f) => f.startsWith("nuqtalar-")).map((f) => oqi(`${ISH}/uch/${f}`)) : []));
const nq = (s, n) => NUQ[s]?.[n] ?? [480, 300];
const ram = (n, t, c = 6) => { const [x, y, w, h] = J[n]; return [x - c, y - c, w + 2 * c, h + 2 * c, t]; };
const bos = (n, t) => { const [x, y, w, h] = J[n]; return [x + w / 2, y + h / 2, t]; };
const hr = (s, n, t, u) => [...H[s][n], t, u];
const dr = (n, t, u) => [...J[n], t, u];

exports["qurilma-turniket"] = [
  (g) => ({ foto: "t_umumiy", uch: [["t_umumiy", 0]], k: [[g[1] + 0.8, "Kim o'tgani platformada ko'rinadi", "ok"]] }),
  (g) => ({ uch: [["t_kerak", 0]], yor: [[nq("t_kerak", "terminal"), "Yuz taniydigan qurilma", 1.9, -100, -78], [nq("t_kerak", "kabel"), "Tarmoq kabeli", 4.2, 30, -84], [nq("t_kerak", "router"), "Router", 5.4, -60, -78], [nq("t_kerak", "noutbuk"), "Noutbuk", 6.8, -90, 30]], k: [[g[1] + 0.3, "Tokka faqat elektrik ulaydi", "no"]] }),
  (g) => ({ uch: [["t_joy", 0]], yor: [[nq("t_joy", "turniket"), "Turniket", 1.2, -70, -80], [nq("t_joy", "tosiq"), "To'siq", g[1] + 0.8, -60, 30], [nq("t_joy", "chiqish"), "Chiqish ochiq", g[2] + 0.6, -170, -80, "yashil"]] }),
  (g) => ({ uch: [["t_baland", 0]], yor: [[nq("t_baland", "ol"), "1,45 metr", 3.6, 30, -28]], k: [[g[1] + 0.6, "Orada kamida 30 sm bo'lsin", "ok"]] }),
  (g) => ({ uch: [["t_yomon", 0, 0, "no", "Orqada yorug' deraza"], ["t_yaxshi", g[1], 0, "ok", "Yorug'lik yuzga tushyapti"]] }),
  (g) => ({ uch: [["t_plita", 0, g[1] - 0.9, 1, "Plitani 2 ta vint bilan"], ["t_sim", g[1], g[2] - g[1] - 0.9, 2, "Simlarni teshikdan o'tkazing"], ["t_ilish", g[2], 3.2, 3, "Ilib, pastidan 1 ta vint"]] }),
  (g) => ({ uch: [["t_router", 0, 4.6]], yor: [[nq("t_router", "lan"), "LAN: shu yerga", 3.9, -60, -140, "yashil"]], k: [[g[1] + 0.3, "Chiroq yonsa, aloqa bor", "ok"], [g[2] + 0.3, "Tok simi LAN teshigiga ulanmaydi", "no"]] }),
  (g) => ({ foto: "t_umumiy", tel: [["t-mak", 0, 0, 130], ["t-menyu", g[1] + 2.2, 130]], bos: [bos("uch_nuqta", g[1] + 1.9), bos("m_qur", g[1] + 4.2)], ram: [ram("m_qur", g[1] + 3.4, 0)], k: [[0.7, "Admin bo'lib kiring", 1], [2.6, "Maktablar", 2], [g[1] + 0.6, "Sozlash tugmasi", 3], [g[1] + 3, "Qurilmalar", 4]] }),
  (g) => ({ foto: "t_umumiy", tel: [["t-bor", 0, 300], ["t-qosh", 1.9, 300], ["t-forma", g[1] - 0.2, 320]], bos: [bos("t_bor", 1.6), bos("t_qosh", 3.8), bos("t_saqla", g[2] + 2.6)], ram: [[...ram("t_nom", g[1] + 0.7), g[2]]], k: [[0.7, "Turniket bor", "ok"], [2.4, "Turniket qo'shish", 1], [g[1] + 0.2, "Nomi: Asosiy eshik", 2], [g[2] + 0.2, "Yo'nalishi", 3], [g[2] + 1.8, "Qo'shish", 4]] }),
  (g) => ({ foto: "t_umumiy", tel: [["t-manzil", 0, 250]], ram: [ram("t_manzil", 0.9)], k: [[0.7, "Maxfiy manzil", "@qulf"], [g[1] + 0.3, "Hozir nusxalang", "ok"], [g[1] + 2.4, "Qayta ko'rinmaydi", "no"], [g[2] + 0.5, "Faqat ustaga bering", "ok"]] }),
  (g) => ({ foto: "t_kerak", komp: [["h-kirish", 0]], zum: [[2, 1.5, 230, 0], [g[2] - 0.3, 1.45, 430, 320]], ram: [[46, 5, 330, 34, 2.4, g[2] - 0.5], hr("h-kirish", "log", g[2] + 0.6, g[2] + 1.6), hr("h-kirish", "par", g[2] + 1.7, 99)], kbelgi: [[g[1] + 0.3, "Manzil qurilma ekranida yozilgan", "ok"]] }),
  (g) => ({ foto: "t_kerak", komp: [["h-menyu", 0], ["h-http", g[1] + 1.4]], zum: [[0.5, 1.6, 200, 330], [g[1] + 2.2, 1.35, 560, 420]], ram: [hr("h-menyu", "sc", 0.9, 1.9), hr("h-menyu", "net", 2, 3.2), hr("h-menyu", "ns", 3.4, g[1] + 0.2), hr("h-menyu", "ht", g[1] + 0.4, g[1] + 2), hr("h-http", "hl", g[1] + 3)] }),
  (g) => ({ foto: "t_kerak", komp: [["h-http", 0], ["h-toliq", 1.4]], zum: [[0.3, 1.45, 570, 430]], ram: [hr("h-toliq", "dom", 1.2, g[1]), hr("h-toliq", "url", g[1] + 0.4, g[2]), [286, 419, 548, 82, g[2] + 0.3, g[2] + 2.8], hr("h-toliq", "save", g[2] + 3)] }),
  (g) => ({ foto: "t_kerak", tel: [["t-ulanmagan", 0, 400]], bos: [bos("t_excel", 1.9)], k: [[0.8, "Raqamlar ro'yxati", 1]], komp: [["h-excel", 2.9], ["h-odam", g[1] + 1]], zum: [[g[1] + 1.8, 1.3, 560, 330]], ram: [hr("h-odam", "yuz", g[1] + 2.6, g[2]), hr("h-odam", "emp", g[2] + 0.4)], kbelgi: [[g[2] + 2.6, "Kirish ID si yozilmaydi", "no"]] }),
  (g) => ({ foto: "t_umumiy", tel: [["t-ulanmagan", 0, 400], ["t-aloqada", g[1], 400]], ram: [ram("t_aloqa", g[1] + 1.2, 8)], bos: [bos("t_dav", g[2] + 1.6)], k: [[0.6, "Bir kishi o'tsin", 1], [g[1] + 0.9, "Aloqada", "ok"], [g[1] + 2.4, "Oxirgi hodisalar", "ok"], [g[2] + 0.8, "Davomatga yozilsin", 2]] }),
  (g) => ({ foto: "t_router", bosh: "Chiqmasa, tekshiring", k: [[2.4, "Tok bormi", 1], [3, "Kabel LAN da va chiroq yonyaptimi", 2], [3.7, "Internet bormi", 3], [4.7, "Manzil to'g'rimi", 4], [g[1] + 0.3, "Zavod holatiga qaytarmang", "no"]] }),
  (g) => ({ foto: "t_umumiy", bosh: "Eslab qoling", k: [[1, "Yuz balandligi: 1,45 metr", "ok"], [2.3, "Yorug'lik yuzga tushsin", "ok"], [3.6, "Kabel LAN teshigida", "ok"], [5, "Manzil maxfiy", "ok"]] }),
];

exports["qurilma-kamera"] = [
  (g) => ({ foto: "k_umumiy", uch: [["k_umumiy", 0]], k: [[g[1] + 0.4, "Video yozib olinmaydi", "ok"]] }),
  (g) => ({ uch: [["k_kerak", 0]], yor: [[nq("k_kerak", "kamera"), "Kamera", 1.7, -90, -80], [nq("k_kerak", "kabel"), "Tarmoq kabeli", 3.5, 90, -84], [nq("k_kerak", "pult"), "PoE kommutator", 4.7, -150, 60], [nq("k_kerak", "router"), "Router", 6.2, -70, -84], [nq("k_kerak", "kompyuter"), "Kompyuter", 7.6, -130, -78]], k: [[g[1] + 0.4, "Windows 10 yoki yangisi", "ok"]] }),
  (g) => ({ foto: "k_umumiy", ustun: [["Mumkin", "ok", [[0.8, "Kirish eshigi"], [1.7, "Yo'lak"], [2.4, "Hovli"], [3.2, "Sinfxona"]]], ["Mumkin emas", "no", [[g[1] + 0.5, "Hojatxona"], [g[1] + 1.8, "Kiyim almashtirish xonasi"]]]] }),
  (g) => ({ uch: [["k_baland", 0]], yor: [[nq("k_baland", "ol"), "2,5–3 metr", 2.8, 28, -30]], k: [[g[1] + 0.5, "Butun xona ko'rinadi", "ok"]] }),
  (g) => ({ uch: [["k_yomon", 0, 0, "no", "Derazaga qarab turibdi"], ["k_yaxshi", g[1], 0, "ok", "Deraza kameraning orqasida"]] }),
  (g) => ({ uch: [["k_teshik", 0, g[1] - 0.9, 1, "Burg'ulang, dyubel qo'ying"], ["k_vint", g[1], g[2] - g[1] - 0.9, 2, "Vintlar bilan qotiring"], ["k_burish", g[2], 2.4, 3, "Xona o'rtasiga buring"]] }),
  (g) => ({ uch: [["k_tarmoq", 0]], yor: [[nq("k_tarmoq", "kamera"), "Kamera", 0.6, 40, -10], [nq("k_tarmoq", "pult"), "PoE kommutator", 1.8, -330, -22], [nq("k_tarmoq", "router"), "Router", g[2] + 0.8, -70, -84], [nq("k_tarmoq", "kompyuter"), "Kompyuter", g[2] + 2.4, -160, -20]], k: [[g[1] + 0.4, "Bitta kabelda tok ham, tarmoq ham", "ok"]] }),
  (g) => ({ foto: "k_kerak", komp: [["h-kamera", 0]], zum: [[g[1] - 0.4, 1.45, 560, 250]], ram: [hr("h-kamera", "cod", g[1] + 1.8)], kbelgi: [[g[1] + 2.4, "Video turi: H.264", "ok"]] }),
  (g) => ({ foto: "k_umumiy", tel: [["k-mak", 0, 0, 180], ["k-menyu", g[1] + 3.3, 180]], bos: [bos("uch_nuqta", g[1] + 3), bos("m_kam", g[1] + 5.2)], ram: [ram("m_kam", g[1] + 4.3, 0)], k: [[0.9, "Admin bo'lib kiring", 1], [g[1] + 0.4, "Maktablar", 2], [g[1] + 1.9, "Sozlash tugmasi", 3], [g[1] + 3.9, "Kuzatuv kameralari", 4]] }),
  (g) => ({ foto: "k_kerak", tel: [["k-dialog", 0, 330]], bos: [bos("k_yuk", 1.2)], k: [[0.5, "Yuklab olish", 1], [2.2, "Doimiy papkaga qo'ying", 2], [g[1] + 0.3, "Ikki marta bosib oching", 3], [g[2] + 3.6, "Faylni faqat platformadan oling", "ok"]] }),
  (g) => ({ foto: "k_kerak", tel: [["k-dialog", 0, 330], ["k-kalit", 1.8, 330]], bos: [bos("k_kalit", 1.5)], k: [[0.5, "Kalit olish", 1], [2.4, "Nusxalang", 2]], komp: [["d-kalit", g[1]], ["d-ulandi", g[2]]], zum: [[g[1] + 0.4, 1.35, 430, 200], [g[2] + 0.4, 1.5, 400, 130]], ram: [dr("d_kalit", g[1] + 0.9, g[1] + 2.4), dr("d_saqla", g[1] + 2.6, g[2]), [139, 124, 330, 40, g[2] + 0.8]] }),
  (g) => ({ foto: "k_kerak", komp: [["d-toliq", 0]], zum: [[0.05, 1.25, 430, 760], [g[1] + 0.1, 1.25, 430, 980]], ram: [dr("d_qidir", 1, 2.6), dr("d_manzil", 2.8, g[1]), [145, 945, 570, 122, g[1] + 0.7, g[1] + 3], dr("d_qosh", g[1] + 3.2)], kbelgi: [[g[2] + 0.5, "NVR bo'lsa, hammasi birdan qo'shiladi", "ok"]] }),
  (g) => ({ foto: "k_kerak", komp: [["d-toliq", 0]], zum: [[0.05, 1.35, 400, 370], [g[1], 1.35, 430, 1240]], ram: [dr("d_nom", 1, g[1]), [139, 1238, 400, 32, g[1] + 1.2]], kbelgi: [[g[2] + 0.4, "Kompyuter doim yoqiq", "ok"]] }),
  (g) => ({ foto: "k_umumiy", tel: [["k-tab", 0], ["k-devor", g[1], 60], ["k-katta", g[2] + 1.4]], bos: [bos("k_kart", 3.8), bos("k_bir", g[2] + 1.1)], k: [[0.8, "Kuzatuv", 1], [3, "Maktabni tanlang", 2], [g[1] + 0.4, "4 ta kamera birga", "ok"], [g[2] + 1.2, "Bosing: katta ekran", "ok"]] }),
  () => ({ foto: "k_tarmoq", bosh: "Ko'rinmasa, tekshiring", k: [[3, "Kompyuter yoqiqmi", 1], [4.1, "Internet bormi", 2], [5.1, "Kameraga tok boryaptimi", 3], [6.4, "Paroli to'g'rimi", 4]] }),
  (g) => ({ foto: "k_umumiy", tel: [["k-direktor", 0, 300]], ram: [[16, 704, 358, 68, g[1] + 1]], k: [[1, "Yuqori burchak", "ok"], [2.4, "Derazaga qaratmang", "no"], [3.8, "Kompyuter yoqiq", "ok"], [g[1] + 0.6, "Direktor: bosh sahifa, Kuzatuv", "ok"]] }),
];

exports["qurilma-planshet"] = [
  (g) => ({ foto: "p_umumiy", uch: [["p_umumiy", 0]], k: [[g[1] + 2.4, "Davomatga o'zi yozadi", "ok"]] }),
  (g) => ({ uch: [["p_kerak", 0]], yor: [[nq("p_kerak", "planshet"), "Planshet", 1.8, -90, -80], [nq("p_kerak", "ushlagich"), "Ushlagich", 4.2, -100, -80], [nq("p_kerak", "sim"), "Zaryad simi", 5.7, -40, -96], [nq("p_kerak", "rozetka"), "Rozetka", g[1] + 0.6, -70, 34]], k: [[g[1] + 1.8, "Yaxshi Wi-Fi", "ok"]] }),
  (g) => ({ uch: [["p_joy", 0]], yor: [[nq("p_joy", "masofa"), "1–3 metr", 4, 34, -20]], k: [[g[1] + 0.5, "Yon devorga qaratmang", "no"]] }),
  (g) => ({ uch: [["p_baland", 0]], yor: [[nq("p_baland", "ol"), "1,4–1,6 metr", 3.6, 28, -30]], k: [[g[1] + 0.6, "Kichiklar uchun biroz pastga eging", "ok"]] }),
  (g) => ({ uch: [["p_yomon", 0, 0, "no", "Orqada yorug' deraza"], ["p_yaxshi", g[1], 0, "ok", "Yorug'lik yuzga tushyapti"]] }),
  (g) => ({ uch: [["p_ushla", 0, g[1] - 0.9, 1, "Ushlagichni qotiring"], ["p_joyla", g[1], g[2] - g[1] - 0.8, 2, "Planshetni joylang"], ["p_quvvat", g[2], 2.4, 3, "Zaryad doim ulangan"]] }),
  (g) => ({ foto: "p_umumiy", tel: [["p-kirish", 0, 0, 60]], ram: [[202, 505, 176, 98, g[2] + 0.6]], k: [[0.9, "Chrome yoki Safari", "ok"], [3.4, "bot-name-maker<br>.onrender.com", 1], [g[1] + 0.4, "Telegram ichida emas", "no"], [g[2] + 0.4, "Direktor, zavuch yoki admin", 2]] }),
  (g) => ({ foto: "p_umumiy", tel: [["p-face", 0, 0, 130], ["p-royxat", g[1] + 2.4], ["p-rozi", g[2] + 0.1, 654]], bos: [bos("p_yuz", g[1] + 1.9), bos("p_olish", g[2] - 0.6)], ram: [ram("p_sinf", g[1] + 3, 3), [10, 1096, 370, 62, g[2] + 0.6]], k: [[g[1] + 0.5, "Yuz qo'shish", 1], [g[1] + 2.8, "Sinf", 2], [g[1] + 3.9, "O'quvchi", 3], [g[2] + 0.4, "Ota-ona roziligi shart", "ok"]] }),
  (g) => ({ foto: "p_umumiy", tel: [["p-olish0", 0, 654], ["p-olish3", g[1] + 1.8, 654], ["p-olish5", g[1] + 4.2, 654], ["p-olindi", g[2] + 1.2]], k: [[0.7, "Kameraga qarang", 1], [g[1] + 2, "Chapga, o'ngga", 2], [g[1] + 4.4, "Yuqoriga, pastga", 3], [g[2] + 0.4, "15 soniya", "ok"]] }),
  (g) => ({ foto: "p_umumiy", tel: [["p-face", 0, 60]], tab: [["p-kiosk0", g[1] - 0.2]], bos: [bos("p_skan", 3), bos("p_bosh", g[1] + 1.4)], k: [[1.6, "Skanerlashni boshlash", 1], [g[1] + 0.3, "Boshlash", 2], [g[2] + 0.7, "Kameraga ruxsat bering", 3]] }),
  (g) => ({ foto: "p_umumiy", tab: [["p-kiosk2", 0]], k: [[1.8, "Yuz tanildi", "ok"], [g[1] + 0.3, "Ismi va vaqti chiqdi", "ok"], [g[1] + 2.5, "Davomatga yozildi", "ok"]] }),
  (g) => ({ uch: [["p_umumiy", 0]], k: [[0.5, "Sahifa ochiq tursin", 1], [g[1] + 1.2, "Internetsiz ham taniydi", 2], [g[1] + 3.8, "Yozuvlar keyin yuboriladi", 3]] }),
  (g) => ({ foto: "p_umumiy", tel: [["p-belgi", 0, 150], ["p-direktor", g[1], 300]], ram: [[298, 312, 62, 38, 2.6], [16, 698, 358, 68, g[1] + 2.4]], k: [[0.5, "Admin: Qurilmalar", 1], [2.4, "Face ID plansheti bor", "ok"], [g[1] + 0.4, "Direktor: bosh sahifa", 2], [g[1] + 2.2, "Kuzatuv: jonli ko'rish", "ok"]] }),
  (g) => ({ foto: "p_yaxshi", bosh: "Tanimasa, tekshiring", k: [[2.5, "Kamera tozami", 1], [3.6, "Yorug'lik yetarlimi", 2], [5, "Yuzi ro'yxatga olinganmi", 3], [g[1] + 0.8, "Unga qadar: Qo'lda belgilash", "ok"]] }),
  () => ({ foto: "p_umumiy", bosh: "Eslab qoling", k: [[1, "Yo'lga qaratib", "ok"], [2.2, "Yuz balandligida", "ok"], [3.4, "Yorug'lik yuzga tushsin", "ok"], [4.7, "Doim quvvatda", "ok"]] }),
];
