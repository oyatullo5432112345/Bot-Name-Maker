# "Maktab olami" binolari, 3 bosqich: 1 (0-3 daraja), 2 (4-6), 3 (7-10). Ishlatish: python binolar.py <sifat> <papka> [ingliz1 ...]
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from asos import *

def oyna(x, y, z, w=.34, h=.5):
    box((w + .12, .08, h + .12), mat(CREAM, .5), (x, y, z), bevel=.03); box((w, .09, h), mat((1, .62, .22), .3, emit=2.2), (x, y - .02, z), bevel=.02)
    box((.035, .1, h), mat(CREAM, .5), (x, y - .035, z), bevel=.005); snow((w + .2, .2, .1), (x, y - .06, z - h / 2 - .06))
def eshik(y, c, z=0, w=.62, h=1.0):
    box((w + .18, .1, h + .12), mat(CREAM, .5), (0, y, z + h / 2), bevel=.04); box((w, .12, h), mat(c, .4, wood=True), (0, y - .03, z + h / 2), bevel=.03); ball(.045, mat(GOLD, .2, 1), (w * .32, y - .12, z + h * .48))
def gumbaz(r, loc, oltin):
    m = mat((.0, .33, .42), .16, coat=1); g = mat(GOLD, .18, 1); x, y, z = loc
    cyl(r * 1.02, .32, mat(CREAM, .5), (x, y, z + .12), bevel=.04)
    o = lathe([(0, 1.32 * r), (.12 * r, 1.22 * r), (.55 * r, .98 * r), (.93 * r, .58 * r), (1.0 * r, .25 * r), (.93 * r, 0), (0, 0)], g if oltin == 2 else m, (x, y, z + .26), wave=.03, waves=16)
    tube([(x + r * .96 * math.cos(t * math.pi / 24), y + r * .96 * math.sin(t * math.pi / 24), z + .3) for t in range(48)], .05, g, cyclic=True)
    cyl(.03, .45, g, (x, y, z + .26 + 1.5 * r)); ball(.09, g, (x, y, z + .26 + 1.38 * r)); ball(.06, g, (x, y, z + .26 + 1.38 * r + .22))
    snow((r * .9, r * .8, .16), (x - .1 * r, y - .12, z + .22 + 1.2 * r), (0, -12, 0))
def uy(c, bos, eshik_c, w=2.5, h=1.7, d=1.7):
    """Umumiy bino: qor ustida, devor, tom, bosqichga qarab qavat, gumbaz va oltin"""
    h += (bos - 1) * .55; g = mat(GOLD, .18, 1); dv = mat(c, .55, coat=.15, bump=9)
    snow((4.0, 2.9, .34), (0, -.1, -.1)); box((w + .3, d + .3, .22), mat((.3, .28, .42), .7), (0, 0, .12), bevel=.05); box((w, d, h), dv, (0, 0, .2 + h / 2), bevel=.07)
    f = -d / 2
    for x in (-w / 2 + .04, w / 2 - .04): box((.2, .2, h), g if bos == 3 else mat(CREAM, .5), (x, f, .2 + h / 2), bevel=.04)
    eshik(f - .03, eshik_c, .2)
    for q in range(bos + 1):
        z = .2 + .95 + q * .72
        if z + .3 < .2 + h:
            for x in (-.82, .82) if q == 0 else (-.82, 0, .82): oyna(x, f - .02, z, h=.42)
    top = .2 + h; box((w + .3, d + .3, .16), g if bos == 3 else mat(CREAM, .5), (0, 0, top + .05), bevel=.05); snow((w + .42, d + .4, .24), (0, 0, top + .18))
    for i, x in enumerate((-1.25, -.95, -.5, .3, .72, 1.2)): cyl(.0, .26 + (i * 37 % 5) * .05, mat((.75, .9, 1), .05, trans=.6), (x, f - .16, top - .08), bevel=0, r2=.05)
    return top + .22, f
def archa(x, y, s=.7):
    for i in range(3): cyl(.42 * s * (1 - i * .24), .6 * s, mat((.01, .16, .08), .7), (x, y, (.45 + i * .36) * s), bevel=.03, r2=.02); snow((.4 * s * (1 - i * .24), .4 * s * (1 - i * .24), .1), (x, y - .05, (.62 + i * .36) * s))
def bayroq(x, y, z, c):
    cyl(.03, .9, mat(GOLD, .2, 1), (x, y, z + .45)); poly([(0, 0), (.55, -.08), (.42, -.2), (.55, -.34), (0, -.4)], .05, mat(c), (x + .02, y, z + .88), bevel=.015)

