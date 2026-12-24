# Xotira kartalari rasmlari: tayyor CC0 modellar (Kenney, Quaternius, KayKit, Tiny Treats).
# npm paketlari: @netforge/asset-library-files 0.2.0 va @nice2dev/assets-3d 1.0.0
# Ishlatish: CC0=<modellar papkasi> python modellar.py <sifat> <papka> [nom ...]
import glob, os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from asos import *
NOM = dict(keks="lowpoly/cupcake", qoziqorin="lowpoly/mushroom_red", sabzi="lowpoly/carrot", olma="lowpoly/apple", qovoq="lowpoly/pumpkin", banan="lowpoly/banana",
    poyga="lowpoly/race_car_future", otochar="lowpoly/firetruck", taksi="lowpoly/taxi", archa="lowpoly/tree_pine", choynak="kettle", radio="radio", osimlik="monstera",
    leyka="watering-can", quti="mailbox", ayiqcha="teddy-bear", ordak="rubber-duck", soat="alarm-clock", kitob="book-stack", kaktus="cactus-pot", guldon="flower-vase", chiroq="desk-lamp")
def topish(q):
    f = [p for p in glob.glob(os.environ["CC0"] + "/**/*.glb", recursive=True) if p.endswith("/" + q + ".glb")]
    return sorted(f, key=lambda p: 'ochiq' not in p)[0]  # lowpoly fayllar meshopt bilan siqilgan, avval gltf-transform bilan ochiladi
if __name__ == "__main__":
    s, out = int(sys.argv[1]), sys.argv[2]
    for n in sys.argv[3:] or list(NOM):
        new(200, 200, s, True); studio(False); area((0, -7, 5), (7, 5), 330); bpy.context.scene.view_settings.exposure = .15
        d = model(topish(NOM[n]), 2, rot=-28); z = d[2] / 2; camera((0, -10, z + 3.4), (0, 0, z), ortho=2.75); save(f"{out}/{n}.png")
