# Kirish sahifasi foni: kechki maktab binosi, fotosuratga yaqin render (Cycles).
# Ishlatish: python kirish_foto.py <sifat> <papka> tik|yotiq
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from asos import *
import asos
random.seed(7)
QAVAT, POL = 3.7, 1.0  # qavat balandligi, poydevor

def tekstura(col, kind='suvoq', rough=.8, bump=.15, scale=1.0, col2=None):
    """Haqiqiy o'lchamli (metr) material: suvoq, tosh plita, yo'lak"""
    m = bpy.data.materials.new(kind); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; I = b.inputs
    g = n.new('ShaderNodeNewGeometry'); sep = n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'], sep.inputs[0])
    nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = .35 * scale; nz.inputs['Detail'].default_value = 9; nz.inputs['Roughness'].default_value = .65; l.new(g.outputs['Position'], nz.inputs['Vector'])
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*[c * .72 for c in col], 1); mx.inputs[7].default_value = (*col, 1); l.new(nz.outputs[0], mx.inputs[0]); out = mx.outputs[2]
    fn = n.new('ShaderNodeTexNoise'); fn.inputs['Scale'].default_value = 28 * scale; fn.inputs['Detail'].default_value = 8; l.new(g.outputs['Position'], fn.inputs['Vector']); hgt = fn.outputs[0]
    if kind in ('tosh', 'yolak'):
        cb = n.new('ShaderNodeCombineXYZ'); l.new(sep.outputs[0], cb.inputs[0]); l.new(sep.outputs[2 if kind == 'tosh' else 1], cb.inputs[1])
        br = n.new('ShaderNodeTexBrick'); l.new(cb.outputs[0], br.inputs['Vector']); s = br.inputs
        s['Scale'].default_value = 1; s['Brick Width'].default_value = 1.2 if kind == 'tosh' else .8; s['Row Height'].default_value = .6 if kind == 'tosh' else .4; s['Mortar Size'].default_value = .006 if kind == 'tosh' else .009
        s['Color1'].default_value = (1, 1, 1, 1); s['Color2'].default_value = (.72, .72, .74, 1); s['Mortar'].default_value = (.22, .22, .22, 1)
        mu = n.new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = 1; l.new(out, mu.inputs[6]); l.new(br.outputs[0], mu.inputs[7]); out = mu.outputs[2]
        ad = n.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .25; l.new(fn.outputs[0], ad.inputs[0]); iv = n.new('ShaderNodeMath'); iv.operation = 'SUBTRACT'; iv.inputs[0].default_value = 1; l.new(br.outputs[1], iv.inputs[1]); l.new(iv.outputs[0], ad.inputs[2]); hgt = ad.outputs[0]
    l.new(out, I['Base Color'])
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02; l.new(hgt, bp.inputs['Height']); l.new(bp.outputs[0], I['Normal'])
    if kind == 'yolak':  # yomg'irdan keyingi nam yo'lak: joy-joyida yaltiraydi
        w = n.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = .28; w.inputs['Detail'].default_value = 5; l.new(g.outputs['Position'], w.inputs['Vector'])
        r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = .42; r.inputs[2].default_value = .62; r.inputs[3].default_value = .07; r.inputs[4].default_value = .5; l.new(w.outputs[0], r.inputs[0]); l.new(r.outputs[0], I['Roughness'])
    else: I['Roughness'].default_value = rough
    return m

def oddiy(col, rough=.5, metal=0, emit=0): return mat(col, rough, metal, 0, emit)

