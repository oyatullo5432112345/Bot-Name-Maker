W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; N=W.node_tree.nodes; L=W.node_tree.links; bg=N['Background']; bg.inputs[0].default_value=lin('#bcd9f5'); bg.inputs[1].default_value=.85
sun=bpy.data.objects.new('q',bpy.data.lights.new('q','SUN')); sun.data.energy=4.2; sun.data.color=(1,.9,.74); sun.data.angle=.035; sun.rotation_euler=(math.radians(47),0,math.radians(-38)); C.objects.link(sun)
S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.max_bounces=5; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Punchy'; S.view_settings.exposure=.35
def dengiz():
    global OX,OY,OZ
    OX=OY=OZ=0
    me=bpy.data.meshes.new('d'); me.from_pydata([(-90,-90,-.5),(90,-90,-.5),(90,90,-.5),(-90,90,-.5)],[],[(0,1,2,3)]); return obj(me,mat('#2b9fc4',.15,0,.05))
if A[0]=='rasm':
    dengiz(); 
    for o in list(C.objects):
        q=o.get('qism')
        if q=='charxpalak' or q=='gildirak': pass
    S.cycles.samples=int(A[5]) if len(A)>5 else 24; S.cycles.use_denoising=True; S.render.resolution_x,S.render.resolution_y=[int(v) for v in (A[6].split('x') if len(A)>6 else ('1100','1000'))]
    x,y,m=[float(v) for v in A[2].split(',')]; k=bpy.data.objects.new('k',bpy.data.cameras.new('k')); C.objects.link(k); S.camera=k; k.data.angle=math.radians(28); az,el=[math.radians(float(v)) for v in(A[3],A[4])]
    q=Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el))); k.location=Vector((x,y,1))+q*m; k.rotation_euler=(-q).to_track_quat('-Z','Y').to_euler(); S.render.filepath=f'{D}/{A[1]}'; bpy.ops.render.render(write_still=True)

def tekis(o):
    d=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(d),depsgraph=d); me.transform(o.matrix_world); return me
KOR=[Vector((math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e))) for a in[math.radians(v) for v in(-34,-17,0,17,34)] for e in[math.radians(v) for v in(30,45,62)]]
def yigish():
    """Har qism bitta obyekt: ko'rinadigan yuzlar pishiriladi, ko'rinmaydiganlari faqat soya uchun qoladi"""
    bpy.context.view_layer.update(); g={}
    for o in [o for o in C.objects if o.type=='MESH']: g.setdefault(o['qism'],[]).append(o)
    chiq={}; yashirin=[]
    for q,os_ in g.items():
        bm=bmesh.new(); mats=[]; idx={}
        for o in os_:
            me=o.data.copy(); me.transform(o.matrix_world); m=o.data.materials[0]
            if m.name not in idx: idx[m.name]=len(mats); mats.append(m)
            me.polygons.foreach_set('material_index',[idx[m.name]]*len(me.polygons)); bm.from_mesh(me); bpy.data.meshes.remove(me)
        me=bpy.data.meshes.new(q); 
        for m in mats: me.materials.append(m)
        bm.to_mesh(me); bm.free(); o=bpy.data.objects.new(q,me)
        jon=q in('tana','qolch','qolo','oyoqch','oyoqo') ; charx=q in('gildirak','charxpalak') 
        def kor(p):
            n=p.normal
            if q=='soya': return False
            if jon: return n.z>-.75
            if charx: return n.y<.6
            return any(n.dot(k)>-.04 for k in KOR) and not(q=='zamin' and max(o.data.vertices[v].co.z for v in p.vertices)<-.95)
        ks=[kor(p) for p in o.data.polygons]
        for soya in(0,1):
            me=o.data.copy(); bm=bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[f for f in bm.faces if ks[f.index]==bool(soya)],context='FACES'); 
            if not soya: bmesh.ops.triangulate(bm,faces=bm.faces[:])
            bm.to_mesh(me); bm.free(); n=bpy.data.objects.new(q+('-soya' if soya else ''),me); C.objects.link(n)
            if soya or q=='soya': yashirin.append(n)
            else: chiq[q]=n
    bpy.data.batch_remove([o for os_ in g.values() for o in os_]); return chiq
if A[0]=='kartalar': # ro'yxat uchun har binoning surati
    dengiz(); S.cycles.samples=20; S.cycles.use_denoising=True; S.render.resolution_x,S.render.resolution_y=800,600; S.render.use_persistent_data=True; k=bpy.data.objects.new('k',bpy.data.cameras.new('k')); C.objects.link(k); S.camera=k; k.data.angle=math.radians(28)
    for id,(x,y) in JOY.items():
        if len(A)>1 and id not in A[1:]: continue
        az,el=[math.radians(v) for v in {'reyting':(6,38),'hunar':(-20,38),'sozlar':(-16,38),'suv':(-12,38),'zukko':(-16,34)}.get(id,(-14,27))]; b={'sonlar':3.0,'charx':2.7,'zukko':2.4,'olam':2.3,'sudoku':2.2}.get(id,1.75); m={'sonlar':15.5,'olam':14.5,'charx':13.5,'zukko':14}.get(id,12.5); q=Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el))); k.location=Vector((x,y+1.6,b))+q*m; k.rotation_euler=(-q).to_track_quat('-Z','Y').to_euler(); S.render.filepath=f'{D}/karta/{id}.png'; bpy.ops.render.render(write_still=True)
