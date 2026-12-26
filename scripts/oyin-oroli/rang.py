# python rang.py 0|1: xom<n>.exr (pishgan yorug'lik) -> shovqinsiz, rangi to'g'rilangan olam<n>.png
import bpy,os,sys
K=sys.argv[-1]
D=os.path.dirname(os.path.abspath(__file__)); bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
im=bpy.data.images.load(f'{D}/xom{K}.exr'); S.render.resolution_x,S.render.resolution_y=im.size; S.render.resolution_percentage=100
me=bpy.data.meshes.new('p'); me.from_pydata([(-.5,-.5,0),(.5,-.5,0),(.5,.5,0),(-.5,.5,0)],[],[(0,1,2,3)]); u=me.uv_layers.new(name='u')
for i,q in enumerate([(0,0),(1,0),(1,1),(0,1)]): u.data[i].uv=q
m=bpy.data.materials.new('m'); m.use_nodes=True; N=m.node_tree.nodes; N.clear(); t=N.new('ShaderNodeTexImage'); t.image=im; t.interpolation='Closest'; e=N.new('ShaderNodeEmission'); o=N.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(t.outputs[0],e.inputs[0]); m.node_tree.links.new(e.outputs[0],o.inputs[0]); me.materials.append(m); S.collection.objects.link(bpy.data.objects.new('p',me))
c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); c.data.type='ORTHO'; c.data.ortho_scale=1; c.location=(0,0,1); S.collection.objects.link(c); S.camera=c
S.render.engine='CYCLES'; S.cycles.samples=1; S.cycles.pixel_filter_type='BOX'; S.cycles.filter_width=.01; S.cycles.use_denoising=True; S.cycles.denoising_input_passes='RGB'; S.cycles.denoising_prefilter='NONE'
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Punchy'; S.view_settings.exposure=.35; S.render.filepath=f'{D}/olam{K}.png'; bpy.ops.render.render(write_still=True)
