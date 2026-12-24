# Qishki bezaklar: archa, sovg'alar, guirlanda, sahifa osti manzarasi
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
def quti(col, tas, s=1):
    box((1, 1, .82), mat(col, .25, coat=.8), (0, 0, .41), bevel=.05); box((1.1, 1.1, .2), mat(col, .22, coat=.8), (0, 0, .86), bevel=.05); t = mat(tas, .25, .5 if tas == GOLD else 0, coat=.8)
    box((.2, 1.13, .99), t, (0, 0, .49), bevel=.02); box((1.13, .2, .99), t, (0, 0, .49), bevel=.02); ball(.12, t, (0, 0, 1.04))
    for q in (-1, 1): put_loop(q, t)
def put_loop(q, t):
    tube([(0, 0, 1.02), (q * .22, -.03, 1.38), (q * .5, -.06, 1.36), (q * .46, -.05, 1.1), (0, 0, 1.02)], .055, t); tube([(0, -.02, 1.02), (q * .16, -.3, 1.0), (q * .3, -.5, .99)], .045, t)
def igna_shox(seed, uzun=1.0):
    """Haqiqiy archa shoxchasi: poya va uning atrofidagi yuzlab ignabarg (bitta mesh, keyin nusxalanadi)"""
    random.seed(seed); v, f, mi = [], [], []
    def igna(p, d, l, r, m):
        d = d.normalized(); a = d.orthogonal().normalized() * r; b = d.cross(a).normalized() * r; k = len(v)
        for q in (a, -a * .5 + b * .87, -a * .5 - b * .87): v.append(p + q)
        for q in (a, -a * .5 + b * .87, -a * .5 - b * .87): v.append(p + d * l * .6 + q * .9)
        v.append(p + d * l)
        for t in range(3): u = (t + 1) % 3; f.append((k + t, k + u, k + 3 + u, k + 3 + t)); f.append((k + 3 + t, k + 3 + u, k + 6)); mi.extend((m, m))
    def novda(p0, d, L, n, r):
        d = d.normalized(); u = d.orthogonal().normalized(); w = d.cross(u); igna(p0, d, L, r, 0)
        for i in range(n):
            t = i / n; a = i * 2.4 + random.uniform(-.3, .3); s = u * math.cos(a) + w * math.sin(a)
            igna(p0 + d * L * t, (d * random.uniform(.55, .85) + s), random.uniform(.085, .12) * (1.05 - .35 * t), .0062, random.choice((1, 1, 2, 3)))
        for i in range(12): igna(p0 + d * L * .97, d + (u * math.cos(i) + w * math.sin(i)) * .5, .08, .0062, 3)
    novda(Vector((0, 0, 0)), Vector((1, 0, 0)), uzun, 260, .017)
    for i in range(7):
        t = .22 + i * .105; q = 1 if i % 2 else -1; novda(Vector((uzun * t, 0, 0)), Vector((.75, q * random.uniform(.55, .8), random.uniform(-.16, .1))), uzun * (1 - t) * .72 + .1, 110, .009)
    me = bpy.data.meshes.new('shox'); me.from_pydata([tuple(p) for p in v], [], f); me.polygons.foreach_set('material_index', mi); return me
def igna_mat(qor=0):
    """qor — yuqoriga qaragan ignalarga qo'nadigan qor miqdori (0..1)"""
    ms = [mat((.16, .07, .025), .9, coat=0)] + [mat(c, .42, coat=.15) for c in ((.012, .085, .028), (.02, .13, .038), (.045, .20, .06))]
    for m in ms if qor else []:
        n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; g = n.new('ShaderNodeNewGeometry'); x = n.new('ShaderNodeSeparateXYZ'); z = n.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = 3.2
        a = n.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = 1.5; rp = n.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = 1 - qor * .55; rp.color_ramp.elements[1].position = 1.0; rp.color_ramp.elements[0].color = b.inputs['Base Color'].default_value; rp.color_ramp.elements[1].color = (.86, .92, 1, 1)
        l.new(g.outputs['Normal'], x.inputs[0]); l.new(z.outputs[0], a.inputs[0]); q = n.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = .55; l.new(x.outputs[2], q.inputs[0]); l.new(q.outputs[0], a.inputs[2]); d = n.new('ShaderNodeMath'); d.operation = 'MULTIPLY'; d.inputs[1].default_value = .86; l.new(a.outputs[0], d.inputs[0]); l.new(d.outputs[0], rp.inputs[0]); l.new(rp.outputs[0], b.inputs['Base Color'])
    return ms
