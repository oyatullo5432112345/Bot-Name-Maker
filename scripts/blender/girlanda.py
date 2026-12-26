# Tepada osilgan sharlar, g'udda va mevalar, sovg'a qutilari va qor kristallari (components/qish-bezak.tsx, winter-scene.tsx)
# Ishlatish: python girlanda.py <sifat> <papka> [nom ...]
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qish import *
import asos
QIZIL = (.52, .004, .012); TILLA = (1, .50, .07)

def shisha(col, r=.05, naqsh=None):
    """Yaltiroq shisha shar: rangi ichida, ustida lak. naqsh: 'burama' oltin chiziq yoki 'yulduz' mayda zarlar"""
    m = mat(col, r, .82, coat=1); n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; b.inputs['Coat Roughness'].default_value = .02
    if naqsh:
        tc = n.new('ShaderNodeTexCoord')
        if naqsh == 'burama':
            t = n.new('ShaderNodeTexWave'); t.bands_direction = 'Z'; t.inputs['Scale'].default_value = 2.1; t.inputs['Distortion'].default_value = 5; t.inputs['Detail'].default_value = 1; t.inputs['Detail Scale'].default_value = .8; lo, hi = .93, .95
        else:
            t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 26; t.inputs['Detail'].default_value = 1; lo, hi = .6, .63
        l.new(tc.outputs['Object'], t.inputs[0]); r_ = n.new('ShaderNodeValToRGB'); e = r_.color_ramp.elements; e[0].position, e[1].position = lo, hi; l.new(t.outputs['Fac' if naqsh != 'burama' else 1], r_.inputs[0])
        x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (*col, 1); x.inputs[7].default_value = (*TILLA, 1) if naqsh == 'burama' else (1, .85, .55, 1); l.new(r_.outputs[0], x.inputs[0]); l.new(x.outputs[2], b.inputs['Base Color'])
        q = n.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = .3; q.inputs[2].default_value = r; l.new(r_.outputs[0], q.inputs[0]); l.new(q.outputs[0], b.inputs['Roughness'])
    return m

def qopqoq(z, k=1):
    """O'yinchoqning tilla qopqog'i va halqasi"""
    g = mat(TILLA, .22, 1); lathe([(0, .0), (.075 * k, 0), (.08 * k, .02 * k), (.072 * k, .1 * k), (.05 * k, .115 * k), (0, .118 * k)], g, (0, 0, z), n=48, wave=.05, waves=16)
    tube([(.035 * k * math.cos(a), 0, z + .15 * k + .045 * k * math.sin(a)) for a in [i * math.pi / 6 for i in range(12)]], .009 * k, g, cyclic=True)

def tasma(P, W, m, chet, eni=(0, 0, 1), q=7):
    """Atlas tasma: P chiziq bo'ylab, har nuqtada eni W; chekkasida tilla hoshiya"""
    P = [Vector(p) for p in P]; k = len(P); v, f, mi = [], [], []; e0 = Vector(eni).normalized()
    for i, p in enumerate(P):
        d = (P[min(i + 1, k - 1)] - P[max(i - 1, 0)]).normalized(); e = (e0 - d * e0.dot(d)).normalized(); n_ = d.cross(e); w = W[i]
        for j in range(q): t = j / (q - 1) * 2 - 1; v.append(tuple(p + e * t * w / 2 + n_ * .045 * w * math.cos(t * 2.6)))
    for i in range(k - 1):
        for j in range(q - 1): a = i * q + j; f.append((a, a + 1, a + q + 1, a + q)); mi.append(1 if j in (0, q - 2) else 0)
    me = bpy.data.meshes.new('t'); me.from_pydata(v, [], f); me.materials.append(m); me.materials.append(chet); me.polygons.foreach_set('material_index', mi); [setattr(p, 'use_smooth', True) for p in me.polygons]
    o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 2; z = o.modifiers.new('z', 'SOLIDIFY'); z.thickness = .012; return o

def atlas(col): return mat(col, .38, .25, coat=.1, bump=240)

