"""Anatomy in the local turnaround frame. All four limbs and both neck
curves share one skin, including the inner folds under the shoulders."""
exec((model_dir/'tools.py').read_text())
palette.update({
    'scales':('A6734D',.615,.018),'hoof':('5A4031',.435,.025),'horn':('866446',.512,.01),
    'crease':('5C3826',.711,0),'scute':('93603C',.568,.014),'sole':('684934',.734,0),
})
treatment_overrides.update({'scales':('saurian',113),'scute':('saurian',52),
                            'hoof':('briar',32),'horn':('briar',24),'sole':('hide',54)})

# Crown and underside landmarks, then lateral radius. Vary the slope of
# each section to let the throat turn up under the jaw without a pinch.
stations=[
    (88.5,518,88.8,525,4.55),(91.9,511.6,92.8,532.4,9.9),(98,504,99,534.6,12.2),
    (109,492,114,528,13.7),(121,478,129,526,16.2),(134,465,144,528,21.3),
    (146,456,152,527.5,23.8),(159,451,160,530.1,24.9),(170,454,166,535,23.7),
    (181,479,174,550,21.95),(191,494,185,568,21.95),(204,511,198,579,22.3),
    (216,524,213,586,22.3),(226,525,229,590,23.4),
    (241,518,243,592,28),(255,501,258,599,41),(271,480,273,609,54),
    (285,465,289,618,62),(303,450,306,621,67),(327,448,328,621,67),
    (354,447,354,617,65.8),(380,437,380,610,67.1),
    (406,423,407,604,68),(432,413,430,605,66.2),(457,411,456,605,63.8),
    (480,418,480,599,62.5),(505,419,505,584,58.7),(533,423,533,567,52.2),
    (555,428,555,552,47.3),(582,436,582,538,42.7),(606,441,606,530,39),
    (630,448,630,524,34.1),(658,453,658,517,29.3),(688,460,688,514,25.6),
    (717,466,717,514,22.2),(748,475,748,516,17.9),(779,488,779,520,13.5),
    (811,501,811,525,10.6),(837,513,837,531,8.1),(857,525,857,536,5),
    (870,536,870,540,2.6),(872,538,872,539,1)]
rows=[]
for u,t,w,l,r in catmull(stations,3):
    row=[]
    for j in range(52):
        a=TAU*j/52
        c,h=cos(a),sin(a)
        chest=g(u-343,106)
        face=g(u-142,30)
        f=.5+.5*sq(h,1-.09*face)
        y=u*(1-f)+w*f
        z=t*(1-f)+l*f
        x=r*sq(c,1-.117*face)*(1+.073*chest*h)
        x*=1-.073*g(y-150,18)*g(z-480,16)+.05*g(y-153,21)*g(z-510,9)
        x*=1+.056*g(y-220,30)*g(z-560,16)
        row.append((x,y,z))
    rows.append(row)
across(rows,'scales',Y)
exec((model_dir/'snout.py').read_text())
build_crest()

# Use horizontal sections on the thighs to hold their broad outside faces
# and the slight inward turn at the knees in the front and back elevations.
for s in (-1,1):
    def limb(data,n=26,power=1):
        loft('scales',[(x*s,u,v,r,h) for x,u,v,r,h in data],n,axis=Z,power=power,smooth=3)
    limb([(45,451,434,4,8),(49,454,450,16,33),(54,454,471,28,51),
          (56,448,498,34.4,60.5),(56.3,444,523,36,59),
          (57,440,547,34.2,54),(58,438,570,31.9,48.6),(59,440,591,29,40.5),
          (60,443,605,27.3,35.1),(61,448,618,25.9,31.7),(62,456,629,23.5,30.7),
          (64,468,643,19.6,26),(65.5,482,655,16.9,18.7),(66.5,490,665,14,12.2),
          (66.4,490,674,12.6,11),(66.3,490,687,10.5,9.6),(67.3,489,699,10.6,10.4),
          (69,487,708,12.1,12),(70,484,716,13.5,12.2),(70,483,723,12.8,12),
          (70,482,727,7.6,9)],36)
    # Slight relief of the quadriceps and trailing tendon.
    limb([(66,427,488,2,8),(67,419,521,17,28),(69,418,557,18,24),
          (67,420,589,14.8,20),(63,431,615,10,15),(65,451,627,4,5)])
    limb([(65,476,522,10,17),(65,473,543,14,18),
          (65,468,561,14.7,17.5),(63,462,586,12,14),(65,462,610,3,6)])
    # Low broad ball of the foot. The individual toes are formed afterwards.
    limb([(68,483,709,9,8),(70,481,716,15,14.6),(71,480,722,18,17.6),
          (71,480,726.4,17,16.9),(71,480,729,13.3,12.7)],24,.77)
    # Short forelimbs held off the ground, with a pronounced elbow flexure.
    limb([(48,300,474,6,9),(51,295,493,16,23),(54,289,511,20.6,30),
          (55,283,535,23.7,30.5),(57,280,554,24.5,29.5),(58,277,575,23,28.4),
          (60,279,593,21.4,27.7),(63,284,606,19.5,25.9),(66,293,617,17,22.7),
          (69,302,627,14.1,17),(71,306.5,635,12.6,12),(72,304,642,11,13),
          (72.2,297,651,9.5,13),(72,285,661,8.3,11.2),(72,277,669,7.5,7.1),
          (72,273.6,678,7.3,5.7),(72.4,274,685,7.8,5.3),(72,276,689,5.3,4)],30)
    limb([(49,292,493,5,6),(54,276,524,17,20),(61,270,561,19.3,19.6),
          (61,271,586,16,17),(61,277,603,9,11),(63,284,614,2,4)])

