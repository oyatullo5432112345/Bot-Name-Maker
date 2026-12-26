# O'yinlar oroli: hamma binolar shu yerda chiziladi, yorug'lik bitta rasmga "pishiriladi", saytda jonli 3D bo'lib aylanadi.
#   python olam.py -- rasm out.png      tez ko'rish
#   python olam.py -- pishir 4096 64    olam.bin va olam.png
import bpy, bmesh, math, os, random, sys, struct, json
from mathutils import Vector, Matrix, Euler, noise
D=os.path.dirname(os.path.abspath(__file__)); A=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['rasm','o.png']
random.seed(11); bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection
FONT=bpy.data.fonts.load('/usr/share/fonts/opentype/inter/Inter-Black.otf')
def lin(h):
    v=[int(h[i:i+2],16)/255 for i in(1,3,5)]; return tuple(c/12.92 if c<=.04045 else((c+.055)/1.055)**2.4 for c in v)+(1,)
MAT={}
def mat(col,rough=.7,metal=0,shov=.12,emi=0):
    """Bir rangli, sal notekis material"""
    k=(col,rough,metal,shov,emi)
    if k in MAT: return MAT[k]
    m=bpy.data.materials.new(col); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; b=N['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    c=lin(col); g=N.new('ShaderNodeNewGeometry'); ns=N.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=1.7; ns.inputs['Detail'].default_value=7; L.new(g.outputs['Position'],ns.inputs['Vector'])
    r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.3; e[1].position=.7; e[0].color=tuple(x*(1-shov*1.6) for x in c[:3])+(1,); e[1].color=tuple(min(1,x*(1+shov)) for x in c[:3])+(1,)
    L.new(ns.outputs['Fac'],r.inputs[0]); L.new(r.outputs[0],b.inputs['Base Color'])
    if emi: L.new(r.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=emi
    MAT[k]=m; return m
def rasm(f,sx=1,sy=1,rough=.45,metal=0):
    """Naqsh: 'tex' UV dagi 1 birlik = sx,sy marta takror"""
    k=(f,sx,sy,rough)
    if k in MAT: return MAT[k]
    m=bpy.data.materials.new(f); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; b=N['Principled BSDF']; b.inputs['Roughness'].default_value=rough
    u=N.new('ShaderNodeUVMap'); u.uv_map='tex'; mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(sx,sy,1); t=N.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f'{D}/{f}.png',check_existing=True)
    L.new(u.outputs[0],mp.inputs[0]); L.new(mp.outputs[0],t.inputs[0]); 
    g=N.new('ShaderNodeNewGeometry'); ns=N.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=1.3; ns.inputs['Detail'].default_value=8; L.new(g.outputs['Position'],ns.inputs['Vector']); r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.32; e[1].position=.68; q=.72 if rough>.6 else .9; e[0].color=(q,q*.98,q*.95,1); e[1].color=(1.1,1.1,1.1,1); L.new(ns.outputs['Fac'],r.inputs[0])
    mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=0 if f.startswith('k-') or f=='sudoku' else 1; L.new(t.outputs[0],mx.inputs[6]); L.new(r.outputs[0],mx.inputs[7]); L.new(mx.outputs[2],b.inputs['Base Color'])
    if rough>.6: bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.6; bp.inputs['Distance'].default_value=.03; L.new(t.outputs[0],bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
    MAT[k]=m; return m
def yogoch(a='#6d4122',c='#a56f3f'):
    k=('y',a,c)
    if k in MAT: return MAT[k]
    m=bpy.data.materials.new('yogoch'); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; b=N['Principled BSDF']; b.inputs['Roughness'].default_value=.55
    u=N.new('ShaderNodeUVMap'); u.uv_map='tex'; mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(9,1.2,1); ns=N.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=1.6; ns.inputs['Detail'].default_value=6; ns.inputs['Distortion'].default_value=.7
    r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.33; e[1].position=.68; e[0].color=lin(a); e[1].color=lin(c); L.new(u.outputs[0],mp.inputs[0]); L.new(mp.outputs[0],ns.inputs[0]); L.new(ns.outputs['Fac'],r.inputs[0]); L.new(r.outputs[0],b.inputs['Base Color']); MAT[k]=m; return m
def skan(n,s,tus=(1,1,1),rough=.85,kuch=1):
    """Haqiqiy devor yoki yo'l surati (Poly Haven, CC0): bir birlikda s marta takror, tus: rang ko'paytmasi"""
    k=(n,s,tus)
    if k in MAT: return MAT[k]
    m=bpy.data.materials.new(n); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; b=N['Principled BSDF']; b.inputs['Roughness'].default_value=rough; P=os.environ['PH']+'/t/'+n
    u=N.new('ShaderNodeUVMap'); u.uv_map='tex'; mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(s,s,1); L.new(u.outputs[0],mp.inputs[0]); t=N.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(P+'/rang.jpg',check_existing=True); L.new(mp.outputs[0],t.inputs[0])
    g=N.new('ShaderNodeNewGeometry'); ns=N.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=.9; ns.inputs['Detail'].default_value=9; L.new(g.outputs['Position'],ns.inputs['Vector']); r=N.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.3; e[1].position=.7; e[0].color=tuple(x*.66 for x in tus)+(1,); e[1].color=tuple(x*1.12 for x in tus)+(1,); L.new(ns.outputs['Fac'],r.inputs[0])
    mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.clamp_result=False; mx.inputs[0].default_value=1; L.new(t.outputs[0],mx.inputs[6]); L.new(r.outputs[0],mx.inputs[7]); L.new(mx.outputs[2],b.inputs['Base Color'])
    q=N.new('ShaderNodeTexImage'); q.image=bpy.data.images.load(P+'/nor.jpg',check_existing=True); q.image.colorspace_settings.name='Non-Color'; L.new(mp.outputs[0],q.inputs[0]); nm=N.new('ShaderNodeNormalMap'); nm.uv_map='tex'; nm.inputs['Strength'].default_value=kuch; L.new(q.outputs[0],nm.inputs['Color']); L.new(nm.outputs[0],b.inputs['Normal'])
    MAT[k]=m; return m
def kafel(col,rough=.3):
    # Gumbaz koshini: mayda sirli g'ishtchalar, har biri sal boshqa tusda
    m=mat(col,rough,0,.26).copy(); N=m.node_tree.nodes; L=m.node_tree.links; b=N['Principled BSDF']; u=N.new('ShaderNodeUVMap'); u.uv_map='tex'; t=N.new('ShaderNodeTexBrick'); c=lin(col)
    for k,v in(('Scale',1),('Brick Width',.17),('Row Height',.075),('Mortar Size',.007)): t.inputs[k].default_value=v
    t.inputs['Color1'].default_value=tuple(x*.62 for x in c[:3])+(1,); t.inputs['Color2'].default_value=tuple(min(1,x*1.35) for x in c[:3])+(1,); t.inputs['Mortar'].default_value=tuple(x*.35 for x in c[:3])+(1,); L.new(u.outputs[0],t.inputs[0])
    o=b.inputs['Base Color'].links[0].from_socket; mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[0].default_value=.72; L.new(o,mx.inputs[6]); L.new(t.outputs[0],mx.inputs[7]); L.new(mx.outputs[2],b.inputs['Base Color']); return m
def eskirt(m,tus=.2,oqim=.4,past=.35,oqar=.12):
    """Eskirgan sirt: bo'lak tusi, tik devorda pastga oqqan kir, yerga yaqin nam va chang, oqargan dog'lar"""
    N=m.node_tree.nodes; L=m.node_tree.links; b=N['Principled BSDF']; asl=b.inputs['Base Color'].links[0].from_socket
    def M(op,a,c=None,d=None,q=False):
        n=N.new('ShaderNodeMath'); n.operation=op; n.use_clamp=q
        for i,v in enumerate((a,c,d)):
            if v is None: continue
            if isinstance(v,(int,float)): n.inputs[i].default_value=v
            else: L.new(v,n.inputs[i])
        return n.outputs[0]
    def chek(x,a,c): n=N.new('ShaderNodeMapRange'); n.interpolation_type='SMOOTHSTEP'; L.new(x,n.inputs[0]); n.inputs[1].default_value=a; n.inputs[2].default_value=c; return n.outputs[0]
    g=N.new('ShaderNodeNewGeometry'); at=N.new('ShaderNodeAttribute'); at.attribute_name='rnd'; r=at.outputs['Fac']
    xp=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],xp.inputs[0]); xn=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'],xn.inputs[0]); tik=M('SUBTRACT',1,M('ABSOLUTE',xn.outputs[2]),q=True)
    def shov(sc,det,mp=(1,1,1)): q=N.new('ShaderNodeMapping'); q.inputs['Scale'].default_value=mp; L.new(g.outputs['Position'],q.inputs[0]); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=sc; n.inputs['Detail'].default_value=det; L.new(q.outputs[0],n.inputs['Vector']); return n.outputs['Fac']
    iz=chek(shov(1,5,(7.5,7.5,.42)),.5,.72); dog=chek(shov(.75,6),.42,.66); kir=M('MULTIPLY',M('MULTIPLY',M('MULTIPLY',iz,M('ADD',dog,.35)),tik),oqim,q=True)
    yaqin=M('MULTIPLY',M('SUBTRACT',1,chek(M('ADD',xp.outputs[2],M('MULTIPLY',shov(2.3,5),.7)),.25,1.35)),past,q=True)
    qora=M('SUBTRACT',1,M('MAXIMUM',kir,yaqin)); tn=M('MULTIPLY_ADD',r,tus,1-tus*.55)
    def aral(tur,f,a,c):
        n=N.new('ShaderNodeMix'); n.data_type='RGBA'; n.blend_type=tur; n.clamp_result=False
        if isinstance(f,(int,float)): n.inputs[0].default_value=f
        else: L.new(f,n.inputs[0])
        L.new(a,n.inputs[6])
        if isinstance(c,tuple): n.inputs[7].default_value=c
        else: L.new(c,n.inputs[7])
        return n.outputs[2]
    k=N.new('ShaderNodeCombineColor'); L.new(M('MULTIPLY',tn,qora),k.inputs[0]); L.new(M('MULTIPLY',tn,M('POWER',qora,1.12)),k.inputs[1]); L.new(M('MULTIPLY',tn,M('POWER',qora,1.3)),k.inputs[2])
    o=aral('MIX',M('MULTIPLY',chek(shov(1.9,8),.58,.74),oqar),asl,(.62,.57,.48,1)); L.new(aral('MULTIPLY',1.0,o,k.outputs[0]),b.inputs['Base Color']); return m
