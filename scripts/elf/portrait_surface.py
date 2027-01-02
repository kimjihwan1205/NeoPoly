"""Elf-specific UVs, pore relief and vermilion detail in sheet coordinates."""
treatments['portrait']=('portrait',1)
skin_materials.add('portrait')

def ramp(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)

def portrait_uv(mesh):
    # Register on the face, transition into a cylinder at the temples,
    # and split the seam along the back of the head under the ponytail.
    if 'portrait_rest' in config:
        # Reproduce mesh-space float precision before posing the head.
        x,y,z=((config['portrait_rest']*SCALE).astype(np.float32)/SCALE).T
    else:
        xyz=np.empty(3*len(mesh.vertices),np.float32)
        mesh.vertices.foreach_get('co',xyz)
        x,y,z=xyz.reshape(-1,3).T/SCALE
        y=-y
    x+=1.92
    s=ramp((27-y)/24)
    # Spread the underside of the chin over the atlas instead of
    # projecting the same vertical strip all the way to the throat.
    below=ramp((623-z)/7)*ramp((z-606)/5)
    spread=x*(1+.6*ramp((39-y)/17)*below)
    u=.5+((1-s)*spread/192+s*np.arctan2(x,y-7)/TAU)
    v=(z-603)/96
    uv=np.stack((u,v),axis=1)
    indices=np.empty(len(mesh.loops),np.int32)
    mesh.loops.foreach_get('vertex_index',indices)
    coords=uv[indices]
    for face in mesh.polygons:
        if u[face.vertices[0]]<.85 and u[face.vertices[0]]>.15:continue
        row=coords[face.loop_start:face.loop_start+face.loop_total,0]
        if np.ptp(row)>.5:row[row<.5]+=1
    mesh.uv_layers.new(name='Portrait').data.foreach_set('uv',coords.ravel())
    mesh.update()

uv_mappers['portrait']=portrait_uv

def portrait_maps():
    w,h=2048,1024
    y,x=np.indices((h,w),dtype=np.float32)
    x=(x+.5)*192/w-96
    z=603+(y+.5)*96/h
    rng=np.random.default_rng(917)
    def noise(pitch):
        nx,ny=int(w/pitch),int(h/pitch)
        a,b=(x/192+.5)*nx,(z-603)/96*ny
        i,j=a.astype(int),b.astype(int)
        u,v=ramp(a-i),ramp(b-j)
        g=rng.standard_normal((ny,nx),dtype=np.float32)
        return (1-v)*((1-u)*g[j%ny,i%nx]+u*g[j%ny,(i+1)%nx])+v*((1-u)*g[(j+1)%ny,i%nx]+u*g[(j+1)%ny,(i+1)%nx])
    fine=noise(1.4)
    pores=np.maximum(noise(1.96)-.98,0)
    patches=noise(6.1)
    spots=np.maximum(noise(3.5)-2.15,0)
    relief=.019*fine-.069*pores+.026*patches
    tone=.022*fine+.019*patches+.021*noise(22)-.085*pores-.22*spots
    # Fade microdetail on the glancing part of the jaw.
    chin=ramp((619-z)/4)*ramp((z-607)/4)*ramp((17-abs(x))/4)
    relief*=1-.72*chin
    tone*=1-.65*chin
    # Small branching grooves travel outwards over the two lip lobes.
    d=abs(x)
    dz=z-627.14+.0069*d*d-.49*np.exp(-((d-2.7)/2.2)**2)
    rim=3.86+.53*np.exp(-((d-2.2)/1.41)**2)-.043*d*d
    lips=ramp((rim-abs(dz))/.91)*ramp((8.03-d)/1.48)
    t=x*(1-.044*dz)+.068*patches+.027*fine
    lines=np.maximum(0,np.cos(10.01*t+1.93*np.sin(3.78*t)+.56*np.sin(7.65*x+.7*dz)))**2
    ridge=lines*(.76+.22*noise(8.9))
    tone+=lips*(.028-.155*ridge-.21*np.exp(-(dz/.27)**2))
    relief+=lips*(.031*fine-.119*ridge)
    # Highlight the lid margin and the shallow groove under the nose.
    under=np.exp(-((z-636.78)/1.58)**2-(d/6.8)**4)
    tone-=.078*under
    lid=np.exp(-((z-649.64)/1.61)**2-((d-12.36)/5.62)**4)
    tone-=.037*lid
    base=np.array([1,1,1],np.float32)
    color=neutral('portrait')*(1+tone[...,None])*base
    # Feather rosy pigment towards the outer border.
    color+=lips[...,None]*np.array([.009,-.021,-.012],np.float32)
    height=np.stack([np.roll(relief,1,i)-np.roll(relief,-1,i) for i in (1,0)]+[np.ones_like(z)],axis=2)
    height/=np.linalg.norm(height,axis=2,keepdims=True)
    def pack(label,arr,normal=False):
        image=bpy.data.images.new('Elf '+label,width=w,height=h,alpha=False)
        if normal:image.colorspace_settings.name='Non-Color'
        image.pixels.foreach_set(np.dstack((np.clip(arr,0,1),np.ones_like(z))).astype(np.float32).ravel())
        image.update()
        image.pack()
        return image
    return pack('complexion',color),pack('facial relief',height*.5+.5,True)