# Weld muscle masses into one sculpt. Keep subtle creases by smoothing
# before decimation, then carve folds across the resulting continuous surface.
pts,faces,_,_=parts.pop('scales')
mesh=bpy.data.meshes.new('Anatomy')
mesh.from_pydata(pts,[],faces)
bm=bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
bm.to_mesh(mesh);bm.free()
o=bpy.data.objects.new('Anatomy',mesh)
scene.collection.objects.link(o)
bpy.context.view_layer.objects.active=o
o.select_set(True)
o.data.remesh_voxel_size=1.84
bpy.ops.object.voxel_remesh()
mod=o.modifiers.new('Blend', 'SMOOTH')
mod.factor=.79;mod.iterations=18
bpy.ops.object.modifier_apply(modifier=mod.name)
mod=o.modifiers.new('Retain contours','DECIMATE')
mod.ratio=min(1,78000/(len(o.data.polygons)*2))
bpy.ops.object.modifier_apply(modifier=mod.name)
# Keep enough samples on the broad haunches for the broken pale stripes.
bm=bmesh.new()
bm.from_mesh(o.data)
for limit in (10,6.5):
    edges=[]
    for edge in bm.edges:
        if edge.calc_length()<limit:continue
        x,u,v=(edge.verts[0].co+edge.verts[1].co)*.5
        if (385<u<520 and 468<v<642 and abs(x)>53) or (160<u<316 and 512<v<590):
            edges.append(edge)
    bmesh.ops.subdivide_edges(bm,edges=edges,cuts=1,use_grid_fill=True)
bmesh.ops.smooth_vert(bm,verts=bm.verts[:],factor=.33,use_axis_x=True,use_axis_y=True,use_axis_z=True)
# Preserve the outline of the nostril, orbital fold and the closing edge
# of the bill without subdividing the haunches or the rest of the body.
for limit in (3.6,1.98,1.08):
    # Split non-planar transition faces before the next, finer pass.
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3 and f.calc_center_median().y<245])
    edges=[]
    for edge in bm.edges:
        x,u,v=(edge.verts[0].co+edge.verts[1].co)*.5
        if (u>198 and (v>465 or u>242)) or edge.calc_length()<limit:continue
        if limit>1.1 or (u<169 and 467<v<535):edges.append(edge)
    bmesh.ops.subdivide_edges(bm,edges=edges,cuts=1)
cheeks=[v for v in bm.verts if v.co.y<200 or (v.co.z<460 and v.co.y<240)]
for _ in range(6):
    bmesh.ops.smooth_vert(bm,verts=cheeks,factor=.56,use_axis_x=True,use_axis_y=True,use_axis_z=True)
