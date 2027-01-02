"""High cantle flight saddle, layered caparison, girth, breast strap and reins."""
exec((model_dir/'common.py').read_text(),globals())

def band(guide,half=3.5,mat='strap',tint=1,n=32):
    """Leather with a rounded section, a bevel along either edge and piping."""
    def shape(t,v=0,h=0):
        p,normal=guide(t)
        D=guide(min(1,t+.002))[0]-guide(max(0,t-.002))[0]
        W=normal.cross(D).normalized()
        return p+normal*h+W*(v*half)
    section=[(-.97,.16),(-1,.6),(-.96,.86),(-.82,.98),(-.31,1.04),
             (.31,1.04),(.82,.98),(.96,.86),(1,.6),(.97,.16),(.88,-.15),(-.88,-.15)]
    mesh_grid(mat,[[shape(i/n,v,h) for v,h in section] for i in range(n+1)],tint,closed=True)
    for sign in (-1,1):
        pipe('wax',[shape(k/n,sign*.81,.98) for k in range(n+1)],min(.135,half*.07),.64,5)
    return shape

def eyelet(p,A,N,a,b,wire=.59,material='buckle',power=.66):
    A=(A-N*N.dot(A)).normalized()
    B=A.cross(N)
    pipe(material,[p+A*(a*sq(cos(i*TAU/24),power))+B*(b*sq(sin(i*TAU/24),power))
                   for i in range(25)],wire,1.04,7)

def stud(p,N,r=1.04):
    A,B=normalize(N,Z)
    oval('bronze',p,(r,r,.6*r),(A,B,N),n=10,rings=5,tint=1.19)
    pipe('buckle',[p+N*r*.56-B*r*.42,p+N*r*.56+B*r*.42],r*.082,1,5)

def blanket(t,v,h=0):
    # Lower edges flare over the roots of the wings. The rear lobes taper.
    s=-14+53*t+v*v*(3.1-7.2*t)-3.55*(1-abs(v))*(1-t)
    a=(.967+.166*sin(t*pi))*v
    depth=5.33+1.65*g(v,.35)+1.07*g(t,.17)-1.7*v*v+h
    return hide(s,a,depth)

def seat(t,v,h=0):
    # The rear cantle is laced onto a low, dished leather seat.
    width=13.3+5.17*(1-t)**2+1.27*sin(2*pi*t)
    y=ramp([-4,-2,1,5,11,17,22,25,27],t)
    z=ramp([216.6,213.1,211.8,210,209.5,209.1,209,211,215],t)
    y+=v*v*(4.5-9*t)
    side=(14.1+3.67*g(t,.17)+1.8*t**3)
    z-=side*(.49*v*v+.51*abs(v)**1.33)
    z-=.23*sin(39*t+v*2.5)*abs(v)**2
    return V((width*v,y,z))+V((.51*v,1.22*(1-2*t),1)).normalized()*h

def pad(f,material,depth,count=25):
    perimeter=[(i/12,0) for i in range(-12,13)]
    perimeter+=[(1,-.23*depth),(.994,-depth*.81)]
    perimeter+=[(i/12,-depth) for i in range(12,-13,-1)]
    perimeter+=[(-.994,-.81*depth),(-1,-.23*depth)]
    rows=[];shades=[]
    for j in range(count+1):
        t=j/count
        rows.append([f(t,v,h) for v,h in perimeter])
        shades.extend([(1.1-.31*v*v)*(1 if h==0 else .63) for v,h in perimeter])
    mesh_grid(material,rows,closed=True,shades=shades,grain=Y)
    for sign in (-1,1):
        pipe('lining',[f(i/36,sign) for i in range(37)],.77,1.24,7)
        pipe('wax',[f(i/36,sign*.91,.14) for i in range(37)],.19,.94,6)
    for t in [0,1]:
        pipe('saddle',[f(t,i/20) for i in range(-20,21)],.89,1.29,8)
        pipe('wax',[f(.034+t*.932,i/20,.12) for i in range(-20,21)],.19,1,6)
