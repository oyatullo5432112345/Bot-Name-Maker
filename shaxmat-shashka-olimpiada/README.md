# Shaxmat va shashka olimpiadasi

Onlayn olimpiada sayti. To'liq reja: [REJA.md](REJA.md).

## Ishga tushirish
Faqat [Node.js](https://nodejs.org) 20 yoki yangisi kerak. Hech narsa o'rnatilmaydi.

```
node server.js
```
Brauzerda `http://localhost:3000` ni oching. Birinchi ishga tushganda oynada hakam paroli chiqadi (login: `hakam`). Uni yozib oling.

Bitta Wi-Fi dagi boshqa qurilmalar `http://KOMPYUTER-IP:3000` orqali kiradi.

## Sozlamalar (muhit o'zgaruvchilari)
| Nomi | Vazifasi |
|---|---|
| `PORT` | Port, odatda 3000 |
| `HAKAM_PAROL` | Hakam paroli. Berilmasa tasodifiy yaratiladi |
| `MALUMOT_PAPKA` | Ma'lumotlar papkasi, odatda `data/` |
| `PROKSI` | Sayt Render, nginx kabi proksi ortida bo'lsa `1` |

## Internetga joylash (Render misolida)
1. New, Web Service, shu repozitoriy. Root Directory: `shaxmat-shashka-olimpiada`.
2. Build Command: `echo tayyor`. Start Command: `node server.js`.
3. Environment: `HAKAM_PAROL`, `PROKSI=1`, `MALUMOT_PAPKA=/var/data`.
4. **Disk qo'shing**, Mount Path: `/var/data`. Disksiz har qayta ishga tushishda hisob va natijalar o'chib ketadi.
5. Instance soni 1 ta bo'lsin.

## Hakam uchun
1. `hakam` bilan kiring, **Hakam xonasi** da turnir yarating.
2. O'quvchilarga sayt havolasini bering, ular o'zlari yoziladi.
3. Vaqt belgilangan bo'lsa turnir o'zi boshlanadi, aks holda **Turnirni boshlash** ni bosing.
4. Bahsli o'yinni ochib, pastdagi **Hakam qarori** dan foydalaning. Natijani keyingi tur boshlanguncha o'zgartirish mumkin.
5. Bir o'yinchi ikki turnirda bir vaqtda o'ynay olmaydi: ikkinchisi birinchisi tugashini kutadi.

Zaxira nusxa: `data/` papkasini ko'chirib oling.

## Sinovlar
```
npm test
```
Shriftlar: Sofia Sans, SIL Open Font License (`public/fonts/LICENSE.txt`). Figuralar shu loyiha uchun chizilgan.
