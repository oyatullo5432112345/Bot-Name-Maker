# Shaxmat va shashka olimpiadasi: reja

## 1. Maqsad
Maktab o'quvchilari brauzer orqali (telefon, planshet, kompyuter) shaxmat va rus shashkasi bo'yicha onlayn olimpiadada qatnashadi. Hakam turnirni ochadi, qolganini sayt o'zi yuritadi: juftlash, soat, natija, jadval, diplom.

## 2. Kim nima qiladi
| Kim | Imkoniyatlari |
|---|---|
| Mehmon | Turnirlar, jadval va jonli o'yinlarni ko'radi, kompyuter bilan mashq qiladi |
| O'yinchi | Ro'yxatdan o'tadi, turnirga yoziladi, o'ynaydi, tezkor o'yin topadi |
| Hakam | Turnir yaratadi va boshqaradi, bahsni hal qiladi, parolni tiklaydi, natijani Excelga oladi |

## 3. Olimpiada qanday o'tadi
1. Hakam turnir yaratadi: o'yin, tizim, sinflar, vaqt, boshlanish payti.
2. O'quvchilar yoziladi (sinfi mos kelmasa, sayt yozmaydi).
3. Belgilangan vaqtda turnir o'zi boshlanadi va har bir o'yinchiga taxta ochiladi.
4. Hamma o'yin tugagach tanaffus, so'ng keyingi tur o'zi boshlanadi.
5. Oxirgi turdan keyin shohsupa, maktablar hisobi va diplomlar tayyor bo'ladi.

**Tizimlar**
- *Shveytsariya*: ko'p o'yinchi uchun. Hech kim chiqib ketmaydi.
- *Aylanma*: 24 kishigacha. Hamma hamma bilan o'ynaydi.
- *Nokaut*: yutqazgan chiqadi. Durangda qayta o'yin, 3-o'rin uchun o'yin bor.

**Tavsiya**: maktab bosqichi shveytsariya, 7 tur, 10 daqiqa + 5 soniya. Final 8 kishi, nokaut, 15 daqiqa + 10 soniya.

## 4. Texnik tuzilish
```
server.js               HTTP, hisoblar, jonli xabarlar (SSE)
lib/olimpiada.js        o'yin, soat va turnir boshqaruvi
lib/juftlash.js         shveytsariya / aylanma / nokaut, jadval, maktablar hisobi
lib/ombor.js            ma'lumotni fayllarga ishonchli saqlash
public/engine/          shaxmat va shashka qoidalari (server va brauzerga umumiy)
public/js/taxta.js      taxta: bosish, sudrash, klaviatura, animatsiya
public/js/figuralar.js  skinlar
public/js/bot.js        kompyuter raqib
public/js/sahifa/       sahifalar
test/                   avtomatik sinovlar
```
Asosiy qoida: **yurish va vaqtni server tekshiradi**. Brauzerni o'zgartirib noto'g'ri yurish qilib yoki soatni to'xtatib bo'lmaydi.

## 5. Bosqichlar
| Bosqich | Ish | Holati |
|---|---|---|
| 1 | O'yin qoidalari | Tayyor |
| 2 | Server, hisoblar, soat, saqlash | Tayyor |
| 3 | Turnir tizimlari, reyting, maktablar hisobi | Tayyor |
| 4 | Brauzer qismi, skinlar, mashq | Tayyor |
| 5 | Hakam xonasi, diplom, Excel, PGN | Tayyor |
| 6 | Serverga joylash (README.md) | Siz qilasiz |
| 7 | 10-20 o'quvchi bilan sinov turniri | Siz qilasiz |
| 8 | Haqiqiy olimpiada | Siz qilasiz |

## 6. Hozircha yo'q
- Dastur (shaxmat dvijogi) yordamidan foydalanganni avtomatik aniqlash. Hakam faqat boshqa oynaga o'tishlar sonini ko'radi. Muhim finalni bir xonada, nazorat ostida o'tkazgan ma'qul.
- Bir necha serverda parallel ishlash: dastur bitta serverga mo'ljallangan.
- Telegram bot va Talim platformasi hisoblari bilan bog'lanish. Hozir o'quvchi alohida ro'yxatdan o'tadi.