pad(blanket,'lining',3.9)
pad(seat,'saddle',3.42)
# The thick arched pommel and the rear hoop, with dark leather under the rim.
for t in [0,1]:
    pts=[seat(t,i/22,-2.7) for i in range(-22,23)]
    pipe('lining',pts,1.93,1.37,9)
    pipe('bronze',[seat(t,i/22,-4.12) for i in range(-22,23)],.62,.98,7)
    for i in [-.85,-.48,0,.48,.85]:
        stud(seat(t,i,-4.35),Y*(2*t-1),.98)
# A sculpted rear skirt bridges the raised cantle and the saddle blanket.
def skirt(t,v):
    q=blanket(.1,v*.77,.66)
    p=seat(.025,v,-2.71)
    p.y-=1.39
    return p.lerp(q,t)-Y*(sin(pi*t)*(1.2+2.9*v*v))
mesh_grid('saddle',[[skirt(i/13,j/12) for j in range(-12,13)] for i in range(14)],.73)
for j in [-1,-.91,0,.91,1]:
    pipe('lining' if abs(j)==1 else 'wax',[skirt(i/13,j) for i in range(14)],
         .89 if abs(j)==1 else .17,1,6)

# Three tapered, embossed plates protect the rear of the cantle. Their
# hollows follow the leather instead of flattening it under a rigid panel.
def back_plate(t,v,k,lift=0):
    r=.44+.175*k+.201*t+abs(v)**1.21*(.074-.18*t)
    w=v*(.97-.04*k-.066*t)
    h=.95+.48*sin(pi*t)+.69*g(v,.07)-.17*abs(v)+lift
    return skirt(r,w)+(Z*.78-Y*.626)*h
for k in range(3):
    rows=[]
    for i in range(10):
        t=i/9
        rows.append([back_plate(t,j/12,k,-.94*(j/12)**12-1*(t-.5)**8*256) for j in range(-12,13)])
    mesh_grid('buckle',rows,.87-.06*k)
    for t in [.12,.917]:
        pipe('bronze',[back_plate(t,j/12,k) for j in range(-12,13)],.39,.8,6)
    for v in [-.85,.85]:stud(back_plate(.52,v,k),V((.24*v,-.6,.8)).normalized(),.73)
for sign in [-1,1]:
    pipe('lining',[skirt(.21+.16*cos(pi*i/16),sign*.96*sin(pi*i/32)) for i in range(17)],.69,1.07,7)
    pipe('wax',[skirt(.191+.135*cos(pi*i/16),sign*.92*sin(pi*i/32)) for i in range(17)],.18,1,6)
    for j in range(7):
        t=j/7
        pipe('wax',[skirt(.101+.283*t,sign*.849),skirt(.124+.283*t,sign*.851)],.134,.86,5)

# Tapered bronze vamplates just behind the saddle, continuing down the spine.
for j in range(11):
    y=-13-j*5.65
    _,D,N,*_=spine(y)
    p=hide(y,0,5)
    shield('buckle',p,-D,N,12.3-j*.25,max(3,9.65-1.16*j),2.29-j*.085,.82,6)
    pipe('bronze',[p+N*2.04+D*4,p+N*3.23,p+N*3.77-D*5],[.34,.692,.23],1,6)

# The retaining band encircles the abdomen just above the thighs.
def girth(t):
    a=t*TAU
    y=-41.8-4.1*cos(a)
    h=4.23+2.22*g(sin(a),.26)*max(cos(a),0)-2.69*g(cos(a),.39)
    return hide(y,a,h),normal_at(y,a)
belt=band(girth,3.91,n=67)
for t in [.0,.5]:
    p,N=girth(t)
    A=spine(-42)[1]
    center=p+N*2.52
    eyelet(center,A,N,5.73,4.76,.84)
    pipe('bronze',[center+X*5,center-X*5.2],.53,1.32,7)
    for side in (-1,1):stud(belt((t+.061*side)%1,0,1.06),N)

