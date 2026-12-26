# Orol daraxt, buta va gullari: Poly Haven modellari (CC0) saytdagi kamera burchagida suratga olinadi va bitta atlasga yig'iladi.
#   PH=<papka> python osimlik.py <chiqish papkasi> [nomlar]     nom.png va nom.json; atlasni atlas.py yig'adi
import bpy, sys, os, math, random, json
from mathutils import Vector, Matrix
PH=os.environ.get('PH',''); E=math.radians(34); PX=int(os.environ.get('PX','150')) # bir birlikka piksel
# nom: (model, bo'lak, balandligi, eni/bo'yi siqish, burish, rang (tus, to'yinganlik, yorug'lik), botirish)
J='jacaranda_tree'; F='fir_sapling_medium'
T={}
for i,(r,c) in enumerate(((0,(.555,1.2,3.6)),(80,(.575,1.15,3.0)),(155,(.53,1.25,4.2)),(230,(.565,1.1,3.3)))): T[f'd{i}']=(J,'',2.35,.72,r,c,0)
T['d4']=(J,'',2.0,.8,300,(.26,.62,11),0); T['d5']=(J,'',2.0,.78,40,(.30,.28,13),0) # gullagan o'rik va olcha
for i,r in enumerate((20,200)): T[f't{i}']=(J,'',3.0,.36,r,(.56+.015*i,1.15,3.2),0)
T['a0']=(F,'_a_',2.7,.95,0,(.53,1.1,2.3),0); T['a1']=(F,'_b_',2.3,1.05,90,(.54,1.0,2.1),0)
for i,r in enumerate((10,130,250)): T[f'b{i}']=(J,'',1.25,1.1,r,((.56,.535,.58)[i],1.2,(3.6,4.4,3.1)[i]),.5) # buta: toj yergacha botirilgan
T['b3']=(J,'',1.25,1.1,330,(.27,.75,9),.5)
G={'g0':('flower_gazania','_h_ _g_ _f_ _e_ _d_',None),'g1':('flower_gazania','_h_ _g_ _f_ _e_',.60),'g2':('flower_ursinia','_a_ _b_ _c_',.42),'g3':('periwinkle_plant','_01_ _02_ _03_ _04_',None),'g4':('flower_ursinia','_a_ _b_ _c_',.56),'o0':('grass_medium_02','_c _d _e',0),'o1':('grass_medium_02','_d _e',0),'o2':('grass_medium_02','_b _c _d',0)} # o: maysa tutami
MODEL={}
def model(a):
    """Modelni bir marta yuklaydi: bo'laklar nomi -> mesh va kattaligi"""
    if a not in MODEL:
        S=bpy.context.scene; old=set(S.objects); bpy.ops.import_scene.gltf(filepath=f'{PH}/m/{a}/{a}.gltf'); bpy.context.view_layer.update(); N=[o for o in S.objects if o not in old]
        MODEL[a]={o.name:(o.data,o.dimensions.copy(),max(Vector(c).length for c in o.bound_box)) for o in N if o.type=='MESH'}
        for o in N: bpy.data.objects.remove(o)
    return MODEL[a]
def boya(m,hu,sa,va,gul):
    """Barg (yoki gul=True bo'lsa faqat gulbarg) rangini o'zgartiradi, tanasi o'z rangida qoladi"""
    m=m.copy(); nt=m.node_tree; N,L=nt.nodes,nt.links; b=N['Principled BSDF']; b.inputs['Metallic'].default_value=0
    for q in list(b.inputs['Metallic'].links): L.remove(q)
    if not b.inputs['Base Color'].links: return m
    c=b.inputs['Base Color'].links[0].from_socket; h=N.new('ShaderNodeHueSaturation'); L.new(c,h.inputs['Color']); h.inputs['Hue'].default_value=hu; h.inputs['Saturation'].default_value=sa; h.inputs['Value'].default_value=va
    sp=N.new('ShaderNodeSeparateColor'); mt=N.new('ShaderNodeMath'); mt.operation='SUBTRACT'; L.new(c,sp.inputs[0]); L.new(sp.outputs[0],mt.inputs[0]); L.new(sp.outputs[1],mt.inputs[1]); mr=N.new('ShaderNodeMapRange')
    for k,v in enumerate((.02,.1,0,1) if gul else (0,.05,1,0)): mr.inputs[k+1].default_value=v
    L.new(mt.outputs[0],mr.inputs[0]); g=N.new('ShaderNodeHueSaturation'); g.inputs['Value'].default_value=2 if gul else 1; L.new(c,g.inputs['Color']); mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; L.new(g.outputs[0],mx.inputs[6]); L.new(h.outputs[0],mx.inputs[7]); L.new(mr.outputs[0],mx.inputs[0]); L.new(mx.outputs[2],b.inputs['Base Color']); return m
