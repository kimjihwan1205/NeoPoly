"""Close-cropped fade and folded fisherman's rib cap."""
# The edge follows the pointed temple, the top of the ear and the back
# of the helix. Let the nape taper into the neck instead of cutting a shelf.
profile=catmull([(-1,605.1),(-.94,607.5),(-.83,611.4),(-.71,615.1),
                 (-.59,620.8),(-.51,627.3),(-.36,633.6),(-.23,635.2),
                 (-.08,634.52),(.035,631.23),(.126,629.24),(.208,626.93),
                 (.253,627.12),(.32,630.54),(.368,635.4),(.469,641.04),
                 (.648,646.74),(.897,650.8),(1,651.87)],4)
def hairline(t):
    return float(np.interp(cos(t),*zip(*profile)))+.37*sin(27*t+.22)+.21*sin(45*t+.75)

skull=BVHTree.FromPolygons(points.tolist(),faces[(regions!=4)&(regions!=5)].tolist())
def scalp(t,z,h):
    origin=V((0,8,z))
    n=V((sin(t),cos(t),0))
    # Cast from outside the cranium. Near the nape the reverse ray
    # would hit the back of the oral cavity before reaching the skin.
    hit=skull.ray_cast(origin+55*n,-n,43)[0]
    depth=(hit-origin).length if hit is not None else 24+2*cos(t)
    # Soften the edge where the BVH skips the ear's attachment vertices.
    margin=fade((.33-abs(cos(t)+.2))/.163)*fade((635.1-z)/5)
    return origin+n*(depth+h-margin*max(0,depth-25.5))

def crop():
    rng=random.Random(62851)
    tex=hair_uv.setdefault('crop',{})
    start=len(parts['crop'][0])
    rows=[];colors=[]
    for j in range(-1,17):
        row=[]
        for i in range(242):
            t=TAU*i/242
            base=hairline(t)
            top=647+9.3*cos(t)
            z=base+(top-base)*(max(0,j)/16)**1.39
            height=z-base
            stubble=rng.uniform(-.17,.17)+.116*sin(33*t+.452*j)
            extra=-.08+.49*fade(height/4)+stubble*.65-(.42 if j<0 else 0)
            row.append(scalp(t,z,extra))
            tex[start+len(colors)]=(i,242,181,z,0)
            mix=g(height/4.43)
            dull=1.17+1.37*stubble
            colors.append((dull+3.88*mix,dull+3.27*mix,dull*1.12+2.88*mix))
        rows.append(row)
    across(rows,'crop',cap_start=False,cap_end=False)
    parts['crop'][3][-len(colors):]=colors
    # Flakes of curved stubble, mostly along the temple and nape.
    start=len(parts['crop'][0])
    pts=[];fs=[];colors=[]
    for _ in range(7570):
        t=rng.uniform(.974,TAU-.974)
        base=hairline(t)
        height=rng.uniform(-.69,7.64) if rng.random()<.43 else rng.uniform(.4,21)
        z=base+height
        if z>637.72+12.1*cos(t):continue
        h=.02+.436*fade(height/3.72)
        p=scalp(t,z,h)
        tangent=V((cos(t),-sin(t),0))
        n=V((sin(t),cos(t),0))
        w=rng.uniform(.046,.104)
        direction=Z*rng.uniform(.33,.95)+tangent*rng.uniform(-.64,.59)
        idx=len(pts)
        pts.extend([p-tangent*w,p+tangent*w,p+n*.126+direction*.57+tangent*.14,
                    p+direction-tangent*.071])
        fs.extend([(idx,idx+1,idx+2),(idx,idx+2,idx+3)])
        for j,(u,v) in enumerate(((1,0),(3,0),(3,.45),(1,.78))):
            tex[start+idx+j]=(u,4,4*w,z+v,29*t)
        light=rng.uniform(1.61,6.02)+2.58*g(height/2.21)
        colors.extend([light*.66,light*.81,light,light*1.17])
    patch('crop',pts,fs)
    parts['crop'][3][-len(colors):]=colors
crop()

# Two yarns per raised wale share a phase with the woven normal map.
# The crown's decrease lines converge towards the centre above the forehead.
palette.update({'beanie':('4A4039',.856,0),'wool':('584C43',.867,0)})
treatment_overrides.update({'beanie':('wool',23.32),'wool':('wool',23.8)})
crown=[(8,29.5,37.8),(15.51,31.13,39.71),(19.43,31.25,39.96),
       (23.7,30.31,38.4),(28.43,27.02,35.21),(32.8,23.26,30.21),
       (36.71,18.46,24.65),(39.83,13.06,16.7),(41.91,6.71,9.76),
       (42.32,2.98,4.85),(42.6,.38,.6)]
fold=[(3.46,28.91,36.6),(.91,29.43,37.49),(-.24,30.79,39.14),
      (-.52,32.32,40.82),(.32,33.49,41.96),(1.92,33.97,42.71),
      (5.86,34.26,43.11),(10.4,34.21,43.22),(15.73,33.92,42.56),
      (17.89,33.31,41.78),(18.82,32.13,40.89),(18.94,30.89,39.37),
      (18.1,29.59,37.98),(16.8,29.39,37.24)]

