# Tepadagi archa guirlandasi, osilgan o'yinchoqlar, sovg'a qutilari va qor kristallari (components/qish-bezak.tsx, winter-scene.tsx)
# Ishlatish: python girlanda.py <sifat> <papka> [nom ...]
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qish import *
import asos
L = 5.0  # guirlanda bir bo'lagining eni: chap va o'ng cheti ulanadi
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

def girlanda(lit):
    nur(); C = bpy.context.scene.collection; random.seed(5); Z = lambda x: -.13 * math.cos(2 * math.pi * x / L); shift = (-L, 0, L)
    sh = [igna_shox(k + 50) for k in range(5)]; ms = igna_mat(.62)
    for m in sh: [m.materials.append(x) for x in ms]
    # shoxlar: ichki zich qatlam, ustiga erkin uchlari chiqib turgan qatlam
    for i in range(190):
        x = (i / 190) * L - L / 2; q = i % 2 * 180; m = random.choice(sh); ust = i % 3 == 0; s = random.uniform(.34, .46) if ust else random.uniform(.40, .52); e = random.uniform(-58, 58) if ust else random.uniform(-30, 30); a = random.uniform(0, 360); y = random.uniform(-.16, .1)
        for d in shift:
            if abs(x + d) < L * .72: o = bpy.data.objects.new('g', m); C.objects.link(o); o.location = (x + d, y, Z(x)); o.rotation_euler = (math.radians(a), math.radians(e), math.radians(q)); o.scale = (s, s, s)
    cp = mat(TILLA, .25, 1); GM = mat((.20, .085, .035), .7, coat=.1, bump=30); GU = mat((.82, .84, .88), .8, coat=0); MV = mat((.55, .004, .008), .12, coat=1); BM, BC = atlas(QIZIL), mat(TILLA, .3, .9)
    sharlar = [(shisha(QIZIL), .115), (shisha(TILLA, .12), .10), (shisha((.8, .84, .92), .1), .085), (shisha(QIZIL, .3), .085)]
    for d in shift:
        for k, x in enumerate((-1.95, -.55, .95, 1.75)):
            if abs(x + d) < L * .72: gubba((x + d, -.27, Z(x) - .04 + .05 * (-1) ** k), .36, (62 + 14 * k, 0, 40 - 70 * k), GM, GU)
        for k in range(15):
            x = -2.2 + k * .315 + .05 * math.sin(k * 5); z = Z(x) + .15 * math.sin(k * 2.3); random.seed(k)
            if abs(x) > 2.12 or abs(x + d) > L * .72: continue
            if k % 3 == 1: mevalar(x + d, -.36, z, MV, 6)
            else: m, r = sharlar[k % 4]; ball(r, m, (x + d, -.34, z)); cyl(r * .3, r * .3, cp, (x + d, -.34, z + r * 1.04), bevel=.004)
        for k in range(20):
            x = (k + .5) / 20 * L - L / 2; z = Z(x) + .17 * math.sin(k * 1.9 + 1); on = k % 2 == lit
            if abs(x + d) < L * .72: ball(.021, mat((1, .56, .17), .2, emit=16 if on else 1.2), (x + d, -.42, z)); 
            if on and abs(x + d) < L * .72: ball(.036, mat((1, .5, .13), .2, trans=.9, emit=1.1), (x + d, -.42, z))
        if d: guruh(lambda: bant(BM, BC), (d / 2, -.42, Z(L / 2) + .10), .66)
    kadr(L, -.02, 0)
def gir0(): girlanda(0)
def gir1(): girlanda(1)

# --- osilgan o'yinchoqlar: ipi yuqorida, markazi past. Kadr balandligi 1.5, ildizi tepada
def osma(fn):
    nur(); bpy.context.scene.view_settings.exposure = .55; area((-2, -6, 1), (.7, 1.2), 160); fn(); cyl(.006, .5, mat(TILLA, .3, 1), (0, 0, 1.36), bevel=0); kadr(1.5, .75, 0)
def oy0():
    def f(): ball(.42, shisha(QIZIL, .05, 'burama'), (0, 0, .46), rot=(12, 18, 0)); qopqoq(.86, 1.35)
    osma(f)
def oy1():
    def f():
        m = shisha(TILLA, .16); r = [(0, .02)] + [(.40 * math.sin(a) ** .9 * (1 + .1 * math.sin(a * 2)), .45 - .43 * math.cos(a)) for a in [i * math.pi / 24 for i in range(1, 24)]] + [(0, .88)]; lathe(r, m, n=144, wave=.045, waves=12); qopqoq(.86, 1.35)
    osma(f)
