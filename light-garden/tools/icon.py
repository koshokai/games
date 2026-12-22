"""App 图标：激光在六角镜面隧道里折返。用 Blender 渲染，只在换图标时需要。
pip install bpy numpy pillow，然后 python3 tools/icon.py <输出.png> 1024 24"""
import bpy, sys, os, math, tempfile, numpy as np
from PIL import Image
from mathutils import Vector, Matrix, Euler
size, spp, threads, out = int(sys.argv[2]), int(sys.argv[3]), os.cpu_count(), sys.argv[1]; tmp = tempfile.mkdtemp()
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=bpy.context.collection
S.render.engine='CYCLES'; cy=S.cycles; cy.device='CPU'; cy.samples=spp; cy.use_denoising=True; cy.max_bounces=5; cy.transmission_bounces=10; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.06; cy.transparent_max_bounces=16; cy.sample_clamp_indirect=8; cy.caustics_refractive=True
S.render.resolution_x=S.render.resolution_y=size; S.render.threads_mode='FIXED'; S.render.threads=threads
def mat(name): m=bpy.data.materials.new(name); m.use_nodes=True; m.node_tree.nodes.clear(); return m,m.node_tree
def emit(col,s,name='e'):
    m,t=mat(name); e=t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(*col,1); e.inputs[1].default_value=s; o=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0],o.inputs[0]); return m
def area(loc,to,col,p,s):
    l=bpy.data.lights.new('a','AREA'); l.energy=p; l.color=col; l.size=s; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; o.visible_transmission=False; o.visible_glossy=False; C.objects.link(o); return o
def cam(loc,to,lens):
    c=bpy.data.cameras.new('c'); c.lens=lens; o=bpy.data.objects.new('c',c); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); C.objects.link(o); S.camera=o
def tube(a,b,r,m):
    a,b=Vector(a),Vector(b); bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=(b-a).length,location=(a+b)/2); o=bpy.context.object; o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler(); o.data.materials.append(m); return o
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(.01,.05,.06,1); W.node_tree.nodes['Background'].inputs[1].default_value=.6
R,G,B=(1,.08,.12),(.08,1,.35),(.08,.3,1); bloom=.22; exp=1.0
def metal(col=(.92,.96,1),rough=.06,met=1):
    m,t=mat('m'); p=t.nodes.new('ShaderNodeBsdfPrincipled'); p.inputs['Base Color'].default_value=(*col,1); p.inputs['Metallic'].default_value=met; p.inputs['Roughness'].default_value=rough; o=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(p.outputs[0],o.inputs[0]); return m
def bar(c,ang,L,T,D,m,bev=.09):   # 画面平面内的镜子：ang 为镜面方向
    bpy.ops.mesh.primitive_cube_add(size=1,location=c); o=bpy.context.object; o.scale=(L,D,T); o.rotation_euler=(0,-ang,0); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=6; [setattr(p,'use_smooth',True) for p in o.data.polygons]; o.data.materials.append(m); return o
def ball(c,r,m): bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=c,segments=48,ring_count=24); bpy.context.object.data.materials.append(m)
W.node_tree.nodes['Background'].inputs[0].default_value=(.02,.06,.09,1); W.node_tree.nodes['Background'].inputs[1].default_value=.5
RR,GG,BB=(1,.07,.10),(.06,1,.28),(.06,.26,1); q2=math.sqrt(.5)

def lerp(stops,u):
    u=max(0,min(1,u))*(len(stops)-1); a=int(min(u,len(stops)-2)); f=u-a; return tuple(stops[a][c]*(1-f)+stops[a+1][c]*f for c in range(3))
CY,VI,MG=(.02,.75,1),(.30,.16,1),(1,.05,.42)
def gbeam(a,b,r,colf,n=14):   # 分段渐变激光：白芯 + 彩色外层
    a,b=np.array(a,float),np.array(b,float)
    for q in range(n):
        p0=a+(b-a)*q/n; p1=a+(b-a)*(q+1)/n; c=colf((p0+p1)/2); tube(p0+[0,-r*1.9,0],p1+[0,-r*1.9,0],r*.75,emit(tuple(max(c)*(.32+.68*x/max(c)) for x in c),5)); 
        o=tube(p0,p1,r*1.7,emit(c,1.6))