def knit(mat,profile,ribs):
    cuff=mat=='wool'
    n=ribs*6
    courses=[]
    rows=[];colors=[]
    for h,w,d in catmull(profile,2):
        row=[]
        for i in range(n):
            u=TAU*i/n
            drift=.008*sin(6*u-.086*h)+.0028*sin(16*u+.117*h)
            # Upper courses lean towards the rear at the temples, keeping
            # the central pair of ribs perpendicular to the turned hem.
            lean=.022*max(0,h-14)*sin(u)*(1+.42*cos(u))+.022*g((h-35)/8)*sin(4*u+.28)
            a=u+drift+(.00045*h if cuff else lean)
            phase=ribs*u+.093*sin(7*u+.23*h)
            seam=g(sin(3*u+.34)/.101)*g((h-35)/7.1)
            bulk=.34*cos(5*a+.64)*g((h-28.6)/9.18)+.206*sin(13*a-.049*h)
            bulk+=.077*sin(23*a+.087*h)+.15*cos(2*a)+.056*sin(i*1.56+h*.72)
            rib=.454*cos(phase)-.134*cos(phase*2)+.059*cos(phase*3)
            rib*=.86 if cuff else .85
            r=(bulk+rib-seam*.43)*min(1,w/16)
            x=(w+r)*sin(a)
            y=(d+r)*cos(a)
            tilt=.307*y-.013*x
            slack=.31*sin(3*a+.66)+.17*sin(5*a+.64)+.112*sin(19*a)
            z=636.92+h+tilt+slack*min(1,w/21)-.53*seam
            row.append(V((x-1.09-.51*g((h-35)/9),6.53+y-.197*h,z)))
            value=1+.39*cos(phase)+.098*sin(17*u+.31*h)+.1*cos(41*u)
            value*=1-.126*seam
            colors.append((value*1.01,value,value*.991))
        v=0 if not rows else courses[-1]+sum((row[i]-rows[-1][i]).length
                                      for i in (0,n//4,n//2,3*n//4))/4
        rows.append(row);courses.append(v)
    first=len(parts[mat][0])
    across(rows,mat,cap_start=not cuff,cap_end=not cuff)
    parts[mat][3][-len(colors):]=colors
    tex=hair_uv.setdefault(mat,{})
    repeat=treatment_overrides[mat][1]
    for j,row in enumerate(rows):
        for i,p in enumerate(row):
            tex[first+j*n+i]=(i,n,ribs*repeat/9,courses[j],repeat/36)
    # Raised loops step over the two neighbouring purls. Interpolate in
    # course length rather than height so the loops turn under the cuff.
    def sample(u,v):
        k=int(np.clip(np.searchsorted(courses,v),1,len(rows)-1))
        f=(v-courses[k-1])/(courses[k]-courses[k-1])
        i=math.floor(u)
        def at(j):return rows[j][i%n].lerp(rows[j][(i+1)%n],u-i)
        return at(k-1).lerp(at(k),f)
    if not cuff:return
    begin=courses[4]
    end=courses[-3]
    stitches=11
    step=(end-begin)/stitches
    rng=random.Random(682)
    for i in range(ribs):
        offset=rng.uniform(-.22,.22)
        light=rng.uniform(.91,1.21)
        for j in range(stitches):
            t=begin+step*(j+offset)
            scale=.88+.11*sin(29*i+4*j)
            # Open V with an overhanging loop root. The legs are tucked
            # inside the ground knit at the top and the middle crossing.
            loop=[]
            for l,r,lift in ((-1.31,1.06,-.097),(-1.05,.68,.056),(.0,.17,.064),
                              (1.06,.65,.091),(1.3,1.03,-.13)):
                u=6*i+.75*(l+.143*sin(11*i+3*j))
                v=t+step*r
                p=sample(u,v)
                tangent=sample(u+.31,v)-sample(u-.31,v)
                up=sample(u,v+.32)-sample(u,v-.32)
                normal=up.cross(tangent).normalized()
                # Follow the turn of the loop at the bottom of each V.
                across_stitch=(tangent.normalized()*(-l)+up.normalized()*.55).normalized()
                p+=normal*lift*scale
                loop.append([p+across_stitch*(a*.384*scale)+normal*(b*.195*scale)
                             for a,b in ((-.98,-.6),(-.52,.85),(.43,1),(.97,-.51))])
            # Wrap each short length of yarn continuously. Per-face UV
            # projection would split vertices on every change of direction.
            first=len(parts[mat][0])
            for k in range(len(loop)):
                for m in range(4):
                    tex[first+4*k+m]=(m,4,1.39,t+.83*k,i*2.74)
            across(loop,mat,Z,light*rng.uniform(.98,1.54))
knit('beanie',crown,80)
knit('wool',fold,78)
