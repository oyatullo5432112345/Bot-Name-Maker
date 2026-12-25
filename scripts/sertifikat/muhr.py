import sys,math,json,bpy,bmesh
sys.path.insert(0,'/home/user/Bot-Name-Maker/scripts/blender')
import asos as A
from asos import *
K=float(sys.argv[2]) if len(sys.argv)>2 else 1
A.new(int(900*K),int(1120*K),int(sys.argv[1]),True);sc=A.sc
sc.world.node_tree.nodes['Background'].inputs[1].default_value=.75
G=(1,.66,.26);oltin=mat(G,.24,1,.2,bump=0);mat2=mat((1,.6,.2),.45,1,0,bump=90);siyoh=mat((.02,.035,.22),.55,0,.05);bin_=mat((.12,.03,.32),.55,0,.05)
# lenta dumlari: to'lqinli mato
def dum(x,b,m,z):
    n=40;w=.42;v=[];f=[]
    for i in range(n+1):
        t=i/n;y=-.4-t*2.35
        for s in (-1,0,1):
            yy=y+(.26 if s==0 and i==n else 0)
            v.append((s*w,yy,.07*math.sin(t*5+b)+(.02 if s==0 else 0)))
    for i in range(n):
        for j in range(2):a=i*3+j;f.append((a,a+1,a+4,a+3))
    me=bpy.data.meshes.new('d');me.from_pydata(v,[],f);o=put(bpy.data.objects.new('d',me),m,(x,0,z),(0,0,b*13));s=o.modifiers.new('s','SOLIDIFY');s.thickness=.025
    # oltin chet
    for sx in(-1,1):
        vv=[];ff=[]
        for i in range(n+1):
            t=i/n;y=-.4-t*2.35;zz=.07*math.sin(t*5+b)+.03
            vv+=[(sx*w*.84,y,zz),(sx*w*.72,y,zz)]
        for i in range(n):a=i*2;ff.append((a,a+1,a+3,a+2))
        me=bpy.data.meshes.new('c');me.from_pydata(vv,[],ff);put(bpy.data.objects.new('c',me),oltin,(x,0,z),(0,0,b*13))
dum(-.42,-1,siyoh,-.18);dum(.42,1,bin_,-.14)
# tishli disk
n=48
def disk(r,am,k,h,m,z,bv):
    N=k*12;p=[(math.cos(2*math.pi*i/N)*(r+am*math.cos(k*2*math.pi*i/N)),math.sin(2*math.pi*i/N)*(r+am*math.cos(k*2*math.pi*i/N)),0) for i in range(N)]
    def f(bm):
        a=[bm.verts.new(q) for q in p];b=[bm.verts.new((x,y,h)) for x,y,_ in p]
        bm.faces.new(a);bm.faces.new(b)
        for i in range(N):bm.faces.new((a[i],a[(i+1)%N],b[(i+1)%N],b[i]))
    return put(mesh(f),m,(0,0,z),bevel=bv)
disk(1.62,.055,44,.12,oltin,0,.03);disk(1.43,0,12,.05,mat2,.11,.02)
def halqa(r,q,z,m=oltin):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=q,major_segments=160,minor_segments=20,location=(0,0,z));o=bpy.context.object;o.data.materials.append(m)
    for p in o.data.polygons:p.use_smooth=True
halqa(1.43,.035,.15);halqa(1.0,.03,.16);halqa(.94,.012,.16)
for i in range(72):
    a=2*math.pi*i/72;ball(.017,oltin,(1.375*math.cos(a),1.375*math.sin(a),.165))
def harf(t,s,loc,rz=0,m=siyoh,ex=.03):
    c=bpy.data.curves.new('t','FONT');c.body=t;c.size=s;c.extrude=ex;c.bevel_depth=.006;c.align_x='CENTER';c.align_y='CENTER';c.font=F;o=bpy.data.objects.new('t',c);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(0,0,rz);c.materials.append(m)
F=bpy.data.fonts.load('artifacts/api-server/assets/fonts/Montserrat-Bold.ttf')
def yoy(t,r,mid,step,yon):
    for i,h in enumerate(t):
        a=mid-yon*(i-(len(t)-1)/2)*step
        if h!=' ':harf(h,.225,(r*math.cos(a),r*math.sin(a),.17),a-math.pi/2 if yon==1 else a+math.pi/2)
yoy("TA'LIM PLATFORMASI",1.185,math.pi/2,.172,1);yoy("ONLAYN KURS",1.185,-math.pi/2,.172,-1)
def yulduz(R,z,x=0,y=0,h=.1):
    def f(bm):
        p=[bm.verts.new(((R if i%2==0 else R*.42)*math.cos(math.pi/2+i*math.pi/5),(R if i%2==0 else R*.42)*math.sin(math.pi/2+i*math.pi/5),0)) for i in range(10)];t=bm.verts.new((0,0,h))
        for i in range(10):bm.faces.new((p[i],p[(i+1)%10],t))
    put(mesh(f),oltin,(x,y,z),smooth=False)
for a in(math.pi-.42+.1,.42-.1): yulduz(.085,.16,1.185*math.cos(a-.0),1.185*math.sin(a)-.55,.05)
yulduz(.27,.16,0,.42,.12)
# ochiq kitob
def bet(s):
    v=[];f=[];N=16
    for i in range(N+1):
        t=i/N;x=s*(.03+t*.62);y=.10*math.sin(t*math.pi*.9)
        for q in(0,1):v.append((x,-.52+q*.52+y,.17+.07*math.sin(t*math.pi)))
    for i in range(N):a=i*2;f.append((a,a+1,a+3,a+2))
    me=bpy.data.meshes.new('b');me.from_pydata(v,[],f);o=put(bpy.data.objects.new('b',me),oltin);o.modifiers.new('s','SOLIDIFY').thickness=.05
    for j in range(3):
        N=12;v=[];f=[]
        for i in range(N+1):
            t=.16+i/N*.66;x=s*(.03+t*.62);y=.10*math.sin(t*math.pi*.9);z=.232+.07*math.sin(t*math.pi)
            v+=[(x,-.40+j*.125+y,z),(x,-.365+j*.125+y,z)]
        for i in range(N):a=i*2;f.append((a,a+1,a+3,a+2))
        me=bpy.data.meshes.new('q');me.from_pydata(v,[],f);put(bpy.data.objects.new('q',me),mat2)
bet(-1);bet(1)
c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);sc.collection.objects.link(co);sc.camera=co;c.type='ORTHO';c.ortho_scale=4.65;co.location=(0,-.52,10)
for loc,e,s in(((-1.6,2.2,12),620,7),((-3,4,5),160,1.5),((4,1,4),60,2)):
    l=bpy.data.lights.new('l','AREA');l.energy=e;l.size=s;o=bpy.data.objects.new('l',l);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
sc.render.filepath='muhr.png';bpy.ops.render.render(write_still=True)
