# Qishki bezaklar: Qorbobo chanasi va bug'ular (4 kadr), archa, sovg'alar, guirlanda, sahifa osti manzarasi
# Ishlatish: python qish.py <sifat> <papka> [nom ...]
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from asos import *
import asos
FUR = (.92, .94, .98); SUIT = (.72, .012, .02); SKIN = (.95, .52, .33); DEER = (.34, .13, .045); HORN = (.62, .38, .17); PINE = (.012, .16, .055)
def fur(): return mat(FUR, .8, coat=0, bump=60)
def gold(): return mat(GOLD, .22, 1)
def nur(): studio(False); area((0, -7, 5), (7, 5), 330); bpy.context.scene.view_settings.exposure = .15
def kadr(w, z=0, h=1.2, x=0): camera((x, -14, z + h), (x, 0, z), ortho=w)
def guruh(fn, loc=(0, 0, 0), s=1, rot=(0, 0, 0)):
    C = bpy.context.scene.collection; old = set(C.objects); e = bpy.data.objects.new('e', None); C.objects.link(e); fn()
    for o in set(C.objects) - old:
        if o is not e and o.parent is None: o.parent = e
    e.location = loc; e.scale = (s, s, s); e.rotation_euler = [math.radians(a) for a in rot]; return e
def oyoq(x, y, a, b, m, up=.5, lo=.5, z=0):
    """Ikki bo'g'imli oyoq: a son burchagi, b tizza burchagi"""
    A, B = math.radians(a), math.radians(a + b); k = (x + up * math.sin(A), y, z - up * math.cos(A)); f = (k[0] + lo * math.sin(B), y, k[2] - lo * math.cos(B))
    tube([(x, y, z + .1), ((x + k[0]) / 2, y, (z + k[2]) / 2), k], .1, m); ball(.095, m, k); tube([k, ((k[0] + f[0]) / 2, y, (k[2] + f[2]) / 2), f], .068, m); ball(.095, mat(DARK, .4), f, (1.15, 1, .8), (0, -(a + b), 0))
def bugu(t, burun=False):
    m, w = mat(DEER, .7, coat=.1, bump=50), mat((.8, .62, .45), .8, coat=0)
    ball(.46, m, (0, 0, 0), (1.55, .82, .88)); ball(.36, m, (.48, 0, .06), (1, .95, 1.05)); ball(.3, w, (.62, 0, -.06), (.8, .85, 1))
    tube([(.5, 0, .1), (.72, 0, .4), (.86, 0, .78)], .19, m); ball(.27, m, (.95, 0, .98), (1.15, .92, .95)); ball(.17, w, (1.22, 0, .88), (1.15, .95, .85))
    ball(.085 if burun else .065, mat((.95, .02, .02), .15, emit=1.6) if burun else mat(DARK, .2), (1.41, 0, .93))
    for q in (-1, 1):
        ball(.062, mat(WHITE, .1), (1.06, q * .19, 1.07), (1, .6, 1.2)); ball(.04, mat(DARK, .05), (1.085, q * .225, 1.07))
        ball(.12, m, (.74, q * .27, 1.13), (.75, 1.3, .5), (q * -20, 0, 0))
        tube([(.84, q * .12, 1.18), (.72, q * .3, 1.48), (.86, q * .42, 1.82)], .036, mat(HORN, .5)); tube([(.75, q * .26, 1.42), (1.02, q * .32, 1.6)], .028, mat(HORN, .5)); tube([(.78, q * .36, 1.62), (.55, q * .4, 1.82)], .026, mat(HORN, .5))
    ball(.13, w, (-.72, 0, .2), (1, .8, 1.1)); tube([(.62 + .05 * math.cos(a), .24 * math.sin(a), .34 + .05 * math.cos(a)) for a in [i * math.pi / 8 for i in range(16)]], .05, mat(RED, .4), cyclic=True); ball(.085, gold(), (.86, 0, .2))
    tube([(-.05, .41 * math.sin(a), .43 * math.cos(a)) for a in [i * math.pi / 10 for i in range(20)]], .045, mat(RED, .4), cyclic=True)
    s = math.sin(t); c = math.cos(t)
    for x, y, f in ((.45, -.2, s), (.5, .2, s * .8 + c * .3)): oyoq(x, y, 38 * f + 14, -48 + 28 * f, m, z=-.22)
    for x, y, f in ((-.42, -.2, -s), (-.38, .2, -s * .8 - c * .3)): oyoq(x, y, 38 * f - 12, -8 - 34 * max(0, f + .3), m, z=-.22)
