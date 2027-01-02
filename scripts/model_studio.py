"""Blender studio shared by the gallery models. Execute via runpy with a config.
Geometry modules are evaluated in isolated scopes and share the mesh builders,
palette and material recipes. Dimensions are in the local turnaround units.
"""
import bpy,bmesh,sys,math,argparse,random
import numpy as np
from collections import defaultdict
from math import sin,cos,sqrt,pi,exp,radians
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
from pathlib import Path
V=Vector
X,Y,Z=V((1,0,0)),V((0,1,0)),V((0,0,1))
TAU=2*pi
root=Path(__file__).resolve().parent
model_dir=root/config['name']
SCALE=config.get('unit',.00252)
focus=config.get('center','0,0,350')
extent=config.get('scale',745)
treatment_overrides={}

random.seed(3251)
rand=random.uniform
parser=argparse.ArgumentParser()
parser.add_argument('--parts',default=config['parts'])
parser.add_argument('--angles',default='0,45,90,180')
parser.add_argument('--size',type=int,default=860)
parser.add_argument('--samples',type=int,default=5)
parser.add_argument('--center',default=focus)
parser.add_argument('--scale',type=float,default=extent)
parser.add_argument('--pitch',type=float,default=0)
parser.add_argument('--preview',type=Path)
parser.add_argument('--source',type=Path)
parser.add_argument('--output',type=Path)
parser.add_argument('--input',type=Path)
parser.add_argument('--quick',action='store_true')
parser.add_argument('--transparent',action='store_true',help='Keep the silhouette as alpha for sheet comparisons')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system = 'METRIC'

# Each section owns a vertex list, a face list, its grain direction and tint per point.
parts = defaultdict(lambda: [[], [], [], []])
# Keep the parametric strands, including the join around each swept lock,
# for longitudinal UVs independent of the direction of the world axes.
hair_uv={}
def patch(name, pts, polys, grain=Z, tint=1.0):
    p,f,g,t=parts[name]
    k=len(p)
    p.extend(tuple(x) for x in pts)
    f.extend([k+i for i in poly] for poly in polys)
    g.extend([tuple(grain)]*len(pts))
    t.extend([tint]*len(pts))

def sq(v, power):
    return math.copysign(abs(v)**power, v)

def across(rows, mat, grain=Z, tint=1, *, cap_start=True, cap_end=True):
    n,m=len(rows[0]),len(rows)
    fs=[]
    for j in range(m-1):
        for i in range(n):
            a,b=j*n+i,j*n+(i+1)%n
            fs.append((a,b,b+n,a+n))
    if cap_start:fs.append(tuple(range(n-1,-1,-1)))
    if cap_end:fs.append(tuple(range((m-1)*n,m*n)))
    if mat in ('hair','lightHair','darkHair','honey') and not args.quick:
        start=len(parts[mat][0])
        perimeter=sum((V(row[i])-V(row[i-1])).length for row in rows for i in range(n))/m
        tex=hair_uv.setdefault(mat,{})
        v=0
        for j,row in enumerate(rows):
            if j:v+=(V(row[0])-V(rows[j-1][0])).length
            for i in range(n):
                tex[start+j*n+i]=(i,n,max(2.4,perimeter),v,start*.013)
    patch(mat,[p for row in rows for p in row],fs,grain,tint)

def normalize(axis, guide):
    guide=V(guide)
    if abs(axis.dot(guide))>.97:
        guide=Y if abs(axis.y)<.9 else X
    a=(guide-axis*guide.dot(axis)).normalized()
    return a,axis.cross(a).normalized()

def catmull(data, steps):
    if steps==1:return data
    out=[]
    for i in range(len(data)-1):
        a,b,c,d=data[max(0,i-1)],data[i],data[i+1],data[min(len(data)-1,i+2)]
        for j in range(steps):
            u=j/steps
            out.append([y+.5*u*(z-x+u*(2*x-5*y+4*z-w+u*(3*(y-z)+w-x))) for x,y,z,w in zip(a,b,c,d)])
    return out+[data[-1]]

