"""Regenerate NeoPoly's rhino study with Blender 5.2 in background mode.

blender -b -t 4 --factory-startup --python-exit-code 1 -P scripts/build_rhino.py
Append -- --preview /tmp/rhino --angles 0,51,90,180 --roundtrip for Cycles proofs.
Use --source /tmp/rhino/master.blend for the packed source and lossless baked maps.
--draft and --quick are previews. Pass --output /tmp/shape.glb to keep them separate.
All geometry and material maps are authored here. Model space is right, forward, up.
"""
from pathlib import Path
from math import pi, sin, cos, sqrt, exp, radians
from collections import defaultdict
import argparse
import sys
import math
import random

import bpy
import bmesh
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

parser = argparse.ArgumentParser()
parser.add_argument('--preview', type=Path)
parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1] / 'public/models/rhino/warrior.glb')
parser.add_argument('--angles', default='0,51,90,180')
parser.add_argument('--size', type=int, default=840)
parser.add_argument('--samples', type=int, default=6)
parser.add_argument('--draft', action='store_true', help='Export an untextured shape proof without the projection passes')
parser.add_argument('--portrait', action='store_true')
parser.add_argument('--source', type=Path, help='Save the complete high-resolution sculpture to a separate .blend')
parser.add_argument('--quick', action='store_true', help='Quick look at volumes and pigmentation without projecting high resolution normals')
parser.add_argument('--roundtrip', action='store_true', help='Render the finished GLB through the glTF importer')
args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
random.seed(812)
rand = random.uniform
V = Vector
X, Y, Z = V((1,0,0)), V((0,1,0)), V((0,0,1))
TAU = 2*pi

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'

# Each section owns a vertex list, a face list, its grain direction and tint per point.
parts = defaultdict(lambda: [[], [], [], []])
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

def muscle(p,q,r,d=None,guide=X):
    mid=(V(p)+V(q))*.5
    w=V(q)-V(p)
    a,b=normalize(w.normalized(),guide)
    oval('hide',mid,(r,d or r,w.length*.5),(a,b,w.normalized()))

def mesh_data(name, pts, polys):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(x,-y,z) for x,y,z in pts],[],polys)
    mesh.update()
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    return obj

def blend_volumes(key,voxel,triangles,iters):
    """Fuse the muscular anatomy first. Keep all costume pieces and facial accents crisp."""
    pts,polys,_,_=parts.pop(key)
    o=mesh_data('Blockout',pts,polys)
    bpy.context.view_layer.objects.active=o
    o.select_set(True)
    o.data.remesh_voxel_size=voxel
    bpy.ops.object.voxel_remesh()
    sm=o.modifiers.new("Knead", "SMOOTH")
    sm.factor=.72
    sm.iterations=iters
    bpy.ops.object.modifier_apply(modifier=sm.name)
    dec=o.modifiers.new("Contour", "DECIMATE")
    dec.ratio=min(1,triangles/(len(o.data.polygons)*2))
    bpy.ops.object.modifier_apply(modifier=dec.name)
    mesh=o.data
    patch(key,[(v.co.x,-v.co.y,v.co.z) for v in mesh.vertices],[list(p.vertices) for p in mesh.polygons])
    bpy.data.objects.remove(o,do_unlink=True)

# Broad shoulders, bent knees and pendulous hands. Z=0 is the weight-bearing plane.
loft('hide',[
    (0,-.18,1.554,.046,.079),(0,-.21,1.636,.306,.279),(0,-.202,1.777,.568,.394),(0,-.205,1.942,.644,.459),
    (0,-.20,2.18,.62,.44),(0,-.155,2.39,.585,.445),(0,-.10,2.64,.64,.50),
    (0,-.055,2.99,.78,.565),(0,.035,3.28,.90,.61),(0,.045,3.51,.97,.645),
    (0,.042,3.75,1.03,.608),(0,.027,3.91,.945,.587),(0,.023,4.023,.737,.519),
    (0,.018,4.125,.481,.421),(0,.013,4.198,.234,.281),
    (0,.005,4.214,.066,.112)],36,axis=Z,power=.918,smooth=3)
for s in (-1,1):
    muscle((.83*s,.24,3.62),(.065*s,.47,3.14),.276,.25)
    muscle((.75*s,.15,3.35),(.34*s,.20,2.61),.215,.22)
    muscle((.79*s,-.20,3.76),(.29*s,-.28,2.88),.255,.20)
    muscle((.89*s,-.27,3.73),(.13*s,-.13,4.13),.259,.25)
    # A wide nuchal ridge falls into the front and rear shoulder folds.
    muscle((.067*s,-.132,4.127),(.909*s,-.135,3.698),.211,.227,Y)
    muscle((.116*s,.113,4.082),(.963*s,.131,3.688),.227,.24,Y)
    # Serratus under the deltoid, oblique and patellar planes.
    muscle((.695*s,.109,3.257),(.486*s,.082,2.52),.162,.164)
    muscle((.69*s,-.022,3.158),(.462*s,-.18,2.47),.169,.171)
    # Orthographic section profiles through the hip, bent knee, calf and heel.
    # Each section has its own sagittal centre to preserve the compression under
    # the hamstrings and the long line from the shin onto the top of the foot.
    loft('hide',[(.324*s,-.241,1.998,.241,.258),(.351*s,-.208,1.832,.346,.387),
                 (.394*s,-.135,1.653,.354,.408),(.425*s,-.081,1.515,.328,.392),
                 (.449*s,-.029,1.407,.303,.374),(.468*s,.025,1.321,.277,.364),
                 (.485*s,.096,1.241,.258,.331),(.507*s,.151,1.143,.245,.301),
                 (.539*s,.141,1.041,.222,.316),(.534*s,.105,.972,.213,.34),
                 (.535*s,.031,.872,.225,.329),(.537*s,-.015,.787,.239,.302),
                 (.531*s,-.065,.683,.233,.271),(.529*s,-.105,.539,.206,.223),
                 (.533*s,-.101,.416,.183,.212),(.555*s,-.077,.302,.196,.236),
                 (.564*s,-.064,.206,.219,.25),(.572*s,-.067,.118,.239,.292),
                 (.576*s,-.064,.052,.252,.316),(.577*s,-.061,.02,.253,.316)],
                 22,axis=Z,power=.93,smooth=2)
    muscle((.549*s,-.166,1.791),(.608*s,.205,1.185),.16,.194)
    muscle((.336*s,-.021,1.694),(.422*s,.323,1.166),.147,.165)
    # Trace the sloping silhouette from the inside of each bent knee to
    # the pelvis. The widest point falls under the two rear wooden guards.
    loft('hide',[(.503*s,.028,1.105,.066,.078),(.492*s,-.04,1.179,.132,.157),
                 (.481*s,-.107,1.251,.182,.179),(.452*s,-.174,1.322,.228,.194),
                 (.408*s,-.225,1.392,.263,.202),(.374*s,-.254,1.449,.268,.214),
                 (.345*s,-.267,1.502,.285,.216),(.312*s,-.284,1.559,.298,.217),
                 (.286*s,-.321,1.631,.312,.217),(.277*s,-.366,1.724,.319,.229),
                 (.277*s,-.397,1.818,.316,.234),(.256*s,-.415,1.947,.275,.205),
                 (.231*s,-.398,2.093,.208,.183),(.201*s,-.336,2.202,.092,.121)],
         24,axis=Z,power=.954,smooth=3)
    # Latissimus wraps in from the outer ribs. The lumbar columns narrow
    # towards the top of the pelvis, leaving a central channel.
    muscle((.575*s,-.264,3.569),(.291*s,-.394,2.233),.264,.222)
    muscle((.269*s,-.402,3.241),(.095*s,-.482,2.046),.179,.176)
    muscle((.621*s,-.112,.918),(.578*s,-.242,.438),.123,.12)
    oval('hide',(.531*s,.351,1.116),(.136,.116,.158),power=.84)
    for j in (-1,0,1):
        r=.832 if j else 1
        x=(.579+.172*j)*s
        y=.131-.039*abs(j)-j*.017
        oval('hide',(x,y-.106,.123),(.104*r,.142,.114*r),power=.843)
        loft('ivory',[(x,y+.042,.012,.108*r,.123*r),(x,y+.051,.032,.104*r,.133*r),
                      (x,y+.027,.089*r,.101*r,.119*r),(x-.008*s*j,y-.013,.173*r,.093*r,.086*r),
                      (x-.016*s*j,y-.085,.224*r,.032,.039)],14,axis=Z,power=.80,tint=.59+rand(-.058,.046))
    # Arms. The elbow is visible between the forearm cuff and the bicep.
    loft('hide',[(.72*s,.05,3.75,.355,.382),(.93*s,.075,3.56,.428,.44),
                 (1.063*s,.08,3.33,.378,.418),(1.139*s,.036,3.085,.336,.34),
                 (1.203*s,-.062,2.88,.294,.311),(1.348*s,-.182,2.661,.225,.225),
                 (1.483*s,-.192,2.595,.251,.251),(1.593*s,-.058,2.372,.24,.223),
                 (1.673*s,.067,2.226,.148,.154),(1.744*s,.139,2.098,.107,.117)],
         20,first=Y,smooth=2)
    # The hanging hide projects beyond the biceps. A shallow undercut and a
    # broad lower shelf carry the weight of the pauldron on both sides.
    loft('hide',[(1.144*s,.005,3.127,.194,.248),
                 (1.111*s,.008,3.142,.289,.392),
                 (1.087*s,.016,3.175,.344,.49),
                 (1.088*s,.028,3.25,.361,.505),
                 (1.067*s,.038,3.352,.391,.536),
                 (1.013*s,.046,3.521,.394,.508),
                 (.963*s,.049,3.733,.356,.444),
                 (.908*s,.035,3.902,.289,.326),
                 (.875*s,.032,3.966,.198,.238)],
         32,axis=Z,power=.895,smooth=3)
    muscle((.661*s,.356,3.587),(1.215*s,.246,3.15),.203,.23,Y)
    muscle((.982*s,.267,3.269),(1.307*s,-.021,2.719),.215,.229,Y)
    muscle((1.074*s,-.153,3.303),(1.345*s,-.322,2.688),.216,.212,Y)
    muscle((1.211*s,.086,3.123),(1.31*s,-.108,2.75),.113,.122,Y)
    muscle((1.043*s,.213,3.316),(1.313*s,.095,2.815),.128,.106,Y)
    muscle((.602*s,.207,3.55),(1.19*s,.226,3.86),.177,.157,Z)
    oval('hide',(1.365*s,-.262,2.66),(.186,.16,.188))
    if s<0:nail_beds=[]
    # A broad, slanted palm. The heel of the hand slips inside the bracer, then
    # opens into a fan with a thicker pad on the thumb side and a cupped palm.
    loft('hide',[(1.604*s,-.004,2.329,.108,.121),(1.672*s,.072,2.225,.151,.151),
                 (1.714*s,.119,2.166,.167,.168),
                 (1.754*s,.157,2.089,.176,.203),(1.79*s,.174,2.011,.165,.226),
                 (1.824*s,.182,1.936,.153,.248),(1.835*s,.193,1.861,.153,.257),
                 (1.85*s,.190,1.798,.13,.232),(1.852*s,.175,1.744,.108,.18),
                 (1.866*s,.127,1.701,.06,.076)],22,axis=Z,first=X,power=.921,smooth=2)
    muscle((1.638*s,.136,2.112),(1.728*s,.151,1.794),.102,.105)
    muscle((1.695*s,.036,2.069),(1.795*s,.017,1.802),.084,.105)
    muscle((1.732*s,.172,2.077),(1.682*s,.455,2.011),.097,.103)
    muscle((1.709*s,.352,2.006),(1.807*s,.468,1.868),.078,.085)
    # Each claw follows the surface of the distal phalanx. Its broad root sinks
    # into the cuticle and the tip turns down over the fleshy pad.
    def nail(tip,axis,out,scale=1):
        direction=V(axis).normalized()
        dorsal,side=normalize(direction,out)
        if s>0:nail_beds.append((V(tip),direction,dorsal,side,scale))
        start=len(parts['ivory'][0])
        rows=[]
        tones=[]
        sections=[(-.111,.038,.03,.013,.238),(-.096,.049,.041,.02,.354),
                  (-.076,.054,.05,.022,.515),(-.043,.051,.053,.026,.624),
                  (-.014,.041,.052,.03,.697),(.009,.025,.048,.035,.72),
                  (.02,.012,.041,.029,.756),(.026,.006,.033,.018,.672)]
        for d,h,r,t,tone in sections:
            row=[]
            for k in range(16):
                angle=k*TAU/16
                a=sq(cos(angle),.773);b=sq(sin(angle),.827)
                p=side*(a*r)+dorsal*(1.087*h+.012+t*b-.011*a*a)+direction*(d-.006*a*a)
                row.append(V(tip)+p*scale)
                tones.append(tone*(.621+.08*b-.14*a*a))
            rows.append(row)
        across(rows,'ivory',direction)
        parts['ivory'][3][start:]=tones
    def spur(anchor,out,lean,size,knuckle=False):
        # Curved horn plate, deeply keyed into a short swelling of skin.
        n=V(out).normalized()
        a,b=normalize(n,lean)
        anchor=V(anchor)
        oval('hide',anchor+n*(-.006 if knuckle else .021)*size,
             (.099*size,.086*size,(.041 if knuckle else .064)*size),(a,b,n),16,9,power=.944)
        rows=[]
        tones=[]
        start=len(parts['ivory'][0])
        # Ivory at a knuckle has a broad triangular base lying along the
        # tendon. The ridge rises towards the wrist, with a blunted edge.
        if knuckle:
            rings=[(-.012,0,.121,.083,.224,0),(.032,.002,.124,.078,.31,0),
                   (.056,.01,.113,.071,.51,.018),(.07,.029,.086,.06,.631,.13),
                   (.083,.064,.05,.037,.715,.244),(.091,.099,.009,.013,.626,.337)]
        else:
            rings=[(.028,-.011,.064,.061,.337,0),(.062,-.009,.079,.068,.494,.064),
                   (.081,.0,.082,.068,.601,.141),(.1,.021,.068,.062,.726,.302),
                   (.115,.057,.049,.05,.792,.614),(.127,.096,.026,.033,.82,.804),
                   (.128,.127,.01,.011,.783,.925)]
        for h,f,r,w,t,arc in rings:
            ring=[]
            for k in range(15):
                angle=k*TAU/15
                rib=1+.027*sin(5*angle+7*h)+.02*sin(3*angle+2*f)
                forward=sq(cos(angle),.809)
                split=(1+.557*forward) if knuckle else 1
                p=n*h+a*f+(a*cos(arc)-n*sin(arc))*(r*rib*forward)+b*(w*rib*split*sq(sin(angle),.889))
                ring.append(anchor+p*size)
                tones.append(t*(.928+.071*sin(3*angle+f)))
            rows.append(ring)
        across(rows,'ivory',(n*.56+a*.83).normalized())
        parts['ivory'][3][start:]=tones
    # Three separate chains follow a fan of metacarpals. The front digit
    # overlaps the other two at rest, but the pads separate in profile.
    for j,sections in enumerate([
        [(1.805,.277,1.991,.105,.102),(1.834,.325,1.925,.111,.103),
         (1.864,.382,1.86,.102,.093),(1.889,.453,1.796,.087,.082),
         (1.914,.514,1.733,.077,.074),(1.917,.556,1.701,.08,.077),
         (1.915,.59,1.666,.079,.073),(1.902,.645,1.607,.069,.068),
         (1.896,.688,1.562,.064,.068),(1.894,.706,1.536,.052,.06),
         (1.885,.721,1.515,.035,.043),(1.88,.73,1.507,.016,.021)],
        [(1.819,.146,1.969,.116,.105),(1.85,.18,1.852,.114,.11),
         (1.864,.225,1.784,.105,.102),(1.872,.281,1.705,.093,.088),
         (1.836,.328,1.603,.08,.075),(1.833,.366,1.56,.084,.079),
         (1.841,.404,1.523,.079,.073),(1.851,.466,1.465,.071,.068),
         (1.874,.529,1.403,.067,.066),(1.86,.553,1.37,.061,.06),
         (1.846,.579,1.348,.039,.046),(1.841,.586,1.34,.019,.021)],
        [(1.829,.059,1.94,.108,.094),(1.847,.036,1.811,.104,.096),
         (1.858,.087,1.703,.1,.09),(1.851,.135,1.636,.09,.08),
         (1.859,.177,1.545,.075,.069),(1.862,.207,1.5,.078,.074),
         (1.857,.249,1.46,.075,.067),(1.838,.31,1.383,.067,.064),
         (1.821,.364,1.332,.065,.067),(1.801,.394,1.288,.061,.059),
         (1.782,.413,1.25,.04,.042),(1.777,.422,1.243,.021,.025)]
    ]):
        finger=[(x*s,y,z,u,v) for x,y,z,u,v in sections]
        loft('hide',finger,16,first=X,power=.904,smooth=2)
        base=V(finger[2][:3])
        tendon=(1.88*s,.14+(1-j)*.054,2.11)
        mid=(1.938*s,.187+(1-j)*.106,1.982-.023*j)
        line('hide',[tendon,mid,base+X*s*.061],[.022,.036,.029],10,smooth=3)
        # Stagger the knuckle plates along the arch. The outermost spur rolls
        # onto the outside of the hand so it can be seen from behind.
        normal=(s,(-.047,-.126,-.772)[j],(-.222,-.277,-.305)[j])
        root=base+V(((.084,.071,.058)[j]*s,(-.021,-.007,-.01)[j],(.053,.069,.074)[j]))
        spur(root,normal,(0,.433,-.901),(.942,.895,.864)[j],True)
        nail(finger[-2][:3],V(finger[-2][:3])-V(finger[-4][:3]),
             (s,-.524,-.233),(.792,.815,.73)[j])
    # The web and palm form an unbroken wedge below the thumb.
    muscle((1.821*s,.235,1.925),(1.852*s,.349,1.754),.085,.075)
    muscle((1.849*s,.108,1.855),(1.862*s,.166,1.68),.086,.07)
    loft('hide',[(1.743*s,.16,2.108,.114,.112),(1.716*s,.282,2.08,.108,.106),
                 (1.718*s,.391,2.059,.113,.107),(1.732*s,.494,2.033,.101,.091),
                 (1.744*s,.561,2.003,.091,.085),(1.75*s,.618,1.98,.086,.078),
                 (1.751*s,.673,1.944,.075,.07),(1.752*s,.706,1.912,.061,.06),
                 (1.752*s,.727,1.89,.041,.043),(1.755*s,.737,1.885,.019,.021)],
                 17,first=X,power=.9,smooth=2)
    spur((1.771*s,.483,2.055),(.733*s,.138,.643),(.017*s,1,.24),1.012)
    nail((1.752*s,.727,1.89),(.185*s,.711,-.685),(.967*s,.021,.178),.722)