def quti(col, tas, s=1):
    box((1, 1, .82), mat(col, .25, coat=.8), (0, 0, .41), bevel=.05); box((1.1, 1.1, .2), mat(col, .22, coat=.8), (0, 0, .86), bevel=.05); t = mat(tas, .25, .5 if tas == GOLD else 0, coat=.8)
    box((.2, 1.13, .99), t, (0, 0, .49), bevel=.02); box((1.13, .2, .99), t, (0, 0, .49), bevel=.02); ball(.12, t, (0, 0, 1.04))
    for q in (-1, 1): put_loop(q, t)
def put_loop(q, t):
    tube([(0, 0, 1.02), (q * .22, -.03, 1.38), (q * .5, -.06, 1.36), (q * .46, -.05, 1.1), (0, 0, 1.02)], .055, t); tube([(0, -.02, 1.02), (q * .16, -.3, 1.0), (q * .3, -.5, .99)], .045, t)
def qorbobo():
    S, F, sk = mat(SUIT, .7, coat=0, bump=40), fur(), mat(SKIN, .5)
    ball(.62, S, (0, 0, .5), (1, .92, 1.1)); tube([(.62 * math.cos(a), .58 * math.sin(a), .36) for a in [i * math.pi / 12 for i in range(24)]], .075, mat(DARK, .3), cyclic=True); box((.06, .22, .2), gold(), (.62, -.1, .36), bevel=.03)
    ball(.36, sk, (.1, 0, 1.33)); ball(.34, F, (.22, 0, 1.12), (.95, 1.02, 1.05)); ball(.2, F, (.34, 0, .9), (.8, 1.1, 1.3)); ball(.075, mat((.95, .3, .2), .4), (.47, 0, 1.36))
    for q in (-1, 1):
        ball(.13, F, (.42, q * .11, 1.25), (.7, 1.2, .55), (q * 18, 0, 0)); ball(.045, mat(DARK, .05), (.40, q * .14, 1.44)); ball(.07, F, (.38, q * .15, 1.55), (.5, 1.2, .5)); ball(.07, mat((.95, .25, .2), .6), (.36, q * .24, 1.33), (.5, 1, 1))
    ball(.36, F, (.02, 0, 1.54), (1.05, 1.05, .33)); lathe([(.33, 0), (.31, .14), (.23, .36), (.12, .52), (0, .6)], S, (0, 0, 1.58), (0, -24, 0)); tube([(-.18, 0, 2.02), (-.36, 0, 2.06), (-.52, 0, 1.9)], .085, S); ball(.13, F, (-.56, 0, 1.8))
    tube([(.1, -.5, .85), (.42, -.62, .72), (.72, -.4, .82)], .15, S); ball(.15, F, (.68, -.42, .81), (.7, 1, 1)); ball(.14, mat((.02, .22, .08), .7), (.84, -.38, .85))
    tube([(.05, .45, .9), (.35, .62, 1.2), (.6, .62, 1.58)], .15, S); ball(.155, F, (.58, .62, 1.53), (1, 1, .7)); ball(.15, mat((.02, .22, .08), .7), (.66, .62, 1.72), (.9, .7, 1.15))
