# O'yinlar oroli

`/intellektual` sahifasidagi 3D orolni Blender (`pip install bpy`) shu fayllardan yasaydi.

1. `naqsh.mjs` koshin, g'isht, tosh va boshqa naqsh rasmlarini shu papkaga chizadi.
2. `python olam.py -- pishir 4096 32` binolarni yig'ib, soya va yorug'likni bitta rasmga pishiradi: `orol.bin` va `xom.exr`.
3. `python rang.py` shovqinni oladi: `olam.png`.
4. `PH=... python olam.py -- kartalar` ro'yxat uchun har binoning suratini oladi (`karta/`).
5. `PH=... python osimlik.py <papka>` daraxt, buta, gul va maysani sayt kamerasi burchagida (40 gradus) suratga oladi, `python atlas.py <papka>` bitta rasmga yig'adi: `osimlik.webp`, `osimlik.json`. Modellar Poly Haven'dan (CC0): jacaranda_tree, fir_sapling_medium, flower_gazania, flower_ursinia, periwinkle_plant, grass_medium_02 (`scripts/blender/polyhaven.py`, `$PH/m`, 1k).

`yer.webp`: maysa (qizil kanal) va qumning (yashil kanal) mayda tuzilishi, Poly Haven leafy_grass va sand_01 (CC0).
Orol qayta pishirilsa, `orol-3d.tsx` dagi `NASHR` oshiriladi.

Natija `artifacts/platform/public/orol` ichida: `orol.bin.gz`, `orol-t.webp` (4096), `orol-k.webp` (2048) va kartalar.
Binolar `binolar.py` da, joylashuvi va yo'l `olam.py` da. Kamera yon tomonga 30 gradusdan ortiq burilmaydi, orqa devorlar faylga yozilmaydi.
