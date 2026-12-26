# Dars videolari

Onlayn kursning har moduli uchun video dars. Saytda ishlamaydi, faqat video yasash uchun.

- `sahnalar.cjs`: har slayd uchun sahna (ekran, kartalar, suhbat, belgilar).
- `yasa.cjs`: sahnalarni chizadi va kadrlab mp4 qiladi. Matn va ovoz modul JSON faylidan olinadi.
- `yig.sh`: sahnalar va ayol ovozini qo'shib `platform/public/video/kurs` ga yozadi.

Ish papkasida ikkita papka bo'ladi: `ekran/` (sinov bazasidan olingan sayt ekranlari, 390 px, @2x) va `foto/` (quyidagi suratlar, 1100×825 jpg).

    node scripts/kurs-video/yasa.cjs <ish> kor oquvchi-kirish
    node scripts/kurs-video/yasa.cjs <ish> yoz oquvchi-kirish
    bash scripts/kurs-video/yig.sh <ish> oquvchi-kirish

Oxirgi raqamlar bilan bir qismini yozish mumkin: `yoz <modul> 0 8`. Qismlar yonma-yon ishlaydi, `yig.sh` hammasi tayyor bo'lgach ishga tushiriladi.

## Qurilma videolari

`qurilma-turniket`, `qurilma-kamera`, `qurilma-planshet`: matni `qurilma.json` da, sahnalari `sahnalar-qurilma.cjs` da. 3D kadrlar `scripts/blender/qurilma.py` bilan chiziladi (ish papkasidagi `uch/`), ovozi `scripts/kurs-ovozi/yarat.py` bilan (`ovoz/`). Natija `platform/public/video/qurilma` ga tushadi. Davomiyligi o'zgarsa, `components/qurilma-videosi.tsx` dagi vaqtni ham yangilang.

Matn yoki ovoz o'zgarsa, video ham qayta yasaladi. Ekrandagi ismlar va raqamlar o'ylab topilgan.

## Suratlar (Unsplash, bepul litsenziya)

- bola: 1596495578065-6e0763fa1178
- daftar: 1434030216411-0b793f4b4173
- daftar2: 1471107340929-a87cd0f5b5f3
- dars: 1577896851231-70ef18881754
- dostlar: 1517486808906-6ca8b3f04846
- imzo: 1450101499163-c8848c66ca85
- jamoa: 1543269865-cbf427effbad
- jamoa-ish: 1521737711867-e3b97375f902
- javon: 1427504494785-3a9ca7044f45
- kitob-ochiq: 1456513080510-7bf3a84b82f8
- kitoblar: 1503676260728-1c00da094a0b
- noutbuk: 1573164713714-d95e436ab8d6
- noutbuk2: 1516321318423-f06f85e504b3
- noutbuk3: 1516534775068-ba3e7458af70
- ona: 1423666639041-f56000c27a9a
- qogoz-stol: 1471107340929-a87cd0f5b5f3
- qol-telefon: 1563986768609-322da13575f3
- royxat: 1450101499163-c8848c66ca85
- sinf: 1571260899304-425eee4c7efc
- sinfxona: 1580582932707-520aed937b7b
- soat: 1533749047139-189de3cf06d3
- soat2: 1508962914676-134849a727f0
- suhbat: 1551836022-d5d88e9218df
- talaba: 1610484826967-09c5720778c7
- talabalar: 1571260899304-425eee4c7efc
- taqvim: 1506784983877-45594efa4cbe
- taqvim2: 1435527173128-983b87201f4d
- telefon: 1511707171634-5f897ff02aa9
- test: 1606326608606-aa0b62935f2b
- ustoz: 1573497019940-1c28c88b4f3e
- yigilish: 1542744173-8e7e53415bb0
- yozayotgan: 1529390079861-591de354faf5
- yozuv: 1484480974693-6ca0a78fb36b
- yozuv2: 1434030216411-0b793f4b4173
- bino: 1591123120675-6f7f1aae0e5b
