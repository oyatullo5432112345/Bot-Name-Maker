# O'yin rasmlari uchun umumiy Blender yordamchilari (saytda ishlamaydi, faqat rasm chizish uchun): pip install bpy
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix

FONT = "/usr/share/fonts/opentype/inter/Inter-Black.otf"
PURPLE = (.045, .022, .17); NAVY = (.012, .02, .075); GOLD = (1, .55, .10); CREAM = (.93, .86, .72)
RED = (.75, .035, .035); BLUE = (.03, .22, .85); TEAL = (.01, .45, .38); GREEN = (.03, .5, .14); ORANGE = (1, .22, .02)
PINK = (.85, .06, .32); VIOLET = (.25, .06, .8); WHITE = (.9, .92, .96); WOOD = (.42, .17, .05); DARK = (.02, .025, .06)
sc = None

def new(w, h, samples, transparent=False):
    global sc
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    r, c = sc.render, sc.cycles
    r.engine = 'CYCLES'; c.samples = samples; c.use_denoising = True; c.max_bounces = 8
    r.resolution_x, r.resolution_y, r.film_transparent = w, h, transparent
    r.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'
    # Haqiqiy studiya yorug'ligi: Blender ichidagi CC0 HDRI (Poly Haven). Oltin va shisha shu yorug'likni aks ettiradi
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True
    n, l = wd.node_tree.nodes, wd.node_tree.links; b = n['Background']; b.inputs[1].default_value = .5
    e = n.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(os.path.join(bpy.utils.resource_path('LOCAL'), 'datafiles', 'studiolights', 'world', 'studio.exr'))
    l.new(e.outputs[0], b.inputs[0])

def mat(col, rough=.32, metal=0, coat=.4, emit=0, trans=0, bump=0, wood=False):
    m = bpy.data.materials.new('m'); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']; I = b.inputs
    I['Base Color'].default_value = (*col, 1); I['Roughness'].default_value = rough; I['Metallic'].default_value = metal
    I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .12; I['Transmission Weight'].default_value = trans
    if emit: I['Emission Color'].default_value = (*col, 1); I['Emission Strength'].default_value = emit
    if wood:
        tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.9, 7, 7)
        nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.2; nz.inputs['Detail'].default_value = 6; nz.inputs['Distortion'].default_value = .6
        rp = n.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = .3; rp.color_ramp.elements[1].position = .7
        rp.color_ramp.elements[0].color = (*[c * .55 for c in col], 1); rp.color_ramp.elements[1].color = (*[min(1, c * 1.35) for c in col], 1)
        l.new(tc.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], nz.inputs[0]); l.new(nz.outputs[0], rp.inputs[0]); l.new(rp.outputs[0], I['Base Color'])
    if bump:
        nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = bump; bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .25
        l.new(nz.outputs[0], bp.inputs['Height']); l.new(bp.outputs[0], I['Normal'])
    return m

def put(o, m=None, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0, smooth=True, seg=5):
    if o.name not in sc.collection.objects: sc.collection.objects.link(o)
    o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    if m: o.data.materials.clear(); o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'
    if smooth and o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
        if bevel: o.modifiers.new('n', 'WEIGHTED_NORMAL')
    return o

def mesh(fill):
    me = bpy.data.meshes.new('x'); bm = bmesh.new(); fill(bm); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    return bpy.data.objects.new('x', me)

def box(size, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=.08):
    def f(bm): bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    return put(mesh(f), m, loc, rot, min(bevel, min(size) * .49))

def cyl(r, h, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=.03, r2=None, seg=64):
    return put(mesh(lambda bm: bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)), m, loc, rot, bevel)

def ball(r, m, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0)):
    o = put(mesh(lambda bm: bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=r)), m, loc, rot); o.scale = scale; return o

def lathe(prof, m, loc=(0, 0, 0), rot=(0, 0, 0), n=72, wave=0, waves=0):
    v, f, k = [], [], len(prof)
    for i in range(n):
        a = 2 * math.pi * i / n; w = 1 + wave * math.cos(waves * a)
        v += [(r * w * math.cos(a), r * w * math.sin(a), z) for r, z in prof]
    for i in range(n):
        for j in range(k - 1): f.append((i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + j + 1, i * k + j + 1))
    me = bpy.data.meshes.new('l'); me.from_pydata(v, [], f)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = put(bpy.data.objects.new('l', me), m, loc, rot); o.modifiers.new('e', 'EDGE_SPLIT').split_angle = math.radians(50); return o

