"""Thorax, deltoids and the high-neck halter on the archer's A pose."""

# Polar sections around the spine. A pair of elliptical openings split
# the torso rings between the underarm and the top of the trapezius.
pit,acromion=532.1,587.16
def arm_angle(z):
    return math.acos(max(-1.,min(1.,(2*z-pit-acromion)/(acromion-pit))))

def body(a,z):
    sa,ca=sin(a),cos(a)
    # Ease out from under the corset. Keep the sternum and scapular planes
    # through the mesh fabric instead of modelling a solid stand collar.
    tuck=ease((z-422)/12)*(2.85-2.11*ease((z-515)/30))
    tuck*=1-ease((z-583)/9)
    p=form(a,z,-tuck,False)
    d=abs(p.x)
    p.x-=1.09*ease((z-583)/12)
    if ca>0:
        # A gentle S in plan, rising at the acromion. Avoid carrying the
        # medial hollow across the deltoid, which should round forward.
        ridge=574.8+.095*d-1.04*g(d-23,9)
        p.y+=1.28*g(z-ridge,3.65)*g(d-25,20)
        p.y-=.83*g(z-ridge-4.7,3.32)*g(d-27,14)
        p.y-=.85*g(d,4.5)*g(z-580,4)
        p.y+=2.55*g(d-41,13.9)*g(z-567,16.7)
        p.y+=.73*g(d-10+.27*(z-586),2.4)*g(z-584,8.1)
    else:
        p.y+=.78*g(d,4.3)*g(z-572,15)
    p.z-=1.34*sa**4*g(z-583,6.22)
    return p