# Neck, cheek pouches and projecting muzzle.
loft('hide',[(0,.039,3.67,.67,.492),(0,.377,3.636,.612,.521),
             (0,.627,3.65,.482,.477),(0,.84,3.577,.378,.423),
             (0,1.073,3.503,.33,.364),(0,1.288,3.428,.288,.255),
             (0,1.505,3.356,.249,.205),(0,1.612,3.352,.198,.181),
             (0,1.645,3.339,.139,.13)],28,axis=Y,power=.77,smooth=2)
for s in (-1,1):
    muscle((.22*s,.83,3.74),(.23*s,1.10,3.334),.177,.203)
    muscle((.25*s,1.074,3.50),(.193*s,1.49,3.333),.11,.147)
    oval('hide',(.195*s,1.494,3.349),(.11,.149,.143))
    # Only the root merges with the head. The thin, hollow pinna is fitted
    # after posing so the voxel pass cannot close the opening.
    loft('hide',[(.278*s,.665,3.78,.123,.164),(.322*s,.704,3.909,.12,.136),
                 (.341*s,.74,3.969,.089,.097),(.355*s,.748,4.004,.041,.063)],
         18,axis=Z,smooth=2)
oval('hide',(0,1.189,3.204),(.269,.385,.101),power=.75)

loft('hide',[(0,.887,3.334,.289,.192),(0,1.09,3.243,.3,.163),
             (0,1.295,3.177,.288,.115),(0,1.475,3.145,.254,.091),
             (0,1.608,3.137,.202,.074),(0,1.66,3.157,.133,.045)],
     20,axis=Y,power=.69,smooth=2,tint=.86)
blend_volumes('hide',.012,49700,7)

# Modulate the fused silhouette continuously rather than terminating the
# back in a flat ledge above two separate legs.
def posterior(x,y,z):
    a=abs(x)
    if y>=-.06 or a>.918 or not 1.053<z<4.04:return x,y,z
    def bell(q,w):return exp(-(q/w)**2)
    w=max(0,min(1,(-y-.06)/.398))
    w=w*w*(3-2*w)
    waist=bell(z-2.454,.42)
    column=.088+.273*(z-2.05)
    relief=waist*(.049*bell(a-column,.111)-.037*bell(a,.088)
                  +.033*bell(a-.484,.149)-.024*bell(a-column-.166,.091))
    relief+=.029*bell(z-2.874,.341)*bell(a-.416,.274)
    relief+=.033*bell(z-2.084-.362*a,.104)*bell(a-.356,.214)
    # The two sides of the pelvis taper into the bent legs beneath the guards.
    relief-=.055*bell(a,.112)*bell(z-1.714,.223)
    relief+=.013*bell(a-.266,.16)*bell(z-1.629,.164)
    relief-=.012*bell(z-1.421-.265*a,.056)*bell(a-.381,.237)
    # Recess the sacral groove and ease the inner thigh into the saddle.
    relief-=.043*bell(a,.045)*bell(z-2.482,.32)
    return x,y-w*relief,z
parts['hide'][0]=[posterior(*pt) for pt in parts['hide'][0]]

# Chamfered edges remain visible at small screen sizes. Each article is a separate
# closed volume, with grain following the long axis even along a curved strap.
def strip(mat, points, width, thick, first, tint=1.0, smooth=2, edge=.014, widths=None, axis_center=None):
    path=catmull([(*p,(widths[i] if widths else width)*.5) for i,p in enumerate(points)],smooth)
    centers=[V(q[:3]) for q in path]
    rows=[]
    marks=[]
    wood=mat=='wood'
    leather=mat=='leather' and width>.085
    rng=random.Random(sum(tuple(centers[0]))+width)
    split=rng.uniform(-.52,.52)
    angle=rng.uniform(-.2,.2)
    depth=rng.uniform(.076,.302)*width
    for i,c in enumerate(centers):
        tangent=(centers[min(i+1,len(path)-1)]-centers[max(i-1,0)]).normalized()
        a,b=normalize(tangent, first(c) if callable(first) else first)
        t=thick*.5
        r=path[i][3]
        if wood:r*=rng.uniform(.957,1.019)
        bev=min(edge,t*.64,r*.34)
        profile=[(r-bev,t),(-r+bev,t),(-r,t-bev),(-r,-t+bev),
                 (-r+bev,-t),(r-bev,-t),(r,-t+bev),(r,t-bev)]
        if wood or leather:
            # The weathered split continues through the cross-section.
            u=(r-bev)
            d=split*u if wood else 0
            f=u*.122 if wood else u*.81
            profile=[(u,t),(d+f,t),(d,t*.97 if wood else t*1.07),(d-f,t),(-u,t),(-r,t-bev),(-r,-t+bev),
                     (-u,-t),(d-f,-t),(d,-t*.96 if wood else -t*1.07),(d+f,-t),(u,-t),(r,-t+bev),(r,t-bev)]
        layers=[(0,1)]
        if i==0:layers=[(0,.89),(bev*1.2,1)]
        if i==len(path)-1:layers=[(-bev*1.2,1),(0,.89)]
        if leather:marks.append((c,a,b,r))
        for offset,m in layers:
            row=[]
            for j,(x,y) in enumerate(profile):
                wear=0
                if wood and (i==0 or i==len(path)-1):
                    wear=(angle*x+depth*(.94 if j in (2,9) else .11 if j in (1,3,8,10) else .0))*(1 if i==0 else -1)
                row.append(c+tangent*(offset+wear)+(a*x+b*y)*m)
            rows.append(row)
    k=len(parts[mat][0])
    across(rows,mat,(centers[-1]-centers[0]).normalized(),tint)
    for i,row in enumerate(rows):
        for j in range(len(row)):
            age=1
            if wood:
                age=1.34 if j in (0,4,7,11) else .56 if j in (2,9) else .94
                if i in (0,len(rows)-1):age*=1.17
            elif leather:age=1.18 if j in (0,4,7,11) else .85 if j in (5,6,12,13) else .99
            elif mat=='iron':age=1.42 if j in (0,1,4,5) else .74
            parts[mat][3][k+i*len(row)+j]*=age*rng.uniform(.88,1.06)
    if leather:
        # A line of fine saddle stitching on the exposed surface. Thin triangular
        # stitches share the trim material to avoid a separate draw call per seam.
        seam_a,seam_b=[],[]
        for c,a,b,r in marks:
            normal=c-axis_center if axis_center is not None else V((c.x,c.y+.13,0))
            face=b if normal.dot(b)>0 else -b
            seam_a.append(c+face*(t+.0018)+a*r*.682)
            seam_b.append(c+face*(t+.0018)-a*r*.682)
        for seam in (seam_a,seam_b):
            length=sum((p-q).length for p,q in zip(seam,seam[1:]))
            if length<.34:continue
            for p,q in zip(seam,seam[1:]):
                dist=(p-q).length
                num=max(1,round(dist/.059))
                for j in range(num):
                    if rng.random()<.135:continue
                    p0,p1=(p.lerp(q,(j+v)/num) for v in (.14,.72))
                    line('ivory',[p0,p1],.0036,n=4,tint=rng.uniform(.33,.51))

def ring(mat,c,axis,a,r,depth,along,n=24,tint=1):
    axis=V(axis).normalized()
    a,b=normalize(axis,a)
    rows=[]
    for i in range(n):
        t=i*TAU/n
        pt=V(c)+a*(cos(t)*r)+b*(sin(t)*depth)
        normal=(a*cos(t)+b*sin(t)).normalized()
        rows.append([pt+axis*(along*f)+normal*g for f,g in ((-.5,-.02),(.5,-.02),(.5,.009),(.37,.023),(-.37,.023),(-.5,.009))])
    faces=[]
    for i in range(n):
        for j in range(6):
            a1,b1=i*6+j,((i+1)%n)*6+j
            faces.append([a1,b1,((i+1)%n)*6+(j+1)%6,i*6+(j+1)%6])
    patch(mat,[p for row in rows for p in row],faces,axis,tint)

