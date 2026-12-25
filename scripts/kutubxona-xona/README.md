# 3D kutubxona xonasi

Xona Blender'da chizilgan, saytda to'rt nuqtadan olingan suratlari ko'rsatiladi (`xona-3d.tsx`). Kitoblar jonli qo'yiladi, shuning uchun yangi kitob qo'shilsa, xonani qayta chizish shart emas.

1. `node scripts/kutubxona-xona/naqsh.mjs <papka>`: gilam va lagan naqshi.
2. `python xona.py -- 44 a b c d` (`pip install bpy`): har nuqtadan olti tomonga surat, protsessorda har biri 3-4 daqiqa. `xona.py` va naqshlar bitta papkada tursin.
3. `node scripts/kutubxona-xona/yuz.cjs <papka> a b c d`: saytga mos webp.

Nuqtalar o'rni `xona.py` va `xona-3d.tsx` da bir xil bo'lishi shart.