def shisha():
    m = bpy.data.materials.new('shisha'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; o = n['Material Output']; n.remove(n['Principled BSDF'])
    t = n.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (.82, .9, .92, 1); g = n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .015
    f = n.new('ShaderNodeFresnel'); f.inputs[0].default_value = 1.55; a = n.new('ShaderNodeMath'); a.inputs[1].default_value = .1; l.new(f.outputs[0], a.inputs[0])
    x = n.new('ShaderNodeMixShader'); l.new(a.outputs[0], x.inputs[0]); l.new(t.outputs[0], x.inputs[1]); l.new(g.outputs[0], x.inputs[2]); l.new(x.outputs[0], o.inputs[0]); return m

M = {}
def materiallar():
    M.update(suvoq=tekstura((.74, .62, .45)), tosh=tekstura((.62, .55, .45), 'tosh', .55, .5), poydevor=tekstura((.16, .15, .15), 'tosh', .6, .5), oq=tekstura((.82, .79, .72), rough=.6, bump=.06),
             yolak=tekstura((.2, .2, .21), 'yolak', bump=.7), beton=tekstura((.36, .35, .34), rough=.7), rom=oddiy((.82, .83, .82), .35), qora=oddiy((.02, .022, .026), .35, .7),
             shisha=shisha(), tom=oddiy((.035, .06, .11), .45, .5), yogoch=mat((.2, .075, .025), .3, coat=.5, wood=True), parda=oddiy((.75, .68, .55), .9), ichki=oddiy((.6, .48, .33), .9), zal=oddiy((1, .72, .42), .9, 0, .55), latun=oddiy((.85, .55, .2), .25, 1))
    M['chiroq'] = [oddiy(c, .5, 0, e) for c, e in (((1, .67, .36), 9), ((1, .74, .46), 6.5), ((1, .84, .64), 8), ((1, .62, .3), 4))]
    M['devor'] = [oddiy(c, .9, 0, e) for c, e in (((1, .66, .34), .75), ((1, .76, .5), .55), ((1, .6, .28), .5))]
    M['doska'] = oddiy((.02, .09, .06), .5); M['lampa'] = oddiy((1, .72, .42), .4, 0, 60)

def B(size, m, loc, bevel=.02):
    o = box(size, M[m] if isinstance(m, str) else m, loc, bevel=bevel)
    if not bevel:
        for p in o.data.polygons: p.use_smooth = False  # qirrasiz qutida silliqlash oynani qavariq ko'rsatadi
    return o

def deraza(x, y, z, w, h, yoniq=True):
    """Chuqur o'rnatilgan deraza: rom, shisha, orqasida yoritilgan xona"""
    B((w, .02, h), 'shisha', (x, y + .22, z), 0)
    for dx in (-w / 2 + .04, 0, w / 2 - .04): B((.08, .09, h), 'rom', (x + dx, y + .2, z), .01)
    for dz in (-h / 2 + .04, h * .2, h / 2 - .04): B((w, .09, .08), 'rom', (x, y + .2, z + dz), .01)
    B((w + .24, .34, .07), 'oq', (x, y - .06, z - h / 2 - .05), .01)
    d = 3.4  # xona
    B((w + 1.4, .05, h + 1.2), M['devor'][random.randrange(3)] if yoniq else 'ichki', (x, y + d, z), 0)
    if yoniq:
        c = random.choice(M['chiroq'])
        for dx in (-.35, .35): B((.22, 1.5, .05), c, (x + dx * w, y + 1.7, z + h / 2 + .12), 0)
        r = random.random()
        if r < .35: B((1.5, .04, .8), 'doska', (x + random.uniform(-.2, .2), y + d - .06, z - .1), 0)
        elif r < .6:
            for i in range(3): B((1.3, .3, .05), 'yogoch', (x, y + d - .2, z - .6 + i * .45), 0); [B((.05 + random.random() * .04, .2, .22 + random.random() * .1), oddiy(random.choice([RED, BLUE, GREEN, ORANGE, CREAM]), .7), (x - .55 + k * .1, y + d - .2, z - .45 + i * .45), 0) for k in range(11)]
    if random.random() < .75:
        s = random.uniform(.18, .34)
        for k in (-1, 1):
            for i in range(6): cyl(.035, h, M['parda'], (x + k * (w / 2 - .08 - i * s * w / 7), y + .42 + (i % 2) * .05, z), bevel=0, seg=12)

def qanot(x0, x1, y, m, qavatlar=3, oraliq=3.0, chuqur=12):
    """Bir devor: ustunlar va belbog'lar orasida derazalar"""
    n = round((x1 - x0) / oraliq); p = (x1 - x0) / n; w, h = p * .56, 2.05; H = QAVAT * qavatlar
    B((x1 - x0 + .16, .7, POL), 'poydevor', ((x0 + x1) / 2, y + .1, POL / 2), .03)
    for i in range(n + 1): B((p - w if 0 < i < n else (p - w) / 2, .5, H), m, (x0 + i * p + (0 if 0 < i < n else (p - w) / 4 * (1 if i == 0 else -1)), y + .25, POL + H / 2), .01)
    for q in range(qavatlar + 1):
        z = POL + q * QAVAT; a = z - (QAVAT - h) * .4 if q else z; b = z + (QAVAT - h) * .6 if q < qavatlar else POL + H
        for i in range(n): B((w + .02, .5, b - a), m, (x0 + (i + .5) * p, y + .25, (a + b) / 2), .01)
        if 0 < q < qavatlar: B((x1 - x0, .1, .16), 'oq', ((x0 + x1) / 2, y - .03, z - .25), .02)
    for q in range(qavatlar):
        for i in range(n): deraza(x0 + (i + .5) * p, y, POL + q * QAVAT + (QAVAT - h) * .6 + h / 2, w, h, random.random() < .8)
        B((x1 - x0, chuqur, .2), 'ichki', ((x0 + x1) / 2, y + chuqur / 2 + .5, POL + (q + 1) * QAVAT - .1), 0)
    z = POL + H
    B((x1 - x0 + .5, 1, .3), 'oq', ((x0 + x1) / 2, y + .1, z + .1), .04); B((x1 - x0 + .9, 1.3, .16), 'oq', ((x0 + x1) / 2, y + .05, z + .34), .03); B((x1 - x0, .35, .7), m, ((x0 + x1) / 2, y + .3, z + .75), .02); B((x1 - x0 + .2, .5, .1), 'tom', ((x0 + x1) / 2, y + .3, z + 1.14), .02)
    B((x1 - x0, .2, H + 2), m, ((x0 + x1) / 2, y + chuqur, z / 2), 0)

def ustun(x, y, z, h, r=.42):
    lathe([(r * 1.35, 0), (r * 1.35, .16), (r * 1.2, .2), (r * 1.22, .3), (r * 1.05, .38), (r, .5), (r * 1.01, h * .35), (r * .86, h - .55), (r * .95, h - .5), (r * .9, h - .42), (r * 1.15, h - .25), (r * 1.2, h - .18)], M['oq'], (x, y, z), wave=.025, waves=20)
    B((r * 2.7, r * 2.7, .18), 'oq', (x, y, z + h - .09), .02)

def portik():
    W, Y, h = 11.4, -3.6, QAVAT * 2 + .1
    for i in range(7): B((W + 3.2 - i * .36, 4.6 - i * .36 + 1, POL / 7 + .02), 'beton', (0, -2.4 - (3 - i) * .18, (i + .5) * POL / 7), .012)
    for x in (-5, -3.1, 3.1, 5): ustun(x, Y, POL, h)
    z = POL + h
    B((W, 4.4, .7), 'oq', (0, Y + 1.7, z + .35), .03); B((W + .5, 4.9, .2), 'oq', (0, Y + 1.7, z + .8), .03)
    poly([(-W / 2 - .3, 0), (W / 2 + .3, 0), (0, 2.1)], .5, M['oq'], (0, Y - .25, z + .9), bevel=.02)
    poly([(-W / 2 + .7, .22), (W / 2 - .7, .22), (0, 1.68)], .1, M['tosh'], (0, Y - .53, z + .9), bevel=.01)
    for k in (-1, 1):
        L = math.hypot(W / 2 + .5, 2.25); a = math.degrees(math.atan2(2.25, W / 2 + .5)); box((L, 4.9, .16), M['tom'], (k * (W / 4 + .15), Y + 1.7, z + .98 + 1.12), (0, k * a, 0), .02)
    cyl(.5, .1, M['latun'], (0, Y - .6, z + 1.72), (90, 0, 0), .02); cyl(.43, .1, oddiy((.95, .92, .84), .4, 0, .9), (0, Y - .62, z + 1.72), (90, 0, 0), .01)
    for i in range(12): a = i * math.pi / 6; box((.025, .02, .08), M['qora'], (.35 * math.sin(a), Y - .68, z + 1.72 + .35 * math.cos(a)), (0, i * 30, 0), 0)
    box((.03, .02, .24), M['qora'], (-.07, Y - .69, z + 1.81), (0, -42, 0), 0); box((.022, .02, .34), M['qora'], (.12, Y - .69, z + 1.85), (0, 45, 0), 0)
    text('MAKTAB', .56, oddiy((.05, .035, .025), .35, .8), (0, Y - .53, z + .35), depth=.03, bevel=.006)
    # Kirish eshigi: katta oynali devor, yog'och eshiklar
    B((5.6, .3, .35), 'oq', (0, -.05, POL + 3.6), .02)
    for x in (-2.8, 2.8): B((.4, .35, 3.6), 'oq', (x, -.05, POL + 1.8), .02)
    B((5.2, .02, 3.4), 'shisha', (0, .1, POL + 1.7), 0)
    for x in (-2.5, -1.35, 1.35, 2.5): B((.1, .12, 3.4), 'qora', (x, .08, POL + 1.7), .01)
    B((5.2, .12, .1), 'qora', (0, .08, POL + 2.55), .01)
    for k in (-1, 1):
        B((1.26, .08, 2.45), 'yogoch', (k * .66, .02, POL + 1.25), .015); B((.62, .1, 1.35), 'shisha', (k * .66, .0, POL + 1.5), 0); B((.74, .1, .05), 'latun', (k * .66, -.02, POL + 2.2), .01); B((.74, .1, .05), 'latun', (k * .66, -.02, POL + .8), .01)
        cyl(.02, .7, M['latun'], (k * .14, -.1, POL + 1.15), bevel=0); B((.5, .2, 4), 'tosh', (k * 4.1, .1, POL + 2), .02)
    B((8, .1, 5), 'zal', (0, 7, POL + 2), 0); [B((.1, 7, 5), 'ichki', (k * 3.4, 3.6, POL + 2), 0) for k in (-1, 1)]; B((7, 7, .1), 'oq', (0, 3.6, POL + 3.7), 0); area((0, 3.2, POL + 3.4), (5, 4), 420, (1, .76, .5), (0, 3.2, 0)); B((8, 7, .05), tekstura((.4, .33, .25), rough=.15, bump=0), (0, 3.5, POL), 0)
    for x in (-1.6, 0, 1.6): B((.3, 4, .05), M['chiroq'][2], (x, 3.6, POL + 3.55), 0)
    for x in (-4.05, -1.9, 0, 1.9, 4.05): cyl(.16, .04, M['lampa'], (x, Y + 1.7, z - .02), bevel=0); area((x, Y + 1.7, z - .1), (.3, .3), 90, (1, .72, .45), (x, Y + 1.7, 0))

def barglar(markaz, nuqtalar, son, col, olcham=.11):
    """Barglar: minglab mayda qiyshiq to'rtburchak"""
    v, f = [], []
    for i in range(son):
        c = random.choice(nuqtalar); r = [max(-1.9, min(1.9, random.gauss(0, 1))) for _ in range(3)]; p = Vector(c[:3]) + Vector(r) * c[3]
        a = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized(); b = a.cross(Vector((random.random(), random.random(), random.random()))).normalized(); s = olcham * random.uniform(.6, 1.2)
        k = len(v); v += [p - a * s, p + b * s * .45, p + a * s, p - b * s * .45]; f.append((k, k + 1, k + 2, k + 3))
    me = bpy.data.meshes.new('b'); me.from_pydata([tuple(x) for x in v], [], f); m = oddiy(col, .5); I = m.node_tree.nodes['Principled BSDF'].inputs; I['Transmission Weight'].default_value = .0; I['Subsurface Weight'].default_value = .0
    n, l = m.node_tree.nodes, m.node_tree.links; oi = n.new('ShaderNodeNewGeometry'); mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*[c * .5 for c in col], 1); mx.inputs[7].default_value = (min(1, col[0] * 2.2), min(1, col[1] * 1.5), col[2], 1); l.new(oi.outputs['Random Per Island'], mx.inputs[0]); l.new(mx.outputs[2], I['Base Color'])
    return put(bpy.data.objects.new('b', me), m, markaz, smooth=False)

