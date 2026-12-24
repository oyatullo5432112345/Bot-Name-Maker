# Kirish sahifasi rasmlari: kitobdan o'sib chiqqan maktab (sahna), ryukzak (sumka), doska
# Ishlatish: python kirish.py <sifat> <papka> sahna sumka doska
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from asos import *
IVORY = (.92, .80, .60); SKY = (.02, .28, .75); FIRUZA = (.0, .42, .48)

def gumbaz(r, loc):
    x, y, z = loc
    cyl(r * .92, .22, mat(CREAM, .4), (x, y, z), bevel=.03)
    lathe([(r * 1.0, 0), (r * 1.1, r * .25), (r * 1.06, r * .55), (r * .8, r * .95), (r * .4, r * 1.25), (r * .08, r * 1.45), (0, r * 1.47)], mat(FIRUZA, .18, coat=1), (x, y, z + .1), wave=.025, waves=16)
    ball(.06, mat(GOLD, .18, 1), (x, y, z + r * 1.6)); cyl(.018, .5, mat(GOLD, .2, 1), (x, y, z + r * 1.6 + .2))

def deraza(x, y, z, w=.2, h=.34):
    box((w + .08, .06, h + .08), mat(WHITE, .4), (x, y, z), bevel=.02); box((w, .06, h), mat((1, .62, .22), .3, emit=1.6), (x, y - .025, z), bevel=.01)
    box((.025, .03, h), mat(WHITE, .4), (x, y - .06, z), bevel=.004); box((w, .03, .025), mat(WHITE, .4), (x, y - .06, z + .03), bevel=.004)

def maktab(z):
    for k in (-1, 1):
        box((1.15, 1.0, .95), mat(IVORY, .5), (k * 1.0, .12, z + .47), bevel=.04); box((1.27, 1.14, .1), mat(SKY, .3), (k * 1.0, .12, z + .98), bevel=.03)
        for i in range(3): deraza(k * 1.0 + (i - 1) * .34, -.4, z + .5)
        box((1.15, .1, .1), mat((.35, .1, .04), .5), (k * 1.0, -.4, z + .05), bevel=.02)
    box((1.05, 1.25, 1.5), mat(IVORY, .5), (0, 0, z + .75), bevel=.04); box((1.2, 1.4, .12), mat(SKY, .3), (0, 0, z + 1.53), bevel=.03)
    for k in (-1, 1): box((.12, .12, 1.45), mat(WHITE, .35), (k * .46, -.64, z + .74), bevel=.03)
    box((.46, .08, .72), mat(WHITE, .35), (0, -.63, z + .38), bevel=.03); box((.36, .08, .64), mat((.30, .09, .03), .35), (0, -.67, z + .34), bevel=.02); ball(.025, mat(GOLD, .2, 1), (.1, -.73, z + .34))
    cyl(.2, .06, mat(GOLD, .22, 1), (0, -.64, z + 1.12), (90, 0, 0), .015); cyl(.165, .06, mat(WHITE, .3), (0, -.665, z + 1.12), (90, 0, 0), .01)
    box((.02, .03, .12), mat(DARK), (0, -.71, z + 1.17), bevel=.004); box((.09, .03, .02), mat(DARK), (.035, -.71, z + 1.12), bevel=.004)
    for i in range(3): box((.7 - i * .1, .5 - i * .13, .05), mat(CREAM, .5), (0, -.75, z + .02 + i * .045), bevel=.01)
    gumbaz(.46, (0, 0, z + 1.68)); gumbaz(.22, (-1.0, .12, z + 1.1)); gumbaz(.22, (1.0, .12, z + 1.1))

def daraxt(x, y, z, s):
    cyl(.05 * s, .4 * s, mat((.25, .1, .03), .6), (x, y, z + .2 * s))
    for dx, dz, r in ((0, .62, .3), (-.17, .48, .2), (.17, .5, .21)): ball(r * s, mat((.05, .42, .08), .55, bump=6), (x + dx * s, y, z + dz * s))

