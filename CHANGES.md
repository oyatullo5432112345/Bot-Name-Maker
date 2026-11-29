# O'zgarishlar jurnali

## 1-bosqich (oldingi)
1. Keldi/ketdi chalkashishi: server — kelish yozuvisiz "ketdi" yozilmaydi, birinchi ko'rinish "keldi" bo'ladi (`faceid.ts` → `handleScan`).
2. Kiosk — server "keldi" desa, optimistik "ketdi" toast va hodisalar moslanadi (`kiosk.tsx`).
3. Warm-up — kamera ochilgach 1.2 soniya tanish ishlamaydi (`kiosk.tsx`).
4. Ishonch foizi — "KELDI" toastlarida "Ishonch: NN%" (`kiosk.tsx`).

## 2-bosqich (shu yangilanish)
5. Dars vaqtlari bitta manba — Face ID (kechikish, erta ketish) endi `maktab_periods` jadvalidan o'qiydi.
   Yangi modul: `api-server/src/lib/period-times.ts` (`periodTimesFor`, `invalidatePeriodTimes`, 60 s kesh).
   Maktab dars vaqtini o'zgartirganda kesh darhol tozalanadi (`maktab-periods.ts`).
6. Ro'yxatga olishda jonli o'xshashlik — yangi `POST /faceid/match-check` endpointi; enroll sahifasi
   3-namunadan keyin fonda tekshiradi va "⚠️ ... NN% o'xshash" ogohlantirishini ko'rsatadi (`enroll.tsx`).
   Tekshiruv mantig'i `findSimilar()` ga ajratildi — ro'yxatga olish va jonli tekshiruv bir xil qoidada.
7. Burchak qamrovi — enroll ekranida "Burchaklar: N/7 — olingan: ... · qolgan: ..." matni.
8. Kamera ruxsati — oqim 60 soniya ushlab turiladi, shu vaqt ichida qayta ochilsa ruxsat qayta so'ralmaydi (`lib/face.ts`).
   Kamera chirog'i 60 soniyadan keyin o'chadi.

## Qo'llanmagan
- Hisobot arxivini davriy sinxronlash: loyihada "arxiv" jadvali yoki unga bog'liq trigger yo'q.
  Hisobot `face_checkins` jadvalidan to'g'ridan-to'g'ri, har so'rovda jonli hisoblanadi, shuning uchun
  sinxronlash kerak emas.
- Telegram bot (`bot.ts`, `features.ts`) hali o'zining `PERIOD_TIMES` konstantasidan foydalanadi.
  Bot dars jadvali xabarlarini ham `periodTimesFor` ga o'tkazish kerak bo'lsa, alohida qilinadi.

## Migratsiya
Yangi SQL migratsiya kerak emas. API serverni va platformani qayta build qiling.
