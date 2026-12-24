"""Onlayn kurs slaydlariga o'zbekcha ovoz yaratadi va modul JSON fayllariga `audio`, `vaqt` ni yozadi.

Ovoz: repli-ai/lumo-uzbek-tts (Apache-2.0). Ovozlar sun'iy, haqiqiy odamniki emas. O'rnatish README.md da.
Ishga tushirish: python yarat.py <lumo papkasi> [--ovoz nilufar] [--faqat modul-id]
Matn o'zgarsa qayta ishga tushiriladi: fayl nomida matn xeshi bor, eski ovoz yangi matnga tushib qolmaydi.
"""
import argparse, hashlib, json, re, subprocess, sys, tempfile
from pathlib import Path

ILDIZ = Path(__file__).resolve().parents[2]
MODULLAR = ILDIZ / "artifacts/api-server/src/modules/courses/modullar"
CHIQISH = ILDIZ / "artifacts/platform/public/audio/kurs"
# Inglizcha so'zlar qanday aytilishi. Subtitr o'zgarmaydi, faqat ovoz uchun
TALAFFUZ = [(r"\bFace ID\b", "feys aydi"), (r"\bIDlari\b", "aydilari"), (r"\bID\b", "aydi")]
JIMLIK = 0.35  # gaplar orasi, soniya

# Pleyerdagi `gaplarga` bilan bir xil bo'linadi
gaplarga = lambda matn: [g.strip() for g in re.findall(r"[^.!?]+[.!?]*", matn) if g.strip()]


def aytilishi(gap: str) -> str:
    for andoza, almash in TALAFFUZ:
        gap = re.sub(andoza, almash, gap)
    return gap


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("lumo", type=Path)
    ap.add_argument("--ovoz", default="nilufar")
    ap.add_argument("--faqat")
    a = ap.parse_args()
    sys.path.insert(0, str(a.lumo / "code"))
    import infer  # noqa: E402
    import numpy as np  # noqa: E402
    import soundfile as sf  # noqa: E402

    model = infer.load()
    hz = model.config.sample_rate
    CHIQISH.mkdir(parents=True, exist_ok=True)
    for fayl in sorted(MODULLAR.glob("*.json")):
        modullar = json.loads(fayl.read_text(encoding="utf-8"))
        for m in modullar:
            if a.faqat and m["id"] != a.faqat:
                continue
            for i, s in enumerate(m["slaydlar"], 1):
                bolaklar, vaqt, joy = [], [], 0
                for gap in gaplarga(s["matn"]):
                    vaqt.append(round(joy / hz, 2))
                    tolqin = infer.synthesize(model, aytilishi(gap), a.ovoz, speed=0.95)
                    bolaklar += [tolqin, np.zeros(int(hz * JIMLIK), dtype=np.float32)]
                    joy += len(tolqin) + int(hz * JIMLIK)
                xesh = hashlib.sha1((a.ovoz + s["matn"]).encode()).hexdigest()[:8]
                nom = f"{m['id']}-{i}-{xesh}.mp3"
                with tempfile.NamedTemporaryFile(suffix=".wav") as t:
                    sf.write(t.name, np.concatenate(bolaklar), hz, subtype="PCM_16")
                    # Hamma slayd bir xil balandlikda eshitiladi
                    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", t.name, "-af", "loudnorm=I=-17:TP=-1.5", "-ar", str(hz), "-ac", "1", "-b:a", "56k", str(CHIQISH / nom)], check=True)
                s["audio"], s["vaqt"] = f"/audio/kurs/{nom}", vaqt
                print(nom, f"{joy / hz:.1f} s")
        fayl.write_text(json.dumps(modullar, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
