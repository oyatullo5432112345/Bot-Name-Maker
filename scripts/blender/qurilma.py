# Qurilma videolari uchun o'rnatish sahnalari. python qurilma.py <chiqish papkasi> <ekran rasmlari papkasi> [sahna ...]
# Har sahna: nechta kadr (harakat 0 dan 1 gacha) va yorliq qo'yiladigan nuqtalar (nuqtalar.json, 960x740 da)
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import asos
from asos import *
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler
W, H = 960, 740
OUT, EK = sys.argv[1], sys.argv[2]
METAL, QORA, OQ, SIM = (.62, .64, .67), (.012, .013, .016), (.85, .86, .87), (.02, .16, .62)
YASHIL, QIZIL, SARIQ = (.02, .55, .1), (.9, .03, .02), (1, .30, .0)
sil = lambda u: u * u * (3 - 2 * u)
ora = lambda u, a, b: sil(max(0, min(1, (u - a) / (b - a))))  # u dan a..b bo'lagi
ara = lambda p, q, u: tuple(a + (b - a) * u for a, b in zip(p, q))
NUQ = {}

def rasmli(yol, kuch=1.0, rough=.15):
    m = bpy.data.materials.new('r'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(yol, check_existing=True)
    b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Roughness'].default_value = rough
    l.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = kuch; return m
def ekran(w, h, yol, loc, rot=(90, 0, 0), kuch=1.0):
    me = bpy.data.meshes.new('e'); me.from_pydata([(-w/2, -h/2, 0), (w/2, -h/2, 0), (w/2, h/2, 0), (-w/2, h/2, 0)], [], [(0, 1, 2, 3)])
    u = me.uv_layers.new(); [setattr(u.data[i], 'uv', c) for i, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]
    return put(bpy.data.objects.new('e', me), rasmli(yol, kuch), loc, rot, smooth=False)
def plitka(c1, c2, k, rough=.25):
    m = mat(c1, rough, coat=.5); n, l = m.node_tree.nodes, m.node_tree.links
    tc = n.new('ShaderNodeTexCoord'); b = n.new('ShaderNodeTexBrick'); b.offset = 0; b.inputs['Scale'].default_value = 1
    b.inputs['Brick Width'].default_value = b.inputs['Row Height'].default_value = k; b.inputs['Mortar Size'].default_value = .004
    b.inputs['Color1'].default_value = (*c1, 1); b.inputs['Color2'].default_value = (*c2, 1); b.inputs['Mortar'].default_value = (*[x * .55 for x in c1], 1)
    l.new(tc.outputs['Object'], b.inputs[0]); l.new(b.outputs[0], n['Principled BSDF'].inputs['Base Color']); return m
def guruh(obs, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Bir nechta buyumni birga suradi va buradi"""
    e = bpy.data.objects.new('g', None); asos.sc.collection.objects.link(e)
    for o in obs: o.parent = e
    e.location = loc; e.rotation_euler = [math.radians(a) for a in rot]; return e
class Yig:  # shu blok ichida yasalganlarni guruhga yig'adi
    def __enter__(s): s.eski = set(asos.sc.objects); return s
    def __exit__(s, *a): s.obs = [o for o in asos.sc.objects if o not in s.eski and o.parent is None]
def quti(size, c, loc, bevel=.004, rot=(0, 0, 0), **k): return box(size, c if not isinstance(c, tuple) else mat(c, **k), loc, rot, bevel)

def xona(w=7, d=5, h=3.1, oyna=None, eshik=None, yon=True, oq=(.80, .78, .72), past=(.23, .36, .47)):
    """Maktab yo'lagi yoki xonasi: orqa devor y=d/2, old tomoni ochiq"""
    quti((w + 4, d + 6, .1), plitka((.52, .50, .46), (.47, .45, .41), .6), (0, -2, -.05), .001)
    dv, ps, pl = mat(oq, .75, coat=0, bump=120), mat(past, .45, coat=.2), mat((.88, .87, .84), .4)
    def devor(uz, joy, rot, teshik=None):
        with Yig() as g:
            if teshik:
                x, z, tw, th = teshik; L = x - tw/2 + uz/2; R = uz/2 - x - tw/2
                quti((L, .15, h), dv, (-uz/2 + L/2, 0, h/2), .001); quti((R, .15, h), dv, (uz/2 - R/2, 0, h/2), .001)
                quti((tw, .15, h - z - th), dv, (x, 0, (h + z + th)/2), .001)
                if z > 0: quti((tw, .15, z), dv, (x, 0, z/2), .001)
                for a, b in ([(-uz/2, x - tw/2), (x + tw/2, uz/2)] if z < 1 else [(-uz/2, uz/2)]):
                    quti((b - a, .012, 1.25), ps, ((a + b)/2, -.078, .625), .001); quti((b - a, .03, .1), pl, ((a + b)/2, -.09, .05), .004)
            else:
                quti((uz, .15, h), dv, (0, 0, h/2), .001); quti((uz, .012, 1.25), ps, (0, -.078, .625), .001); quti((uz, .03, .1), pl, (0, -.09, .05), .004)
        return guruh(g.obs, joy, (0, 0, rot))
    devor(w, (0, d/2 + .075, 0), 0, oyna or (eshik and (eshik, 0, 1.3, 2.25)))
    if yon: devor(d + 1, (-w/2 - .075, 0, 0), 90)
    if oyna:
        x, z, tw, th = oyna; r = mat((.9, .9, .9), .3)
        for a in (-tw/2, 0, tw/2): quti((.06, .08, th), r, (x + a, d/2 + .06, z + th/2))
        for b in (0, th): quti((tw + .06, .08, .06), r, (x, d/2 + .06, z + b))
        quti((tw + .3, .28, .04), r, (x, d/2 - .08, z - .04)); quti((tw + .5, .02, th + .5), mat((.75, .88, 1), emit=7), (x, d/2 + .9, z + th/2))
    if eshik is not None:
        yog, r = mat((.33, .15, .055), .4, wood=True), mat((.9, .9, .9), .3)
        for a in (-.68, .68): quti((.07, .2, 2.28), r, (eshik + a, d/2 + .05, 1.14))
        quti((1.43, .2, .07), r, (eshik, d/2 + .05, 2.29)); quti((3, .02, 3), mat((.8, .9, 1), emit=2.2), (eshik, d/2 + 1.2, 1.5))
        g = []
        with Yig() as y: quti((1.25, .05, 2.2), yog, (.625, 0, 1.12)); cyl(.018, .14, mat(METAL, .2, 1), (1.12, -.05, 1.05), (0, 90, 0), .004)
        guruh(y.obs, (eshik - .63, d/2 + .03, 0), (0, 0, 78))
    return dv
def yorug(k=1.0, issiq=(1, .93, .84)):
    k *= .62
    area((-2, -3.5, 3.4), (3, 2), 190 * k, issiq, (0, 1, 1)); area((2.4, -1.5, 3.3), (2, 2), 120 * k, (.9, .95, 1), (0, 1.5, .8)); area((0, 1.2, 3.05), (3, .5), 70 * k, issiq, (0, 1.2, 0))
    asos.sc.world.node_tree.nodes['Background'].inputs[1].default_value = .35 * k
def odam(x, y, rot=0, bo=1.7, kiyim=(.03, .12, .42), shim=(.03, .035, .06), sumka=None, soch=(.018, .012, .008), qiz=False):
    """Soddalashtirilgan odam: qurilma balandligi va masofasini ko'rsatish uchun"""
    teri = mat((.62, .36, .24), .5, coat=.05); k = mat(kiyim, .8, coat=0); s = mat(shim, .8, coat=0); so = mat(soch, .7, coat=.1); f = bo / 1.7; bosh = 1.0 if bo > 1.55 else 1.08
    with Yig() as g:
        for a, o in ((-1, .10), (1, -.08)):
            tube([(a * .085, 0, .88), (a * .09, -o * .5, .48), (a * .09, o * -1.4 + (.06 if o < 0 else 0), .1)], .068, s); ball(.075, mat((.9, .9, .92), .5), (a * .09, o * -1.6 - .04, .05), (.7, 1.5, .65))
            tube([(a * .2, 0, 1.36), (a * .255, .02 + o * .4, 1.12), (a * .25, -.08 + o * .9, .88)], .047, k); ball(.062, k, (a * .185, 0, 1.36), (1, .95, 1)); ball(.05, teri, (a * .25, -.09 + o * .95, .83))
        lathe([(0, 1.45), (.075, 1.45), (.17, 1.40), (.2, 1.30), (.185, 1.1), (.17, .95), (.18, .84), (0, .84)], k).scale = (1.05, .68, 1)
        if qiz: lathe([(.17, .97), (.27, .52), (0, .52)], s).scale = (1, .8, 1)
        cyl(.05, .13, teri, (0, 0, 1.48)); ball(.112 * bosh, teri, (0, -.01, 1.605), (.9, 1, 1.16)); ball(.118 * bosh, so, (0, .018, 1.64), (.95, 1.02, 1.05)); ball(.02, teri, (0, -.118 * bosh, 1.59), (.8, 1, 1.2))
        for a in (-1, 1): ball(.012, mat((.01, .01, .01), .1), (a * .038, -.102 * bosh, 1.625)); ball(.022, teri, (a * .103 * bosh, .0, 1.6), (.5, 1, 1.4))
        for z in (1.36,): tube([(-.05, -.075, 1.45), (0, -.107, 1.41), (.05, -.075, 1.45)], .012, mat(OQ, .7))
        if qiz: ball(.06, so, (0, .15, 1.62), (1, 1, 1.3)); tube([(0, .17, 1.6), (0, .2, 1.4), (0, .17, 1.22)], .03, so)
        if sumka:
            c = mat(sumka, .7, coat=0, bump=60); box((.3, .15, .4), c, (0, .2, 1.18), bevel=.06); box((.22, .05, .2), c, (0, .29, 1.08), bevel=.024)
            for a in (-1, 1): tube([(a * .11, .13, 1.38), (a * .12, -.02, 1.45), (a * .125, -.165, 1.3), (a * .13, -.13, 1.05), (a * .13, .12, 1.02)], .014, c)
    e = guruh(g.obs, (x, y, 0), (0, 0, rot)); e.scale = (f, f, f); return e
def terminal(ek='terminal', kuch=1.4):
    """Yuz taniydigan qurilma, markazi (0,0,0), ekrani -Y ga qaraydi. Balandligi 23 sm"""
    with Yig() as g:
        quti((.112, .024, .232), mat(QORA, .12, coat=1), (0, 0, 0), .009); quti((.104, .02, .222), mat((.12, .125, .13), .3, .6), (0, .012, 0), .006)
        ekran(.098, .164, f'{EK}/{ek}.png', (0, -.0125, -.012), kuch=kuch)
        for x in (-.018, .018): cyl(.0085, .004, mat((.02, .02, .05), .03, coat=1), (x, -.0125, .096), (90, 0, 0), .001); cyl(.0048, .005, mat((.0, .0, .02), .02), (x, -.0135, .096), (90, 0, 0), .001)
        cyl(.004, .003, mat((1, 1, 1), emit=6), (.04, -.0125, .096), (90, 0, 0), .0005)
    return g.obs
def turniket(x=0, y=0, tb=True, ek='terminal', qol=0):
    m, q = mat(METAL, .28, 1, .2), mat(QORA, .25)
    quti((.26, 1.15, .96), m, (x, y, .5), .03); quti((.285, 1.19, .045), q, (x, y, .995), .015); quti((.2, .8, .02), mat(QORA, .5), (x, y, .01), .003)
    quti((.02, .5, .3), q, (x + .131, y, .62), .006); quti((.264, .3, .55), mat((.5, .52, .55), .35, 1), (x, y - .3, .4), .01)
    c = (x + .15, y, .74); ball(.075, q, c, (.8, 1, 1))
    for i in range(3):
        a = math.radians(qol + i * 120); d = Vector((.62, .78 * math.sin(a), .78 * math.cos(a) * 1.0)); d = Vector((1, 0, 0)) * .0 + Vector((.577, .816 * math.sin(a), .816 * math.cos(a)))
        # bitta qo'li gorizontal turadi, qolgan ikkitasi pastga
        R = Euler((0, math.radians(35.26 + 90 - 90), 0)).to_matrix(); d = R @ d; p = Vector(c); tube([tuple(p), tuple(p + d * .25), tuple(p + d * .56)], .019, m)
    quti((.03, .1, .012), mat(YASHIL, emit=5), (x, y - .5, 1.02), .003)
    if tb: cyl(.022, .36, m, (x, y - .3, 1.18), bevel=.004); cyl(.05, .015, m, (x, y - .3, 1.024), bevel=.004); guruh(terminal(ek), (x, y - .33, 1.45), (-12, 0, 0))
def tosiq(x, y, uz=.9):
    m = mat(METAL, .25, 1, .2)
    for a in (-uz/2, uz/2): cyl(.024, 1, m, (x + a, y, .5), bevel=.004); cyl(.05, .015, m, (x + a, y, .01), bevel=.003)
    for z in (.35, .65, .95): cyl(.017, uz, m, (x, y, z), (0, 90, 0), .002)
def strelka(pts, r=.022, c=SARIQ, bosh=True):
    m = mat(c, .5, emit=.3); tube(pts, r, m)
    if bosh: d = Vector(pts[-1]) - Vector(pts[-2]); o = cyl(r * 3.2, r * 7, m, tuple(Vector(pts[-1]) + d.normalized() * r * 2), bevel=0, r2=.0005); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
def olcham(x, y, z0, z1):
    strelka([(x, y, (z0 + z1)/2), (x, y, z1 - .3), (x, y, z1 - .09)], .011); strelka([(x, y, (z0 + z1)/2), (x, y, z0 + .3), (x, y, z0 + .09)], .011)
    for z in (z0, z1): quti((.26, .02, .008), mat(SARIQ, emit=.3), (x, y, z), .001)
def gosim(p, ucdir=(0, 0, 1), c=SIM):
    """Tarmoq simining uchi (RJ45), p: uchi, ucdir: tiqiladigan yo'nalish"""
    with Yig() as g:
        t = mat((.8, .9, .95), .06, trans=.75, coat=1); quti((.0117, .0065, .021), t, (0, 0, -.0105), .0008); quti((.004, .003, .014), t, (0, -.0048, -.011), .0004, (-8, 0, 0))
        for i in range(8): quti((.0006, .0005, .006), mat(GOLD, .2, 1), (-.0042 + i * .0012, -.0033, -.004), .0001)
        quti((.013, .008, .02), mat(c, .5), (0, 0, -.03), .002); cyl(.0028, .02, mat(c, .5), (0, 0, -.048), bevel=0)
    e = guruh(g.obs, p); e.rotation_euler = Vector(ucdir).to_track_quat('Z', 'Y').to_euler(); return e
def port(x, y, z, k=1, yon=False, nur=None):
    quti((.0165 * k, .002, .014 * k), mat((.55, .56, .58), .3, 1), (x, y, z), .0005); quti((.0125 * k, .003, .009 * k), mat((.003, .003, .003), .9), (x, y - .0006, z), .0003)
    for a in (-1, 1): quti((.0025 * k, .003, .0018 * k), mat(nur or (.05, .06, .05), .4, emit=9 if nur else 0), (x + a * .005 * k, y - .0012, z + .0098 * k), .0002)
def router(x=0, y=0, z=0, yongan=None, rot=0, k=1):
    """Orqa tomoni -Y ga qaraydi: WAN ko'k, LAN 1-4 sariq"""
    with Yig() as g:
        quti((.24, .13, .034), mat((.035, .037, .042), .35), (0, 0, .02), .008)
        for i in range(5): quti((.02, .0015, .020), mat((.03, .22, .75) if i == 0 else (.95, .6, .03), .5), (-.045 + i * .024, -.0655, .019), .0005); port(-.045 + i * .024, -.067, .0185, 1, nur=YASHIL if yongan == i else None)
        cyl(.0045, .004, mat((.0, .0, .0), .5), (-.095, -.066, .019), (90, 0, 0), .0004); cyl(.0015, .006, mat(METAL, .2, 1), (-.095, -.067, .019), (90, 0, 0), .0002)
        for a in (-.1, .1): cyl(.006, .17, mat((.03, .032, .036), .4), (a, .062, .1), (6, 0, 0), .002)
        for i in range(5): quti((.007, .002, .002), mat(YASHIL, emit=5), (-.04 + i * .02, .0, .0375), .0003)
    e = guruh(g.obs, (x, y, z), (0, 0, rot)); e.scale = (k, k, k); return e
def kommutator(x=0, y=0, z=0, yongan=(), rot=0):
    with Yig() as g:
        quti((.2, .1, .036), mat((.06, .065, .075), .35, .5), (0, 0, .02), .004)
        for i in range(8): port(-.077 + i * .021, -.051, .018, 1.1, nur=YASHIL if i in yongan else None)
    return guruh(g.obs, (x, y, z), (0, 0, rot))
def kamera_tan(ochiq=True):
    """Kuzatuv kamerasi (o'q shakli). Asosi (0,0,0) devorda, -Y ga chiqadi. Buriladigan qismi alohida guruh"""
    oq = mat(OQ, .3, coat=.6)
    with Yig() as a: cyl(.05, .022, oq, (0, -.011, 0), (90, 0, 0), .005); cyl(.016, .055, oq, (0, -.045, 0), (90, 0, 0), .004); ball(.024, oq, (0, -.078, 0))
    with Yig() as t:
        cyl(.041, .17, oq, (0, -.085, 0), (90, 0, 0), .006); quti((.09, .2, .008), oq, (0, -.1, .044), .003); cyl(.0385, .004, mat(QORA, .1, coat=1), (0, -.171, 0), (90, 0, 0), .001)
        cyl(.016, .006, mat((.03, .02, .06), .03, coat=1), (0, -.174, 0), (90, 0, 0), .002); cyl(.009, .008, mat((.0, .0, .015), .02, coat=1), (0, -.175, 0), (90, 0, 0), .002)
        for i in range(12): s = i * math.pi / 6; cyl(.0028, .003, mat((.12, .02, .02), .2), (.028 * math.cos(s), -.1735, .028 * math.sin(s)), (90, 0, 0), .0005)
    return a.obs, guruh(t.obs, (0, -.085, -.0))
def kam(loc, devor_rot=0, burilish=(-25, 0, 0), k=1):
    a, t = kamera_tan(); t.rotation_euler = [math.radians(v) for v in burilish]; e = guruh(a + [t], loc, (0, 0, devor_rot)); e.scale = (k, k, k); return t
def planshet(ek='kiosk', kuch=1.5):
    with Yig() as g:
        quti((.17, .009, .255), mat((.1, .105, .115), .25, .8), (0, 0, 0), .0042); quti((.166, .002, .251), mat((.004, .004, .005), .06, coat=1), (0, -.0042, 0), .0009)
        ekran(.156, .234, f'{EK}/{ek}.png', (0, -.0056, -.002), kuch=kuch); cyl(.0024, .002, mat((.02, .02, .06), .03), (0, -.0058, .121), (90, 0, 0), .0003)
    return g.obs
def ushlagich():
    q = mat((.02, .021, .024), .35)
    with Yig() as g:
        quti((.09, .012, .12), q, (0, .074, 0), .004); cyl(.018, .05, q, (0, .045, 0), (90, 0, 0), .004); quti((.12, .012, .16), q, (0, .014, 0), .005); quti((.034, .006, .28), q, (0, .012, 0), .002)
        for z in (-.045, .045): cyl(.006, .004, mat(METAL, .2, 1), (0, .0665, z), (90, 0, 0), .001)
        for s in (-1, 1): quti((.05, .03, .014), q, (0, 0, s * .134), .004); quti((.05, .008, .022), q, (0, -.0095, s * .128), .003)
    return g.obs
def rozetka(x, y, z, tiq=False):
    quti((.082, .012, .082), mat(OQ, .3), (x, y, z), .005); cyl(.021, .004, mat((.7, .71, .72), .4), (x, y - .006, z), (90, 0, 0), .001)
    for a in (-.0095, .0095): cyl(.0025, .003, mat((0, 0, 0)), (x + a, y - .008, z), (90, 0, 0), 0)
    if tiq: quti((.042, .045, .05), mat((.9, .9, .9), .35), (x, y - .03, z), .008)
def konus(p, q, ang, c=(.2, .75, 1), n=48):
    """Kamera ko'radigan joy: shaffof konus"""
    m = bpy.data.materials.new('k'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); mx = nt.nodes.new('ShaderNodeMixShader'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); em = nt.nodes.new('ShaderNodeEmission')
    em.inputs[0].default_value = (*c, 1); em.inputs[1].default_value = .9; mx.inputs[0].default_value = .16; nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0])
    d = Vector(q) - Vector(p); L = d.length; ob = cyl(.004, L, m, tuple((Vector(p) + Vector(q)) / 2), bevel=0, r2=L * math.tan(math.radians(ang)), seg=4 if n == 4 else 48); ob.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); ob.visible_shadow = False; return ob