GISHT=skan('white_sandstone_bricks_03',.95,(1.1,.9,.68)); TOSH=skan('rectangular_paving',.42,(1.95,1.85,1.72),.75); KOSHIN=rasm('koshin',1.7,1.7,.3); HOSHIYA=rasm('hoshiya',1.1,4.4,.3); ADRAS=rasm('adras',.7,.7,.9)
SUVOQ=mat('#e9d6b3',.9); OQ=mat('#d9d0bd',.75,0,.1); FIRUZA=kafel('#27858f'); KOK=mat('#1b3a6b',.35,0,.2); OLTIN=mat('#b98a3e',.32,.85,.12); QORA=mat('#22252e',.5); QIZIL=mat('#6f2a24',.6,0,.14); YASHIL=mat('#2c4f3f',.6,0,.14); SARIQ=mat('#a97f3d',.55,0,.14); HAVO=mat('#33536b',.55,0,.14); BINAF=mat('#4a4058',.55,0,.14); PUSHTI=mat('#8a5a50',.55,0,.14)
YONG=yogoch('#3f2616','#6d4426'); YOGOCH=yogoch('#6b4728','#a0744a'); OYNA=mat('#6fb6d6',.12,.1,.18); QORONGI=mat('#4a3626',.9); LAMPA=mat('#ffc477',.4,0,.02,9)
CHIROQLAR=[] # iliq chiroqlar: fonus va yo'l chiroqlari atrofini yoritadi
def yorit(x,y,z,k=1): p=Vector((OX,OY,OZ))+TR@Vector((x,y,z)); CHIROQLAR.append((p.x,p.y,p.z,k))
# --- shakllar. Hamma narsa OX,OY siljishi va QISM guruhiga tushadi
OX=OY=OZ=0; QISM='yer'; ASL={}; TR=Matrix()
def joyla(x,y,z,rot,fn):
    """fn ichidagi hamma narsa (x,y,z) ga ko'chib, rot ga buriladi"""
    global TR
    e=TR; TR=TR@Matrix.Translation((x,y,z))@Matrix.Rotation(rot,4,'Z'); fn(); TR=e
