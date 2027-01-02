"""Common head fitting. Model coordinates use +Y towards the camera.
The scan is in millimetres and the eye line is the vertical origin.
"""
def fade(x):
    a=np.clip(x,0.,1.)
    return a*a*(3-2*a)

def warp(controls):
    # Biharmonic interpolation with an affine tail. Mirror the constraints,
    # not the surface, so the asymmetry of the scan remains in the portrait.
    pairs=np.array(controls,dtype=float)
    pairs=np.concatenate([pairs,pairs[pairs[:,0]>0]*[-1,1,1,-1,1,1]])
    src=pairs[:,:3]/100
    def radial(t):
        return np.sqrt(((t[:,None,:]-src[None,:,:])**2).sum(2)+.0018)
    def affine(t):
        return np.c_[np.ones(len(t)),t]
    A=affine(src)
    coef=np.linalg.solve(np.block([[radial(src)-.00013*np.eye(len(src)),A],
                         [A.T,np.zeros((4,4))]]),np.vstack([pairs[:,3:],np.zeros((4,3))]))
    def evaluate(t):
        return np.vstack([np.c_[radial(chunk),affine(chunk)]@coef
                          for chunk in np.array_split(t/100,len(t)//3500+1)])
    return evaluate

def surface_sampler(points,quads):
    tree=BVHTree.FromPolygons(points.tolist(),quads.tolist())
    def sample(x,z,side):
        hit=tree.ray_cast((x,120*side,z),(0,-side,0))[0]
        return hit.y if hit else None
    return lambda x,z:sample(x,z,1),lambda x,z:sample(x,z,-1)

def pigment(name,points,polys,rgb):
    patch(name,points.tolist(),polys.tolist())
    parts[name][3][-len(points):]=((np.clip(rgb,1,255)/255)**2.2/np.array(linear(palette[name][0]))).tolist()

def complexion(points,origin,scale,portrait,base,eye_width,eye_height,mouth,limit,mask):
    # Sample local chroma and skin detail from the aligned reference in
    # Blender. Reject directional illumination, hair, eye openings and border.
    ref=bpy.data.images.load(str(root/'portrait'/'refs'/(portrait+'.png')),check_existing=False)
    w,h=ref.size
    raw=np.empty(w*h*4,'f')
    ref.pixels.foreach_get(raw)
    rgb=np.clip(raw.reshape(h,w,4)[::-1,:,:3],0,1)**(1/2.2)*255
    bpy.data.images.remove(ref)
    x,y,z=points.T
    u=origin[0]+x*scale
    v=origin[1]-z*scale
    def tex(u,v):
        i=np.clip(np.round(u).astype(int),0,w-1)
        j=np.clip(np.round(v).astype(int),0,h-1)
        return rgb[j,i]
    # Use a symmetric lighting estimate, retain individual surface variations.
    a=tex(u,v)
    b=tex(2*origin[0]-u,v)
    c=(a+b)*.5
    detail=a-tex(u+2,v+1)*.5-tex(u-2,v-1)*.5
    tone=np.clip(c/np.array(base),.55,1.49)
    mix=np.clip(mask,0,1)[:,None]
    d=np.abs(x)
    orbit=np.maximum(abs(d-eye_width)/limit[0],abs(z-eye_height)/limit[1])
    lips=np.maximum(d/limit[2],abs(z-mouth)/limit[3])
    strength=.44+.45*fade((1.2-lips)*3)+.38*fade((1.1-orbit)*3)
    color=base*(1+(tone-1)*strength[:,None])+detail*.32
    return base+mix*(color-base)
