# O'yin kartalari rasmlari. Ishlatish: python kartalar.py <sifat> <papka> [nom ...]
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from asos import *
W, H = 480, 560
def tile(ch, col, loc, rot=(0, 0, 0), s=1.1, ink=WHITE, **k):
    box((s, s, s), mat(col, **k), loc, rot, .14)
    r = Matrix.Rotation(math.radians(rot[2]), 4, 'Z') @ Matrix.Rotation(math.radians(rot[0]), 4, 'X') if not rot[1] else Matrix.Rotation(math.radians(rot[1]), 4, 'Y')
    p = r @ Vector((0, -s / 2, 0)); text(ch, s * (.82 if len(ch) == 1 else .62), mat(ink, .3), (loc[0] + p.x, loc[1] + p.y, loc[2] + p.z), (90 + rot[0], rot[1], rot[2]), .025, .012)

def hisob():
    studio(); r = (-14, 0, 14)
    e = bpy.data.objects.new('e', None); bpy.context.scene.collection.objects.link(e); old = set(bpy.context.scene.collection.objects)
    box((2.5, .5, 3.4), mat((.05, .16, .55)), (0, 0, 1.8), bevel=.22); box((2.0, .1, .78), mat((.01, .05, .05), .15), (0, -.25, 2.95), bevel=.08)
    text("7+5=12", .46, mat((.25, 1, .75), .4, emit=3), (0, -.31, 2.95), depth=.01, bevel=.004)
    ks = [["7", "8", "9", "+"], ["4", "5", "6", "−"], ["1", "2", "3", "×"], ["0", ".", "=", ":"]]
    for i, row in enumerate(ks):
        for j, c in enumerate(row):
            o = j == 3 or c == "="; x, z = -.75 + j * .5, 2.2 - i * .5
            box((.42, .24, .42), mat(ORANGE if o else CREAM), (x, -.29, z), bevel=.09); text(c, .29, mat(WHITE if o else DARK), (x, -.42, z), depth=.008, bevel=.003)
    for o in set(bpy.context.scene.collection.objects) - old: o.parent = e
    e.rotation_euler = [math.radians(a) for a in r]; e.location = (0, 0, .12)
    text("+", 1.1, mat(GOLD, .25, .6), (-1.55, .5, 3.35), (90, -12, 10), .12, .05); text("×", 1.0, mat(PINK), (1.6, .4, 3.7), (90, 10, -10), .12, .05); text("%", .8, mat(TEAL), (1.65, -.6, .5), (80, 6, -14), .12, .04)
    camera((0, -10.5, 3.6), (0, 0, 1.95), 68)

def sonlar():
    studio()
    for i, (n, c) in enumerate([("2", BLUE), ("4", TEAL), ("8", ORANGE)]):
        x = -1.15 + i * 1.15; h = i * .75
        if h: box((1.1, 1.1, h), mat((.10, .06, .34)), (x, .2, h / 2), bevel=.08)
        tile(n, c, (x, .2, h + .56), (0, 0, 0), 1.06)
    tile("?", GOLD, (0, -1.2, .52), (0, 0, 12), 1.0, DARK, emit=.25); sparks(12, ((-1.9, 1.9), (0, 1.5), (2.2, 4)))
    camera((-1.6, -10, 4.2), (0, 0, 1.45), 68)