def stud(c,n,r=.042):
    a,b=normalize(V(n).normalized(),Z)
    n=V(n).normalized()
    oval('darkiron',c,(r*1.23,r*1.23,r*.29),(a,b,n),10,4)
    oval('brass',V(c)+n*r*.22,(r,r,r*.48),(a,b,n),9,4,tint=rand(.79,1.15))

def frame(mat,center,a,b,w,h,radius=.013):
    a,b=V(a).normalized(),V(b).normalized()
    pts=[V(center)+a*w*.5*x+b*h*.5*y for x,y in [(1,.76),(.8,1),(-.8,1),(-1,.76),(-1,-.76),(-.8,-1),(.8,-1),(1,-.76),(1,.76)]]
    line(mat,pts,radius,n=7)

# Recesses along the tongue of the baldric buckle.
for i in range(3):
    p=V((.054-.075*i,.65-.032*i,2.897-.061*i))
    oval('inner',p,(.012,.006,.012),n=8,rings=5)

# The studded split chest corselet follows the taper of the waist.
for s in (-1,1):
    for i in range(4):
        x=.057+.108*i
        a=i/3
        z=2.122+.129*a**1.75+rand(-.014,.016)
        strip('wood',[(s*x*.943,.307-.093*a*a,z),(s*x*.952,.356-.107*a*a,2.426),
                      (s*x,.46-.132*a*a,2.72),(s*x*1.055,.608-.109*a*a,3.023+.055*a)],
              .107,.114,X,rand(.72,1.06),widths=[.099,.102,.108,.112],edge=.0085)
        # Thin splits and splits in seasoned oak.
        if i in (0,2,3):
            ox=s*x
            line('grain',[(ox-.022,.393-.1*a*a,2.332),(ox-.016,.425-.111*a*a,2.453),
                         (ox-.026,.466-.118*a*a,2.567)],[.002,.005,.001],5)
        # Two rigid rib panels, leaving the spine visible through the harness.
        x=.269+.108*i
        strip('wood',[(s*x*.936,-.725+.136*a**1.51,2.661+.043*a*a),
                      (s*x,-.738+.118*a**1.54,3.095),
                      (s*x*1.078,-.672+.143*a**1.52,3.548),
                      (s*x*1.12,-.548+.114*a**1.6,3.975-.112*a)],
              .121,.106,(s,.41*a,0),rand(.74,1.04),widths=[.111,.122,.134,.128],edge=.01)
    line('iron',[(0,.32,2.126),(.24*s,.281,2.153),(.398*s,.215,2.25),(.405*s,.306,2.456),
                 (.414*s,.394,2.807),(.436*s,.519,3.074),(.2*s,.643,3.03),(0,.657,3.022)],.019,8)
    # Oblique side cinch and the suspension straps, with worn buckles.
    strap=[(.312*s,.311,2.342),(.491*s,.197,2.378),(.571*s,.053,2.464),
           (.593*s,-.202,2.57),(.566*s,-.421,2.646),(.541*s,-.563,2.735),(.518*s,-.677,2.819)]
    strip('leather',strap,.122,.052,Z,.97)
    stud((.357*s,.302,2.354),(.57*s,.78,.0),.036)
    stud((.375*s,.662,3.015),(.12*s,.93,-.32),.038)
    # The over-shoulder harness is laid on the fitted surface after posing.
    for j in range(2):
        strip('leather',[((.307+.207*j)*s,-.608+.111*j,2.691+.056*j),
                         ((.32+.221*j)*s,-.615+.099*j,3.083),
                         ((.337+.232*j)*s,-.562+.077*j,3.545),
                         ((.358+.243*j)*s,-.463+.076*j,3.927-.09*j)],
              .242,.123,(s,.129+.404*j,0),.523,edge=.019)
    # Paired vambraces and hammered iron bands.
    cen=V((1.561*s,-.108,2.403))
    d=V((.502*s,.48,-.728)).normalized()
    a,b=normalize(d,(s,0,.36))
    b*=(-s)
    loft('leather',[(*(cen+d*q),r,r*.985) for q,r in [(-.316,.297),(-.278,.322),(-.15,.323),(.193,.266),(.338,.226)]],
         n=18,axis=d,first=a,tint=.69)
    for j,v in enumerate([-.235,.212]):
        r=(.33,.271)[j]
        ring('iron',cen+d*v,d,a,r,r-.004,.104,20,tint=.92)
        for angle in (.74,1.54,2.37,3.2,4.21,5.25):
            normal=a*cos(angle)+b*sin(angle)
            stud(cen+d*v+normal*(r+.019),normal,.022)
    for i in (-1,0,1):
        angle=i*.504
        side=a*cos(angle)+b*sin(angle)
        width=b*cos(angle)-a*sin(angle)
        strip('wood',[cen+d*off+side*r for off,r in [(-.319,.351),(-.196,.371),(.162,.311),(.325,.263)]],
              .166,.077,width,rand(.72,1),widths=[.17,.17,.147,.129])
        if i:
            strip('iron',[cen+d*off+side*r+width*i*.038 for off,r in [(-.291,.396),(-.197,.418),(.18,.354),(.269,.330)]],
                  .056,.022,width,1.12)
            for off,r in [(-.224,.430),(.191,.361)]:stud(cen+d*off+side*r+width*i*.038,side,.024)
    # Laces secure both sides of the open cuff.
    for j in range(3):
        for direction in (-1,1):
            path=[]
            for t in (-1,0,1):
                u=j*.105-.112+t*.041
                k=1.743+t*direction*.156
                path.append(cen+d*u+(a*cos(k)+b*sin(k))*(.303-u*.164+.006*direction))
            line('leather',path,.013,7,tint=.64)
    # The centre stave extends furthest down. The short outside staves
    # roll towards the chest and back under one broad forged band.
    for j in (-2,-1,0,1,2):
        f=abs(j)
        # Narrow, arched lames with a flared end. The short outside lames
        # are pulled around the shoulder rather than sharing the centre angle.
        path=[(1.014+.057*f,.126+j*.158,4.401-(0,.082,.312)[f]),
              (1.117+.04*f,.12+j*.17,4.19-(0,.089,.277)[f]),
              (1.259+.022*f,.114+j*.185,3.986-(0,.063,.194)[f]),
              (1.357+.01*f,.096+j*.19,3.818-(0,.047,.137)[f]),
              (1.46,.089+j*.186,3.618-.034*f),
              (1.574-.028*f,.079+j*.181,3.439+.006*f),
              (1.658-.052*f,.075+j*.175,3.306+.036*f),
              (1.712-.065*f,.071+j*.167,3.237+.047*f)]
        path=[(s*(x-.029*f*f),y,z) for x,y,z in path]
        strip('wood',path,.184,.109,(-j*.375*s,1,-.121*j),(.995,.93,.834)[f],
              widths=[.167,.176,.18,.183,.187,.189,.177,.162],edge=.013)
    band=[(1.285*s,.502,3.583),(1.371*s,.459,3.639),(1.435*s,.385,3.669),
          (1.478*s,.258,3.718),(1.471*s,.091,3.732),(1.478*s,-.076,3.718),
          (1.435*s,-.203,3.669),(1.371*s,-.277,3.639),(1.285*s,-.319,3.583)]
    strip('iron',band,.186,.05,(-.565*s,0,.825),.885,edge=.012)
    strip('leather',[(1.176*s,.088,3.71),(1.313*s,.086,3.568),(1.433*s,.054,3.406),
           (1.491*s,.046,3.298)],.511,.153,Y,.426,widths=[.565,.584,.481,.255])
    # A shaped liner fills the arch between the rigid outer boards and deltoid.
    strip('leather',[(.899*s,.09,3.988),(.996*s,.11,4.012),(1.139*s,.082,3.925),
                     (1.261*s,.088,3.802),(1.365*s,.09,3.601),(1.417*s,.098,3.464)],
          .626,.096,Y,.405,widths=[.42,.56,.608,.665,.667,.587])



# The baldric buckles at the upper chest and under the back yoke.
strip('leather',[(-.576,.028,2.416),(-.527,.211,2.439),(-.405,.398,2.541),(-.225,.511,2.689),
                 (.035,.61,2.886),(.224,.701,3.049),(.393,.725,3.271),(.471,.715,3.518),
                 (.522,.61,3.682)],.168,.053,(-.64,0,.76),1.13,smooth=4)
strip('leather',[(.564,-.523,3.923),(.515,-.61,3.879),(.353,-.733,3.735),
                 (.095,-.773,3.429),(-.27,-.819,2.985),(-.491,-.728,2.786),
                 (-.558,-.397,2.589),(-.584,-.17,2.48),(-.576,.028,2.416)],
      .168,.053,(-.64,0,.76),1.07,smooth=4)
stud((-.538,.238,2.449),(-.63,.742,0),.03)
frame('iron',(.264,.749,3.098),(.59,.14,.783),(-.785,0,.617),.182,.195,.015)
line('brass',[(.2,.756,3.015),(.285,.772,3.121)],.012)
strip('leather',[(-.605,-.368,3.977),(-.53,-.588,3.896),(-.369,-.741,3.708),
                 (-.061,-.852,3.369),(.147,-.875,3.121),(.434,-.762,2.796),
                 (.563,-.422,2.599),(.575,-.19,2.547)],.146,.059,(.78,0,.63))
strip('leather',[(-.382,-.714,2.783),(-.211,-.827,2.779),(0,-.833,2.77),
                 (.211,-.827,2.779),(.382,-.714,2.783)],.103,.054,Z,tint=.826)
for s in (-1,1):
    stud((s*.225,-.846,2.779),(s*.107,-1,0),.036)
    stud((s*.532,-.686,2.787),(s*.49,-.853,0),.041)
# Split skirt, narrow waist belt and lower metal girdle.
ring('leather',(0,-.191,1.976),Z,X,.686,.529,.119,48,.64)
ring('iron',(0,-.179,1.952),Z,X,.758,.618,.080,48,.704)
for i in range(15):
    angle=(i+.5)*TAU/15
    stud((.777*sin(angle),-.179+.638*cos(angle),1.95),(sin(angle),cos(angle),0),.022)
frame('brass',(0,.491,1.951),X,Z,.236,.143,.021)
strip('leather',[(-.377,.395,1.94),(-.217,.467,1.952),(-.087,.476,1.956),(.212,.477,1.947),(.27,.444,1.94)],
      .075,.033,Z,.91,widths=[.074,.081,.082,.078,.032])
line('iron',[(-.104,.516,1.954),(.029,.513,1.954)],.012)


palette={
    'hide':('585550',.83,0), 'pinna':('514f4c',.835,0), 'mask':('806851',.777,0), 'inner':('312421',.82,0),
    'socket':('241B19',.79,0),'black':('080605',.95,0),'amber':('F0C579',.23,0),
    'shine':('FFF7DA',.18,0),'grain':('432F1C',.77,0),
    'wood':('634732',.73,0),'leather':('624331',.75,0),'ivory':('D8AC6C',.55,0),
    'iron':('786F63',.48,.69),'darkiron':('3B3938',.58,.65),'brass':('82623E',.48,.62)
}
def linear(rgb):
    return tuple(pow(k/255,2.2) for k in bytes.fromhex(rgb))

def proofs():
    if not args.preview:return
    scene.render.engine='CYCLES'
    scene.cycles.samples=args.samples
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=3
    scene.render.resolution_x=scene.render.resolution_y=args.size
    scene.render.resolution_percentage=100
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.world=bpy.data.worlds.new('Softbox')
    scene.world.color=(.205,.21,.232)
    target=V((0,-.15,2.255)) if not args.portrait else V((0,-1.194,3.581))
    def light(p,power,size,color):
        bpy.ops.object.light_add(type='AREA',location=p)
        o=bpy.context.object
        o.data.energy=power;o.data.shape='DISK';o.data.size=size
        o.data.color=color
        o.rotation_euler=(target-V(p)).to_track_quat('-Z','Y').to_euler()
    light((-4,-4,7),610,4.1,(1,.898,.78))
    light((4,-3,4.5),350,4,(.72,.858,1))
    light((2,3,6),805,3,(1,.859,.611))
    light((-.5,-3,.38),84,3.1,(1,.94,.872))
    bpy.ops.object.camera_add()
    camera=scene.camera=bpy.context.object
    camera.data.type='ORTHO';camera.data.ortho_scale=4.958 if not args.portrait else 1.421
    args.preview.mkdir(parents=True,exist_ok=True)
    for angle in args.angles.split(','):
        a=radians(float(angle))
        camera.location=target+V((8*sin(a),-8*cos(a),.12 if float(angle)%90==0 else .85))
        camera.rotation_euler=(target-camera.location).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=str(args.preview/(('head-' if args.portrait else 'rhino-')+angle+'.png'))
        bpy.ops.render.render(write_still=True)

def early_proof():
    for name,(p,f,g,t) in parts.items():
        o=mesh_data(name,p,f)
        m=bpy.data.materials.new(name)
        color,rough,metal=palette[name]
        m.use_nodes=True
        m.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value=(*linear(color),1)
        m.metallic=metal;m.roughness=rough
        o.data.materials.append(m)
        for face in o.data.polygons:face.use_smooth=name not in ('wood','iron','leather')
    args.output.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(args.output),export_format='GLB',export_animations=False,
            export_cameras=False,export_lights=False,export_skins=False,export_yup=True)
    proofs()