def qalpoq(loc, rot, s=1):
    p = bpy.data.objects.new('q', None); bpy.context.scene.collection.objects.link(p); m = mat((.015, .03, .16), .45); g = mat(GOLD, .3, .4); old = set(bpy.context.scene.objects)
    cyl(.36, .3, m, (0, 0, -.16), r2=.33); box((1.1, 1.1, .07), m, (0, 0, .03), (0, 0, 45), .02); ball(.05, g, (0, 0, .08))
    tube([(0, 0, .09), (-.25, -.25, .1), (-.42, -.42, .06), (-.44, -.44, -.25)], .016, g); cyl(.05, .22, g, (-.44, -.44, -.34), r2=.03)
    for o in set(bpy.context.scene.objects) - old: o.parent = p
    p.location = loc; p.rotation_euler = [math.radians(a) for a in rot]; p.scale = (s, s, s)

def kitob(x, y, z, w, d, h, c, r=0):
    q = math.radians(r); box((w, d, h), mat(c, .3), (x, y, z), (0, 0, r), .03)
    box((w - .06, d, h - .07), mat(CREAM, .8, coat=0), (x + .04 * math.cos(q) + .03 * math.sin(q), y - .03 * math.cos(q) + .04 * math.sin(q), z), (0, 0, r), .01)

def globus(x, y, z, s):
    g = mat(GOLD, .2, 1); lathe([(0, .12), (.06, .12), (.09, .06), (.3, .03), (.32, 0), (0, 0)], g, (x, y, z)); cyl(.03, .3, g, (x, y, z + .2)); c = (x, y, z + .3 + s)
    ball(s, mat((.01, .2, .7), .2, coat=1), c); random.seed(5)
    for a, b, r in ((-60, 20, .5), (-95, -15, .42), (-30, 35, .4), (-125, 35, .38), (-55, -30, .3), (-80, 55, .3)):
        A, B = math.radians(a), math.radians(b); n = Vector((math.cos(A) * math.cos(B), math.sin(A) * math.cos(B), math.sin(B)))
        for _ in range(4):
            v = (n + Vector([random.uniform(-.3, .3) for _ in range(3)])).normalized(); o = ball(s * r * .75, mat((.10, .55, .12), .5), Vector(c) + v * s * .97, (1, 1, .09)); o.rotation_euler = v.to_track_quat('Z', 'Y').to_euler()
    tube([(c[0] + (s + .08) * math.sin(math.radians(t)) * .95, c[1], c[2] - (s + .08) * math.cos(math.radians(t))) for t in range(0, 181, 15)], .028, g)

def sahna():
    # Ochiq kitob
    L = 3.0; ust = [(L * i / 24, .16 + .42 * math.sin(math.pi * min(1, (i / 24) ** .55 * .98)) + .12 * (i / 24)) for i in range(25)]
    for k in (-1, 1):
        for j, c in enumerate((WHITE, (.80, .72, .58), WHITE)):
            d = j * .07; poly([(k * x * (1 - j * .012), max(.05 + .01 * j, y - d)) for x, y in ust][::k] + ([(0, .02), ] if k > 0 else [(0, .02)]) , 3.9 - j * .03, mat((.86, .80, .68) if j != 1 else c, .7, coat=0), (0, 0, 0), bevel=.012)
        box((L + .16, 4.2, .1), mat((.02, .10, .5), .3), (k * (L / 2 + .05), 0, .0), bevel=.04)
        for i in range(7): box((1.0 - (i % 3) * .14, .035, .012), mat((.25, .3, .5), .6), (k * 2.05, -1.72 + i * .2, .16 + .42 * math.sin(math.pi * min(1, (2.05 / L) ** .55 * .98)) + .1), (0, k * 10.5, 0), .003)
    tube([(.05, -1.9, .3), (.05, -2.15, .25), (.12, -2.3, -.1), (.05, -2.36, -.5)], .055, mat(RED, .4))
    # Maysa va maktab
    lathe([(0, .3), (1.75, .3), (1.88, .24), (1.93, .1), (1.8, -.2), (0, -.3)], mat((.07, .42, .06), .7, coat=0, bump=30), (0, .25, .62), wave=.02, waves=9)
    box((.5, 1.1, .04), mat((.80, .62, .38), .7), (0, -1.15, .92), bevel=.015); maktab(.92)
    daraxt(-1.55, -.55, .9, .8); daraxt(1.58, -.5, .9, .95); daraxt(-.62, -.95, .9, .45); daraxt(.62, -.95, .9, .45)
    globus(-2.45, -.7, .62, .5)
    for i, (c, r) in enumerate(((RED, 8), (GOLD, -7), (VIOLET, 5))): kitob(2.4, -.75, .74 + i * .21, .95 - i * .06, .7, .2, c, r)
    qalpoq((2.4, -.75, 1.5), (0, 8, 18), .82)
    # Qalam
    a = (-2.55, .9, .75); cyl(.13, 1.5, mat((1, .5, .02), .3), (a[0], a[1], a[2] + .95), (0, -10, 0), .01, seg=6); cyl(.135, .16, mat((.7, .7, .75), .2, 1), (a[0] - .145, a[1], a[2] + 1.77), (0, -10, 0)); cyl(.12, .17, mat(PINK, .5), (a[0] - .17, a[1], a[2] + 1.92), (0, -10, 0), .04)
    for p, r in (((-1.9, 0, 3.0), .13), ((1.95, 0, 2.95), .16), ((-2.75, 0, 3.35), .08), ((2.8, 0, 3.6), .09), ((-1.1, 0, 3.75), .08), ((1.15, 0, 3.8), .07)): star(r, .06, mat(GOLD, .25, .3, emit=.8), p, (90, 12, 0), bevel=.02)