bm.normal_update()
bm.to_mesh(o.data);bm.free()
o.data.update()
pts=[];colors=[]
for v in o.data.vertices:
    p=v.co.copy()
    x,y,z=p;w=abs(x)
    n=v.normal
    stripe=0
    grain=sin(.14*y+.073*z-.09*w)+.52*cos(.063*y-.147*z)+.24*sin(.64*y+.39*z+.37*w)
    marks=g(y-459,52)*ramp((w-45)/29)
    for i,base in enumerate((492,514,537,559,582)):
        a=z-base-2.9*sin(.068*y+.35*i)-.085*(y-460)-1.33*grain
        stripe+=g(a,7.1-.45*i)*marks*ramp((597-z)/30)*(1+.15*grain)
    throat=g(y-206,86)*ramp((z-510)/48)
    dorsal=g(y-395,200)*ramp((516-z)/58)
    along=g(y-127,38)*ramp((505-z)/27)
    light=ramp((z-551)/59)*ramp((172-abs(y-322))/75)*ramp((62-w)/35)
    light+=ramp((z-493)/32)*g(y-643,125)
    light+=ramp((z-517)/19)*g(y-136,42)
    under=.8*light+.54*throat*ramp(n.z)
    # Lower jaw and eye socket, the throat fan, flanks and ankle wrinkles.
    d=.174*grain+.093*sin(.51*y+.19*x+.24*z)
    face=y<200 or (y<241 and z<460)
    if face:d=facial_relief(y,z,w,d)
    d+=.56*g(y-188,28)*g(z-538,39)*sin(.53*y-.36*z+.05*w+.008*z*sin(.051*y))
    d+=.75*g(y-235,21)*g(z-549,39)*sin(.31*y+.18*w+.08*z)
    d+=1.12*g(y-302,41)*g(z-561,51)*sin(.32*y+.098*z+.09*w)
    d+=.41*g(y-444,52)*g(z-602,47)*sin(.34*z-.17*y+.09*w)
    d+=.48*(g(z-673,13)+g(z-702,7))*sin(.99*z-.17*y-.16*w)
    d+=.47*g(y-297,22)*g(z-635,15)*sin(.67*z+.51*y)
    # Rolling creases on the constrained skin. Several irregular arcs,
    # interrupted before they continue over the adjacent muscle group.
    for i in range(3):
        q=z-(620+6.5*i)-.53*(y-443)+.84*grain
        d-=1.11*g(q,2.16)*g(y-439,21)*ramp((w-60)/13)
        q=y-174-6.6*i+.61*(z-524)+.62*grain
        d-=.99*g(q,1.94)*g(z-536,21)
        q=z-668-5*i+.21*(y-490)+.53*grain
        d-=.55*g(q,1.26)*g(y-491,16)
        q=y-300-6.8*i-.22*(z-547)-.004*(z-547)**2+1.05*grain
        d-=.94*g(q,2.3)*g(z-563,44)*ramp((w-40)/25)
    d*=ramp((726-z)/20)*ramp((875-y)/46)
    p+=n*d
    if p.z>723:p.z=min(728.8,p.z+1.2)
    f=(.727+.046*grain-.23*dorsal-.235*along+.048*d)
    f-=.12*g(y-448,75)*g(z-544,64)*ramp((w-44)/28)
    f-=.18*ramp((z-655)/48)
    pts.append(p)
    color=(f+.81*stripe+.28*under,f+1.58*stripe+.58*under,f+2.25*stripe+.93*under)
    colors.append(facial_pigment(y,z,w,color) if face else color)
patch('scales',pts,[list(p.vertices) for p in o.data.polygons],Y)
parts['scales'][3][:]=colors
bpy.data.objects.remove(o,do_unlink=True)

# Raised knuckles, fleshy digital pads, and horny, lightly striated nails.
for s in (-1,1):
    for i in (-1,0,1):
        x=71.7+i*9.6
        u=459+abs(i)*3
        def toe(dx,y,z):return V((s*(x+i*dx),u+y,z))
        loft('scales',[(*toe(d,t,z),rx,rz) for t,z,d,rx,rz in
            [(21,718,0,5.4,5.7),(14,719,.3,7,7.3),(9,721,1,6.7,6.3),
             (5,722.5,2.4,6.3,5.9),(1,723.9,3.6,5.4,4.75),(-2,725,4.5,4,3.8)]],
             n=16,axis=-Y,smooth=2,tint=.72)
        loft('horn',[(*toe(d,t,z),rx,rz) for t,z,d,rx,rz in
            [(4,724.1,2.8,4.8,4.2),(.85,724.6,3.7,5,4.2),
             (-3,725.5,4.5,4.1,3.25),(-5.8,727,5.1,2.4,1.7),(-7,728,5.5,.55,.43)]],
             n=14,axis=-Y,smooth=2,tint=1.27)
        for t in (6.1,10.3):
            tube('scute',[toe(1.85, t+.39*cos(a),722)-Z*(5.85*sin(a))+X*(6.18*cos(a))
                 for a in [pi*j/9 for j in range(10)]],.65,5,tint=.87)
        x=72+6.5*i
        path=[(s*x,273+abs(i)*.8,678,2.2),(s*x,273.5,682,3.1),
              (s*(x+i),275,688-abs(i),3.1),(s*(x+1.45*i),278,692-abs(i)*1.3,2.63),
              (s*(x+1.9*i),282,693-abs(i)*1.3,2.22)]
        loft('scute',path,n=12,smooth=3,tint=.69)
        loft('hoof',[(s*(x+1.45*i),279,692-abs(i)*1.3,2.49),
             (s*(x+1.85*i),282.7,693-abs(i)*1.3,2.15),
             (s*(x+1.96*i),285,691-abs(i)*1.3,1.24),(s*(x+2*i),286.3,689-abs(i)*1.3,.27)],
             n=10,smooth=2)
