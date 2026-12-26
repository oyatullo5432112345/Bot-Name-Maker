# 3D kutubxona xonasi

Xona Blender'da chizilgan, saytda to'rt nuqtadan olingan suratlari ko'rsatiladi (`xona-3d.tsx`). Kitoblar jonli qo'yiladi, shuning uchun yangi kitob qo'shilsa, xonani qayta chizish shart emas.

Bitta ish papkasiga (`<papka>`) `xona.py` nusxasi va quyidagilar yig'iladi:

1. Poly Haven'dan (CC0) `PH` papkasiga, `scripts/blender/polyhaven.py` bilan:
   - `$PH/m` 1k: ArmChair_01, round_wooden_table_02, tea_set_01, dining_chair_02, vintage_grandfather_clock_01, Chandelier_03, potted_plant_01, potted_plant_02, potted_plant_04, brass_vase_01, brass_vase_03, ceramic_vase_01, marble_bust_01, horse_statue_01, mantel_clock_01
   - `$PH/t` 2k: european_walnut_veneer_05, herringbone_parquet, painted_plaster_wall
   - `$PH/h4` 4k: symmetrical_garden_02 (deraza ortidagi bog')
2. `node naqsh.mjs <papka>`: gilam va lagan. `python sahifa.py <papka>/sahifa.png`: stoldagi ochiq kitob.
3. `python yer.py countries-50m.json <papka>/yer.png`: globus xaritasi (`world-atlas` npm paketi, Natural Earth, ochiq mulk).
4. `PH=... python xona.py -- 44 a b c d` (`pip install bpy`): har nuqtadan olti tomonga surat, protsessorda har biri 10-15 daqiqa. Tez ko'rish: `-- prev 900 560 14 a:25`. Faqat choy stoli o'zgarsa: `-- bolak a b c d`, keyin `python bolak.py <papka>` (yarim daqiqa).
5. `node yuz.cjs <papka> a b c d`: saytga mos webp. Keyin `xona-3d.tsx` dagi `?v3` raqamini oshiring.

Nuqtalar o'rni `xona.py` va `xona-3d.tsx` da bir xil bo'lishi shart.
