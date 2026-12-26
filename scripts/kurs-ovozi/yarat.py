"""Onlayn kurs slaydlariga o'zbekcha ovoz yaratadi va modul JSON fayllariga `ovozlar` ni yozadi.

Ovoz: repli-ai/lumo-uzbek-tts (Apache-2.0). Ovozlar sun'iy, haqiqiy odamniki emas. O'rnatish README.md da.
Ishga tushirish: python yarat.py <lumo papkasi> [--faqat modul-id]
Matn o'zgarsa qayta ishga tushiriladi: fayl nomida matn xeshi bor, eski ovoz yangi matnga tushib qolmaydi.
"""
import argparse, hashlib, json, re, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ILDIZ = Path(__file__).resolve().parents[2]
MODULLAR = ILDIZ / "artifacts/api-server/src/modules/courses/modullar"
CHIQISH = ILDIZ / "artifacts/platform/public/audio/kurs"
# Inglizcha so'zlar qanday aytilishi. Subtitr o'zgarmaydi, faqat ovoz uchun
TALAFFUZ = [(r"\bEmployee ID\b", "emploi aydi"), (r"\bHTTPS\b", "ha te te pe es"), (r"\bHTTP Listening\b", "ha te te pe lisning"), (r"\bHTTP\b", "ha te te pe"), (r"\bURL\b", "yu ar el"),
            (r"\bWi-Fi\b", "vay fay"), (r"\bWindows\b", "vindous"), (r"\bChrome\b", "xrom"), (r"\bPoE\b", "po e"), (r"\bLAN\b", "lan"), (r"\bH264\b", "ha ikki yuz oltmish to'rt"), (r"\bH265\b", "ha ikki yuz oltmish besh"),
            (r"\bFace ID\b", "feys aydi"), (r"\bIDlari\b", "aydilari"), (r"\bID\b", "aydi")]
OVOZLAR = {"ayol": "nilufar", "erkak": "jasur"}
JIMLIK = 0.35  # gaplar orasi, soniya

# Pleyerdagi `gaplarga` bilan bir xil bo'linadi
gaplarga = lambda matn: [g.strip() for g in re.findall(r"[^.!?]+[.!?]*", matn) if g.strip()]


def aytilishi(gap: str) -> str:
    for andoza, almash in TALAFFUZ:
        gap = re.sub(andoza, almash, gap)
    return gap


def tayyorla(lumo: str, oqim: int) -> None:
    """Har bir ishchi o'z modelini bir marta yuklaydi"""
    global infer, model
    sys.path.insert(0, f"{lumo}/code")
    import infer  # noqa: E402
    import torch  # noqa: E402

    torch.set_num_threads(oqim)
    model = infer.load()


def yarat(ish: tuple[str, str, str]) -> list[float]:
    """Bitta matnni bitta ovozda faylga yozadi. Gaplar boshlanadigan soniyalarni qaytaradi"""
    import numpy as np  # noqa: E402
    import soundfile as sf  # noqa: E402

    nom, matn, ovoz = ish
    hz = model.config.sample_rate
    bolaklar, vaqt, joy = [], [], 0
    for gap in gaplarga(matn):
        vaqt.append(round(joy / hz, 2))
        tolqin = infer.synthesize(model, aytilishi(gap), ovoz, speed=0.95)
        bolaklar += [tolqin, np.zeros(int(hz * JIMLIK), dtype=np.float32)]
        joy += len(tolqin) + int(hz * JIMLIK)
    with tempfile.NamedTemporaryFile(suffix=".wav") as t:
        sf.write(t.name, np.concatenate(bolaklar), hz, subtype="PCM_16")
        # Hamma slayd bir xil balandlikda eshitiladi
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", t.name, "-af", "loudnorm=I=-17:TP=-1.5", "-ar", str(hz), "-ac", "1", "-b:a", "40k", nom], check=True)
    print(nom, f"{joy / hz:.1f} s", flush=True)
    return vaqt


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("lumo", type=Path)
    ap.add_argument("--faqat", help="bitta modul id si")
    ap.add_argument("--matn", type=Path, help="modullar o'rniga bitta JSON fayl (scripts/kurs-video/qurilma.json): faqat ayol ovozi")
    ap.add_argument("--chiqish", type=Path, default=CHIQISH)
    ap.add_argument("--ishchi", type=int, default=2)
    a = ap.parse_args()
    a.chiqish.mkdir(parents=True, exist_ok=True)
    fayllar = {f: json.loads(f.read_text(encoding="utf-8")) for f in ([a.matn] if a.matn else sorted(MODULLAR.glob("*.json")))}
    ishlar, joylar = [], []
    for modullar in fayllar.values():
        for m in modullar:
            if a.faqat and m["id"] != a.faqat:
                continue
            for i, s in enumerate(m["slaydlar"], 1):
                s["ovozlar"] = {}
                for kim, ovoz in (OVOZLAR if not a.matn else {"ayol": OVOZLAR["ayol"]}).items():
                    xesh = hashlib.sha1((ovoz + s["matn"]).encode()).hexdigest()[:8]
                    nom = f"{m['id']}-{i}-{kim}-{xesh}.mp3"
                    ishlar.append((str(a.chiqish.resolve() / nom), s["matn"], ovoz))
                    joylar.append((s["ovozlar"], kim, nom))
    with ProcessPoolExecutor(a.ishchi, initializer=tayyorla, initargs=(str(a.lumo.resolve()), 2)) as p:
        for (qayer, kim, nom), vaqt in zip(joylar, p.map(yarat, ishlar)):
            qayer[kim] = {"fayl": nom if a.matn else f"/audio/kurs/{Path(nom).name}", "vaqt": vaqt}
    for f, modullar in fayllar.items():
        if a.matn:  # ovoz vaqtlari ish papkasida qoladi
            f = a.chiqish / f.name
        f.write_text(json.dumps(modullar, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
