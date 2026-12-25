# O'yinlar oroli

`/intellektual` sahifasidagi 3D orolni Blender (`pip install bpy`) shu fayllardan yasaydi.

1. `naqsh.mjs` koshin, g'isht, tosh va boshqa naqsh rasmlarini shu papkaga chizadi.
2. `python olam.py -- pishir 4096 32` binolarni yig'ib, soya va yorug'likni bitta rasmga pishiradi: `orol.bin` va `xom.exr`.
3. `python rang.py` shovqinni oladi: `olam.png`.
4. `python olam.py -- kartalar` ro'yxat uchun har binoning suratini oladi (`karta/`).

Natija `artifacts/platform/public/orol` ichida: `orol.bin.gz`, `orol-t.webp` (4096), `orol-k.webp` (2048) va kartalar.
Binolar `binolar.py` da, joylashuvi va yo'l `olam.py` da. Kamera yon tomonga 30 gradusdan ortiq burilmaydi, orqa devorlar faylga yozilmaydi.