def stol(w=3, d=1.6): quti((w, d, .05), mat((.42, .24, .12), .35, wood=True), (0, 0, -.025), .006); quti((w * 3, .05, 3), mat((.09, .16, .34), .8), (0, 2.2, .8), .001)
def studiya(k=1.0):
    area((-.7, -.6, 1.0), (.6, .6), 14 * k, (1, .92, .82), (0, 0, .05)); area((.8, -.3, .8), (.5, .8), 9 * k, (.85, .92, 1), (0, 0, .05)); area((0, .8, .7), (1.2, .3), 8 * k, (1, 1, 1), (0, 0, .1)); asos.sc.world.node_tree.nodes['Background'].inputs[1].default_value = .45
def kompyuter(x, y, z=0, ek='dastur', rot=0):
    with Yig() as g:
        q = mat((.02, .021, .024), .3); quti((.54, .022, .32), q, (0, 0, .28), .006); ekran(.52, .295, f'{EK}/{ek}.png', (0, -.0118, .283), kuch=1.2)
        quti((.05, .02, .14), q, (0, .02, .08), .004); quti((.22, .16, .012), q, (0, .02, .006), .004); quti((.42, .13, .014), q, (0, -.24, .008), .004)
        for r in range(4): quti((.39, .021, .004), mat((.07, .072, .08), .5), (0, -.2 - r * .027, .016), .001)
        quti((.17, .36, .36), q, (.42, .05, .18), .008); cyl(.007, .003, mat(YASHIL, emit=5), (.42, -.131, .32), (90, 0, 0), .0004)
    return guruh(g.obs, (x, y, z), (0, 0, rot))
