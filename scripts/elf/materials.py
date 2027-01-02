"""Seamless creased leather and chased silver for the archer.
Image data are packed in the editable Blender file as well as the GLB.
"""
for mat,amount in [('skin',.258),('portrait',.26),('yoke',.35),('cuirass',.38),('hair',.31),('honey',.32),
                  ('lightHair',.33),('welt',.28),('leggings',.32),('tooling',.29)]:
    surface=bpy.data.materials.get(mat)
    if surface:
        surface.node_tree.nodes.get('Principled BSDF').inputs['Specular IOR Level'].default_value=amount

# A single layer of dark gauze. The opacity is exported to the GLB;
# the high collar and front/back panels never overlap at the neck.
cloth=bpy.data.materials.get('yoke')
if cloth:
    cloth.surface_render_method='BLENDED'
    cloth.use_backface_culling=True
    cloth.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value=.741

exec((model_dir/'portrait_surface.py').read_text(),globals())

def custom_maps(kind,seed):
    if kind=='portrait':return portrait_maps()
    if kind not in ('morocco','chased','voile'):return None
    rng=np.random.default_rng(6801+seed)
    n=768
    v,u=np.indices((n,n))/n
    def noise(nx,ny,x=u,y=v):
        a,b=x*nx,y*ny
        i,j=np.floor(a).astype(int),np.floor(b).astype(int)
        a-=i;b-=j
        a=a*a*(3-2*a);b=b*b*(3-2*b)
        z=rng.normal(size=(ny,nx))
        return ((1-b)*((1-a)*z[j%ny,i%nx]+a*z[j%ny,(i+1)%nx])+
                 b*((1-a)*z[(j+1)%ny,i%nx]+a*z[(j+1)%ny,(i+1)%nx]))
    low=noise(8,8)*.61+.35*noise(4,5)
    medium=noise(35,42)*.62+.41*noise(75,78)
    fine=rng.normal(size=(n,n))
    if kind=='voile':
        # Very fine bias-cut yarns with a repeating over-under crossing.
        a,b=u+.0016*noise(14,15),v+.0011*noise(18,19)
        warp=np.cos(TAU*69*(a+b))
        weft=np.cos(TAU*69*(a-b))
        knot=np.cos(TAU*69*a)*np.cos(TAU*69*b)
        wear=.041*low+.053*medium+.147*(warp+weft)+.093*knot+.049*fine
        height=.064*(warp+weft)+.052*knot+.015*medium+.008*fine
        hue=[-.009,-.003,.009]
    elif kind=='morocco':
        # Furrows along the boundaries of irregular, stretched cells.
        px=(u+.011*noise(11,9)+.002*noise(52,44))*63
        py=(v+.013*noise(9,13)+.002*noise(49,41))*88
        i,j=np.floor(px).astype(int),np.floor(py).astype(int)
        offsets=rng.random((2,88,63))
        nearest,second=np.ones_like(u)*8,np.ones_like(u)*8
        for b in range(-1,2):
            for a in range(-1,2):
                du,dv=offsets[:,(j+b)%88,(i+a)%63]
                dist=(px-i-a-du)**2+(py-j-b-dv)**2
                second=np.minimum(second,np.maximum(nearest,dist))
                nearest=np.minimum(nearest,dist)
        cracks=np.exp(-11*(np.sqrt(second)-np.sqrt(nearest)))
        patina=np.maximum(0,medium+low*.46-.72)
        wear=.064*low+.058*medium+.114*patina-.173*cracks+.044*fine
        height=.049*medium+.029*fine-.175*cracks-.047*nearest
        hue=[.013,-.002,-.009]
    else:
        scores=np.maximum(0,noise(229,9,u+.62*v,v)-1.43)
        spots=np.maximum(0,noise(129,124)-1.37)
        wear=.082*low+.046*medium-.19*spots+.173*scores+.027*fine
        height=.127*low+.051*medium-.141*spots-.156*scores+.012*fine
        hue=[-.01,.004,.017]
    rgb=np.clip(neutral(kind)*(1+wear[...,None])+low[...,None]*hue,.11,1)
    vector=np.dstack([np.roll(height,1,a)-np.roll(height,-1,a) for a in (1,0)]+[np.ones_like(u)])
    vector/=np.linalg.norm(vector,axis=-1,keepdims=True)
    def pack(s,pixels,normal):
        im=bpy.data.images.new(kind+' '+s,width=n,height=n,alpha=False)
        if normal:im.colorspace_settings.name='Non-Color'
        im.pixels.foreach_set(np.dstack((pixels,np.ones_like(u))).astype(np.float32).ravel())
        im.update();im.pack()
        return im
    return pack('patina',rgb,False),pack('relief',vector*.5+.5,True)

# Follow the curve of the leg continuously across projection boundaries.
exec((model_dir/'legfit.py').read_text(),globals())
uv_mappers['leggings']=trouser_uv
