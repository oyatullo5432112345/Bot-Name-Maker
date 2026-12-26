# 13 ta unvon medali (public/imagine/unvon). Belgilar lucide (ISC) ikonkalaridan. Ishga tushirish: python unvonlar.py 384 32 <unvon idlari>
import sys, json, math, os
sys.path.insert(0, os.path.dirname(__file__))
import asos as A, bpy
from mathutils import Vector
C = json.load(open(os.path.join(os.path.dirname(__file__), 'unvonlar.json')))
BR=(.62,.24,.07); KU=(.78,.80,.84); OL=(1,.56,.10)
# metall, yuz (emal) rangi, shakl tomonlari soni (0: silliq doira), to'ldirilgan belgi, dafna
M = {
 'boshlangich':(BR,(.16,.045,.012),0,0,0),'zukko':(BR,(.16,.045,.012),24,1,0),
 'intiluvchan':(KU,(.05,.06,.085),0,1,0),'tafakkur_sohibi':(KU,(.05,.06,.085),24,0,0),
 'ilgor':(KU,(.0,.17,.07),0,1,1),'alloma':(OL,(.0,.17,.09),24,0,1),
 'zafarli':(KU,(.01,.07,.42),0,0,1),'ustoz_daraja':(OL,(.02,.05,.42),24,0,1),
 'sinf_yetakchisi':(OL,(.32,.11,.008),0,1,1),'maktab_akademigi':(OL,(.32,.11,.008),24,0,1),
 'tuman_chempioni':(OL,(.38,.005,.02),24,0,1),'olimp_choqqisi':(OL,(.13,.02,.42),24,1,1),
 'buyuk_afsona':(OL,(.40,.004,.03),24,1,1)}
def curve(pts, m, depth, z, fill=False, closed=False):
    cu = bpy.data.curves.new('c','CURVE'); cu.dimensions = '2D' if fill else '3D'
    s = cu.splines.new('POLY'); s.points.add(len(pts)-1)
    for p,(x,y) in zip(s.points,pts): p.co=(x,y,0,1)
    s.use_cyclic_u = closed
    if fill: cu.fill_mode='BOTH'; cu.extrude=depth; cu.bevel_depth=.02; cu.bevel_resolution=3
    else: cu.bevel_depth=depth; cu.bevel_resolution=5; cu.use_fill_caps=True
    o=bpy.data.objects.new('c',cu); A.sc.collection.objects.link(o); o.location=(0,0,z); cu.materials.append(m); return o
def disk(r,h,m,z,n=0,amp=0,bev=.05):
    N=360
    def f(bm):
        vs=[bm.verts.new(((r+amp*math.cos(n*2*math.pi*i/N))*math.cos(2*math.pi*i/N),(r+amp*math.cos(n*2*math.pi*i/N))*math.sin(2*math.pi*i/N),0)) for i in range(N)]
        fc=bm.faces.new(vs); import bmesh; e=bmesh.ops.extrude_face_region(bm,geom=[fc]); bmesh.ops.translate(bm,vec=(0,0,h),verts=[v for v in e['geom'] if isinstance(v,bmesh.types.BMVert)])
    return A.put(A.mesh(f),m,(0,0,z),bevel=bev)
def tor(R,r,m,z):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=160,minor_segments=20,location=(0,0,z)); o=bpy.context.object; o.data.materials.append(m); [setattr(p,'use_smooth',True) for p in o.data.polygons]
def barg(R,a,m,z,sgn):
    def f(bm):
        import bmesh; bmesh.ops.create_uvsphere(bm,u_segments=16,v_segments=10,radius=1); bmesh.ops.scale(bm,vec=(.135,.055,.05),verts=bm.verts)
        for v in bm.verts: v.co.y*=1-.75*max(0,v.co.x/.135)
    o=A.put(A.mesh(f),m,(R*math.cos(a),R*math.sin(a),z)); o.rotation_euler=(0,0,a+sgn*(math.pi/2-.42)); return o
def yasa(k, px, samples, out):
    met,yuz,n,fill,dafna=M[k]; A.new(px,px,samples,True)
    A.sc.view_settings.look='AgX - Medium High Contrast'
    m=A.mat(met,.27,1,.3); m2=A.mat([min(1,c*1.15) for c in met],.14,1,.5); mf=A.mat([min(1,c*1.25) for c in met],.42,.85,.4); y=A.mat(yuz,.38,.3,.25)
    disk(1.02,.2,m,0,n,.026 if n else 0,.06); tor(.93,.05,m2,.2); disk(.90,.03,y,.185,bev=.005)
    if dafna:
        for s in (1,-1):
            for i in range(9):
                a=-math.pi/2+s*(.28+i*.25)
                for rr in (.80,.725): barg(rr,a+(0 if rr>.75 else s*.1),m2,.235,s)
    sc=.043 if dafna else .055
    for c in C[k]:
        pts=[((x-12)*sc,(12-y0)*sc+(.02 if dafna else 0)) for x,y0 in c]; cl=math.dist(c[0],c[-1])<.3
        if fill and cl and len(pts)>12: curve(pts[:-1],mf,.035,.25,True,True)
        curve(pts[:-1] if cl else pts,m2,.042 if dafna else .052,.25,closed=cl)
    cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); A.sc.collection.objects.link(co); A.sc.camera=co
    cam.type='ORTHO'; cam.ortho_scale=2.22; co.location=(0,-1.1,5); co.rotation_euler=(Vector((0,0,.1))-co.location).to_track_quat('-Z','Y').to_euler()
    for loc,e,s in (((0,1.6,6),70,4.5),((-2.5,2.5,4),150,1.6),((3,-1,3),60,2.5),((0,-3.5,2.2),50,2)):
        l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=s; o=bpy.data.objects.new('l',l); A.sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    A.sc.render.threads_mode='FIXED'; A.sc.render.threads=2
    A.sc.render.filepath=out; bpy.ops.render.render(write_still=True)
px,s=int(sys.argv[1]),int(sys.argv[2])
for k in sys.argv[3:]: yasa(k,px,s,os.path.join(os.path.dirname(os.path.abspath(__file__)),k+'.png'))