def daraxt(x, y, s=1.0, seed=1, col=(.045, .105, .025)):
    random.seed(seed); uch = []; po = tekstura((.13, .09, .06), rough=.9, bump=.8, scale=2)
    def shox(p, d, L, r, k):
        pts = [p]
        for i in range(4): d = (d + Vector((random.gauss(0, .13), random.gauss(0, .13), random.gauss(.05, .08)))).normalized(); pts.append(pts[-1] + d * L / 4)
        c = bpy.data.curves.new('s', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; c.bevel_resolution = 2; sp = c.splines.new('POLY'); sp.points.add(4)
        for i, (q, t) in enumerate(zip(sp.points, pts)): q.co = (*t, 1); q.radius = r * (1 - i * .09)
        put(bpy.data.objects.new('s', c), po, (x, y, 0))
        if k >= 2: uch.append((*pts[-1], .42 * s)); uch.append((*pts[2], .34 * s))
        if k < 4:
            for i in range(3 if k else 4):
                a = random.uniform(0, 6.28); t = random.uniform(.45, .85); n = (d * t + Vector((math.cos(a), math.sin(a), .15)) * .75).normalized(); shox(pts[random.choice([3, 4, 4]) if k else random.choice([3, 4])], n, L * random.uniform(.62, .78), r * .56, k + 1)
    shox(Vector((0, 0, 0)), Vector((0, 0, 1)), 3.0 * s, .19 * s, 0); barglar((x, y, 0), uch, int(42000 * min(s, 1.1)), col, .1)

def archa(x, y, h, seed):
    random.seed(seed); pts = []
    for i in range(60):
        t = i / 60; r = (1 - t) * h * .17
        for k in range(10): a = random.uniform(0, 6.28); q = r * math.sqrt(random.random()); pts.append((q * math.cos(a), q * math.sin(a), .25 + t * h, .09))
    barglar((x, y, 0), pts, int(9000 * h), (.02, .07, .035), .075)

def buta(x, y, w, d, h, seed=1):
    random.seed(seed); pts = [(random.uniform(-w / 2, w / 2), random.uniform(-d / 2, d / 2), random.uniform(.05, h), .03) for _ in range(3000)]; barglar((x, y, 0), pts, int(w * d * h * 9000), (.035, .1, .025), .05); B((w * .92, d * .85, h * .9), oddiy((.008, .015, .006), 1), (x, y, h * .45), 0)

def maysa(x0, x1, y0, y1, seed=2):
    random.seed(seed); B((x1 - x0, y1 - y0, .1), oddiy((.012, .03, .008), 1), ((x0 + x1) / 2, (y0 + y1) / 2, .04), 0); v, f = [], []; son = int((x1 - x0) * (y1 - y0) * 900)
    for i in range(min(son, 160000)):
        x, y = random.uniform(x0, x1), random.uniform(y0, y1); a = random.uniform(0, 3.14); h = random.uniform(.05, .12); w = .006; dx, dy = w * math.cos(a), w * math.sin(a); k = len(v); v += [(x - dx, y - dy, .08), (x + dx, y + dy, .08), (x + random.gauss(0, .03), y + random.gauss(0, .03), .08 + h)]; f.append((k, k + 1, k + 2))
    me = bpy.data.meshes.new('m'); me.from_pydata(v, [], f); put(bpy.data.objects.new('m', me), oddiy((.04, .12, .02), .6), smooth=False)
    for (cx, cy, sx, sy) in (((x0 + x1) / 2, y0, x1 - x0 + .3, .15), ((x0 + x1) / 2, y1, x1 - x0 + .3, .15), (x0, (y0 + y1) / 2, .15, y1 - y0), (x1, (y0 + y1) / 2, .15, y1 - y0)): B((sx, sy, .2), 'beton', (cx, cy, .08), .015)

def fonar(x, y):
    lathe([(.17, 0), (.17, .1), (.11, .16), (.09, .5), (.055, .6), (.045, 3.3), (.07, 3.36), (.05, 3.42)], M['qora'], (x, y, 0)); lathe([(.12, 0), (.19, .42), (.0, .43)], oddiy((1, .76, .48), .5, 0, 14), (x, y, 3.42)); lathe([(.25, 0), (.2, .07), (.05, .2), (0, .27)], M['qora'], (x, y, 3.85))
    p = bpy.data.lights.new('p', 'POINT'); p.energy = 170; p.color = (1, .7, .4); p.shadow_soft_size = .2; o = bpy.data.objects.new('p', p); o.location = (x, y, 3.1); asos.sc.collection.objects.link(o)

def orindiq(x, y, k):
    for i in range(4): B((.09, 1.9, .045), 'yogoch', (x + i * .115 * k, y, .46), .01)
    for i in range(3): box((.03, 1.9, .1), M['yogoch'], (x + (.47 + i * .03) * k, y, .62 + i * .14), (0, k * 12, 0), .01)
    for d in (-.75, .75): B((.5, .06, .44), 'qora', (x + .2 * k, y + d, .22), .01)

def bayroq(x, y, h, rasm):
    lathe([(.09, 0), (.08, .1), (.05, .2), (.04, h)], oddiy((.75, .76, .78), .25, 1), (x, y, 0)); ball(.09, M['latun'], (x, y, h + .06)); W, H = 2.6, 1.3; nx, nz = 40, 16; v, f, uv = [], [], []
    for i in range(nx + 1):
        for j in range(nz + 1): u, t = i / nx, j / nz; v.append((x + .05 + u * W * .93, y + .22 * u * math.sin(u * 8.5 + t * .9) + .05 * math.sin(u * 19), h - .1 - H + t * H - .28 * u * u + .04 * math.sin(u * 9))); uv.append((u, t))
    for i in range(nx):
        for j in range(nz): a = i * (nz + 1) + j; f.append((a, a + nz + 1, a + nz + 2, a + 1))
    me = bpy.data.meshes.new('by'); me.from_pydata(v, [], f); L = me.uv_layers.new()
    for lp in me.loops: L.data[lp.index].uv = uv[lp.vertex_index]
    m = oddiy((1, 1, 1), .7); n, l = m.node_tree.nodes, m.node_tree.links; t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(rasm); l.new(t.outputs[0], n['Principled BSDF'].inputs['Base Color']); l.new(t.outputs[0], n['Principled BSDF'].inputs['Emission Color']); n['Principled BSDF'].inputs['Emission Strength'].default_value = .12; put(bpy.data.objects.new('by', me), m)

def osmon():
    """Kechki osmon: ufqda iliq, tepada to'q ko'k, siyrak bulut"""
    w = asos.sc.world; n, l = w.node_tree.nodes, w.node_tree.links; n.clear(); out = n.new('ShaderNodeOutputWorld'); g = n.new('ShaderNodeTexCoord'); s = n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Generated'], s.inputs[0])
    r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = 0; e[0].color = (.55, .27, .13, 1); e[1].position = 1; e[1].color = (.006, .016, .06, 1)
    for p, c in ((.07, (.52, .27, .2, 1)), (.17, (.22, .19, .3, 1)), (.33, (.07, .12, .29, 1)), (.6, (.018, .042, .14, 1))): k = e.new(p); k.color = c
    l.new(s.outputs[2], r.inputs[0])
    mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.1, 1.1, 5.5); l.new(g.outputs['Generated'], mp.inputs[0]); nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.9; nz.inputs['Detail'].default_value = 10; nz.inputs['Roughness'].default_value = .58; nz.inputs['Distortion'].default_value = .5; l.new(mp.outputs[0], nz.inputs['Vector'])
    cr = n.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .5; cr.color_ramp.elements[1].position = .76; cr.color_ramp.elements[1].color = (.62, .62, .62, 1); l.new(nz.outputs[0], cr.inputs[0])
    cc = n.new('ShaderNodeValToRGB'); a = cc.color_ramp.elements; a[0].color = (.85, .36, .2, 1); a[1].position = .6; a[1].color = (.05, .06, .13, 1); k = a.new(.25); k.color = (.4, .2, .22, 1); l.new(s.outputs[2], cc.inputs[0])
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; l.new(cr.outputs[0], mx.inputs[0]); l.new(r.outputs[0], mx.inputs[6]); l.new(cc.outputs[0], mx.inputs[7])
    b = n.new('ShaderNodeBackground'); b.inputs[1].default_value = 1.15; l.new(mx.outputs[2], b.inputs[0]); l.new(b.outputs[0], out.inputs[0])

