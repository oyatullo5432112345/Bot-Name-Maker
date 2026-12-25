# Umumiy kutubxona fondi

Hamma maktabga ochiq kitoblar shu yerda yasaladi. Bazaga yozilmaydi.

| Fayl | Nima |
| --- | --- |
| `kitoblar.json` | Kitoblar ro'yxati: nomi, muallifi, sinfi, manbasi, huquqi, test savollari |
| `matn/<fayl>.txt` | Kitob matni |
| `yasa.mjs` | PDF, muqova va `api-server` uchun `fond.json` yasaydi |
| `muqova.mjs` | Muqova qoliplari: `toliq`, `mehrob`, `tepa`, `yorliq`, `oq` |
| `rasm/<fayl>.jpg` | Muqova surati (Metropolitan san'at muzeyi, CC0) |
| `shrift/` | Literata shrifti (OFL) |

## Yangi kitob qo'shish

1. Matnni `matn/<fayl>.txt` ga yozing. Bloklar bo'sh qator bilan ajraladi:
   `# ` bob (yangi sahifadan), `## ` ichki sarlavha, har satri `| ` bilan boshlansa she'r, `* ` izoh, `! rasm.jpg | izoh` rasm, qolgani oddiy abzas.
2. `kitoblar.json` ga yozuv qo'shing. `id` keyin o'zgarmasin: o'quvchining o'qigan joyi shunga bog'langan.
3. Muqova suratini `rasm/<fayl>.jpg` ga qo'ying, `muqova` maydonida qolip, uchta rang (asosiy, to'q, urg'u) va surat izohini yozing.
4. `node scripts/kitoblar/yasa.mjs <fayl>` ni ishga tushiring va natijani commit qiling.

Oddiy PDF bo'lsa, buning o'rniga administrator uni saytdan yuklaydi: maktab tanlanmasa, kitob hammaga ochiladi.

## Huquq

Faqat quyidagilar qo'shiladi: muallifi (va tarjimoni) vafotidan 70 yildan ortiq vaqt o'tgan asarlar, xalq ijodi, ochiq litsenziyali kitoblar.
Darsliklar va hozirgi mualliflarning kitoblari huquq egasining yozma ruxsatisiz qo'shilmaydi.
Vikimanba matnlari CC BY-SA 4.0 bo'yicha olingan, manba har kitobning ikkinchi sahifasida ko'rsatilgan.
