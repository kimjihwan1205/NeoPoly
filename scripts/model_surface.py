"""Portable glTF materials. Bake contact shadows into vertex colours, then
author seamless albedo and tangent normal maps for the different surfaces.
The same maps render in Cycles and in the NeoPoly WebGL gallery.
"""
treatments = {
    'skin':('complexion',35), 'lip':('complexion',17),
    'boot':('hide',64), 'leather':('hide',46), 'strap':('hide',51),
    'darkLeather':('hide',42), 'jerkin':('twill',64), 'quiver':('hide',62),
    'leggings':('nappa',61), 'collar':('nappa',38),
    'iron':('forged',50), 'steel':('forged',42), 'gold':('forged',28),
    'bronze':('forged',30), 'wrap':('linen',52), 'bow':('briar',46),
    'hair':('silk',28), 'lightHair':('silk',28), 'darkHair':('silk',28),
    'honey':('silk',28), 'fletch':('silk',14),
}
treatments.update(treatment_overrides)
uv_mappers={}
# A separate portrait material can use the same occlusion model as skin.
skin_materials={'skin'}
# Optional material module may define custom_maps(kind, seed) for a model.
material_module=model_dir/'materials.py'
if material_module.exists():
    exec(compile(material_module.read_text(),str(material_module),'exec'),globals())

def neutral(kind):
    return {'complexion':.871,'forged':.841,'silk':.831}.get(kind,.78)

