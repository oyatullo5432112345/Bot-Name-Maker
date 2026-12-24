# O'yin ichidagi jismlar (shaffof fon). Ishlatish: python buyumlar.py <sifat> <papka> [nom ...]
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from asos import *
IKAT = [RED, GOLD, CREAM, BLUE]

def nur():
    studio(False); area((0, -7, 5), (7, 5), 420); area((0, -9, -1), (8, 3), 160); bpy.context.scene.view_settings.exposure = .3

def plita(m, w=2, h=2, d=.5, b=.3, face=None):
    """Tugma-tosh: old tomoni biz tomonda, pasti sal ko'rinadi"""
    box((w, d, h), m, (0, 0, 0), bevel=b)
    if face: box((w * .8, .06, h * .82), face, (0, -d / 2, 0), bevel=.03)
    camera((0, -10, 1.6), (0, 0, -.03), ortho=max(w, h) * 1.1)

def yogoch(): plita(mat((.85, .52, .24), .45, wood=True, coat=.15))
def oqtosh(): plita(mat(CREAM, .3))
def kokt(): plita(mat((.05, .24, .85), .25))
def orqa():
    plita(mat((.13, .05, .55), .3), 1.7, 2.0, .16, .075, mat((.24, .10, .85), .3))
    text("?", 1.15, mat((.8, .72, 1)), (0, -.13, 0), depth=.03, bevel=.015)
    for x in (-.52, .52):
        for z in (-.62, .62): star(.13, .04, mat(GOLD, .25, .6), (x, -.13, z), bevel=.01)
def old(): plita(mat(CREAM, .35), 1.7, 2.0, .16, .075)
def yulduz(): star(1, .42, mat((1, .5, .04), .2, .35, emit=.12), bevel=.13); camera((0, -10, 1.2), (0, 0, -.06), ortho=2.15)

# ---- Milliy hunar buyumlari
def kadr(o=2.7, z=0, y=3.4): camera((0, -10, y), (0, 0, z), ortho=o)
def galtak(loc, c, s=1):
    w = mat((.7, .4, .16), .45, wood=True)
    for z in (-.62, .62): cyl(.5 * s, .14 * s, w, (loc[0], loc[1], loc[2] + z * s), bevel=.04)
    for i in range(11): tube([(loc[0] + .4 * s * math.cos(a * math.pi / 12), loc[1] + .4 * s * math.sin(a * math.pi / 12), loc[2] + (-.5 + i * .1) * s) for a in range(24)], .055 * s, mat(c, .55, coat=0), cyclic=True)