def anatomical_mesh():
    n,m=48,30
    coords=[];faces=[];colors=[]
    def add(point,c=(1.,.97,.954)):
        coords.append(tuple(point))
        colors.append(c)
        return len(coords)-1
    def connect(row,row2,loop=False):
        for i in range(0 if loop else 1,len(row)):
            faces.append((row[i-1],row[i],row2[i],row2[i-1]))
    # Keep the original waist and navel. There are no coincident end caps
    # at the shoulder. The connecting rings are part of this same skin.
    levels=[395,402,406,411,414,416,418,420,423,426,430,439,470,497,510,520,526,529,pit]
    levels.extend(pit+(acromion-pit)*(.5-.5*cos(i*pi/m)) for i in range(1,m+1))
    levels.extend([588.4,589.6,591,592.4,594,596,598,600,602])
    rims=[[],[]]
    for row,z in enumerate(levels):
        t=arm_angle(z)
        span=pi/2-.55*sin(t)
        front=[add(body(span*(2*i/n-1),z)) for i in range(n+1)]
        back=[add(body(pi+span*(2*i/n-1),z)) for i in range(1,n)]
        if z<=pit or z>=acromion:
            back=[front[n],*back,front[0]]
        else:
            back=[add(body(pi-span,z)),*back,add(body(pi+span,z))]
        if row:
            connect(old_f,front)
            connect(old_b,back)
        else:
            faces.append(tuple(reversed(front[:-1]+back[:-1])))
        if pit<=z<=acromion:
            rims[0].append((front[n],back[0]))
            rims[1].append((front[0],back[n]))
        old_f,old_b=front,back
    faces.append(tuple(front[:-1]+back[:-1]))
    for side,rim in zip((1,-1),rims):
        # Start at the top of the shoulder. From there the two halves of
        # the opening correspond to anterior and posterior muscle fibres.
        border=[a for a,b in reversed(rim)]+[b for a,b in rim[1:-1]]
        assert len(border)==2*m and len(set(border))==len(border)
        def point(s,a,shave=0):
            p=on_arm(s,a,shave)
            if side<0:
                p.x=-p.x-4.33*bell(p.z,499,36)-3.39*bell(p.z,456,22)-2.49*bell(p.z,428,13)
            return p
        def path(i,idx):
            a=TAU*i/(2*m)
            ca,sa=cos(a),sin(a)
            under=max(0,-ca)**2
            top=max(0,ca)**3
            p=point(24-12*ca+7*under,a)
            p.x+=side*(1.11*under-.69*top)
            p.y+=.27*sa-1.13*max(0,sa)**2
            p.z+=3.12*under-1.54*top+1.23*sa**2
            q=point(40-10*ca+1.39*under,a)
            q.y+=.93*sa
            q.z-=1.63*top
            r=point(52-5.61*ca,a)
            return catmull([coords[idx],p,q,r,point(59,a)],5)[1:]
        paths=[path(i,idx) for i,idx in enumerate(border)]
        prev=border
        for j,ring in enumerate(zip(*paths)):
            line=[]
            for i,p in enumerate(ring):
                ca=cos(TAU*i/(2*m))
                tint=.048*(j/19)+.124*max(0,-ca)**4*g(j-3,9)
                line.append(add(p,(1-.56*tint,.97-tint,.954-tint)))
            connect(prev,line,True)
            prev=line
        for s in (61,63,65,67,69,71):
            line=[add(point(s,TAU*i/(2*m),-max(0,s-64)*.31),(.972,.901,.892)) for i in range(2*m)]
            connect(prev,line,True)
            prev=line
        faces.append(tuple(prev))
    # Relax across the shared loop, preserving the fit at the halter, the
    # armband and the small underarm arch.
    xyz=np.asarray(coords)
    x,y,z=xyz.T
    quad=np.asarray([f for f in faces if len(f)==4])
    u=quad.ravel()
    v=np.roll(quad,1,1).ravel()
    i,j=np.r_[u,v],np.r_[v,u]
    weight=np.clip((abs(x)-24)/13,0,1)*np.clip((83-abs(x))/17,0,1)*np.clip((z-525)/8,0,1)
    weight*=np.clip((37-abs(y))/14,0,1)
    counts=np.bincount(i,minlength=len(xyz)).clip(1)
    for _ in range(12):
        avg=np.column_stack([np.bincount(i,weights=w[j],minlength=len(xyz))/counts for w in xyz.T])
        xyz+=(avg-xyz)*(.46*weight[:,None])
    # Use a wider blend at the top of the deltoid. Preserve the inner
    # edge of the armhole and the radial width under the binding.
    shoulder=np.exp(-((abs(x)-46)/19)**4-((z-569)/19.6)**4)
    shoulder*=np.clip((abs(x)-25)/11,0,1)*np.clip((z-541)/10,0,1)
    for _ in range(21):
        avg=np.column_stack([np.bincount(i,weights=w[j],minlength=len(xyz))/counts for w in xyz.T])
        xyz+=(avg-xyz)*(.49*shoulder[:,None])
    # Carry the ridge across the joined loops. Preserve the narrow dip
    # behind the clavicle, then ease over the lateral head of the deltoid.
    d=abs(x)
    def bell_at(q,r):
        return np.exp(-(q/r)**2)
    front=np.clip((y-4.)/13.,0,1)
    crest=575.4+.078*d-.0092*(d-35)**2
    outer=np.clip((d-32)/12,0,1)
    slope=bell_at(d-44,13.8)*outer*front
    y+=slope*(1.03*bell_at(z-crest,4.32)-.52*bell_at(z-crest-5,3.1))
    y+=1.13*outer*front*bell_at(z-561,9.75)*bell_at(d-49,10.13)
    y-=.93*outer*front*bell_at(z-565+.93*(d-57),9.7)*bell_at(d-58,9.8)
    z+=outer*bell_at(z-581,10.6)*bell_at(y-4,19)*(
        1.46*bell_at(d-55,8.62)-1.07*bell_at(d-41,8.34))
    # Tuck the hidden neck termination inside the portrait mesh.
    inside=np.clip((z-595.7)/6.3,0,1)
    x-=x*.31*inside**2
    y-=(y+3)*.32*inside**2
    patch('skin',xyz.tolist(),faces)
    parts['skin'][3][-len(colors):]=colors
anatomical_mesh()

# The front and rear panels join each other at the sides of the neck
# and flow into a single ring. No overlapping rim across the clavicles.
join=591.65
def edge_angle(z,rear):
    levels=[530,537,544,551,559,569,578,582,585,587,589,590.5,join]
    angles=[1.31,1.22,1.065,.936,.828,.713,.629,.637,.749,.897,1.092,1.301,pi/2]
    # Interpolate the armhole as a curve rather than a set of straight cuts.
    j=min(max(bisect_left(levels,z)-1,0),len(levels)-2)
    u=min(1.,max(0.,(z-levels[j])/(levels[j+1]-levels[j])))
    a,b,c,d=angles[max(0,j-1)],angles[j],angles[j+1],angles[min(j+2,len(angles)-1)]
    return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))+.058*rear*(1-ease((z-579)/11))

def fabric(a,z,lift=0):
    p=body(a,z)
    collar=ease((z-582)/13)
    # Welt at the opening only. Small tension folds run diagonally
    # through the base of the neck, weakening under the cords.
    ripple=.19*sin(.93*z+2.18*a)*g(z-594,4.23)
    ripple+=.175*sin(.42*z-4.15*a+.4)*g(z-589,6.73)
    ripple+=.15*cos(18*a+z*.23)*g(z-558,17)
    d=.99+.43*collar+lift+ripple+.52*g(z-570,5)*g(abs(sin(a))-.68,.09)
    d+=.47*g(z-595.8,3.6)*abs(sin(a))**3
    # Allow for the splay of the neck behind both ears.
    d+=2.36*g(z-595.12,3.44)*g(abs((a+pi)%TAU-pi)-2.11,.61)
    p.x+=sin(a)*d+.42*collar
    p.y+=cos(a)*d
    p.z+=.52*g(z-586,3.7)+ease((z-599)/7)*(.22*sin(3*a)-.53*cos(a))
    return p

