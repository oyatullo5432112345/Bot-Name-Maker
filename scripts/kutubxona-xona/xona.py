import bpy, math, random, sys, os
from mathutils import Vector, Matrix, Euler
# PH: Poly Haven'dan yuklangan CC0 model, sirt va osmon papkasi (ro'yxati README.md da)
PH=os.environ['PH']
D=os.path.dirname(os.path.abspath(__file__)); random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; C=S.collection
def lin(h):
    h=h.lstrip('#'); v=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4) for c in v)+(1,)
def mat(n,col=None,rough=.5,metal=0,**k):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    if col: b.inputs['Base Color'].default_value=lin(col)
    b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    for kk,v in k.items(): b.inputs[kk.replace('_',' ')].default_value=v
    return m
def nod(m,t,**k):
    n=m.node_tree.nodes.new(t)
    for a,v in k.items(): setattr(n,a,v)
    return n
def wood(n,a,b,scale=(1,1,12),rough=.38,planks=None):
    m=mat(n,None,rough); nt=m.node_tree; L=nt.links; P=nt.nodes['Principled BSDF']
    tc=nod(m,'ShaderNodeTexCoord'); mp=nod(m,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=scale
    oi=nod(m,'ShaderNodeObjectInfo'); add=nod(m,'ShaderNodeVectorMath',operation='ADD'); mul=nod(m,'ShaderNodeVectorMath',operation='SCALE'); mul.inputs['Scale'].default_value=13
    L.new(tc.outputs['Object'],mp.inputs['Vector']); cmb=nod(m,'ShaderNodeCombineXYZ')
    for i in 'XYZ': L.new(oi.outputs['Random'],cmb.inputs[i])
    L.new(cmb.outputs[0],mul.inputs[0]); L.new(mp.outputs[0],add.inputs[0]); L.new(mul.outputs[0],add.inputs[1])
    ns=nod(m,'ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=2.2; ns.inputs['Detail'].default_value=9; ns.inputs['Roughness'].default_value=.62; ns.inputs['Distortion'].default_value=.6
    L.new(add.outputs[0],ns.inputs['Vector']); cr=nod(m,'ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.32; cr.color_ramp.elements[1].position=.7
    cr.color_ramp.elements[0].color=lin(a); cr.color_ramp.elements[1].color=lin(b); L.new(ns.outputs['Fac'],cr.inputs['Fac'])
    out=cr.outputs['Color']
    if planks:
        br=nod(m,'ShaderNodeTexBrick'); br.offset=.37; br.inputs['Scale'].default_value=1; br.inputs['Brick Width'].default_value=planks[0]; br.inputs['Row Height'].default_value=planks[1]; br.inputs['Mortar Size'].default_value=.0022
        br.inputs['Color1'].default_value=(.62,.62,.62,1); br.inputs['Color2'].default_value=(1.12,1.12,1.12,1); br.inputs['Mortar'].default_value=(.12,.12,.12,1)
        L.new(tc.outputs['Object'],br.inputs['Vector']); mx=nod(m,'ShaderNodeMix',data_type='RGBA',blend_type='MULTIPLY'); mx.inputs['Factor'].default_value=1
        L.new(out,mx.inputs[6]); L.new(br.outputs['Color'],mx.inputs[7]); out=mx.outputs[2]
    L.new(out,P.inputs['Base Color'])
    bp=nod(m,'ShaderNodeBump'); bp.inputs['Strength'].default_value=.12; bp.inputs['Distance'].default_value=.01; L.new(ns.outputs['Fac'],bp.inputs['Height']); L.new(bp.outputs[0],P.inputs['Normal'])
    P.inputs['Coat Weight'].default_value=.25; P.inputs['Coat Roughness'].default_value=.25
    return m
def img(n,f,rough=.9,bump=0):
    m=mat(n,None,rough); t=nod(m,'ShaderNodeTexImage'); t.image=bpy.data.images.load(f"{D}/{f}"); m.node_tree.links.new(t.outputs[0],m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    if bump:
        ns=nod(m,'ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=420; b=nod(m,'ShaderNodeBump'); b.inputs['Strength'].default_value=bump; m.node_tree.links.new(ns.outputs['Fac'],b.inputs['Height']); m.node_tree.links.new(b.outputs[0],m.node_tree.nodes['Principled BSDF'].inputs['Normal'])
    return m
def emi(n,c,s):
    m=mat(n); P=m.node_tree.nodes['Principled BSDF']; P.inputs['Emission Color'].default_value=lin(c); P.inputs['Emission Strength'].default_value=s; P.inputs['Base Color'].default_value=lin(c); return m
def sirt(n,pap,olch,burish=(0,0,0),rang=None,nor=.6,siljit=True,gad=1,tekis=0):
    """Poly Haven sirti, qutiga proyeksiya bilan (UV shart emas); olch: rasm eni, metr"""
    m=mat(n); nt=m.node_tree; L=nt.links; P=nt.nodes['Principled BSDF']; tc=nod(m,'ShaderNodeTexCoord'); mp=nod(m,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/olch,)*3; mp.inputs['Rotation'].default_value=[math.radians(a) for a in burish]; L.new(tc.outputs['Object'],mp.inputs[0]); v=mp.outputs[0]
    if siljit:
        oi=nod(m,'ShaderNodeObjectInfo'); mu=nod(m,'ShaderNodeMath',operation='MULTIPLY'); mu.inputs[1].default_value=37; ad=nod(m,'ShaderNodeVectorMath',operation='ADD'); L.new(oi.outputs['Random'],mu.inputs[0]); L.new(v,ad.inputs[0]); L.new(mu.outputs[0],ad.inputs[1]); v=ad.outputs[0]
    def t(f,cs):
        i=nod(m,'ShaderNodeTexImage',projection='BOX',projection_blend=.1); i.image=bpy.data.images.load(f"{PH}/t/{pap}/{f}.jpg",check_existing=True); i.image.colorspace_settings.name=cs; L.new(v,i.inputs[0]); return i.outputs[0]
    c=t('rang','sRGB')
    if rang: mx=nod(m,'ShaderNodeMix',data_type='RGBA',blend_type='MULTIPLY'); mx.inputs[0].default_value=1; L.new(c,mx.inputs[6]); mx.inputs[7].default_value=rang+(1,); c=mx.outputs[2]
    if tekis: mx=nod(m,'ShaderNodeMix',data_type='RGBA'); mx.inputs[0].default_value=tekis; L.new(c,mx.inputs[6]); mx.inputs[7].default_value=lin('#efe6d6'); c=mx.outputs[2]
    L.new(c,P.inputs['Base Color']); g=t('gad','Non-Color'); gm=nod(m,'ShaderNodeMath',operation='MULTIPLY'); gm.inputs[1].default_value=gad; L.new(g,gm.inputs[0]); L.new(gm.outputs[0],P.inputs['Roughness'])
    b=nod(m,'ShaderNodeBump'); b.inputs['Strength'].default_value=nor; b.inputs['Distance'].default_value=.003; L.new(g,b.inputs['Height']); L.new(b.outputs[0],P.inputs['Normal']); return m
def taxta(n,toq,och,gad=.5,sir=.3):
    """Yog'och: tolasi bo'lakning bo'yi bilan ketadi (UV metrda), har bo'lakning tusi o'zicha, burchak va choklari to'qroq"""
    m=mat(n); nt=m.node_tree; L=nt.links; P=nt.nodes['Principled BSDF']; uv=nod(m,'ShaderNodeUVMap',uv_map='tola'); oi=nod(m,'ShaderNodeObjectInfo')
    def xar(sx,sy): p=nod(m,'ShaderNodeMapping'); p.inputs['Scale'].default_value=(sx,sy,1); L.new(uv.outputs[0],p.inputs[0]); return p.outputs[0]
    def rasm(f,cs): i=nod(m,'ShaderNodeTexImage'); i.image=bpy.data.images.load(f"{PH}/t/european_walnut_veneer_05/{f}.jpg",check_existing=True); i.image.colorspace_settings.name=cs; L.new(xar(1/1.1,1/1.1),i.inputs[0]); return i.outputs[0]
    def shov(sx,sy,d,q): t=nod(m,'ShaderNodeTexNoise'); t.inputs['Scale'].default_value=1; t.inputs['Detail'].default_value=d; t.inputs['Distortion'].default_value=q; L.new(xar(sx,sy),t.inputs['Vector']); return t.outputs[0]
    def hisob(a,b,op): k=nod(m,'ShaderNodeMath',operation=op); L.new(a,k.inputs[0]); (L.new(b,k.inputs[1]) if hasattr(b,'links') else setattr(k.inputs[1],'default_value',b)); return k.outputs[0]
    def oraliq(a,x0,x1,y0,y1): k=nod(m,'ShaderNodeMapRange'); L.new(a,k.inputs[0]); [setattr(k.inputs[q],'default_value',v) for q,v in((1,x0),(2,x1),(3,y0),(4,y1))]; return k.outputs[0]
    gul=hisob(hisob(shov(1.1,13,4,1.6),.62,'MULTIPLY'),hisob(shov(3,120,3,.2),.38,'MULTIPLY'),'ADD')
    cr=nod(m,'ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].position=.30; e[0].color=lin(toq); e[1].position=.70; e[1].color=lin(och); L.new(gul,cr.inputs[0])
    tus=hisob(oi.outputs['Random'],7.3,'MULTIPLY'); tus=hisob(tus,0,'FRACT'); tus=oraliq(tus,0,1,.72,1.2)
    bw=nod(m,'ShaderNodeRGBToBW'); L.new(rasm('rang','sRGB'),bw.inputs[0]); tola=oraliq(bw.outputs[0],.07,.17,.62,1.3)
    ao=nod(m,'ShaderNodeAmbientOcclusion',samples=4); ao.inputs['Distance'].default_value=.05; kir=oraliq(ao.outputs['AO'],.35,.85,.5,1)
    hs=nod(m,'ShaderNodeHueSaturation'); L.new(cr.outputs[0],hs.inputs['Color']); L.new(hisob(hisob(tus,tola,'MULTIPLY'),kir,'MULTIPLY'),hs.inputs['Value']); L.new(hs.outputs[0],P.inputs['Base Color'])
    g=rasm('gad','Non-Color'); L.new(hisob(g,gad/.5,'MULTIPLY'),P.inputs['Roughness']); b=nod(m,'ShaderNodeBump'); b.inputs['Strength'].default_value=.35; b.inputs['Distance'].default_value=.002; L.new(g,b.inputs['Height']); L.new(b.outputs[0],P.inputs['Normal'])
    P.inputs['Coat Weight'].default_value=sir; P.inputs['Coat Roughness'].default_value=.22; return m
YONG=YONGX=YONGY=taxta('yongoq','#38200f','#8a5a33')
POL=sirt('pol','herringbone_parquet',1.9,rang=(.62,.60,.60),siljit=False,gad=.62,nor=.9); DEVOR=sirt('devor','painted_plaster_wall',2.2,rang=(1.75,1.8,1.7),siljit=False,nor=.45,tekis=.5); SHIFT=mat('shift','#f3eee4',.9)
OLTIN=mat('oltin','#c99a45',.25,1); QORA=mat('qora','#1c1a18',.4,.6); SHISHA=mat('shisha','#ffffff',.05,0,Transmission_Weight=1,IOR=1.1)
CHARM=mat('charm','#5a2a16',.42,0,Coat_Weight=.2); YASHIL=mat('yashil','#0f4a3a',.7,0,Sheen_Weight=.5); BARG=mat('barg','#2f6b2f',.5,0,Subsurface_Weight=.1); TUVAK=mat('tuvak','#e8ecee',.25); QOGOZ=mat('qogoz','#efe4c8',.85); VARAQ=mat('varaq','#d9c9a4',.95)
GILAM=img('gilam','gilam.png',.95,.25); nt=GILAM.node_tree; P=nt.nodes['Principled BSDF']; k=P.inputs['Base Color'].links[0].from_socket; tc=nod(GILAM,'ShaderNodeTexCoord'); mp=nod(GILAM,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=(3,60,1); n1=nod(GILAM,'ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=1; n1.inputs['Detail'].default_value=8; n1.inputs['Roughness'].default_value=.7; mr=nod(GILAM,'ShaderNodeMapRange'); mr.inputs[1].default_value=.25; mr.inputs[2].default_value=.75; mr.inputs[3].default_value=.62; mr.inputs[4].default_value=1.35; mx=nod(GILAM,'ShaderNodeMix',data_type='RGBA',blend_type='MULTIPLY'); mx.inputs[0].default_value=1
for a,b in((tc.outputs['Object'],mp.inputs[0]),(mp.outputs[0],n1.inputs['Vector']),(n1.outputs[0],mr.inputs[0]),(k,mx.inputs[6]),(mr.outputs[0],mx.inputs[7]),(mx.outputs[2],P.inputs['Base Color'])): nt.links.new(a,b)
P.inputs['Sheen Weight'].default_value=.35; STOLX=taxta('stolx','#2e180b','#7a4524',.38,.5); LAGAN=img('lagan','lagan.png',.12)
def tola(me,f,_=None):
    """Yog'och uchun UV: u bo'lakning bo'yi bo'ylab, metrda; har bo'lakda tasodifiy joydan boshlanadi"""
    uv=me.uv_layers.new(name='tola'); a,b=TUS.uniform(0,40),TUS.uniform(0,40)
    for p in me.polygons:
        for li in p.loop_indices: u,v=f(me.vertices[me.loops[li].vertex_index].co,p.normal); uv.data[li].uv=(u+a,v+b)
TUS=random.Random(5)
def box(x,y,z,sx,sy,sz,m,bev=0.004,rot=0,name='b'):
    me=bpy.data.meshes.get('kub') or bpy.data.meshes.new('kub')
    if not me.polygons:
        v=[(a,b,c) for a in(-.5,.5) for b in(-.5,.5) for c in(-.5,.5)]; me.from_pydata(v,[],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)])
    me=me.copy(); me.transform(__import__('mathutils').Matrix.Diagonal((sx,sy,sz,1))); me.materials.append(m)
    L=[sx,sy,sz]; bo=L.index(max(L)); m in(YONG,STOLX) and tola(me,lambda v,n:(v[bo],v[[q for q in(0,1,2) if q!=bo and q!=max(range(3),key=lambda e:abs(n[e]))][0]] if max(range(3),key=lambda e:abs(n[e]))!=bo else v[(bo+1)%3]*.3),(bo,))
    o=bpy.data.objects.new(name,me); o.location=(x,y,z); o.rotation_euler=(0,0,rot); C.objects.link(o)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=2
    return o
def cyl(x,y,z,r,h,m,r2=None,seg=40,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cone_add(vertices=seg,radius1=r,radius2=r if r2 is None else r2,depth=h,location=(x,y,z),rotation=rot); o=bpy.context.object; o.data.materials.append(m)
    if m in(YONG,STOLX): tola(o.data,lambda v,n:(v.z,math.atan2(v.y,v.x)*r))
    for p in o.data.polygons: p.use_smooth=len(p.vertices)==4
    return o
def ball(x,y,z,r,m,s=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24,radius=r,location=(x,y,z)); o=bpy.context.object; o.scale=s; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=True
    return o
def kitob(M,w,dp,h,m):
    """M: joyi (kitob tagi markazi, tirqishi +y tomonda)"""
    q=[(-.5*w,-dp/2)]+[(w/2*math.sin(a),dp/2-w*.32+w*.32*math.cos(a)) for a in [math.radians(-90+22.5*k) for k in range(9)]]+[(.5*w,-dp/2)]; tt=min(.0028,w*.12); ich=[(max(-w/2+tt,min(w/2-tt,x)),y if k in(0,len(q)-1) else y-tt) for k,(x,y) in enumerate(q)]; n=len(q); vs=[(x,y,z) for z in(0,h) for x,y in q]+[(x,y,z) for z in(0,h) for x,y in ich]; F=[]
    for k in range(n-1): F+=[(k,k+1,n+k+1,n+k),(2*n+k+1,2*n+k,3*n+k,3*n+k+1),(n+k,n+k+1,3*n+k+1,3*n+k),(k+1,k,2*n+k,2*n+k+1)]
    c=len(F); F+=[(0,n,3*n,2*n),(2*n-1,n-1,3*n-1,4*n-1)]; b=len(vs); u=.004; vs+=[(x,max(y,-dp/2+.004),z) for z in(u,h-u) for x,y in ich]; pp=len(F); F+=[tuple(b+n+k for k in range(n)),tuple(b+k for k in reversed(range(n))),(b,b+n,b+2*n-1,b+n-1)]
    me=bpy.data.meshes.new('kt'); me.from_pydata(vs,[],F); me.materials.append(m); me.materials.append(VARAQ)
    for i,p in enumerate(me.polygons):
        p.material_index=int(i>=pp); p.use_smooth=i%4==0 and 4<=i<c-4
    o=bpy.data.objects.new('kt',me); o.matrix_world=M; C.objects.link(o); return o
_mod={}
def model(a,x,y,z,s=1,rot=0,nom=None,rang=None):
    """Poly Haven modeli: ostki markazi (x,y,z) ga. nom: faqat shu so'zli bo'laklar; rang: och matosini bo'yash"""
    if (a,nom) not in _mod:
        old=set(S.objects); bpy.ops.import_scene.gltf(filepath=f"{PH}/m/{a}/{a}.gltf"); N=[o for o in S.objects if o not in old]; bpy.context.view_layer.update(); L=[]
        for o in N:
            if o.type=='MESH' and (not nom or any(k in o.name for k in nom.split())): L.append((o.data,o.matrix_world.copy()))
        P=[mw@v.co for me,mw in L for v in me.vertices]; lo=[min(p[k] for p in P) for k in range(3)]; hi=[max(p[k] for p in P) for k in range(3)]; T=Matrix.Translation((-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2,-lo[2])); _mod[a,nom]=[(me,T@mw) for me,mw in L]
        for o in N: bpy.data.objects.remove(o)
        if rang:
            for m in {m for me,_ in L for m in me.materials}:
                nt=m.node_tree; b=nt.nodes['Principled BSDF']; c=b.inputs['Base Color'].links[0].from_socket; bw=nod(m,'ShaderNodeRGBToBW'); r=nod(m,'ShaderNodeMapRange'); r.inputs[1].default_value=.16; r.inputs[2].default_value=.3; mu=nod(m,'ShaderNodeMix',data_type='RGBA',blend_type='MULTIPLY'); mu.inputs[7].default_value=lin(rang); nt.links.new(c,bw.inputs[0]); nt.links.new(bw.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],mu.inputs[0]); nt.links.new(c,mu.inputs[6]); tk=nod(m,'ShaderNodeMix',data_type='RGBA'); tk.inputs[7].default_value=lin('#1f4a3b'); kk=nod(m,'ShaderNodeMath',operation='MULTIPLY'); kk.inputs[1].default_value=.72; nt.links.new(r.outputs[0],kk.inputs[0]); nt.links.new(kk.outputs[0],tk.inputs[0]); nt.links.new(mu.outputs[2],tk.inputs[6]); nt.links.new(tk.outputs[2],b.inputs['Base Color']); g=b.inputs['Roughness'].links[0].from_socket; mk=nod(m,'ShaderNodeMath',operation='MAXIMUM'); mk.inputs[1].default_value=.58; nt.links.new(g,mk.inputs[0]); nt.links.new(mk.outputs[0],b.inputs['Roughness'])
    M=Matrix.Translation((x,y,z))@Matrix.Rotation(rot,4,'Z')@Matrix.Scale(s,4); r=[]
    for me,mw in _mod[a,nom]: o=bpy.data.objects.new(a,me); o.matrix_world=M@mw; C.objects.link(o); r.append(o)
    return r
X,Y,Z=4,3,3.3
# pol, shift, devorlar
box(0,0,-.05,8.4,6.4,.1,POL,0); box(0,0,Z+.05,8.4,6.4,.1,SHIFT,0)
box(0,Y+.1,Z/2,8.4,.2,Z,DEVOR,0); box(0,-Y-.1,Z/2,8.4,.2,Z,DEVOR,0); box(X+.1,0,Z/2,.2,6.4,Z,DEVOR,0)
# chap devor: ikkita baland deraza
W=[(-1.35,1.5),(1.35,1.5)]; zb,zt=.55,2.85
edges=[-3.2]+[e for c,w in W for e in(c-w/2,c+w/2)]+[3.2]
for a,b in zip(edges[::2],edges[1::2]): box(-X-.1,(a+b)/2,Z/2,.2,b-a,Z,DEVOR,0)
for c,w in W:
    box(-X-.1,c,zb/2,.2,w,zb,DEVOR,0); box(-X-.1,c,(zt+Z)/2,.2,w,Z-zt,DEVOR,0)
    box(-X-.05,c,zb,.24,w+.06,.05,YONG)
    for y in(c-w/2,c,c+w/2): box(-X-.06,y,(zb+zt)/2,.08,.06,zt-zb,SHIFT)
    for z in(zb+.04,(zb+zt)/2+.45,zt): box(-X-.06,c,z,.07,w-.002,.056,SHIFT)
    # parda
    PARDA=bpy.data.materials.get('parda') or mat('parda','#efe6d6',.9,0,Transmission_Weight=0,Sheen_Weight=.3)
    for s in(-1,1):
        n=160; vs=[]; 
        for i in range(n+1):
            t=i/n; y=c+s*(w/2+.22-.42*t); x=-X+.12+.034*math.sin(t*46+.8*math.sin(t*9))+.012*math.sin(t*113)
            vs+= [(x,y,.03),(x-.0,y,3.02)]
        me=bpy.data.meshes.new('p'); me.from_pydata(vs,[],[(2*i,2*i+2,2*i+3,2*i+1) for i in range(n)]); me.materials.append(PARDA)
        for p in me.polygons: p.use_smooth=True
        o=bpy.data.objects.new('p',me); C.objects.link(o)
    cyl(-X+.12,c,3.05,.016,w+.8,OLTIN,rot=(math.pi/2,0,0))
# shift to'sinlari va karniz
for x in(-2.7,-.9,.9,2.7): box(x,0,Z-.08,.16,6,.16,YONGY,.01)
for y in(-Y+.03,Y-.03): box(0,y,Z-.05,8,.07,.1,SHIFT,.02); box(0,y,.07,8,.03,.14,YONGX)
for x in(-X+.03,X-.03): box(x,0,Z-.05,.07,6,.1,SHIFT,.02)
box(-X+.015,0,.07,.03,6,.14,YONGY,.006)
# --- javonlar
kit=[]
SP=['#5a1a1a','#1f3a5f','#1e4d3a','#5a3a1a','#7a5a22','#4a2c1c','#8a6a3a','#2a2a2e','#7a2a20','#c2a46a','#27506b','#e0d3b4']
SPM=[]
for i,c in enumerate(SP):
    m=mat(f'sp{i}',c,.55); nt=m.node_tree; P=nt.nodes['Principled BSDF']; tc=nod(m,'ShaderNodeTexCoord'); sx=nod(m,'ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'],sx.inputs[0])
    w=nod(m,'ShaderNodeValToRGB'); w.color_ramp.interpolation='CONSTANT'; el=w.color_ramp.elements; el[0].position=0; el[0].color=(0,0,0,1); el[1].position=.12+.02*(i%3); el[1].color=(1,1,1,1)
    for q,v in((.135+.02*(i%3),0),(.62+.03*(i%3),1),(.632+.03*(i%3),0),(.84,1),(.855,0),(.9,1),(.908,0)): ee=el.new(q); ee.color=(v,v,v,1)
    oi=nod(m,'ShaderNodeObjectInfo'); hs=nod(m,'ShaderNodeHueSaturation'); hs.inputs['Color'].default_value=lin(c)
    for k,a,b,f in(('Hue',.485,.515,1),('Saturation',.5,.95,7.3),('Value',.55,1.5,3.7)):
        fr=nod(m,'ShaderNodeMath',operation='MULTIPLY'); fr.inputs[1].default_value=f; ff=nod(m,'ShaderNodeMath',operation='FRACT'); mr=nod(m,'ShaderNodeMapRange'); mr.inputs[3].default_value=a; mr.inputs[4].default_value=b; nt.links.new(oi.outputs['Random'],fr.inputs[0]); nt.links.new(fr.outputs[0],ff.inputs[0]); nt.links.new(ff.outputs[0],mr.inputs[0]); nt.links.new(mr.outputs[0],hs.inputs[k])
    # zarhal yozuv: tirqish o'rtasida, chiziqlar orasida
    mp=nod(m,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=(5,.1,46); av=nod(m,'ShaderNodeVectorMath',operation='ADD'); nt.links.new(tc.outputs['Generated'],mp.inputs[0]); nt.links.new(mp.outputs[0],av.inputs[0]); nt.links.new(oi.outputs['Random'],av.inputs[1]); nz=nod(m,'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1; nz.inputs['Detail'].default_value=3; nt.links.new(av.outputs[0],nz.inputs['Vector'])
    def oraliq(chiq,a,b):
        p=nod(m,'ShaderNodeMath',operation='GREATER_THAN'); p.inputs[1].default_value=a; q=nod(m,'ShaderNodeMath',operation='LESS_THAN'); q.inputs[1].default_value=b; k=nod(m,'ShaderNodeMath',operation='MULTIPLY'); nt.links.new(chiq,p.inputs[0]); nt.links.new(chiq,q.inputs[0]); nt.links.new(p.outputs[0],k.inputs[0]); nt.links.new(q.outputs[0],k.inputs[1]); return k.outputs[0]
    def kop(a,b,op='MULTIPLY'): k=nod(m,'ShaderNodeMath',operation=op); nt.links.new(a,k.inputs[0]); nt.links.new(b,k.inputs[1]); return k.outputs[0]
    yoz=kop(kop(oraliq(nz.outputs[0],.52,2),oraliq(sx.outputs['X'],.24,.76)),kop(oraliq(sx.outputs['Z'],.68,.81),oraliq(sx.outputs['Y'],.8,2))); nt.links.new(sx.outputs['Z'],w.inputs[0]); zar=kop(kop(w.outputs[0],oraliq(sx.outputs['Y'],.75,2)),yoz,'MAXIMUM')
    gn=nod(m,'ShaderNodeTexNoise'); gn.inputs['Scale'].default_value=60; gn.inputs['Detail'].default_value=6; to=nod(m,'ShaderNodeTexCoord'); nt.links.new(to.outputs['Object'],gn.inputs['Vector']); gr=nod(m,'ShaderNodeMapRange'); gr.inputs[3].default_value=.32; gr.inputs[4].default_value=.8; nt.links.new(gn.outputs[0],gr.inputs[0]); nt.links.new(gr.outputs[0],P.inputs['Roughness']); bu=nod(m,'ShaderNodeBump'); bu.inputs['Strength'].default_value=.25; bu.inputs['Distance'].default_value=.001; nt.links.new(gn.outputs[0],bu.inputs['Height']); nt.links.new(bu.outputs[0],P.inputs['Normal']); nt.links.new(zar,P.inputs['Metallic'])
    mx=nod(m,'ShaderNodeMix',data_type='RGBA'); nt.links.new(hs.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=lin('#d9b05c' if i!=9 and i!=11 else '#6b1f1f'); nt.links.new(zar,mx.inputs[0]); nt.links.new(mx.outputs[2],P.inputs['Base Color']); SPM.append(m)
def lagan(x,y,z,r,rot):
    o=cyl(x,y,z,r,.025,LAGAN,r*.9,rot=rot); me=o.data; uv=me.uv_layers.active
    for p in me.polygons:
        for li in p.loop_indices: v=me.vertices[me.loops[li].vertex_index].co; uv.data[li].uv=(v.x/r/2+.5,v.y/r/2+.5)
    return o
def qator(o,d,uz,z,h,chuq):
    """o: boshlanish nuqtasi (old chet), d: yo'nalish, uz: uzunlik, polka ustiga kitoblar"""
    n=Vector((-d.y,d.x,0)); t=.01; rot=math.atan2(d.y,d.x); guruh=random.choice(range(len(SPM))); q=0
    while t<uz-.02:
        if q<=0: guruh=random.randrange(len(SPM)); q=random.choice((1,1,1,2,2,3,4,5,6,8)); hh=h*random.uniform(.6,.95); w0=random.uniform(.022,.05)
        q-=1; w=w0*random.uniform(.95,1.05) if random.random()<.8 else random.uniform(.02,.055)
        if q==0 and random.random()<.16 and t+w+.09<uz: # qiyshaygan kitob: yonidagiga suyanadi
            hk=hh; al=random.uniform(.13,.24); en=w*math.cos(al)+hk*math.sin(al)
            if t+en<uz-.01:
                p=o+d*(t+en-w/2*math.cos(al))+n*(.095+random.uniform(.015,.035))
                kitob(Matrix.Translation((p.x,p.y,z))@Matrix.Rotation(rot+math.pi,4,'Z')@Matrix.Translation((0,0,w/2*math.sin(al)))@Matrix.Rotation(al,4,'Y'),w*.96,.19,hk,random.choice(SPM)); t+=en+.004; continue
        if t+w>uz: break
        if random.random()<.012 and t+.2<uz: # yotqizib qo'yilgan kitoblar
            zz=z
            for _ in range(random.randint(2,4)): th=random.uniform(.025,.045); p=o+d*(t+.1)+n*.17; kitob(Matrix.Translation((p.x,p.y,zz+th/2))@Matrix.Rotation(rot+math.pi+random.uniform(-.08,.08),4,'Z')@Matrix.Rotation(math.pi/2,4,'Y')@Matrix.Translation((0,0,-.09)),th,random.uniform(.2,.24),.18,random.choice(SPM)); zz+=th
            t+=.2; q=0; continue
        dp=random.uniform(.17,.21); hk=hh*random.uniform(.97,1.02); p=o+d*(t+w/2)+n*(dp/2+random.uniform(.015,.035))
        kitob(Matrix.Translation((p.x,p.y,z))@Matrix.Rotation(rot+math.pi,4,'Z')@Matrix.Rotation(random.gauss(0,.006),4,'Y'),w*.96,dp,hk,SPM[guruh]); t+=w
DEPTH=.34
import itertools; JIHOZ=itertools.cycle([('marble_bust_01',.62,0),'lagan',('brass_vase_03',1.5,0),('horse_statue_01',1.35,.3),('mantel_clock_01',.86,0),'lagan',('ceramic_vase_01',.78,0),('potted_plant_04',1.1,0)])
def javon(o,d,bol,teshik=None):
    """bol: bo'limlar eni ro'yxati; teshik: shu bo'limlar o'rnida vitrina"""
    n=Vector((-d.y,d.x,0)); rot=math.atan2(d.y,d.x); t=0; tot=sum(bol)
    c=o+d*(tot/2)+n*(DEPTH-.01); box(c.x,c.y,1.4,tot,.02,2.8,YONG,0,rot)
    def tax(tt,zz,l,h,dd=DEPTH-.006,m=YONG,bev=.004,old=.006): p=o+d*tt+n*(dd/2+old); return box(p.x,p.y,zz,l,dd,h,m,bev,rot)
    HM=YONGX if abs(d.x)>.5 else YONGX
    tax(tot/2,.07,tot+.05,.14,DEPTH+.012,old=-.012); tax(tot/2,2.86,tot+.06,.12,DEPTH+.05,HM,.015,-.05); tax(tot/2,2.95,tot+.12,.05,DEPTH+.09,HM,.012,-.09)
    for i,w in enumerate(bol):
        tax(t,1.45,.045,2.7,DEPTH,old=0)
        zs=[.14,.52,.9,1.28,1.66,2.04,2.42]
        if teshik and i in teshik:
            for z in teshik[i]['z']: tax(t+w/2,z,w-.04,.035,DEPTH,HM); tax(t+w/2,z+.03,w-.05,.03,.012,OLTIN,.002,.03)
            zs=[.14,.52]; tax(t+w/2,.9,w-.04,.03,DEPTH,HM); tax(t+w/2,2.43,w-.04,.03,DEPTH-.02,HM,old=.02); 
            q=o+d*t; qator(q+d*.03,d,w-.06,2.445+.0,.3,DEPTH); 
        for z in zs:
            if z>.2: tax(t+w/2,z,w-.04,.03,DEPTH,HM)
            if random.random()<.1 and not teshik: 
                yon=.32; tur=next(JIHOZ); p=o+d*(t+yon/2+.02)+n*.19
                if tur=='lagan': lagan(p.x,p.y,z+.165,.145,(math.pi/2-.2,0,rot))
                else: model(tur[0],p.x,p.y,z+.016,tur[1],rot+tur[2])
                qator(o+d*(t+yon+.03),d,w-.06-yon,z+.016,.33,DEPTH); continue
            qator(o+d*(t+.03),d,w-.06,z+.016,.33,DEPTH)
        t+=w
    tax(t,1.45,.045,2.7,DEPTH,old=0)
VIT=[.93,1.44,1.95]
# orqa devor: chapdan o'ngga
javon(Vector((-3.78,Y-.34,0)),Vector((1,0,0)),[1.24,1.24,2.6,1.24,1.24],{2:{'z':VIT}})
# o'ng devor: oldinga qarab (y kamayadi)
javon(Vector((X-.34,2.3,0)),Vector((0,-1,0)),[.95,2.6,.95],{1:{'z':VIT}})
# eshik tomondagi devor
javon(Vector((3.0,-Y+.34,0)),Vector((-1,0,0)),[.95,.95,.95])
# vitrina chiroqlari
def vlamp(x,y,rot):
    cyl(x,y,2.36,.02,2.1,OLTIN,rot=(0,math.pi/2,rot)); 
    bpy.ops.object.light_add(type='AREA',location=(x+.16*math.sin(rot)*1,y-.16*math.cos(rot),2.34)); l=bpy.context.object; l.data.shape='RECTANGLE'; l.data.size=2.3; l.data.size_y=.06; l.data.energy=34; l.data.color=(1,.82,.6); l.rotation_euler=(math.radians(28),0,rot); l.visible_camera=False
vlamp(0,Y-.42,0); vlamp(X-.42,.05,-math.pi/2)
for z in VIT[1:]: # javon tagidagi yashirin chiroqlar
    for x,y,r in((0,Y-.3,0),(X-.3,-.0,-math.pi/2)): bpy.ops.object.light_add(type='AREA',location=(x,y,z-.03)); l=bpy.context.object; l.data.shape='RECTANGLE'; l.data.size=2.3; l.data.size_y=.04; l.data.energy=9; l.data.color=(1,.82,.6); l.rotation_euler=(math.radians(20),0,r); l.visible_camera=False
# gilam, stol
g=box(-.35,-.2,.012,3.9,2.25,.024,GILAM,.004); me=g.data; uv=me.uv_layers.new()
for p in me.polygons:
    for li in p.loop_indices: v=me.vertices[me.loops[li].vertex_index].co; uv.data[li].uv=(v.x/3.9+.5,v.y/2.25+.5)
def stol(x,y,sx,sy,h):
    box(x,y,h,sx,sy,.05,STOLX,.012); box(x,y,h-.07,sx-.12,sy-.12,.09,YONGX)
    for a in(-1,1):
        for b in(-1,1): cyl(x+a*(sx/2-.1),y+b*(sy/2-.1),h/2-.02,.028,h-.04,YONG,.042)
stol(-.5,-.15,1.7,.85,.76)
SAHIFA=img('sahifa','sahifa.png',.85)
def ochiq(x,y,z,rot,s=1):
    n=24; vs=[];w=.19*s;l=.26*s
    for i in range(2*n+1):
        t=i/n-1; zz=.03*s*(1-abs(t))**.35*(abs(t)**.25)+.004+ .012*s*math.sin(abs(t)*math.pi)
        if i==n: zz=.006
        for yy in(-l/2,l/2): vs.append((t*w,yy,zz))
    me=bpy.data.meshes.new('oc'); me.from_pydata(vs,[],[(2*i,2*i+2,2*i+3,2*i+1) for i in range(2*n)]); me.materials.append(SAHIFA); o=bpy.data.objects.new('oc',me); C.objects.link(o); o.location=(x,y,z); o.rotation_euler=(0,0,rot)
    so=o.modifiers.new('s','SOLIDIFY'); so.thickness=.004
    for p in me.polygons:p.use_smooth=True
    box(x,y,z+.003,2*w+.02,l+.02,.006,SPM[0],.002,rot)
    uv=me.uv_layers.new()
    for p in me.polygons:
        for li in p.loop_indices: v=me.vertices[me.loops[li].vertex_index].co; uv.data[li].uv=(v.x/w/2+.5,v.y/l+.5)
ochiq(-.62,-.22,.787,.12,1.15)
def toplam(x,y,z,n,rot=0):
    for i in range(n):
        h=random.uniform(.028,.05); b=random.uniform(.2,.24); kitob(Matrix.Translation((x,y,z+h/2))@Matrix.Rotation(rot+random.uniform(-.25,.25),4,'Z')@Matrix.Rotation(math.pi/2,4,'Y')@Matrix.Translation((0,0,-b/2)),h,random.uniform(.15,.18),b,random.choice(SPM)); z+=h
toplam(.08,.02,.787,4,math.pi); toplam(-1.15,.06,.787,3,math.pi+.5)
# yashil bankir chirog'i
def chiroq(x,y,z,rot=0):
    cyl(x,y,z+.01,.095,.02,OLTIN,.088,64); cyl(x,y,z+.03,.05,.02,OLTIN,.02,48); cyl(x,y,z+.2,.008,.34,OLTIN); ball(x,y,z+.12,.017,OLTIN,(1,1,1.5)); ball(x,y,z+.425,.014,OLTIN)
    ysh=mat('ysh','#0a5a3a',.06,0,Transmission_Weight=.25,Coat_Weight=1,Emission_Color=lin('#0f7a4a'),Emission_Strength=.18); oq=mat('oqich','#fff3da',.4,0,Emission_Color=lin('#ffdca0'),Emission_Strength=2.2); n=20; k=28; R0=.085; Lx=.17 # soyabon: yarim silindr, uchlari yumaloq
    for q,mm in((1,ysh),(.965,oq)):
        vs=[]
        for i in range(k+1):
            u=2*i/k-1; r=R0*q*(1-abs(u)**7)**.5+.0004
            for j in range(n+1): a=math.pi*(-.04+1.08*j/n); vs.append((u*Lx*q,r*1.05*math.cos(a),r*.92*math.sin(a)))
        me=bpy.data.meshes.new('sy'); me.from_pydata(vs,[],[(i*(n+1)+j,i*(n+1)+j+1,(i+1)*(n+1)+j+1,(i+1)*(n+1)+j) for i in range(k) for j in range(n)]); me.materials.append(mm); [setattr(p,'use_smooth',True) for p in me.polygons]; o=bpy.data.objects.new('sy',me); o.matrix_world=Matrix.Translation((x,y,z+.34))@Matrix.Rotation(rot,4,'Z')@Matrix.Rotation(.22,4,'X'); C.objects.link(o)
    bpy.ops.object.light_add(type='AREA',location=(x,y,z+.275)); l=bpy.context.object; l.data.shape='RECTANGLE'; l.data.size=.3; l.data.size_y=.1; l.data.energy=6; l.data.color=(1,.75,.45); l.rotation_euler=(0,0,rot); l.visible_camera=False
chiroq(-.35,.14,.785)
# kreslo (deraza yonida) va stul
for x,y,r in((-3.0,1.72,52),(-3.0,-1.62,128)): model('ArmChair_01',x,y,0,1.02,math.radians(r),rang='#2c6a55')
sx,sy=-3.2,.06; model('round_wooden_table_02',sx,sy,0,.85); model('tea_set_01',sx-.06,sy-.06,.639,.95,.4,'teapot');
# ikki piyola, har biri o'z likopchasida (bandi hisobiga siljigan markaz to'g'rilanadi)
for x,y,r in((sx-.05,sy+.17,.9),(sx+.17,sy+.06,2.3)): model('tea_set_01',x,y,.639,1,0,'saucer_circular_04'); model('tea_set_01',x-.013*math.sin(r),y+.013*math.cos(r),.646,1,r,'cup_small_01')
for x,y,r in((-.95,-.9,math.pi-.15),(-.05,-.92,math.pi+.12),(-.5,.62,.05)): model('dining_chair_02',x,y,0,.95,r)
model('vintage_grandfather_clock_01',3.62,-2.62,0,1.02,math.radians(-52))
# globus
gx,gy,gz=1.75,-1.45,1.0; YER=img('yer','yer.png',.38); YER.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value=.5
for k in range(3): a=k*2.094+.5; o=cyl(gx+.13*math.cos(a),gy+.13*math.sin(a),.05,.022,.3,YONG,.014,24,(0,math.pi/2+.25,a)); ball(gx+.26*math.cos(a),gy+.26*math.sin(a),.025,.026,YONG)
for z,h,r1,r2 in((.12,.1,.05,.03),(.2,.07,.03,.046),(.27,.07,.046,.024),(.42,.24,.024,.03),(.56,.05,.044,.044),(.63,.1,.03,.02)): cyl(gx,gy,z,r1,h,YONG,r2)
bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=.25,location=(gx,gy,gz)); o=bpy.context.object; o.data.materials.append(YER); o.rotation_euler=(math.radians(23),0,math.radians(100)); [setattr(p,'use_smooth',True) for p in o.data.polygons]
bpy.ops.mesh.primitive_torus_add(location=(gx,gy,gz),rotation=(math.pi/2,0,math.radians(50)),major_radius=.278,minor_radius=.008,major_segments=96); bpy.context.object.data.materials.append(OLTIN)
bpy.ops.mesh.primitive_torus_add(location=(gx,gy,gz),major_radius=.30,minor_radius=.016,major_segments=96); o=bpy.context.object; o.scale=(1,1,.6); o.data.materials.append(YONG); tola(o.data,lambda v,n:(math.atan2(v.y,v.x)*.3,v.z))
for k in range(4): a=k*math.pi/2+.3; o=cyl(gx+.17*math.cos(a),gy+.17*math.sin(a),.83,.009,.42,OLTIN,.009,16,(0,math.atan2(.27,.32),a))
# narvon
N=Vector((-2.35,2.42,0))
for a in(-.21,.21):
    o=box(N.x+a,N.y-.12,1.28,.045,.03,2.62,YONG,.006); o.rotation_euler=(-math.radians(9),0,0)
for i in range(8): z=.22+i*.31; box(N.x,N.y-.12+(z-1.28)*math.tan(math.radians(9)),z,.4,.07,.024,YONGX,.005)
cyl(-2.4,2.6,2.55,.014,3,OLTIN,rot=(0,math.pi/2,0))
# o'simliklar
model('potted_plant_02',-3.45,2.42,0,1.28,.4); model('potted_plant_01',-3.5,-2.55,0,1.15,1.1); model('potted_plant_04',-3.98,1.72,.575,1,.2); model('brass_vase_01',-3.98,-.95,.575,.5)
# qandil
qx,qy=-.5,-.1; model('Chandelier_03',qx,qy,Z-1.04,1); cyl(qx,qy,Z-.02,.07,.04,OLTIN)
for k in range(8): a=k*math.pi/4; bpy.ops.object.light_add(type='POINT',location=(qx+.36*math.cos(a),qy+.36*math.sin(a),2.66)); l=bpy.context.object; l.data.energy=8; l.data.color=(1,.78,.5); l.data.shadow_soft_size=.05; l.visible_camera=False
for y,z,r in((0,2.0,.25),(-.17,1.58,.13),(.17,1.58,.13)): lagan(-X+.03,y,z,r,(0,math.pi/2,0))
# kirish devori: eshik va so'zana
ex=-.55; ey=-Y+.02
box(ex,ey,1.06,.96,.05,2.12,YONG,.006); 
for a in(-1,1): box(ex+a*.53,ey+.02,1.1,.1,.09,2.2,YONG,.012)
box(ex,ey+.025,2.24,1.24,.12,.13,YONGX,.015); box(ex,ey+.03,2.32,1.34,.15,.04,YONGX,.012); box(ex,ey+.01,2.14,.96,.05,.08,YONGX,.003)
for z,h in((.55,.7),(1.45,.95)):
    for a in(-1,1): box(ex+a*.21,ey+.03,z,.33,.03,h,YONG,.014)
box(ex,ey+.03,.1,.94,.04,.2,YONGX,.008); ball(ex+.4,ey+.09,1.02,.03,OLTIN); cyl(ex+.4,ey+.05,1.02,.012,.08,OLTIN,rot=(math.pi/2,0,0))
sz=box(-2.4,-Y+.03,1.75,1.75,.03,1.01,GILAM,0); me=sz.data; uv=me.uv_layers.new()
for p in me.polygons:
    for li in p.loop_indices: v=me.vertices[me.loops[li].vertex_index].co; uv.data[li].uv=(-v.x/1.75+.5,v.z/1.01+.5)
for a in(-1,1): box(-2.4+a*.9,-Y+.03,1.75,.06,.06,1.13,YONG,.01); box(-2.4,-Y+.03,1.75+a*.535,1.738,.056,.06,YONGX,.008)
# devor pastidagi yog'och panel, eshik yonidagi bra chiroqlar
def panel(o,d,uz):
    n=Vector((-d.y,d.x,0)); rot=math.atan2(d.y,d.x); k=max(1,round(uz/.62)); e=uz/k
    def b(t,z,l,h,q,old=0,bev=.004): p=o+d*t+n*(q/2+old); box(p.x,p.y,z,l,q,h,YONG,bev,rot)
    b(uz/2,.46,uz,.92,.018); b(uz/2,.94,uz,.045,.05,0,.01); b(uz/2,.075,uz,.15,.036,0,.008); b(uz/2,.86,uz,.1,.03)
    for i in range(k+1): b(min(max(i*e,.045),uz-.045),.48,.09,.66,.028)
    for i in range(k): b((i+.5)*e,.485,e-.2,.5,.012,.018,.008)
panel(Vector((-X,-Y,0)),Vector((1,0,0)),X+ex-.58)
def bra(x):
    y=-Y; z=1.78; cyl(x,y+.012,z,.045,.024,OLTIN,.036,40,(-math.pi/2,0,0)); cyl(x,y+.07,z-.02,.008,.12,OLTIN,rot=(math.pi/2,0,0)); ball(x,y+.13,z-.02,.016,OLTIN); cyl(x,y+.13,z+.02,.006,.08,OLTIN); cyl(x,y+.13,z+.05,.02,.02,OLTIN,.028)
    a=cyl(x,y+.13,z+.12,.075,.13,ABAJ,.048,48); a.data.polygons
    bpy.ops.object.light_add(type='POINT',location=(x,y+.13,z+.12)); l=bpy.context.object; l.data.energy=9; l.data.color=(1,.72,.42); l.data.shadow_soft_size=.05; a.visible_shadow=False
ABAJ=mat('abajur','#ecd9b4',.9,0,Emission_Color=lin('#ffc37a'),Emission_Strength=1.1)
bra(-1.28); bra(-3.55)
# yorug'lik: quyosh va derazalar
bpy.ops.object.light_add(type='SUN',rotation=(math.radians(0),math.radians(-58),math.radians(14))); s=bpy.context.object; s.data.energy=8; s.data.angle=.012; s.data.color=(1,.86,.68)
for c,w in W:
    bpy.ops.object.light_add(type='AREA',location=(-X-.25,c,1.75),rotation=(0,-math.pi/2,0)); l=bpy.context.object; l.data.shape='RECTANGLE'; l.data.size=2.3; l.data.size_y=w; l.data.energy=75; l.data.color=(.85,.93,1); l.visible_camera=False
wd=bpy.data.worlds.new('w'); S.world=wd; wd.use_nodes=True; nt=wd.node_tree; bg=nt.nodes['Background']; en=nt.nodes.new('ShaderNodeTexEnvironment'); en.image=bpy.data.images.load(f"{PH}/h4/symmetrical_garden_02/symmetrical_garden_02.hdr"); tc=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,0,math.radians(float(os.environ.get('BURISH','0')))); lp=nt.nodes.new('ShaderNodeLightPath'); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[3].default_value=.35; mr.inputs[4].default_value=1.5
for a,b in((tc.outputs['Generated'],mp.inputs[0]),(mp.outputs[0],en.inputs[0]),(en.outputs[0],bg.inputs[0]),(lp.outputs['Is Camera Ray'],mr.inputs[0]),(mr.outputs[0],bg.inputs[1])): nt.links.new(a,b)
# --- chizish
S.render.engine='CYCLES'; cy=S.cycles; cy.device='CPU'; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=8; cy.diffuse_bounces=5; cy.sample_clamp_indirect=6; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.03; cy.caustics_reflective=cy.caustics_refractive=False
S.view_settings.view_transform='AgX'
try: S.view_settings.look='AgX - Medium High Contrast'
except Exception as e: print(e)
S.view_settings.exposure=.5; S.render.use_persistent_data=True; S.render.threads_mode='FIXED'; S.render.threads=4
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); C.objects.link(cam); S.camera=cam; cam.data.clip_start=.01
NUQTA={'a':(.5,-1.95,1.55),'b':(0,.95,1.5),'c':(1.75,.05-.05,1.5),'d':(-1.6,.05,1.45)}
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if args[0]=='prev':
    S.render.resolution_x,S.render.resolution_y=int(args[1]),int(args[2]); cy.samples=int(args[3]); cam.data.angle=math.radians(80)
    for n,rz in [x.split(':') for x in args[4:]]:
        cam.location=NUQTA[n]; cam.rotation_euler=(math.radians(86),0,math.radians(float(rz))); S.render.filepath=f'{D}/prev_{n}_{rz}.png'; bpy.ops.render.render(write_still=True)
else:
    BOLAK=args[0]=='bolak'  # faqat choy stoli usti: yuz_<n>_<yuz>.png ustiga qo'yiladigan bo'lak_... fayllar
    if BOLAK: args[0]='44'
    cam.data.angle=math.pi/2; S.render.image_settings.file_format='PNG'; h=math.pi/2
    # three.js kub yuzlari: x = o'ng, y(three) = z(blender), z(three) = -y(blender)
    YUZ={'px':(h,0,-h),'nx':(h,0,h),'pz':(h,0,math.pi),'nz':(h,0,0),'py':(math.pi,0,0),'ny':(0,0,0)}
    for n in args[1:]:
        for f,r in YUZ.items():
            p=f'{D}/yuz_{n}_{f}.png'
            if os.path.exists(p) and not BOLAK: continue
            q=1536 if f not in('py','ny') else 1024; S.render.resolution_x=S.render.resolution_y=q; cy.samples=int(args[0]) if f not in('py',) else 48
            cam.location=NUQTA[n]; cam.rotation_euler=r; S.render.filepath=p
            if BOLAK:
                from bpy_extras.object_utils import world_to_camera_view as wc
                bpy.context.view_layer.update(); k=[wc(S,cam,Vector((sx+a*.31,sy+b*.31,z))) for a in(-1,1) for b in(-1,1) for z in(.62,.85)]
                if min(v.z for v in k)<=0: continue
                x0,x1,y0,y1=max(0,min(v.x for v in k)),min(1,max(v.x for v in k)),max(0,min(v.y for v in k)),min(1,max(v.y for v in k))
                if x1-x0<.004 or y1-y0<.004: continue
                x0,x1,y0,y1=[round(v*q) for v in(x0,x1,y0,y1)]; S.render.use_border=S.render.use_crop_to_border=True
                S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=x0/q,x1/q,y0/q,y1/q
                S.render.filepath=f'{D}/bolak_{n}_{f}_{x0}_{q-y1}.png'
            bpy.ops.render.render(write_still=True); print('TAYYOR',n,f,flush=True)
