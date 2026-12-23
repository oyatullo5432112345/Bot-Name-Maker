// Tayyor kurs matnlari va savollari. Bazadagi kurs_modullar / kurs_savollar bo'sh rollar uchun ishlatiladi.
// Savolda birinchi javob to'g'ri, o'quvchiga aralashtirib ko'rsatiladi.
import type { CourseRole } from "./course.js";

type Lesson = [title: string, text: string];
type Question = [text: string, correct: string, ...wrong: string[]];
interface Course { lessons: Lesson[]; questions: Question[] }

const LOGIN_SAFETY_QUESTION: Question = [
  "Tanishingiz sizning kirish ma'lumotingizni so'radi. Nima qilasiz?",
  "Bermayman, u faqat o'zimniki", "Faqat eng yaqin do'stimga beraman", "Yozib, sinf doskasiga ilib qo'yaman", "Guruhga yuboraman",
];

export const DEFAULT_COURSES: Record<CourseRole, Course> = {
  oquvchi: {
    lessons: [
      ["Platformaga kirish", "Kirish uchun maktabingizni, sinfingizni va ismingizni tanlaysiz, keyin 4 xonali ID raqamingizni yozasiz. ID raqamni sinf rahbari yoki maktab ma'muriyati beradi. U sizning kalitingiz: hech kimga aytmang. Raqamni unutsangiz, sinf rahbariga murojaat qiling."],
      ["Baholar va dars jadvali", "\"Baholash\" bo'limida o'qituvchilar qo'ygan baholaringizni ko'rasiz. Baholar 1 dan 5 gacha qo'yiladi. \"Dars jadvali\" bo'limida haftalik darslaringiz turadi. Baho noto'g'ri qo'yilgan deb o'ylasangiz, shu fan o'qituvchisiga ayting: bahoni qo'ygan o'qituvchi uni tuzata oladi."],
      ["Tanga va do'kon", "Yaxshi baholar, har kuni kirish, darslarni qoldirmaslik va olimpiadada qatnashish uchun tanga beriladi. Tangani do'konda profil bezaklariga almashtirasiz. Tanga pul emas: uni sotib ham, sotib olib ham bo'lmaydi."],
      ["Kutubxona", "Kutubxonadan kitob olsangiz, uni o'qishga 10 kun beriladi. Kitobni o'qib bo'lgach, test topshirasiz. Bir vaqtda bitta kitob olinadi: avval shuni tugating, keyin yangisini tanlang."],
      ["Internetda xavfsizlik va odob", "Parol, ID raqam, uy manzili va telefon raqamini notanish odamlarga yozmang. Notanish havolani ochmang. Kimdir haqorat qilsa yoki qo'rqitsa, javob qaytarmang: ota-onangizga yoki sinf rahbariga ko'rsating. O'zingiz ham boshqalarga hurmat bilan yozing."],
    ],
    questions: [
      ["O'quvchining kirish ID raqami necha xonali?", "4 xonali", "3 xonali", "8 xonali", "10 xonali"],
      ["ID raqamingizni unutsangiz, kimga murojaat qilasiz?", "Sinf rahbariga", "Boshqa sinf o'quvchisiga", "Internetdagi notanish odamga", "Hech kimga"],
      ["Kirish sahifasida ID raqamdan oldin nimani tanlaysiz?", "Maktab, sinf va ismni", "Fan va o'qituvchini", "Kitobni", "O'yinni"],
      ["Platformada baholar qaysi oraliqda qo'yiladi?", "1 dan 5 gacha", "0 dan 100 gacha", "1 dan 10 gacha", "A dan F gacha"],
      ["Noto'g'ri qo'yilgan bahoni kim tuzata oladi?", "Uni qo'ygan o'qituvchi", "Istalgan o'quvchi", "Sinfdosh", "Kutubxonachi"],
      ["Tanga nimaga ishlatiladi?", "Do'kondagi profil bezaklariga", "Oshxonada to'lovga", "Bahoni o'zgartirishga", "Telefon hisobini to'ldirishga"],
      ["Quyidagilardan qaysi biri uchun tanga beriladi?", "Darslarni qoldirmaslik uchun", "Parolni do'stga berish uchun", "Darsga kechikish uchun", "Profilni o'chirish uchun"],
      ["Kutubxonadan olingan kitobni o'qishga necha kun beriladi?", "10 kun", "1 kun", "3 kun", "100 kun"],
      ["Kitobni o'qib bo'lgach nima qilasiz?", "Test topshiraman", "ID raqamni almashtiraman", "Baho qo'yaman", "Hech narsa qilib bo'lmaydi"],
      ["Internetda kimdir sizni qo'rqitsa, nima qilish to'g'ri?", "Ota-onam yoki sinf rahbariga ko'rsataman", "Men ham qo'rqitaman", "Uy manzilimni yozaman", "Hech kimga aytmayman"],
      ["Notanish odam yuborgan havolani nima qilasiz?", "Ochmayman", "Darhol ochaman", "Do'stlarimga tarqataman", "Ochib, parolimni yozaman"],
      LOGIN_SAFETY_QUESTION,
    ],
  },
  oqituvchi: {
    lessons: [
      ["Tizimga kirish", "Xodimlar ID raqam va parol bilan kiradi. Parolni birovga bermang va umumiy kompyuterda ishlagach, albatta \"Chiqish\" tugmasini bosing. Parolni unutsangiz, maktab ma'muriyatiga murojaat qiling."],
      ["Baho qo'yish", "\"Baholash\" bo'limida sinf va fanni tanlab, o'quvchiga 1 dan 5 gacha baho qo'yasiz va izoh yozishingiz mumkin. Har bir o'qituvchi faqat o'zi qo'ygan bahoni tahrirlaydi yoki o'chiradi. Izohni aniq yozing: o'quvchi nimani yaxshilash kerakligini bilsin."],
      ["Dars jadvali va fanlar", "\"Dars jadvali\" bo'limida haftalik darslaringiz va sinflaringiz ko'rinadi. Jadvalda yoki biriktirilgan fanlaringizda xato bo'lsa, o'quv ishlari mudiriga ayting: ularni rahbariyat o'zgartiradi."],
      ["O'yinlar bilan dars o'tish", "\"O'yinlar\" bo'limida doska o'yini va charxpalak bor. Savollarni oldindan kiritib qo'ying, darsda sinfni jamoalarga bo'lib o'ynating. O'yin mavzuni mustahkamlash uchun qulay, lekin yangi mavzu tushuntirishning o'rnini bosmaydi."],
      ["O'quvchi ma'lumotini himoya qilish", "Baho, davomat va shaxsiy ma'lumot maktab ishi uchun kerak. Ularni ochiq guruhlarga joylamang va begonalarga bermang. O'quvchining bahosini butun sinf oldida muhokama qilmang, o'zi yoki ota-onasi bilan gaplashing."],
    ],
    questions: [
      ["Xodim tizimga qanday kiradi?", "ID raqam va parol bilan", "Faqat ism bilan", "O'quvchining ID raqami bilan", "Parolsiz"],
      ["Umumiy kompyuterda ishlab bo'lgach nima qilish kerak?", "\"Chiqish\" tugmasini bosish", "Oynani ochiq qoldirish", "Parolni qog'ozga yozib qoldirish", "Hech narsa"],
      ["Parolni unutgan xodim kimga murojaat qiladi?", "Maktab ma'muriyatiga", "O'quvchiga", "Ota-onalarga", "Kutubxonadagi o'quvchiga"],
      ["Baho qaysi oraliqda qo'yiladi?", "1 dan 5 gacha", "1 dan 12 gacha", "0 dan 100 gacha", "2 dan 10 gacha"],
      ["O'qituvchi qaysi bahoni tahrirlay oladi?", "O'zi qo'ygan bahoni", "Istalgan bahoni", "Boshqa maktabdagi bahoni", "Hech qaysisini"],
      ["Bahoga yozilgan izoh nima uchun kerak?", "O'quvchi nimani yaxshilashini bilishi uchun", "Bahoni yashirish uchun", "Tangani ko'paytirish uchun", "Jadvalni o'zgartirish uchun"],
      ["Dars jadvalidagi xatoni kimga aytasiz?", "O'quv ishlari mudiriga", "Sinfdagi navbatchiga", "Ota-onaga", "Hech kimga"],
      ["Doska o'yini qaysi bo'limda?", "O'yinlar", "Kutubxona", "Xodimlar", "E'lonlar"],
      ["Doska o'yiniga qanday tayyorlanish kerak?", "Savollarni oldindan kiritish", "Baholarni o'chirish", "Parolni almashtirish", "Jadvalni bekor qilish"],
      ["O'quvchilarning baholari ro'yxatini ochiq guruhga joylash mumkinmi?", "Yo'q, bu shaxsiy ma'lumot", "Ha, har doim", "Ha, dam olish kunlari", "Ha, ismlari bilan bo'lsa"],
      ["O'quvchining past bahosini qanday muhokama qilgan ma'qul?", "O'zi yoki ota-onasi bilan alohida", "Butun sinf oldida", "Ijtimoiy tarmoqda", "Boshqa o'quvchilar bilan"],
      LOGIN_SAFETY_QUESTION,
    ],
  },
  sinf_rahbari: {
    lessons: [
      ["Sinf ro'yxati", "\"O'quvchilar\" bo'limida sinfingiz ro'yxati turadi. Ism-familiya va sinfni hujjat bo'yicha tekshirib boring. Yangi kelgan yoki ketgan o'quvchi bo'lsa, maktab ma'muriyatiga darhol xabar bering."],
      ["O'quvchilarga ID tarqatish", "\"Kirish IDlari\" bo'limidan har bir o'quvchining 4 xonali raqamini olasiz. Raqamni faqat egasiga bering, umumiy ro'yxatni devorga ilmang va guruhga yubormang. O'quvchi raqamini boshqalar bilib qolgan bo'lsa, yangi raqam bering."],
      ["Davomat va Face ID", "O'quvchi yuzini ro'yxatdan o'tkazishdan oldin ota-onasining roziligini oling. Yuz yorug' joyda, niqob va qora ko'zoynaksiz olinadi. Bugun kelmagan va kechikkanlarni Face ID bo'limidan ko'rasiz va sababini ota-onadan so'raysiz."],
      ["Ota-onalar bilan ishlash", "Muammoni kutib o'tirmang: baho tushsa yoki davomat yomonlashsa, ota-onaga o'sha haftadayoq xabar bering. Suhbatni aniq dalil bilan boshlang: qaysi kun, qaysi fan. Bolani boshqa bolalar bilan taqqoslamang."],
      ["Ma'lumot maxfiyligi", "Sinf ro'yxati, telefon raqamlar, yuz ma'lumoti va baholar shaxsiy ma'lumotdir. Ularni faqat maktab ishi uchun ishlating. O'z parolingizni sinf faoliga ham bermang."],
    ],
    questions: [
      ["O'quvchilarning ID raqamini qaysi bo'limdan olasiz?", "Kirish IDlari", "Kutubxona", "O'yinlar", "Olimpiada"],
      ["O'quvchi ID raqamini qanday tarqatish to'g'ri?", "Har biriga faqat o'zinikini berish", "Ro'yxatni devorga ilish", "Sinf guruhiga yuborish", "Sinf boshlig'iga hammasini berish"],
      ["O'quvchining raqamini boshqalar bilib qolsa, nima qilasiz?", "Yangi raqam beraman", "Hech narsa qilmayman", "O'quvchini jazolayman", "Hammaga e'lon qilaman"],
      ["O'quvchining kirish ID raqami necha xonali?", "4 xonali", "2 xonali", "7 xonali", "12 xonali"],
      ["Yuzni ro'yxatdan o'tkazishdan oldin nima kerak?", "Ota-ona roziligi", "Olimpiada natijasi", "Kutubxona kitobi", "100 tanga"],
      ["Yuz rasmi qanday sharoitda olinadi?", "Yorug' joyda, niqobsiz", "Qorong'i xonada", "Qora ko'zoynakda", "Orqadan"],
      ["Sinfda yangi o'quvchi paydo bo'ldi, tizimda yo'q. Nima qilasiz?", "Ma'muriyatga xabar beraman", "Boshqa o'quvchi nomidan kiritaman", "Yil oxirigacha kutaman", "Hech narsa"],
      ["O'quvchining davomati yomonlashsa, qachon ota-onaga aytasiz?", "O'sha haftadayoq", "Yil oxirida", "Hech qachon", "Bitiruv kechasida"],
      ["Ota-ona bilan suhbatni nima bilan boshlagan ma'qul?", "Aniq dalil: kun va fan bilan", "Boshqa bola bilan taqqoslashdan", "Ayblashdan", "Tahdiddan"],
      ["Sinf ro'yxati va telefon raqamlarni kimga berish mumkin?", "Faqat maktab ishi uchun vakolatli xodimga", "So'ragan har kimga", "Reklama agentligiga", "Ochiq guruhga"],
      ["O'z parolingizni sinf faoliga berish mumkinmi?", "Yo'q, hech qachon", "Ha, baho qo'yishi uchun", "Ha, faqat juma kuni", "Ha, u a'lochi bo'lsa"],
      LOGIN_SAFETY_QUESTION,
    ],
  },
  rahbariyat: {
    lessons: [
      ["Maktab ma'lumotini tartibga keltirish", "Ishni sinflardan boshlang, keyin o'quvchilar va xodimlarni kiriting. Ko'p odamni bittalab emas, ro'yxatdan omaviy qo'shish qulay. Yuklashdan oldin ism va sinflarni tekshiring: xato ro'yxatni keyin tuzatish ko'proq vaqt oladi."],
      ["Xodimlar va huquqlar", "Har bir xodimga aynan o'z lavozimini bering: ko'radigan bo'limlari shunga bog'liq. Har kim o'z hisobi bilan ishlasin, bitta hisobni bir necha kishi ishlatmasin. Ishdan ketgan xodimning hisobini o'sha kuni yoping."],
      ["Dars jadvali va fanlar", "Avval o'qituvchilarga fanlarni biriktiring, keyin jadvalni kiriting. Jadvalni fayldan yuklasa ham bo'ladi, lekin saqlashdan oldin ko'rib chiqing. Bitta o'qituvchi bir vaqtda ikki sinfda bo'lib qolmasin."],
      ["Davomat, bayram kunlari va hisobot", "Bayram va tatil kunlarini oldindan belgilang: shu kunlarda Face ID kechikish hisoblamaydi. Hisobotlarni haftada bir ko'rib chiqing va sababsiz qoldirganlar bo'yicha sinf rahbari bilan gaplashing. Raqam jazo uchun emas, yordam kerak joyni topish uchun."],
      ["Xavfsizlik va shaxsiy ma'lumot", "O'quvchi va xodim ma'lumotini begonalarga bermang, ochiq guruhga joylamang. Yuz ma'lumoti faqat ota-ona roziligi bilan olinadi. Parol boshqalarga ma'lum bo'lib qolsa, darhol almashtiring."],
    ],
    questions: [
      ["Maktab ma'lumotini kiritishni nimadan boshlagan ma'qul?", "Sinflardan", "Olimpiada natijalaridan", "O'yinlardan", "Do'kondan"],
      ["Ko'p o'quvchini tez kiritish uchun nima qulay?", "Ro'yxatdan omaviy qo'shish", "Har birini alohida maktab qilib ochish", "Bitta umumiy hisob", "E'lon yozish"],
      ["Omaviy yuklashdan oldin nima qilish kerak?", "Ism va sinflarni tekshirish", "Baholarni o'chirish", "Parolni e'lon qilish", "Hech narsa"],
      ["Xodim ko'radigan bo'limlar nimaga bog'liq?", "Lavozimiga", "Yoshiga", "Telefon rusumiga", "Tangasiga"],
      ["Bitta hisobni bir necha xodim ishlatishi mumkinmi?", "Yo'q, har kimning o'z hisobi bo'ladi", "Ha, qulay bo'lsa", "Ha, kechqurun", "Ha, uch kishigacha"],
      ["Xodim ishdan ketsa, hisobini qachon yopasiz?", "O'sha kuni", "Bir yildan keyin", "Yopish shart emas", "O'zi so'rasa"],
      ["Jadval kiritishdan oldin nima qilinadi?", "O'qituvchilarga fan biriktiriladi", "Kutubxona yopiladi", "Tangalar yechiladi", "O'quvchilar o'chiriladi"],
      ["Jadvalda qaysi holat xato?", "O'qituvchi bir vaqtda ikki sinfda", "Kuniga besh dars", "Dushanbada matematika", "Ikki sinfda ikki xil fan"],
      ["Bayram kuni belgilansa, nima bo'ladi?", "Shu kuni Face ID kechikish hisoblamaydi", "Baholar o'chadi", "Platforma yopiladi", "O'quvchilar o'chiriladi"],
      ["Davomat hisoboti asosan nima uchun kerak?", "Yordam kerak joyni topish uchun", "Ota-onani uyaltirish uchun", "Devorga ilish uchun", "Reklama uchun"],
      ["Yuz ma'lumotini olishdan oldin nima shart?", "Ota-ona roziligi", "O'quvchining bahosi", "Kitob topshirish", "Hech narsa"],
      LOGIN_SAFETY_QUESTION,
    ],
  },
};