def halter():
    count=48
    zvals=[*np.linspace(530,577,23),*np.linspace(579,585,6),586,587,588,589,
           589.75,590.5,591.09,join,*np.linspace(592.37,605.8,17)]
    points=[];quads=[];pigments=[]
    edges=[[],[],[],[]]
    def row(z,i,rear):
        a=(2*i/count-1)*edge_angle(z,rear)+pi*rear
        p=fabric(a,z)
        points.append(tuple(p))
        pigments.append((1+.073*sin(5*a+.09*z))*(.95+.07*g(z-577,13)))
        return len(points)-1
    for j,z in enumerate(zvals):
        front=[row(z,i,0) for i in range(count+1)]
        back=[row(z,i,1) for i in range(1,count)]
        if z>=join:
            back=[front[-1],*back,front[0]]
        else:
            back=[row(z,0,1),*back,row(z,count,1)]
        if z<=join:
            for side,k in zip(edges,[front[0],front[-1],back[0],back[-1]]):
                side.append(V(points[k]))
        if j:
            for old,new in zip(prev,(front,back)):
                for i in range(count):
                    quads.append((old[i],old[i+1],new[i+1],new[i]))
        prev=front,back
    patch('yoke',points,quads)
    parts['yoke'][3][-len(pigments):]=pigments
    for edge in edges:
        line('binding',edge,.384,6,.95)
    # Fine self-binding, with the stitches set into the high edge.
    cord('binding',lambda t:fabric(TAU*t,605.8,.03),.49,96,.9,7)
    running(lambda t:fabric(TAU*t,604.68,.078),64,.079,.409)

palette.update({'binding':('211D1E',.56,.02),'necklace':('341D19',.386,.09)})
halter()

def pendant():
    # Loop on a fine dark cord. Keep the chain and bezel just above
    # the fabric so the facets remain visible from both sides.
    def path(a):
        # Intersect each meridian with the V formed under the weight of
        # the stone. Sampling by angle alone gives an S curve at the collar.
        sign=1 if a>=0 else -1
        theta=sign*min(pi/2,abs(a))
        lo,hi=572.5,593.1
        for _ in range(15):
            h=(lo+hi)*.5
            p=fabric(theta,h,.71)
            d=abs(p.x)
            if p.z<572.6+.766*d+.0031*d*d:lo=h
            else:hi=h
        bend=ease((abs(a)-pi/2)/(pi/2))
        return fabric(a,h+(594.2-h)*bend,.71)
    for s in (-1,1):
        route=[path(s*i*pi/84) for i in range(85)]
        for _ in range(9):
            route=[route[0]]+[a*.22+b*.56+c*.22 for a,b,c in zip(route,route[1:],route[2:])]+[route[-1]]
        line('necklace',route,.56,8,.95)
    center=path(0)+V((0,1.21,-2.13))
    def loop(h,w,r,material,place):
        line(material,[place+V((w*cos(i*TAU/40),0,h*sin(i*TAU/40)))
                       for i in range(41)],r,6,1)
    loop(1.21,.71,.253,'gilt',center+Z*2.83)
    # Pear cut gemstone, a dark bezel and bead prongs.
    base=center+Y*.68
    contour=[(0,3.22),(.56,2.09),(1.78,.85),(2.12,-.36),
             (1.89,-1.64),(1.14,-2.42),(0,-2.72),(-1.14,-2.42),
             (-1.89,-1.64),(-2.12,-.36),(-1.78,.85),(-.56,2.09)]
    def ring(scale,depth):
        return [base+V((x*scale,depth-.48*z*scale,z*scale)) for x,z in contour]
    across([ring(1.13,-1.12),ring(1.21,-.37),ring(1.16,.18),ring(.87,.39)],'gilt')
    across([ring(1.,.16),ring(.91,.72),ring(.52,1.39)],'garnet',tint=1.32)
    for i in (0,3,5,7,9):
        oval('gilt',ring(1.04,.48)[i],(.32,.34,.39),n=8,rings=5)
    for i in (2,10):
        oval('gilt',path((i-6)*.017),(.52,.64,.66),n=8,rings=5,tint=.79)
pendant()
