# Tanga do'koni bezaklari: profil ramkalari (400x400, shaffof) va fonlari (960x300).
# Ishlatish: python bezaklar.py <papka> [nom ...]; keyin webp: imagine/ramka/<nom>.webp, imagine/fon/<nom>.webp
import sys, math, random, os
import numpy as np, bpy
from mathutils import Vector, noise
import asos as a
from asos import mat, ball, cyl, tube, poly, area, camera, put, box, GOLD

P = sys.argv[1]; S = int(os.environ.get('SIFAT', 48)); os.makedirs(P, exist_ok=True)
R = 2.84  # kadr kengligi; surat radiusi 1, ya'ni ramka suratdan 21% tashqariga chiqadi

def surat(arr, nom):
    h, w = arr.shape[:2]; im = bpy.data.images.new(nom, w, h, float_buffer=False); px = np.ones((h, w, 4), np.float32); px[..., :3] = np.clip(arr, 0, 1); im.pixels.foreach_set(px[::-1].ravel()); im.pack(); return im
def saqla2d(arr, yol):
    a.new(8, 8, 1); im = surat(arr, 'x'); im.filepath_raw = yol; im.file_format = 'PNG'; im.save()
def rasmli(im, rough=.35, coat=.3, takror=(1, 1)):
    m = mat((1, 1, 1), rough, coat=coat); n, l = m.node_tree.nodes, m.node_tree.links
    t = n.new('ShaderNodeTexImage'); t.image = im; mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (*takror, 1); tc = n.new('ShaderNodeTexCoord')
    l.new(tc.outputs['UV'], mp.inputs[0]); l.new(mp.outputs[0], t.inputs[0]); l.new(t.outputs[0], n['Principled BSDF'].inputs['Base Color']); return m
def halqa(r, q, m, z=0, sq=1):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=q, major_segments=160, minor_segments=24, location=(0, 0, z)); o = bpy.context.object; o.scale = (1, 1, sq); o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o
def bosh(kuch=1):
    a.new(400, 400, S, True); camera((0, 0, 10), (0, 0, 0), ortho=R)
    area((-3, 4, 5), (2, 2), 420 * kuch, (1, .93, .82), (0, 0, 0)); area((4, 1, 4), (1, 4), 220 * kuch, (.7, .82, 1), (0, 0, 0)); area((0, -4, 4), (4, 1), 160 * kuch, (1, 1, 1), (0, 0, 0))
def nuq(b, r, z=0): return (r * math.sin(math.radians(b)), r * math.cos(math.radians(b)), z)  # b: tepadan soat yo'nalishida

def gulchambar():
    bosh(); g = mat((1, .5, .07), .2, 1); halqa(1.08, .03, g)
    for t in (-1, 1):
        for i in range(17):
            b = 172 - i * 9.2; k = .8 + .3 * math.sin(i / 16 * math.pi)
            for d, z in ((26, .05), (-26, .03)):
                r = 1.08 + (.07 if d > 0 else -.02)
                x, y, _ = nuq(t * (b - 3), r, 0); o = ball(1, g, (x, y, z), (.045 * k, .125 * k, .018)); o.rotation_euler = (0, math.radians(18 if d > 0 else -18), math.radians(-(t * b) + t * (0 if d > 0 else 0) + (180 if t > 0 else 180) + t * -d + 90 * t))
            if i % 4 == 2: ball(.032, mat((.8, .02, .04), .12, coat=1), nuq(t * b, 1.09, .1))
    for t in (-1, 1): poly([(0, 0), (t * .2, -.05), (t * .26, -.16), (t * .14, -.13), (t * .05, -.1)], .03, mat((.7, .02, .05), .35), (0, -1.12, .12), (0, 0, 0), .01)
    ball(.06, mat((.75, .02, .05), .15, coat=1), (0, -1.13, .15))