def mato(loc, cs, w=1.9, rot=(0, 0, 0), n=16):
    """Atlas rulosi: rangli naqshli yo'llar"""
    k = w / n
    for i in range(n): lathe([(0, 0), (.42 + .015 * (i % 2), 0), (.42 + .015 * (i % 2), k), (0, k)], mat(cs[(i * 7 // 3) % len(cs)], .25, coat=.8), (loc[0] - w / 2 + i * k, loc[1], loc[2]), (0, 90, 0))
def ikat(w, h, loc, rot=(90, 0, 0), cs=(RED, GOLD, CREAM), n=3, d=.05):
    e = bpy.data.objects.new('e', None); bpy.context.scene.collection.objects.link(e)
    for i in range(n):
        for j in range(n):
            x, y = -w / 2 + w * (i + .5) / n, -h / 2 + h * (j + .5) / n
            for q, c in enumerate(cs):
                r = (1 - q * .33) * .48; o = poly([(0, h / n * r), (w / n * r, 0), (0, -h / n * r), (-w / n * r, 0)], d, mat(c, .4, coat=.6), (x, y, d * .5 + q * .02), (0, 0, 0), .005); o.parent = e
    e.location = loc; e.rotation_euler = [math.radians(a) for a in rot]
def atlas1(): galtak((-.5, .1, 0), RED); galtak((.55, -.1, -.05), GOLD, .95); kadr()
def atlas2(): mato((0, .15, -.25), [BLUE, CREAM, BLUE, TEAL]); mato((0, -.35, -.55), [RED, CREAM, GOLD, RED], 2.1); mato((0, -.1, .45), [VIOLET, GOLD, PINK], 1.7); kadr(2.8)
def koylak(m, c2):
    poly([(-.35, 1.1), (.35, 1.1), (.62, .95), (1.25, .35), (.98, .02), (.62, .32), (.95, -1.15), (-.95, -1.15), (-.62, .32), (-.98, .02), (-1.25, .35), (-.62, .95)], .32, m, bevel=.12)
    for i, z in enumerate((-.95, -.45, .05, .5)):
        for x in ([-.55, 0, .55] if i < 2 else [-.3, .3]):
            for q, c in enumerate(c2): poly([(0, .24 - q * .08), (.18 - q * .06, 0), (0, -.24 + q * .08), (-.18 + q * .06, 0)], .03, mat(c, .35, coat=.6), (x, -.18 - q * .012, z), bevel=.004)
def atlas3(): koylak(mat((.62, .02, .10), .3, coat=.8), [GOLD, CREAM, BLUE]); kadr(2.75, -.02, 1.5)
def atlas0():
    m = mat((.95, .88, .72), .8, coat=0, bump=30); g = mat((.05, .32, .06), .4)
    for x, y, z, r in ((-.55, 0, -.05, 25), (.5, .1, .1, -30), (.05, -.6, -.35, 80)): ball(.4, m, (x, y, z), (.95, .95, 1.5), (0, r, 0))
    for x, r in ((-1.0, 35), (1.02, -20)): ball(.42, g, (x, .3, -.5), (1, .12, .6), (30, r, 0))
    kadr(2.7, -.1, 3)
def chapan(m, c2, trim):
    box((.5, .1, 1.9), mat(CREAM, .5), (0, .05, -.2), bevel=.04)
    for k in (-1, 1):
        poly([(k * x, y) for x, y in ((.03, .95), (.32, 1.1), (.62, .98), (1.3, .1), (1.02, -.12), (.68, .3), (.88, -1.2), (.03, -1.2))], .34, m, bevel=.1)
        for x in (.2, .42, .64): tube([(k * x, -.2, .75 - x * .3), (k * x * 1.05, -.21, -.3), (k * x * 1.18, -.2, -1.12)], .028, c2)
        tube([(k * .30, -.17, 1.06), (k * .1, -.2, .75), (k * .05, -.2, 0), (k * .05, -.2, -1.15)], .05, trim); tube([(k * 1.3, -.15, .12), (k * 1.02, -.15, -.12)], .05, trim); tube([(k * .05, -.18, -1.17), (k * .85, -.17, -1.17)], .05, trim)
def atlas4(): chapan(mat((.02, .08, .42), .4, coat=.5), mat(GOLD, .3, .5), mat(RED, .35)); kadr(2.75, -.05, 1.5)
def atlas5():
    chapan(mat((.36, .01, .06), .35, coat=.6), mat(GOLD, .3, .5), mat(GOLD, .25, .7)); ball(.4, mat((.85, .5, .3), .5), (0, 0, 1.45))
    lathe([(0, .3), (.2, .29), (.38, .18), (.44, -.12), (0, -.12)], mat((.015, .02, .05), .6), (0, 0, 1.75)); w = mat(CREAM, .5)
    for a in range(-150, 0, 20): ball(.035, w, (.43 * math.cos(math.radians(a)), .43 * math.sin(math.radians(a)), 1.7))
    star(.09, .04, w, (0, -.42, 1.85), (75, 0, 0), .4, .01)
    for x in (-.07, .07): ball(.035, mat(DARK), (x * 2, -.385, 1.47))
    box((.95, .14, .16), mat(TEAL), (0, -.18, -.1), bevel=.05); kadr(3.5, .38, 1.5)
def doppi(c, c2, gold=False):
    lathe([(0, .55), (.35, .54), (.72, .42), (.93, .12), (1.0, -.5), (.92, -.55), (.86, 0), (0, .2)], mat(c, .6, coat=.1), n=96, wave=.02, waves=4)
    for k in range(4):
        a = math.radians(45 + 90 * k); tube([(r * math.cos(a), r * math.sin(a), z + .02) for r, z in ((0, .55), (.35, .54), (.72, .43), (.94, .12))], .025, c2)
    for k in range(4):
        a = math.radians(-90 + 90 * k)
        for r, z, s, t in ((.62, .5, .2, 24), (.97, -.18, .24, 86)):
            o = star(s, .05, c2, (r * math.cos(a), r * math.sin(a), z), (0, 0, 0), .38, .012); o.rotation_euler = (Matrix.Rotation(a + math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.radians(t), 4, 'X')).to_euler()
    for k in range(24):
        a = k * math.pi / 12; ball(.045, c2, (1.0 * math.cos(a), 1.0 * math.sin(a), -.44))
def doppi0():
    for i, (c, z) in enumerate((((.02, .03, .10), -.5), (GREEN, -.12), (RED, .26))): box((1.9 - i * .15, 1.3 - i * .1, .36), mat(c, .75, coat=0, bump=60), (0, 0, z), (0, 0, i * 6 - 6), .16)
    kadr(2.7, -.1, 5)
def doppi1(): doppi((.015, .02, .05), mat(CREAM, .5)); kadr(2.45, 0, 6)
def doppi2(): doppi((.32, .01, .05), mat(GOLD, .2, .9)); kadr(2.45, 0, 6)
def doppi3():
    g = mat(GOLD, .18, 1); doppi((.03, .06, .42), g); tube([(1.03 * math.cos(a * math.pi / 24), 1.03 * math.sin(a * math.pi / 24), -.5) for a in range(48)], .06, g, cyclic=True); ball(.13, mat(RED, .1, coat=1), (0, 0, .6)); kadr(2.45, 0, 6)
def non(loc=(0, 0, 0), s=1):
    b = mat((.62, .27, .06), .45, coat=.35, bump=14); lathe([(0, .06), (.42, .07), (.55, .16), (.75, .27), (.93, .2), (1, 0), (.9, -.14), (0, -.16)], b, loc).scale = (s, s, s)
    for k in range(3):
        for i in range(7 * k + 1): a = i * 2 * math.pi / (7 * k + 1); ball(.035 * s, mat((.25, .09, .02), .7), (loc[0] + k * .16 * s * math.cos(a), loc[1] + k * .16 * s * math.sin(a), loc[2] + .075 * s))
    random.seed(4)
    for _ in range(46): a, r = random.uniform(0, 6.28), random.uniform(.6, .9); ball(.028 * s, mat(CREAM, .5), (loc[0] + r * s * math.cos(a), loc[1] + r * s * math.sin(a), loc[2] + .245 * s), (1.5, 1, .7))
def choynak(loc=(0, 0, 0), s=1):
    b = mat((.02, .07, .45), .12, coat=1); w = mat(WHITE, .12, coat=1); g = mat(GOLD, .2, 1); L = lambda x, z, y=0: (loc[0] + x * s, loc[1] + y * s, loc[2] + z * s)
    lathe([(a * s, z * s) for a, z in ((0, -.7), (.42, -.7), (.45, -.62), (.72, -.35), (.8, 0), (.68, .35), (.4, .55), (0, .56))], b, loc); lathe([(a * s, z * s) for a, z in ((0, .84), (.1, .82), (.12, .72), (.36, .62), (.4, .54), (0, .54))], w, loc)
    ball(.1 * s, g, L(0, .9)); tube([L(.65, -.15), L(1.0, 0), L(1.05, .35), L(1.25, .55)], .11 * s, b); tube([L(-.6, .32), L(-1.05, .45), L(-1.15, 0), L(-.72, -.25)], .07 * s, b)
    for z, r in ((-.45, .665), (.38, .665)): tube([L(r * math.cos(t * math.pi / 24), z, r * math.sin(t * math.pi / 24)) for t in range(48)], .035 * s, g, cyclic=True)
    for a in (-90, -45, -135): t = math.radians(a); star(.24 * s, .05 * s, w, L(.79 * math.cos(t), -.03, .79 * math.sin(t)), (90, 0, a + 90), .45, .012 * s)
def piyola(loc, s=1): lathe([(a * s, z * s) for a, z in ((0, 0), (.25, 0), (.27, .08), (.5, .35), (.56, .62), (.52, .62), (.45, .36), (.2, .12), (0, .1))], mat((.02, .07, .45), .12, coat=1), loc); lathe([(0, .5 * s), (.5 * s, .5 * s)], mat((.35, .12, .01), .05, coat=1), loc)
def dasturxan0(): non(); kadr(2.3, 0, 7)
def dasturxan1():
    b = mat((.72, .36, .10), .45, coat=.35, bump=10); d = mat((.35, .13, .03), .7)
    for q in range(3): lathe([(0, .02), (.8, .02), (.98, .10), (1.05, 0), (.95, -.12), (0, -.14)], b, (0, 0, q * .2 - .2), (0, 0, q * 7), wave=.025, waves=16)
    for r, n in ((.18, 6), (.42, 12), (.64, 18)):
        for i in range(n): a = i * 2 * math.pi / n; ball(.035, d, (r * math.cos(a), r * math.sin(a), .225))
    kadr(2.4, 0, 7)
def osh(loc=(0, 0, 0), s=1):
    lathe([(a * s, z * s) for a, z in ((0, -.18), (.5, -.18), (1.0, .02), (1.18, .06), (1.18, .11), (.95, .08), (0, .06))], mat((.02, .10, .55), .12, coat=1), loc); tube([(loc[0] + 1.12 * s * math.cos(t * math.pi / 24), loc[1] + 1.12 * s * math.sin(t * math.pi / 24), loc[2] + .115 * s) for t in range(48)], .025 * s, mat(WHITE), cyclic=True)
    ball(.82 * s, mat((.85, .48, .10), .55, bump=40), (loc[0], loc[1], loc[2] + .05 * s), (1, 1, .5)); random.seed(2); H = lambda r: .42 * math.sqrt(max(0, 1 - (r / .84) ** 2)) + .05
    R, K, M = mat((.95, .66, .26), .5), mat((.95, .22, .01), .4), mat((.22, .06, .02), .5, bump=20)
    def don(m, q, n, lo, hi):
        for _ in range(n): a, r = random.uniform(0, 6.28), random.uniform(lo, hi); ball(.05 * s, m, (loc[0] + r * s * math.cos(a), loc[1] + r * s * math.sin(a), loc[2] + H(r) * s), q, (0, random.uniform(-20, 20), random.uniform(0, 180)))
    don(R, (1.1, .4, .4), 230, 0, .8); don(K, (2.2, .45, .45), 60, .1, .75)
    for x, y in ((-.18, -.1), (.16, .05), (0, .25), (.05, -.28)): box((.26 * s, .22 * s, .2 * s), M, (loc[0] + x * s, loc[1] + y * s, loc[2] + .5 * s), (10, 8, x * 200), .06 * s)
def dasturxan2(): osh(); kadr(2.6, .1, 6)
def dasturxan3():
    cyl(1.55, .12, mat((.4, .02, .05), .6), (0, 0, -.55), bevel=.05); tube([(1.52 * math.cos(a * math.pi / 24), 1.52 * math.sin(a * math.pi / 24), -.49) for a in range(48)], .05, mat(GOLD, .2, 1), cyclic=True)
    non((-.72, -.55, -.36), .62); choynak((.3, .5, .12), .8); piyola((.68, -.75, -.48), .5)
    for x, y, c in ((-.8, .55, RED), (-1.1, .3, GREEN), (-.55, .35, RED), (-.85, .3, GOLD)): ball(.24, mat(c, .15, coat=.8), (x, y, -.28))
    kadr(3.35, -.1, 6.5)
def yog(c=(.42, .15, .04)): return mat(c, .3, coat=.9, wood=True)
def nay(x=0, a=38, l=2.7):
    m = mat((.75, .45, .16), .35, wood=True); d = Vector((math.sin(math.radians(a)), 0, math.cos(math.radians(a)))); n = Vector((0, -1, 0)); cyl(.17, l, m, (x, 0, 0), (0, a, 0), .04)
    for t in (-.85, -.6, -.35, -.1, .15, .4): p = d * (l / 2.7 * t * 1.1) + n * .15; ball(.065, mat((.02, .01, .01), .8, coat=0), (x + p.x, p.y, p.z), (1, .5, 1))
    for t in (-1.2, -1.0, .75, 1.2): p = d * (l / 2.7 * t); cyl(.185, .07, mat(RED if t in (-1.0, .75) else GOLD, .3), (x + p.x, p.y, p.z), (0, a, 0), .02)
def dutor(x=0, a=28, rubob=False, z=0, s=1):
    e = bpy.data.objects.new('e', None); C = bpy.context.scene.collection; C.objects.link(e); old_ = set(C.objects); w = mat((.8, .5, .2), .3, coat=.8, wood=True)
    if rubob: ball(.52, mat(CREAM, .45), (0, 0, -.95), (1, .5, 1)); ball(.3, yog(), (0, .02, -.3), (.95, .5, .9)); tube([(-.24, 0, -.25), (-.5, -.05, .02), (-.42, -.1, -.28)], .05, yog()); tube([(.24, 0, -.25), (.5, -.05, .02), (.42, -.1, -.28)], .05, yog()); cyl(.545, .12, yog(), (0, .06, -.95), (90, 0, 0), .04)
    else: ball(.55, w, (0, .02, -.75), (.88, .42, 1.25)); ball(.1, mat(DARK), (0, -.24, -.7), (1, .15, 1))
    box((.13, .12, 2.0), yog((.2, .06, .02)), (0, -.08, .62), bevel=.03); box((.2, .16, .36), yog(), (0, -.05, 1.72), (-8, 0, 0), .05)
    for i in range(6): box((.14, .02, .03), mat(GOLD, .2, 1), (0, -.15, .05 + i * .25), bevel=.005)
    for q in (-1, 1): tube([(q * .035, -.17, 1.6), (q * .035, -.2, .4), (q * .035, -.33, -1.0)], .009, mat(WHITE, .2, .8)); cyl(.045, .24, mat(GOLD, .2, 1), (q * .17, -.05, 1.7), (0, 90, 0), .02)
    for o in set(C.objects) - old_: o.parent = e
    e.rotation_euler = (0, math.radians(a), 0); e.location = (x, 0, z); e.scale = (s, s, s)
def cholgu0(): nay(); kadr(2.35, 0, .8)
def cholgu1(): dutor(-.22, 32, z=-.3); kadr(3.1, 0, .8)
def cholgu2(): dutor(-.22, 32, True, z=-.18); kadr(3.1, 0, .8)
def cholgu3():
    dutor(-.45, -14, z=.05, s=.92); dutor(.5, 16, True, z=.05, s=.92); cyl(.62, .2, yog(), (0, -.6, -.72), (80, 0, 0), .05); cyl(.56, .02, mat(CREAM, .5), (0, -.71, -.70), (80, 0, 0), .005)
    for k in range(8): a = k * math.pi / 4; ball(.05, mat(GOLD, .2, 1), (.6 * math.cos(a), -.72, -.70 + .6 * math.sin(a)))
    kadr(3.5, .3, .8)

O = {"orqa": (170, 200), "old": (170, 200)}
if __name__ == "__main__":
    s, out = int(sys.argv[1]), sys.argv[2]
    for n in sys.argv[3:]:
        w, h = O.get(n, (192, 192)); new(w, h, s, True); nur(); globals()[n](); save(f"{out}/{n}.png")
