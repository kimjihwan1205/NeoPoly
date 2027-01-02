"""Shared section frames, scale armour, claws and lashings.
X = front view pixel - 410, Y = side view pixel - 1150, Z = 260 - side row.
The right-hand profile and plan determine the wing sweep and tail curvature.
"""
palette.update({
    'scales':('353C32',.528,.065), 'fineScales':('454936',.491,.05),
    'carapace':('343B31',.474,.141), 'scoot':('524837',.524,.114),
    'edge':('827459',.467,.203), 'ivory':('D4B584',.411,.067),
    'horn':('484737',.394,.145), 'talon':('28251F',.311,.083),
    'membrane':('574838',.789,.013), 'vein':('493421',.672,.035),
    'groove':('271F18',.776,.028), 'oral':('371B1B',.433,.005),
    'tongue':('603334',.4,.012), 'gum':('653232',.443,.02),
    'ember':('D64631',.207,.113), 'iris':('5B1915',.276,.005),
    'pupil':('0D0806',.195,.004), 'strap':('532D29',.593,.029),
    'saddle':('57372D',.589,.012), 'lining':('331F1C',.71,.015),
    'wax':('A68664',.62,0), 'bronze':('86684B',.4,.58),
    'buckle':('89795F',.43,.655)
})
treatment_overrides.update({
    'scales':('reptile',37), 'fineScales':('reptile',22),
    'carapace':('keratin',31), 'scoot':('keratin',40), 'edge':('keratin',24),
    'ivory':('keratin',11), 'horn':('keratin',22), 'talon':('keratin',24),
    'membrane':('patagium',93), 'vein':('reptile',26),
    'strap':('hide',28), 'saddle':('hide',43), 'lining':('nappa',31),
    'buckle':('forged',14), 'tongue':('complexion',11)
})

def mix(x,y,t):return x+(y-x)*t
def sat(t):return min(1,max(0,t))
def smooth(t):
    t=sat(t)
    return t*t*(3-2*t)
def g(x,w):return exp(-(x/w)**2)
def ramp(ctrl,t):
    k=int(t*(len(ctrl)-1))
    k=min(len(ctrl)-2,max(0,k))
    u=t*(len(ctrl)-1)-k
    a,b,c,d=ctrl[max(0,k-1)],ctrl[k],ctrl[k+1],ctrl[min(len(ctrl)-1,k+2)]
    return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))
def curve(data):
    pts=[V(p) for p in data]
    return lambda t:ramp(pts,t)

def mirrored(start):
    for mat,(pts,faces,grain,tints) in list(parts.items()):
        ip,jp=start.get(mat,(0,0))
        n=len(pts)-ip
        if n==0:continue
        pts.extend([(-x,y,z) for x,y,z in pts[ip:]])
        grain.extend([(-x,y,z) for x,y,z in grain[ip:]])
        tints.extend(tints[ip:])
        faces.extend([[j+n for j in reversed(face)] for face in faces[jp:]])
        if mat in hair_uv:
            uv=hair_uv[mat]
            uv.update({j+n:uv[j] for j in range(ip,ip+n) if j in uv})
def mark():return {k:(len(d[0]),len(d[1])) for k,d in parts.items()}

def mesh_grid(mat,rows,tint=1,grain=Z,closed=False,shades=None,uv=None):
    n=len(rows[0]);m=len(rows)
    fs=[]
    for j in range(m-1):
        for i in range(n if closed else n-1):
            a=j*n+i;b=j*n+(i+1)%n
            fs.append((a,b,b+n,a+n))
    if closed:fs.extend([tuple(reversed(range(n))),tuple(range((m-1)*n,m*n))])
    start=len(parts[mat][0])
    patch(mat,[p for row in rows for p in row],fs,grain,tint)
    if shades is not None:parts[mat][3][start:]=shades
    if uv is not None and not args.quick:
        tex=hair_uv.setdefault(mat,{})
        for j,(i,count,perimeter,v,origin) in enumerate(uv):
            tex[start+j]=(i,count,perimeter,v,origin)

def sweep(mat,ctrl,n=14,sub=3,guide=X,tint=1,flute=0,edge=0,uv=False,warp=0):
    # Carry the previous section's basis through a moving tangent frame.
    data=catmull([list(d) if len(d)>4 else [*d,d[-1]] for d in ctrl],sub)
    ctr=[V(d[:3]) for d in data]
    rows=[];vals=[];tex=[]
    a=V(guide)
    perimeter=TAU*sum(.5*(d[3]+d[4]) for d in data)/len(data)
    length=0
    for j,(p,d) in enumerate(zip(ctr,data)):
        if j:length+=(p-ctr[j-1]).length
        tangent=(ctr[min(len(ctr)-1,j+1)]-ctr[max(0,j-1)]).normalized()
        a,b=normalize(tangent,a)
        t=j/(len(data)-1)
        row=[]
        for i in range(n):
            ph=i*TAU/n
            k=1+flute*(cos(5*ph+.42*t)+.47*sin(3*ph-1.7*t))
            k+=warp*sin(2*ph+t*9.8)*sin(t*pi)
            row.append(p+k*(a*(max(.025,d[3])*cos(ph))+b*(max(.025,d[4])*sin(ph))))
            vals.append(tint*(1+edge*(t-.4))*(1+.035*sin(j*.8+ph*2)))
            if uv:tex.append((i,n,perimeter,length,0))
        rows.append(row)
    mesh_grid(mat,rows,grain=(ctr[-1]-ctr[0]).normalized(),closed=True,shades=vals,uv=tex if uv else None)