def qism(n,x,y,z):
    global OX,OY,OZ,QISM
    QISM=n; OX,OY,OZ=x,y,z; ASL[n]=(x,y,z)
TUS=random.Random(29)
def tusla(me,fn=None):
    """Har bo'lakning o'z tusi (0..1): bir xil devor va cherepitsa bo'lmaydi. fn(yuz raqami): yuzma-yuz"""
    a=me.attributes.new('rnd','FLOAT','CORNER'); q=TUS.random(); v=[0.0]*len(me.loops)
    for p in me.polygons:
        k=fn(p.index) if fn else q
        for li in p.loop_indices: v[li]=k
    a.data.foreach_set('value',v)
def obj(me,m,x=0,y=0,z=0,rot=(0,0,0),silliq=False):
    me.materials.append(m)
    if 'rnd' not in me.attributes: tusla(me)
    o=bpy.data.objects.new(QISM,me); o.location=Vector((OX,OY,OZ))+TR@Vector((x,y,z)); o.rotation_euler=(TR.to_3x3()@Euler(rot).to_matrix()).to_euler(); o['qism']=QISM; C.objects.link(o)
    if silliq:
        for p in me.polygons: p.use_smooth=True
    return o
def uvquti(me):
    u=me.uv_layers.new(name='tex')
    for p in me.polygons:
        n=p.normal; k=max(range(3),key=lambda i:abs(n[i]))
        for li in p.loop_indices:
            v=me.vertices[me.loops[li].vertex_index].co; u.data[li].uv=(v.y,v.z) if k==0 else((v.x,v.z) if k==1 else(v.x,v.y))
