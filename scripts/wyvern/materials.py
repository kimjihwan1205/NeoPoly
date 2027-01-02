"""Tileable height fields for the skin, flight membrane and keratin.
Use the same authored surface normals and pigmentation in Cycles and glTF.
"""

def custom_maps(kind,seed):
    size={'reptile':832,'patagium':768,'keratin':512}.get(kind)
    if not size:return None
    rng=np.random.default_rng(641+seed)
    v,u=np.indices((size,size),dtype=np.float32)/size

    def noise(w,h,x=u,y=v):
        x=x*w;y=y*h
        i=np.floor(x).astype(np.int32);j=np.floor(y).astype(np.int32)
        a=x-i;b=y-j
        a=a*a*(3-2*a);b=b*b*(3-2*b)
        q=rng.normal(size=(h,w))
        return ((1-a)*q[j%h,i%w]+a*q[j%h,(i+1)%w])*(1-b)+(
                 (1-a)*q[(j+1)%h,i%w]+a*q[(j+1)%h,(i+1)%w])*b

    def cells(w,h,x,y,jitter,irregular):
        # Offset rows produce an overlapping bias. Per-site colour is inherited
        # only from the nearest centre, while distance to the second cuts seams.
        x=x*w;y=y*h
        i=np.floor(x).astype(int);j=np.floor(y).astype(int)
        p,q,dye=rng.uniform(-1,1,(3,h,w))
        p*=jitter;p[::2]+=.18;p[1::2]-=.18;q*=jitter
        a=np.ones_like(u)*10;b=a.copy()
        color=np.zeros_like(u);tilt=color.copy()
        for dx in (-1,0,1):
            for dy in (-1,0,1):
                k,l=i+dx,j+dy
                zone=(l%h,k%w)
                py=y-l-.5-q[zone]
                px=x-k-.5-p[zone]
                d=px*px+(py+.28*px*px)**2+dye[zone]*irregular
                color=np.where(d<a,dye[zone],color)
                tilt=np.where(d<a,py,tilt)
                b=np.minimum(b,np.maximum(a,d));a=np.minimum(a,d)
        return b-a,a,color,tilt

    low=.69*noise(4,5)+.45*noise(9,7)+.21*noise(16,15)
    mid=.56*noise(27,28)+.42*noise(61,69)+.28*noise(137,158)+.15*noise(255,266)
    fine=rng.normal(size=u.shape)
    if kind=='reptile':
        x=u+.017*noise(5,5)+.006*noise(13,12)+.0021*noise(36,39)+.00086*noise(88,78)
        y=v+.017*noise(4,4)+.009*noise(11,8)+.0022*noise(36,31)+.00072*noise(81,96)
        gap,rad,dye,tilt=cells(14,18,x,y,.218,.047)
        seam=np.exp(-16.6*gap)
        lip=np.exp(-((gap-.179)/.091)**2)
        flat=np.exp(-5.78*gap)
        pits=np.maximum(0,noise(173,156)-1.22)
        pigment=.099*low+.18*dye+.067*mid+.028*fine+.068*tilt
        var=.021+pigment-.434*seam-.109*flat+.096*lip-.096*pits
        # Alternating rounded scutes. Broad, raked centres meet a fine raised rim.
        height=-1.48*flat-.39*seam+.123*lip-.614*rad+.47*tilt
        height+=.113*mid+.042*fine-.19*pits+.113*dye
        hue=(dye*.61+low*.53+tilt*.23)[...,None]*np.array([.064,.012,-.048])
    elif kind=='patagium':
        # Longitudinal tension and diagonal capillaries drawn out from the wrist.
        x=u+.022*noise(5,4)+.009*noise(19,11)+.0026*noise(32,33)
        y=v+.021*noise(7,5)+.004*noise(16,17)
        ridges=noise(43,7,x,y)
        fiber=noise(176,24,x,y)+.47*noise(284,16,x,y)
        gap,_,_,_=cells(15,6,x,y,.31,.023)
        vessel=np.exp(-45*gap)*np.maximum(.26,.79+.34*low)
        lace=np.exp(-12.4*np.abs(noise(26,14,x+v,v)))*np.maximum(0,low+.17)
        spots=np.maximum(0,noise(98,95)-1.44)
        var=.136*low+.117*mid+.08*ridges+.045*fiber+.033*fine
        var-=.132*vessel+.143*lace+.163*spots
        height=.74*ridges+.108*fiber+.177*mid+.049*fine
        height+=.39*vessel+.15*lace-.096*spots
        hue=(low+.29*ridges)[...,None]*np.array([.054,.006,-.042])
    else:
        # Chipped, mineralised edges and the long fibres around the curved horns.
        x=u+.017*noise(6,6)+.005*noise(21,8)+.0014*noise(47,34)
        y=v+.007*noise(13,6)
        striae=noise(108,15,x,y)
        pit=np.maximum(0,noise(125,136)-1.38)
        nick=np.maximum(0,noise(121,8,x-v,v)-1.74)
        ring=np.cos(TAU*(y*32+.52*noise(7,6)))
        band=noise(28,9,x,y)
        var=.088*low+.077*mid+.084*striae+.042*band+.031*ring
        var+=.021*fine-.144*pit-.19*nick
        height=.072*striae+.221*band+.139*mid+.097*ring+.031*fine-.16*pit-.23*nick
        hue=low[...,None]*np.array([.041,.003,-.034])

    rgb=np.clip(neutral(kind)*(1+var[...,None])+hue,.14,1)
    slopes=[np.roll(height,1,a)-np.roll(height,-1,a) for a in (1,0)]
    normal=np.stack([*slopes,np.ones_like(u)],axis=-1)
    normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
    def pack(label,data,normal_map=False):
        img=bpy.data.images.new(kind+' '+label,width=size,height=size,alpha=False)
        if normal_map:img.colorspace_settings.name='Non-Color'
        rgba=np.dstack((data,np.ones_like(u))).astype(np.float32)
        img.pixels.foreach_set(rgba.ravel())
        img.update();img.pack()
        return img
    return pack('pigment',rgb),pack('normal',.5+.5*normal,True)