def loft(mat, data, n=16, first=X, axis=None, power=1, smooth=1, tint=1, wave=0):
    """Tapered, curved cross-sections. Optional fixed normal for shallow or horizontal sweeps."""
    data=catmull([list(d)+([d[-1]] if len(d)==4 else []) for d in data],smooth)
    centers=[V(d[:3]) for d in data]
    rows=[]
    for j,c in enumerate(centers):
        tangent=V(axis).normalized() if axis is not None else (centers[min(len(data)-1,j+1)]-centers[max(0,j-1)]).normalized()
        a,b=normalize(tangent,first)
        u,v=[max(.0008,k) for k in data[j][3:]]
        row=[]
        for i in range(n):
            ang=TAU*i/n
            k=1+wave*(sin(ang*4+.2*j)+.4*sin(ang*5-.5*j))
            row.append(c+a*(u*sq(cos(ang),power)*k)+b*(v*sq(sin(ang),power)*k))
        rows.append(row)
    across(rows,mat,(centers[-1]-centers[0]).normalized(),tint)

def line(mat, pts, radius=.012, n=7, tint=1, smooth=1):
    radii=[radius]*len(pts) if isinstance(radius,(int,float)) else radius
    loft(mat,[(*p,r) for p,r in zip(pts,radii)],n,first=Y,smooth=smooth,tint=tint)

def oval(mat, p, r, axes=(X,Y,Z), n=16, rings=10, power=1, tint=1):
    a,b,c=axes
    rows=[]
    for j in range(rings+1):
        v=(j/rings-.5)*(pi-.08)
        row=[]
        for i in range(n):
            u=TAU*i/n
            row.append(V(p)+a*(r[0]*sq(math.cos(u)*cos(v),power))+b*(r[1]*sq(math.sin(u)*cos(v),power))+c*(r[2]*sq(sin(v),power)))
        rows.append(row)
    across(rows,mat,c,tint)

palette={
 'skin':('DBA68D',.524,0),'lip':('AF5A57',.39,0),'blush':('CF8377',.55,0),'shadow':('2B191A',.78,0),
 'eye':('E2DAD2',.252,0),'iris':('4E6261',.354,.016),'pupil':('0D1219',.37,0),'glint':('FFFFFF',.09,0),
 'brow':('59402E',.78,0),'hair':('B08A59',.51,.09),'honey':('CFAB71',.479,.079),
 'lightHair':('E7C892',.454,.102),'darkHair':('795637',.55,.041),
 'leggings':('393330',.428,.13),'boot':('45312A',.521,.063),'leather':('704631',.516,.04),
 'darkLeather':('3E2823',.503,.054),'strap':('844F36',.576,.028),'seam':('C69356',.582,.13),
 'gold':('D7A863',.317,.78),'iron':('BECBD2',.249,.87),'steel':('617180',.318,.769),
 'nail':('E7B4A1',.364,.02),'wrap':('D3CEBA',.758,0),'jade':('27736A',.232,.31),
 'ruby':('942E30',.26,.3),'jerkin':('48302D',.58,.017),'collar':('28252A',.452,.129),'bronze':('95643C',.369,.632),
 'bow':('765138',.541,.048),'fletch':('5C4B40',.76,.04),'quiver':('38302B',.6,.04)
}
def linear(c):return [pow(x/255,2.2) for x in bytes.fromhex(c)]
def build():
    for module in args.parts.split(','):
        script=model_dir/(module+'.py')
        exec(compile(script.read_text(),str(script),'exec'),dict(globals(),__file__=str(script)))
    total=0
    for name,(pts,faces,grains,tints) in parts.items():
        if not pts and not faces:
            continue
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata([(x*SCALE,-y*SCALE,z*SCALE) for x,y,z in pts],[],faces)
        mesh.update()
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
        bm.to_mesh(mesh)
        bm.free()
        for f in mesh.polygons:f.use_smooth=True
        obj=bpy.data.objects.new(name,mesh)
        scene.collection.objects.link(obj)
        color,rough,metal=palette[name]
        mat=bpy.data.materials.new(name)
        mat.use_nodes=True
        shader=mat.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Roughness'].default_value=rough
        shader.inputs['Metallic'].default_value=metal
        if name in ('eye','iris','pupil'):
            shader.inputs['Specular IOR Level'].default_value=.087
        if name=='glint':
            shader.inputs['Emission Color'].default_value=(1,.961,.871,1)
            shader.inputs['Emission Strength'].default_value=1.35
        tint=mesh.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='POINT')
        mesh.color_attributes.active_color=tint
        colors=np.asarray([t if isinstance(t,(tuple,list,Vector,np.ndarray)) else [t]*3 for t in tints],dtype=np.float32)
        rgba=np.ones((len(pts),4),dtype=np.float32)
        rgba[:,:3]=np.clip(colors*np.array(linear(color)),0,1)
        tint.data.foreach_set('color',rgba.ravel())
        node=mat.node_tree.nodes.new('ShaderNodeVertexColor');node.layer_name='Pigment'
        mat.node_tree.links.new(node.outputs['Color'],shader.inputs['Base Color'])
        mesh.materials.append(mat)
        total+=len(mesh.loop_triangles)
        print(name,len(pts),len(mesh.loop_triangles),flush=True)
    print('Triangles',total,flush=True)
    if not args.quick:
        script=root/'model_surface.py'
        exec(compile(script.read_text(),str(script),'exec'),dict(globals()))
    if args.source:
        # Open the editable source at the character, in a neutral studio view.
        for area in bpy.context.screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                x,y,z=map(float,focus.split(','))
                space.region_3d.view_location=(x*SCALE,-y*SCALE,z*SCALE)
                space.region_3d.view_distance=extent*SCALE*1.56
                space.region_3d.view_rotation=V((-.48,1,-.04)).to_track_quat('-Z','Y')
                space.overlay.show_overlays=False
                space.shading.type='MATERIAL'
        args.source.parent.mkdir(exist_ok=True,parents=True)
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(args.source),compress=True,copy=True)
    if args.output:
        args.output.parent.mkdir(exist_ok=True,parents=True)
        bpy.ops.export_scene.gltf(filepath=str(args.output),export_format='GLB',export_animations=False,
               export_cameras=False,export_lights=False,export_yup=True,export_vertex_color='ACTIVE',
               export_image_format='JPEG',export_jpeg_quality=91)