def sudoku():
    studio(); g = [[1, 0, 4, 2], [4, 2, 0, 3], [0, 1, 3, 4], [3, 4, 2, 0]]
    e = bpy.data.objects.new('e', None); bpy.context.scene.collection.objects.link(e); old = set(bpy.context.scene.collection.objects)
    box((3.5, .35, 3.5), mat(WOOD, .4, wood=True), (0, 0, 0), bevel=.14); box((3.2, .1, 3.2), mat((.03, .02, .09), .5), (0, -.15, 0), bevel=.03)
    cs = [CREAM, (.35, .75, .62)]
    for r in range(4):
        for c in range(4):
            x, z = -1.14 + c * .74 + (c > 1) * .05, 1.16 - r * .74 - (r > 1) * .05
            if g[r][c]: box((.68, .24, .68), mat(cs[(r // 2 + c // 2) % 2]), (x, -.28, z), bevel=.09); text(str(g[r][c]), .5, mat(DARK), (x, -.41, z), depth=.012, bevel=.005)
    for o in set(bpy.context.scene.collection.objects) - old: o.parent = e
    e.rotation_euler = [math.radians(a) for a in (-24, 0, 16)]; e.location = (0, .3, 1.95)
    box((.68, .68, .24), mat(GOLD, .3, emit=.2), (-1.15, -1.7, .13), (0, 0, 20), .09); text("2", .5, mat(DARK), (-1.15, -1.7, .26), (0, 0, 20), .012, .005)
    camera((0, -10.5, 4), (0, 0, 1.7), 68)

def karta(loc, rot, face):
    e = bpy.data.objects.new('e', None); bpy.context.scene.collection.objects.link(e); old = set(bpy.context.scene.collection.objects)
    box((1.5, .12, 2.0), mat(CREAM if face else (.13, .05, .55)), bevel=.055)
    if face == 1: star(.52, .16, mat(GOLD, .22, .7), (0, -.1, 0))
    elif face == 2: ball(.42, mat(RED, .2), (0, -.05, -.05), (1, .35, .95)); tube([(0, -.1, .3), (.03, -.1, .5), (.12, -.1, .62)], .035, mat(WOOD)); ball(.16, mat(GREEN), (.24, -.1, .5), (1.2, .3, .55), (0, -30, 0))
    else:
        box((1.24, .13, 1.74), mat((.24, .10, .85)), (0, -.02, 0), bevel=.05); text("?", 1.0, mat((.75, .65, 1)), (0, -.1, 0), depth=.02, bevel=.01)
    for o in set(bpy.context.scene.collection.objects) - old: o.parent = e
    e.rotation_euler = [math.radians(a) for a in rot]; e.location = loc

def xotira():
    studio(); karta((-1.0, .9, 2.55), (-10, -9, 10), 0); karta((.95, .9, 2.6), (-10, 9, -10), 0); karta((-.8, -.6, 1.15), (-14, -5, 12), 1); karta((.95, -.7, 1.12), (-14, 6, -10), 1)
    sparks(12, ((-1.6, 1.6), (-1.4, -1), (.4, 3.6))); camera((0, -10.5, 3.4), (0, 0, 1.8), 68)

def sozlar():
    studio(); w = dict(rough=.45, wood=True, coat=.15); c = (.85, .52, .24)
    tile("S", c, (-1.15, .1, .56), (0, 0, 8), ink=RED, **w); tile("O'", c, (.05, -.1, .56), (0, 0, -5), ink=BLUE, **w); tile("Z", c, (1.22, .15, .56), (0, 0, 7), ink=(.01, .28, .08), **w)
    tile("A", c, (-.6, .15, 1.68), (0, 0, -8), ink=ORANGE, **w); tile("B", c, (.62, .1, 1.68), (0, 0, 10), ink=VIOLET, **w); tile("CH", c, (.05, .1, 2.8), (0, 0, 4), ink=PINK, **w)
    camera((-1.2, -10.5, 3.9), (0, 0, 1.6), 68)

def zukko():
    studio(); gl = mat((1, .80, .42), .05, trans=1, coat=0)
    lathe([(0, 3.9)] + [(1.18 * math.sin(math.radians(a)), 2.75 + 1.18 * math.cos(math.radians(a))) for a in range(8, 125, 6)] + [(.72, 1.75), (.55, 1.45), (.5, 1.3), (0, 1.3)], gl)
    tube([(-.18, 0, 1.35), (-.25, 0, 2.2), (-.42, 0, 2.9), (-.15, 0, 2.6), (0, 0, 3.0), (.15, 0, 2.6), (.42, 0, 2.9), (.25, 0, 2.2), (.18, 0, 1.35)], .05, mat((1, .5, .08), emit=22))
    s = mat((.55, .58, .66), .25, .95)
    for i in range(4): cyl(.56 - i * .02, .16, s, (0, 0, 1.18 - i * .19), bevel=.07)
    cyl(.36, .2, mat(DARK), (0, 0, .42), bevel=.06, r2=.52); l = bpy.data.lights.new('p', 'POINT'); l.energy = 170; l.color = (1, .65, .25); l.shadow_soft_size = .5; o = bpy.data.objects.new('p', l); o.location = (0, -.2, 2.7); bpy.context.scene.collection.objects.link(o)
    text("?", 1.3, mat(VIOLET), (-1.55, .3, 1.0), (90, -10, 12), .14, .05); text("?", .95, mat(TEAL), (1.5, .2, .8), (90, 10, -12), .12, .04); text("!", 1.0, mat(PINK), (1.55, .8, 2.9), (90, 14, -10), .12, .04)
    camera((0, -10.5, 3.3), (0, 0, 2.05), 66)

def kubok(loc, s=1):
    g = mat(GOLD, .18, 1); p = [(0, 0), (.62, 0), (.62, .18), (.5, .24), (.2, .36), (.13, .55), (.16, .85), (.34, 1.0), (.62, 1.25), (.76, 1.7), (.8, 2.1), (.72, 2.1), (.66, 1.7), (.5, 1.3), (0, 1.15)]
    lathe([(a * s, b * s) for a, b in p], g, loc)
    for k in (-1, 1): tube([(loc[0] + k * x * s, loc[1], loc[2] + z * s) for x, z in ((.72, 1.95), (1.05, 2.05), (1.2, 1.7), (1.0, 1.35), (.55, 1.25))], .07 * s, g)
    star(.27 * s, .1, mat(WHITE, .25, .5), (loc[0], loc[1] - .80 * s, loc[2] + 1.66 * s), (72, 0, 0))

def jamoa():
    studio(); cs = [RED, BLUE, GREEN, ORANGE, VIOLET, TEAL, PINK, GOLD, BLUE]
    for i in range(9):
        x, y = -1.2 + (i % 3) * 1.2, -1.5 + (i // 3) * 1.2
        if i == 4: continue
        box((1.06, 1.06, .42), mat(cs[i]), (x, y, .22), bevel=.12); text(str((i + 1) * 10), .42, mat(WHITE), (x, y - .05, .435), (0, 0, 0), .01, .004)
    kubok((0, .0, .02), 1.35); sparks(10, ((-1.7, 1.7), (.2, 1), (2.2, 3.8))); camera((0, -9.8, 6.2), (0, -.1, 1.25), 66)

def charx():
    studio(); cs = [RED, GOLD, BLUE, GREEN, VIOLET, ORANGE, TEAL, PINK]; R = 1.62; c = (0, .3, 2.05)
    e = bpy.data.objects.new('e', None); bpy.context.scene.collection.objects.link(e); old = set(bpy.context.scene.collection.objects)
    for i in range(8):
        a0 = i * math.pi / 4; pts = [(0, 0)] + [(R * math.cos(a0 + t * math.pi / 40), R * math.sin(a0 + t * math.pi / 40)) for t in range(11)]
        poly(pts, .22, mat(cs[i]), bevel=.015); a = a0 + math.pi / 8; ball(.10, mat(WHITE), (1.15 * math.cos(a), -.12, 1.15 * math.sin(a)), (1, .5, 1))
    tube([(R * 1.05 * math.cos(t * math.pi / 24), -.02, R * 1.05 * math.sin(t * math.pi / 24)) for t in range(48)], .13, mat(GOLD, .2, 1), cyclic=True)
    for i in range(16): ball(.065, mat((1, .85, .5), emit=7), (R * 1.05 * math.cos(i * math.pi / 8), -.15, R * 1.05 * math.sin(i * math.pi / 8)))
    cyl(.34, .3, mat(GOLD, .2, 1), (0, -.15, 0), (90, 0, 0), .06); star(.2, .08, mat(WHITE), (0, -.33, 0))
    for o in set(bpy.context.scene.collection.objects) - old: o.parent = e
    e.location = c; e.rotation_euler = (math.radians(-8), 0, math.radians(14))
    poly([(-.24, .32), (.24, .32), (0, -.3)], .2, mat(RED, .2), (0.02, -.05, 3.85), (82, 0, 14)); lathe([(0, 0), (.95, 0), (.95, .14), (.3, .3), (.22, 1.2), (0, 1.2)], mat((.12, .08, .4)), (0, .75, 0))
    camera((0, -10.5, 3.3), (0, 0, 2.05), 66)

def hunar():
    import buyumlar as B
    studio(); C = bpy.context.scene.collection
    def joy(f, loc, s, rot=0):
        e = bpy.data.objects.new('e', None); C.objects.link(e); old = set(C.objects); f()
        for o in set(C.objects) - old: o.parent = e
        e.location = loc; e.scale = (s, s, s); e.rotation_euler = (0, 0, math.radians(rot))
    B.kadr = lambda *a, **k: None
    joy(lambda: B.mato((0, 0, 0), [RED, CREAM, GOLD, BLUE], 2.6), (-.1, 1.0, .45), 1, 6); joy(lambda: B.mato((0, 0, 0), [VIOLET, GOLD, PINK, CREAM], 2.2), (.1, 1.0, 1.25), 1, -5)
    joy(lambda: B.doppi((.32, .01, .05), mat(GOLD, .2, .9)), (0, .95, 2.12), .85); joy(lambda: B.choynak(), (-.62, -.65, .72), 1.0); joy(lambda: B.piyola((0, 0, 0)), (1.0, -1.1, .02), .8); joy(lambda: B.non(), (.95, -.1, .7), .72)
    camera((0, -10.5, 4.6), (0, 0, 1.45), 68)

if __name__ == "__main__":
    s, out = int(sys.argv[1]), sys.argv[2]
    for n in sys.argv[3:] or ["hisob", "sonlar", "sudoku", "xotira", "sozlar", "zukko", "jamoa", "charx", "hunar"]:
        new(W, H, s); globals()[n](); save(f"{out}/{n}.png")