def make_maps(kind,seed):
    size=512 if kind in ('hide','twill','silk','complexion') else 384
    rng=np.random.default_rng(245+seed)
    v,u=np.indices((size,size))/size
    def noise(w,h,x=u,y=v):
        x=x*w;y=y*h
        i=np.floor(x).astype(int);j=np.floor(y).astype(int)
        a=x-i;b=y-j
        a=a*a*(3-2*a);b=b*b*(3-2*b)
        grid=rng.normal(size=(h,w))
        def get(d,e):return grid[(j+e)%h,(i+d)%w]
        return (get(0,0)*(1-a)+get(1,0)*a)*(1-b)+(get(0,1)*(1-a)+get(1,1)*a)*b
    def pebble(w,h):
        x=(u+.013*noise(12,9)+.003*noise(36,39))*w
        y=(v+.009*noise(11,16)+.004*noise(40,57))*h
        i=np.floor(x).astype(int);j=np.floor(y).astype(int)
        p,q=rng.random((2,h,w))
        a=np.ones_like(u)*10;b=a.copy()
        for dx in (-1,0,1):
            for dy in (-1,0,1):
                k,l=i+dx,j+dy
                d=(x-k-p[l%h,k%w])**2+(y-l-q[l%h,k%w])**2
                b=np.minimum(b,np.maximum(a,d));a=np.minimum(a,d)
        return np.exp(-8*(np.sqrt(b)-np.sqrt(a)))
    low=.55*noise(4,5)+.42*noise(8,10)+.19*noise(22,19)
    mid=.53*noise(38,41)+.41*noise(77,65)+.27*noise(137,135)
    fine=rng.normal(size=u.shape)
    hue=np.array([.016,.005,-.011])
    if kind=='complexion':
        dots=np.maximum(0,noise(94,92)-1.71)
        freckles=np.maximum(0,noise(33,37)-2.18)
        var=.029*low+.024*mid-.16*dots-.23*freckles+.012*fine
        height=.021*mid-.048*dots+.01*fine
        hue=np.array([.012,-.003,-.004])
    elif kind=='silk':
        # Fibres gather around the crown and follow the bends of the ponytail.
        x=u+.003*noise(12,4)+.001*noise(50,9)
        fibre=noise(177,6,x,v)
        bunch=noise(37,3,x,v)
        var=.185*fibre+.146*bunch+.046*low+.027*mid+.022*fine
        height=.138*fibre+.082*bunch+.012*fine
    elif kind=='forged':
        nick=np.maximum(0,noise(103,4,u+v,v)-1.29)
        pit=np.maximum(0,noise(98,86)-1.43)
        polish=noise(7,139)
        var=.094*low+.049*mid+.024*fine+.094*nick-.241*pit+.054*polish
        height=.152*low+.047*mid-.135*nick-.186*pit+.017*fine+.016*polish
    elif kind=='briar':
        x=u+.014*noise(9,3)+.003*noise(31,8)
        line=noise(109,6,x,v)
        ring=np.sin(TAU*(x*41+.47*noise(11,5)))
        bark=np.maximum(0,noise(37,7,x,v)-1.12)
        var=.137*low+.124*line+.045*ring+.073*mid+.024*fine-.29*bark
        height=.122*line+.054*ring-.228*bark+.045*mid+.022*fine
    elif kind in ('twill','linen'):
        # A slanted herringbone on the bodice. Coarser horizontal warp on wraps.
        x=u+.002*noise(15,6)
        y=v+.002*noise(6,14)
        if kind=='twill':
            zig=np.abs((x*8)%1-.5)
            warp=np.sin(TAU*(y*56+zig*4))
            weft=np.cos(TAU*(x*88-y*42))
        else:
            warp=np.sin(TAU*64*x)
            weft=np.sin(TAU*(y*74+.065*noise(4,4)))
        thread=.36*warp+.45*weft+.47*warp*weft
        var=.088*low+.076*mid+.137*thread+.043*fine
        height=.038*mid+.129*thread+.034*fine
    else:
        wear=pebble(36,48)*.64+pebble(63,69)*.36
        cuts=np.maximum(0,noise(109,6,u-v,v)-1.68)
        bump=.49 if kind=='nappa' else 1
        var=.079*low+.082*mid+.033*fine+bump*(-.226*wear+.133*cuts)
        height=bump*(.074*mid+.028*fine-.234*wear-.071*cuts)
    # Mid-grey modulation, compensated in the vertex pigment. Normalized
    # differences correspond to the slopes of the high resolution height field.
    rgb=np.clip(neutral(kind)*(1+var[...,None])+low[...,None]*hue,.18,1)
    slopes=[(np.roll(height,1,axis)-np.roll(height,-1,axis)) for axis in (1,0)]
    vec=np.stack([*slopes,np.ones_like(u)],-1)
    vec/=np.linalg.norm(vec,axis=-1,keepdims=True)
    def pack(label,data,normal=False):
        image=bpy.data.images.new(kind+' '+label,width=size,height=size,alpha=False)
        if normal:image.colorspace_settings.name='Non-Color'
        image.pixels.foreach_set(np.dstack((data,np.ones_like(u))).astype(np.float32).ravel())
        image.update();image.pack()
        return image
    return pack('grain',rgb),pack('normal',vec*.5+.5,True)

def assign_uv(mesh,name,repeat):
    if name in uv_mappers:
        uv_mappers[name](mesh)
        return
    coords=np.empty((len(mesh.loops),2),np.float32)
    strand=hair_uv.get(name)
    pts,_,grains,_=parts[name]
    for face in mesh.polygons:
        first=face.vertices[0]
        if strand and first in strand:
            # Split only along the longitudinal seam of each lock.
            row=[strand[i] for i in face.vertices]
            wrap=any(r[0]==0 for r in row) and any(r[0]==r[1]-1 for r in row)
            for li,(i,n,width,v,origin) in zip(face.loop_indices,row):
                if wrap and i==0 and len(row)==4:i=n
                coords[li]=((i*width/n+origin)/repeat,v/repeat)
        else:
            gx,gy,gz=grains[first]
            up=V((gx,-gy,gz)).normalized()
            if not up.length_squared:up=Z
            a,b=normalize(up,X)
            axes=(a,b,up)
            omit=max(range(3),key=lambda i:abs(face.normal.dot(axes[i])))
            right,along=[axis for i,axis in enumerate(axes) if i!=omit]
            for li in face.loop_indices:
                p=mesh.vertices[mesh.loops[li].vertex_index].co
                coords[li]=(p.dot(right)/(repeat*SCALE),p.dot(along)/(repeat*SCALE))
    layer=mesh.uv_layers.new(name='Grain')
    layer.data.foreach_set('uv',coords.ravel())
    mesh.update()

