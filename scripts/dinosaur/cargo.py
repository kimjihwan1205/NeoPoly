"""Caravan panniers, knotted valise, saddle bags and tail padding.
Coordinates here are (across the back, along the spine, down), in sheet pixels.
"""
exec((model_dir/'tools.py').read_text())
palette.update({'sack':('403029',.611,.008),'satchel':('63272D',.575,.016),
                'cloth':('6E592F',.846,.004),'cushion':('2D2A31',.713,.019),
                'parcel':('563728',.679,.009),'latigo':('422119',.586,.009)})
treatment_overrides.update({'sack':('nappa',57),'satchel':('hide',39),'cloth':('linen',48),
                            'cushion':('nappa',44),'parcel':('hide',63),'latigo':('hide',41)})


def ring(surface,t,n):
    return [surface(t,TAU*i/n) for i in range(n)]


def wind(material,rows,grain,values):
    """Keep the edge of a folded lip and the cloth lining on the same mesh."""
    across(rows,material,grain)
    n=len(rows[0])
    parts[material][3][-n*len(rows):]=[value for value in values for _ in range(n)]


def welting(points,r=.55,mat='latigo',tint=1):
    tube(mat,points+[points[0]],r,6,tint)


def sewing(points,mat='thread',step=2.72,r=.207,tint=.79):
    """Short running stitches following arc length on a turned seam."""
    p=[V(q) for q in points]
    skip=.25
    for a,b in zip(p,p[1:]):
        length=(b-a).length
        if length<.001:continue
        while skip<length:
            start=a.lerp(b,skip/length)
            end=a.lerp(b,(skip+step*.54)/length)
            tube(mat,[start,end],r,4,tint)
            skip+=step
        skip-=length


def ridge(d,w):
    # A tension valley and the narrow bulge on its slack side.
    return .57*g(d-w*1.31,w*1.18)-g(d,w)


# The saddle roll lies crosswise. The packed ends are shorter at the lower
# corners, where they turn under the straps of the two hanging satchels.
def parcel(t,a,offset=0):
    c,q=sq(cos(a),.58),sq(sin(a),.59)
    end=abs(t)
    radius=max(.0001,1-end**5.2)**.28
    flank=ramp((end-.43)/.49)
    u=459.6+42.67*c*radius
    v=420.13+19.46*q*radius-2.82*c
    cinch=u-445-.43*(v-408)-1.8*cos(3.4*t)
    fold=1.97*ridge(cinch,2.29)
    fold+=1.58*ridge(u-456-.78*(v-421)+4*cos(3.7*t),2.43)
    fold+=1.63*ridge(v-410+.117*(u-464)+1.58*cos((u-461)*.14),2.23)*flank
    fold+=.67*cos(9*t+3*a)+.52*sin(5*a-7.26*t)+.37*sin(16*t-9*a)
    fold+=1.46*ridge(u-465-.16*t+3.47*cos(4.6*t),2.74)*g(v-400,8.97)
    fold+=1.21*ridge(u-473+3.18*sin(4.9*t),2.06)*g(v-401,9.14)
    fold+=1.53*ridge(u-488+5*t,2.97)*g(v-405,10)
    # Fold the two broad corners under the squared end panel.
    x=34.42*t*(1-.082*c*c)
    gather=1.96*ridge(v-413+.181*(u-456),2.63)+1.88*ridge(u-446-.53*(v-409),2.46)
    gather+=1.73*ridge(u-434-.77*(v-411),2.92)+1.63*ridge(u-475+.77*(v-416),2.93)
    x+=t*flank*(1.18*sin(2*a+1.8*t)+1.23*gather)
    x+=offset*t**3
    return V((x,u+c*(fold+offset)*radius,v+q*(fold+offset)*radius+.77*t))


levels=[sin((j/40-.5)*3.135) for j in range(41)]
wind('parcel',[ring(parcel,t,48) for t in levels],X,[1-.17*abs(t)**6 for t in levels])
for s in (-1,1):
    welting([parcel(.918*s,TAU*j/60,.22) for j in range(60)],.62,'lining',.81)
# Cut the narrow binding against the actual surface so it stays seated
# even where a pair of creases meet above the turned end of the parcel.
bundle=BVHTree.FromPolygons(parts['parcel'][0],parts['parcel'][1])
def harness(a):
    d=V((sin(a),0,-cos(a)))
    p=V((0,454.9-10.27*cos(a),420.1))
    hit=bundle.ray_cast(p+d*62,-d,62)[0]
    return hit+d*.69
path=[harness(a) for a in np.linspace(-2.06,2.06,69)]
def away(p):
    return V((p.x,0,p.z-420.1)).normalized()
strip('latigo',path,1.23,.694,away,1.29)
sewing([p+Y*.71+away(p)*.68 for p in path],r=.151,tint=.76)

# The mouth of the dark valise faces the cantle. Loft elliptical sections
# backward from the throat to the seat, then return across the sagging end.
# Each station is a column, centre height, half breadth and half depth.
valise_stations=catmull([(509,411.3,4.35,4.23),(511,411.1,5.77,5.02),
    (515,411.7,14.2,9.71),(524,412.6,26.1,17.23),(537,413.9,33.8,23.52),
    (552,416.9,38.2,27.33),(565,419.6,38.1,26.83),(577,423.6,35.7,23.36),
    (588,428.2,29.41,18.32),(594,431.5,22.33,12.11),(596.24,433.4,11.61,7.62),
    (596.63,434.83,2.78,2.19)],4)