def daraxt(bezak=True, seed=1, qor=.35):
    C = bpy.context.scene.collection; ms = igna_mat(qor); sh = [igna_shox(seed * 10 + k) for k in range(4)]
    for m in sh: [m.materials.append(x) for x in ms]
    random.seed(seed); cyl(.15, 3.6, mat((.10, .045, .018), .9, coat=0, bump=14), (0, 0, 1.75), r2=.02, bevel=0)
    H, B = 3.75, 1.42
    for i in range(21):
        t = i / 20; z = .52 + t * 3.0; r = B * (1 - t) ** .92 + .13; n = max(5, int(17 * (1 - t) + 5))
        for j in range(n):
            a = 2 * math.pi * (j + .5 * (i % 2)) / n + random.uniform(-.13, .13); l = r * random.uniform(.86, 1.1); o = bpy.data.objects.new('s', random.choice(sh)); C.objects.link(o)
            o.location = (0, 0, z + random.uniform(-.05, .05)); o.rotation_mode = 'XYZ'; o.rotation_euler = (random.uniform(-.35, .35), math.radians(20 - 62 * t ** 2.2) + random.uniform(-.08, .08), a); o.scale = (l, max(.42, l * .8), max(.42, l * .8))
    if bezak:
        R = [mat((.62, .004, .012), .06, .85, coat=1), mat((1, .46, .07), .24, .55, coat=1), mat((.62, .004, .012), .38, .5), mat((.88, .9, .95), .22, .5, coat=1), mat((.02, .12, .55), .12, .4, coat=1)]; cp = mat(GOLD, .25, 1); W = mat((1, .55, .16), .3, emit=14)
        chet = lambda z: B * (1 - (z - .52) / 3.0) ** .92 + .13 if z < 3.5 else .1
        for i in range(46):
            f = (i + .5) / 46; z = .45 + f * 2.75; r = chet(z + .1) * .97; a = i * 2.39996; k = .125 - .05 * f; x, y = r * math.cos(a), r * math.sin(a); zz = z - .16 * (1 - f)
            ball(k, R[i % 5], (x, y, zz)); cyl(k * .26, k * .3, cp, (x, y, zz + k * 1.05), bevel=.004)
        for i in range(150):
            f = i / 150; z = .5 + f * 3.0; r = chet(z) * 1.0; a = i * .47; ball(.021, W, (r * math.cos(a), r * math.sin(a), z - .1 * (1 - f)))
        P = [(chet(.55 + i / 160 * 2.8) * 1.0 * math.cos(i * .245), chet(.55 + i / 160 * 2.8) * math.sin(i * .245), .42 + i / 160 * 2.8 + .05 * math.cos(i * 1.5)) for i in range(160)]
        for i, p in enumerate(P[:-1]):
            for q in range(3): g = q / 3; ball(.0185, cp, [p[k] * (1 - g) + P[i + 1][k] * g for k in range(3)])
        s_ = mat((1, .50, .08), .22, .8, emit=.25); star(.3, .1, s_, (0, 0, 3.92), inner=.42, bevel=.03); cyl(.03, .3, cp, (0, 0, 3.62))
def archa():
    nur(); daraxt()
    for x, y, c, t, s, a in ((-.85, -.75, (.5, .006, .012), GOLD, .62, 18), (.85, -.8, (.86, .8, .68), RED, .54, -20), (.1, -1.25, (.01, .16, .06), GOLD, .46, 8)): guruh(lambda: quti(c, t), (x, y, -.05), s, (0, 0, a))
    kadr(4.75, 2.05, 2.6)