def quyosh(): 
    l = bpy.data.lights.new('q', 'SUN'); l.energy = .35; l.angle = .3; l.color = (.6, .72, 1); o = bpy.data.objects.new('q', l); o.rotation_euler = (math.radians(48), 0, math.radians(-28)); asos.sc.collection.objects.link(o)

def bayroq_rasmi(yol):
    """O'zbekiston bayrog'i (1000×500), numpy bilan"""
    import numpy as np
    W, H = 1000, 500; y, x = np.mgrid[0:H, 0:W]; a = np.ones((H, W, 4), np.float32); KOK, YASHIL, QIZIL = (0, .55, .73), (.1, .59, .24), (.78, .12, .16)
    a[y < 160, :3] = KOK; a[y > 340, :3] = YASHIL; a[((y >= 160) & (y < 170)) | ((y > 330) & (y <= 340)), :3] = QIZIL
    a[(x - 135) ** 2 + (y - 80) ** 2 < 46 ** 2, :3] = 1; a[(x - 155) ** 2 + (y - 80) ** 2 < 46 ** 2, :3] = KOK
    for n, cy in ((3, 42), (4, 79), (5, 116)):
        for i in range(n):
            dx, dy = x - (370 - i * 37), cy - y; t = np.abs((np.arctan2(dx, dy) + math.pi / 5) % (2 * math.pi / 5) - math.pi / 5); r = np.hypot(dx, dy)
            a[r * (math.sin(math.pi / 5) * .4 * np.cos(t) + (1 - .4 * math.cos(math.pi / 5)) * np.sin(t)) < 14 * .4 * math.sin(math.pi / 5), :3] = 1
    im = bpy.data.images.new('bayroq', W, H); im.pixels.foreach_set(a[::-1].ravel()); im.filepath_raw = yol; im.file_format = 'PNG'; im.save()

