import bpy, math, random, sys, os
from mathutils import Vector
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
YONG=wood('yongoq','#3b1f10','#7a4a28',(9,9,1)); YONGX=wood('yongoqx','#3b1f10','#7a4a28',(1,9,9)); YONGY=wood('yongoqy','#3b1f10','#7a4a28',(9,1,9))
POL=wood('pol','#8a5a30','#c08a54',(1,14,1),.3,(1.5,.14)); DEVOR=mat('devor','#e9e0cf',.85); SHIFT=mat('shift','#f3eee4',.9)
OLTIN=mat('oltin','#c99a45',.25,1); QORA=mat('qora','#1c1a18',.4,.6); SHISHA=mat('shisha','#ffffff',.05,0,Transmission_Weight=1,IOR=1.1)
CHARM=mat('charm','#5a2a16',.42,0,Coat_Weight=.2); YASHIL=mat('yashil','#0f4a3a',.7,0,Sheen_Weight=.5); BARG=mat('barg','#2f6b2f',.5,0,Subsurface_Weight=.1); TUVAK=mat('tuvak','#e8ecee',.25); QOGOZ=mat('qogoz','#efe4c8',.85)
GILAM=img('gilam','gilam.png',.95,.25); LAGAN=img('lagan','lagan.png',.12)
def box(x,y,z,sx,sy,sz,m,bev=0.004,rot=0,name='b'):
    me=bpy.data.meshes.get('kub') or bpy.data.meshes.new('kub')
    if not me.polygons:
        v=[(a,b,c) for a in(-.5,.5) for b in(-.5,.5) for c in(-.5,.5)]; me.from_pydata(v,[],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)])
    me=me.copy(); me.transform(__import__('mathutils').Matrix.Diagonal((sx,sy,sz,1))); me.materials.append(m)
    o=bpy.data.objects.new(name,me); o.location=(x,y,z); o.rotation_euler=(0,0,rot); C.objects.link(o)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=2
    return o