def sumka():
    m = mat((.02, .20, .85), .45); d = mat((.01, .08, .4), .45); g = mat(GOLD, .25, .8)
    box((1.5, .85, 1.85), m, (0, 0, 1), bevel=.38, ); box((1.18, .5, .85), mat((1, .42, .02), .42), (0, -.42, .62), bevel=.2); box((1.0, .04, .05), d, (0, -.68, .88), bevel=.01)
    tube([(-.62, -.40, 1.25), (-.3, -.47, 1.18), (.3, -.47, 1.18), (.62, -.40, 1.25)], .03, d); box((.09, .05, .2), g, (.36, -.5, 1.1), bevel=.02); box((.08, .05, .18), g, (.3, -.71, .8), bevel=.02)
    tube([(-.2, 0, 1.88), (-.2, 0, 2.15), (.2, 0, 2.15), (.2, 0, 1.88)], .055, d); star(.2, .06, mat(WHITE, .3), (0, -.69, .5), bevel=.02)
    for k in (-1, 1): box((.22, .5, .65), d, (k * .78, 0, .55), bevel=.1)
    cyl(.06, .9, mat(GREEN, .3), (-.72, .02, 1.05), (0, -8, 0), .01, seg=6); cyl(.06, .16, mat(CREAM, .6), (-.794, .02, 1.57), (0, -8, 0), .005, r2=.01, seg=6)

def doska():
    w = mat((.45, .19, .05), .4, wood=True)
    box((2.3, .12, 1.5), w, (0, 0, 1.35), bevel=.05); box((2.05, .1, 1.26), mat((.01, .16, .10), .6, coat=.1), (0, -.04, 1.35), bevel=.02); box((1.9, .22, .07), w, (0, -.12, .62), bevel=.02)
    for k in (-1, 1): box((.11, .1, 1.3), w, (k * .85, .12, .45), (0, k * 7, 0), .03)
    text("A+B", .52, mat(WHITE, .6), (-.05, -.1, 1.52), depth=.006, bevel=.004); box((1.1, .02, .04), mat((1, .7, .1), .6), (-.05, -.1, 1.14), bevel=.004)
    ball(.21, mat((.75, .02, .02), .2, coat=1), (.68, -.22, .84), (1, 1, .9)); tube([(.68, -.22, 1.0), (.7, -.22, 1.12)], .018, w); ball(.07, mat(GREEN, .4), (.77, -.22, 1.1), (1.3, .5, .4), (0, -25, 0))
    box((.22, .06, .05), mat(WHITE, .7), (-.55, -.18, .68), bevel=.02); box((.2, .06, .05), mat((1, .6, .1), .7), (-.25, -.18, .68), bevel=.02)

if __name__ == "__main__":
    s, out = int(sys.argv[1]), sys.argv[2]
    for n in sys.argv[3:]:
        katta = n == "sahna"; new(*((960, 800) if katta else (220, 220)), s, True); studio(False); area((0, -8, 4), (7, 5), 420, (.85, .9, 1)); globals()[n]()
        if katta: camera((-1.2, -14, 6.6), (0, 0, 1.62), ortho=6.9)
        else: camera((-3.2, -10, 3.8), (0, 0, 1.08), ortho=2.75)
        save(f"{out}/{n}.png")