def tube(pts, r, m, loc=(0, 0, 0), rot=(0, 0, 0), cyclic=False):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; c.use_fill_caps = True
    s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = True; s.use_cyclic_u = cyclic; s.order_u = 4
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    return put(bpy.data.objects.new('t', c), m, loc, rot)

def text(t, size, m, loc=(0, 0, 0), rot=(90, 0, 0), depth=.06, bevel=.02):
    c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.font = bpy.data.fonts.load(FONT, check_existing=True); c.size = size
    c.extrude = depth; c.bevel_depth = bevel; c.bevel_resolution = 3; c.align_x = 'CENTER'; c.align_y = 'CENTER'
    return put(bpy.data.objects.new('t', c), m, loc, rot)

def poly(pts, depth, m, loc=(0, 0, 0), rot=(90, 0, 0), bevel=.04):
    """Yassi shakl (x, y) → qalin jism"""
    def f(bm):
        fc = bm.faces.new([bm.verts.new((x, y, -depth / 2)) for x, y in pts])
        r = bmesh.ops.extrude_face_region(bm, geom=[fc]); bmesh.ops.translate(bm, vec=(0, 0, depth), verts=[g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)])
    return put(mesh(f), m, loc, rot, bevel, seg=3)

def star(r, depth, m, loc=(0, 0, 0), rot=(90, 0, 0), inner=.52, bevel=.06):
    return poly([(math.sin(i * math.pi / 5) * (r if i % 2 == 0 else r * inner), math.cos(i * math.pi / 5) * (r if i % 2 == 0 else r * inner)) for i in range(10)], depth, m, loc, rot, bevel)

def snow(size, loc, rot=(0, 0, 0), seed=1):
    """Qor uyumi: yumshoq, notekis"""
    o = box(size, mat((.86, .92, 1), .55, coat=.1), loc, rot, bevel=min(size) * .48)
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 3
    t = bpy.data.textures.new('n', 'CLOUDS'); t.noise_scale = .55
    d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = min(size) * .55; d.texture_coords = 'GLOBAL'; return o

def area(loc, size, e, col=(1, 1, 1), tgt=(0, 0, 1)):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = e; l.color = col
    o = bpy.data.objects.new('a', l); o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)

def camera(loc, tgt, lens=70, ortho=0):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); sc.camera = o
    o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho

def studio(floor=True):
    """Binafsha fon, iliq asosiy va ko'k orqa yorug'lik"""
    if floor:
        g = mat(PURPLE, .38, coat=.2)
        pr = [(-8, 0)] + [(6 + 3 * math.sin(a * math.pi / 20), 3 - 3 * math.cos(a * math.pi / 20)) for a in range(11)] + [(9, 14)]
        me = bpy.data.meshes.new('f'); v = [(x, y, z) for x in (-20, 20) for y, z in pr]; k = len(pr)
        me.from_pydata(v, [], [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)]); put(bpy.data.objects.new('f', me), g)
        area((0, 5.5, 5), (5, 5), 260, (.45, .25, 1), (0, 9, 3))
    area((-5, -5, 6.5), (3, 3), 1050, (1, .88, .74)); area((6, -3, 4), (1.6, 5), 600, (.5, .7, 1)); area((0, 5, 6), (6, 1.5), 700, (.75, .6, 1))
    area((0, -8, 3), (6, 4), 330, (1, 1, 1))

def sparks(n, box_, seed=3):
    random.seed(seed)
    for _ in range(n):
        p = [random.uniform(a, b) for a, b in box_]; star(random.uniform(.05, .11), .03, mat(GOLD, .3, emit=5), p, (90, random.uniform(0, 70), 0), .4, .01)

def model(path, size, loc=(0, 0, 0), rot=0):
    """Tayyor CC0 modelni qo'shadi: eng katta o'lchami size, tagi loc.z da"""
    old = set(bpy.context.scene.objects); bpy.ops.import_scene.gltf(filepath=path); obs = [o for o in bpy.context.scene.objects if o not in old]
    bpy.context.view_layer.update(); pts = [o.matrix_world @ Vector(c) for o in obs if o.type == 'MESH' for c in o.bound_box]
    lo = [min(p[i] for p in pts) for i in range(3)]; hi = [max(p[i] for p in pts) for i in range(3)]; k = size / max(h - q for h, q in zip(hi, lo))
    m = Matrix.Translation(loc) @ Matrix.Rotation(math.radians(rot), 4, 'Z') @ Matrix.Scale(k, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))
    for o in obs:
        if o.parent is None: o.matrix_world = m @ o.matrix_world
    return [(h - q) * k for h, q in zip(hi, lo)]

def save(path):
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)