def sahna(papka):
    materiallar(); osmon(); quyosh()
    box((160, 120, .1), M['yolak'], (0, -30, -.05), bevel=0)
    qanot(-30.2, -6.2, 0, M['suvoq']); qanot(6.2, 36.2, 0, M['suvoq'])
    # O'rta blok: 3 qavat, tosh qoplama, tepada bir qavat balandroq
    n, p = 4, 12.4 / 4
    for q in (1, 2):
        for i in range(n): deraza(-6.2 + (i + .5) * p, -.5, POL + q * QAVAT + 1.95, 1.7, 2.2, True)
    H = QAVAT * 3 + 1.4
    for i in range(n + 1): w = p - 1.7 if 0 < i < n else (p - 1.7) / 2; B((w, .5, H - QAVAT), 'tosh', (-6.2 + i * p + (0 if 0 < i < n else w / 2 * (1 if i == 0 else -1)), -.25, POL + QAVAT + (H - QAVAT) / 2), .01)
    for a, b in ((POL + QAVAT - .1, POL + QAVAT + .85), (POL + QAVAT + 3.05, POL + QAVAT * 2 + .85), (POL + QAVAT * 2 + 3.05, POL + H)):
        for i in range(n): B((1.72, .5, b - a), 'tosh', (-6.2 + (i + .5) * p, -.25, (a + b) / 2), .01)
    for k in (-1, 1): B((1.6, .5, QAVAT), 'tosh', (k * 5.4, -.25, POL + QAVAT / 2), .01); B((.5, 12, H + POL), 'tosh', (k * 5.95, 5.8, (H + POL) / 2), .01)
    B((13, 1, .34), 'oq', (0, -.3, POL + H + .1), .04); B((13.5, 1.3, .16), 'oq', (0, -.35, POL + H + .36), .03); B((12.2, .4, .7), 'tosh', (0, -.1, POL + H + .8), .02); B((12.4, .5, .1), 'tom', (0, -.1, POL + H + 1.2), .02); B((12.4, .2, H), 'ichki', (0, 11, H / 2), 0)
    portik(); r = os.path.join(papka, 'bayroq.png'); bayroq_rasmi(r); bayroq(0, -.1, POL + H + 5.2, r)
    for k in (-1, 1):
        maysa(*((-21, -3.6) if k < 0 else (3.6, 21)), -25, -8, 2 + k); buta(k * 3.95, -16.5, .5, 16, .62, 5 + k); buta(k * 14.5, -2.2, 14, .9, .95, 9 + k)
        for y in (-22, -14.5): fonar(k * 4.9, y)
        for i, (x, y, h) in enumerate(((7.6, -4.2, 4.6), (9.3, -3.8, 3.5))): archa(k * x, y, h, 20 + i)
        orindiq(k * 3.1, -18.2, k)
    daraxt(-9.2, -13.5, 1.15, 11); daraxt(9.0, -14.5, 1.05, 23); daraxt(-17.5, -6, 1.25, 5); daraxt(17, -7, 1.2, 8); daraxt(29, -8, 1.5, 31); daraxt(-29, -8, 1.5, 32); buta(36, -9, 14, 3, 2.2, 40)

if __name__ == '__main__':
    sifat, papka, tur = float(sys.argv[1]), sys.argv[2], sys.argv[3]; os.makedirs(papka, exist_ok=True)
    w, h = (1080, 1500) if tur == 'tik' else (2000, 1250)
    new(round(w * min(1, sifat * 1.0)), round(h * min(1, sifat)), int(sys.argv[4]) if len(sys.argv) > 4 else 128)
    sahna(papka); s = asos.sc; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .45; s.cycles.max_bounces = 6; s.cycles.sample_clamp_indirect = 6
    if tur == 'tik': camera((0, -31.5, 1.75), (0, 0, 7.1), 30)
    else: camera((-3.5, -33, 1.75), (4.5, 0, 7.6), 27)
    c = s.camera.data; c.dof.use_dof = True; c.dof.focus_distance = 28; c.dof.aperture_fstop = 5.6
    save(os.path.join(papka, tur + '.png'))