if A[0]=='pishir':
    import time; t0=time.time(); PX,SPP=int(A[1]),int(A[2]); Q=yigish(); dengiz()
    print('uchburchak',{k:len(o.data.polygons) for k,o in Q.items()},round(time.time()-t0),flush=True)
    for o in Q.values(): u=o.data.uv_layers.new(name='lm'); o.data.uv_layers.active=u; u.active_render=False; o.select_set(True)
    bpy.context.view_layer.objects.active=Q['yer']; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=0,area_weight=.3,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    # yer kamroq, bola va belgilar ko'proq piksel oladi
    def kop(o,f):
        u=o.data.uv_layers['lm'].data
        for p in o.data.polygons:
            k=f(p,o)
            if k!=1:
                for li in p.loop_indices: u[li].uv=u[li].uv*k
    yermat={i for i,m in enumerate(Q['yer'].data.materials) if m and m.name.startswith('yer')}
    katta={i for i,m in enumerate(Q['yer'].data.materials) if m and m.name.split('.')[0] in('sudoku','k-olma','k-orqa','k-mushuk','k-soat','k-kitob')}
    barg={i for i,m in enumerate(Q['yer'].data.materials) if m in BARG}
    kop(Q['zamin'],lambda p,o:.4)
    kop(Q['yer'],lambda p,o:.4 if p.material_index in yermat else .72 if p.material_index in barg else 1.7 if p.material_index in katta else 1)
    for q in('tana','qolch','qolo','oyoqch','oyoqo'): kop(Q[q],lambda p,o:2.2)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True,scale=True,margin_method='FRACTION',margin=1.6/4096,shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
    ye=Q['yer'].data; u=ye.uv_layers['lm'].data; A1=sum(p.area for p in ye.polygons if p.material_index not in yermat); 
    def yuz(p): a,b,c=[u[l].uv for l in p.loop_indices]; return abs((b-a).cross(c-a))/2
    A2=sum(yuz(p) for p in ye.polygons if p.material_index not in yermat); tot=sum(yuz(p) for p in ye.polygons); print('px/birlik',round((A2/A1)**.5*4096),'band',round(tot,2),round(time.time()-t0),flush=True)
    # eksport
    bosh=[]; dan=b''
    for q,o in Q.items():
        me=o.data; L_=me.uv_layers['lm'].data; asl=Vector(ASL.get(q,(0,0,0))); t={}; pos=[]; uv=[]; ind=[]
        for p in me.polygons:
            for li in p.loop_indices:
                v=me.vertices[me.loops[li].vertex_index].co-asl; w=L_[li].uv; k=(round(v.x,3),round(v.z,3),round(-v.y,3),round(w.x*65535),round(w.y*65535))
                if k not in t: t[k]=len(t); pos+=k[:3]; uv+=k[3:]
                ind.append(t[k])
        m=max(abs(x) for x in pos); P=struct.pack(f'<{len(pos)}h',*[round(x/m*32767) for x in pos]); U=struct.pack(f'<{len(uv)}H',*[max(0,min(65535,x)) for x in uv]); I=struct.pack(f'<{len(ind)}I',*ind)
        bosh.append({'nom':q,'asl':[round(asl.x,3),round(asl.z,3),round(-asl.y,3)],'m':m,'n':len(t),'i':len(ind)}); 
        for b in(P,U,I): dan+=b+b'\0'*(-len(b)%4)
    h=json.dumps({'qismlar':bosh,'yol':[[round(p.x,2),round(-p.y,2)] for p in IZ[::2]+[IZ[-1]]],'joylar':{k:[a,-b] for k,(a,b) in JOY.items()},'osim':[[n,round(x,2),round(z,2),round(-y,2),round(k,2)] for n,x,y,z,k in OSIM]},separators=(',',':')).encode(); h+=b' '*(-len(h)%4); open(f'{D}/orol.bin','wb').write(struct.pack('<I',len(h))+h+dan); print('fayl',len(dan)//1024,'KB',[(b['nom'],b['n']) for b in bosh],flush=True)
    im=bpy.data.images.new('atlas',PX,PX,float_buffer=True,alpha=False)
    for m in bpy.data.materials:
        if m.node_tree: n=m.node_tree.nodes.new('ShaderNodeTexImage'); n.image=im; m.node_tree.nodes.active=n
    bpy.ops.object.select_all(action='DESELECT')
    for o in Q.values(): o.select_set(True)
    bpy.context.view_layer.objects.active=Q['yer']; S.cycles.samples=SPP; S.render.bake.margin=6; S.render.bake.use_clear=True
    bpy.ops.object.bake(type='COMBINED',uv_layer='lm'); print('pishdi',round(time.time()-t0),flush=True)
    im.filepath_raw=f'{D}/xom.exr'; im.file_format='OPEN_EXR'; im.save()