def quti(x,y,z,a,b,c,m,bev=.03,rot=0,rx=0,ry=0):
    """z: tagi"""
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=(a,b,c),verts=bm.verts)
    if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,a*.3,b*.3,c*.3),segments=1,profile=.5,affect='EDGES')
    me=bpy.data.meshes.new('q'); bm.to_mesh(me); bm.free(); uvquti(me); return obj(me,m,x,y,z+c/2,(rx,ry,rot))
def aylana(x,y,z,prof,m,seg=28,rot=(0,0,0),silliq=True,qirra=0,yoy=2*math.pi):
    """prof: [(r,z)] pastdan yuqoriga; qirra: gumbaz qovurg'alari soni"""
    # yuzalar tashqariga qarasin: ichkarisi ko'rinadigan halqa va tekis doiralar teskari yoziladi
    P=prof if math.dist(prof[0],prof[-1])<1e-6 else prof+[(0,prof[-1][1]),(0,prof[0][1])] # ochiq chiziq o'q orqali yopiladi
    ayl=sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(P,P[1:]+P[:1])); tesk=ayl<-1e-6 or(abs(ayl)<=1e-6 and prof[-1][0]>prof[0][0])
    if tesk: prof=prof[::-1]
    v=[];f=[];uv=[]; s=[0]
    for i in range(1,len(prof)): s.append(s[-1]+math.dist(prof[i],prof[i-1]))
    R=max(p[0] for p in prof)
    for (r,h) in prof:
        for k in range(seg+1):
            a=yoy*k/seg-math.pi/2; q=r*(1+.045*abs(math.sin(a*qirra/2))) if qirra else r; v.append((q*math.cos(a),q*math.sin(a),h))
    n=seg+1
    for i in range(len(prof)-1):
        for k in range(seg): f.append((i*n+k,i*n+k+1,(i+1)*n+k+1,(i+1)*n+k)); uv+= [(k/seg*yoy*R,s[i]),((k+1)/seg*yoy*R,s[i]),((k+1)/seg*yoy*R,s[i+1]),(k/seg*yoy*R,s[i+1])]
    me=bpy.data.meshes.new('a'); me.from_pydata(v,[],f); u=me.uv_layers.new(name='tex')
    for i,q in enumerate(uv): u.data[i].uv=q
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4); bmesh.ops.dissolve_degenerate(bm,dist=1e-4,edges=bm.edges); bm.to_mesh(me); bm.free()
    o=obj(me,m,x,y,z,rot)
    for p in me.polygons: p.use_smooth=silliq
    if silliq: me.set_sharp_from_angle(angle=math.radians(38))
    return o