# A two-sided iron axe, carried diagonally beneath a loop of leather. The metal edge,
# ribs and thicker core are distinct surfaces. Coordinates use the eye of the axe.
haft=V((-.372,0,.928)).normalized()
lateral=V((haft.z,0,-haft.x))
origin=V((-.155,-.847,3.985))
def tool(x,h,d=0):
    # The end of the haft angles away from the waist in the side elevation.
    offset=max(0,-h)
    return origin+lateral*x+haft*(h+.024*offset)-Y*(d+.131*offset-.143*max(0,h))
loft('wood',[(*tool(0,h),r,r*.859) for h,r in [(-1.78,.11),(-1.74,.123),(-1.53,.095),(-.49,.09),(-.16,.108),(.229,.106),(.254,.091)]],
     12,first=lateral,axis=haft,power=.73,tint=.8)
for h,r in [(-1.719,.128),(-1.634,.118),(-1.524,.11),(-.313,.104),(-.238,.111)]:
    ring('leather',tool(0,h),haft,lateral,r,r*.863,.102,18,1.3)
for start,turn in [(-1.54,4),(-.65,2)]:
    path=[]
    for i in range(turn*16+1):
        t=i*TAU/16
        path.append(tool(.106*cos(t),start+i*.0076,.091*sin(t)))
    strip('leather',path,.071,.016,haft,.81,smooth=1)
# Forged fan and the recurved edge. A vertically subdivided loft avoids concave caps.
def blade(stations):
    rows=[]
    for x,low,high,thick in catmull(stations,3):
        v=min(.024,(high-low)/5)
        rows.append([tool(x,z,t) for z,t in [(high,thick*.52),(high,-thick*.52),(high-v,-thick),
               (low+v,-thick),(low,-thick*.52),(low,thick*.52),(low+v,thick),(high-v,thick)]])
    across(rows,'iron',lateral,.82)
blade([(.075,-.116,.095,.088),(.146,-.112,.109,.079),(.277,-.181,.20,.066),
       (.371,-.288,.338,.049),(.439,-.428,.441,.024),(.502,-.34,.347,.017),
       (.574,-.155,.19,.012),(.593,-.01,.035,.007)])
blade([(-.075,-.096,.115,.074),(-.224,-.127,.085,.071),(-.361,-.114,.128,.057),
       (-.465,-.008,.218,.036),(-.526,.151,.33,.012),(-.536,.331,.347,.006)])
# A second sharpened bevel, interrupted at two nicks.
line('iron',[tool(x,y) for x,y in [(.439,-.418),(.503,-.353),(.564,-.197),(.59,-.063),(.60,.063),(.573,.208),(.5,.355),(.438,.441)]],
     [.004,.018,.019,.02,.021,.021,.013,.003],8,tint=1.46,smooth=2)
for side in (-1,1):
    def relief(x,y,z):return tool(x,y,z*side)
    for t in (-1,1):
        strip('darkiron',[relief(.107,.057*t,.078),relief(.212,.087*t,.071),
                          relief(.324,.17*t,.06),relief(.43,.286*t,.034)],.028,.018,haft,.89)
    for x in (.268,.317,.363,.402):
        h=(x-.19)*.972
        line('darkiron',[relief(x+.017,-h,.068-(x-.268)*.139),relief(x,0,.075-(x-.268)*.16),relief(x+.015,h,.068-(x-.268)*.139)],
             [.004,.006,.004],6,tint=.91)
    strip('iron',[relief(.146,0,.073),relief(.251,0,.081),relief(.46,.015,.054)],
          .034,.023,haft,1.23)
line('darkiron',[tool(.44,-.315),tool(.511,-.184),tool(.546,0),tool(.52,.186),tool(.435,.339)],.015,8,tint=.65,smooth=2)
strip('iron',[tool(0,-.174),tool(0,.164)],.27,.258,lateral,1.07,edge=.035,smooth=1)
for y in (-.154,.141):
    ring('darkiron',tool(0,y),haft,lateral,.148,.131,.04,12)
# Recessed socket, a peened metal rivet and a highlighted cutting bevel.
oval('darkiron',tool(0,0,.128),(.109,.111,.028),(lateral,haft,Y),n=12,rings=6,power=.84)
oval('iron',tool(0,0,.154),(.083,.082,.022),(lateral,haft,Y),n=14,rings=6)
oval('darkiron',tool(0,0,.171),(.054,.054,.016),(lateral,haft,Y),n=12,rings=6)
oval('brass',tool(0,0,.181),(.045,.045,.018),(lateral,haft,Y),n=10,rings=6,tint=.703)
for side in (-1,1):
    line('darkiron',[tool(x,h,t*side) for x,h,t in [(-.489,.2,.033),(-.466,.063,.043),(-.416,-.049,.049)]],
         [.002,.009,.004],7,tint=.8,smooth=2)
# The axe is retained by two leather saddles. Bend each keeper in the
# local cross-section of the haft so neither end floats above the harness.
for height,width in ((-.461,.123),(-1.278,.131)):
    path=[tool(q,height,d) for q,d in [
        (-.184,-.304),(-.149,-.109),(-.136,.052),(-.089,.123),
        (0,.145),(.089,.123),(.136,.052),(.154,-.112),(.179,-.287)]]
    strip('leather',path,width,.047,haft,.839,smooth=3,edge=.009)
    stud(tool(0,height,.173),-Y,.031)
# Match the width of the orthographic turnaround at the wrist, temple, shoulder
# and heel, preserving all contacts between armour, skin and straps.
def ramp(v):
    t=max(0,min(1,v))
    return t*t*(3-2*t)
def upper_pose(x,y,z):
    # Fit jacket, jaw and shoulder crests to the front and side turnarounds.
    # Input is in sculpt space. Apply the same continuous adjustment to each
    # attached piece before calculating surface relief, AO and tangent normals.
    a=abs(x)
    s=1 if x>=0 else -1
    jaw=ramp((y-.43)/.41)*ramp((.71-a)/.21)*ramp((z-2.72)/.32)
    cap=ramp((a-.87)/.21)*ramp((z-2.86)/.37)
    hump=ramp((z-3.53)/.66)*(1-ramp((a-.11)/1.24))*(1-jaw)*ramp((y+.67)/.22)
    chest=ramp((z-2.06)/.72)*ramp((3.72-z)/.54)*ramp((1.04-a)/.32)
    waist=ramp((z-1.04)/.52)*ramp((2.91-z)/.76)*ramp((1.12-a)/.24)
    # Bring the face forward, preserving horn sockets, and tuck the bottom lip.
    yy=y+jaw*(.091+.152*ramp((z-3.425)/.48)) + .159*chest*ramp((y+.06)/.38)
    yy+=.045*waist*ramp((y+.01)/.45)-.093*waist*ramp((-y-.06)/.61)
    yy-=.046*cap
    zz=z+.074*jaw*ramp((3.53-z)/.367)-.107*hump-.092*cap
    xx=x+s*(.035*chest*ramp((a-.34)/.3)-.093*cap+.031*waist*ramp((a-.31)/.32))
    # Short transition at the base of the neck and an arched backplate.
    yy-=.109*ramp((.95-a)/.28)*ramp((-y-.05)/.34)*(1-ramp((-y-.54)/.32))*ramp((z-2.0)/.5)*ramp((4.1-z)/.55)
    xx+=s*.014*jaw
    # Flatten the muzzle face and bring the back half of the belt over the hips.
    yy-=.063*jaw*ramp((y-1.28)/.12)
    yy-=.126*ramp((-y-.22)/.435)*ramp((2.36-z)/.34)*ramp((z-1.05)/.56)*ramp((1.08-a)/.27)
    yy+=.058*waist*ramp((y-.02)/.27)
    zz-=.072*ramp((z-3.34)/.56)*ramp((a-.48)/.32)*ramp((1.205-a)/.21)
    xx+=s*.075*cap*ramp((a-1.342)/.41)*ramp((3.65-z)/.37)
    # Ease the sharp ledge where the back straps enter the tool loop.
    yy-=.056*ramp((-y-.295)/.342)*ramp((2.906-z)/.457)*ramp((z-1.78)/.27)*ramp((.985-a)/.24)
    # The hamstring rolls into the joint before the calf bulges out again.
    yy+=.081*ramp((-y-.09)/.307)*ramp((z-1.063)/.27)*ramp((1.67-z)/.245)*ramp((.99-a)/.26)
    # Keep the lips just under the nostrils and the brow free of the horn.
    zz+=.012*jaw*ramp((3.43-z)/.24)
    yy-=.044*jaw*ramp((y-1.13)/.26)*ramp((3.67-z)/.24)
    # Leave room for the arched ribs at the top of the shoulder harness.
    yy-=.057*cap*ramp((z-3.37)/.43)
    # The rear skirt sits just above the hamstring. Preserve the foot and
    # hock centres when moving the overlapping top of the thigh.
    yy+=.089*ramp((-y-.587)/.29)*ramp((z-1.43)/.14)*ramp((1.955-z)/.22)*ramp((.95-a)/.26)
    yy+=.012*ramp((z-.88)/.21)*ramp((1.74-z)/.57)*ramp((.93-a)/.27)
    # The crest projects above the mask, under the weight of the harness.
    zz+=.073*ramp((z-3.717)/.411)*ramp((1.2-a)/.71)*ramp((.72-y)/.33)*ramp((y+.68)/.31)
    return xx,yy,zz

def pose(x,y,z):
    arm=ramp((abs(x)-.84)/.46)
    head=ramp((y-.48)/.394)*ramp((3.48-abs(x)*2.8)/1.5)*ramp((z-2.94)/.3)
    torso=ramp((z-1.6)/.6)*(1-arm)
    return upper_pose(x*(1-.139*head),y*(1-.187*torso),
                      z-.031*head-.034*head*max(0,y-.91))
for key,(pts,_,_,_) in parts.items():
    for i,p in enumerate(pts):
        x,y,z=pose(*p)
        if key=='hide' and .686<abs(x)<1.56 and 2.85<z<3.686:
            a=abs(x)
            q=z-3.055-.47*(a-1.087)**2-.018*y
            amount=ramp((a-.686)/.18)*ramp((1.49-a)/.24)
            # The hanging roll curls underneath itself above the biceps.
            roll=amount*(.06*exp(-((q-.111)/.142)**2)-.063*exp(-((q+.013)/.073)**2))
            y+=(y-.039)*roll
            x+=(x-math.copysign(1.093,x))*roll
            z-=.024*amount*exp(-((q-.107)/.119)**2)
        if key=='hide' and y>.77 and z>3.025 and abs(x)<.532:
            # Fit the skin under the rigid shell, leaving the lower lip exposed.
            bridge=ramp((y-.77)/.26)*ramp((z-3.025)/.127)
            x*=1-.201*bridge
            z-=.091*bridge*ramp((z-3.35)/.39)
            y-=.112*bridge*ramp((y-1.287)/.21)
            # Leave space for the recessed nostril and its internal lining.
            near_nose=exp(-((abs(x)-.139)/.092)**2-((z-3.336)/.069)**2)
            y-=.075*near_nose*ramp((y-1.234)/.138)
        pts[i]=(x,y,z)

# Build the split skirt on the posed belt. Wood hangs from the metal
# band and must not follow the deformation of the bent knees and hips.
def hip_guard(s,root,lip,angle,span,drop=0,bow=.004):
    a=radians(angle)
    outward=V((s*sin(a),cos(a),0))
    across_guard=V((s*cos(a),-sin(a),0))
    x0,y0=root
    x1,y1,z1=lip
    for j in (-1,0,1):
        # The top edges follow the arc of the belt. Keep the lower boards
        # straight, giving each a slight toe-out and a bevel at the hem.
        top=V((s*x0,y0,2.067-.008*abs(j)))+across_guard*(j*span)-outward*(.015*j*j)
        end=V((s*x1,y1,z1+drop*j+.005*abs(j)))+across_guard*(j*(span+.024))-outward*(.01*j*j)
        if angle==0 and j==0:end.z-=.053
        path=[top,top.lerp(end,.245),top.lerp(end,.65)+outward*bow,end]
        strip('wood',path,span,.057,across_guard,rand(.83,1.043),smooth=2,
              widths=[span-.005,span+.002,span+.016,span+.026],edge=.009)

hip_guard(1,(0,.421),(0,.58,1.363),0,.123)
for s in (-1,1):
    hip_guard(s,(.425,.276),(.554,.447,1.6),39,.105,.021)
    hip_guard(s,(.694,-.067),(.848,-.058,1.597),78,.109,.004,.013)
    hip_guard(s,(.616,-.518),(.75,-.64,1.584),120,.116,-.008,.022)
    hip_guard(s,(.312,-.85),(.348,-.874,1.576),157,.114,-.009,.022)

# The small central taper in the rear elevation sits underneath the belt
# and ends just above the bottom of the two guards.
loft('hide',[(0,-.652,1.618,.009,.008),(0,-.698,1.634,.029,.024),
             (0,-.765,1.697,.043,.038),(0,-.79,1.766,.047,.046),
             (0,-.815,1.842,.056,.053),(0,-.837,1.915,.064,.056),
             (0,-.82,1.97,.067,.064),(0,-.737,2.01,.05,.079)],
     18,axis=Z,smooth=3,tint=.825)