def pipe(mat,pts,r=.38,tint=1,n=6,sub=1):
    radii=r if isinstance(r,(tuple,list)) else [r]*len(pts)
    sweep(mat,[(*p,w) for p,w in zip(pts,radii)],n,sub,guide=Y,tint=tint)

def horn(p,q,r,curve=Z,mat='horn',n=11,tint=1):
    p,q=V(p),V(q);w=q-p
    sweep(mat,[(*p,r*.78),(*(p+w*.115+curve*.081),r),
               (*(p+w*.42+curve*.36),r*.585),(*(p+w*.79+curve*.23),r*.217),
               (*q,.044)],n,2,flute=.056,tint=tint,edge=.49)

def shield(mat,base,tangent,normal,length,width,thick,tint=1,spine=0):
    """One convex, overlapping scute. Its rear point is the free end."""
    p=V(base);a=normal.normalized()
    b=(tangent-a*a.dot(tangent)).normalized();c=a.cross(b)
    rows=[];shades=[]
    for t,k,h in [(-.54,.15,0),(-.35,.74,.38),(-.05,1,.7),(.29,.77,.98),(.56,.046,1)]:
        row=[]
        for u,v in [(-1,0),(-.58,.62),(0,1),(.58,.62),(1,0),(.79,-.48),(0,-.63),(-.79,-.48)]:
            row.append(p+b*(t*length)+c*(k*width*u)+a*(thick*(h+v*.82)+spine*max(0,t)**2))
            shades.append(tint*(1+.41*t+.1*v))
        rows.append(row)
    mesh_grid(mat,rows,closed=True,shades=shades,grain=b)

# Each knot stores forward position, altitude, half width, upper and lower
# thicknesses, and local spine angle. These values also fit the saddle and girth.
knots=[
 (-338,36,.12,.12,.12,31),(-317,48,2.92,2.6,2.9,29),(-296,60,5.9,4.4,4.8,26),
 (-274,69.3,7.1,5.2,6.1,15),(-252,73.5,8,6.35,6.85,2),
 (-234,72,8.25,6.8,7.25,-12),(-216,66,8.9,7.4,8.36,-25),
 (-198,54,10.2,8.87,9.37,-35),(-177,38,11.3,10.4,10.6,-31),
 (-158,29,12.6,11.1,11.8,-19),(-138,25.4,13.4,11.98,12.95,-2),
 (-119,27.3,14.65,12.9,14.42,13),(-104,32.5,15.2,13.45,15.8,31),
 (-93,43.5,16.8,14.64,17.25,47),(-80,61,18.9,18.91,18.62,49),
 (-67,76,21.6,23.61,23.4,49),(-51,91,20.4,22.96,19.7,49),
 (-39,105,21.8,22.7,21.2,49),(-30,116,23.3,24.31,26.6,49),
 (-21,126,26.16,26.4,34.74,48),(-13,136,30.1,29.9,39.25,45),
 (-4,145,32.2,31.62,41.45,40),(6,153,33.8,31.2,43.9,33),
 (18,160.5,32.3,28.1,48.6,27),(30,166,28.8,25.35,50.1,22),
 (42,171,24.55,21.7,44.3,18),(55,174.95,19.9,17.7,31.7,11),
 (69,177,17.9,15.1,21.74,4),(83,177.1,16.9,13.8,16.45,-3),
 (97,175.25,15.7,12.63,15.54,-9),(109,172.12,14.3,11.05,13.8,-14),
 (119,168.5,12.57,9.7,12.24,-19),(126,165,7.7,6.5,9.42,-23)]
coarse=np.asarray(catmull(knots,6))
def spine(y):
    i=min(len(coarse)-1,max(1,int(np.searchsorted(coarse[:,0],y))))
    lo,hi=coarse[i-1],coarse[i]
    _,z,x,up,down,theta=lo+(hi-lo)*((y-lo[0])/(hi[0]-lo[0]))
    t=radians(theta)
    return V((0,y,z)),V((0,cos(t),sin(t))),V((0,-sin(t),cos(t))),x,up,down

def hide(y,a,h=0):
    center,D,N,x,up,down=spine(y)
    c,s=cos(a),sin(a)
    muscle=g(y+6,51)*(1.1*cos(4*a-.25)+.58*cos(8*a))
    k=muscle+.16*sin(5*a+y*.13)+.104*sin(11*a-y*.47)
    k*=smooth((y+328)/30)
    return center+X*((x+h+k)*s)+N*(((up if c>0 else down)+h+k)*c)

def normal_at(y,a):
    return X*sin(a)+spine(y)[2]*cos(a)