def chana():
    r, g = mat((.62, .01, .03), .16, coat=1), gold()
    P = [(-1.25, .1), (-1.42, .9), (-1.3, 1.25), (-1.1, 1.05), (-.95, .62), (-.3, .4), (.55, .42), (.95, .72), (1.28, .98), (1.32, .6), (1.05, .1), (.7, -.12), (-.9, -.12)]
    for y in (-.62, .62): poly(P, .09, r, (0, y, 0), bevel=.03); tube([(x, y - .02 * (1 if y < 0 else -1), z) for x, z in P[:9]], .055, g)
    box((2.2, 1.2, .12), r, (0, 0, 0)); box((.12, 1.2, .95), r, (-1.22, 0, .6), (0, -8, 0)); box((.12, 1.2, .75), r, (1.12, 0, .5), (0, 22, 0))
    for y in (-.6, .6):
        tube([(-1.5, y, -.5), (-.6, y, -.55), (.6, y, -.55), (1.35, y, -.45), (1.72, y, -.05), (1.52, y, .22), (1.4, y, .02)], .06, g)
        for x in (-.75, .1, .8): tube([(x, y, -.1), (x + .06, y, -.54)], .045, g)
    for x, z in ((-.75, .28), (-.1, .14), (.55, .15)):
        for k in range(3): cyl(.018, .24, mat(WHITE, .4, emit=.3), (x, -.685, z), (0, 60 * k, 0), .004)
def qop():
    m = mat((.36, .13, .04), .8, coat=0, bump=30); ball(.62, m, (0, 0, .5), (1, .95, .95)); tube([(.42 * math.cos(a), .42 * math.sin(a), 1.0) for a in [i * math.pi / 10 for i in range(20)]], .09, m, cyclic=True)
    guruh(lambda: quti(BLUE, GOLD), (-.22, -.15, .95), .42, (10, -12, 20)); guruh(lambda: quti((.06, .5, .12), RED), (.22, .12, .95), .4, (-8, 14, 50)); guruh(lambda: quti(VIOLET, GOLD), (-.02, .25, 1.1), .38, (0, 6, 10)); ball(.13, mat(RED, .15, coat=1), (.1, -.36, 1.1))
def poyezd(k):
    nur(); area((3, -6, -3), (6, 3), 260, (.6, .75, 1)); t = k * math.pi / 2
    guruh(lambda: (chana(), guruh(qorbobo, (.12, 0, .1), 1.02), guruh(qop, (-.72, 0, .12), .92)), (-2.6, 0, .12), 1, (0, 4, 0))
    for x, y, p in ((.62, .42, .9), (1.05, -.42, 0), (3.0, .42, 2.3), (3.45, -.42, 1.4)): guruh(lambda: bugu(t + p, x > 3.2), (x, y, .35 + .09 * math.sin(t + p)), .86, (0, -5, 0))
    R = mat((.5, .24, .06), .5)
    for y, a, b in ((-.78, 1.0, 3.4), (.05, .6, 2.95)): tube([(-1.72, y * .5, 1.02), (-.6, y, .55), (a, y, .5), ((a + b) / 2, y, .38), (b, y, .52)], .026, R)
    kadr(9.7, .72, 1.6, .22)
def uchish0(): poyezd(0)
def uchish1(): poyezd(1)
def uchish2(): poyezd(2)
def uchish3(): poyezd(3)
def daraxt(bezak=True, seed=1):
    random.seed(seed); cyl(.2, .7, mat(WOOD, .7, coat=0, wood=True), (0, 0, .3)); G = [mat(c, .75, coat=.05) for c in (PINE, (.02, .23, .07), (.01, .12, .05))]; sn = mat((.9, .95, 1), .7, coat=0)
    for i in range(8):
        r = 1.35 * (1 - i / 8.6); z = .75 + i * .36; n = int(9 + r * 17)
        for j in range(n):
            a = 2 * math.pi * (j + .5 * (i % 2)) / n + random.uniform(-.06, .06); l = r * random.uniform(.88, 1.08); c, s = math.cos(a), math.sin(a)
            tube([(0, 0, z + .28), (c * l * .5, s * l * .5, z + .14), (c * l, s * l, z - .1)], .085, random.choice(G)).data.bevel_depth = .085
            for e in (-.24, .24): c2, s2 = math.cos(a + e), math.sin(a + e); tube([(c * l * .45, s * l * .45, z + .13), (c2 * l * .86, s2 * l * .86, z - .1)], .055, random.choice(G))
            if random.random() < .3: ball(.1, sn, (c * l * .86, s * l * .86, z + .02), (1.3, 1.3, .5))
    lathe([(.0, 3.75), (.12, 3.55), (.3, 3.2), (0, 3.2)], G[0])
    if bezak:
        C = [(.85, .02, .03), GOLD, (.03, .2, .85), (.6, .05, .6), (.9, .92, 1)]
        for i in range(34): f = i / 34; z = .72 + f * 2.7; r = 1.42 * (1 - (z - .75) / 3.1) + .06; a = i * 2.4; ball(.115 - .035 * f, mat(C[i % 5], .1, .35, coat=1), (r * math.cos(a), r * math.sin(a), z - .1))
        tube([((1.4 * (1 - i / 128) + .05) * math.cos(i * .33), (1.4 * (1 - i / 128) + .05) * math.sin(i * .33), .72 + i / 120 * 2.75) for i in range(120)], .022, gold())
        for i in range(60): z = .72 + i / 60 * 2.75; r = 1.4 * (1 - i / 64) + .1; a = i * .67; ball(.05, mat([(1, .7, .2), (1, .2, .15), (.3, .8, 1), (.4, 1, .4)][i % 4], .3, emit=5), (r * math.cos(a), r * math.sin(a), z))
        star(.36, .12, mat(GOLD, .2, .6, emit=.9), (0, 0, 3.98))