def muz():
    bosh(1.2); random.seed(4); m = mat((.16, .55, 1), .08, .25, coat=1, emit=.35); q = mat((.93, .97, 1), .5, coat=.1, emit=.25); halqa(1.07, .06, m)
    for i in range(44):
        b = i * 360 / 44 + random.uniform(-2, 2); l = random.uniform(.1, .3) * (1.0 if i % 4 else 1.15); r = random.uniform(.035, .06); x, y, _ = nuq(b, 1.07 + l / 2, random.uniform(-.02, .05))
        cyl(r, l, m, (x, y, .03), (-90, 0, -b + random.uniform(-14, 14)), .004, r2=.002, seg=6)
    for i in range(46):
        b = random.uniform(-80, 80) if i < 32 else random.uniform(0, 360); s = random.uniform(.03, .06); ball(s, q, nuq(b, 1.07 + random.uniform(-.02, .03), .06), (1.3, 1, .7))

def ikat(w=1200, h=600):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); rng = np.random.default_rng(3)
    ipak = np.convolve(rng.normal(0, 1, w + 40), np.ones(3) / 3, 'same')[:w] * 9 + np.interp(np.arange(w), np.arange(0, w + 30, 30), rng.normal(0, 7, w // 30 + 1))
    yy = y + ipak[None, :]; T = 200.; u = np.abs((x % T) - T / 2) / (T / 2); v = (yy % 300) / 300.
    d = np.abs(v - .5) * 2 + u * .85; rang = np.array([[.93, .9, .8], [.75, .03, .09], [.98, .72, .06], [.03, .1, .38], [.02, .5, .45], [.93, .9, .8]], np.float32)
    k = np.clip(d / 1.85 * 6, 0, 5.999); i = k.astype(int); f = np.clip((k - i - .78) / .22, 0, 1)[..., None]; out = rang[i] * (1 - f) + rang[np.minimum(i + 1, 5)] * f
    return out * (1 + .10 * np.sin(x * 2.1))[..., None]

def atlas_ramka():
    bosh(); im = surat(ikat(), 'ikat'); halqa(1.11, .1, rasmli(im, .3, .5, (5, 1)), sq=.6); g = mat((1, .5, .07), .18, 1); halqa(1.01, .02, g, .02); halqa(1.215, .022, g, .02)
    for i in range(8): ball(.034, g, nuq(i * 45, 1.215, .04))

def kosmos():
    bosh(.8); random.seed(5); halqa(1.07, .045, mat((.05, .06, .5), .1, .6, coat=1)); halqa(1.07, .012, mat((.25, .55, 1), .3, emit=9), .05); halqa(1.17, .006, mat((.7, .5, 1), .3, emit=5), .01)
    def sayyora(b, r, q, c, c2, halqali=False):
        x, y, _ = nuq(b, r); m = mat(c, .45, coat=.3); n, l = m.node_tree.nodes, m.node_tree.links; w = n.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = 3; w.inputs['Distortion'].default_value = 2.2
        rp = n.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (*c, 1); rp.color_ramp.elements[1].color = (*c2, 1); rp.color_ramp.elements[0].position = .4; rp.color_ramp.elements[1].position = .62; tc = n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Generated'], w.inputs[0]); l.new(w.outputs[0], rp.inputs[0]); l.new(rp.outputs[0], n['Principled BSDF'].inputs['Base Color'])
        ball(q, m, (x, y, .25))
        if halqali:
            o = halqa(q * 1.65, q * .28, mat((.9, .7, .4), .5)); o.scale = (1, 1, .08); o.location = (x, y, .25); o.rotation_euler = (math.radians(62), math.radians(22), 0)
    sayyora(38, 1.12, .19, (.95, .45, .08), (.8, .75, .5), True); sayyora(232, 1.1, .16, (.02, .16, .6), (.05, .5, .22)); sayyora(135, 1.12, .1, (.75, .1, .04), (.95, .4, .15)); sayyora(302, 1.13, .085, (.4, .1, .8), (.9, .5, .9))
    for i in range(34): a.star(random.uniform(.018, .045), .012, mat((1, .85, .5), .3, emit=6), nuq(random.uniform(0, 360), random.uniform(1.03, 1.34), .1), (0, 0, random.uniform(0, 72)), .4, .003)

def olmos():
    bosh(1.3); k = mat((.85, .88, .95), .12, 1); halqa(1.03, .03, k); halqa(1.2, .03, k); halqa(1.115, .05, mat((.05, .08, .2), .35, .8), -.03)
    for i in range(24):
        b = i * 15; kat = i % 6 == 0; r = .125 if kat else .078; x, y, _ = nuq(b, 1.115)
        m = mat((.01, .16, .95) if kat else (.55, .82, 1), .04, .3 if kat else .5, coat=1, emit=.5 if kat else .35)
        o = cyl(r, r * .55, m, (x, y, .06), (0, 0, -b), 0, r2=r * .55, seg=8)
        for p in o.data.polygons: p.use_smooth = False
        for q in range(4): c = math.radians(-b + 45 + q * 90); ball(.016, k, (x + r * 1.02 * math.cos(c), y + r * 1.02 * math.sin(c), .08))

def toj():
    bosh(); g = mat((1, .5, .07), .16, 1); n = 240
    for f in range(3): tube([((1.08 + .04 * math.cos(30 * t + f * 2.094)) * math.sin(t), (1.08 + .04 * math.cos(30 * t + f * 2.094)) * math.cos(t), .04 * math.sin(30 * t + f * 2.094)) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)], .03, g, cyclic=True)
    s = [(-.36, 0), (-.44, .3), (-.24, .15), (-.13, .36), (0, .17), (.13, .36), (.24, .15), (.44, .3), (.36, 0)]
    gt = mat((1, .52, .08), .5, .75, bump=30, emit=.12); poly(s, .1, gt, (0, 1.0, .16), (0, 0, 0), .025); box((.78, .1, .16), gt, (0, 1.0, .18), bevel=.03)
    for x, y, r, c in ((-.44, 1.32, .04, (.8, .02, .05)), (.44, 1.32, .04, (.8, .02, .05)), (-.13, 1.37, .035, (.02, .3, .9)), (.13, 1.37, .035, (.02, .3, .9)), (0, 1.14, .055, (.8, .02, .05)), (-.24, 1.0, .032, (.02, .6, .25)), (.24, 1.0, .032, (.02, .6, .25)), (0, 1.0, .036, (.9, .95, 1))): ball(r, mat(c, .08, coat=1), (x, min(y, 1.37), .27))

# ─── Fonlar ───
def koshin():
    a.new(960, 300, S); camera((.35, -.25, 10), (.35, .1, 0), ortho=6.4); area((-3, 3, 4), (3, 3), 620, (1, .92, .8), (0, 0, 0)); area((4, -2, 4), (2, 4), 260, (.7, .85, 1), (0, 0, 0))
    box((12, 8, .1), mat((.75, .5, .16), .6), (0, 0, -.12)); q = .5; r8 = q * math.cos(math.pi / 4) / math.cos(math.pi / 8); random.seed(2)
    st = [((q if i % 2 == 0 else r8) * math.cos(i * math.pi / 8), (q if i % 2 == 0 else r8) * math.sin(i * math.pi / 8)) for i in range(16)]; k = .955
    cr = set()
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        for x, y in st:
            if x * -sx >= -1e-6 and y * -sy >= -1e-6: cr.add((round(sx * q + x, 4), round(sy * q + y, 4)))
    cr = sorted(cr, key=lambda p: math.atan2(p[1], p[0]))
    kob, fir, oq, tilla = (.01, .045, .32), (.0, .33, .38), (.85, .86, .8), (.9, .5, .06)
    v = lambda c: mat([max(0, min(1, x * random.uniform(.75, 1.25))) for x in c], .16, coat=1, bump=5)
    for i in range(-4, 5):
        for j in range(-2, 3):
            poly([(x * k, y * k) for x, y in st], .1, v(kob), (i, j, 0), (0, 0, 0), .02); poly([(x * .62, y * .62) for x, y in st], .05, v(oq), (i, j, .07), (0, 0, 0), .012); poly([(x * .4, y * .4) for x, y in st], .05, v(fir), (i, j, .1), (0, 0, 22.5), .012); ball(.075, v(tilla), (i, j, .12), (1, 1, .5))
            poly([(x * .93, y * .93) for x, y in cr], .1, v(fir), (i + .5, j + .5, 0), (0, 0, 0), .02); poly([(x * .45, y * .45) for x, y in cr], .05, v(tilla), (i + .5, j + .5, .06), (0, 0, 0), .012)

def atlas():
    a.new(960, 300, S); camera((0, 0, 10), (0, 0, 0), ortho=6.4); area((-6, 3, 5), (5, 5), 900, (1, .94, .85), (0, 0, 0)); area((6, 3, 3), (3, 4), 260, (.8, .88, 1), (0, 0, 0))
    nx, ny = 420, 160; X = np.linspace(-4, 4, nx); Y = np.linspace(-1.6, 1.6, ny); vs = []
    for y in Y:
        for x in X: vs.append((x, y, .26 * math.sin(1.5 * x + .9 * y + 1.1 * math.sin(.8 * y + x * .4)) + .09 * math.sin(3.7 * x - 1.6 * y)))
    me = bpy.data.meshes.new('mato'); me.from_pydata(vs, [], [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]); uv = me.uv_layers.new()
    for l in me.loops: x, y, _ = vs[l.vertex_index]; uv.data[l.index].uv = (x / 8 + .5, y / 4 + .5)
    put(bpy.data.objects.new('mato', me), rasmli(surat(ikat(), 'ikat'), .42, .12, (1.5, 1.5)))

def togtong():
    a.new(960, 300, S); wd = a.sc.world.node_tree; n, l = wd.nodes, wd.links; bg = n['Background']
    tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); rp = n.new('ShaderNodeValToRGB'); l.new(tc.outputs['Generated'], sp.inputs[0]); l.new(sp.outputs[2], rp.inputs[0]); l.new(rp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.1
    e = rp.color_ramp.elements; e[0].position = 0; e[0].color = (1, .42, .16, 1); e[1].position = .4; e[1].color = (.05, .12, .42, 1); m1 = e.new(.1); m1.color = (.95, .5, .42, 1); m2 = e.new(.2); m2.color = (.4, .32, .6, 1)
    s = bpy.data.lights.new('q', 'SUN'); s.energy = 8; s.color = (1, .55, .28); s.angle = .02; o = bpy.data.objects.new('q', s); a.sc.collection.objects.link(o); o.rotation_euler = (math.radians(68), 0, math.radians(-62))
    nx, ny = 520, 260; vs = []
    for j in range(ny):
        y = 4 + j * .12
        for i in range(nx):
            x = (i / (nx - 1) - .5) * (14 + y * 1.6); h = noise.multi_fractal(Vector((x * .16 + 7.3, y * .16, 0)), 1, 2.1, 7) ; h2 = 1 - abs(noise.noise(Vector((x * .22 + 3, y * .22, 5)))) * 2
            vs.append((x, y, (h * .55 + h2 * 1.5 - .5) * min(1, max(0, (y - 6.5) / 9)) * 2.1 - .05 * (y < 7)))
    me = bpy.data.meshes.new('tog'); me.from_pydata(vs, [], [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)])
    m = mat((.06, .07, .1), .85, coat=0); n, l = m.node_tree.nodes, m.node_tree.links; g = n.new('ShaderNodeNewGeometry'); s1, s2 = n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'], s1.inputs[0]); l.new(g.outputs['Normal'], s2.inputs[0])
    A = n.new('ShaderNodeMapRange'); A.inputs[1].default_value = .7; A.inputs[2].default_value = 1.7; l.new(s1.outputs[2], A.inputs[0]); B = n.new('ShaderNodeMapRange'); B.inputs[1].default_value = .45; B.inputs[2].default_value = .7; l.new(s2.outputs[2], B.inputs[0]); M = n.new('ShaderNodeMath'); M.operation = 'MULTIPLY'; l.new(A.outputs[0], M.inputs[0]); l.new(B.outputs[0], M.inputs[1])
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (.07, .08, .12, 1); mx.inputs[7].default_value = (.9, .92, 1, 1); l.new(M.outputs[0], mx.inputs[0]); l.new(mx.outputs[2], n['Principled BSDF'].inputs['Base Color']); put(bpy.data.objects.new('tog', me), m)
    box((90, 40, .02), mat((.02, .04, .08), .06, coat=1, bump=.6), (0, 10, .02), bevel=0); camera((0, -5, 1.1), (0, 10, 1.75), 46)

