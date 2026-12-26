// Platforma o'zi javob beradigan mavzular. Yangi mavzu shu ro'yxatga qo'shiladi.
// savol: har qator bitta namuna. Bo'sh joy bilan ajratilgan so'zlarning hammasi gapda bo'lishi kerak, "|" esa "yoki" degani.
// So'zlar boshi bo'yicha solishtiriladi, tutuq belgisiz va "x" o'rniga "h" yoziladi (yoq, yahshi). "=" bilan boshlansa butun so'z.

/** o: o'quvchi, u: fan o'qituvchisi, s: sinf rahbari, r: rahbariyat, m: hisobiga kirmagan odam (botda, ota-ona ham) */
export type Kim = "o" | "u" | "s" | "r" | "m";
export interface Mavzu { id: string; kim: string; savol: string[]; uz: string; ru: string; yol?: string }

const ID = "=id|=idim|=idni|=idimni|=idyi|=idi|=aydi|idraqam|=ид";
const YOQ = "yoq|yuq|yoq|bilma|qayer|qande|qanda|unut|esimda|berilma|topolma|topma|olsa|olam|olish|nema|netu|gde|kak|zabil|zabyl|ne";
const XATO = "notog|hato|yanglish|adash|buzil|oshibk|nepravil|neverno";
const KORINMA = "korinma|chiqma|yoq|yuq|kelma|qoyilma|ochilma|netu|vidno";
const QANDAY = "qanda|qande|qayer|qilib|kak|gde";