def texture(mat,images):
    tree=mat.node_tree
    shader=tree.nodes.get('Principled BSDF')
    attr=next(n for n in tree.nodes if n.type=='VERTEX_COLOR')
    attr.location=(-850,50)
    def add(tag,x,y):
        n=tree.nodes.new('ShaderNode'+tag)
        n.location=(x,y)
        return n
    albedo=add('TexImage',-877,389);albedo.image=images[0]
    mix=add('MixRGB',-487,228);mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
    tree.links.new(albedo.outputs['Color'],mix.inputs[1])
    tree.links.new(attr.outputs['Color'],mix.inputs[2])
    tree.links.new(mix.outputs[0],shader.inputs['Base Color'])
    relief=add('TexImage',-877,-245);relief.image=images[1]
    normal=add('NormalMap',-487,-233)
    tree.links.new(relief.outputs['Color'],normal.inputs['Color'])
    tree.links.new(normal.outputs['Normal'],shader.inputs['Normal'])

def contacts(mesh,name,bvh):
    layer=mesh.color_attributes['Pigment']
    rgba=np.ones((len(mesh.vertices),4),np.float32)
    layer.data.foreach_get('color',rgba.ravel())
    colors=rgba[:,:3]
    samples=22
    hemi=[V((cos(i*2.4)*sqrt(1-t*t),sin(i*2.4)*sqrt(1-t*t),t))
          for i in range(samples) for t in [(i+.5)/samples]]
    for i,v in enumerate(mesh.vertices):
        n=v.normal.normalized()
        x,y,z=v.co/SCALE
        a,b=normalize(n,Z)
        face=name in skin_materials and z>611
        radius=(4.3 if face else 12)*SCALE
        start=v.co+n*(.134 if face else .24)*SCALE
        occlusion=0.
        for d in hemi:
            hit=bvh.ray_cast(start,a*d.x+b*d.y+n*d.z,radius)[3]
            if hit is not None:occlusion+=(1-hit/radius)*d.z
        shade=max(.32 if face else .173,1-occlusion*(1.46 if face else 1.91)/samples)
        # Subtle, irregular shifts between tanned hides and polished edges.
        var=.036*sin(.29*x+.26*y+.18*z)+.028*sin(.76*y+.97*z+.57*x)
        if name in skin_materials:
            colors[i]*=[1+var*.17,.981+var*.35,.959+var*.39]
        else:shade*=1+var
        colors[i]*=shade
    # A constant glTF base factor is unnecessary when pigment carries the tint.
    # Protect bright metals from a grey cast at the limit of the vertex gamut.
    colors[:]=np.clip(colors/(neutral(treatments[name][0])**2.2),0,1)
    layer.data.foreach_set('color',rgba.ravel())

vertices=[];faces=[]
for obj in scene.objects:
    mesh=obj.data
    base=len(vertices)
    vertices.extend(v.co.copy() for v in mesh.vertices)
    faces.extend(tuple(base+i for i in tri.vertices) for tri in mesh.loop_triangles)
bvh=BVHTree.FromPolygons(vertices,faces,all_triangles=True)
textures={}
for name,(kind,repeat) in treatments.items():
    obj=scene.objects.get(name)
    if not obj:continue
    if kind not in textures:
        custom=globals().get('custom_maps')
        pair=custom(kind,len(textures)) if custom else None
        textures[kind]=pair or make_maps(kind,len(textures))
    mesh=obj.data
    assign_uv(mesh,name,repeat)
    contacts(mesh,name,bvh)
    texture(mesh.materials[0],textures[kind])
    print('Baked',name,flush=True)