def shape_nape():
    # The voxel decimator leaves very long faces on the nearly planar neck.
    # Restore samples only in the saddle between the head and back boards.
    pts,faces,_,_=parts['hide']
    skin=mesh_data('Nape',pts,faces)
    bm=bmesh.new()
    bm.from_mesh(skin.data)
    for limit in (.068,.038):
        edges=[]
        for edge in bm.edges:
            x,back,z=(edge.verts[0].co+edge.verts[1].co)*.5
            if z>3.77 and abs(x)<.8 and -.68<back<.48 and edge.calc_length()>limit:
                edges.append(edge)
        bmesh.ops.subdivide_edges(bm,edges=edges,cuts=1,use_grid_fill=True)
    def bell(t,w):return exp(-(t/w)**2)
    for v in bm.verts:
        x,back,z=v.co
        a=abs(x)
        y=-back
        envelope=ramp((z-3.76)/.308)*ramp((y+.446)/.213)*ramp((.628-y)/.247)*ramp((.783-a)/.189)
        if not envelope:continue
        # The ligament rises behind the skull, then splits into two long
        # planes sweeping laterally toward the scapulae under the harness.
        sweep=.254-.391*y
        rise=.118*bell(a,.17)*bell(y-.088,.309)
        rise+=.081*bell(a-sweep,.128)*bell(y-.012,.373)
        rise+=.017*bell(a-.564,.122)*bell(y+.019,.275)
        rise-=.039*bell(a-.47,.197)*bell(y+.137,.236)
        rise-=.053*bell(a,.076)*bell(y+.196,.176)
        rise-=.025*bell(a-sweep+.135,.054)*bell(y+.084,.213)
        rise-=.041*bell(y-.406+.109*a,.144)*bell(a,.487)
        rise-=.029*bell(a-sweep-.154,.076)*bell(y-.131,.257)
        # Two shallow compressions where the lowered head meets the nape.
        rise-=.019*bell(y-.337+.361*a*a,.042)*bell(a,.348)
        rise+=.013*bell(y-.395+.361*a*a,.05)*bell(a,.346)
        v.co.z+=envelope*rise
    bm.verts.index_update()
    parts['hide']=[[],[],[],[]]
    patch('hide',[(v.co.x,-v.co.y,v.co.z) for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces])
    bm.free()
    bpy.data.objects.remove(skin,do_unlink=True)
shape_nape()

def pinna(s):
    # Section centres, half width, depth, opening and yaw. The lower third
    # rolls into a funnel. At the tip both lips merge into one swept edge.
    spine=catmull([
        (.245,.689,3.828,.058,.047,0,23),
        (.266,.731,3.88,.055,.058,.05,26),
        (.284,.768,3.932,.055,.062,.28,30),
        (.304,.79,3.97,.056,.061,.7,37),
        (.328,.791,4.012,.068,.068,.94,39),
        (.355,.779,4.057,.082,.078,1,33),
        (.375,.756,4.106,.086,.073,1,24),
        (.39,.728,4.151,.071,.064,.96,23),
        (.404,.705,4.191,.049,.049,.869,22),
        (.418,.683,4.225,.03,.032,.675,19),
        (.427,.673,4.243,.018,.02,.38,15),
        (.431,.669,4.251,.009,.012,.09,13),
        (.432,.668,4.253,.003,.004,0,12)],3)
    # A continuous cross-section runs from the convex back over the medial
    # lip, down into the bowl and out again over the curled lateral margin.
    profile=[
        (0,-1,.87),(-.28,-.961,.85),(-.55,-.821,.88),(-.763,-.6,.897),
        (-.916,-.29,.94),(-.992,.077,.994),(-.974,.431,1),(-.91,.749,1.1),
        (-.802,.971,1.25),(-.665,1.03,1.26),(-.551,.95,1.03),(-.536,.78,.716),
        (-.621,.49,.53),(-.636,.299,.42),(-.551,.035,.4),(-.427,-.164,.419),
        (-.256,-.294,.396),(-.07,-.373,.345),(.126,-.401,.355),(.288,-.35,.438),
        (.433,-.253,.52),(.532,-.113,.55),(.611,.084,.485),(.633,.342,.456),
        (.559,.583,.62),(.503,.761,.86),(.526,.916,1.02),(.648,.974,1.2),
        (.785,.902,1.13),(.916,.691,1.035),(.983,.395,.98),(1,.078,.93),
        (.951,-.238,.885),(.797,-.583,.84),(.574,-.821,.811),(.307,-.956,.833)]
    rows=[];shades=[]
    for x,y,z,w,d,cup,angle in spine:
        theta=radians(angle+s*5.1)
        a=V((s*cos(theta),-sin(theta),0))
        n=V((s*sin(theta),cos(theta),0))
        flick=ramp((z-4.014)/.247)
        c=V((s*x+.008*flick,y-.018*flick*s,z+.009*flick*s))
        row=[]
        for j,(u,v,tint) in enumerate(profile):
            shade=tint
            if 8<=j<=28:
                # At the base the two free edges join flush with the head.
                u0=(j-18)/12.5
                u=u0+(u-u0)*cup
                v=(1-cup)*sqrt(1-u0*u0)+v*cup
                shade=.87+(shade-.87)*cup
                # Fold the floor of the concha up into a forked ridge.
                if 12<=j<=23:
                    dx=u+.213-2.79*(z-4.04)
                    ridge=exp(-(dx/.196)**2-((z-4.071)/.082)**2)
                    fork=exp(-((dx-.422+5.73*(z-4.04))/.197)**2-((z-4.037)/.051)**2)
                    v+=cup*(.973*ridge+.736*fork)
                    shade+=1.02*ridge+.73*fork
                # A thick front lip thins and turns out along the lower rim.
                roll=exp(-((z-4.03)/.045)**2)*ramp((u-.21)/.361)
                u-=.104*roll
                v+=.127*roll
            else:
                # Convex cartilage and a shallow crease on the back.
                v+=cup*(.072*exp(-((u+.34)/.214)**2)-.071*exp(-((u-.132)/.244)**2))
            wear=exp(-((z-4.12-.022*s)/.014)**2)*ramp((s*u-.51)/.38)
            u*=1-.224*wear
            v+=.031*cup*sin(146*z+3*u)
            p=c+a*(w*u)+n*(d*v)
            p.z-=w*(.39*u+.071*v)
            row.append(p)
            shades.append(shade*(1-.31*wear)*(.69+.31*ramp((z-3.928)/.108)))
        rows.append(row)
    offset=len(parts['pinna'][3])
    across(rows,'pinna',V((s*.417,-.306,1)).normalized())
    parts['pinna'][3][offset:]=shades
for s in (-1,1):pinna(s)

# Project the yoke onto the finished trapezius. Three traces follow the
# width of each strap so the inside edge clears the raised shoulder fold.
skin_tree=BVHTree.FromPolygons(parts['hide'][0],parts['hide'][1])
def yoke_trace(x,direction):
    base=V((x,0,3.475))
    hit=skin_tree.ray_cast(base+direction*1.55,-direction,1.55)[0]
    return (hit-base).dot(direction) if hit is not None else .566
def yoke_guide(c):
    # Tilt the belt across the slope instead of leaving an air gap under
    # the outer edge. Ease back into the rigid fittings at either end.
    s=math.copysign(1,c.x)
    radial=V((0,c.y,c.z-3.475)).normalized()
    slope=(yoke_trace(c.x+.085*s,radial)-yoke_trace(c.x-.085*s,radial))/.17
    return X*s+radial*max(-.69,min(.46,slope))*ramp((c.z-3.766)/.228)
for s in (-1,1):
    strap=[V(pose(x*s,y,z)) for x,y,z in
           [(.362,.6,2.913),(.408,.64,3.167),(.47,.648,3.431),(.525,.61,3.634)]]
    for angle in range(24,151,6):
        theta=radians(angle)
        direction=V((0,cos(theta),sin(theta)))
        x=(.485+.112*sin(theta))*s
        radii=[yoke_trace(x+shift,direction) for shift in (-.073,0,.073)]
        fit=ramp((direction.z-.452)/.357)
        contact=max(radii[1],(radii[0]+radii[2])*.5)
        radius=max(.566,max(radii)*(1-fit)+contact*fit)+.016+.007*fit
        if angle>130:radius=max(radius,.626)
        strap.append(V((x,0,3.475))+radius*direction)
    strap.extend([V(pose(.512*s,-.657,3.725)),V(pose(.459*s,-.672,3.641))])
    for _ in range(4):
        arc=strap.copy()
        for i in range(2,len(strap)-1):
            strap[i]=arc[i]*.44+(arc[i-1]+arc[i+1])*.28
    strip('leather',strap,.155,.07,yoke_guide,1.01,smooth=2,edge=.012,axis_center=V((.586*s,0,3.475)))
    for pt,n in [(strap[-3],V((.22*s,-1,.26))),(strap[5],V((.22*s,1,.43)))]:
        stud(pt+n.normalized()*.032,n,.022)

# Face plates are constructed in the fitted, orthographic space. The grain
# follows the crown over the bridge. The rigid edges turn down into the two
# cheek guards. Positions are measured between the horn tips and the jaw.
def shell(rows, inward, grain, holes=(), tint=1.0):
    """Carve the outer and inner faces together, including returns at each slot."""
    pts,polys=[],[]
    ids={}
    def idx(layer,j,i):
        index=layer,j,i
        if index not in ids:
            ids[index]=len(pts)
            p=V(rows[j][i])
            pts.append(p+layer*V(inward(p)))
        return ids[index]
    def solid(j,i):
        if not (0<=j<len(rows)-1 and 0<=i<len(rows[0])-1):return False
        return not any(a<=i<b and c<=j<d for a,b,c,d in holes)
    for j in range(len(rows)-1):
        for i in range(len(rows[j])-1):
            if not solid(j,i):continue
            corners=[(j,i),(j,i+1),(j+1,i+1),(j+1,i)]
            front=[idx(0,*q) for q in corners]
            back=[idx(1,*q) for q in corners]
            polys.extend((front,back[::-1]))
            for k,(dj,di) in enumerate([(-1,0),(0,1),(1,0),(0,-1)]):
                if not solid(j+dj,i+di):
                    h=(k+1)%4
                    polys.append([front[k],back[k],back[h],front[h]])
    patch('mask',pts,polys,V(grain).normalized(),tint)

# A peaked forehead, two brow ridges and a narrow apron over the upper lip.
# Each station carries the centre, the breadth, and the drop to the side edge.
crest=[
    (.928,4.112,.239,.158,.038),(.94,4.092,.249,.145,.04),
    (.968,4.012,.27,.132,.031),(1.004,3.948,.291,.093,.018),
    (1.049,3.866,.302,.068,.004),(1.134,3.782,.311,.068,-.016),
    (1.224,3.686,.31,.066,-.028),(1.34,3.603,.288,.079,-.051),
    (1.439,3.533,.258,.069,-.066),(1.508,3.477,.202,.03,-.054),
    (1.54,3.453,.141,.023,-.029),(1.546,3.449,.131,.025,-.027)]
def crown(row,f):
    y,z,b,fall,wrap=row
    a=abs(f)
    raised=.014*exp(-((a-.845)/.08)**2)
    return V((b*f,y+wrap*a**2+raised*.66,z-fall*a**1.53+raised))
planks=catmull(crest,3)
rows=[[crown(q,k/20) for k in range(-20,21)] for q in planks]
shell(rows,lambda p:(-.03*p.x,-.035,-.034),(0,.72,-.69),tint=1.08)
# The vertical central piece stops short of each nostril.
rows=[]
for y,z,w in catmull([(1.539,3.462,.134),(1.556,3.43,.111),
       (1.562,3.378,.092),(1.558,3.292,.085),(1.549,3.228,.084),
       (1.542,3.194,.081),(1.539,3.187,.078)],3):
    rows.append([(k*w/10,y-.018*(k/10)**2,z+.008*(k/10)**2) for k in range(-10,11)])
shell(rows,lambda p:(0,-.043,.004),Z,tint=.96)

