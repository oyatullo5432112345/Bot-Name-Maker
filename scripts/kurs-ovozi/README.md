# Onlayn kurs ovozlari

Slayd ovozlari `artifacts/platform/public/audio/kurs/` da turadi. Har slayd ikki ovozda (ayol va erkak), manzili va gaplar vaqti moduldagi `ovozlar` da. Ularni `yarat.py` yaratadi, server yoki brauzer yaratmaydi.

Ovoz modeli: [repli-ai/lumo-uzbek-tts](https://huggingface.co/repli-ai/lumo-uzbek-tts), litsenziyasi Apache-2.0. Ovozlar sun'iy, haqiqiy odamniki emas. Model repozitoriyaga qo'shilmagan.

Slayd matni o'zgarsa:

1. Modelni yuklab oling: `code/`, `model/config.json`, `model/lumo.pt`.
2. `pip install torch numpy soundfile`, tizimda `ffmpeg` bo'lsin.
3. `python scripts/kurs-ovozi/yarat.py <model papkasi>` (bitta modul uchun `--faqat oquvchi-kirish`).
4. Eski matnning mp3 fayllarini o'chiring: fayl nomi oxirida matn xeshi bor.

Inglizcha so'zlarning aytilishi `yarat.py` dagi `TALAFFUZ` da.
