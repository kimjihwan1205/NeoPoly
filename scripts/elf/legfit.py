"""Drape the archer's fitted nappa trousers over an anatomical mesh.

leggings.npz contains the lower body only of Dan Ulrich's CC0 Body Female -
Realistic, Blender Human Base Meshes 1.4.1, Multires level 2. Coordinates are
object millimetres, Y forward, cropped by all corners in 267 <= Z <= 950.
Source URL, author, license, collection and level are also in the archive.
"""
def waist_outline(angle,z,d=0):
    # One common mandrel for both straps and the top of the trousers. The
    # centre of each section shifts forward between the hip and the waist.
    u=np.clip(z-405,-18,25)
    width=57.78-.305*u+.151*np.maximum(0,-u)
    c=1.+.113*u
    front=43.72+.202*u
    back=-40.91+.363*u
    k=np.sin(angle)
    r=np.where(k>0,(front-c)*k.clip(0.)**.873,(c-back)*k)
    return (width+d)*np.cos(angle),c+r+d*k

def belt_level(angle,outer):
    f=np.maximum(0.,np.sin(angle))
    # Bias-cut leather rides up over opposite hips. Each belt runs as an
    # uninterrupted loop through both the anterior and posterior crossing.
    ca=np.cos(angle)
    tilt=ca*(1.39-.39*ca*ca)
    if outer:return 411.08-5.37*f*f+5.62*tilt-.09*np.sin(2*angle)
    return 410.86-5.68*f*f-5.32*tilt+.06*np.sin(2*angle)