def sovga0(): nur(); guruh(lambda: quti(RED, GOLD), rot=(0, 0, 26)); kadr(1.95, .68, 4.2)
def sovga1(): nur(); guruh(lambda: quti(BLUE, WHITE), rot=(0, 0, 26)); kadr(1.95, .68, 4.2)
def sovga2(): nur(); guruh(lambda: quti((.04, .45, .1), RED), rot=(0, 0, 26)); kadr(1.95, .68, 4.2)
def notekis(o, kuch, katta, urug=0):
    """Yuzani tabiiy notekis qiladi (qo'lda dumalatilgan qor, ko'mir, sabzi)"""
    from mathutils import noise
    for v in o.data.vertices:
        p = v.co.normalized(); q = p * katta + Vector((urug, urug * 2, 0)); v.co += p * v.co.length * kuch * (noise.noise(q) + .5 * noise.noise(q * 2.3) + .25 * noise.noise(q * 6))
def qorodam():
    w = mat((.86, .91, .98), .75, coat=0, bump=55); w.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value = .35; w.node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value = (.05, .08, .12)
    D = mat((.012, .012, .014), .45, coat=.2, bump=18); W = mat((.16, .075, .03), .95, coat=0, bump=30); R = mat((.50, .012, .016), .95, coat=0, bump=45)
    def shar(r, m, loc, k, kt, u, sc=(1, 1, 1)):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6 if r > .2 else 3, radius=r, location=loc); o = bpy.context.object; o.scale = sc; o.data.materials.append(m); notekis(o, k, kt, u); [setattr(f, 'use_smooth', True) for f in o.data.polygons]; return o
    shar(.78, w, (0, 0, .62), .055, 2.2, 1, (1, 1, .9)); shar(.56, w, (.02, 0, 1.55), .06, 2.4, 4, (1, 1, .93)); shar(.41, w, (-.01, 0, 2.3), .05, 2.2, 7)
    for i in range(16): a = i * 2.4; shar(.07 + .05 * (i % 3), w, (.8 * math.cos(a), .75 * math.sin(a), .1), .12, 3, i, (1.3, 1.2, .7))
    c = mat((.85, .22, .02), .6, coat=.1, bump=14); lathe([(0, 0), (.075, 0), (.085, .04), (.07, .12), (.074, .15), (.055, .26), (.058, .29), (.035, .42), (.012, .53), (0, .55)], c, (-.01, -.36, 2.3), (84, 4, 0))
    for x in (-.14, .13): shar(.052, D, (x, -.375, 2.43), .35, 2.5, x * 9)
    for i in range(6): a = -.55 + i * .22; shar(.028, D, (.25 * math.sin(a) - .01, -.375, 2.2 - .07 * math.cos(a * 1.7)), .4, 2.5, i)
    for k, z in enumerate((1.36, 1.6, 1.82)): shar(.055, D, (0, -.555 + abs(z - 1.55) * .14, z), .35, 2.5, k + 3)
    for t in range(3): tube([((.40 + .02 * t) * math.cos(a), (.40 + .02 * t) * math.sin(a), 1.99 + t * .055 + .015 * math.sin(a * 3)) for a in [i * math.pi / 10 for i in range(20)]], .065, R, cyclic=True)
    for k in range(5): tube([(.14 + k * .045, -.42, 1.98), (.17 + k * .046, -.56, 1.76), (.19 + k * .05, -.6, 1.5), (.2 + k * .053, -.6, 1.28)], .03, R)
    for k in range(9): tube([(.2 + k * .026, -.6, 1.28), (.2 + k * .028 + .01 * (-1) ** k, -.61, 1.17)], .009, R)
    H = mat((.02, .02, .024), .85, coat=0, bump=60); lathe([(0, 0), (.47, .02), (.5, .045), (.47, .06), (.3, .055), (.285, .2), (.3, .46), (.29, .49), (0, .47)], H, (-.02, 0, 2.62), (0, -7, 0)); lathe([(.298, .06), (.302, .16), (.29, .16)], R, (-.02, 0, 2.62), (0, -7, 0)); shar(.2, w, (-.08, 0, 3.1), .1, 3, 2, (1.2, 1.2, .28))
    for q in (-1, 1):
        tube([(q * .45, 0, 1.62), (q * .68, -.05, 1.84), (q * .8, -.03, 1.9), (q * 1.12, -.12, 2.24)], .034, W); tube([(q * .82, -.04, 1.92), (q * 1.0, -.07, 1.94), (q * 1.16, -.05, 1.9)], .02, W); tube([(q * .98, -.09, 2.08), (q * .97, -.1, 2.24), (q * 1.02, -.1, 2.36)], .016, W); tube([(q * .66, -.05, 1.82), (q * .66, -.08, 1.95)], .014, W)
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
    nur(); C = bpy.context.scene.collection; Z = lambda x: .42 * math.cos(2 * math.pi * x / 3); sh = [igna_shox(k + 50) for k in range(4)]
    for m in sh: [m.materials.append(x) for x in igna_mat()]
    random.seed(5); cp = mat(GOLD, .25, 1); R = [mat((.62, .004, .012), .06, .85, coat=1), mat((1, .46, .07), .24, .55, coat=1)]
    for i in range(110):
        x = i / 110 * 6; a = random.uniform(0, 360); q = i % 2 * 180; m = random.choice(sh); s = random.uniform(.5, .72); e = random.uniform(-38, 38)
        for d in (-6, 0, 6):
            if -3.9 < x + d - 3 < 3.9: o = bpy.data.objects.new('g', m); C.objects.link(o); o.location = (x + d - 3, 0, Z(x)); o.rotation_euler = (math.radians(a), math.radians(e), math.radians(q)); o.scale = (s, s, s)
    for i in range(18):
        x = i / 3 + .16; c = [(1, .04, .02), (1, .5, .08), (.04, .22, 1), (.04, .8, .14)][i % 4 if i < 16 else (i + 1) % 4]; on = i % 2 == lit
        for d in (-6, 0, 6):
            if -3.4 < x + d - 3 < 3.4: X = x + d - 3; z = Z(x) - .34; cyl(.04, .1, mat((.02, .08, .03), .5), (X, -.42, z + .09)); ball(.085, mat(c, .08, emit=9 if on else .12, coat=1), (X, -.42, z - .04), (1, 1, 1.4))
    for i in range(4):
        x = i * 1.5 + .75
        for d in (-6, 0, 6):
            if -3.6 < x + d - 3 < 3.6: ball(.2, R[i % 2], (x + d - 3, -.45, Z(x) - .4)); cyl(.055, .07, cp, (x + d - 3, -.45, Z(x) - .18))
    kadr(6, -.19, 0)