for s in (-1,1):
    # The sides of the bridge turn under the crest to shade the eye.
    edge=[]
    for y,z,span,drop,wrap in planks[:-8]:
        a=ramp((y-.93)/.12)*ramp((1.304-y)/.14)
        q=crown((y,z,span,drop,wrap),s*.978)
        p=q+V((s*(.017+.04*a),-.009,-.033-.018*a))
        edge.append([q-V((.011*s,.006,.006)),q,p.lerp(q,.68),p.lerp(q,.15),p])
    shell(edge,lambda p:(-.032*s,-.012,-.011),(0,.75,-.65),tint=.94)
    # Lower rim of the eye, cheek, and squared vents. A continuous bowed
    # panel, with the bevels preserved around both openings.
    # y at jaw, x at jaw, bottom z, x at brow, top z, forward rake
    points=[(.834,.299,3.323,.318,3.684,.035),(.846,.314,3.30,.334,3.724,.039),
        (.914,.338,3.273,.351,3.757,.043),(.964,.348,3.248,.356,3.661,.032),
        (1.014,.344,3.227,.351,3.554,.024),(1.056,.342,3.213,.343,3.533,.026),
        (1.09,.331,3.198,.338,3.543,.036),(1.112,.328,3.19,.333,3.587,.056),
        (1.132,.325,3.182,.324,3.636,.063),(1.179,.316,3.164,.308,3.668,.065),
        (1.202,.31,3.156,.298,3.658,.066),(1.236,.301,3.146,.292,3.626,.064),
        (1.26,.294,3.14,.287,3.607,.065),(1.306,.278,3.128,.274,3.561,.063),
        (1.328,.268,3.127,.268,3.544,.061),(1.347,.258,3.145,.259,3.525,.061),
        (1.369,.247,3.217,.251,3.504,.052),(1.399,.234,3.357,.236,3.481,.042),
        (1.43,.215,3.412,.217,3.467,.036)]
    rows=[]
    for level in (0,.026,.107,.146,.162,.231,.323,.357,.38,.439,.565,.695,.828,.942,.98,1):
        row=[]
        for y,x,z,b,h,rake in catmull(points,2):
            bow=.027*sin(pi*level)
            row.append(V((s*(x+(b-x)*level+bow),y+rake*level,z+(h-z)*level)))
        rows.append(row)
    shell(rows,lambda p:(-.04*s,-.014,.004),(0,.29,.958),[(14,18,3,7),(22,26,3,7)],.998)
    # Cutouts expose the shadowed lining, recessed behind the wood.
    for left,right in [(14,18),(22,26)]:
        corners=[rows[j][i] for j,i in ((3,left),(3,right),(7,right),(7,left))]
        patch('inner',[p-V((.043*s,.014,0)) for p in corners],[(0,1,2,3)],Z,.31)
    # The raised wooden rim follows the eyebrow to the end of the snout.
    line('mask',[crown(q,s*.947)+V((0,.002,.003)) for q in planks],
         [.004+.008*sin(pi*i/(len(planks)-1)) for i in range(len(planks))],8,tint=1.23)
    line('grain',[crown(q,s*.78)+V((0,.003,.002)) for q in planks[1:-3]],.0036,6,tint=.72)
    line('mask',[rows[1][k] for k in range(1,31)],.008,8,tint=1.17)

# The eye and nostril positions are independent from the unposed torso.
anchor_eye=V((.32,1.061,3.617))
normal_eye=V((.857,.513,.054)).normalized()
tangent_eye=V((.519,-.855,.249)).normalized()
vert_eye=tangent_eye.cross(normal_eye).normalized()
anchor_nose=V((.171,1.46,3.33))
normal_nose=V((.605,.78,.113)).normalized()
tangent_nose=V((.776,-.62,.105)).normalized()
vert_nose=tangent_nose.cross(normal_nose).normalized()
for s in (-1,1):
    def flip(p):return V((p[0]*s,p[1],p[2]))
    n,a,b=map(flip,(normal_eye,tangent_eye,vert_eye))
    eye=flip(anchor_eye)
    oval('inner',eye-n*.03,(.109,.074,.044),(a,b,n),18,9,tint=.57)
    oval('socket',eye,(.079,.05,.035),(a,b,n),18,9)
    iris=eye+n*.032-a*.009
    oval('amber',iris,(.028,.025,.012),(a,b,n),20,10)
    oval('black',iris+n*.011-a*.005,(.012,.019,.007),(a,b,n),16,8)
    oval('shine',iris+n*.017-a*.012+b*.008,(.006,.006,.003),(a,b,n),8,5)
    line('hide',[eye+a*u+b*v+n*w for u,v,w in [(-.104,-.026,-.016),(-.071,.002,.021),
       (-.028,.021,.027),(.036,.048,.019),(.074,.065,.009),(.107,.073,-.021)]],
       [.005,.015,.018,.022,.022,.005],10,smooth=2,tint=.83)
    line('hide',[eye+a*u+b*v+n*w for u,v,w in [(-.097,-.021,-.016),(-.052,-.038,.01),
       (0,-.046,.016),(.051,-.023,.015),(.094,.026,-.016)]],
       [.005,.013,.014,.015,.006],10,smooth=2,tint=.78)
    n,a,b=map(flip,(normal_nose,tangent_nose,vert_nose))
    nose=flip(anchor_nose)
    # An open flared nostril with the upper fold overhanging the cavity.
    # The outermost rings pass into the lower jaw and disappear beneath the wood.
    inlet=[]
    for radius,depth in [(3.05,-.104),(2.59,-.049),(1.872,-.018),(1.35,.005),
                         (1,.006),(.84,-.019),(.63,-.048),(.33,-.061)]:
        row=[]
        for k in range(26):
            t=k*TAU/26
            w=cos(t)*(.059+.004*sin(t))
            h=sin(t)*.037+.012*cos(t)+.016*sin(t)**2-.009
            q=nose+a*(radius*w)+b*(h*radius)+n*(depth+.017*sin(t))
            q.z-=.059*max(0,-sin(t))*ramp((radius-1.24)/1.24)
            q.x=s*min(.287,max(.04,s*q.x))
            row.append(q)
        inlet.append(row)
    across(inlet[:6],'hide',b,.668,cap_end=False)
    # A recessed opening inside the muzzle. No cap across its entrance.
    across(inlet[5:],'black',b,.35,cap_start=False)

# Rounded lower lip follows the entire jaw instead of ending at the cheek seam.
loft('hide',[(0,1.216,3.218,.258,.074),(0,1.326,3.212,.235,.076),
             (0,1.42,3.197,.194,.067),(0,1.482,3.188,.134,.048),
             (0,1.498,3.19,.085,.039)],26,first=X,axis=Y,power=.668,smooth=2,tint=.73)
for s in (-1,1):
    lip=[(0,1.501,3.202),(.096*s,1.5,3.204),(.162*s,1.466,3.2),
         (.195*s,1.425,3.196),(.237*s,1.343,3.199),(.244*s,1.294,3.193)]
    line('inner',lip,[.007,.007,.01,.011,.012,.004],8,smooth=2,tint=.37)

# Two large horns, and the pair of smaller nubs visible on the brow. Horn
# bases follow the angle of the shield. Each tip curves back towards the ear.
horns=[(0,1.408,3.544,.141,.463,.161),(0,1.189,3.722,.098,.216,.075),
       (-.095,1.069,3.832,.042,.089,.038),(.095,1.069,3.832,.043,.091,.036)]
for j,(cx,cy,cz,rad,ht,sweep) in enumerate(horns):
    base=V((cx,cy,cz))
    axis=V((cx*.75,.593,.805)).normalized()
    lateral,down=normalize(axis,X)
    # A flared rim and a dark, recessed socket separate ivory from wood.
    def socket_point(t,r,h):
        return base+axis*h+(lateral*cos(t)+down*sin(t))*rad*r
    for name,profile,tint in [('mask',[(1.182,-.055),(1.188,-.015),(1.128,.005),(1.028,.007),(.89,-.012)],1.1),
                             ('inner',[(1.074,-.012),(1.038,.009),(.934,.014),(.813,.002)],.54)]:
        across([[socket_point(TAU*k/32,r,h*rad/.145) for k in range(32)] for r,h in profile],name,down,tint)
    # Circular sections lean forward at the base and sweep back at the tip.
    levels=[(-.167,-.28,.728),(-.054,-.065,.911),(.012,.066,.955),(.106,.323,.968),
            (.247,.66,.852),(.408,.901,.709),(.565,1.009,.553),(.717,.996,.409),
            (.842,.931,.29),(.93,.823,.168),(.985,.694,.073),(1,.638,.019)]
    ring_rows=[]
    for u,v,r in catmull(levels,2):
        curl=max(0,min(1,u))
        theta=.676-1.17*curl**1.49
        along=V((0,cos(theta),-sin(theta)))
        centre=base+V((cx*curl*.166+.004*curl*curl, v*sweep-.008*curl**2,u*ht))
        ring_rows.append([centre+(X*(cos(t)*.981)+along*sin(t))*rad*r*(1+.012*sin(7*t+u)+.006*sin(t*11))
                          for t in (i*TAU/26 for i in range(26))])
    first=len(parts['ivory'][0])
    across(ring_rows,'ivory',axis,1.08)
    for k in range(first,len(parts['ivory'][0])):
        u=(k-first)//26/(len(ring_rows)-1)
        parts['ivory'][3][k]*=.57+.58*ramp((u-.08)/.584)-.134*exp(-((u-.319)/.029)**2)

if args.draft:
    early_proof()

# Periodic material studies. Filtered noise derivatives produce tangent-space normals
# beside the pigment texture, so every detail survives in a standard glTF viewer.
def weave(kind, color, seed):
    r=np.random.default_rng(seed)
    size=512 if kind in ('hide','wood','mask') else 256
    v,u=np.mgrid[:size,:size]/size
    def noise(w,h,px=None,py=None):
        x=(u if px is None else px)*w
        y=(v if py is None else py)*h
        ix,iy=np.floor(x).astype(int),np.floor(y).astype(int)
        fx=x-ix;fy=y-iy
        fx*=fx*(3-2*fx);fy*=fy*(3-2*fy)
        z=r.normal(0,1,(h,w))
        def q(a,b):return z[(iy+b)%h,(ix+a)%w]
        return ((1-fx)*q(0,0)+fx*q(1,0))*(1-fy)+((1-fx)*q(0,1)+fx*q(1,1))*fy
    def cracks(w,h):
        x=(u+.013*noise(15,12)+.003*noise(62,61))*w
        y=(v+.018*noise(10,17)+.003*noise(51,47))*h
        ix=np.floor(x).astype(int);iy=np.floor(y).astype(int)
        p,q=r.random((2,h,w))
        first=np.full(x.shape,50.);second=first.copy()
        for i in (-1,0,1):
            for j in (-1,0,1):
                a,b=ix+i,iy+j
                d=np.square(x-a-p[b%h,a%w])+np.square(y-b-q[b%h,a%w])
                second=np.minimum(second,np.maximum(first,d))
                first=np.minimum(d,first)
        return np.exp(-10*(np.sqrt(second)-np.sqrt(first)))
    pores=r.normal(size=(size,size))
    low=.51*noise(4,5)+.34*noise(8,9)+.26*noise(16,15)+.21*noise(32,36)
    mid=.63*noise(56,54)+.44*noise(94,92)+.32*noise(170,156)
    if kind in ('hide','pinna'):
        ridges=cracks(22,34)*.68+cracks(47,59)*.32
        bands=np.float64(noise(4,26,u,v+.031*noise(4,6))<-.85)
        rough=.094*low+.079*mid+.043*pores-.438*ridges-.073*bands
        relief=.095*low+.081*mid+.026*pores-.475*ridges-.053*bands
        strength=1.12 if kind=='pinna' else 2.41
    elif kind in ('wood','mask'):
        w=u+noise(6,5)*.014+noise(27,13)*.002+.005*low
        streak=noise(142,7,w,v)
        waves=np.sin(TAU*(44*w+.8*noise(8,3)+.12*noise(100,6)))
        marks=np.maximum(0,-noise(95,5,w,v)-.9)
        cross=np.maximum(0,noise(11,163)-1.6)
        grain_tear=np.maximum(0,noise(41,11,w,v)-1.46)
        rough=.146*low+.11*streak+.062*waves+.094*mid+.056*pores-.341*marks+.239*cross-.295*grain_tear
        relief=.122*streak+.046*waves-.228*marks-.218*cross+.026*pores-.286*grain_tear
        strength=1.68
    elif kind=='iron':
        nicks=np.maximum(0,noise(8,103)-1.3)
        pits=np.maximum(0,-noise(79,82)-1.09)
        rough=.224*low+.132*mid+.041*pores+.162*nicks-.291*pits
        relief=.136*low+.084*mid+.022*pores-.18*nicks-.149*pits
        strength=2.12
    elif kind=='ivory':
        striae=noise(107,5,u+.01*low,v)
        wear=np.maximum(0,noise(11,66,u,v+.025*low)-1.05)
        rough=.095*low+.075*mid+.069*striae+.035*pores-.141*wear
        relief=.068*striae-.104*wear+.024*pores
        strength=1.8
    else:
        scratches=np.maximum(0,noise(56,6,u-.47*v,v)-1.6)
        score=cracks(53,42)
        rough=.16*low+.111*mid+.042*pores-.162*score+.20*scratches
        relief=.075*mid+.036*pores-.11*score-.119*scratches
        strength=1.68
    tint=np.array(list(bytes.fromhex(color)))/255
    rgb=np.clip(tint*(1+rough[:,:,None]) + np.expand_dims(low,-1)*[.017,.005,-.006],.02,.965)
    vec=np.stack([(np.roll(relief,1,i)-np.roll(relief,-1,i))*strength for i in (1,0)]+[np.ones_like(relief)],-1)
    vec/=np.linalg.norm(vec,axis=-1,keepdims=True)
    def embed(name,data,bump=False):
        img=bpy.data.images.new(name,width=size,height=size,alpha=False,float_buffer=False)
        if bump:img.colorspace_settings.name='Non-Color'
        img.pixels.foreach_set(np.dstack((data,np.ones_like(u))).astype(np.float32).ravel())
        img.update()
        img.pack()
        return img
    return embed(kind+' pigment',rgb),embed(kind+' relief',vec*.5+.5,True)