def fit_trousers():
    scan=np.load(model_dir/'leggings.npz')
    base=scan['vertices'].astype(float)
    faces=scan['quads']
    ax,fy,h=base.T
    # Source landmarks in mm. Each side of the knee, the inner and outer
    # thighs, and the front and back of the pelvis are fitted independently.
    # Source Z / inner X / outer X / rear Y / front Y, then pattern pixels.
    fit=np.array([
      [265,73,169,-88,7,     111,20,42,-29,1],
      [300,69,172,-90,12,    125,18,47,-33,4],
      [330,68,173,-89,17,    141,16,52,-38,9],
      [360,70,172,-84,21,    155,15,54,-40,12],
      [390,70,166,-77,25,    174,14.9,57,-40,12],
      [420,64,161,-69,36,    191,15.5,56,-34,14],
      [441,58,158,-64,45,    204,16.61,55,-31,21],
      [460,54,156,-59,52,    214,14.3,54.3,-28,24],
      [481,49,156,-58,57,    223,12.4,54,-25,25],
      [513,46,156,-54,63,    235,10.6,54.3,-25,26],
      [540,45,157,-54,68,    245,10.1,55.6,-26,28],
      [585,43,164,-59,78,    264,9.87,58.4,-28.2,32.6],
      [630,37,170,-62,89,    283,9.07,62.8,-31,36.6],
      [675,28,175,-63,96,    305,8.21,67.16,-32.4,38.4],
      [705,22,178,-64,100,   320,7.76,69.71,-33.7,39.3],
      [735,16,181,-69,102,   334,7.67,71.1,-36.17,39.4],
      [750,14,181,-73,103,   341,7.52,71.54,-39.05,39.3],
      [764,0,181,-89,103,    348,0,71.49,-43.7,39.71],
      [780,0,180,-101,102,   354,0,71.25,-46.15,40.08],
      [802,0,178,-111,101,   363,0,70.61,-48.3,40.14],
      [830,0,172,-116,97,    374,0,68.77,-49.16,40.94],
      [860,0,165,-114,106,   385,0,66.66,-47.39,42.23],
      [890,0,160,-104,116,   395,0,63.47,-44.49,43.08],
      [914,0,155,-90,124,    403,0,60.03,-41.17,43.61],
      [950,0,147,-66,135,    413.7,0,54.87,-37.08,43.91]])
    keys=np.array(catmull(fit.tolist(),6))
    lo,hi,b,f,z,left,right,back,front=[np.interp(h,keys[:,0],a) for a in keys.T[1:]]
    def g(v):return np.exp(-v*v)
    def ramp(v):
        t=np.clip(v,0,1)
        return t*t*(3-2*t)
    t=(np.abs(ax)-lo)/(hi-lo)
    x=(left+t*(right-left))*np.sign(ax)
    y=back+(fy-b)/(f-b)*(front-back)
    # Smooth the stretched cloth across the pelvis while retaining the two
    # weight-bearing gluteal planes and an unbroken saddle between the legs.
    a=np.abs(x)
    seal=ramp((h-761)/33)*g(a/34)
    y+=seal*ramp((y-7)/21)*(front-1.6-y)*.89
    y+=seal*ramp((-y-3)/16)*(back+2.13-y)*.795
    ax=np.abs(ax)
    shift=.86*g((z-220)/74)+.49*g((z-333)/51)
    x+=shift
    pos=np.stack((x,y,z),axis=1)
    # Relax the high-frequency scan relief under the leather. Deeper folds
    # around the calf, back of knee and pelvis are left in the contour.
    i,j=faces.flatten(),np.roll(faces,-1,axis=1).flatten()
    i,j=np.r_[i,j],np.r_[j,i]
    degree=np.bincount(i)
    for k in range(9):
        mean=np.stack([np.bincount(i,weights=p[j])/degree for p in pos.T],axis=1)
        pos+=(mean-pos)*(.44+.47*g((z-351)/21)*g(a/41))[:,None]
    x,y,z=pos.T
    # The seat of the trousers bridges the centre, with the two planes
    # turning down separately into the legs. Keep the fold below the seat
    # and a soft diagonal roll over the greater trochanter.
    a=np.abs(x)
    b=ramp((-y-9)/21)
    y-=b*(2.13*g((z-369-.036*a)/23)*g((a-30)/19)
           +1.69*g((z-385+.067*a)/17)*g((a-42)/19)
           +1.56*g((z-352+.054*a)/10)*g((a-22)/16))
    y+=b*(1.39*g((z-366)/25)*g(x/12)
           +.88*g((z-341+.108*(a-30))/7)*g((a-25)/24))
    x+=np.sign(x)*.84*g((a-59)/12)*g((z-377)/21)*ramp((-y+8)/26)
    n=np.zeros_like(pos)
    fpos=pos[faces]
    normals=np.cross(fpos[:,2]-fpos[:,0],fpos[:,1]-fpos[:,3])
    for k in range(4):np.add.at(n,faces[:,k],normals)
    n/=np.maximum(np.linalg.norm(n,axis=1)[:,None],1e-8)
    if np.median((n[:,1]*y)[(z>258)&(z<320)])<0:n=-n
    a=np.abs(x)
    out=np.maximum(n[:,1],0)
    rear=np.maximum(-n[:,1],0)
    # Behind the knees, tension changes on each side of the popliteal fossa.
    d=0
    def tuck(q,w):
        return .74*g((q-1.48*w)/w)-g(q/w)+.33*g((q+1.41*w)/(w*1.42))
    front_mask=ramp((y-11)/11)*ramp((z-315)/17)*ramp((387-z)/12)
    pull_shade=0.
    for side in (-1,1):
        dx=a-35
        choose=(side*x>0)
        t=(z-213-.047*dx*dx+.23*dx+1.35*side)
        d+=choose*rear**1.73*(1.93*tuck(t,2.38)+1.28*tuck(t+9-.19*dx,1.8)+
                 .95*tuck(t+16-.63*dx,1.83)+1.04*tuck(t-7.8-.16*dx,2.04))
        d+=choose*out**1.3*(.68*tuck(z-209+.27*dx,2.39)+1.08*g((z-225)/9)*g((dx+3)/9)
                   -.57*g((z-240)/8)*g((dx+1)/7))
        # Keep the original tension at the eyelet strip, while letting the
        # smooth front panel span the turn into the inseam.
        q=z-345.14-.179*a-.00172*(a-42)**2+side*.54
        d+=choose*out**1.26*g((a-32)/26)*(1.85*tuck(q,2.47)+1.04*tuck(q-6.26-.114*a,2.17)
                +.62*tuck(q+6.14+.15*a,2.04))*(1-front_mask)
        bias=choose*front_mask*out**2.1*g((a-33)/18)*g(q/3.4)
        d-=.128*bias
        pull_shade-=.034*bias
        # Short folds turn towards the inseam and disappear before the
        # side lacing. They must not cut across the outer thigh outline.
        q=z-339.51-.0081*(a-32)**2+side*.34
        d+=choose*rear**1.3*g((a-27)/19.78)*(1.28*tuck(q,2.8)+.84*tuck(q+6.3+.076*a,2.39))
    for h0 in (259.7,291.7):
        d+=(x>0)*(.43*g((z-h0-5.8)/1.9)+.41*g((z-h0+5.83)/2.)-.475*g((z-h0)/4.77))
    d-=.4*g(x/1.42)*ramp((z-351)/16)
    pos=pos+n*d[:,None]
    pos[:,2]-=2.96*g((z-347)/15)*g(a/10.)
    # Fair the high point of each quadriceps into the pelvis locally.
    # Freeze the strap and the laced side and preserve the seat exactly.
    smooth=front_mask*g((z-354)/23)*ramp((a-4)/16)
    for _ in range(11):
        mean=np.stack([np.bincount(i,weights=p[j])/degree for p in pos.T],axis=1)
        pos+=.46*smooth[:,None]*(mean-pos)
    # Pull the nappa into the waist gradually instead of reducing the
    # entire radius in the last two rows, which leaves a shelf at the back.
    a=np.abs(pos[:,0])
    u=np.clip(z-405,-18,25)
    mid=1.+.113*u
    theta=np.arctan2((pos[:,1]-mid)/42.,pos[:,0]/(57.78-.305*u+.151*np.maximum(0,-u)))
    low=np.minimum(belt_level(theta,False),belt_level(theta,True))
    tuck=ramp((z-low+4.6)/7.5)
    tx,ty=waist_outline(theta,z,-.47-3.76*tuck)
    seam=ramp((z-367.2)/33.6)
    # Start turning the forward plane of the thigh toward the waist
    # earlier than the rear panel. Avoid a sharp break at the hip crease.
    onset=ramp((z-345.5)/54.25)
    seam+=front_mask*ramp((a-14)/23)*.44*(onset-seam)
    # Let the fabric bridge the hollow of the sacrum; blend in the hip
    # plane only after it has turned the wide part of the pelvis.
    seam*=1-.34*g((z-383.)/10)*ramp((-pos[:,1]-5)/21)
    pos[:,0]+=(tx-pos[:,0])*seam
    pos[:,1]+=(ty-pos[:,1])*seam
    shade=(.979+pull_shade+.107*d-.241*g((z-404)/5.8)-.105*g(x/1.73)*ramp((z-354)/13)
           -.115*g((z-343)/11)*g(a/13)-.164*g((z-160)/12))
    patch('leggings',pos,faces)
    parts['leggings'][3][-len(pos):]=shade.tolist()
    return BVHTree.FromPolygons(pos.tolist(),faces.tolist()),keys[:,5:]