def cyl(x,y,z,r,h,m,r2=None,seg=40,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cone_add(vertices=seg,radius1=r,radius2=r if r2 is None else r2,depth=h,location=(x,y,z),rotation=rot); o=bpy.context.object; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=len(p.vertices)==4
    return o
def ball(x,y,z,r,m,s=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24,radius=r,location=(x,y,z)); o=bpy.context.object; o.scale=s; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=True
    return o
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
    for z in(zb+.04,(zb+zt)/2+.45,zt): box(-X-.06,c,z,.08,w,.06,SHIFT)
    # parda
    PARDA=bpy.data.materials.get('parda') or mat('parda','#efe3cb',.9,0,Transmission_Weight=0,Sheen_Weight=.3)
    for s in(-1,1):
        n=90; vs=[]; 
        for i in range(n+1):
            t=i/n; y=c+s*(w/2+.22-.42*t); x=-X+.12+.035*math.sin(t*34)
            vs+= [(x,y,.03),(x-.0,y,3.02)]
        me=bpy.data.meshes.new('p'); me.from_pydata(vs,[],[(2*i,2*i+2,2*i+3,2*i+1) for i in range(n)]); me.materials.append(PARDA)
        for p in me.polygons: p.use_smooth=True
        o=bpy.data.objects.new('p',me); C.objects.link(o)
    cyl(-X+.12,c,3.05,.016,w+.8,OLTIN,rot=(math.pi/2,0,0))
# tashqari: osmon va daraxtlar
tash=mat('tash'); nt=tash.node_tree; P=nt.nodes['Principled BSDF']; tc=nod(tash,'ShaderNodeTexCoord'); sp=nod(tash,'ShaderNodeSeparateXYZ'); ns=nod(tash,'ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=1.1; ns.inputs['Detail'].default_value=6
ad=nod(tash,'ShaderNodeMath',operation='MULTIPLY_ADD'); ad.inputs[1].default_value=1.2; cr=nod(tash,'ShaderNodeValToRGB'); nt.links.new(tc.outputs['Object'],sp.inputs[0]); nt.links.new(tc.outputs['Object'],ns.inputs['Vector']); nt.links.new(ns.outputs['Fac'],ad.inputs[0]); mr=nod(tash,'ShaderNodeMapRange'); mr.inputs['From Min'].default_value=-3; mr.inputs['From Max'].default_value=5; nt.links.new(sp.outputs['Z'],mr.inputs[0]); s2=nod(tash,'ShaderNodeMath',operation='SUBTRACT'); s2.inputs[0].default_value=0; nt.links.new(mr.outputs[0],ad.inputs[2]); nt.links.new(ad.outputs[0],cr.inputs[0])
E=cr.color_ramp.elements; E[0].position=.62; E[0].color=lin('#5f7f45'); E[1].position=1.45 if False else 1; E[1].color=lin('#cfe4f7'); e=E.new(.8); e.color=lin('#8fae6a'); e=E.new(.87); e.color=lin('#dfe9ee')
nt.links.new(cr.outputs[0],P.inputs['Emission Color']); P.inputs['Emission Strength'].default_value=1.1; P.inputs['Base Color'].default_value=(0,0,0,1)
o=box(-9,0,2,.05,22,10,tash,0); o.visible_shadow=False
# shift to'sinlari va karniz
for x in(-2.7,-.9,.9,2.7): box(x,0,Z-.08,.16,6,.16,YONGY,.01)
for y in(-Y+.03,): box(0,y,.07,8,.03,.14,YONGX)
# --- javonlar
kit=[]
SP=['#6b1f1f','#1f3a5f','#1e4d3a','#5a3a1a','#7a5a22','#3a2350','#8a6a3a','#2a2a2e','#a33b2a','#c2a46a','#27506b','#e0d3b4']
SPM=[]
for i,c in enumerate(SP):
    m=mat(f'sp{i}',c,.55); nt=m.node_tree; P=nt.nodes['Principled BSDF']; tc=nod(m,'ShaderNodeTexCoord'); sx=nod(m,'ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'],sx.inputs[0])
    w=nod(m,'ShaderNodeValToRGB'); w.color_ramp.interpolation='CONSTANT'; el=w.color_ramp.elements; el[0].position=0; el[0].color=(0,0,0,1); el[1].position=.12+.02*(i%3); el[1].color=(1,1,1,1)
    for q,v in((.15+.02*(i%3),0),(.62+.03*(i%4),1),(.65+.03*(i%4),0),(.84,1),(.87,0)): ee=el.new(q); ee.color=(v,v,v,1)
    nt.links.new(sx.outputs['Z'],w.inputs[0]); mx=nod(m,'ShaderNodeMix',data_type='RGBA'); mx.inputs[6].default_value=lin(c); mx.inputs[7].default_value=lin('#d9b05c' if i!=9 and i!=11 else '#6b1f1f'); nt.links.new(w.outputs[0],mx.inputs[0]); nt.links.new(mx.outputs[2],P.inputs['Base Color']); SPM.append(m)
def lagan(x,y,z,r,rot):
    o=cyl(x,y,z,r,.025,LAGAN,r*.9,rot=rot); me=o.data; uv=me.uv_layers.active
    for p in me.polygons:
        for li in p.loop_indices: v=me.vertices[me.loops[li].vertex_index].co; uv.data[li].uv=(v.x/r/2+.5,v.y/r/2+.5)
    return o
def qator(o,d,uz,z,h,chuq):
    """o: boshlanish nuqtasi (old chet), d: yo'nalish, uz: uzunlik, polka ustiga kitoblar"""
    n=Vector((-d.y,d.x,0)); t=.01; rot=math.atan2(d.y,d.x); guruh=random.choice(range(len(SPM))); q=0
    while t<uz-.02:
        if q<=0: guruh=random.randrange(len(SPM)); q=random.randint(2,9); hh=h*random.uniform(.68,.94); w0=random.uniform(.022,.05)
        q-=1; w=w0*random.uniform(.95,1.05) if random.random()<.8 else random.uniform(.02,.055)
        if t+w>uz: break
        if random.random()<.018: t+=random.uniform(.05,.14); continue
        dp=random.uniform(.17,.21); hk=hh*random.uniform(.97,1.02); p=o+d*(t+w/2)+n*(dp/2+random.uniform(.015,.035))
        box(p.x,p.y,z+hk/2,w*.96,dp,hk,SPM[guruh],.003,rot); t+=w
DEPTH=.34
def javon(o,d,bol,teshik=None):
    """bol: bo'limlar eni ro'yxati; teshik: shu bo'limlar o'rnida vitrina"""
    n=Vector((-d.y,d.x,0)); rot=math.atan2(d.y,d.x); t=0; tot=sum(bol)
    c=o+d*(tot/2)+n*(DEPTH-.01); box(c.x,c.y,1.4,tot,.02,2.8,YONG,0,rot)
    def tax(tt,zz,l,h,dd=DEPTH,m=YONG,bev=.006,old=0): p=o+d*tt+n*(dd/2+old); return box(p.x,p.y,zz,l,dd,h,m,bev,rot)
    HM=YONGX if abs(d.x)>.5 else YONGX
    tax(tot/2,.07,tot,.14,DEPTH); tax(tot/2,2.86,tot+.06,.12,DEPTH+.05,HM,.015,-.05); tax(tot/2,2.95,tot+.12,.05,DEPTH+.09,HM,.012,-.09)
    for i,w in enumerate(bol):
        tax(t,1.45,.045,2.7)
        zs=[.14,.52,.9,1.28,1.66,2.04,2.42]
        if teshik and i in teshik:
            for z in teshik[i]['z']: tax(t+w/2,z,w-.04,.035,DEPTH,HM); tax(t+w/2,z+.03,w-.05,.03,.012,OLTIN,.002,.03)
            zs=[.14,.52]; tax(t+w/2,.9,w-.04,.03,DEPTH,HM); 
            q=o+d*t; qator(q+d*.03,d,w-.06,2.445+.0,.3,DEPTH); 
        for z in zs:
            if z>.2: tax(t+w/2,z,w-.04,.03,DEPTH,HM)
            if random.random()<.1 and not teshik: 
                p=o+d*(t+w/2)+n*.2; lagan(p.x,p.y,z+.165,.145,(math.pi/2-.2,0,rot)); continue
            qator(o+d*(t+.03),d,w-.06,z+.016,.33,DEPTH)
        t+=w
    tax(t,1.45,.045,2.7)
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
# gilam, stol
g=box(-.35,-.2,.012,3.9,2.25,.024,GILAM,.004); me=g.data; uv=me.uv_layers.new()
for p in me.polygons:
    for li in p.loop_indices: v=me.vertices[me.loops[li].vertex_index].co; uv.data[li].uv=(v.x/3.9+.5,v.y/2.25+.5)
def stol(x,y,sx,sy,h):
    box(x,y,h,sx,sy,.05,YONGX,.012); box(x,y,h-.07,sx-.12,sy-.12,.09,YONGX)
    for a in(-1,1):
        for b in(-1,1): cyl(x+a*(sx/2-.1),y+b*(sy/2-.1),h/2-.02,.028,h-.04,YONG,.042)
stol(-.5,-.15,1.7,.85,.76)
def ochiq(x,y,z,rot,s=1):
    n=24; vs=[];w=.19*s;l=.26*s
    for i in range(2*n+1):
        t=i/n-1; zz=.03*s*(1-abs(t))**.35*(abs(t)**.25)+.004+ .012*s*math.sin(abs(t)*math.pi)
        if i==n: zz=.006
        for yy in(-l/2,l/2): vs.append((t*w,yy,zz))
    me=bpy.data.meshes.new('oc'); me.from_pydata(vs,[],[(2*i,2*i+2,2*i+3,2*i+1) for i in range(2*n)]); me.materials.append(QOGOZ); o=bpy.data.objects.new('oc',me); C.objects.link(o); o.location=(x,y,z); o.rotation_euler=(0,0,rot)
    so=o.modifiers.new('s','SOLIDIFY'); so.thickness=.004
    for p in me.polygons:p.use_smooth=True
    box(x,y,z+.003,2*w+.02,l+.02,.006,SPM[0],.002,rot)
    for a in(-1,1):
        for k in range(11):
            ly=l/2-.03*s-k*.019*s; ln=w*.72*random.uniform(.7,1) if k in(4,10) else w*.72
            cx=a*w*.52; zz=.043*s
            # satrlar
            p=Vector((cx,ly,0)); p.rotate(__import__('mathutils').Euler((0,0,rot)))
ochiq(-.62,-.22,.787,.12,1.15)
def toplam(x,y,z,n,rot=0):
    for i in range(n):
        h=random.uniform(.025,.045); box(x,y,z+h/2,random.uniform(.2,.25),random.uniform(.15,.18),h,SPM[random.randrange(len(SPM))],.003,rot+random.uniform(-.25,.25)); z+=h
toplam(.05,.05,.787,4); toplam(-1.15,.06,.787,3,.5)
# yashil bankir chirog'i
def chiroq(x,y,z,rot=0):
    cyl(x,y,z+.012,.085,.024,OLTIN); cyl(x,y,z+.19,.009,.34,OLTIN); o=cyl(x,y,z+.36,.075,.34,mat('ysh','#0c6b45',.15,0,Transmission_Weight=.35,Emission_Color=lin('#1c9a5e'),Emission_Strength=.35),rot=(0,math.pi/2,rot)); o.scale=(1,1,1)
    bpy.ops.object.light_add(type='AREA',location=(x,y,z+.275)); l=bpy.context.object; l.data.shape='RECTANGLE'; l.data.size=.3; l.data.size_y=.1; l.data.energy=7; l.data.color=(1,.75,.45); l.rotation_euler=(0,0,rot); l.visible_camera=False
chiroq(-.35,.14,.785)
# kreslo (deraza yonida) va stul
def kreslo(x,y,rot):
    M=__import__('mathutils').Matrix.Rotation(rot,4,'Z')
    def q(px,py,pz,sx,sy,sz,m=CHARM,b=.07):
        p=M@Vector((px,py,0)); o=box(x+p.x,y+p.y,pz,sx,sy,sz,m,b,rot); o.modifiers['b'].segments=6
        for pl in o.data.polygons:pl.use_smooth=True
        o.modifiers.new('w','WEIGHTED_NORMAL')
    q(0,0,.3,.8,.76,.24); q(0,-.02,.45,.56,.62,.17,CHARM,.08); q(0,.34,.72,.8,.19,.72,CHARM,.09); q(-.36,-.04,.5,.17,.72,.36,CHARM,.08); q(.36,-.04,.5,.17,.72,.36,CHARM,.08); q(0,.21,.68,.44,.14,.34,YASHIL,.06)
    for a in(-.3,.3):
        for b in(-.28,.28): p=M@Vector((a,b,0)); cyl(x+p.x,y+p.y,.09,.02,.18,YONG,.03)
kreslo(-3.0,1.75,math.radians(52)); kreslo(-3.0,-1.6,math.radians(118))
cyl(-3.15,.1,.52,.26,.03,YONGX); cyl(-3.15,.1,.26,.025,.5,YONG); cyl(-3.15,.1,.02,.17,.03,YONG); toplam(-3.2,.18,.537,2,.7); 
PIY=mat('piy','#1a56a5',.12); cyl(-3.03,.0,.565,.03,.055,PIY,.045); cyl(-3.03,.0,.588,.04,.004,mat('choy','#8a4a12',.05))
def stul(x,y,rot):
    M=__import__('mathutils').Matrix.Rotation(rot,4,'Z')
    def q(px,py,pz,sx,sy,sz,m=YONG,b=.01): p=M@Vector((px,py,0)); return box(x+p.x,y+p.y,pz,sx,sy,sz,m,b,rot)
    q(0,0,.45,.44,.43,.05); q(0,0,.49,.4,.39,.05,YASHIL,.02)
    for a in(-.19,.19):
        q(a,-.18,.22,.04,.04,.44); q(a,.19,.48,.04,.04,.96)
    for z in(.62,.76,.9): q(0,.19,z,.38,.022,.07)
stul(-.95,-.85,math.pi-.15); stul(-.05,-.85,math.pi+.1); stul(-.5,.55,.05)
# globus
cyl(1.75,-1.45,.4,.03,.75,YONG,.045); cyl(1.75,-1.45,.03,.2,.05,YONG,.14); YER=mat('yer',None,.35); nt=YER.node_tree; ns=nod(YER,'ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=3.4; ns.inputs['Detail'].default_value=8; tc=nod(YER,'ShaderNodeTexCoord'); cr=nod(YER,'ShaderNodeValToRGB'); nt.links.new(tc.outputs['Object'],ns.inputs['Vector']); nt.links.new(ns.outputs['Fac'],cr.inputs[0]); e=cr.color_ramp.elements; e[0].position=.52; e[0].color=lin('#2f6f94'); e[1].position=.55; e[1].color=lin('#c9a765'); nt.links.new(cr.outputs[0],nt.nodes['Principled BSDF'].inputs['Base Color'])
ball(1.75,-1.45,1.02,.24,YER); bpy.ops.mesh.primitive_torus_add(location=(1.75,-1.45,1.02),rotation=(math.pi/2,.4,.5),major_radius=.265,minor_radius=.011,major_segments=80); bpy.context.object.data.materials.append(OLTIN)
# narvon
N=Vector((-2.35,2.42,0))
for a in(-.21,.21):
    o=box(N.x+a,N.y-.12,1.28,.045,.03,2.62,YONG,.006); o.rotation_euler=(-math.radians(9),0,0)
for i in range(8): z=.22+i*.31; box(N.x,N.y-.12+(z-1.28)*math.tan(math.radians(9)),z,.4,.07,.024,YONGX,.005)
cyl(-2.4,2.6,2.55,.014,3,OLTIN,rot=(0,math.pi/2,0))
# o'simliklar
def osimlik(x,y,z,s,n):
    cyl(x,y,z+.14*s,.1*s,.28*s,TUVAK,.15*s); cyl(x,y,z+.275*s,.14*s,.01,mat('tup','#2a1a10',1))
    for i in range(n):
        a=random.uniform(0,6.28); L=random.uniform(.45,.95)*s; el=random.uniform(.5,1.35); k=9; vs=[];w=.055*s
        for j in range(k+1):
            t=j/k; r=L*t*math.cos(el)*1.1; zz=z+.27*s+L*(math.sin(el)*t-.55*t*t*(1.4-el*.8)); ww=w*math.sin(math.pi*min(1,t*.93+.05))**.8
            for q in(-1,1): vs.append((x+r*math.cos(a)-q*ww*math.sin(a),y+r*math.sin(a)+q*ww*math.cos(a),zz+(.012*s)))
        me=bpy.data.meshes.new('bg'); me.from_pydata(vs,[],[(2*j,2*j+2,2*j+3,2*j+1) for j in range(k)]); me.materials.append(BARG); me.validate()
        for p in me.polygons:p.use_smooth=True
        o=bpy.data.objects.new('bg',me); C.objects.link(o); o.modifiers.new('s','SUBSURF').render_levels=1
osimlik(-3.55,2.36,0,1.15,34); osimlik(-3.5,-2.6,0,1.15,30); osimlik(3.45,-2.5+.0,0,1.2,32); osimlik(-3.99,1.72,.575,.36,20)
# qandil
def qandil(x,y):
    cyl(x,y,Z-.35,.008,.7,OLTIN); bpy.ops.mesh.primitive_torus_add(location=(x,y,2.6),major_radius=.42,minor_radius=.014,major_segments=80); bpy.context.object.data.materials.append(OLTIN)
    for i in range(6):
        a=i*math.pi/3; px,py=x+.42*math.cos(a),y+.42*math.sin(a); cyl(px,py,2.64,.03,.06,OLTIN,.02); ball(px,py,2.72,.055,emi('lam','#ffdba6',9)); 
        cyl((x+px)/2,(y+py)/2,2.8,.006,.58,OLTIN,rot=(0,math.atan2(.42,.4),a+math.pi))
    bpy.ops.object.light_add(type='POINT',location=(x,y,2.62)); l=bpy.context.object; l.data.energy=70; l.data.color=(1,.8,.56); l.data.shadow_soft_size=.35; l.visible_camera=False
qandil(-.5,-.1); 
for y,z,r in((0,2.0,.25),(-.17,1.58,.13),(.17,1.58,.13)): lagan(-X+.03,y,z,r,(0,math.pi/2,0))
# kirish devori: eshik va so'zana
ex=-.55; ey=-Y+.02
box(ex,ey,1.06,.96,.05,2.12,YONG,.006); 
for a in(-1,1): box(ex+a*.53,ey+.02,1.1,.1,.09,2.2,YONG,.012)
box(ex,ey+.02,2.22,1.18,.1,.12,YONGX,.015)
for z,h in((.55,.7),(1.45,.95)):
    for a in(-1,1): box(ex+a*.21,ey+.03,z,.33,.03,h,YONG,.014)
ball(ex+.4,ey+.09,1.02,.03,OLTIN); cyl(ex+.4,ey+.05,1.02,.012,.08,OLTIN,rot=(math.pi/2,0,0))
sz=box(-2.4,-Y+.03,1.75,1.75,.03,1.01,GILAM,0); me=sz.data; uv=me.uv_layers.new()
for p in me.polygons:
    for li in p.loop_indices: v=me.vertices[me.loops[li].vertex_index].co; uv.data[li].uv=(-v.x/1.75+.5,v.z/1.01+.5)
for a in(-1,1): box(-2.4+a*.9,-Y+.03,1.75,.06,.06,1.13,YONG,.01); box(-2.4,-Y+.03,1.75+a*.535,1.86,.06,.06,YONGX,.01)
# yorug'lik: quyosh va derazalar
bpy.ops.object.light_add(type='SUN',rotation=(math.radians(0),math.radians(-58),math.radians(14))); s=bpy.context.object; s.data.energy=4.2; s.data.angle=.012; s.data.color=(1,.86,.68)
for c,w in W:
    bpy.ops.object.light_add(type='AREA',location=(-X-.25,c,1.75),rotation=(0,-math.pi/2,0)); l=bpy.context.object; l.data.shape='RECTANGLE'; l.data.size=2.3; l.data.size_y=w; l.data.energy=120; l.data.color=(.85,.93,1); l.visible_camera=False
wd=bpy.data.worlds.new('w'); S.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(.75,.85,1,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.35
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
    cam.data.angle=math.pi/2; S.render.image_settings.file_format='PNG'; h=math.pi/2
    # three.js kub yuzlari: x = o'ng, y(three) = z(blender), z(three) = -y(blender)
    YUZ={'px':(h,0,-h),'nx':(h,0,h),'pz':(h,0,math.pi),'nz':(h,0,0),'py':(math.pi,0,0),'ny':(0,0,0)}
    for n in args[1:]:
        for f,r in YUZ.items():
            p=f'{D}/yuz_{n}_{f}.png'
            if os.path.exists(p): continue
            q=1536 if f not in('py','ny') else 1024; S.render.resolution_x=S.render.resolution_y=q; cy.samples=int(args[0]) if f not in('py',) else 48
            cam.location=NUQTA[n]; cam.rotation_euler=r; S.render.filepath=p; bpy.ops.render.render(write_still=True); print('TAYYOR',n,f,flush=True)