def surface(obj,name):
    color,rough,metal=palette[name]
    mat=bpy.data.materials.new(name.capitalize())
    mat.use_nodes=True
    mat.use_backface_culling=True
    mat.diffuse_color=(*linear(color),1)
    obj.data.materials.append(mat)
    tree=mat.node_tree; shader=tree.nodes.get("Principled BSDF")
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Base Color'].default_value=(*linear(color),1)
    if name=='shine':
        shader.inputs['Emission Color'].default_value=(1,.87,.65,1)
        shader.inputs['Emission Strength'].default_value=.68
    if name=='black':shader.inputs['Specular IOR Level'].default_value=.08
    if name=='amber':
        shader.inputs['Emission Color'].default_value=(.43,.122,.019,1)
        shader.inputs['Emission Strength'].default_value=.39
    # Preserve the existing grain even when a new mesh is inserted.
    seeds={'ivory':349,'hide':350,'wood':352,'iron':354,'leather':355,'mask':358,'pinna':359}
    if name not in seeds:return
    rgb,normal=weave(name,color,seeds[name])
    diffuse=tree.nodes.new('ShaderNodeTexImage');diffuse.image=rgb
    vertex=tree.nodes.new('ShaderNodeVertexColor');vertex.layer_name='Wear'
    mix=tree.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
    tree.links.new(diffuse.outputs['Color'],mix.inputs[1])
    tree.links.new(vertex.outputs['Color'],mix.inputs[2])
    tree.links.new(mix.outputs[0],shader.inputs['Base Color'])
    norm=tree.nodes.new('ShaderNodeTexImage');norm.image=normal
    bump=tree.nodes.new('ShaderNodeNormalMap')
    tree.links.new(norm.outputs['Color'],bump.inputs['Color'])
    tree.links.new(bump.outputs['Normal'],shader.inputs['Normal'])

def sculpture(obj,name):
    mesh=obj.data
    colors=parts[name][3]
    if name not in ('hide','iron','ivory','mask'):return
    normals=[v.normal.copy() for v in mesh.vertices]
    for i,v in enumerate(mesh.vertices):
        x,y,z=v.co
        x=abs(x);y=-y;n=normals[i]
        h=0;shade=1
        var=sin(39*x+12*y)*.55+sin(47*y+28*z)*.45
        def fold(q,width):
            return exp(-(q/width)**2)
        if name=='hide':
            if .71<x<1.562 and 2.87<z<3.39:
                w=ramp((x-.71)/.187)*ramp((1.562-x)/.204)
                q=z-3.051-.47*(x-1.087)**2-.018*y+.006*var
                h+=w*(.012*fold(q-.066,.067)-.017*fold(q,.03))
                shade-=w*(.314*fold(q,.053)+.066*fold(q-.065,.032))
            if x>1.09 and z>2.53:
                flex=(x-1.464)*.64-(z-2.837)*.784+.044*y+.013*var
                h+=.012*fold(flex+.049,.048)-.018*fold(flex,.032)
                shade-=.234*fold(flex,.041)
            if x<.788 and z<1.495:
                flex=z-.374-y*.291+.047*sin(x*15)+.009*var
                for k in (0,.057,.126):
                    h+=.008*fold(flex-k-.021,.025)-.012*fold(flex-k,.016)
                    shade-=.17*fold(flex-k,.024)
                flex=z-1.053-.043*sin(x*10)-.102*y+.011*var
                for k in (-.053,.025,.084):
                    h+=.012*fold(flex-k-.041,.036)-.015*fold(flex-k,.023)
                    shade-=.16*fold(flex-k,.03)
            # Taper the two long back muscles down into the pelvis.
            if x<.71 and 1.97<z<3.22 and y<-.343:
                side=min(1,(-y-.343)/.19)*fold(z-2.415,.397)
                fan=x-.092-.252*(z-2.011)
                h+=side*(.011*fold(fan,.102)-.012*fold(x,.061))
                shade+=side*(.221*fold(fan,.114)-.416*fold(x,.057)-.306*fold(fan-.159,.059))
            if x<.824 and 2.05<z<3.2 and y>-.37:
                flex=z-2.29-.391*(x-.3)+.096*y+.012*var
                for k in (0,.116,.214):
                    h+=.012*fold(flex-k-.06,.044)-.011*fold(flex-k,.028)
                    shade-=.135*fold(flex-k,.035)
            if x>1.51 and z<2.19:
                # Wrist folds stop at the base of the thumb. Cut the nail beds
                # into the fused hand to protect the nail border at lower LODs.
                cuff=fold(y-.15,.22)*fold(z-2.067,.141)
                flex=z-2.021-.222*(y-.201)+.013*var
                for k in (0,.057):
                    h+=cuff*(.005*fold(flex-k-.018,.018)-.009*fold(flex-k,.016))
                    shade-=.269*cuff*fold(flex-k,.019)
                for fy,fz in ((.555,1.696),(.371,1.565),(.207,1.5),(.618,1.98)):
                    force=fold(y-fy,.096)*fold(z-fz,.116)
                    q=(z-fz)-.838*(y-fy)+.009*var
                    for k in (-.036,.019):
                        h+=force*(.004*fold(q-k-.018,.021)-.006*fold(q-k,.013))
                        shade-=.291*force*fold(q-k,.021)
                direct=V((x,y,z))
                for tip,dorsal_axis,normal,side,scale in nail_beds:
                    rel=(direct-tip)/scale
                    dist=rel.dot(dorsal_axis)
                    lateral=rel.dot(side)
                    level=rel.dot(normal)
                    if not (-.145<dist<.052 and -.03<level and abs(lateral)<.083): continue
                    reach=ramp((dist+.14)/.069)*ramp((level+.03)/.054)*ramp((.087-abs(lateral))/.042)
                    h-=.014*reach
                    shade*=1-.362*reach
            if not (y>1 and z>3.1):
                h+=.0036*var
        elif name=='mask' and .797<y<1.57:
            # Two hairline fractures running down one side of the carved mask.
            flex=(y-1.012)-.33*(3.53-z)+.014*var
            if z<3.544 and x>.262:
                shade-=.57*fold(flex,.013)
                h-=.006*fold(flex,.013)
            if z>3.653:
                flex=x-.093-.123*(y-1.02)+.008*var
                shade-=.41*fold(flex,.01)
                h-=.008*fold(flex,.012)
        elif name=='iron':
            h+=.0023*var
            shade+=.22*var
        elif name=='ivory':
            if z>3.48:
                shade*=.65+.35*max(0,min(1,(z-3.546)*3.2))
                shade+=.103*var
            elif z<.28:
                shade*=.71+.324*min(1,z*13)
        v.co+=n*h
        colors[i]*=max(.22,shade)
    mesh.update()

def patina(obj,tree,name):
    # Bake short-range occlusion separately from lighting to retain weight in a
    # real-time renderer. Sample the same hemisphere for coincident edge points.
    mesh=obj.data
    _,_,grain,tints=parts[name]
    area=mesh.color_attributes.new(name='Wear',type='BYTE_COLOR',domain='POINT')
    mesh.color_attributes.active_color=area
    samples=26
    directions=[V((cos(i*2.4)*sqrt(1-q*q),sin(i*2.4)*sqrt(1-q*q),q)) for i in range(samples) for q in [(i+.5)/samples]]
    data=[]
    for i,v in enumerate(mesh.vertices):
        n=v.normal
        x,y,z=v.co
        y=-y
        t=tints[i]
        if name in ('hide','pinna','wood','iron','mask','leather','ivory'):
            normal=n.normalized()
            a,b=normalize(normal,Z)
            start=v.co+normal*.008
            ao=0.
            for d in directions:
                hit=tree.ray_cast(start,a*d.x+b*d.y+normal*d.z,.261)[3]
                if hit is not None:ao+=(1-hit/.261)*d.z
            t*=max(.137,1.01-ao*2.16/samples)
        var=sin(7*x+11*z)*.047+sin(23*z+27*y+13*x)*.021
        t*=.967+var
        red=green=blue=t
        if name=='pinna':
            lining=ramp((.967-tints[i])/.603)
            green*=1-.213*lining
            blue*=1-.201*lining
        if name=='hide':
            # Dark hocks, a pale muzzle and patches of moss over the trapezius.
            if z<1.2 or (abs(x)>1.6 and z<2.13):
                amount=min(1,max(0,(1.24-z)*3)) if z<1.2 else .62
                red*=1-.217*amount;green*=1-.284*amount;blue*=1-.316*amount
            high=z+.267*n.z+.098*sin(36*x+7*y)+.06*cos(37*y+23*x)+.05*sin(58*z+22*y)
            moss=max(0,min(1,(high-3.78)*3.3))*max(0,min(1,(.82-y)*6))
            mantle=exp(-((abs(x)-.899)/.467)**2-((z-3.592)/.41)**2)
            moss=max(moss,.817*mantle*ramp((high-3.09)/.51)*ramp((.82-y)/.373))
            # A worn grey crest and short green patches follow the high
            # planes. Leave the ear socket and the compressed folds bare.
            if z>3.76 and abs(x)<.8:
                crest=ramp((z-3.76)/.32)*ramp((.8-abs(x))/.24)
                speckle=.5+.19*sin(19*y+8*x)+.14*cos(41*x+28*y)+.11*sin(56*y-19*x)
                moss*=1-crest*(.083+.378*speckle+.217*ramp((y-.32)/.29))
                moss*=1-.946*exp(-((abs(x)-.347)/.154)**2-((y-.739)/.159)**2)
            red*=1-.596*moss;green*=1-.132*moss;blue*=1-.568*moss
            if y>1.00:
                red*=1.0+.25*(y-1);blue*=1-.17*(y-1)
        data.extend((red,green,blue,1))
    area.data.foreach_set('color',np.array(data,dtype=np.float32))
    uv=mesh.uv_layers.new(name='Grain')
    repeats={'hide':1.26,'pinna':2.18,'mask':1.03,'ivory':2.34,'leather':2.12,'wood':1.18,'iron':1.98}.get(name,1)
    coords=np.empty((len(mesh.loops),2),np.float32)
    for face in mesh.polygons:
        vi=face.vertices[0]
        gx,gy,gz=grain[vi]
        up=V((gx,-gy,gz)).normalized()
        if not up.length_squared:up=Z
        right,normal=normalize(up,X)
        candidates=(right,normal,up)
        dim=max(range(3),key=lambda k:abs(face.normal.dot(candidates[k])))
        a,b=[candidates[j] for j in range(3) if j!=dim]
        if name in ('wood','iron','leather'):
            face.use_smooth=False
        else:face.use_smooth=True
        for li in face.loop_indices:
            p=mesh.vertices[mesh.loops[li].vertex_index].co
            coords[li]=(p.dot(a)*repeats,p.dot(b)*repeats)
    uv.data.foreach_set('uv',coords.ravel())
    mesh.update()

def grain_noise(x,y,z,seed):
    """Trilinear value noise in object coordinates. No UV boundaries on the sculpt."""
    rng=np.random.default_rng(seed)
    grid=rng.standard_normal((64,64,64)).astype(np.float32)
    a,b,c=(np.floor(t).astype(np.int32) for t in (x,y,z))
    def weight(q):
        return q*q*(3-2*q)
    u,v,w=(weight(t-f) for t,f in ((x,a),(y,b),(z,c)))
    def slice_at(k):
        def row(j):
            p=grid[(c+k)%64,(b+j)%64,a%64]
            return p+u*(grid[(c+k)%64,(b+j)%64,(a+1)%64]-p)
        return row(0)*(1-v)+row(1)*v
    return slice_at(0)*(1-w)+slice_at(1)*w