def valise(station,a,d=0):
    u,z,w,h=station
    # The drawstring gathers folds into a narrow mouth. Varying widths
    # of the pleats let long highlights travel along the grain of the hide.
    bias=(u-509)/88
    c,q=sq(cos(a),.902-bias*.21),sq(sin(a),.892-bias*.26)
    phase=a+.087*sin(2*a+.068*u)+.24*bias
    ripple=1.81*cos(9*phase+.38)+.97*sin(6*phase-.42)+.64*cos(15*phase+.15)
    deep=g((sin(4*phase+.32)),.294)
    pulls=(ripple-1.35*deep)*(1.26*g(u-531,25)+.24)*ramp((u-507)/9)
    pulls+=.71*ridge(z+h*q-416+.047*(u-525),1.93)*g(u-548,24)
    pulls+=1.17*ridge(z+h*q-429+1.61*cos(c*4),2.62)*ramp((u-570)/18)
    # A round lace compresses the belt line, on a slant in side view.
    drag=u-561.62+.323*(z+h*q-414)-1.17*cos(a*3+.22)
    pulls+=1.4*ridge(drag,2.26)
    pulls+=.28*sin(3.7*a+.22*u)+.24*cos(6.35*a+.48*u)
    return V(((w+pulls+d)*c+.94*sin(4.73*bias),
              u+.65*q*ramp((u-578)/18)+.76*sin(4*a)*g(u-595,7),
              z+(h+pulls+d)*q+.83*c*g(u-552,32)))


wind('sack',[ring(valise,t,64) for t in valise_stations],Y,
     [.984-.216*g(t[0]-511,7)-.136*g(t[0]-592,14) for t in valise_stations])


def cinch(a):
    # Solve for the actual cut of the oblique lace on the loaded sack.
    rows=valise_stations
    for first,last in zip(rows[12:32],rows[13:33]):
        def depth(row):
            p=valise(row,a)
            return p.y-561.62+.323*(p.z-414)-1.17*cos(a*3+.22)
        v=depth(first)
        w=depth(last)
        if w>=0:
            t=min(1,max(0,-v/(w-v)))
            return valise([x+(y-x)*t for x,y in zip(first,last)],a,1.87)
    return valise(rows[20],a,1.87)


tie=[cinch(TAU*i/72) for i in range(72)]
welting(tie,1.12,'latigo',1.19)
p=cinch(-pi/2)
tube('latigo',[p+V(k) for k in [(-2,-1,.52),(-2.05,.19,-.8),(-.5,1.21,-1.7),
    (.82,1.18,-1.3),(2,.82,.16),(1.8,-.5,.57),(-.31,-1.87,-.14),(-1.7,-2.64,-1.74)]],.94,7,smooth=3)
tube('latigo',[p+V(k) for k in [(0,-.13,.1),(.45,.6,-2.11),(1.57,2.79,-1.34),(2.13,4.4,.53)]],.86,7,smooth=3)
for j in (-1,1):
    torus('latigo',V((0,509.5+j*.77,411.13)),X*5.18,Z*4.71,1.05,23)
    loft('sack',[(0,510.6,411,4.12,3.1),(j*.42,508.4,411+j*1.47,3.61,1.87),
         (j*.88,506.2,411+j*3.16,4.94,2.47),(j*.87,504.96,411+j*4.09,4.92,2.71)],n=14,first=X,smooth=2)
    oval('darkLeather',(j*.83,504.66,411+j*4.16),(3.74,1.11,1.79),n=12,rings=5,tint=.42)

# Paired side packs are built in the same drafting frame as the saddle.
exec((model_dir/'cargo_sides.py').read_text(),globals())
# Paired padded collars embrace the tail rather than sitting across it.
skin=BVHTree.FromPolygons(parts['scales'][0],parts['scales'][1])
# A stitched pad carries all six side pieces across the back. The two
# straps dive under the flap and continue over the top bundle.
def base(u,a,d=0):
    p=V((0,u,512-.23*(u-430)))
    direction=V((sin(a),0,-cos(a)))
    return skin.ray_cast(p,direction,160)[0]+direction*(2.4+d)
rows=[[base(396+i*8,(j/24)*(.99+.09*sin(i*.42))) for j in range(-24,25)] for i in range(26)]
shell('felt',rows,lambda p:V((p.x,0,p.z-490)),4,.88)
for s in (-1,1):
    tube('darkLeather',[row[0 if s<0 else -1] for row in rows],1.23,6)
    for k in (-1,1):
        u=439+k*15.8
        path=[base(u,s*t/23,1.63) for t in range(16)]
        path.extend([V((s*46.7,u,443.9)),V((s*51.2,u,450.8)),V((s*56.1,u,453.8))])
        strip('latigo',path,3.26,.79,lambda p:V((p.x,0,p.z-512)),1.26)
        sewing([p+Y*2.64+V((p.x,0,p.z-512)).normalized()*.79 for p in path],tint=.57)
exec((model_dir/'cargo_pannier.py').read_text(),globals())
for center in (606,623):
    def pad(a,u,r):
        p=V((0,center+u,484))
        d=V((sin(a),0,-cos(a)))
        return skin.ray_cast(p,d,84)[0]+r*d
    rows=[[pad(TAU*j/44,u,r) for j in range(44)] for u,r in
          [(-8.7,-1),(-8.3,4),(-7.2,6),(-5.6,7.4),(-3,8),(0,8.4),(4,8),
           (6.4,7),(8,5),(8.55,3),(8.44,-1.8),(-8.7,-1)]]
    across(rows,'cushion',Y,tint=1.02,cap_start=False,cap_end=False)
    tube('sack',[pad(TAU*i/44,-6.7,6.6) for i in range(45)],.67,5,tint=.76)