def sil(x,y,z,r,h,m,r2=None,seg=24,rot=(0,0,0)):
    r2=r if r2 is None else r2; b=min(.03,r*.2,h*.2); return aylana(x,y,z,[(0,0),(r-b,0),(r,b),(r2,h-b),(max(r2-b,0),h),(0,h)],m,seg,rot)
def shar(x,y,z,r,m,sx=1,sy=1,sz=1,seg=20):
    n=seg//2; o=aylana(x,y,z,[(r*math.sin(math.pi*i/n),-r*math.cos(math.pi*i/n)) for i in range(n+1)],m,seg); o.scale=(sx,sy,sz); return o
def gumbaz(x,y,z,r,m,h=1.12,qirra=0,seg=40,tep=True):
    p=[]
    for i in range(15):
        t=i/14; a=t*math.pi/2; p.append((r*(math.cos(a)**.86)*(1+.05*math.sin(t*math.pi)),r*h*math.sin(a)))
    p[-1]=(0,r*h*1.04); aylana(x,y,z,p,m,seg,qirra=qirra)
    if tep: sil(x,y,z+r*h,r*.05,r*.28,OLTIN,r*.02,8); shar(x,y,z+r*h+r*.16,r*.075,OLTIN,seg=10); shar(x,y,z+r*h+r*.3,r*.05,OLTIN,seg=10)
def plita(pts,y,q,m,x=0,z=0):
    """XZ tekisligidagi ko'pburchak, qalinligi q (oldi y da)"""
    n=len(pts); v=[(a,0,b) for a,b in pts]+[(a,q,b) for a,b in pts]; f=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    me=bpy.data.meshes.new('p'); me.from_pydata(v,[],f); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bmesh.ops.triangulate(bm,faces=[g for g in bm.faces if len(g.verts)>4]); bm.to_mesh(me); bm.free(); uvquti(me); return obj(me,m,x,y,z)
def ravoq(w,h0,h1,n=9):
    """Uchli ravoq chizig'i: chapdan o'ngga"""
    p=[(-w,h0+(h1-h0)*math.sin(t*math.pi/2)**.9) if False else (-w*math.cos(t*math.pi/2)**.8,h0+(h1-h0)*math.sin(t*math.pi/2)**1.05) for t in[i/n for i in range(n+1)]]
    return p+[(-a,b) for a,b in reversed(p[:-1])]
def peshtoq(x,y,z,W,H,w,h0,h1,q,m,ichi=QORONGI,chuq=.45):
    plita([(-W/2,0),(-w/2,0)]+ravoq(w/2,h0,h1)+[(w/2,0),(W/2,0),(W/2,H),(-W/2,H)],y,q,m,x,z); plita([(-w/2,0)]+ravoq(w/2,h0,h1)+[(w/2,0)],y+chuq,.05,ichi,x,z)
def yozuv(t,x,y,z,s,m,q=.05,rot=(math.pi/2,0,0),qalin=.012):
    c=bpy.data.curves.new('t','FONT'); c.body=t; c.font=FONT; c.size=s; c.extrude=q; c.bevel_depth=qalin; c.bevel_resolution=0; c.resolution_u=3; c.align_x='CENTER'; c.align_y='CENTER'
    o=bpy.data.objects.new('t',c); me=bpy.data.meshes.new_from_object(o); bpy.data.objects.remove(o); me.materials.clear(); uvquti(me); return obj(me,m,x,y,z,rot)