export const BILIM: Mavzu[] = [
  // ─── Kirish ────────────────────────────────────────────────────────────────
  { id: "id-oquvchi", kim: "o", savol: [`${ID} ${YOQ}`, `${ID} ozgar|almash|yangi|bilib`],
    uz: "ID raqamni sinf rahbaringiz beradi. Unutgan bo'lsangiz yoki uni boshqa odam bilib qolgan bo'lsa ham sinf rahbaringizga ayting: u raqamni topib beradi yoki yangisini beradi.",
    ru: "ID выдаёт классный руководитель. Если вы забыли его или его узнал кто-то другой, скажите классному руководителю: он напомнит номер или выдаст новый." },
  { id: "id", kim: "usrm", savol: [`${ID} ${YOQ}`, `${ID} ozgar|almash|yangi`, `kod ${YOQ}`],
    uz: "ID raqamni maktabingiz beradi.\n• O'quvchi 4 xonali ID ni sinf rahbaridan so'raydi.\n• O'qituvchi 5 xonali ID ni direktor yoki zavuchdan so'raydi.\nID ni hech kimga aytmang.",
    ru: "ID выдаёт ваша школа.\n• Ученик берёт 4-значный ID у классного руководителя.\n• Учитель берёт 5-значный ID у директора или завуча.\nНикому не сообщайте свой ID." },
  { id: "parol", kim: "ousrm", savol: ["parol|porol unut|esimda|esdan|ishlama|otma|hato|notog|tikla|yangila|ozgar|almash|yoq|bilma|zabil|zabyl", "parol|porol"],
    uz: "Parol faqat o'qituvchi va xodimlarda bo'ladi. Unutgan bo'lsangiz, direktor yoki zavuch \"Xodimlar\" bo'limida yangi parol beradi yoki parolni o'zingiz qayta yaratishingizga ruxsat beradi.\nO'quvchiga parol kerak emas, u 4 xonali ID bilan kiradi.",
    ru: "Пароль есть только у учителей и сотрудников. Если забыли его, директор или завуч выдаст новый в разделе «Сотрудники» или разрешит создать пароль заново.\nУченику пароль не нужен, он входит по 4-значному ID." },
  { id: "blok", kim: "ousrm", savol: ["daqiqa|minut|soat|kut kir|blok|yopil|qayta", "kop urinish", "blok"],
    uz: "ID yoki parol ketma-ket xato yozilsa, kirish bir muddat yopiladi. Ekranda necha daqiqa kutish yozilgan. Shu vaqt o'tgach, raqamni shoshmasdan qayta yozing. Raqam esingizda bo'lmasa, sinf rahbaridan yoki maktab rahbariyatidan so'rang.",
    ru: "Если несколько раз подряд ввести неверный ID или пароль, вход временно закрывается. На экране написано, сколько ждать. Потом спокойно введите номер ещё раз. Если не помните его, спросите у классного руководителя или руководства школы." },
  { id: "kirish", kim: "ousrm", savol: ["kirmay|kirolma|kirilma|kirib|kirama|kira|kirish|kirsa|voyti|zayti|vhod", "saytga|platforma|ilova kir", "royhat|registr|zaregistr"],
    uz: "O'quvchi: \"O'quvchi\" tugmasi → maktab → sinf → ismingiz → 4 xonali ID.\nO'qituvchi: \"O'qituvchi\" tugmasi → 5 xonali ID va parol.\nBirinchi marta kirayotgan bo'lsangiz, avval \"Ro'yxatdan o'tish\" tugmasini bosing: ID va telefon raqamingizni yozasiz. Ro'yxatda ismingiz yo'q bo'lsa, demak o'tgansiz, \"O'quvchi\" tugmasidan kiring.\nID yo'q bo'lsa, uni sinf rahbari yoki maktab rahbariyati beradi.",
    ru: "Ученик: кнопка «Ученик» → школа → класс → своё имя → 4-значный ID.\nУчитель: кнопка «Учитель» → 5-значный ID и пароль.\nЕсли входите впервые, сначала нажмите «Регистрация»: понадобятся ID и номер телефона. Если вашего имени в списке нет, вы уже зарегистрированы, входите через «Ученик».\nЕсли ID нет, его даст классный руководитель или руководство школы." },
  { id: "ism-yoq", kim: "ousrm", savol: ["ism|ismim|familiya|familya royhat|yoq|topma|chiqma|korinma", `ism|ismim|familiya|familya|sinfim ${XATO}`, "ism|familiya|familya ozgar|togirla|tuzat"],
    uz: "Ro'yxatda ismingiz yo'q yoki ism, familiya, sinf xato bo'lsa, buni maktab rahbariyati to'g'rilaydi. Sinf rahbaringizga ismingiz va sinfingiz to'g'risi qanday ekanini ayting.",
    ru: "Если вашего имени нет в списке или в имени, фамилии, классе ошибка, это исправляет руководство школы. Скажите классному руководителю, как правильно." },
  { id: "telegram", kim: "ousrm", savol: ["telegram|telegramm|bot|botga ula|ulan|boglan|podkl|privya"],
    uz: "1. Botga /start yuboring.\n2. Saytga ID bilan kiring.\n3. \"Telegramni ulash\" so'ralganda rozilik bering.\nShundan keyin botdan bir bosishda, ID yozmasdan kirasiz.",
    ru: "1. Отправьте боту /start.\n2. Войдите на сайт по ID.\n3. Согласитесь, когда предложат привязать Telegram.\nПосле этого можно входить из бота одним нажатием, без ID." },
  { id: "chiqish", kim: "ousr", savol: ["hisob|akkaunt|akaunt|profil chiq", "chiqish|chiqib qanda|tugma|qayer", "viyti|vyyti|viti"],
    uz: "Menyuni oching va \"Chiqish\" tugmasini bosing. Begona telefon yoki kompyuterda ishlagandan keyin doim shunday qiling.",
    ru: "Откройте меню и нажмите «Выход». Делайте так всегда после работы на чужом телефоне или компьютере." },
  { id: "til", kim: "ousrm", savol: ["rus|ruscha|ozbekcha|uzbek til|qil|ozgar|otkaz|yazik", "=til|=tili|=tilni ozgar|almash", "yazik", "ruscha"],
    uz: "Menyuni oching: u yerda \"O'zbekcha\" va \"Русский\" tugmalari bor. Kerakligini bossangiz, platforma shu tilga o'tadi.",
    ru: "Откройте меню: там есть кнопки «O'zbekcha» и «Русский». Нажмите нужную, и платформа переключится на этот язык." },

  // ─── O'qish ────────────────────────────────────────────────────────────────
  { id: "baho-qoyish", kim: "usr", savol: ["baho|ball qoy|kirit|tuzat|ozgar|ochir|saqla|postav", "bsb|chsb kirit|qoy|qayer|qanda|hisob", "bsb|chsb", "=baho|baholash"], yol: "/baholash",
    uz: "\"Kundalik.com\" bo'limida sinf va fanni tanlang, o'quvchi yoniga baho qo'ying va saqlang. BSB va CHSB ballari ham shu yerda. Xato bahoni faqat uni qo'ygan o'qituvchi tuzatadi.",
    ru: "В разделе «Kundalik.com» выберите класс и предмет, поставьте оценку рядом с учеником и сохраните. Баллы БСБ и ЧСБ тоже там. Неверную оценку исправляет только тот учитель, который её поставил." },
  { id: "baho", kim: "om", savol: [`baho|bahoy|bahom|ball|otsenk ${KORINMA}|${XATO}|${QANDAY}|nega|past`, "bsb|chsb", "bahoy|bahom|=baho|baholar|otsenk"], yol: "/baholash",
    uz: "Baholaringiz \"Kundalik.com\" bo'limida. Bahoni fan o'qituvchisi qo'yadi. Baho ko'rinmasa, u hali qo'yilmagan. Xato deb o'ylasangiz, avval shu fan o'qituvchisidan so'rang: bahoni faqat u tuzatadi.",
    ru: "Ваши оценки в разделе «Kundalik.com». Их ставит учитель предмета. Если оценки нет, она ещё не поставлена. Если думаете, что она неверная, сначала спросите учителя: исправить может только он." },
  { id: "jadval-kirit", kim: "r", savol: ["jadval kirit|qosh|yukla|tuz|ozgar|excel", "jadval"], yol: "/dars-jadvali",
    uz: "\"Dars jadvali\" bo'limida sinfni tanlab, darslarni kiritasiz yoki tayyor jadvalni fayldan yuklaysiz. Jadval bo'lmasa, o'quvchilarga dars kunlari ko'rinmaydi.",
    ru: "В разделе «Расписание уроков» выберите класс и введите уроки или загрузите готовое расписание из файла. Без расписания ученики не увидят свои уроки." },
  { id: "jadval", kim: "ousm", savol: ["jadval", "dars qachon|nechada|bugun|erta", "raspisani"], yol: "/dars-jadvali",
    uz: "Dars jadvali menyudagi \"Dars jadvali\" bo'limida. Jadval yo'q yoki xato bo'lsa, uni maktab rahbariyati kiritadi: sinf rahbaringizga ayting.",
    ru: "Расписание в разделе меню «Расписание уроков». Если его нет или в нём ошибка, его вводит руководство школы: скажите классному руководителю." },
  { id: "uyvazifa-ber", kim: "usr", savol: ["uy vazif", "vazifa|topshiriq ber|qosh|kirit"], yol: "/uy-vazifa",
    uz: "\"Uy vazifasi\" bo'limida sinf va fanni tanlab, vazifani yozing. O'quvchilar va ota-onalar uni o'z sahifasida ko'radi.",
    ru: "В разделе «Домашнее задание» выберите класс и предмет и напишите задание. Ученики и родители увидят его на своей странице." },
  { id: "uyvazifa", kim: "om", savol: ["uy|uyga vazif", "vazifa|vazifam|topshiriq", "domashn|zadani"], yol: "/uy-vazifa",
    uz: "Uy vazifalari menyudagi \"Uy vazifasi\" bo'limida. Vazifa ko'rinmasa, o'qituvchi uni hali yozmagan.",
    ru: "Домашние задания в разделе меню «Домашнее задание». Если задания нет, учитель его ещё не написал." },
  { id: "monitoring", kim: "ousrm", savol: ["monitoring", "test topshir|yech|ishla|boshla|ochilma"], yol: "/monitoring",
    uz: "Testlar menyudagi \"Monitoring\" bo'limida. Test ko'rinmasa, u sizning sinfingizga hali ochilmagan yoki muddati tugagan: test bergan o'qituvchidan so'rang.",
    ru: "Тесты в разделе меню «Мониторинг». Если теста нет, он ещё не открыт вашему классу или срок закончился: спросите учителя." },
  { id: "sertifikat", kim: "ousrm", savol: ["sertifikat|sertfikat|sertifkat", "kurs", "modul"], yol: "/kurs",
    uz: "\"Onlayn kurs\" bo'limidagi hamma modulni tugatsangiz, sertifikat beriladi. Har bir modul 10 daqiqa davom etadi. Olgan sertifikatingiz yo'qolmaydi: bosh sahifada yoki \"Onlayn kurs\" bo'limida \"Sertifikatim\" tugmasini bosing, botda esa /sertifikat deb yozing.",
    ru: "Сертификат выдаётся, когда вы закончите все модули в разделе «Онлайн-курс». Каждый модуль длится 10 минут. Полученный сертификат не пропадает: нажмите «Мой сертификат» на главной странице или в разделе «Онлайн-курс», а в боте напишите /sertifikat." },
  { id: "kitob", kim: "ousrm", savol: ["kitob|kutubhona|knig|bibliotek"], yol: "/kutubxona",
    uz: "\"Kutubxona\" bo'limida hamma maktabga ochiq kitoblar bor: ustiga bosing va \"O'qish\"ni tanlang. Qayerda to'xtaganingiz eslab qolinadi. Oxirigacha o'qib, testdan o'tsangiz, tanga beriladi. Maktabdagi qog'oz kitob uchun \"Maktabda\" bo'limidan ariza bering, keyin kutubxonaga borib oling: kutubxonachi tasdiqlaydi.",
    ru: "В разделе «Библиотека» есть книги, открытые для всех школ: нажмите на книгу и выберите «Читать». Место остановки запоминается. Дочитайте до конца, пройдите тест и получите монеты. Чтобы взять бумажную книгу, подайте заявку на вкладке «В школе» и придите в библиотеку: библиотекарь подтвердит выдачу." },
  { id: "olimpiada", kim: "ousrm", savol: ["olimpiada|olimpiyada|alimpiada"], yol: "/olimpiada",
    uz: "\"Olimpiada.Uz\" bo'limida olimpiadalar ro'yxati turadi, ro'yxatdan o'tish ham shu yerda. Ro'yxatdan o'tganga, qatnashganga va g'oliblarga tanga beriladi.",
    ru: "В разделе «Олимпиада» есть список олимпиад и регистрация. За регистрацию, участие и победу даются монеты." },

  // ─── Davomat ───────────────────────────────────────────────────────────────
  { id: "davomat-tuzat", kim: "usr", savol: [`davomat ${XATO}|tuzat|ozgar|belgila|qoy`, "davomat"], yol: "/faceid/today",
    uz: "Davomat Face ID orqali o'zi yoziladi. Xato bo'lsa, sinf rahbari yoki rahbariyat \"Face ID\" bo'limida o'quvchining bugungi belgisini qo'lda to'g'rilaydi. Hisobotlar ham shu yerda.",
    ru: "Посещаемость записывает Face ID. Если есть ошибка, классный руководитель или руководство исправит сегодняшнюю отметку вручную в разделе «Face ID». Отчёты там же." },
  { id: "davomat", kim: "om", savol: [`davomat ${XATO}|${KORINMA}|${QANDAY}`, "darsda|maktabda|kelgan|keldim|bordim edim|kelma|deb", "davomat|poseshaem"],
    uz: "Davomatni maktabdagi Face ID yozadi. Kelgan kuningiz \"kelmadi\" bo'lib qolgan bo'lsa, sinf rahbaringizga sanasini ayting, u to'g'rilaydi.",
    ru: "Посещаемость записывает Face ID в школе. Если вы были в школе, а стоит «не пришёл», скажите классному руководителю дату, он исправит." },
  { id: "yuz", kim: "ousrm", savol: ["yuz|yuzim|face|litso tanima|qosh|ol|otma|ishlama|kamera|skaner|ne", "=face|=faceid", "yuzim"],
    uz: "Yuzni sinf rahbari yoki rahbariyat \"Face ID\" → \"Yuz qo'shish\" bo'limida qo'shadi. Tanimasa, yorug' joyda, kameraga to'g'ri qarab turing. Baribir tanimasa, sinf rahbaridan yuzingizni qayta qo'shishni so'rang. Platforma rasm saqlamaydi, faqat raqamli izini saqlaydi.",
    ru: "Лицо добавляет классный руководитель или руководство: «Face ID» → «Добавить лицо». Если не узнаёт, встаньте на свет и смотрите прямо в камеру. Если не помогло, попросите добавить лицо заново. Фото не хранится, только цифровой отпечаток." },
  { id: "oquv-markaz", kim: "ousrm", savol: ["oquv markaz|oquvmarkaz|registon|registan|repetitor|repititor", "kurs qosh|keldi|ketdi|manzil|bor", "uchebn centr"],
    uz: "O'quv markazidagi kursni ota-ona o'z sahifasida qo'shadi: \"O'quv kurslari\" → \"Kurs qo'shish\". Keyin bola kursga kelgani, chiqqani va dars qachon tugashi shu yerda ko'rinadi, botga ham xabar keladi.",
    ru: "Курс в учебном центре добавляют родители на своей странице: «Курсы» → «Добавить курс». После этого видно, когда ребёнок пришёл, ушёл и когда закончится занятие, сообщение приходит и в бот." },
  { id: "ariza-xodim", kim: "usr", savol: ["sababli|ariza|malumotnoma|spravka", "kasal|kelolma"], yol: "/sababli",
    uz: "Ota-onadan kelgan arizalar \"Face ID\" → \"So'rovlar\" bo'limida, tasdiqlangan kunlar va ularning PDF varaqasi \"Sababli kunlar\" bo'limida. Tashxisi bor hujjatni faqat maktab rahbariyati ko'radi.",
    ru: "Заявления родителей в разделе «Face ID» → «Запросы», подтверждённые дни и справка PDF в разделе «Уважительные дни». Документ с диагнозом видит только руководство школы." },
  { id: "ariza", kim: "om", savol: ["kasal|kasalman|shamolla|bole|zabole", "sababli|ariza|malumotnoma|spravka|zayavleni", "kelolma|borolma|bormay|kelmay maktab|dars|bugun|ertaga", "toy|marosim|dafn bor|ket|javob|ruhsat"],
    uz: "Arizani ota-onangiz yuboradi: ota-ona sahifasidagi \"Ariza yuborish\" tugmasi yoki botdagi \"✍️ Ariza yuborish\". Kasal bo'lsangiz, DMED ma'lumotnomasini (PDF) yoki dorixona chekini qo'shadi. Tasdiqlangach, kunlar sababli bo'ladi.",
    ru: "Заявление отправляют родители: кнопка «Отправить заявление» на странице родителей или в боте. При болезни прикладывают справку DMED (PDF) или чек из аптеки. После подтверждения дни станут уважительными." },

  // ─── Ota-ona ───────────────────────────────────────────────────────────────
  { id: "otaona-xodim", kim: "usr", savol: ["ota|onasi|otaona|roditel havola|ssilk|ber|yubor|ula|sahifa", "otaona|roditel"], yol: "/admin/login-ids",
    uz: "\"Kirish IDlari\" → \"Ota-onalar\" bo'limida QR varaqa bor: chop etib iling yoki sinf guruhiga yuboring. Ota-ona farzandini botda topadi, siz tasdiqlaysiz, keyin bola maktabga kelib-ketgani unga o'zi boradi. Shu yerda shaxsiy havolalar ham bor: har o'quvchining havolasini faqat o'z ota-onasiga yuboring. Ota-ona u orqali davomat, baho, vazifa va jadvalni ko'radi, ariza yuboradi.",
    ru: "В разделе «ID для входа» → «Родители» есть лист с QR-кодом: распечатайте его или отправьте в группу класса. Родитель находит ребёнка в боте, вы подтверждаете, и ему приходят сообщения о приходе и уходе. Там же личные ссылки: отправляйте ссылку каждого ученика только его родителям. По ней видны посещаемость, оценки, задания и расписание, можно отправить заявление." },
  { id: "otaona", kim: "om", savol: ["ota|onam|ona|otaona|dadam|oyim|roditel havola|kir|kor|ssilk|ula|sahifa|qanda", "bolam|farzand|qizim|oglim|rebenok|rebenk|syn|doch"],
    uz: "Botda \"👨‍👩‍👧 Men ota-onaman\" tugmasini bosing yoki maktabdagi QR kodni oching: sinfni tanlab, farzandingiz ismini yozasiz, sinf rahbari tasdiqlaydi. Keyin farzandingiz maktabga kelib-ketgani Telegramga keladi. Sinf rahbari shaxsiy havola ham beradi. Havola ochilsa, farzandning davomati, baholari, uy vazifasi va dars jadvali ko'rinadi, ariza ham shu yerdan yuboriladi. Havolangiz yo'q yoki ishlamasa, sinf rahbaridan yangisini so'rang.",
    ru: "Нажмите в боте «👨‍👩‍👧 Men ota-onaman» или откройте QR-код школы: выберите класс и напишите имя ребёнка, классный руководитель подтвердит. После этого в Telegram приходят сообщения о приходе и уходе ребёнка. Классный руководитель даёт и личную ссылку. По ней видны посещаемость, оценки, задания и расписание ребёнка, оттуда же отправляют заявление. Если ссылки нет или она не работает, попросите новую у классного руководителя." },

  // ─── Tanga, o'yin, reyting ─────────────────────────────────────────────────
  { id: "tanga", kim: "ousrm", savol: ["tanga|tangam|coin|monet", "ball|ochko yig|topla"], yol: "/tanga",
    uz: "Tangalaringiz va ularning tarixi \"Tangalarim\" sahifasida. Tanga yaxshi baho, har kuni saytga kirish, darsni qoldirmaslik, kitob o'qish, olimpiada va \"Videolar\"dagi savolga to'g'ri javob uchun beriladi. Hammasi necha tangadan ekani o'sha sahifada yozilgan. \"Do'kon\" bo'limida tangaga ramka, fon, belgi va Pro kunlar olasiz.",
    ru: "Ваши монеты и их история на странице «Мои монеты». Монеты дают за хорошие оценки, ежедневный вход, посещаемость, чтение книг и олимпиады. Там же написано, сколько за что дают. В «Магазине» на монеты можно взять рамку, фон, значок и дни Pro." },
  { id: "oyin", kim: "ousrm", savol: ["oyin|igra|igri|sudoku|charhpalak"], yol: "/intellektual",
    uz: "O'yinlar 2027-yil 1-yanvardan boshlab har kuni 2 tadan ochiladi. Yopiq o'yinning ustida qaysi kuni ochilishi yozilgan.",
    ru: "Игры открываются с 1 января 2027 года, по 2 каждый день. На закрытой игре написано, когда она откроется." },
  { id: "sovga", kim: "ousrm", savol: ["sovga|savga|podar|qorbobo", "qor bobo"], yol: "/reyting?tab=sovgalar",
    uz: "Sovg'alar \"Reyting\" sahifasidagi \"Sovg'alar\" bo'limida. Bayram sovg'asi 31-dekabrda ochiladi.",
    ru: "Подарки на странице «Рейтинг», раздел «Подарки». Праздничный подарок открывается 31 декабря." },
  { id: "reyting", kim: "ousrm", savol: ["reyting|orin|orni|reiting"], yol: "/reyting",
    uz: "\"Reyting\" sahifasida tuman bo'yicha o'quvchilar, sinflar va maktablar o'rni ko'rinadi. O'rin to'plangan tangaga qarab belgilanadi.",
    ru: "На странице «Рейтинг» видно место учеников, классов и школ в районе. Место зависит от набранных монет." },

  // ─── To'lov ────────────────────────────────────────────────────────────────
  { id: "tolov", kim: "ousrm", savol: ["tolov|tolash|tolay|tolas|pullik|bepul|narh|qancha|oplat|platn|besplatn|stoit", "=pul|puli"],
    uz: "To'lov faqat \"To'lov\" bo'limi orqali bo'ladi, narxi ham shu yerda yozilgan. Menyuda bu bo'lim ko'rinmasa, hozircha hech narsa to'lash kerak emas. Pulni begona kartaga o'tkazmang.",
    ru: "Оплата проходит только через раздел «Оплата», цена написана там же. Если этого раздела в меню нет, сейчас платить не нужно. Не переводите деньги на чужие карты." },

  // ─── Sinf rahbari va rahbariyat ────────────────────────────────────────────
  { id: "guruh", kim: "usrm", savol: ["guruh|gurup|grup bot|botni ula|qosh|qanda", "guruh|gurup|grup ula|qosh|bot|uz|podkl|habar|kelma"],
    uz: "Botda \"🔗 Sinf guruhini ulash\" tugmasini bosing, Telegram guruhlaringizdan sinf guruhini tanlang va botni qo'shishni tasdiqlang. Bot \"Guruh platformaga ulandi\" deb yozsa, tayyor. Guruhda siz admin bo'lishingiz kerak.",
    ru: "В боте нажмите кнопку «🔗 Sinf guruhini ulash», выберите группу класса и подтвердите добавление бота. Когда бот напишет, что группа подключена, всё готово. Вы должны быть администратором группы." },
  { id: "oquvchi-qosh", kim: "sr", savol: ["oquvchi|bola|uchenik qosh|kirit|yangi|dobav|kel", "oquvchi|bola ket|ochir|kochir|chiq|arhiv", "sinf qosh|birlashtir|kochir|och"], yol: "/students",
    uz: "Maktab rahbariyati \"O'quvchilar\" bo'limida o'quvchini qo'shadi, sinfini o'zgartiradi yoki ketganini arxivga oladi. Sinflarni birlashtirish \"Sinflar\" bo'limida. Sinf rahbari o'zgarishni rahbariyatga aytadi.",
    ru: "Руководство школы в разделе «Ученики» добавляет ученика, меняет ему класс или переводит в архив. Объединение классов в разделе «Классы». Классный руководитель сообщает об изменениях руководству." },
  { id: "xodim-qosh", kim: "r", savol: ["hodim|oqituvchi|ustoz|sotrudnik|uchitel qosh|kirit|yangi|ochir|ket|dobav", "sinf rahbar tayin|belgila|qoy"], yol: "/staff",
    uz: "\"Xodimlar\" bo'limida xodimni qo'shasiz, unga 5 xonali ID beriladi. Parolni xodim o'zi yaratadi: \"Ro'yxatdan o'tish\" → \"O'qituvchi yoki rahbarman\". Yangi parol berish va arxivga olish ham shu yerda.",
    ru: "В разделе «Сотрудники» добавьте сотрудника, ему выдаётся 5-значный ID. Пароль он создаёт сам: «Регистрация» → «Я учитель или руководитель». Там же можно выдать новый пароль и перевести в архив." },
  { id: "elon", kim: "ousrm", savol: ["elon|obyavleni|yangilik"], yol: "/announcements",
    uz: "E'lonlar \"E'lonlar\" bo'limida. Yangi e'lonni sinf rahbari va maktab rahbariyati yozadi.",
    ru: "Объявления в разделе «Объявления». Новые объявления пишут классный руководитель и руководство школы." },

  // ─── Texnik ────────────────────────────────────────────────────────────────
  { id: "ochilmaydi", kim: "ousrm", savol: ["sayt|platforma|ilova|sahifa|dastur|bot ishlama|ochilma|qot|sekin|ne|oq|hato|yuklanma|zavis", "ishlama|ishlamay|yuklanma|qotib|zavis"],
    uz: "1. Internetni tekshiring.\n2. Sahifani yangilang (pastga torting) yoki yopib, qayta oching.\n3. Bo'lmasa, menyudan chiqib, qayta kiring.\nBaribir ishlamasa, \"Admin bilan bog'lanish\" tugmasini bosing va qaysi sahifada nima yozilganini ayting.",
    ru: "1. Проверьте интернет.\n2. Обновите страницу (потяните вниз) или закройте и откройте снова.\n3. Если не помогло, выйдите через меню и войдите снова.\nЕсли всё равно не работает, нажмите «Связаться с админом» и напишите, на какой странице и что показывает." },
  { id: "admin", kim: "ousrm", savol: ["admin|operator|=odam|=odamga|=chelovek bilan|kerak|boglan|ayt|gaplash|nuj|svyaz", "=admin"],
    uz: "Savolingizni bitta xabarda yozing, keyin \"Admin bilan bog'lanish\" tugmasini bosing. Xabaringiz adminga boradi va javobi shu yerga keladi.",
    ru: "Напишите вопрос одним сообщением и нажмите «Связаться с админом». Сообщение получит админ, ответ придёт сюда." },
];

