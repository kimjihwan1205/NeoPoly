"""Seamless pebbled skin, shaped by two irregular cell networks. The top
layer breaks into smaller keratin plates along the larger growth folds."""
def custom_maps(kind,seed):
    if kind!='saurian':return None
    rng=np.random.default_rng(819+seed)
    n=768
    v,u=np.indices((n,n),dtype=np.float32)/n
    def noise(w,h,x=u,y=v):
        i,j=x*w,y*h
        a,b=np.floor(i).astype(int),np.floor(j).astype(int)
        f=i-a;g=j-b
        f=f*f*(3-2*f);g=g*g*(3-2*g)
        values=rng.standard_normal((h,w))
        def s(i,j):return values[(b+j)%h,(a+i)%w]
        return (s(0,0)*(1-f)+s(1,0)*f)*(1-g)+(s(0,1)*(1-f)+s(1,1)*f)*g
    def cells(x,y,w,h):
        x=x*w; y=y*h
        i=np.floor(x).astype(int);j=np.floor(y).astype(int)
        p,q,tone=rng.random((3,h,w))
        first=np.full(u.shape,5.)
        second=first.copy()
        tint=np.zeros_like(u)
        for di in (-1,0,1):
            for dj in (-1,0,1):
                a=i+di;b=j+dj
                ii=a%w;jj=b%h
                d=(x-a-p[jj,ii])**2+(y-b-q[jj,ii])**2
                tint=np.where(d<first,tone[jj,ii],tint)
                second=np.minimum(second,np.maximum(first,d))
                first=np.minimum(first,d)
        return np.sqrt(second)-np.sqrt(first),np.sqrt(first),tint-.5
    cloud=.61*noise(4,4)+.36*noise(7,9)+.16*noise(15,13)
    grain=.55*noise(78,81)+.33*noise(121,163)+.19*rng.normal(size=u.shape)
    x=u+.014*noise(6,7)+.0051*noise(21,20)+.00136*noise(54,52)
    y=v+.016*noise(7,6)+.0049*noise(22,25)+.00141*noise(48,54)
    gap,d,pig=cells(x,y,29,36)
    crease=np.exp(-gap*10)
    split=np.exp(-cells(x+.007*noise(24,25),y,61,78)[0]*10)
    fold=np.maximum(0,noise(22,4,x+y,y)-.98)
    depression=.59*noise(26,27)+.26*noise(41,40)
    rough=.27*depression+.59*grain
    h=.17*rough-.337*crease-.23*d-.126*split-.386*fold+.09*cloud+.08*pig
    db=.116*cloud+.079*rough-.144*crease-.069*split-.151*fold+.078*pig
    rgb=np.clip(.765*(1+db[...,None])+cloud[...,None]*np.array([.009,.002,-.019]),.22,1)
    grad=[1.49*(np.roll(h,1,axis)-np.roll(h,-1,axis)) for axis in (1,0)]
    vec=np.stack([*grad,np.ones_like(u)],-1)
    vec/=np.linalg.norm(vec,axis=-1,keepdims=True)
    def pack(label,data,normal=False):
        image=bpy.data.images.new('Saurian '+label,width=n,height=n,alpha=False)
        if normal:image.colorspace_settings.name='Non-Color'
        image.pixels.foreach_set(np.dstack((data,np.ones_like(u))).astype(np.float32).ravel())
        image.update()
        image.pack()
        return image
    return pack('pigment',rgb),pack('relief',vec*.5+.5,True)