def ingliz(b):
    t, f = uy((.035, .10, .52), b, RED); w = mat((.75, .55, .3), .5, bump=9); z = t - .1; H = .95 + .15 * b
    if b > 1: gumbaz(.42, (-.85, .1, t - .05), 1); gumbaz(.42, (.85, .1, t - .05), 1)
    box((.8, .8, H), w, (0, 0, z + H / 2), bevel=.05); cyl(.33, .08, mat(WHITE, .3), (0, -.42, z + H * .58), (90, 0, 0), .02); tube([(.33 * math.cos(a * math.pi / 24), -.46, z + H * .58 + .33 * math.sin(a * math.pi / 24)) for a in range(48)], .035, mat(GOLD, .2, 1), cyclic=True)
    box((.035, .03, .24), mat(DARK), (0, -.475, z + H * .58 + .1), bevel=.005); box((.17, .03, .035), mat(DARK), (.07, -.475, z + H * .58), bevel=.005)
    cyl(.62, .75, mat(GOLD, .18, 1) if b == 3 else mat((.03, .06, .22), .4), (0, 0, z + H + .37), (0, 0, 45), .02, .03, 4); snow((.92, .92, .16), (0, 0, z + H + .05)); ball(.07, mat(GOLD, .2, 1), (0, 0, z + H + .8))
    for x, c, k in ((-1.45, "A", RED), (-1.0, "B", GOLD), (1.3, "C", TEAL)): box((.4, .4, .4), mat(k), (x, -1.25, .27), (0, 0, x * 12), .06); text(c, .32, mat(WHITE), (x + .02, -1.46, .27), (90, 0, x * 12), .012, .006)
def matematika(b):
    t, f = uy((.50, .05, .04), b, BLUE)
    if b > 1: gumbaz(.72, (0, .1, t - .1), 1 if b == 2 else 2); text("+", .8, mat(GOLD, .2, .8), (-1.0, -.4, t + .3), depth=.1, bevel=.04); text("×", .8, mat(GOLD, .2, .8), (1.0, -.4, t + .3), depth=.1, bevel=.04)
    else: text("+", .95, mat(GOLD, .2, .6), (-.8, -.3, t + .35), depth=.1, bevel=.04); text("π", 1.2, mat(VIOLET, .3), (0, -.3, t + .42), depth=.1, bevel=.04); text("×", .95, mat(GOLD, .2, .6), (.8, -.3, t + .35), depth=.1, bevel=.04)
    for x, c, k in ((-1.4, "1", BLUE), (-.98, "2", GREEN), (1.3, "3", ORANGE)): box((.4, .4, .4), mat(k), (x, -1.25, .27), (0, 0, x * 12), .06); text(c, .32, mat(WHITE), (x + .02, -1.46, .27), (90, 0, x * 12), .012, .006)
def milliy_kiyim(b):
    t, f = uy((.48, .04, .20), b, (.3, .1, .04)); z = 1.5
    for i in range(9): box((.27, .75, .06), mat([CREAM, RED, GOLD][i % 3], .5), (-1.08 + i * .27, f - .32, z), (24, 0, 0), .02); cyl(.135, .06, mat([CREAM, RED, GOLD][i % 3], .5), (-1.08 + i * .27, f - .655, z - .17), (114, 0, 0), .01)
    snow((2.3, .3, .1), (0, f - .1, z + .14))
    if b > 1: gumbaz(.6, (0, .15, t - .1), 1 if b == 2 else 2)
    else:
        lathe([(0, .5), (.35, .49), (.68, .38), (.86, .1), (.92, -.3), (0, -.3)], mat((.015, .02, .05), .6), (0, 0, t + .28), wave=.02, waves=4); w = mat(CREAM, .5); star(.2, .05, w, (0, -.88, t + .25), (80, 0, 0), .4, .01)
        for a in range(-170, 0, 14): ball(.05, w, (.92 * math.cos(math.radians(a)), .92 * math.sin(math.radians(a)), t + .06))
    for x, c in ((-1.35, (.62, .02, .1)), (1.35, (.02, .12, .5))): poly([(-.1, .42), (.1, .42), (.36, .15), (.27, .05), (.18, .12), (.28, -.4), (-.28, -.4), (-.18, .12), (-.27, .05), (-.36, .15)], .14, mat(c, .3, coat=.7), (x, -1.2, .7), bevel=.04); star(.1, .03, mat(GOLD, .2, .8), (x, -1.29, .72), bevel=.01); cyl(.03, .4, mat(GOLD, .2, 1), (x, -1.2, .2)); cyl(.18, .06, mat(GOLD, .2, 1), (x, -1.2, .1))
def qahramon(b):
    t, f = uy((.03, .33, .16), b, VIOLET, 2.0); g = mat(GOLD, .18, 1); H = 1.7 + b * .5
    for x in (-1.2, 1.2):
        cyl(.42, H, mat((.04, .26, .16), .55, bump=9), (x, -.35, .1 + H / 2), bevel=.04); oyna(x, -.78, H * .62, .2, .36); cyl(.5, .14, g if b == 3 else mat(CREAM, .5), (x, -.35, .1 + H), bevel=.04)
        cyl(.52, .8, g if b == 3 else mat((.22, .05, .55), .35), (x, -.35, .55 + H), bevel=.02, r2=.02); bayroq(x, -.35, .9 + H, RED)
    if b > 1: gumbaz(.55, (0, .1, t - .1), 1)
    poly([(0, .52), (.45, .36), (.42, -.1), (0, -.55), (-.42, -.1), (-.45, .36)], .16, g, (0, f - .15, t - .28), bevel=.05); poly([(0, .42), (.36, .29), (.33, -.08), (0, -.44), (-.33, -.08), (-.36, .29)], .1, mat(RED, .25), (0, f - .24, t - .28), bevel=.03); star(.24, .1, mat(WHITE, .3), (0, f - .3, t - .26), bevel=.02)