def etch(source,kind):
    """Relief cut into the dense skin before projecting to the game mesh."""
    mesh=source.data
    n=len(mesh.vertices)
    xyz=np.empty((n,3),np.float32)
    normals=np.empty_like(xyz)
    rgba=np.empty((n,4),np.float32)
    mesh.vertices.foreach_get('co',xyz.ravel())
    mesh.vertices.foreach_get('normal',normals.ravel())
    wear=mesh.color_attributes['Wear']
    wear.data.foreach_get('color',rgba.ravel())
    for first in range(0,n,120000):
        block=slice(first,min(first+120000,n))
        raw,back,z=xyz[block].T
        y=-back
        x=np.abs(raw)
        cell=grain_noise(raw*17,y*14,z*13,103)
        fleck=grain_noise(raw*54,y*59,z*53,97)
        coarse=grain_noise(raw*6,y*7,z*6,58)
        warp=.0041*cell+.0013*fleck+.005*coarse
        weather=grain_noise(raw*51,y*48,(z+warp)*67,19)
        pocket=np.clip(-weather-.38,0,1.22)
        ridge=grain_noise(raw*14-4*warp,y*16+9*warp,z*19+15*warp,101)
        height=.0017*cell+.00115*fleck+.00146*coarse-.0018*pocket
        density=1+.065*cell+.037*coarse-.16*pocket
        def gaussian(x,w):
            return np.exp(-np.square(x/w))
        def groove(q,w,depth,weight,age=.341):
            # Narrow cut with a lip of displaced tissue on one side of the fold.
            h=gaussian(q,w)
            shoulder=gaussian(q-1.56*w,w*1.75)
            height[:]+=weight*depth*(.54*shoulder-h)
            density[:]*=1+weight*age*(.39*shoulder-h)
        if kind=='mask':
            # Horn sockets follow the rake of each front-facing horn, including
            # the small third horn on the brow. These are genuine scored ridges.
            for cx,cy0,cz0,rad,ht,_ in horns:
                radius=rad
                rise=z-cz0+.515*(y-cy0)
                oval=np.sqrt(((raw-cx)*.976)**2+((y-cy0)*1.091-.33*rise)**2)
                band=gaussian(rise-.017,.087)
                groove(oval-radius*.927+.37*warp,.0123,.011,band,.81)
                groove(oval-radius*1.134+.54*warp,.0065,.006,band,.58)
                groove(oval-radius*1.331+.73*warp,.0047,.0035,band*.81)
            # Orbital lower bags and lines that fan out towards the ears.
            ex,ey,ez=anchor_eye
            eye=np.sqrt(((y-ey)*1.116)**2+((z-ez+.435*(y-ey))*1.372)**2)
            for i in range(3):
                groove(eye-.084-i*.024+.55*warp,.0065,.0057,
                       gaussian(x-ex,.081)*gaussian(z-ez+.054,.106),.51)
                groove(z-ez+.024+i*.022+(y-ey+.068)*(.92-i*.329)+warp*.59,.0049,.0042,
                       gaussian(y-ey+.101,.058)*gaussian(x-ex-.026,.057),.44)
            # The ridge of the nose leads to two sets of forehead creases.
            for i in range(3):
                groove(x-.185+.139*(y-1.184)-i*.028+warp*.88,.0071,.0069,
                       gaussian(y-1.136,.21)*gaussian(z-3.752+.783*(y-1.133),.151),.47)
            # Compressed muzzle and the leathery lips.
            nx,ny,nz=anchor_nose
            snout=np.sqrt(((y-ny)*1.26)**2+((z-nz)*1.07)**2)
            for i in range(3):
                groove(snout-.085-.019*i+.48*warp,.0054,.0059,
                       gaussian(x-nx,.072)*gaussian(z-nz-.036,.094),.46)
            for i in range(3):
                groove(z-3.236-i*.036+.414*(y-1.211)+warp,.0074,.0072,
                       gaussian(y-1.216,.161)*gaussian(x-.263,.069),.49)
                groove(z-3.382+.27*x-i*.032+.56*warp,.0049,.0053,
                       gaussian(y-ny-.025,.048)*gaussian(x,.078),.43)
            # Cross-drawn healed cuts on the left cheek.
            for i in (0,1):
                scar=gaussian(raw+.332,.061)*gaussian(z-3.411,.092)
                groove(y-.963-i*.035+.235*(z-3.396)+warp*.56,.0054,.0068,scar,.57)
        else:
            # Compression at the elbow, fingers, hocks and bent knee.
            groove(np.abs(ridge)-.057,.15,.0019,.62,.21)
            # Chevrons fan out from the cervical ridge toward the shoulder
            # blades. Short transverse folds compress behind the ear roots.
            crest=gaussian(z-4.174,.272)*gaussian(y-.02,.381)
            sweep=x-.254+.391*y+warp*1.24
            groove(sweep+.134,.024,.009,crest*gaussian(y+.064,.24),.43)
            groove(sweep-.157,.021,.011,crest,.42)
            groove(x+.8*warp,.024,.009,crest*gaussian(y+.199,.134),.42)
            for j in (-1,0,1):
                groove(y-.34+.361*x*x-.045*j+1.54*warp,.011,.007,
                       gaussian(x,.388)*gaussian(z-4.076,.169),.391)
                groove(z-3.932-.036*j+.264*(y-.674)-.141*(x-.328)+warp,.008,.0054,
                       gaussian(x-.353,.121)*gaussian(y-.693,.14),.418)
            # Fine, irregular folds where the heavy shoulder skin rolls
            # over the arm. The short upper folds flow towards the neck.
            sleeve=z-3.051-.47*(x-1.087)**2-.018*y
            shoulder=gaussian(x-1.096,.337)
            for j in (-1,0,1,2):
                groove(sleeve-j*.032+1.18*warp,.007,.006,shoulder,.39)
            for j in (0,1,2):
                groove(z-3.314-.54*(x-.75)-.088*j+1.76*warp,.011,.01,
                       gaussian(x-.853,.174)*gaussian(y-.563,.121),.38)
            for i in (-1,0,1):
                groove(z-1.062-i*.059-.044*np.sin(12*x)-.102*y+warp,.011,.011,
                       gaussian(x-.536,.24),.51)
                groove(z-.478-i*.046-.19*y+.032*np.sin(x*15)+warp,.009,.008,
                       gaussian(x-.596,.26),.43)
                groove(z-2.863-i*.052-.6*(x-1.412)+.19*y+warp,.012,.009,
                       gaussian(x-1.384,.193)*gaussian(y-.22,.25),.52)
                # Two shallow furrows aft of each distal joint and raised tendons.
                for fy,fz in ((.555,1.696),(.371,1.565),(.207,1.5),(.618,1.98)):
                    pressure=gaussian(x-1.801,.16)*gaussian(y-fy,.109)*gaussian(z-fz,.121)
                    groove((z-fz)-.795*(y-fy)+i*.037+.54*warp,.008,.0065,pressure,.52)
                groove(z-2.076+i*.034-.187*(y-.206)+warp,.009,.0066,
                       gaussian(x-1.811,.162)*gaussian(y-.178,.232),.421)
                # Shallow extensor channels fanning toward the dorsal spurs.
                tendon=(y-.177)-(2.182-z)*i*.631+.009*cell
                groove(tendon,.013,.0051,gaussian(z-1.982,.119)*gaussian(x-1.941,.092),.318)
                palm=z-1.866-.153*y-.47*(x-1.724)+warp
                groove(palm+i*.037,.01,.0065,gaussian(x-1.696,.079)*gaussian(y-.211,.169),.437)
                groove(z-3.212+i*.076+.59*(y-.364)-.68*(x-.664)+warp,.011,.013,
                       gaussian(x-.825,.181)*gaussian(y-.361,.168),.5)
            # Paired lumbar folds angle inwards above the belt.
            lumbar=gaussian(z-2.431,.328)*gaussian(y+.693,.175)
            groove(x+.002+warp*.58,.024,.008,lumbar,.49)
            groove(x-.248-.289*(z-2.13)+warp,.017,.0068,lumbar,.39)
            # Short folds under the pelvic arch turn up towards the outer
            # thigh and fade before the flank, following the change of load.
            haunch=gaussian(x-.381,.23)*gaussian(y+.528,.212)
            curve=z-1.455-.32*(x-.21)-.38*(x-.406)**2+1.22*warp
            groove(curve,.015,.008,haunch,.42)
            groove(curve+.052+.015*coarse,.009,.005,haunch,.29)
            groin=gaussian(x-.26,.122)*gaussian(y-.215,.22)
            groove(z-1.557+.76*(x-.279)+warp,.011,.006,groin,.34)
            # Folds over the latissimus and thin vertical striae on the thighs.
            for i in (-1,0,1,2):
                groove(z-2.643+i*.078-.32*x+.13*y+warp,.014,.0098,
                       gaussian(x-.562,.188)*gaussian(y+.134,.324),.44)
                groove(x-.604+i*.059+.26*(z-1.36)+warp,.011,.0057,
                       gaussian(z-1.338,.134)*gaussian(y-.306,.179),.34)
        xyz[block]+=normals[block]*np.clip(height,-.014,.0095)[:,None]
        rgba[block,:3]*=np.clip(density,.123,1.456)[:,None]
    mesh.vertices.foreach_set('co',xyz.ravel())
    wear.data.foreach_set('color',rgba.ravel())
    mesh.update()

def activate(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj

def sculpt_and_project(objects):
    """Subdivide the original sculpt, cut wrinkles and project to reduced display meshes."""
    sources={}
    target_faces={'hide':31600,'mask':11240}
    scene.render.engine='CYCLES'
    scene.cycles.samples=1
    scene.cycles.use_denoising=False
    for name in target_faces:
        base=objects[name]
        dense=base.copy()
        dense.data=base.data.copy()
        dense.name=name+' | master'
        scene.collection.objects.link(dense)
        sources[name]=dense
        activate(dense)
        mod=dense.modifiers.new('Sculpt resolution','SUBSURF')
        mod.levels=mod.render_levels=2
        mod.subdivision_type='CATMULL_CLARK'
        bpy.ops.object.modifier_apply(modifier=mod.name)
        etch(dense,name)
        print(name,'sculpt triangles',len(dense.data.loop_triangles),flush=True)
        base.hide_render=True
        base.hide_set(True)
    print('Full resolution visible triangles',sum(len(o.data.loop_triangles) for o in scene.objects if not o.hide_render),flush=True)
    if args.source:
        args.source.parent.mkdir(parents=True,exist_ok=True)
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(filepath=str(args.source),compress=True,copy=True)
    for name,source in sources.items():
        low=objects[name]
        low.hide_render=False
        low.hide_set(False)
        activate(low)
        dec=low.modifiers.new('Contour reduction','DECIMATE')
        dec.ratio=target_faces[name]/len(low.data.loop_triangles)
        dec.use_collapse_triangulate=True
        bpy.ops.object.modifier_apply(modifier=dec.name)
        # Unlike the source's tiled pore pattern the receiver needs unique texels.
        while low.data.uv_layers:
            low.data.uv_layers.remove(low.data.uv_layers[0])
        low.data.uv_layers.new(name='Projected')
        while low.data.color_attributes:
            low.data.color_attributes.remove(low.data.color_attributes[0])
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=radians(60),island_margin=.006,margin_method='ADD',scale_to_bounds=True)
        bpy.ops.object.mode_set(mode='OBJECT')
        mat=low.data.materials[0].copy()
        low.data.materials[0]=mat
        mat.name='Rhino '+name+' | projected'
        nodes=mat.node_tree.nodes
        links=mat.node_tree.links
        shader=nodes.get('Principled BSDF')
        for node in list(nodes):
            if node.type not in ('BSDF_PRINCIPLED','OUTPUT_MATERIAL'):
                nodes.remove(node)
        activate(low)
        source.select_set(True)
        source_tree=source.data.materials[0].node_tree
        caster=source_tree.nodes.get('Principled BSDF')
        col=caster.inputs['Base Color']
        source_tree.links.new(col.links[0].from_socket,caster.inputs['Emission Color'])
        caster.inputs['Emission Strength'].default_value=1
        resolution=2048 if name=='hide' else 1024
        for mode in ('NORMAL','EMIT'):
            role='normal' if mode=='NORMAL' else 'albedo'
            print('Project',name,role,resolution,len(low.data.loop_triangles),'triangles',flush=True)
            img=bpy.data.images.new(name+' | '+role,width=resolution,height=resolution,alpha=False,float_buffer=False)
            target=nodes.new('ShaderNodeTexImage')
            target.image=img
            if mode=='NORMAL':
                img.colorspace_settings.name='Non-Color'
            nodes.active=target
            target.select=True
            distance=.026 if name=='hide' else .016
            bpy.ops.object.bake(type=mode,normal_space='TANGENT',use_selected_to_active=True,
                                cage_extrusion=distance,max_ray_distance=distance*2.09,
                                margin=5,margin_type='EXTEND',use_clear=True)
            if args.source:
                folder=args.source.parent/'maps'
                folder.mkdir(exist_ok=True)
                img.filepath_raw=str(folder/(name+'-'+role+'.png'))
                img.file_format='PNG'
                img.save()
            img.pack()
            if mode=='NORMAL':
                bump=nodes.new('ShaderNodeNormalMap')
                links.new(target.outputs['Color'],bump.inputs['Color'])
                links.new(bump.outputs['Normal'],shader.inputs['Normal'])
            else:
                links.new(target.outputs['Color'],shader.inputs['Base Color'])
        bpy.data.objects.remove(source,do_unlink=True)


def finish():
    print('Preparing relief and vertex shading',flush=True)
    points=[];faces=[];objects={}
    for name,(pts,polys,_,_) in parts.items():
        obj=mesh_data(name,pts,polys)
        if name=='hide':
            # Soften the compressed deltoid locally after fitting the armour.
            group=obj.vertex_groups.new(name='Deltoids')
            group.add([v.index for v in obj.data.vertices if .749<abs(v.co.x)<1.18 and 3.12<v.co.z<3.85],1,'REPLACE')
            activate(obj)
            smooth=obj.modifiers.new('Smooth muscle transition','SMOOTH')
            smooth.vertex_group=group.name
            smooth.iterations=4
            smooth.factor=.65
            bpy.ops.object.modifier_apply(modifier=smooth.name)
            obj.vertex_groups.clear()
        sculpture(obj,name)
        objects[name]=obj
        idx=len(points)
        faces.extend([[idx+j for j in p.vertices] for p in obj.data.polygons])
        points.extend([p.co[:] for p in obj.data.vertices])
    tree=BVHTree.FromPolygons(points,faces)
    for name,obj in objects.items():
        print(name,len(obj.data.vertices),flush=True)
        patina(obj,tree,name)
        surface(obj,name)
    if not args.quick:sculpt_and_project(objects)
    print('Display triangles',sum(len(o.data.loop_triangles) for o in scene.objects),flush=True)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(args.output),export_format='GLB',export_animations=False,
         export_cameras=False,export_lights=False,export_skins=False,export_yup=True,
         export_image_format='JPEG',export_jpeg_quality=90,export_vertex_color='ACTIVE')
    print('Wrote',args.output,flush=True)
    if args.roundtrip and args.preview:
        bpy.ops.object.select_all(action='SELECT')
        bpy.ops.object.delete()
        bpy.ops.import_scene.gltf(filepath=str(args.output))
    proofs()

if not args.draft:
    finish()