W.node_tree.nodes['Background'].inputs[1].default_value=.25

colr=lambda p: lerp([CY,VI,MG],.5+(p[0]-p[2]*.55)/5.2)
black=metal((.10,.13,.19),.18)
def poly(R_,y,n=8,ph=.5): return [np.array((R_*math.cos(2*math.pi*(k+ph)/n),y,R_*math.sin(2*math.pi*(k+ph)/n))) for k in range(n)]
def dark(R_,w,y,D,n=8,ph=.5,m=black):   # 多边形机械环
    P=poly(R_,y,n,ph); L=2*R_*math.sin(math.pi/n)
    for k in range(n):
        c=(P[k]+P[(k+1)%n])/2; a=math.atan2(c[2],c[0]); bar((c[0],y,c[2]),a+math.pi/2,L*.97,w,D,m,.05)
# 镜面隧道与折返激光
N_=11
for q in range(N_):
    y=q*1.5; f=.68**q; P=poly(2.55,y,6,0)
    for k in range(6): gbeam(P[k],P[(k+1)%6],.032,lambda p,f=f:tuple(x*max(f,.02) for x in colr(p)),4)
    dark(2.95,.5,y+.6,1.3,6,0,metal((.2,.25,.35),.07))
dark(3.5,.7,-.3,.5,6,0,metal((.14,.18,.26),.16)); H=poly(2.24,0,6,.5); Q=[H[(k*2+1)%6]+np.array((0,k*1.5,0)) for k in range(9)]
for k in range(8): gbeam(Q[k],Q[k+1],.05,lambda p:lerp([(.5,.95,1),CY,VI,MG],p[1]/9),8); ball(tuple(Q[k]),.15,emit((.9,.97,1),14))
ball((0,N_*1.5+3,0),.5,emit((1,.6,.95),12)); area((-5,-7,6),(0,0,0),(.45,.8,1),260,5); area((5,-7,-5),(0,0,0),(1,.3,.7),200,5)
cam((0,-7.6,0),(0,0,0),45)
W.node_tree.nodes['Background'].inputs[0].default_value=(.004,.007,.02,1); W.node_tree.nodes['Background'].inputs[1].default_value=1
S.view_settings.view_transform='Raw' if 'Raw' in [v.identifier for v in S.view_settings.bl_rna.properties['view_transform'].enum_items] else S.view_settings.view_transform
S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_depth='32'; S.render.filepath=os.path.join(tmp,'r.exr'); bpy.ops.render.render(write_still=True)
im=bpy.data.images.load(os.path.join(tmp,'r.exr')); im.colorspace_settings.name='Linear Rec.709'; a=np.array(im.pixels[:],dtype=np.float32).reshape(size,size,-1)[::-1,:,:3]

def post(a,bloom=.32,exp=1.0,sat=1.08):
    a=a.astype(np.float64); s=a.shape[0]; a=np.nan_to_num(a); fy=np.fft.fftfreq(s*2)[:,None]; fx=np.fft.rfftfreq(s*2)[None]; h=np.minimum(a,26); g=0
    for r,w in [(.007,.5),(.022,.4),(.07,.2)]:
        k=np.exp(-2*(np.pi*r*s)**2*(fx**2+fy**2)); g=g+w*np.stack([np.fft.irfft2(np.fft.rfft2(np.pad(h[...,c],((0,s),(0,s)),mode='symmetric'))*k,s=(2*s,2*s))[:s,:s] for c in range(3)],-1)
    x=(a*(1-bloom*.5)+g*bloom*1.6)*exp; l=x.mean(-1,keepdims=True); x=np.maximum(0,l+(x-l)*sat); m=x.max(-1,keepdims=True); t=1-np.exp(-m*1.15); y=x/np.maximum(m,1e-6)*t; y=y+(1-y)*np.clip((m-2)/14,0,1)*.8
    y=np.where(y<=.0031308,12.92*y,1.055*np.maximum(y,1e-9)**(1/2.4)-.055); return Image.fromarray((np.clip(y,0,1)*255+np.random.rand(s,s,1)*.9).astype('uint8'))
post(a).convert('RGB').save(out)