NUSXA={}
def nusxa(nom):
    """O'simlikning bo'laklari: [(mesh, joyi, materiallari)], tagi (0,0,0) da"""
    if nom in NUSXA: return NUSXA[nom]
    r=[]; M={}
    def mt(me,*k): return [M.setdefault(m.name,boya(m,*k)) if m.name not in M else M[m.name] for m in me.materials]
    if nom in T:
        a,qi,bal,en,bur,(hu,sa,va),bot=T[nom]
        for n,(me,d,_) in model(a).items():
            if qi and qi not in n: continue
            s=bal/d.z; w=Matrix.Translation((0,0,-bot*bal))@Matrix.Diagonal((s*en,s*en,s,1))@Matrix.Rotation(math.radians(bur),4,'Z'); q=mt(me,hu,sa,va,False); r+=[(me,w,q),(me,w@Matrix.Rotation(math.radians(67),4,'Z')@Matrix.Diagonal((.9,.9,.97,1)),q)] # ikkinchi nusxa: toj quyuqroq
    else:
        a,qi,hu=G[nom]; tas=random.Random(nom); L=[(me,mt(me,.565,1.35,3.4,False) if nom[0]=='o' else mt(me,hu,1,1.3,True) if hu else mt(me,.5,1,2.2,True),R) for n,(me,_,R) in model(a).items() if any(q in n for q in qi.split())]
        for i in range(26 if nom[0]=='o' else 11): me,q,R=L[i%len(L)]; s=(.42 if 'periw' not in a else .55)*tas.uniform(.8,1.15)/R; r.append((me,Matrix.Translation((tas.uniform(-.42,.42),tas.uniform(-.26,.26),0))@Matrix.Rotation(tas.uniform(0,6),4,'Z')@Matrix.Scale(s,4),q))
    NUSXA[nom]=r; return r
def qoy(nom,M=Matrix()):
    o_=[]
    for me,w,q in nusxa(nom):
        o=bpy.data.objects.new('osimlik',me); bpy.context.scene.collection.objects.link(o); o.matrix_world=M@w; o_.append(o)
        for i,m in enumerate(q): o.material_slots[i].link='OBJECT'; o.material_slots[i].material=m
    return o_
if __name__=='__main__':
    OUT=sys.argv[1]; nomlar=sys.argv[2:] or list(T)+list(G); bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(.292,.423,.730,1); b.inputs[1].default_value=.8
    l=bpy.data.objects.new('l',bpy.data.lights.new('l','SUN')); l.data.energy=4.2; l.data.color=(1,.70,.45); l.rotation_euler=(math.radians(68),0,math.radians(-52)); S.collection.objects.link(l)
    k=bpy.data.objects.new('k',bpy.data.cameras.new('k')); S.collection.objects.link(k); S.camera=k; k.data.type='ORTHO'; k.data.clip_end=1000
    bpy.ops.mesh.primitive_plane_add(size=60); p=bpy.context.object; p.is_holdout=True; p.location.z=-.002; p.visible_shadow=p.visible_diffuse=p.visible_glossy=False
    S.render.engine='CYCLES'; S.cycles.samples=40; S.cycles.use_denoising=True; S.cycles.transparent_max_bounces=40; S.cycles.max_bounces=8; S.render.film_transparent=True; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Punchy'; S.view_settings.exposure=.35; S.render.use_persistent_data=True
    for nom in nomlar:
        obs=qoy(nom); bpy.context.view_layer.update(); xs=[];vs=[]
        for o in obs:
            for c in o.bound_box: p=o.matrix_world@Vector(c); p.z=max(p.z,0); xs.append(p.x); vs.append(p.y*math.sin(E)+p.z*math.cos(E))
        x0,x1,v0,v1=min(xs)-.04,max(xs)+.04,min(vs)-.04,max(vs)+.04; w,h=math.ceil((x1-x0)*PX),math.ceil((v1-v0)*PX); S.render.resolution_x,S.render.resolution_y=w,h
        k.data.ortho_scale=max(w,h)/PX; q=Vector((0,-math.cos(E),math.sin(E))); u=Vector((0,math.sin(E),math.cos(E))); k.location=Vector(((x0+x1)/2,0,0))+u*(v0+v1)/2+q*50; k.rotation_euler=(math.pi/2-E,0,0); S.render.filepath=f'{OUT}/{nom}.png'; bpy.ops.render.render(write_still=True)
        json.dump({'x':x0,'y':v0/math.cos(E),'w':w/PX,'h':h/PX/math.cos(E)},open(f'{OUT}/{nom}.json','w')); print('TAYYOR',nom,w,h,flush=True)
        for o in obs: bpy.data.objects.remove(o)
