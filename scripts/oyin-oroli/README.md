# O'yinlar oroli

`/intellektual` sahifasidagi 3D orolni Blender (`pip install bpy`) shu fayllardan yasaydi.

1. `naqsh.mjs` koshin, g'isht, tosh va boshqa naqsh rasmlarini shu papkaga chizadi.
2. `python olam.py -- pishir 4096 32` binolarni yig'ib, kun botishi va fonuslar yorug'ini ikkita rasmga pishiradi: `orol.bin`, `xom0.exr` (oldingi olti bino), `xom1.exr` (qolgani). Buyruq oldiga `PH=...` yoziladi: devor va yo'l sirtlari `$PH/t` dan olinadi (Poly Haven, CC0): white_sandstone_bricks_03, rectangular_paving, plastered_wall_04, large_sandstone_blocks_01.
3. `python rang.py 0`, keyin `python rang.py 1` shovqinni oladi: `olam0.png`, `olam1.png`.
4. `PH=... python olam.py -- kartalar` ro'yxat uchun har binoning suratini oladi (`karta/`).
5. `PH=... python osimlik.py <papka>` daraxt, buta, gul va maysani sayt kamerasi burchagida (34 gradus) suratga oladi, `python atlas.py <papka>` bitta rasmga yig'adi: `osimlik.webp`, `osimlik.json`. Modellar Poly Haven'dan (CC0): jacaranda_tree, fir_sapling_medium, flower_gazania, flower_ursinia, periwinkle_plant, grass_medium_02 (`scripts/blender/polyhaven.py`, `$PH/m`, 1k).

`yer.webp`: maysa (qizil kanal) va qumning (yashil kanal) mayda tuzilishi, Poly Haven leafy_grass va sand_01 (CC0).
Orol qayta pishirilsa, `orol-3d.tsx` dagi `NASHR` oshiriladi.

Natija `artifacts/platform/public/orol` ichida: `orol.bin.gz`, `orol-t0.webp`, `orol-t1.webp` (4096), `orol-k0.webp`, `orol-k1.webp` (2048, kuchsiz telefonlar uchun) va kartalar.
Binolar `binolar.py` da, joylashuvi va yo'l `olam.py` da. Kamera yon tomonga 30 gradusdan ortiq burilmaydi, orqa devorlar faylga yozilmaydi.

Faqat bitta rasmni qayta pishirish: `python olam.py -- pishir 4096 32 1` (shakli o'zgarmagan bo'lsa).
Sirtlar `eskirt()` bilan eskiradi: har bo'lakning o'z tusi (`rnd`), tik devorda oqqan kir, yerga yaqin nam. Usul: [cinematic-city-blender](https://github.com/Prithvi-Web/cinematic-city-blender) qo'llanmasi (MIT).
Qayiq (`qayiq` qismi) binolar bilan pishadi, saytda suzadi; tutun va qushlar `orol-3d.tsx` da chiziladi.

Ko'rinish qoidasi: orol bolalarcha bo'lmasin. Ranglar bosiq, sirtlar haqiqiy, o'yinchoq va multfilm qahramoni yo'q.