def oy2():
    def f():
        m = shisha(TILLA, .1); v = [(0, -.13, 0), (0, .13, 0)] + [((.46 if i % 2 == 0 else .20) * math.sin(i * math.pi / 5), 0, (.46 if i % 2 == 0 else .20) * math.cos(i * math.pi / 5)) for i in range(10)]
        me = bpy.data.meshes.new('y'); me.from_pydata(v, [], [(0, 2 + i, 2 + (i + 1) % 10) for i in range(10)] + [(1, 2 + (i + 1) % 10, 2 + i) for i in range(10)]); put(bpy.data.objects.new('y', me), m, (0, 0, .47), (0, 0, 24), smooth=False); area((3, -3, 2), (1, 1), 200, (1, .9, .7), (0, 0, .5)); qopqoq(.9, .9)
    osma(f)
def oy3():
    def f():
        g = shisha(TILLA, .1); lathe([(0, .74), (.10, .735), (.17, .68), (.205, .58), (.225, .42), (.27, .28), (.36, .17), (.385, .135), (.375, .115), (.34, .14), (.24, .27), (.0, .3)], g, n=96); ball(.085, g, (0, -.02, .12)); tube([(.052 * math.cos(a), 0, .79 + .055 * math.sin(a)) for a in [i * math.pi / 6 for i in range(12)]], .014, g, cyclic=True); tube([(0, 0, .84), (0, 0, 1), (0, 0, 1.2)], .006, g)
        guruh(lambda: bant(atlas(QIZIL), mat(TILLA, .3, .9)), (0, -.2, .74), .52)
    osma(f)
def oy4():
    def f():
        a, b = mat((.62, .006, .014), .1, coat=1), mat((.9, .92, .95), .12, coat=1); P = [(.13, 0, .06 + .66 * t) for t in [i / 90 for i in range(91)]] + [(-.05 + .18 * math.cos(x), 0, .72 + .18 * math.sin(x)) for x in [i * math.pi * 1.08 / 80 for i in range(1, 81)]]
        k = 10; v, fs, mi = [], [], []; n = len(P); K = 48
        for i, p in enumerate(P):
            d = (Vector(P[min(i + 1, n - 1)]) - Vector(P[max(i - 1, 0)])).normalized(); u = Vector((0, 1, 0)); w = d.cross(u); e = .072 * (1 if 0 < i < n - 1 else .55)
            for j in range(K): q = j / K * 2 * math.pi; v.append(tuple(Vector(p) + (u * math.cos(q) + w * math.sin(q)) * e))
        for i in range(n - 1):
            for j in range(K): fs.append((i * K + j, i * K + (j + 1) % K, (i + 1) * K + (j + 1) % K, (i + 1) * K + j)); mi.append(((j + int(i * .55)) // 12) % 2)
        fs += [tuple(range(K)), tuple((n - 1) * K + j for j in range(K))]; mi += [0, 0]; me = bpy.data.meshes.new('k'); me.from_pydata(v, [], fs); me.materials.append(a); me.materials.append(b); me.polygons.foreach_set('material_index', mi); [setattr(p, 'use_smooth', True) for p in me.polygons]
        o = bpy.data.objects.new('k', me); bpy.context.scene.collection.objects.link(o); guruh(lambda: bant(atlas((.01, .16, .05)), mat(TILLA, .3, .9)), (.13, -.1, .56), .42); tube([(0, 0, .9), (0, 0, 1.02), (0, 0, 1.15)], .006, mat(TILLA, .3, 1))
    osma(f)
def oy5():
    def f():
        ball(.42, shisha((.02, .13, .50), .08, 'zar'), (0, 0, .46)); w = mat((.88, .93, 1), .7, coat=0, bump=70); o = ball(.432, w, (0, 0, .46)); bm = bmesh.new(); bm.from_mesh(o.data)
        from mathutils import noise
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < .20 + .13 * noise.noise(Vector((v.co.x * 7, v.co.y * 7, 1)))], context='VERTS'); bm.to_mesh(o.data); bm.free(); z = o.modifiers.new('z', 'SOLIDIFY'); z.thickness = .035; z.offset = 1; s = o.modifiers.new('s', 'SUBSURF'); s.render_levels = 2; qopqoq(.88, 1.35)
    osma(f)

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
O2 = dict(gir0=(1440, 288), gir1=(1440, 288), **{f'oy{i}': (220, 220) for i in range(6)}, **{f'sovga{i}': (320, 320) for i in range(3)}, **{f'qor{i}': (96, 96) for i in range(4)})
if __name__ == "__main__":
    s, out = int(sys.argv[1]), sys.argv[2]
    for n in sys.argv[3:]: new(*O2[n], s, True); globals()[n](); save(f"{out}/{n}.png")