def galaktika():
    rng = np.random.default_rng(8); H, W = 600, 1920; y, x = np.mgrid[0:H, 0:W].astype(np.float32); out = np.zeros((H, W, 3), np.float32) + np.array([.012, .014, .05])
    def tuman(okt=6, s0=5):
        o = np.zeros((H, W), np.float32)
        for k in range(okt):
            g = rng.random((s0 * 2 ** k + 2, 3 * s0 * 2 ** k + 2)).astype(np.float32); yy = y / H * (g.shape[0] - 2); xx = x / W * (g.shape[1] - 2); i, j = yy.astype(int), xx.astype(int); f, q = yy - i, xx - j; f = f * f * (3 - 2 * f); q = q * q * (3 - 2 * q)
            o += ((g[i, j] * (1 - q) + g[i, j + 1] * q) * (1 - f) + (g[i + 1, j] * (1 - q) + g[i + 1, j + 1] * q) * f) / 2 ** k
        return o / 2
    t1, t2 = tuman(), tuman(); out += (np.clip(t1 - .5, 0, 1) ** 1.4)[..., None] * np.array([.75, .16, .8]) * 1.7 + (np.clip(t2 - .5, 0, 1) ** 1.4)[..., None] * np.array([.08, .35, 1.]) * 1.9
    cx, cy = 1330, 300; X = (x - cx) * .93 + (y - cy) * .36; Y = (-(x - cx) * .36 + (y - cy) * .93) * 2.1; r = np.hypot(X, Y); th = np.arctan2(Y, X); q = .5 + .5 * np.cos(2 * (th - 2.6 * np.log(r / 40 + .4))); dis = np.exp(-r / 190)
    donli = .55 + .9 * tuman(7, 9); yor = dis * (.18 + 1.5 * q ** 2.2) * donli; aralash = np.clip(r / 260, 0, 1)[..., None]; out += yor[..., None] * ((1 - aralash) * np.array([1.2, .85, .55]) + aralash * np.array([.45, .6, 1.35])) * 1.25; out += np.exp(-(r / 46) ** 1.3)[..., None] * np.array([1.5, 1.2, .85])
    for n, s, k in ((2600, .8, .6), (260, 1.6, 1.), (26, 3.0, 1.5)):
        for _ in range(n):
            a_, b_ = rng.integers(12, W - 12), rng.integers(12, H - 12); c = np.array([[1, .85, .7], [.75, .85, 1], [1, 1, 1]][rng.integers(3)]) * k * rng.random(); z = 12; yy, xx = np.mgrid[-z:z, -z:z]; g = np.exp(-(xx ** 2 + yy ** 2) / (2 * s * s))
            if s > 2: g = g + .5 * np.exp(-np.abs(xx) / 4 - np.abs(yy) * 1.5) + .5 * np.exp(-np.abs(yy) / 4 - np.abs(xx) * 1.5)
            out[b_ - z:b_ + z, a_ - z:a_ + z] += g[..., None] * c
    out = 1 - np.exp(-out * 1.35); saqla2d((out[::2, ::2] + out[1::2, ::2] + out[::2, 1::2] + out[1::2, 1::2]) / 4, f'{P}/galaktika.png')