def maktab(b):
    t, f = uy((.80, .42, .06), b, (.03, .2, .6)); box((1.7, .12, .36), mat((.03, .15, .5)), (0, f - .1, t - .42), bevel=.05); text("MAKTAB", .27, mat(WHITE, .3), (0, f - .17, t - .42), depth=.015, bevel=.006)
    for x in (-.88, .88) if b > 1 else ():  # yon minoralar o'rniga pastak tom va oltin yulduz
        poly([(-.42, 0), (.42, 0), (0, .36)], .75, mat((.45, .05, .04)), (x, .1, t + .02), bevel=.03); snow((.5, .8, .1), (x - .2, .05, t + .24), (0, -40, 0)); snow((.5, .8, .1), (x + .2, .05, t + .24), (0, 40, 0))
        if b == 3: star(.2, .08, mat(GOLD, .2, .8), (x, -.36, t + .12), bevel=.02)
    for x in (-.32, .32): box((.12, .5, .8), mat(CREAM, .5), (x, .1, t + .3), bevel=.03)
    poly([(-.62, 0), (.62, 0), (0, .5)], .75, mat((.45, .05, .04)), (0, .1, t + .68), bevel=.03); snow((.75, .8, .12), (-.3, .05, t + 1.0), (0, -38, 0)); snow((.75, .8, .12), (.3, .05, t + 1.0), (0, 38, 0))
    lathe([(0, .3), (.08, .29), (.15, .15), (.17, 0), (.24, -.08), (0, -.08)], mat(GOLD, .18, 1), (0, -.05, t + .3)); ball(.05, mat(GOLD, .18, 1), (0, -.05, t + .19)); cyl(.025, .9, mat(GOLD, .2, 1), (0, .1, t + 1.5))
    for i, c in enumerate(((.0, .35, .75), WHITE, (.0, .45, .12))): box((.6, .03, .13), mat(c), (.31, .1, t + 1.86 - i * .13), bevel=.01)
def kutubxona(b):
    t, f = uy((.30, .12, .05), b, (.02, .3, .25)); cs = [RED, BLUE, GOLD, GREEN, VIOLET]
    box((1.95, .12, .32), mat((.02, .22, .2)), (0, f - .1, t - .4), bevel=.05); text("KUTUBXONA", .23, mat(GOLD, .25, .6), (0, f - .17, t - .4), depth=.015, bevel=.006)
    def kitob(x, y, z, w, d, h, c, r=0):
        box((w, d, h), mat(c, .35), (x, y, z), (0, 0, r), .03); q = math.radians(r); box((w - .06, d, h - .07), mat(CREAM, .8, coat=0), (x + .04 * math.cos(q) + .03 * math.sin(q), y - .03 * math.cos(q) + .04 * math.sin(q), z), (0, 0, r), .01)
    for i in range(3): kitob(0, 0, t + .16 + i * .27, 1.5 - i * .14, 1.0, .25, cs[i], i * 7 - 6)
    if b > 1: gumbaz(.38, (-1.0, .15, t - .05), 1 if b == 2 else 2); gumbaz(.38, (1.0, .15, t - .05), 1 if b == 2 else 2)
    g = t + .83; box((.62, .06, .8), mat(cs[3], .35), (-.3, -.1, g + .35), (0, 0, 14), .02); box((.62, .06, .8), mat(cs[3], .35), (.3, -.1, g + .35), (0, 0, -14), .02)
    for k in (-1, 1): box((.56, .05, .72), mat(CREAM, .7, coat=0), (k * .29, -.16, g + .36), (0, 0, -k * 14), .02)
    for i in range(4):
        for k in (-1, 1): box((.4, .02, .03), mat(DARK), (k * .29, -.2, g + .56 - i * .13), (0, 0, -k * 14), .003)
    for i in range(3): kitob(-1.3, -1.25, .16 + i * .13, .56, .4, .12, cs[(i + 1) % 5], i * 13)
    for i in range(2): kitob(1.28, -1.25, .16 + i * .13, .56, .4, .12, cs[i + 3], -i * 12)

if __name__ == "__main__":
    s, out = int(sys.argv[1]), sys.argv[2]
    for n in sys.argv[3:]:
        new(340, 340, s, True); studio(False); area((0, -8, 4), (7, 5), 420, (.85, .88, 1)); bpy.context.scene.view_settings.exposure = .2; globals()[n[:-1]](int(n[-1])); archa(-1.75, -.5, .9); archa(1.8, -.45, .75)
        b = int(n[-1]); o = 5.05 + (b - 1) * .5; camera((-2.2, -10, 5.0), (0, 0, o * .40), ortho=o); save(f"{out}/{n}.png")
