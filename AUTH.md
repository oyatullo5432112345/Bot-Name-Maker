# Ro'yxatdan o'tish va kirish

| Kim | Ro'yxatdan o'tish | Kirish | Zaxira |
|-----|-------------------|--------|--------|
| **O'quvchi** | Maktab, sinf, ism + maktab bergan 4 xonali ID | Shu 4 xonali ID | Face ID |
| **O'qituvchi / xodim** | Kerak emas: ID va parolni maktab beradi | 5 xonali ID + parol | — |
| **Bosh admin** | — | 5 xonali ID + `ADMIN_PASSWORD` | Telegram |

## O'quvchi: ID olishdan kirishgacha
1. Rahbariyat o'quvchini qo'shadi, tizim unga 4 xonali ID beradi (o'z maktabida yagona).
2. Rahbariyat yoki sinf rahbari **Kirish IDlari → O'quvchilar** sahifasida ID larni ko'radi, kartochka qilib chop etadi va tarqatadi.
   ID si yo'qlarga shu yerda "ID berish" tugmasi bor.
3. O'quvchi kirish sahifasida **Ro'yxatdan o'tish** → maktab → sinf → ism → ID. ID noto'g'ri bo'lsa, ro'yxatdan o'tmaydi.
4. Keyin **O'quvchi** tugmasi orqali shu ID bilan kiradi.
5. ID yo'qolsa yoki birov bilib qolsa: ro'yxatdagi yangilash tugmasi. Eski ID bekor bo'ladi, o'quvchi yangisi bilan qayta ro'yxatdan o'tadi.

- `users.login_id` — ID, `users.pin_set` — ro'yxatdan o'tgan belgisi.
- Har bir o'quvchi uchun 15 daqiqada 8 ta urinish.
- Ilgari ID o'rniga istalgan kod o'rnatish mumkin edi. O'sha kod haqiqiy ID bilan birinchi kirishgacha ishlaydi, keyin bekor bo'ladi.

## Yuz bilan kirish qanday ishlaydi
1. Kirish sahifasida **"Yuz bilan kirish"**.
2. To'g'ri qaraydi → keyin **boshini biroz buradi** (tiriklik tekshiruvi — oddiy rasm bilan aldashni qiyinlashtiradi).
3. Yuz izi (128 son) **serverga** yuboriladi va u yerda solishtiriladi.
   Boshqa o'quvchilarning yuz ma'lumoti brauzerga **hech qachon** yuborilmaydi.
4. Tanilsa — sessiya ochiladi. Tanilmasa — ID bilan kiradi.

> **Muhim:** yuz bilan kirish uchun o'quvchi avval **Face ID → Yuzlarni ro'yxatga olish** sahifasida
> ota-ona roziligi bilan ro'yxatga olingan bo'lishi kerak (bu allaqachon bor). Ro'yxatda bo'lmasa —
> faqat ID bilan kiradi.

## Xavfsizlik (ochig'i)
- **Rasm bilan aldash:** telefonda to'liq "tiriklik" yo'q. Boshni burish tekshiruvi oddiy bosma rasmni to'sadi,
  lekin video bilan aldash nazariy jihatdan mumkin. Shu sabab **o'qituvchi/admin yuz bilan kirmaydi** — faqat o'quvchi.
- **ID** qisqa, shuning uchun urinishlar cheklangan: o'quvchiga 15 daqiqada 8 ta, xodimda ID va IP bo'yicha.
  IDlarni sir tuting, o'quvchiga shaxsan bering.
- Yuz izi solishtiruvi serverda; brauzerga birovning ma'lumoti chiqmaydi.

## Sozlash (ixtiyoriy, Render env)
| O'zgaruvchi | Standart | Ma'nosi |
|-------------|----------|---------|
| `FACE_SESSION_MIN` | `43200` (30 kun) | Yuz bilan kirish sessiyasi (daqiqa) |
| `ID_SESSION_MIN` | `43200` (30 kun) | ID + parol sessiyasi (daqiqa) |
| `ADMIN_PASSWORD` | (bor) | Admin zaxira paroli — o'zgarmagan |

Sozlamasangiz standart qiymatlar ishlatiladi — hech narsa qo'shish shart emas.

## Fayllar
- `migrations/014_auth_faceid_login.sql` — login_id ustunlari, auth_settings (server ishga tushganda ham avtomatik yaratiladi)
- `artifacts/api-server/src/modules/auth/` — kirish endpointlari (`*.routes.ts`), token va parol (`session.ts`), kirish IDlari (`login-id.ts`)
- `artifacts/api-server/src/modules/auth/student-login.routes.ts` — o'quvchining ro'yxatdan o'tishi va kirishi; `student-ids.routes.ts` — ID tarqatish
- `artifacts/platform/src/modules/auth/login-page.tsx` — kirish sahifasi (Yuz / ID / parol)
- `artifacts/platform/src/modules/auth/login-face.tsx` — yuz bilan kirish oynasi
- `artifacts/platform/src/modules/auth/id-password-form.tsx` — ID va parol oynasi
- `artifacts/platform/src/modules/auth/login-ids-page.tsx` — IDlar ro'yxati (chop etish)
- `artifacts/platform/src/modules/students/id-card-page.tsx` — o'quvchi o'z kirish IDsini ko'radi