def trouser_uv(mesh):
    # Unroll each leg around its own centre, continuing across the seat.
    # Three repeat lengths around the circumference keep the leather
    # seamless at the hidden cut on the inner thigh. Derive UVs after fit.
    xyz=np.empty(len(mesh.vertices)*3,dtype=np.float32)
    mesh.vertices.foreach_get('co',xyz)
    x,y,z=(xyz.reshape(-1,3)/SCALE).T
    levels=np.array([111,160,205,240,280,311,350,375,414])
    half=np.interp(z,levels,[32,35,35,32,35,37,35,33,31])
    centre=np.interp(z,levels,[-14,-14,-5,1,3,3,0,-3,1])
    # Use the signed distance on each pattern half. A triangle straddling
    # the centre seam is projected wholly onto one half so it never folds
    # on itself. Compensate for the extra breadth of the upper panel.
    spread=.27*np.clip((z-334)/26,0.,1.)
    def unroll(side):
        a=np.arctan2(-y-centre,side*x-half)
        phase=a/(2*np.pi)
        return phase,3*phase+spread*np.sin(a)*np.exp(np.clip(-side*x/25,-4,1))
    sides=[unroll(-1),unroll(1)]
    repeat=treatments['leggings'][1]
    uv=np.empty((len(mesh.loops),2),dtype=np.float32)
    for face in mesh.polygons:
        idx=np.asarray(face.vertices)
        phase,u=sides[int(np.sum(x[idx])>=0)]
        q=phase[idx]
        start=face.loop_start
        uv[start:start+len(idx),0]=u[idx]+(3*(q<0) if np.ptp(q)>.5 else 0)
        uv[start:start+len(idx),1]=z[idx]/repeat
    layer=mesh.uv_layers.new(name='Grain')
    layer.data.foreach_set('uv',uv.ravel())
    mesh.update()