def surat(x,y,z,a,b,f,rot=0,rx=0):
    """Rasmli karta: old yuzi butun rasm"""
    me=bpy.data.meshes.new('s'); me.from_pydata([(-a/2,0,0),(a/2,0,0),(a/2,0,b),(-a/2,0,b)],[],[(0,1,2,3)]); u=me.uv_layers.new(name='tex')
    for i,q in enumerate([(0,0),(1,0),(1,1),(0,1)]): u.data[i].uv=q
    return obj(me,rasm(f,1,1,.4),x,y,z,(rx,0,rot))
# --- tabiat
BARG=[mat(c,.85,0,.25) for c in('#4c9a3c','#66ad42','#3a8a44','#80b84a')]
for m in BARG:
    N=m.node_tree.nodes; L=m.node_tree.links; g=N.new('ShaderNodeNewGeometry'); w=N.new('ShaderNodeTexVoronoi'); w.inputs['Scale'].default_value=8.5; b=N.new('ShaderNodeBump'); b.inputs['Strength'].default_value=1; b.inputs['Distance'].default_value=.09; b.invert=True
    L.new(g.outputs['Position'],w.inputs['Vector']); L.new(w.outputs['Distance'],b.inputs['Height']); L.new(b.outputs[0],N['Principled BSDF'].inputs['Normal'])
    mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=.6; rr=N.new('ShaderNodeValToRGB'); rr.color_ramp.elements[0].color=(1.25,1.25,1.15,1); rr.color_ramp.elements[1].position=.75; rr.color_ramp.elements[1].color=(.42,.5,.42,1); L.new(w.outputs['Distance'],rr.inputs[0]); src=N['Principled BSDF'].inputs['Base Color'].links[0].from_socket; L.new(src,mx.inputs[6]); L.new(rr.outputs[0],mx.inputs[7]); L.new(mx.outputs[2],N['Principled BSDF'].inputs['Base Color'])
TANA=yogoch('#4b2f1a','#7a5230')
def toj(x,y,z,r,m,s=1):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=r); q=random.random()*50
    for v in bm.verts: v.co*=1+.32*noise.noise(v.co*(1.9/r)+Vector((q,q,0)))+.1*noise.noise(v.co*(5/r)+Vector((0,q,q))); v.co.z*=s
    me=bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); uvquti(me); return obj(me,m,x,y,z,silliq=True)
# O'simliklar saytda suratli tekislik bo'lib turadi (osimlik.py), bu yerda faqat joyi yoziladi va soyasi pishiriladi
OSIM=[]; sys.path.insert(0,D); import osimlik
BSOYA=bpy.data.materials.new('barg-soya'); BSOYA.use_nodes=True; _n=BSOYA.node_tree.nodes; _l=BSOYA.node_tree.links; _g=_n.new('ShaderNodeNewGeometry'); _w=_n.new('ShaderNodeTexNoise'); _w.inputs['Scale'].default_value=9; _t=_n.new('ShaderNodeMath'); _t.operation='GREATER_THAN'; _t.inputs[1].default_value=.44; _l.new(_g.outputs['Position'],_w.inputs['Vector']); _l.new(_w.outputs[0],_t.inputs[0]); _l.new(_t.outputs[0],_n['Principled BSDF'].inputs['Alpha']); _n['Principled BSDF'].inputs['Base Color'].default_value=(.08,.16,.04,1)
def osim(nom,x,y,z=0,k=1):
    global QISM
    if os.environ.get('OSIMSIZ'): return
    p=Vector((OX,OY,OZ))+TR@Vector((x,y,z)); OSIM.append((nom,p.x,p.y,p.z,k)); q=QISM; QISM='soya'
    if nom[0]=='o' and A[0]=='pishir': QISM=q; return
    if A[0]=='kartalar': # daraxt modellari 9 GB xotira oladi: kartalarda butalar va gullar yetadi
        if nom[0] in 'odta': QISM=q; return
        nom='g3' if nom[0]=='b' else nom
    if A[0] in('rasm','kartalar'): osimlik.qoy(nom,Matrix.Translation(p)@Matrix.Scale(k,4)); QISM=q; return
    if nom[0]=='g': toj(x,y,z+.12*k,.3*k,BSOYA,.45)
    else:
        a,qi,bal,en,*_=osimlik.T[nom]; r=dict(d=.82,t=.42,a=.6,b=.68)[nom[0]]*k*(1 if nom[0]!='d' else en/.72); h=bal*k
        if nom[0]=='b': toj(x,y,z+h*.24,r,BSOYA,.5)
        else: sil(x,y,z,.07*k,h*.5,TANA,.05*k,8); toj(x,y,z+h*.62,r,BSOYA,h*.4/r); toj(x+.2*k,y,z+h*.45,r*.7,BSOYA,h*.3/r)
    QISM=q
