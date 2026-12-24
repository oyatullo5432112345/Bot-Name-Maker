# "Suv o'lchash" rasmlari Blender'da shu fayl bilan chizilgan (saytda ishlamaydi, faqat rasmni qayta chizish uchun).
# pip install bpy; python suv-idish.py glass|water|hero <sifat> <chiqish.png>
# glass va water: bir xil ortografik kamera, shuning uchun ustma-ust aniq tushadi
import bpy, math, sys
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c
mode=sys.argv[1]; S=int(sys.argv[2]); out=sys.argv[3]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=S; sc.cycles.use_denoising=True
sc.cycles.max_bounces=16; sc.cycles.transmission_bounces=16; sc.cycles.transparent_max_bounces=16
sc.view_settings.view_transform='AgX' if mode=='hero' else 'Standard'
def mat(name,**k):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m
def lathe(prof,m,x=0,y=0,n=128):
    v=[];f=[]
    for i in range(n):
        a=2*math.pi*i/n; v+=[(r*math.cos(a)+x,r*math.sin(a)+y,z) for r,z in prof]
    k=len(prof)
    for i in range(n):
        for j in range(k-1):
            a,b=i*k+j,((i+1)%n)*k+j; f.append((a,b,b+1,a+1))
    me=bpy.data.meshes.new('l'); me.from_pydata(v,[],f); me.update()
    import bmesh
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth=True
    o=bpy.data.objects.new('l',me); sc.collection.objects.link(o); me.materials.append(m)
    o.modifiers.new('e','EDGE_SPLIT').split_angle=math.radians(40)
    return o
def arc(cx,cz,r,a0,a1,n=8): return [(cx+r*math.cos(math.radians(a0+(a1-a0)*i/n)),cz+r*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)]
def glass_prof(H): # tashqi radius 1, devor .07, taglik .2
    return [(0,0)]+arc(.9,.1,.1,-90,0)+arc(.965,H-.035,.035,0,180)+[(.93,.3)]+arc(.83,.3,.1,0,-90)+[(0,.2)]
def water_prof(h): return [(0,.21)]+arc(.825,.31,.1,-90,0)+[(.925,h-.02),(.90,h),(0,h)]
def area(loc,size,e,col=(1,1,1),tgt=(0,0,1.6)):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=size; l.energy=e; l.color=col
    o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
glass=mat('g',Base_Color=(.93,.98,1,1),Roughness=0.0,IOR=1.45,Transmission_Weight=1)
water=mat('w',Base_Color=(.03,.33,.80,1),Roughness=.03,IOR=1.33,Transmission_Weight=.55)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
H=3.4
if mode in('glass','water'):
    cam.type='ORTHO'; el=math.radians(14); W=2.2; asp=2.0; cam.ortho_scale=W*asp
    c=Vector((0,0,H/2)); co.location=c+Vector((0,-20*math.cos(el),20*math.sin(el))); co.rotation_euler=(math.pi/2-el,0,0)
    sc.render.resolution_x=360; sc.render.resolution_y=720; sc.render.film_transparent=True
    area((-5,-3,3.5),(1.4,6),500); area((5,-2,3),(.7,6),260,(.8,.9,1)); area((0,4,6),(5,2),300 if mode=='glass' else 45)
    if mode=='glass':
        bg.inputs[0].default_value=(.55,.68,.85,1); bg.inputs[1].default_value=.35
        sc.cycles.film_transparent_glass=True; lathe(glass_prof(H),glass)
    else:
        bg.inputs[0].default_value=(.30,.62,1,1); bg.inputs[1].default_value=.7
        lathe(water_prof(H),water)
    bpy.context.view_layer.update()
    for n,p in {'rim':(0,0,H),'rim_front':(0,-1,H),'in_bottom':(0,0,.21),'in_bottom_front':(0,-.925,.21),'base':(0,-1,0),'left':(-1,0,1),'inleft':(-.925,0,1)}.items():
        q=w2c(sc,co,Vector(p)); print('PT',n,round(q.x,4),round(1-q.y,4))
else:
    bg.inputs[0].default_value=(.03,.06,.16,1); bg.inputs[1].default_value=1.2
    wood=mat('t',Base_Color=(.035,.05,.12,1),Roughness=.28)
    bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(wood)
    lathe(glass_prof(3.6),glass,.95,.25); lathe(water_prof(2.35),water,.95,.25)
    lathe(glass_prof(2.4),glass,-1.2,-.35); lathe(water_prof(1.75),water,-1.2,-.35)
    area((-5,-4,5),(2,6),900,(1,.95,.88)); area((6,-1,4),(1.2,6),700,(.55,.8,1)); area((0,5,9),(9,3),420,(.35,.6,1))
    co.location=(0,-11,5.0); co.rotation_euler=(Vector((-.05,0,1.45))-co.location).to_track_quat('-Z','Y').to_euler(); cam.lens=74
    sc.render.resolution_x=600; sc.render.resolution_y=700
sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=out; bpy.ops.render.render(write_still=True)