start=mark()
# Seat supports and twin transverse plates above each wing.
for i in range(3):
    y=5+11.24*i
    a=.814+.052*i
    D=spine(y)[1]
    n=normal_at(y,a)
    p=hide(y,a,4.7)
    shield('buckle',p,n.cross(D),n,25.7,8.43,1.89,.81,6.2)
    horn(p+n,p+X*11.21-Y*5.36+Z*6.1,2.16,Y*3,'bronze',10,.88)
for i in range(2):
    p=V((35.61+i*7.24,23.75,172.17-i*1.13))
    d=V((1,-.32,.31)).normalized()
    n=V((-.15,.46,1)).normalized()
    shield('buckle',p,d,n,26.2,11.81,2.62,.92,4.1)
    pipe('bronze',[p-d*6+n,p+n*3.31,p+d*13+n*4.97],[.22,.64,.13],1,6,3)
    stud(p+n*3.9,n,.97)
def flap(t,v):
    p=seat(.012+.966*t,1,-1.4)
    q=blanket(.11+.812*t,.915-.242*(t-.5)**2,1.72)
    return p.lerp(q,v)+X*(1.26*sin(pi*v))+Z*(2.4*sin(pi*t)*sin(pi*v))
mesh_grid('strap',[[flap(i/20,j/11) for j in range(12)] for i in range(21)])
for t in [0,1]:
    pipe('saddle',[flap(t,i/11) for i in range(12)],.78,1.31,6)
for v in [.09,.81]:
    pipe('saddle',[flap(i/24,v) for i in range(25)],.56,1.19,6)
for i in [.096,.33,.67,.914]:
    stud(flap(i,.167),X,.82)
# A gusset closes the seam between the rear panel and the saddle flap.
rows=[]
for j in range(12):
    t=j/11
    row=[skirt(t,1).lerp(flap(0,t),i/8)+X*(1.13*sin(i*pi/8)) for i in range(9)]
    rows.append(row)
mesh_grid('lining',rows)
pipe('saddle',[flap(.05,.29),flap(.26,.21),flap(.54,.24),flap(.97,.44)],
     [.23,.71,.74,.26],1,8,5)

# Fit the harness to the actual varying transverse sections of the chest.
def fit(values):
    path=curve(values)
    def guide(t):
        y,a,h=path(t)
        return hide(y,a,h),normal_at(y,a)
    return guide
retainer=fit([(-41,1.62,2.24),(-31,1.78,2.58),(-15,1.96,4.13),(0,2.01,4.54),
              (16,2.024,4.37),(32,1.936,4.73),(43,1.73,3.71),(46,1.43,3.34),
              (42,1.09,5.21),(35,.83,6.4),(30,.54,7.6)])
strap=band(retainer,3.76,n=41)
for t in [.0,.067,.37,.64,.81,.87]:
    p,n=retainer(t)
    stud(strap(t,0,1.19),n,.86)
for t in [.107,.786]:
    p,n=retainer(t)
    A=(retainer(t+.02)[0]-p).normalized()
    q=p+n*1.91
    eyelet(q,A,n,3.63,4.44,.72)
    pipe('bronze',[q+A*3.81,q-A*4.27],.52,1.12,6)
# Narrow bridle, bronze ring and reins which pass below the cheek spurs.
bridle=fit([(32,.59,6.83),(44,.94,5.32),(57,1.4,4.13),(67,1.88,3.57),
            (73,2.1,3.09),(87,2.16,3.07),(99,2.018,2.81),(110,1.77,3.87),
            (118,1.68,5.54)])
rein=band(bridle,1.76,n=43)
for t in [.35,.913]:
    p,n=bridle(t)
    eyelet(p+n*1.73,Y,n,2.47,2.63,.58)
    stud(p+n*1.86,n,.9)
throat=fit([(62,1.72,4.13),(60,2.03,4.32),(57,2.42,3.74),
            (54,2.78,3.77),(53,pi,4.68)])
band(throat,1.94,n=21)
# Rolled leather straps fastened to the stirrup irons.
p=flap(.77,.87)
q=retainer(.93)[0]
hook=(p+q)*.5
eyelet(hook,X,Z,3.22,3.54,.79)
pipe('lining',[p,hook,q],1.62,.91,8,3)
mirrored(start)