def bant(m, ch, s=1, dum=True, halqa=((1, .0), (-1, .0)), y=0):
    """Hajmli bant: har halqa markazdan chiqib, aylanib qaytadi"""
    def f():
        for q, qiya in halqa:
            P, W = [], []
            for i in range(17):
                t = i / 16; a = t * 2 * math.pi; r = math.sin(t * math.pi); x = q * (.52 * r ** .75); P.append((x, -.17 * math.sin(a) - .05 * r, qiya * abs(x) + .13 * r)); W.append(.09 + .25 * r ** .8)
            tasma(P, W, m, ch, (.12 * q, 0, 1))
        if dum:
            for q, l in ((1, 1.0), (-1, .86)):
                P = [(q * (.02 + .30 * t + .05 * math.sin(t * 7)), -.10 - .07 * math.sin(t * 6), -.03 - l * .86 * t) for t in [i / 11 for i in range(12)]]; tasma(P, [.08 + .15 * min(1, i / 4) for i in range(12)], m, ch, (1, 0, .25 * q))
        o = ball(.1, m, (0, -.12, .01), (1, .75, 1.15))
    return guruh(f, (0, y, 0), s)

def gubba(loc, s, rot, m, uch):
    """Archa g'uddasi: spiral bo'ylab tangachalar, uchlari qorli"""
    def f():
        cyl(.1, .62, m, (0, 0, .33), r2=.03, bevel=0); v0 = [(-.09, 0, 0), (.09, 0, 0), (.125, .12, .015), (.07, .19, .05), (0, .215, .075), (-.07, .19, .05), (-.125, .12, .015)]
        me = bpy.data.meshes.new('tg'); me.from_pydata(v0, [], [(0, 1, 2, 6), (2, 3, 5, 6), (3, 4, 5)]); me.materials.append(m); me.materials.append(uch); me.polygons[1].material_index = me.polygons[2].material_index = 0; me.polygons[2].material_index = 1
        for i in range(74):
            t = i / 73; r = math.sin(math.pi * (.13 + .80 * t)) ** .75; o = bpy.data.objects.new('tg', me); bpy.context.scene.collection.objects.link(o); a = i * 2.39996; k = .42 + .85 * r
            o.location = (.13 * r * math.cos(a), .13 * r * math.sin(a), .04 + .62 * t); o.rotation_euler = (math.radians(-22 + 62 * t), 0, a - math.pi / 2); o.scale = (k, k, k); z = o.modifiers.new('z', 'SOLIDIFY'); z.thickness = .022
    return guruh(f, loc, s, rot)

def mevalar(x, y, z, m, n=5, r=.052):
    for i in range(n): a = i * 2.4 + x * 3; ball(r * random.uniform(.85, 1.1), m, (x + .085 * math.cos(a) * (i > 0), y - .03 * (i % 2), z + .08 * math.sin(a) * (i > 0)))

# --- osilgan sharlar: ipi yuqorida, markazi past. Kadr balandligi 1.5, ildizi tepada
def shar(col, r):
    nur(); area((-2, -6, 1), (.7, 1.2), 120); ball(.42, shisha(col, r), (0, 0, .46)); qopqoq(.86, 1.2); cyl(.008, .5, mat(TILLA, .3, 1), (0, 0, 1.33), bevel=0); kadr(1.5, .75, 0)
def oy0(): shar((.30, .003, .012), .05)
def oy1(): shar((1, .52, .13), .22)
def oy2(): shar((.30, .003, .012), .33)
def oy3(): shar((1, .58, .20), .06)

# --- sovg'a qutilari
def qogoz(col, col2, tur):
    m = mat(col, .3, coat=.5); n, l = m.node_tree.nodes, m.node_tree.links; tc = n.new('ShaderNodeTexCoord'); b = n['Principled BSDF']
    if tur == 'yol': t = n.new('ShaderNodeTexWave'); t.bands_direction = 'DIAGONAL'; t.inputs['Scale'].default_value = 3.2; k, lo, hi = 1, .80, .84
    else: t = n.new('ShaderNodeTexVoronoi'); t.inputs['Scale'].default_value = 7.7 if tur == 'nuqta' else 6.5; t.inputs['Randomness'].default_value = 0 if tur == 'nuqta' else 1; k = 0; lo, hi = (.27, .30) if tur == 'nuqta' else (.19, .23)
    l.new(tc.outputs['Object'], t.inputs[0]); r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[1].position = lo, hi; e[0].color = (*(col if tur == 'yol' else col2), 1); e[1].color = (*(col2 if tur == 'yol' else col), 1); l.new(t.outputs[k], r.inputs[0]); l.new(r.outputs[0], b.inputs['Base Color']); return m