def archa():
    nur(); daraxt()
    for x, y, c, t, s, a in ((-.95, -.9, RED, GOLD, .6, 18), (.95, -.95, BLUE, WHITE, .52, -20), (.12, -1.35, (.05, .5, .12), RED, .45, 8)): guruh(lambda: quti(c, t), (x, y, -.05), s, (0, 0, a))
    kadr(4.75, 2.05, 2.6)
def sovga0(): nur(); guruh(lambda: quti(RED, GOLD), rot=(0, 0, 26)); kadr(1.95, .68, 4.2)
def sovga1(): nur(); guruh(lambda: quti(BLUE, WHITE), rot=(0, 0, 26)); kadr(1.95, .68, 4.2)
def sovga2(): nur(); guruh(lambda: quti((.04, .45, .1), RED), rot=(0, 0, 26)); kadr(1.95, .68, 4.2)
def qorodam():
    w = mat((.88, .93, 1), .6, coat=.1, bump=25); ball(.75, w, (0, 0, .62)); ball(.55, w, (0, 0, 1.6)); ball(.42, w, (0, 0, 2.4)); D = mat(DARK, .4)
    lathe([(0, 0), (.09, 0), (0, .5)], mat(ORANGE, .5), (0, -.38, 2.38), (90, 0, 0))
    for x in (-.15, .15): ball(.05, D, (x, -.38, 2.52))
    for i in range(5): a = -.5 + i * .25; ball(.032, D, (.24 * math.sin(a), -.385, 2.28 - .06 * math.cos(a * 2)))
    for z in (1.4, 1.65, 1.88): ball(.055, D, (0, -.54 + abs(z - 1.6) * .1, z))
    tube([(.44 * math.cos(a), .44 * math.sin(a), 2.05) for a in [i * math.pi / 10 for i in range(20)]], .1, mat(RED, .7), cyclic=True); box((.2, .1, .62), mat(RED, .7), (.24, -.5, 1.74), (-8, 8, 0), .04)
    cyl(.46, .06, D, (0, 0, 2.72)); cyl(.31, .45, D, (0, 0, 2.95)); cyl(.32, .1, mat(RED, .4), (0, 0, 2.8))
    for q in (-1, 1): tube([(q * .5, 0, 1.7), (q * .85, -.05, 1.95), (q * 1.1, -.1, 2.2)], .035, mat(WOOD, .8)); tube([(q * .9, -.05, 2.0), (q * 1.12, -.1, 1.98)], .025, mat(WOOD, .8))