export const TOPILMADI = {
  uz: "Bu savolga tayyor javobim yo'q. Boshqacha so'z bilan yozib ko'ring yoki \"Admin bilan bog'lanish\" tugmasini bosing, savolingiz adminga boradi.",
  ru: "На этот вопрос у меня нет готового ответа. Попробуйте написать другими словами или нажмите «Связаться с админом», и ваш вопрос получит админ.",
};
export const TAKROR = {
  uz: "Bunga boshqa javobim yo'q. \"Admin bilan bog'lanish\" tugmasini bosing, savolingiz adminga boradi.",
  ru: "Другого ответа у меня нет. Нажмите «Связаться с админом», и ваш вопрос получит админ.",
};
export const SALOM = { uz: "Assalomu alaykum! Savolingizni yozing, yordam beraman.", ru: "Здравствуйте! Напишите свой вопрос, я помогу." };
export const RAHMAT = { uz: "Arzimaydi! Yana savol bo'lsa, yozing.", ru: "Пожалуйста! Если появятся вопросы, пишите." };
/** Urish, tahdid, o'ziga zarar: tayyor javob emas, darrov odam ko'radi */
export const XAVFLI = {
  uz: "Bu muhim gap, xabaringiz hoziroq adminga yuborildi. Yaqiningizdagi ishongan kattangizga ham ayting: ota-onangizga yoki sinf rahbaringizga. Xavf bo'lsa, 102 ga, tez yordam kerak bo'lsa, 103 ga qo'ng'iroq qiling.",
  ru: "Это важно, ваше сообщение сразу отправлено админу. Расскажите и взрослому, которому доверяете: родителям или классному руководителю. Если есть опасность, звоните 102, если нужна скорая, 103.",
};
export const XAVF_SOZLARI = "kaltak|doppos|ozimni oldir|osaman ozim|yashagim kelma|zorla|zorav|tahdid|qorqit|pichoq|izbiva|ugroja|ubyu|nasili|pokonch|ne hochu jit";