def dengiz():
    a.new(960, 300, S); random.seed(6); wd = a.sc.world.node_tree; n, l = wd.nodes, wd.links; bg = n['Background']; tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); rp = n.new('ShaderNodeValToRGB'); l.new(tc.outputs['Window'], sp.inputs[0]); l.new(sp.outputs[1], rp.inputs[0]); l.new(rp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1
    e = rp.color_ramp.elements; e[0].color = (.0, .045, .17, 1); e[1].color = (.12, .62, .85, 1); e.new(.6).color = (.01, .22, .5, 1); camera((0, -9, 1), (0, 0, 1.05), 50); area((0, -2, 6), (8, 5), 900, (.6, .9, 1), (0, 0, 0)); area((-4, -6, 3), (3, 3), 260, (1, .9, .75), (0, 0, .5))
    qum = box((16, 7, .3), mat((.55, .5, .36), .8, bump=3), (0, 1, -.35)); rang = [(.95, .2, .12), (.95, .45, .1), (.75, .1, .5), (.45, .15, .75), (.95, .75, .2)]
    for i in range(46):
        x = random.uniform(-3.7, 3.7); 
        if abs(x) < .9 and random.random() < .6: x = math.copysign(random.uniform(1.4, 3.7), x)
        y = random.uniform(-1, 2.4); m = mat([c * random.uniform(.7, 1) for c in random.choice(rang)], .5, bump=14); h = random.uniform(.35, 1.0); t = i % 3
        if t == 0:
            for _ in range(7):
                dx, dy = random.uniform(-.45, .45), random.uniform(-.2, .2); tube([(x, y, -.25), (x + dx * .4, y + dy, h * .4), (x + dx, y + dy, h * random.uniform(.7, 1.1))], .055, m); 
        elif t == 1: ball(random.uniform(.16, .34), m, (x, y, -.08), (1.2, 1, .8))
        else:
            for _ in range(5): q = random.uniform(.05, .1); cyl(q, h * random.uniform(.3, .7), m, (x + random.uniform(-.2, .2), y, 0), (0, random.uniform(-12, 12), 0), .02, r2=q * 1.3)
    for i in range(13):
        c = random.choice([((1, .32, .02), (1, .95, .85)), ((.98, .75, .05), (.05, .15, .6)), ((.05, .35, .95), (1, .8, .1))]); x, y, z, s = random.uniform(-3.3, 3.3), random.uniform(-1, 3), random.uniform(.9, 2.2), random.uniform(.12, .2); t = random.choice((-1, 1)); m = mat(c[0], .3, coat=.7); ball(s, m, (x, y, z), (1.25, .4, .75)); ball(s * .99, mat(c[1], .3), (x + t * s * .3, y, z), (.22, .44, .76))
        poly([(0, 0), (-t * s * .8, s * .55), (-t * s * .6, 0), (-t * s * .8, -s * .55)], .02, m, (x - t * s * 1.05, y, z), (90, 0, 0), .004); ball(s * .13, mat((.01, .01, .01), .1), (x + t * s * .85, y - s * .3, z + s * .12))
    for _ in range(60): ball(random.uniform(.015, .05), mat((.75, .93, 1), .03, coat=1, trans=.8), (random.uniform(-3.8, 3.8), random.uniform(-3, 1), random.uniform(.2, 2.3)))

def bahor():
    a.new(960, 300, S); random.seed(9); wd = a.sc.world.node_tree; n, l = wd.nodes, wd.links; bg = n['Background']; tc = n.new('ShaderNodeTexCoord'); nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.2; nz.inputs['Detail'].default_value = 0; rp = n.new('ShaderNodeValToRGB'); l.new(tc.outputs['Window'], nz.inputs[0]); l.new(nz.outputs[0], rp.inputs[0]); l.new(rp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .9
    e = rp.color_ramp.elements; e[0].position = .32; e[0].color = (.12, .42, .16, 1); e[1].position = .68; e[1].color = (.28, .6, .95, 1); e.new(.5).color = (.62, .82, .8, 1); camera((0, -9, 0), (0, 0, 0), 50); area((-4, -5, 5), (3, 3), 900, (1, .93, .8), (0, 0, 0)); area((4, -5, 1), (2, 4), 260, (.85, .92, 1), (0, 0, 0))
    a.sc.camera.data.dof.use_dof = True; a.sc.camera.data.dof.focus_distance = 9; a.sc.camera.data.dof.aperture_fstop = .22; yog = mat((.16, .075, .04), .8, coat=0, bump=9); pet = [mat((1, .72, .8), .5, coat=.1), mat((.98, .86, .9), .5, coat=.1), mat((.95, .5, .64), .5, coat=.1)]; sar = mat((1, .7, .08), .5)
    def gul(p, s, o):
        N = Vector((o[0], -1, o[1])).normalized(); q = N.to_track_quat('Z', 'Y'); t = random.uniform(0, 72); m = random.choice(pet)
        for i in range(5):
            b = math.radians(t + i * 72); lp = Vector((math.cos(b) * s * .62, math.sin(b) * s * .62, s * .13)); w = ball(1, m, Vector(p) + q @ lp); w.scale = (s * .52, s * .43, s * .06); w.rotation_mode = 'QUATERNION'; from mathutils import Quaternion; w.rotation_quaternion = q @ Quaternion((0, 0, 1), b) @ Quaternion((0, 1, 0), -.35)
        for i in range(9): b = i * .7; ball(s * .055, sar, Vector(p) + q @ Vector((math.cos(b) * s * .2, math.sin(b) * s * .2, s * .28)))
        ball(s * .12, mat((.75, .2, .3), .5), Vector(p) + q @ Vector((0, 0, s * .08)))
    def shox(p, q_, r, y):
        pts = [Vector(p).lerp(Vector(q_), t) + Vector((0, 0, .1 * math.sin(t * 7 + p[0]))) for t in np.linspace(0, 1, 9)]; tube([tuple(v) for v in pts], r, yog)
        for v in pts[1:]:
            for _ in range(3): s = random.uniform(.15, .25); gul((v.x + random.uniform(-.24, .24), v.y - .12, v.z + random.uniform(-.22, .22)), s, (random.uniform(-.5, .5), random.uniform(-.3, .5)))
            if random.random() < .5: ball(random.uniform(.05, .08), pet[2], (v.x + random.uniform(-.2, .2), v.y - .1, v.z + random.uniform(-.25, .25)), (.8, .8, 1.2))
    shox((3.9, 0, 1.15), (.9, 0, .35), .05, 0); shox((2.7, 0, .8), (1.1, 0, -.75), .03, 0); shox((-3.9, .3, -1.1), (-2.1, .3, -.25), .04, 0); shox((3.9, 2.2, -.6), (1.6, 2.2, .1), .05, 0); shox((-4.4, 2.6, 1.2), (-2.2, 2.6, .9), .05, 0)
    for _ in range(16): o = ball(1, pet[1], (random.uniform(-2.6, 1), random.uniform(-2, 2), random.uniform(-1, 1)), (.09, .065, .012), [random.uniform(0, 180) for _ in range(3)])

HAMMA = dict(gulchambar=gulchambar, muz=muz, atlas_ramka=atlas_ramka, kosmos=kosmos, olmos=olmos, toj=toj, koshin=koshin, atlas=atlas, togtong=togtong, galaktika=galaktika, dengiz=dengiz, bahor=bahor)
for nom in sys.argv[2:] or HAMMA:
    HAMMA[nom]()
    if nom != 'galaktika': a.save(f'{P}/{nom}.png')