def daraxt(x,y,k=1,tur=None):
    osim(tur or random.choice(('d0','d1','d2','d3','d0','d2','t0','t1','t0','t1','a0','a1','d1','d4')),x,y,0,k); return
def buta(x,y,r=.28): osim(random.choice(('b0','b1','b2','b0','b1','b2','b3')),x,y,0,r*1.7)
GUL=[QIZIL,SARIQ,PUSHTI,BINAF,OQ]
def gulzor(x,y,a,b,n):
    for _ in range(max(1,n//3)): osim(random.choice(('g0','g1','g2','g3','g4')),x+random.uniform(-a,a)/2,y+random.uniform(-b,b)/2,0,random.uniform(.6,.85))
def chiroq(x,y):
    sil(x,y,0,.11,.1,QORA,.08,10); sil(x,y,.1,.032,1.35,QORA,.025,8); sil(x,y,1.42,.09,.05,QORA,.12,8); sil(x,y,1.47,.1,.22,LAMPA,.12,8); aylana(x,y,1.69,[(.16,0),(.05,.12),(0,.16)],QORA,8); yorit(x,y,1.35,1.5)
def orindiq(x,y,rot=0):
    c,s=math.cos(rot),math.sin(rot); P=lambda a,b:(x+a*c-b*s,y+a*s+b*c)
    for a in(-.36,.36): quti(*P(a,0),0,.07,.3,.26,QORA,.015,rot)
    for b in(-.1,.02,.14): quti(*P(0,b),.26,.95,.1,.05,YOGOCH,.015,rot)
    for h in(.42,.56): quti(*P(0,.2),h,.95,.05,.1,YOGOCH,.015,rot)
def supa(x,y,a,b,h=.18,m=None): quti(x,y,0,a,b,h,m or TOSH,.05)
# --- orol
RX,RY=17.2,14.4
def chet(a): return 1+.055*math.sin(3*a+.6)+.035*math.sin(5*a+2)+.02*math.sin(9*a)
YOL=[(-14.8,-10.2),(-12.5,-10.1),(-6,-9.7),(0,-9.9),(6,-9.7),(10.6,-9.2),(13.6,-7),(13.7,-3.4),(10.5,-1.5),(4,-1.2),(-3,-1.5),(-9.6,-1.2),(-13.2,1),(-13.2,4.6),(-10.2,6.8),(-5,7.1),(1,6.9),(7,7.1),(12,6.8)]
def spline(P,n=14):
    o=[]
    for i in range(len(P)-1):
        p0,p1,p2,p3=[Vector(P[max(0,min(len(P)-1,j))]) for j in(i-1,i,i+1,i+2)]
        for k in range(n): t=k/n; o.append(.5*((2*p1)+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3))
    return o+[Vector(P[-1])]
IZ=spline(YOL)
def yolgacha(x,y): return min((x-p.x)**2+(y-p.y)**2 for p in IZ)**.5
def yer():
    n=72; rr=[0]+[i/22 for i in range(1,19)]+[.86,.9,.94,.97,1,1.03,1.07,1.12]; v=[(0,0,0)]; f=[]
    for i,r in enumerate(rr[1:]):
        for k in range(n):
            a=2*math.pi*k/n; R=chet(a)*r; h=0 if r<.93 else -((r-.93)/.19)**1.3*1.5; 
            v.append((RX*R*math.cos(a),RY*R*math.sin(a),h+(.0 if r<.93 else .05*noise.noise(Vector((9*math.cos(a),9*math.sin(a),r*6))))))
    for k in range(n): f.append((0,1+k,1+(k+1)%n))
    for i in range(len(rr)-2):
        for k in range(n): a,b=1+i*n+k,1+i*n+(k+1)%n; f.append((a,a+n,b+n,b))
    me=bpy.data.meshes.new('yer'); me.from_pydata(v,[],f); uvquti(me)
    # rang: o't, chetida qum, nam qum (vertex rang)
    m=bpy.data.materials.new('yer'); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; b=N['Principled BSDF']; b.inputs['Roughness'].default_value=.95
    at=N.new('ShaderNodeAttribute'); at.attribute_name='chet'; g=N.new('ShaderNodeNewGeometry')
    n1=N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=.9; n1.inputs['Detail'].default_value=8; n2=N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=9; n2.inputs['Detail'].default_value=4
    for q in(n1,n2): L.new(g.outputs['Position'],q.inputs['Vector'])
    ot=N.new('ShaderNodeValToRGB'); e=ot.color_ramp.elements; e[0].position=.3; e[1].position=.72; e[0].color=lin('#3d5a2a'); e[1].color=lin('#7c8b48'); ee=e.new(.5); ee.color=lin('#566f33'); L.new(n1.outputs['Fac'],ot.inputs[0])
    mi=N.new('ShaderNodeMix'); mi.data_type='RGBA'; mi.blend_type='OVERLAY'; mi.inputs[0].default_value=.35; L.new(ot.outputs[0],mi.inputs[6]); L.new(n2.outputs['Fac'],mi.inputs[7])
    ad=N.new('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; ad.inputs[1].default_value=.09; L.new(n1.outputs['Fac'],ad.inputs[0]); L.new(at.outputs['Fac'],ad.inputs[2])
    qm=N.new('ShaderNodeValToRGB'); e=qm.color_ramp.elements; e[0].position=.925; e[1].position=.945; e[0].color=(0,0,0,1); e[1].color=(1,1,1,1); L.new(ad.outputs[0],qm.inputs[0])
    qu=N.new('ShaderNodeValToRGB'); e=qu.color_ramp.elements; e[0].position=.99; e[1].position=1.08; e[0].color=lin('#cdb88e'); e[1].color=lin('#94805a'); L.new(at.outputs['Fac'],qu.inputs[0])
    m2=N.new('ShaderNodeMix'); m2.data_type='RGBA'; L.new(qm.outputs[0],m2.inputs[0]); L.new(mi.outputs[2],m2.inputs[6]); L.new(qu.outputs[0],m2.inputs[7]); L.new(m2.outputs[2],b.inputs['Base Color'])
    at2=me.attributes.new('chet','FLOAT','POINT'); vals=[0]+[r for r in rr[1:] for _ in range(n)]
    for i,q in enumerate(vals): at2.data[i].value=q
    o=obj(me,m,silliq=True); return o
def yol(P,w,m,z=.025,chetm=None):
    v=[];f=[];uv=[];s=0
    for i,p in enumerate(P):
        d=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized(); n=Vector((-d.y,d.x)); s+=(p-P[i-1]).length if i else 0
        v+=[(p.x+n.x*w/2,p.y+n.y*w/2,z),(p.x-n.x*w/2,p.y-n.y*w/2,z)]; uv.append(s)
        if i: a=2*i; f.append((a-1,a+1,a,a-2))
    me=bpy.data.meshes.new('yol'); me.from_pydata(v,[],f); u=me.uv_layers.new(name='tex')
    for p in me.polygons:
        for li in p.loop_indices: q=me.loops[li].vertex_index; u.data[li].uv=(uv[q//2],(q%2)*w)
    return obj(me,m)
for q in(GISHT,SUVOQ,OQ): eskirt(q)
eskirt(TOSH,.16,.25,0,.05); eskirt(FIRUZA,.1,.42,0,.05); eskirt(KOSHIN,.06,.28,.2,.04); eskirt(HOSHIYA,.06,.25,.1,.04); eskirt(YONG,.45,.2,.25,.06); eskirt(YOGOCH,.4,.15,.2,.05)
exec(open(f'{D}/binolar.py').read())
exec(open(f'{D}/chiq.py').read())