def quti2(col, col2, tur, tcol, hosh):
    p = qogoz(col, col2, tur); box((1.0, 1.0, .74), p, (0, 0, .37), bevel=.035); box((1.09, 1.09, .2), p, (0, 0, .8), bevel=.035); t, h = atlas(tcol), mat(hosh, .28, .9)
    for a in (0, 90):
        w = box((.2, 1.012, .75), t, (0, 0, .372), (0, 0, a), .012); box((.2, 1.104, .212), t, (0, 0, .801), (0, 0, a), .012)
        for q in (-1, 1): c = Matrix.Rotation(math.radians(a), 3, 'Z') @ Vector((q * .1, 0, 0)); box((.018, 1.02, .752), h, (c.x, c.y, .374), (0, 0, a), .006); box((.018, 1.112, .216), h, (c.x, c.y, .802), (0, 0, a), .006)
    guruh(lambda: bant(t, h, dum=False, halqa=((1, .35), (-1, .35))), (0, -.02, .93), .74, (-28, 0, 0)); guruh(lambda: bant(t, h, dum=False, halqa=((1, .5), (-1, .5))), (0, .05, .95), .62, (-22, 0, 82))
    for q in (-1, 1): tasma([(q * (.04 + .36 * s), -.10 - .3 * s, .915 + .035 * math.sin(s * 9)) for s in [i / 8 for i in range(9)]], [.09 + .1 * min(1, i / 3) for i in range(9)], t, h, (-.6 * q, 1, 0))
def sovga(*a): nur(); area((-3, -5, 6), (1.2, 1.2), 420, (1, .95, .88)); guruh(lambda: quti2(*a), rot=(0, 0, 28)); kadr(1.72, .62, 3.4)
def sovga0(): sovga((.50, .005, .014), (.95, .55, .16), 'nuqta', (.80, .42, .08), (1, .8, .45))
def sovga1(): sovga((.015, .075, .40), (.75, .85, 1), 'qor', (.82, .86, .93), (.7, .75, .85))
def sovga2(): sovga((.012, .19, .065), (.75, .42, .09), 'yol', QIZIL, TILLA)

# --- qor kristallari: olti qirrali, qirralari yorug'lik sindiradigan muz
def kristall(seed):
    random.seed(seed); nur(); bpy.context.scene.view_settings.exposure = .7; m = mat((.72, .88, 1), .06, .15, coat=1); m.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (.55, .8, 1, 1); m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = .28; C = bpy.context.scene.collection
    sh = [(t, random.uniform(.14, .34) * (1.15 - t * .55)) for t in ((.30, .48, .66, .82) if seed % 2 else (.36, .58, .80))]; el = random.uniform(.045, .06)
    def tayoq(a, b, w):
        a, b = Vector(a), Vector(b); d = (b - a).normalized(); s = Vector((-d.y, d.x, 0)) * w; z = Vector((0, 0, w * .8)); v = [a + s, a - s, a + z, b + s, b - s, b + z, b + d * w * 1.3]; me = bpy.data.meshes.new('t'); me.from_pydata([tuple(x) for x in v], [], [(0, 3, 5, 2), (1, 2, 5, 4), (3, 6, 5), (4, 5, 6), (0, 2, 1)]); return me
    obs = [tayoq((0, 0, 0), (0, .94, 0), el)] + [tayoq((0, t, 0), (q * l * .87, t + l * .5, 0), el * .72) for t, l in sh for q in (-1, 1)]
    if seed % 3 == 0: obs.append(tayoq((-.2, .24, 0), (.2, .24, 0), el * .7))
    for me in obs: me.materials.append(m)
    for k in range(6):
        for me in obs: o = bpy.data.objects.new('t', me); C.objects.link(o); o.rotation_euler = (0, 0, k * math.pi / 3)
    me = bpy.data.meshes.new('o'); r = .15; me.from_pydata([(0, 0, .09)] + [(r * math.cos(i * math.pi / 3), r * math.sin(i * math.pi / 3), .02) for i in range(6)], [], [(0, 1 + i, 1 + (i + 1) % 6) for i in range(6)]); me.materials.append(m); C.objects.link(bpy.data.objects.new('o', me))
    area((-3, 2, 3), (1.5, 1.5), 260, tgt=(0, 0, 0)); area((3, -1, 3), (1, 1), 90, (.6, .8, 1), (0, 0, 0)); camera((0, 0, 8), (0, 0, 0), ortho=2.16)
def qor0(): kristall(1)
def qor1(): kristall(2)
def qor2(): kristall(3)
def qor3(): kristall(6)
O2 = dict(**{f'oy{i}': (120, 120) for i in range(4)}, **{f'sovga{i}': (320, 320) for i in range(3)}, **{f'qor{i}': (96, 96) for i in range(4)})
if __name__ == "__main__":
    s, out = int(sys.argv[1]), sys.argv[2]
    for n in sys.argv[3:]: new(*O2[n], s, True); globals()[n](); save(f"{out}/{n}.png")