def gir0(): guirlanda(0)
def gir1(): guirlanda(1)
def manzara():
    nur(); S = mat((.8, .89, 1), .7, coat=0, bump=12); ball(1, S, (0, 1.2, -1.25), (7.5, 2.6, 1.5)); ball(1, S, (-3.6, .3, -1.35), (3.6, 2, 1.45)); ball(1, S, (3.7, .4, -1.3), (3.5, 2, 1.35))
    guruh(lambda: daraxt(), (0, 1.0, .1), .92); guruh(lambda: daraxt(False, 2, .9), (-2.4, 1.2, 0), .66); guruh(lambda: daraxt(False, 3, .9), (2.5, 1.4, 0), .72); guruh(lambda: daraxt(False, 4, .9), (-4.1, 1.3, -.2), .5); guruh(lambda: daraxt(False, 5, .9), (4.3, 1.3, -.2), .52)
    guruh(qorodam, (-1.55, -.5, -.02), .52); guruh(lambda: quti(RED, GOLD), (.55, -.75, -.12), .42, (0, 0, 20)); guruh(lambda: quti(BLUE, WHITE), (1.12, -.6, -.1), .34, (0, 0, -18)); guruh(lambda: quti((.04, .45, .1), RED), (.05, -.95, -.14), .3, (0, 0, 10))
    kadr(10.2, 1.75, 2)
O = dict(archa=(420, 460), gir0=(720, 190), gir1=(720, 190), manzara=(1100, 520))
if __name__ == "__main__":
    s, out = int(sys.argv[1]), sys.argv[2]
    for n in sys.argv[3:]: new(*O.get(n, (200, 200)), s, True); globals()[n](); save(f"{out}/{n}.png")
