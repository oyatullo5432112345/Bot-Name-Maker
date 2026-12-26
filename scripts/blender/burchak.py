# Tepa burchaklardan osilgan archa shoxlari (components/qish-bezak.tsx). Shox: Poly Haven "fir_sapling" (CC0), haqiqiy archadan skanerlangan
# Ishlatish: python burchak.py <sifat> <papka> <fir_sapling.gltf> chap ong
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from girlanda import *
import asos
def burchak(yol, shoxlar, qubba, urug):
    """shoxlar: (x, z, burchak pastga, uzunlik, aylanish, qaysi nihol). Rasm eni 2.4, bo'yi 1.2; burchak (0, 0) da"""
    nur(); S = bpy.context.scene; S.view_settings.exposure = .55; S.cycles.transparent_max_bounces = 24; eski = set(S.objects); bpy.ops.import_scene.gltf(filepath=yol); N = sorted([o for o in S.objects if o not in eski and o.type == 'MESH'], key=lambda o: o.name)
    for m in bpy.data.materials: # sal to'qroq va yangi yashil
        if 'twigs' in m.name:
            n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; k = b.inputs['Base Color'].links[0].from_socket; h = n.new('ShaderNodeHueSaturation'); h.inputs['Hue'].default_value = .545; h.inputs['Saturation'].default_value = 1.05; h.inputs['Value'].default_value = .95; l.new(k, h.inputs['Color']); l.new(h.outputs[0], b.inputs['Base Color'])
    for x, z, bur, uz, ayl, q in shoxlar:
        o = bpy.data.objects.new('sh', N[q].data); S.collection.objects.link(o); s = uz / N[q].dimensions.z; o.scale = (s, s, s)
        o.matrix_world = Matrix.Translation((x, .05 * ((q + int(ayl)) % 3 - 1), z)) @ Matrix.Rotation(math.radians(90 + bur), 4, 'Y') @ Matrix.Rotation(math.radians(ayl), 4, 'Z') @ Matrix.Diagonal((s, s, s, 1))
    for o in N: bpy.data.objects.remove(o)
    random.seed(urug); GM = mat((.16, .07, .03), .7, coat=.1, bump=30); GU = mat((.62, .58, .54), .85, coat=0); MV = mat((.42, .004, .008), .14, coat=1)
    for x, z, s, r in qubba: gubba((x, -.32, z), s, r, GM, GU)
    for x, z in ((qubba[0][0] + .19, qubba[0][1] + .02), (qubba[-1][0] - .16, qubba[-1][1] - .05)): mevalar(x, -.36, z, MV, 6, .026)
    area((-3, -4, 3), (2, 2), 260, (1, .95, .86), (.6, 0, 0)); camera((1.2, -14, -.6), (1.2, 0, -.6), ortho=2.4)
def chap(yol): burchak(yol, [(-.25, .02, 2, 2.15, 20, 0), (-.2, -.02, 13, 1.85, 140, 1), (-.15, -.05, 27, 1.45, 60, 2), (-.12, .0, 44, 1.2, 200, 0), (-.05, .05, 64, 1.05, 290, 1), (.1, .12, 18, 1.4, 250, 2), (.35, .12, 34, .95, 90, 1), (-.2, .1, 8, 1.5, 310, 2)], [(.40, -.17, .30, (70, 0, 30)), (.60, -.28, .25, (80, 20, -50))], 3)
def ong(yol): burchak(yol, [(-.25, .03, 4, 1.7, 80, 1), (-.2, .0, 19, 1.5, 10, 0), (-.12, .0, 38, 1.15, 170, 2), (-.05, .05, 62, .95, 230, 1), (.1, .12, 14, 1.2, 330, 2), (-.2, .1, 28, 1.2, 280, 0)], [(.36, -.16, .28, (74, 0, 60))], 5)
if __name__ == "__main__":
    s, out, yol = int(sys.argv[1]), sys.argv[2], sys.argv[3]
    for n in sys.argv[4:]: new(720, 360, s, True); globals()[n](yol); save(f"{out}/{n}.png")
