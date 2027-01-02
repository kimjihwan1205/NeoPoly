"""Periodic ripstop, compression knit and wool maps in the shared glTF studio."""
# A soft, broad highlight keeps the complexion legible under both the studio
# rim light and the gallery environment. The specular factor travels in glTF.
for material,strength in [('skin',.202),('lip',.253),('hand',.174),('brow',.134),('crop',.066),('fingernail',.131),
                           ('beanie',.164),('wool',.167),('shorts',.232),('belt',.173),('wales',.164),
                           ('shell',.172),('stretch',.142),('rib',.111),('drawcord',.148),('quilting',.157),('sleeve',.185),
                           ('ribRed',.174),('cord',.155),('gauntlet',.281)]:
    mat=bpy.data.materials.get(material)
    if mat:
        mat.node_tree.nodes.get('Principled BSDF').inputs['Specular IOR Level'].default_value=strength

exec((model_dir/'portrait_surface.py').read_text(),globals())

def custom_maps(kind,seed):
    if kind=='athlete':return face_maps()
    if kind not in ('wool','ribbed','stretch','quilts','linenShell'):
        return None
    n=512 if kind in ('wool','quilts','linenShell') else 384
    v,u=np.indices((n,n))/n
    rng=np.random.default_rng(9171+seed)
    def field(a,b):
        # Tile a smooth random field for skewing the fabric grid.
        z=rng.standard_normal((b,a))
        def spline(c):
            i=np.floor(c).astype(int)
            t=c-i
            return i,t*t*(3-2*t)
        i,s=spline(a*u);j,t=spline(b*v)
        return ((1-s)*((1-t)*z[j,i]+t*z[(j+1)%b,i])
                +s*((1-t)*z[j,(i+1)%a]+t*z[(j+1)%b,(i+1)%a]))
    low=.56*field(6,5)+.38*field(13,15)+.21*field(21,25)
    mid=.56*field(41,51)+.51*field(74,81)+.28*field(163,148)
    fine=rng.normal(size=u.shape)
    x=u+.0023*field(11,9)+.00051*mid
    y=v+.0021*field(6,11)+.0004*mid
    hue=np.array([.012,.002,-.009])
    if kind=='wool':
        # Two diagonal legs per stitch. Alternate the yarn direction at the
        # needle turns, with slight thickness variations from strand to strand.
        a=18*x+.026*field(18,23)
        b=17*y+.23*low+.04*mid
        left=np.cos(TAU*(b+.96*np.abs((a%1)-.5)))
        course=(1-np.cos(TAU*a))*.5
        thread=(.4+.6*course)*left-.45*np.cos(TAU*a)
        ply=np.sin(TAU*(a*3+.56*np.cos(TAU*b)))*.42+.31*np.cos(TAU*7*b)
        fuzz=.39*field(171,131)+.86*fine
        var=.144*thread+.08*ply+.07*mid+.078*low+.073*fuzz
        height=.82*thread+.247*ply+.08*mid+.046*low+.093*fuzz
    elif kind=='linenShell':
        # Unbleached slub cloth. Alternate warp and weft on adjacent yarns.
        # Small bent areas at high points catch light as a different band
        # from the underlying raised square weave.
        warp=83*x+.039*field(7,6)
        weft=87*y+.057*field(8,11)
        wa=np.cos(TAU*warp)
        wb=np.cos(TAU*weft)
        weave=(wa+wb)*.37+.67*wa*wb
        lengths=.65*field(127,16)+.61*field(18,147)
        crease=.61*field(17,11)+.29*field(35,26)+.108*field(86,54)
        puckers=np.exp(-15.3*crease**2)
        slubs=np.clip(lengths-1.15,0,1)
        var=.024*low+.047*mid+.064*weave+.032*fine-.028*puckers+.041*lengths+.063*slubs
        height=.083*low+.052*mid+.142*weave+.029*fine-.104*puckers+.058*lengths+.079*slubs
        hue*=.58
    elif kind=='quilts':
        crinkle=np.exp(-9.1*(.59*field(15,9)+.37*field(24,23)+.128*field(49,44))**2)
        warp=np.cos(TAU*82*x)
        weft=np.cos(TAU*86*y)
        weave=.41*warp+.43*weft+.57*warp*weft
        thick=np.maximum(0,np.cos(TAU*11*x)-.91)*np.maximum(0,1+.51*mid)
        # Plain weave, with two raised warp and weft yarns in every ten.
        # Avoid strong changes in dye value across the pale ecru shell.
        thick+=np.maximum(0,np.cos(TAU*11*y)-.91)*np.maximum(0,1+.34*mid)
        twill=np.sin(TAU*(71*x+111*y))*.34+np.sin(TAU*(113*x-72*y))*.27
        var=.023*low+.036*mid+.031*weave+.017*fine-.014*crinkle+.127*thick+.021*twill
        height=.058*low+.057*mid+.067*weave+.017*fine-.063*crinkle+.164*thick+.037*twill
        hue*=.33
    elif kind=='stretch':
        a=np.sin(TAU*(x*81+y*27))
        b=np.cos(TAU*(x*81-y*27))
        # Brushed short-pile exercise jersey knit.
        yarn=.71*np.cos(TAU*82*x)+.48*np.sin(TAU*41*y)
        var=.024*low+.034*mid+.078*a*b+.033*fine+.037*yarn
        height=.039*mid+.078*a*b+.021*fine+.028*yarn
    else:
        yarn=np.cos(TAU*(x*25+.052*np.cos(TAU*y*24)))
        stitch=np.sin(TAU*(y*31+np.abs((x*25)%1-.5)))
        var=.069*low+.065*mid+.116*yarn+.065*stitch+.049*fine
        height=.28*yarn+.176*stitch+.127*mid+.057*fine
    rgb=np.clip(neutral(kind)*(1+var[...,None])+hue*low[...,None],.12,1)
    slopes=[np.roll(height,1,axis)-np.roll(height,-1,axis) for axis in (1,0)]
    normal=np.stack([*slopes,np.ones_like(u)],-1)
    normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
    def pack(label,data,linear):
        image=bpy.data.images.new(kind+' '+label,width=n,height=n,alpha=False)
        if linear:image.colorspace_settings.name='Non-Color'
        image.pixels.foreach_set(np.dstack((data,np.ones_like(u))).astype(np.float32).ravel())
        image.update()
        image.pack()
        return image
    return pack('weave',rgb,False),pack('normal',normal*.5+.5,True)
