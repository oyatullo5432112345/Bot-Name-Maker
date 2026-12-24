# Savollar banki

- `monitoring.json`: chorak testlari uchun variantli savollar.
- `olimpiada.json`: olimpiadaga tayyorlov savollari.
- `zakovat.json`: jamoaviy o'yin uchun og'zaki savollar.

Yangi savol qo'shish:

1. Fayl oxiriga bir qator qo'shing, `id` takrorlanmasin. `togri` to'g'ri variantning tartib raqami, 0 dan boshlanadi.
2. Hisoblab bo'ladigan savolga `hisob` yozing: skript javobni o'zi qayta hisoblab, `togri` bilan solishtiradi.
3. Faktga `manba` yozing. Manbada tekshirilmagan bo'lsa `"holat": "tekshirish kerak"` qoldiring.
4. `node scripts/check-savollar.mjs` ni ishga tushiring (CI ham tekshiradi).