def noutbuk(x, y, z=0, ek='bosh', rot=0):
    with Yig() as g:
        m = mat((.5, .52, .55), .3, .9); quti((.34, .23, .014), m, (0, 0, .008), .005); quti((.29, .1, .002), mat((.03, .03, .035), .6), (0, .03, .0155), .0005); quti((.1, .06, .001), mat((.42, .43, .46), .3, .8), (0, -.07, .0155), .0003)
        with Yig() as e: quti((.34, .008, .22), m, (0, 0, .11), .003); ekran(.325, .203, f'{EK}/{ek}.png', (0, -.0045, .112), kuch=1.2)
        guruh(e.obs, (0, .115, .012), (-16, 0, 0))
    return guruh(g.obs, (x, y, z), (0, 0, rot))
def halqa_sim(x, y, z=.006, r=.09, c=SIM):
    m = mat(c, .5); tube([((r - .004 * (i // 24 % 3)) * math.cos(i * math.pi / 12) + x, (r - .004 * (i // 24 % 3)) * math.sin(i * math.pi / 12) + y, z + .0022 * i / 12) for i in range(110)], .0032, m)
def dostlar(y=1.4): quti((1.5, .03, .9), mat((.42, .25, .12), .5, wood=True), (-1.9, 2.46, 1.75), .01); quti((1.4, .035, .8), mat((.06, .27, .2), .85), (-1.9, 2.455, 1.75), .004); [quti((.24, .005, .3), mat(c, .8), (x, 2.43, z), .001, (0, r, 0)) for x, z, r, c in ((-2.35, 1.85, 3, (.9, .87, .7)), (-2.0, 1.68, -4, (.8, .88, .92)), (-1.65, 1.86, 2, (.92, .8, .74)), (-1.38, 1.7, -2, (.82, .9, .78)))]

S = {}
def sahna(n=1):
    def r(f): S[f.__name__] = (f, n); return f
    return r

# ── Turniket ────────────────────────────────────────────────────────────────
@sahna()
def t_umumiy(u):
    xona(eshik=1.6); yorug(); dostlar(); turniket(-.35, .3); tosiq(-1.15, .3, 1.0); tosiq(1.05, .3, .5); odam(.1, -.75, 180, 1.45, sumka=(.6, .05, .04)); odam(.35, 1.9, 10, 1.5, (.75, .76, .8), sumka=(.02, .2, .4), qiz=True)
    camera((1.9, -4.1, 1.95), (.05, .3, .95), 38)
@sahna()
def t_kerak(u):
    stol(); studiya(); guruh(terminal(), (-.24, .1, .125), (-14, 0, 12)); quti((.09, .07, .006), mat((.1, .1, .11), .4), (-.24, .15, .004), .002)
    router(.06, .14, rot=180); noutbuk(.36, .1, rot=-18); halqa_sim(-.02, -.14); gosim((.09, -.19, .008), (1, -.3, 0)); camera((0, -.92, .62), (.05, .03, .06), 44)
    return dict(terminal=(-.24, .1, .28), router=(.06, .14, .2), noutbuk=(.38, .2, .27), kabel=(-.02, -.24, .0))
@sahna()
def t_joy(u):
    xona(w=8, d=6, eshik=-.3); yorug(1.15); turniket(-.75, .2); tosiq(-1.75, .2, 1.4); tosiq(.45, .2, .7); tosiq(-3.1, .2, 1.1)
    for x in (.95, 2.95): quti((.09, .09, 1.0), mat(SARIQ, .5), (x, .2, .5), .01)
    quti((1.85, .05, .06), mat(YASHIL, .5, emit=.6), (1.95, .2, .95), .01); odam(-.3, -.95, 180, 1.4, sumka=(.6, .05, .04)); odam(-.3, -1.9, 180, 1.35, (.8, .8, .82), sumka=(.02, .25, .1), qiz=True)
    strelka([(.25, -3.0, .03), (.25, -2.2, .03), (.25, -.9, .03)], .03); strelka([(1.95, -1.6, .03), (1.95, -.4, .03), (1.95, 1.4, .03)], .03, YASHIL)
    camera((.7, -6.0, 4.6), (-.1, .35, .3), 40); return dict(turniket=(-.75, .2, 1.65), tosiq=(-2.2, .2, 1.05), chiqish=(1.95, .2, 1.05), kirish=(.25, -2.6, .1))
@sahna()
def t_baland(u):
    xona(yon=False); yorug(); quti((.1, 6, 3.1), mat((.80, .78, .72), .75, coat=0, bump=120), (-2.2, 0, 1.55), .001); quti((.12, 6, 1.25), mat((.23, .36, .47), .45), (-2.2, 0, .625), .001); turniket(0, .6); odam(-.05, -.75, 180, 1.62); ob = asos.sc.objects
    olcham(.62, .27, 0, 1.45); quti((.6, .006, .006), mat(SARIQ, emit=.3), (.32, .27, 1.45), .001); strelka([(-.55, .16, .03), (-.55, -.2, .03), (-.55, -.6, .03)], .014, (.1, .5, 1))
    camera((4.3, -.75, 1.35), (0, -.02, .92), 50); return dict(ol=(.62, .27, .8), masofa=(-.05, -.2, 1.62))
def yoruglik(yomon, nima):
    xona(w=7, d=5, oyna=(0, .95, 2.4, 1.6), yon=False); bg = asos.sc.world.node_tree.nodes['Background']; bg.inputs[1].default_value = .12 if yomon else .35
    if yomon: area((0, 2.3, 1.8), (2.2, 1.5), 260, (.95, .97, 1), (0, -2, 1)); area((0, -4, 3), (3, 1), 12, tgt=(0, 0, 1.2))
    else: area((0, 2.3, 1.8), (2.2, 1.5), 60, (.95, .97, 1), (0, -2, 1)); area((-1.4, -3.4, 2.6), (2, 2), 210, (1, .95, .88), (0, 0, 1.3)); area((2, -3, 2.6), (1.5, 1.5), 90, tgt=(0, 0, 1.2))
@sahna()
def t_yomon(u): yoruglik(True, 't'); odam(0, .35, 0, 1.6); camera((.0, -2.0, 1.45), (0, .35, 1.35), 34)
@sahna()
def t_yaxshi(u):
    xona(w=7, d=5, yon=False); yorug(1.25); dostlar(); area((0, -2.6, 2.4), (2, 1), 60, tgt=(0, .3, 1.5)); odam(0, .35, 0, 1.6); camera((.0, -2.0, 1.45), (0, .35, 1.35), 34)
def plita_devor():
    quti((1.6, .06, 1.6), mat((.55, .57, .6), .35, .9), (0, .05, 0), .004); area((-.5, -.9, .6), (.5, .5), 13, (1, .94, .86)); area((.7, -.7, .2), (.3, .8), 8, (.85, .92, 1), (0, 0, 0)); area((0, -.5, -.7), (.8, .3), 3, tgt=(0, 0, 0)); asos.sc.world.node_tree.nodes['Background'].inputs[1].default_value = .4
def plita(y):
    with Yig() as g:
        m = mat((.72, .73, .75), .55, 1)
        quti((.086, .003, .05), m, (0, 0, .062), .0008); quti((.086, .003, .05), m, (0, 0, -.062), .0008); quti((.026, .003, .09), m, (-.03, 0, 0), .0008); quti((.026, .003, .09), m, (.03, 0, 0), .0008)
        quti((.086, .012, .003), m, (0, -.006, -.088), .0008)
    return guruh(g.obs, (0, y, 0))
def vint(x, y, z, r=.0045):
    with Yig() as g: ball(r, mat((.8, .8, .82), .2, 1), (0, 0, 0), (1, .5, 1)); quti((r * 1.3, .001, r * .3), mat((.02, .02, .02)), (0, -r * .5, 0), 0.0001); quti((r * .3, .001, r * 1.3), mat((.02, .02, .02)), (0, -r * .5, 0), 0.0001); cyl(r * .45, r * 5, mat(METAL, .3, 1), (0, r * 2.4, 0), (90, 0, 0), 0)
    return guruh(g.obs, (x, y, z))
def buragich(x, y, z, bur=0):
    with Yig() as g: cyl(.003, .12, mat(METAL, .2, 1), (0, -.06, 0), (90, 0, 0), .0005); cyl(.013, .1, mat((.85, .12, .03), .35), (0, -.165, 0), (90, 0, 0), .005, seg=8); cyl(.0135, .02, mat(QORA, .4), (0, -.13, 0), (90, 0, 0), .003)
    return guruh(g.obs, (x, y, z), (0, bur, 0))
def sim_devordan(y=-.02, c=SIM):
    tube([(0, .06, 0), (.0, 0, .0), (-.012, y * .6, -.03), (-.004, y - .02, -.06), (.004, y - .045, -.075)], .0032, mat(c, .5)); tube([(.006, .06, .004), (.008, 0, .004), (.02, y * .6, -.022), (.026, y - .02, -.05), (.024, y - .04, -.07)], .0026, mat((.75, .05, .03), .5))
def teshik(): cyl(.017, .002, mat((0, 0, 0), .9), (0, .0195, 0), (90, 0, 0), 0)
@sahna(18)
def t_plita(u):
    plita_devor(); teshik(); plita(.0165 - .16 * (1 - ora(u, 0, .5))); v = ora(u, .45, .9)
    for z in (.062, -.062): vint(0, .012 - .1 * (1 - v), z)
    buragich(0, .008 - .1 * (1 - v) - .0, .062, 720 * v); camera((.33, -.62, .2), (0, 0, .0), 62)
@sahna(18)
def t_sim(u):
    plita_devor(); teshik(); plita(.0165); [vint(0, .012, z) for z in (.062, -.062)]; k = ora(u, 0, 1)
    tube([(0, .06, 0), (0, .0, 0), (-.004, -.03 * k, -.012 * k), (0, -.07 * k, -.045 * k), (.002, -.095 * k, -.085 * k)], .0032, mat(SIM, .5)); gosim((.002, -.095 * k - .03, -.085 * k - .045), (.0, -.6, -.8)) if k > .35 else None
    tube([(.008, .06, .003), (.008, 0, .003), (.02, -.03 * k, -.008 * k), (.034, -.055 * k, -.04 * k), (.038, -.07 * k, -.09 * k)], .0026, mat((.75, .05, .03), .5)); camera((.33, -.62, .2), (0, -.02, -.01), 62)
@sahna(22)
def t_ilish(u):
    plita_devor(); teshik(); plita(.0165); a = ora(u, 0, .6); v = ora(u, .6, 1); guruh(terminal(), (0, -.012 - .26 * (1 - a), .012 * (1 - ora(u, .4, .62))), (0, 0, 16 * (1 - a)))
    with Yig() as g: vint(0, 0, 0)
    e = guruh(g.obs, (0, -.004, -.117 - .06 * (1 - v)), (-90, 0, 0))
    with Yig() as g: buragich(0, 0, 0, 720 * v)
    guruh(g.obs, (0, -.004, -.12 - .06 * (1 - v)), (90, 0, 0)); camera((.33, -.66, .12), (0, -.01, -.03), 56)
@sahna(18)
def t_router(u):
    stol(); studiya(1.1); a = ora(u, 0, .75); router(0, .05, yongan=1 if u > .8 else None); x = -.021; y = -.017 - .075 * (1 - a)
    gosim((x, y + .009, .0185), (0, 1, 0)); tube([(x, y - .045, .0185), (x, y - .09, .019), (x - .01, y - .16, .012), (x - .06, y - .24, .006), (x - .2, y - .3, .005), (x - .5, y - .28, .005)], .0028, mat(SIM, .5))
    camera((.075, -.27, .115), (-.004, .0, .016), 58); return dict(lan=(.027, -.016, .034), wan=(-.045, -.016, .034), tok=(-.095, -.016, .03))
# ── Kuzatuv kamerasi ────────────────────────────────────────────────────────
def partalar():
    yo, te = mat((.55, .36, .18), .4, wood=True), mat((.12, .13, .15), .4, .8)
    for x in (-1.3, .1, 1.5):
        for y in (-.5, .75):
            quti((1.05, .45, .03), yo, (x, y, .72), .006); quti((.4, .38, .025), yo, (x, y - .5, .44), .006); quti((.4, .025, .2), yo, (x, y - .68, .72), .006)
            for a in (-.45, .45): quti((.03, .38, .7), te, (x + a, y, .36), .006)
            for a in (-.17, .17): quti((.025, .36, .025), te, (x + a, y - .5, .42), .004); quti((.025, .025, .8), te, (x + a, y - .68, .4), .004); quti((.025, .025, .43), te, (x + a, y - .33, .21), .004)
def sinf(oyna=False, eshik=None):
    xona(w=7, d=5, oyna=(1.2, .95, 2.4, 1.5) if oyna else None, eshik=eshik); partalar()
    if not oyna: quti((2.4, .04, 1.1), mat((.7, .7, .7), .3, .8), (-1.6, 2.47, 1.65), .01); quti((2.32, .045, 1.02), mat((.02, .13, .08), .8, bump=40), (-1.6, 2.465, 1.65), .003)
@sahna()
def k_umumiy(u): sinf(eshik=2.2); yorug(1.1); kam((-3.5, 1.6, 2.7), 90, (-30, 0, -20), 1.5); camera((3.1, -4.3, 2.5), (-.6, .5, 1.2), 32)
@sahna()
def k_kerak(u):
    stol(); studiya(); a, t = kamera_tan(); t.rotation_euler = (math.radians(-6), 0, 0); guruh(a + [t], (-.3, .12, .08), (0, 0, 25)); quti((.05, .05, .03), mat(OQ, .4), (-.3, .13, .015), .004)
    kommutator(-.08, .06, rot=0); router(.14, .17, rot=180); kompyuter(.38, .3, rot=-14).scale = (.62, .62, .62); halqa_sim(-.0, -.15); gosim((.1, -.2, .008), (1, -.3, 0)); camera((0, -.98, .66), (.05, .05, .06), 42)
    return dict(kamera=(-.3, .05, .17), pult=(-.08, .0, -.01), router=(.14, .17, .21), kompyuter=(.36, .3, .3), kabel=(0, -.25, 0))
@sahna()
def k_baland(u):
    sinf(eshik=1.9); yorug(1.1); kam((-3.46, 2.2, 2.75), 45, (-28, 0, 0), 1.7); konus((-3.3, 2.05, 2.68), (.4, -.9, .3), 27); olcham(-2.95, 2.35, 0, 2.75); odam(-2.35, 1.95, 20, 1.72, (.1, .28, .2))
    camera((3.3, -4.7, 3.0), (-.75, .5, 1.15), 32); return dict(kamera=(-3.4, 2.1, 2.95), ol=(-2.95, 2.35, 1.1))
@sahna()
def k_yomon(u): yoruglik(True, 'k'); partalar(); camera((-1.2, -2.6, 2.7), (.3, 1.6, .95), 26)
@sahna()
def k_yaxshi(u): sinf(eshik=1.7); yorug(1.45); odam(1.35, 1.75, 15, 1.4, sumka=(.6, .05, .04)); camera((-1.2, -2.6, 2.7), (.3, 1.6, .95), 26)
def shift():
    dv = mat((.40, .50, .60), .75, coat=0, bump=120); quti((2, .1, 1.6), dv, (0, .05, 0), .001); quti((2, 1.6, .06), mat((.9, .9, .89), .7), (0, -.7, .33), .001)
    area((-.6, -1.1, .2), (.5, .5), 17, (1, .94, .86), (0, 0, 0)); area((.8, -.8, -.1), (.3, .8), 10, (.85, .92, 1), (0, 0, 0)); area((0, -.9, -.6), (.8, .3), 6, tgt=(0, 0, 0)); asos.sc.world.node_tree.nodes['Background'].inputs[1].default_value = .4
JOY = [(.033 * math.cos(a), .033 * math.sin(a)) for a in (math.pi/2, math.pi * 7/6, math.pi * 11/6)]
@sahna(20)
def k_teshik(u):
    shift(); n = 3 * ora(u, .05, .95); cyl(.011, .002, mat((0, 0, 0), .9), (0, -.0005, 0), (90, 0, 0), 0); tube([(0, .02, 0), (0, -.02, -.002), (.004, -.05, -.02), (.01, -.07, -.06)], .0032, mat(SIM, .5))
    for i, (x, z) in enumerate(JOY):
        if n > i + .45: cyl(.0042, .002, mat((0, 0, 0), .9), (x, -.0005, z), (90, 0, 0), 0)
        else: [quti((.012, .001, .0012), mat(QIZIL, .6), (x, -.0005, z), .0001, (0, r, 0)) for r in (0, 90)]
    i = min(2, int(n)); q = n - i; ch = math.sin(q * math.pi); x, z = JOY[i] if u < .97 else (.2, -.1)
    with Yig() as g:
        cyl(.003, .07, mat(METAL, .25, 1), (0, -.035, 0), (90, 0, 0), .0004); cyl(.014, .05, mat(QORA, .4), (0, -.09, 0), (90, 0, 0), .005, r2=.009); cyl(.026, .13, mat((.02, .22, .3), .35), (0, -.175, 0), (90, 0, 0), .008); quti((.036, .045, .13), mat((.02, .22, .3), .35), (0, -.21, -.075), .012); quti((.05, .08, .045), mat(QORA, .4), (0, -.21, -.16), .01)
    guruh(g.obs, (x, -.006 + .03 * ch - .03, z)); camera((.36, -.6, .1), (0, -.04, -.015), 52)
@sahna(20)
def k_vint(u):
    shift(); a = ora(u, 0, .45); v = ora(u, .45, .95); ob, t = kamera_tan(); t.rotation_euler = (0, 0, 0); guruh(ob + [t], (0, -.17 * (1 - a), 0))
    for x, z in JOY:
        cyl(.0045, .012, mat((.7, .7, .68), .5), (x, .004, z), (90, 0, 0), .0006); vint(x * 1.12, -.024 - .09 * (1 - v) - .17 * (1 - a) * 0, z * 1.12, .005)
    camera((.42, -.6, .13), (0, -.09, -.01), 50)
@sahna(20)
def k_burish(u):
    shift(); ob, t = kamera_tan(); k = ora(u, .05, .95); t.rotation_euler = (math.radians(26 * k), 0, math.radians(22 * k)); guruh(ob + [t]); [vint(x * 1.12, -.024, z * 1.12, .005) for x, z in JOY]; camera((.42, -.6, .13), (0, -.09, -.01), 50)
@sahna()
def k_tarmoq(u):
    stol(4, 2); studiya(1.6); quti((.3, .04, .42), mat((.80, .78, .72), .75), (-.42, .32, .21), .004); a, t = kamera_tan(); t.rotation_euler = (math.radians(20), 0, math.radians(20)); guruh(a + [t], (-.42, .3, .33))
    kommutator(-.12, .08, yongan=(0, 6, 7)); router(.17, .3, yongan=1, rot=0); kompyuter(.52, .18, rot=-20); m = mat(SIM, .5); g = mat((.95, .5, .02), .5)
    tube([(-.42, .29, .3), (-.42, .27, .15), (-.4, .2, .01), (-.33, -.02, .006), (-.24, -.08, .008), (-.198, -.04, .018), (-.197, .02, .018)], .004, m)
    tube([(-.05, .02, .018), (-.05, -.05, .018), (0, -.1, .008), (.1, .0, .007), (.16, .1, .01), (.149, .18, .018), (.149, .23, .018)], .004, g)
    tube([(-.028, .02, .018), (-.028, -.05, .018), (.05, -.15, .008), (.25, -.12, .006), (.42, -.06, .006), (.62, .2, .006), (.8, .3, .02)], .004, m)
    camera((.0, -1.05, .72), (.05, .1, .1), 40); return dict(kamera=(-.4, .3, .44), pult=(-.12, .02, -.015), router=(.17, .3, .21), kompyuter=(.5, .18, .29), tok=(-.36, .02, .0))
# ── Planshet ────────────────────────────────────────────────────────────────
def pl_devor(x, y, z, ek='kiosk', egil=0, rot=0, sim=True):
    with Yig() as g: guruh(ushlagich()); guruh(planshet(ek), (0, -.002, 0))
    return guruh(g.obs, (x, y, z), (egil, 0, rot))
def ustun(x, y, z, ek='kiosk', rot=0):
    m = mat((.05, .052, .058), .35, .6); cyl(.17, .02, m, (x, y, .01), bevel=.005); cyl(.02, z, m, (x, y, z / 2), bevel=.003)
    r = math.radians(rot); guruh(planshet(ek), (x + .035 * math.sin(r), y - .035 * math.cos(r), z), (0, 0, rot))
@sahna()
def p_umumiy(u):
    xona(eshik=.9); yorug(1.1); dostlar(); quti((.5, .5, 3.1), mat((.80, .78, .72), .75, coat=0, bump=120), (-1.35, -.5, 1.55), .004); pl_devor(-1.35, -.84, 1.42, 'kiosk')
    odam(-.95, -1.95, 160, 1.42, sumka=(.6, .05, .04)); odam(.7, 1.5, 0, 1.4, (.78, .78, .8), sumka=(.02, .2, .4), qiz=True); camera((.55, -3.9, 1.7), (-.75, -.5, 1.25), 36)
@sahna()
def p_kerak(u):
    stol(); studiya(); guruh(planshet(), (-.2, .12, .125), (-16, 0, 14)); guruh(ushlagich(), (.06, .1, .15), (0, 0, 200)); rozetka(.31, .24, .12); quti((.42, .03, .3), mat((.80, .78, .72), .75), (.33, .27, .15), .003)
    quti((.03, .05, .035), mat((.9, .9, .9), .35), (.26, -.02, .02), .006); tube([(.245, -.045, .02), (.23, -.1, .008), (.1, -.16, .005), (-.05, -.12, .005), (-.12, -.18, .005), (-.2, -.15, .005)], .003, mat((.9, .9, .9), .5)); quti((.014, .024, .007), mat((.9, .9, .9), .4), (-.21, -.146, .006), .002)
    camera((0, -.92, .55), (.05, .03, .1), 44); return dict(planshet=(-.2, .1, .28), ushlagich=(.06, .1, .32), sim=(0, -.16, 0), rozetka=(.31, .24, .2))
@sahna()
def p_joy(u):
    xona(w=7, d=6, eshik=0, yon=True); yorug(1.2); ustun(0, -1.55, 1.42, 'kiosk', 180); odam(.0, .7, 0, 1.4, sumka=(.6, .05, .04)); odam(-.15, 2.2, 0, 1.35, (.78, .78, .8), sumka=(.02, .2, .4), qiz=True)
    strelka([(.42, 2.4, .03), (.42, 1.2, .03), (.42, -.9, .03)], .03); konus((0, -1.5, 1.45), (0, 1.3, 1.1), 24)
    quti((.06, .02, .02), mat(SARIQ, emit=.3), (0, 0, -1), .001); camera((3.4, -3.9, 3.2), (.1, .15, .75), 36); return dict(masofa=(.42, -.1, .1), planshet=(0, -1.55, 1.62))
@sahna()
def p_baland(u):
    xona(yon=False); yorug(); quti((.12, 2.2, 3.1), mat((.80, .78, .72), .75, coat=0, bump=120), (0, 1.35, 1.55), .004); pl_devor(0, .16, 1.45, 'kiosk', 10); odam(0, -1.0, 180, 1.42, sumka=(.6, .05, .04)); quti((.1, 6, 3.1), mat((.80, .78, .72), .75, coat=0, bump=120), (-2.2, 0, 1.55), .001); quti((.12, 6, 1.25), mat((.23, .36, .47), .45), (-2.2, 0, .625), .001)
    olcham(.45, .16, 0, 1.55); quti((.5, .006, .006), mat(SARIQ, emit=.3), (.25, .16, 1.55), .001); camera((4.4, -.55, 1.25), (0, -.25, .95), 48); return dict(ol=(.45, .16, .8))
@sahna()
def p_yomon(u): yoruglik(True, 'p'); odam(0, .35, 0, 1.4, sumka=(.6, .05, .04)); camera((0, -2, 1.3), (0, .35, 1.15), 34)
@sahna()
def p_yaxshi(u): xona(w=7, d=5, yon=False); yorug(1.25); dostlar(); area((0, -2.6, 2.4), (2, 1), 60, tgt=(0, .3, 1.3)); odam(0, .35, 0, 1.4, sumka=(.6, .05, .04)); camera((0, -2, 1.3), (0, .35, 1.15), 34)
def devorcha():
    quti((2.4, .1, 2), mat((.40, .50, .60), .75, coat=0, bump=120), (0, .13, 0), .001); area((-.6, -1.1, .6), (.6, .6), 24, (1, .94, .86), (0, 0, 0)); area((.9, -.9, .1), (.4, .9), 13, (.85, .92, 1), (0, 0, 0)); asos.sc.world.node_tree.nodes['Background'].inputs[1].default_value = .4; rozetka(.0, .08, -.42)
@sahna(20)
def p_ushla(u):
    devorcha(); a = ora(u, 0, .45); v = ora(u, .45, .95); q = mat((.02, .021, .024), .35)
    for z in (-.045, .045): cyl(.0055, .004, mat((.7, .7, .68), .5), (0, .0785, z), (90, 0, 0), .0005)
    quti((.09, .012, .12), q, (0, .074 - .2 * (1 - a), 0), .004); [vint(0, .066 - .09 * (1 - v) - .11 * (1 - a), z, .006) for z in (-.045, .045)]; buragich(0, .062 - .09 * (1 - v) - .11 * (1 - a), .045, 720 * v)
    camera((.42, -.8, .16), (0, .0, .0), 66)
@sahna(20)
def p_joyla(u):
    devorcha(); a = ora(u, .1, 1); guruh(ushlagich()); guruh(planshet(kuch=1.3), (0, -.002 - .3 * (1 - a), .05 * (1 - a)), (0, 0, 14 * (1 - a))); camera((.55, -1.1, .22), (0, 0, -.1), 50)
@sahna(18)
def p_quvvat(u):
    devorcha(); guruh(ushlagich()); guruh(planshet(kuch=1.3), (0, -.002, 0)); a = ora(u, 0, .9); y = -.035 * (1 - a) * 2.2; o = mat((.9, .9, .9), .45)
    with Yig() as g: quti((.042, .045, .05), mat((.92, .92, .92), .35), (0, 0, 0), .008); [cyl(.0024, .02, mat(METAL, .2, 1), (s, .03, 0), (90, 0, 0), 0) for s in (-.0095, .0095)]
    guruh(g.obs, (0, .05 + y, -.42)); tube([(0, .03 + y, -.44), (0, .0 + y, -.47), (.07, .0, -.46), (.1, .03, -.36), (.07, .02, -.24), (.01, .0, -.2), (0, 0, -.155), (0, 0, -.135)], .0032, o); camera((.55, -1.1, .12), (0, 0, -.15), 48)

def chiz(nom, sifat, kadr=None):  # kadr: 1-100, sinov uchun harakatning shu foizi
    f, n = S[nom]; os.makedirs(OUT, exist_ok=True)
    for i in ([kadr] if kadr is not None else range(n)):
        asos.new(W, H, sifat if n == 1 else max(12, sifat // 2)); asos.sc.view_settings.look = 'AgX - Medium High Contrast'; asos.sc.view_settings.exposure = -.15
        asos.sc.render.image_settings.file_format = 'JPEG'; asos.sc.render.image_settings.quality = 93; asos.sc.render.image_settings.color_mode = 'RGB'; asos.sc.cycles.max_bounces = 5
        w = asos.sc.world.node_tree; lp, mx, bg = w.nodes.new('ShaderNodeLightPath'), w.nodes.new('ShaderNodeMixShader'), w.nodes.new('ShaderNodeBackground')  # devor ustida HDRI ko'rinmasin
        bg.inputs[0].default_value = (.16, .24, .40, 1); w.links.new(lp.outputs[0], mx.inputs[0]); w.links.new(w.nodes['Background'].outputs[0], mx.inputs[1]); w.links.new(bg.outputs[0], mx.inputs[2]); w.links.new(mx.outputs[0], w.nodes['World Output'].inputs[0])
        nq = f(i / (n - 1) if n > 1 else 1) if not kadr else f(kadr / 100); bpy.context.view_layer.update()
        if nq: NUQ[nom] = {k: [round(v.x * W), round((1 - v.y) * H)] for k, p in nq.items() for v in [world_to_camera_view(asos.sc, asos.sc.camera, Vector(p))]}
        save(f'{OUT}/{nom}-{i:02d}.jpg')
if __name__ == '__main__':
    sifat = int(os.environ.get('SIFAT', '64')); kadr = os.environ.get('KADR')
    for q in sys.argv[3:] or S: chiz(q, sifat, int(kadr) if kadr else None)
    if NUQ:
        p = f'{OUT}/nuqtalar-{sys.argv[3] if len(sys.argv) > 3 else "hammasi"}.json'; json.dump(NUQ, open(p, 'w'))
