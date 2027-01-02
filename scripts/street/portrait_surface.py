"""A continuous facial atlas with the cut on the covered occipital seam."""
treatments['skin']=('athlete',1)

def face_uv(mesh):
    if 'portrait_rest' in config:
        x,y,z=config['portrait_rest'].T
        y=y+3.
    else:
        coords=np.empty(len(mesh.vertices)*3,dtype=np.float32)
        mesh.vertices.foreach_get('co',coords)
        x,y,z=(coords.reshape(-1,3)/SCALE).T
        y=-y
    # Undo the compositional shift of the head relative to the jersey.
    x=x+3.5*np.clip((z-558.)/40,0,1)
    def smooth(t):
        t=t.clip(0,1)
        return t*t*(3-2*t)
    wrap=smooth((34.-y)/28.)
    # Fan out the turn under the lower lip without projecting lip colour
    # onto the sides of the lower jaw.
    under=smooth((594-z)/10)*smooth((z-579)/7)*smooth((45-y)/18)
    u=.5+(1-wrap)*x*(1.+.46*under)/218+wrap*np.arctan2(x,y-7)/TAU
    v=(z-568.)/109.
    ids=np.empty(len(mesh.loops),dtype=np.int32)
    mesh.loops.foreach_get('vertex_index',ids)
    uv=np.stack((u[ids],v[ids]),axis=1)
    for f in mesh.polygons:
        if .15<u[f.vertices[0]]<.85:continue
        q=uv[f.loop_start:f.loop_start+f.loop_total,0]
        if np.ptp(q)>.5:q[q<.5]+=1
    mesh.uv_layers.new(name='Face').data.foreach_set('uv',uv.ravel())
    mesh.update()

uv_mappers['skin']=face_uv

def face_maps():
    """Fine pore relief follows the fitted cheek and parallel lip grooves."""
    rng=np.random.default_rng(3581)
    w,h=2048,1024
    v,u=np.indices((h,w),dtype=np.float32)
    u=(u+.5)/w
    v=(v+.5)/h
    x=(u-.5)*218
    z=568.+v*109
    d=np.abs(x)
    def noise(pitch):
        nx,ny=int(w/pitch),int(h/pitch)
        a,b=u*nx,v*ny
        i,j=a.astype(int),b.astype(int)
        a,b=a-i,b-j
        a*=a*(3-2*a);b*=b*(3-2*b)
        r=rng.standard_normal((ny,nx),dtype=np.float32)
        return ((1-b)*((1-a)*r[j,i]+a*r[j,(i+1)%nx])+
                   b*((1-a)*r[(j+1)%ny,i]+a*r[(j+1)%ny,(i+1)%nx]))
    def bell(t):return np.exp(-t*t)
    def fade(t):
        t=np.clip(t,0.,1.)
        return t*t*(3-2*t)
    fine=noise(1.12)
    grain=noise(2.14)
    mid=noise(5.9)
    pores=np.maximum(0,grain-.77)
    freckles=np.maximum(0,noise(3.04)-2.04)
    cheek=bell((d-15)/10)*bell((z-621)/7)
    beard=fade((616.-z)/12)*fade((z-579)/14)*fade((29.-d)/7)
    stubble=beard*np.maximum(0,noise(1.7)-1.4)
    tone=.024*fine+.023*mid+.021*noise(17)-.156*freckles-.11*pores-.135*stubble
    height=.028*fine+.033*mid-(.132+.069*cheek)*pores+.056*stubble
    seam=603.78+.004*d*d-.14*np.cos(d*1.12)
    dz=z-seam
    lower=598.87+.033*d*d
    upper=607.95+.93*bell((d-3.16)/1.94)-.031*d*d
    lip=fade((z-lower)/.93)*fade((upper-z)/.81)*fade((11.67-d)/1.74)
    stroke=x*(1+.052*dz)+.029*mid+.016*fine
    grooves=np.maximum(0,np.cos(8.71*stroke+.91*np.sin(4.61*stroke+.21*dz)+.31*grain))**3
    grooves*=.8+.22*noise(7)
    tone+=lip*(.035-.184*grooves-.12*bell(dz/.26))
    height=height*(1-.76*lip)+lip*(-.097*grooves-.081*bell(dz/.39))
    # Subtle crease between the nostrils and the cheeks, under-lid fold.
    tone-=.187*bell((d-8.56+.22*(z-617.2))/1.07)*bell((z-616.6)/2.71)
    tone-=.074*bell((z-628.4-.023*(d-11.4)**2)/.46)*bell((d-13)/6)
    tone-=.156*bell((d-10.6)/1.17)*bell((z-604.18)/.9)
    color=neutral('athlete')*(1+tone[...,None])+lip[...,None]*np.array([.006,-.013,-.008])
    normal=np.stack([np.roll(height,1,a)-np.roll(height,-1,a) for a in (1,0)]+[np.ones_like(z)],-1)
    normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
    def pack(label,arr,linear):
        im=bpy.data.images.new(label,width=w,height=h,alpha=False)
        if linear:im.colorspace_settings.name='Non-Color'
        im.pixels.foreach_set(np.dstack((arr.clip(0,1),np.ones_like(z))).astype(np.float32).ravel())
        im.update();im.pack()
        return im
    return pack('Street portrait',color,False),pack('Skin relief',normal*.5+.5,True)