if args.input:
    bpy.ops.import_scene.gltf(filepath=str(args.input))
else:build()
def render():
    scene.render.engine='CYCLES'
    scene.cycles.samples=args.samples
    scene.cycles.max_bounces=3
    scene.cycles.use_denoising=True
    scene.render.resolution_x=scene.render.resolution_y=args.size
    scene.render.resolution_percentage=100
    scene.render.film_transparent=args.transparent
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.world=bpy.data.worlds.new('Slate')
    scene.world.color=(.123,.135,.161)
    def fill(pt,power,size,color):
        bpy.ops.object.light_add(type='AREA',location=pt)
        o=bpy.context.object
        o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.data.color=color
        o.rotation_euler=(V((0,0,1.1))-V(pt)).to_track_quat('-Z','Y').to_euler()
    fill((-2.3,-3,3.7),218,2.22,(1,.89,.78))
    fill((2,-2.1,2.1),113,2.1,(.76,.857,1))
    fill((1.2,1.4,2.6),283,1.42,(1,.871,.68))
    fill((-1,1.8,1.2),99,1.61,(.62,.774,1))
    fill((-.7,-2,.43),32,1.83,(1,.815,.773))
    bpy.ops.object.camera_add()
    cam=scene.camera=bpy.context.object
    cam.data.type='ORTHO';cam.data.ortho_scale=args.scale*SCALE
    x,y,z=map(float,args.center.split(','))
    target=V((x,-y,z))*SCALE
    args.preview.mkdir(exist_ok=True,parents=True)
    for val in args.angles.split(','):
        a=radians(float(val));p=radians(args.pitch)
        v=V((sin(a)*cos(p),-cos(a)*cos(p),sin(p)))
        cam.location=target+v*6
        cam.rotation_euler=(-v).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=str(args.preview/(val+'.png'))
        bpy.ops.render.render(write_still=True)
if args.preview:render()