def qorbola(): nur(); qorodam(); kadr(3.4, 1.6, 2)
def konfet():
    nur(); m, w = mat(RED, .15, coat=1), mat(WHITE, .15, coat=1); P = [(-.45, 0, .55), (-.45, 0, 1.0), (-.1, 0, 1.4), (.35, 0, 1.25), (.42, 0, .8)] ; n = 60
    pts = [(-.4 + .42 * (1 - math.cos(math.pi * t)) if t > 0 else -.4, 0, 1.0 + .42 * math.sin(math.pi * t) if t > 0 else 1.0 + t * 2.2) for t in [-1 + i * 2 / 150 for i in range(151)]]
    for i in range(150): tube([pts[i], pts[i + 1]], .155, m if (i // 9) % 2 else w)
    kadr(3, .2, 1)
def mandarin():
    nur(); m = mat((1, .24, .005), .35, bump=70); L = mat((.03, .35, .05), .4)
    for p in ((-.5, 0, .45), (.5, .05, .45), (0, -.45, .45), (0, 0, 1.12)): ball(.5, m, p, (1, 1, .88)); ball(.05, mat(WOOD), (p[0], p[1], p[2] + .44)); ball(.2, L, (p[0] + .16, p[1], p[2] + .47), (1.1, .5, .15), (0, -15, 20))
    kadr(2.25, .75, 5)
def guirlanda(lit):
    """Bir davri 6 birlik, chap va o'ng cheti ulanadi"""
    nur(); random.seed(5); G = [mat(c, .75, coat=.05) for c in (PINE, (.02, .24, .07), (.01, .12, .05))]; Z = lambda x: .42 * math.cos(2 * math.pi * x / 3) ; sn = mat((.9, .95, 1), .7, coat=0)
    for i in range(420):
        x = random.uniform(0, 6); a = random.uniform(0, 6.28); l = random.uniform(.24, .38); q = random.choice((-1, 1)); m = random.choice(G)
        for d in (-6, 0, 6):
            if -3.6 < x + d - 3 < 3.6: tube([(x + d - 3, 0, Z(x)), (x + d - 3 + q * l * .7, l * math.cos(a), Z(x) + l * math.sin(a))], .035, m)
    for i in range(18):
        x = i / 3 + .16; c = [RED, GOLD, (.05, .25, 1), (.05, .75, .15)][i % 4 if i < 16 else (i + 1) % 4]; on = i % 2 == lit
        for d in (-6, 0, 6):
            if -3.4 < x + d - 3 < 3.4: X = x + d - 3; z = Z(x) - .36; cyl(.045, .1, mat(DARK), (X, -.25, z + .1)); ball(.095, mat(c, .15, emit=7 if on else .25, coat=1), (X, -.25, z - .03), (1, 1, 1.35))
    for i in range(4):
        x = i * 1.5 + .75
        for d in (-6, 0, 6):
            if -3.6 < x + d - 3 < 3.6: ball(.21, mat((RED, GOLD)[i % 2], .1, .4, coat=1), (x + d - 3, -.3, Z(x) - .42)); cyl(.06, .08, gold(), (x + d - 3, -.3, Z(x) - .2))
    kadr(6, -.19, 0)
def gir0(): guirlanda(0)
def gir1(): guirlanda(1)
def manzara():
    nur(); S = mat((.8, .89, 1), .7, coat=0, bump=12); ball(1, S, (0, 1.2, -1.25), (7.5, 2.6, 1.5)); ball(1, S, (-3.6, .3, -1.35), (3.6, 2, 1.45)); ball(1, S, (3.7, .4, -1.3), (3.5, 2, 1.35))
    guruh(lambda: daraxt(), (0, 1.0, .1), .92); guruh(lambda: daraxt(False, 2), (-2.4, 1.2, 0), .66); guruh(lambda: daraxt(False, 3), (2.5, 1.4, 0), .72); guruh(lambda: daraxt(False, 4), (-4.1, 1.3, -.2), .5); guruh(lambda: daraxt(False, 5), (4.3, 1.3, -.2), .52)
    guruh(qorodam, (-1.55, -.5, -.02), .52); guruh(lambda: quti(RED, GOLD), (.55, -.75, -.12), .42, (0, 0, 20)); guruh(lambda: quti(BLUE, WHITE), (1.12, -.6, -.1), .34, (0, 0, -18)); guruh(lambda: quti((.04, .45, .1), RED), (.05, -.95, -.14), .3, (0, 0, 10))
    kadr(10.2, 1.75, 2)
O = dict(archa=(420, 460), gir0=(720, 190), gir1=(720, 190), manzara=(1100, 520), **{f"uchish{i}": (880, 330) for i in range(4)})
if __name__ == "__main__":
    s, out = int(sys.argv[1]), sys.argv[2]
    for n in sys.argv[3:]: new(*O.get(n, (200, 200)), s, True); globals()[n](); save(f"{out}/{n}.png")
