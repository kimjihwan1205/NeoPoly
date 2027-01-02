"""Briar bow and a tooled leather back quiver. Coordinates follow the front,
oblique and rear projections of the elf turnaround. +Y faces the archer.
"""
def sample(data,t):
    k=min(int(t*(len(data)-1)),len(data)-2)
    f=t*(len(data)-1)-k
    return [a+(b-a)*f for a,b in zip(data[k],data[k+1])]

def bell(x,r):
    return exp(-(x/r)**2)

# Unflexed bow. Keep the front silhouette nearly straight while the tips curl
# in depth. The wireframe plate shows a full limb behind the offset grip.
bow=catmull([
    # z, x, y, half breadth, thickness in the plane of draw
    (12.5,134,-115,.10,.16),(19,134,-118,2.28,2.10),
    (27,134.6,-125.5,4.2,4.2),(39,134.8,-139,5.78,5.3),
    (59,137.3,-154.6,6.65,6.26),(72,137.4,-162.7,5.05,5.77),
    (84,137.8,-169.8,6.23,6.50),(101,138.85,-175.6,5.06,5.31),
    (126,139.3,-180.6,5.64,5.88),(146,139.16,-182.7,5.37,5.37),
    (165,139.5,-185.9,5.5,5.25),(192,139.46,-188.2,4.7,4.55),
    (219,140.22,-185.9,5.61,5.86),(237,141.5,-183,6.16,6.32),
    (258,141.18,-181.5,5.42,5.59),(280,141.23,-176.2,6.47,6.61),
    (296,140.68,-170.91,5.58,5.89),(311,140.6,-163.6,6.96,6.24),
    (326,139.3,-153.88,5.82,5.31),(345,138.78,-138.2,5.69,5.31),
    (357,137.6,-125.5,4.32,4.02),(367,137.2,-117.65,2.66,2.21),
    (374,137.12,-115,.12,.23)],8)
def bow_section(z):
    for a,b in zip(bow,bow[1:]):
        if b[0]>=z:
            h=(z-a[0])/(b[0]-a[0])
            return [p+(q-p)*h for p,q in zip(a[1:],b[1:])]
    return bow[-1][1:]
def axis(z):
    x,y=bow_section(z)[:2]
    return V((x,y,z))
def frame(z):
    d=(axis(z+.63)-axis(z-.63)).normalized()
    a,b=normalize(d,X)
    return axis(z),a,b,d

# Buttress, lateral barbs, dorsal and ventral thorns. Sculpt each knot out of
# the same swept mesh: no separate horn bases, visible collars or cross seams.
knots=[
    (38,7,2.96,7.87,1.4),(59,8,.69,.98,5.89),
    (82,12,7.5,12.21,6.1),(101,7,.16,1.2,4.82),
    (123,9,6.5,8.91,2.46),(148,8,5.82,7.49,3.11),
    (165,8,1.32,5.64,.68),(177,8,1.60,6.31,4.1),
    (212,8,5.2,8.44,2.1),(223,7,2.21,4.16,5.1),
    (230,11,7.94,6.65,5.4),(253,8,1.32,8.93,4.12),
    (275,6,.55,.86,5.04),(281,11,8.53,11.47,2.21),
    (303,8,.68,8.60,.57),(325,8,1.49,7.11,1.29),
    (344,8,3.26,9.11,1.56)]
# Half-width tracing through the salient knots on the front plate. The
# sharp shoulders here are asymmetric: each thorn grows out of one side
# of its bud. Preserve the ridged cross-section between the two crests.
breadth=[
  (12.5,.1),(20,1.86),(26,2.76),(32,4.52),(36,6.3),(39,8),(44,6.67),
  (52,7.07),(63,8.27),(72,5.93),(77,6.34),(81,11.8),(83,13.65),(86,9),
  (92,6.68),(109,6.03),(116,7.34),(124,12.37),(128,6.73),(137,5.8),
  (144,6.33),(148,11.23),(150,9.76),(153,7.03),(168,5.57),(176,6.78),
  (190,5.79),(206,6.28),(209,7.03),(213,11.91),(216,6.26),(228,6.18),
  (231,12.98),(237,9.17),(245,6.9),(252,6.06),(265,7.24),(272,8.38),
  (281,14.56),(284,7.46),(292,6.41),(307,8.84),(313,7.79),(324,6.23),
  (335,7.45),(342,6.65),(345,9.84),(348,6.13),(357,5.85),(366,3.7),
  (372,2.03),(374,.19)]
samples=set([z for z,w in breadth]+list(range(14,374,3)))
for k,w,*_ in knots:
    samples.update(k+h*w for h in (-1,-.71,-.46,-.24,-.08,0,.082,.26,.51,.76,1))
rows=[];tints=[]
for z in sorted(samples):
    c,a,b,d=frame(z)
    rx,ry=bow_section(z)[2:]
    row=[]
    sign=1 if z>=193 else -1
    for i in range(32):
        theta=TAU*i/32
        u,v=cos(theta),sin(theta)
        channel=sin(7*theta+.038*z+.76*sin(.082*z))
        grain=channel*.041+.018*sin(13*theta-.031*z)+.031*sin(theta*4+z*.23)
        p=c+(a*rx*sq(u,.94)+b*ry*sq(v,.94))*(1+grain)
        crest=0
        for k,w,lateral,outer,inner in knots:
            if abs(z-k)>w*1.33:continue
            h=(z-k)/w
            ridge=bell(h,.68)
            p+=(a*u+b*v)*ridge*(.77+.19*channel)
            for m,size in ((a,lateral*(1+.069*cos(k))),(-a,lateral*(1-.079*cos(k))),
                           (-b,outer*1.19),(b,inner*1.29)):
                dot=(u*a+v*b).dot(m)
                if dot<.38:continue
                r=sqrt(.0006+h*h+(1-dot)*2.3)
                bump=max(0,1-r)**2.07
                spike=size*bump
                p+=m*spike+d*(sign*spike*((.056 if m in (a,-a) else .31)*bump+.056*sin(k)))
                crest+=spike
        row.append(p)
        mottling=.096*sin(.14*z+3*theta)+.087*sin(.345*z+5*theta+.62*channel)
        tint=(.794+.174*channel+1.31*mottling+.063*crest+.072*sin(1.71*z+theta*13))
        tints.append((tint,.983*tint,1.05*tint))
    goal=float(np.interp(z,*zip(*breadth)))
    left=min(p.x for p in row)
    right=max(p.x for p in row)
    for p in row:
        edge=right-c.x if p.x>=c.x else c.x-left
        u=(p.x-c.x)/edge
        p.x+=u*(goal-edge)*(.92-.42*(1-u*u))
        p.x+=.48*bell(z-63,12)+.49*bell(z-295,25)+.29*bell(z-337,15)
    rows.append(row)
across(rows,'bow')
parts['bow'][3][-len(tints):]=tints

# Broken growth ridges run away from each bur into the grain. Their ends
# taper into the limb rather than stopping in an obvious open line.
levels=sorted(samples)
for i,(z,width,*_) in enumerate(knots):
    for k in range(3):
        angular=(i*11+k*10+2)%32
        start=np.searchsorted(levels,z)-int(5+2*sin(i*3+k))
        vein=[row[angular].lerp(row[(angular+1)%32],.34+.29*sin(j*.44))
              for j,row in enumerate(rows[start:start+12])]
        line('bow',vein,[.042+.313*sin(j*pi/(len(vein)-1)) for j in range(len(vein))],
             5,.57 if k else 1.11)

# Carve the shoot into the open riser on the belly side of the bow.
# Its roots grow straight across to meet the limb, leaving a clear hand slot.
for s in (-1,1):
    loft('bow',[(139.93,-186,193+s*28,5.8,6.21),
                (139.66,-181.4,193+s*27.6,6.25,6.29),
                (139.68,-174.1,193+s*28.8,6.5,7.4),
                (139.7,-168,193+s*30.86,4.71,4.9),
                (139.4,-163,193+s*33.1,2.18,2.22),
                (139.51,-155.43,193+s*36.94,.075,.071)],14,first=X,smooth=3,tint=.774,wave=.076)
    loft('bow',[(139.71,-172,193+s*15,3.41,3.84),
                (139.72,-172.61,193+s*20,4.42,4.95),
                (139.83,-174.46,193+s*24,5.48,6.93),
                (139.74,-175,193+s*29,5.78,6.02)],14,axis=Z,smooth=2,tint=.76,wave=.043)
loft('darkLeather',[(139.72,-172,193+z,w,w*1.116)
                    for z,w in ((-25,4.91),(-22,4.99),(-14,4.5),(0,4.1),(14,4.47),(22,4.94),(25,4.87))],
     16,axis=Z,smooth=3,tint=.63)
# The hide is a continuous spiral with a folded edge, not stacked rings.
wrap=[]
for i in range(185):
    u=i/184
    h=38*u-19
    a=TAU*u*10.6
    r=4.22+.674*(h/19)**2
    wrap.append([V((139.72+(r+k)*cos(a),-172+(r*1.116+k)*sin(a),193+h+j))
                 for j,k in [(-1.84,-.4),(-1.72,.38),(-1.28,.57),(1.47,.34),(1.91,-.38)]])
across(wrap,'leather',Z,.32)
for side in (-1,1):
    for i in range(3):
        z=193+side*(19.66+i*1.12)
        rows=[V((139.72+5.07*cos(t),-172+5.58*sin(t),z+.13*sin(t))) for t in np.linspace(0,TAU,20)]
        line('darkLeather',rows,.606,6,.712+i*.18)
for z in (27,357):
    c,a,b,d=frame(z)
    for j in range(4):
        loop=[]
        for i in range(25):
            ang=TAU*i/24
            h=(j-1.5)*.83
            r=4.6+h*(1 if z<193 else -1)*.139
            loop.append(c+(a*cos(ang)+b*sin(ang))*r+d*h)
        line('darkLeather',loop,.49,5,.72 if j%2 else 1.14)
# String, spliced eyes and a finely served nocking point.
nocks=[axis(z)+Y*3.06 for z in (27,357)]
line('seam',nocks,.391,7,.43)
for z,nock in zip((27,357),nocks):
    s=1 if z<193 else -1
    c,a,b,d=frame(z)
    for side in (-1,1):
        line('seam',[nock+Z*s*6,c+b*4.54+a*side*2.16,c+b*2.92+a*side*4.12,
                     c+a*side*4.98,c-b*3.03+a*side*3.9,c-b*4.98],.38,6,.58,smooth=2)
    line('darkLeather',[nock+Z*s*5,nock+Z*s*9],.644,7,.92)
mid=nocks[0].lerp(nocks[1],.5)
line('darkLeather',[mid-Z*9.7,mid+Z*9.7],.574,6,.79)
for z in (-1.2,1.2):line('seam',[mid+Z*(z-.43),mid+Z*(z+.43)],.756,7,.64)

# The seam sweeps from the point, over the lumbar curve, and out to the
# scalloped shoulder opening. Cross-sections are measured horizontally: a
# single axis-aligned extrude would miss the swell over the shoulder blade.
sheath=catmull([
    # centre x, y, z, half-width, depth
    (16.2,-49.7,427.8,2.8,2.37),
    (17.93,-49.7,429.6,6.33,3.71),
    (21.7,-49.85,436.9,10.54,6.13),
    (24.6,-49.83,451,12.65,8.69),
    (23.3,-49.87,470,15.21,9.8),
    (20,-49.16,488,17.9,10.53),
    (12,-50,507,20.3,10.16),
    (-2.25,-51.5,524,21.5,10.89),
    (-18.2,-51.7,541,22.02,10.6),
    (-33.6,-49.1,557,23.89,10.40),
    (-43.9,-45.95,572,24.17,10.24),
    (-49.91,-43.86,586,24.21,10.28),
    (-51.73,-43.07,595,25.9,10.18),
    (-51.89,-42.6,602.4,26.74,10.4)],6)
def q(t,angle,depth=0):
    x,y,z,w,h=sample(sheath,t)
    u,v=cos(angle),sin(angle)
    # Both lips dip at the centre. The inner horn rises toward the ear.
    z+=(8.95*u+12.2*u*u-6.59)*t**8
    offset=depth+.194*sin(6*angle-2.4*t)*sin(pi*t)
    return V((x+(w+offset)*u,y-(h+offset)*v,z))
def rim(t,d=0):
    return [q(t,i*TAU/44,d) for i in range(44)]

# Fold the actual hide over the rolled mouth and down into the shadow.
wall=[rim(i/60) for i in range(61)]
wall.extend([rim(1,-.42),rim(.998,-1.39),rim(.992,-1.98),
             rim(.977,-2.21),rim(.94,-2.24),rim(.895,-2.26),rim(.84,-2.29),rim(.80,-2.30)])
across(wall,'quiver',V((-.45,0,1)))
for j in range(len(wall)):
    for i in range(44):
        u=j/60
        a=i*TAU/44
        shade=.81+.071*cos(6*a-3*u)+.047*sin(9*a+u*5)
        if j>61:shade*=max(.19,(65.6-j)/4.4)
        parts['quiver'][3][(j-len(wall))*44+i]=(shade*.98,shade*1.06,shade*1.14)
for t,d,r,tint in ((.972,.07,.56,1.46),(.989,.16,.48,.67),(1,-.2,.73,1.21)):
    loop=rim(t,d)
    line('quiver',loop+[loop[0]],r,7,tint)

# Tool the grain along the curve. The rear face has a broad folded ridge
# with a row of close-set, slanted overlapping stitches on the outside.
def rail(t):
    return 1.83-.62*bell(t-.235,.249)+.08*sin(7*t)
for off,r,h,light in [(-1.46,.46,.11,1.29),(-1.32,.32,.14,1.44),(-.39,.47,.05,1.34),
                     (-.26,.36,.12,.62),(-.17,.49,.18,1.30),(.47,.47,.12,1.37),
                     (.57,.29,.14,.54),(.67,.51,.1,1.27),(1.04,.37,.12,1.28)]:
    line('quiver',[q(t,rail(t)+off,h) for t in np.linspace(.09,.967,49)],r,6,light)
def ridge(t,a,h=0):return q(t,rail(t)+a,h)
across([[ridge(t,a,h) for a,h in [(-.13,-.3),(-.134,.85),(-.085,1.35),(.05,1.4),
                                   (.109,.93),(.12,.23),(.38,.67),(.426,.35),(.44,-.24)]]
        for t in np.linspace(.147,.967,53)],'quiver',V((-.44,0,1)),.72)
for i in range(30):
    t=.295+.0222*i
    # Wide flat leather lace, each return tucked below the seam.
    rows=[]
    for a,h in [(.037,.97),(.097,1.39),(.202,1.52),(.348,1.18),(.406,.14)]:
        u=t+.018*a
        rows.append([ridge(u+v,a,h+w) for v,w in
                     [(-.0054,-.19),(-.0051,.29),(-.0021,.52),(.0041,.47),(.0058,.19),(.0052,-.28)]])
    across(rows,'quiver',X,1.17+.15*sin(i*7))
# Embossed return curled into the tail of the quiver.
for off,h,rad,col in [(.04,.03,1.04,.55),(0,.43,.89,1.35)]:
    path=catmull([(.967,-.43),(.861,-.57),(.61,-.94),(.45,-.84),(.34,-.67),(.24,-.45),(.174,-.16),
                  (.154,.221),(.179,.58),(.213,.53),(.215,.31),(.198,.28)],5)
    line('quiver',[ridge(t,a+off,h) for t,a in path],
         [rad*(.21+.86*sin(pi*i/(len(path)-1))**.48) for i in range(len(path))],7,col)

# Braces join the casing to the underarm sling and back crossband.
# Keep the waist tab flat against the rib cage, then turn it out to meet
# the quiver on the folded return. Its cut edges follow the leather bends.
def brace(records):
    rail=catmull(records,4)
    rows=[]
    for i,(x,y,z,width) in enumerate(rail):
        tangent=V(rail[min(i+1,len(rail)-1)][:3])-V(rail[max(i-1,0)][:3])
        side,normal=normalize(tangent.normalized(),X)
        rows.append([V((x,y,z))+side*(w*width)+normal*h for w,h in
                     [(-1,.62),(-.94,1.08),(.94,1.08),(1,.62),(1,-.58),(.95,-.92),(-.95,-.92),(-1,-.58)]])
    across(rows,'leather',Z,.56)
    for k in (1,2):
        line('darkLeather',[row[k] for row in rows],.36,6,.87)
brace([(0,-46,515,6),(0,-37.8,517,6),(0,-31.6,520,6),(0,-30.97,526,6),
       (0,-33.9,531.3,6),(-1,-41,534.1,6),(-3,-45,535,6)])
brace([(22.4,-45,462,5.82),(22.4,-40.2,464,5.82),(22.23,-30.3,466.77,5.82),
       (22.15,-23.75,470.6,5.82),(22,-22.26,476.47,5.82),(22,-22.74,482.5,5.82),
       (22,-26.4,488.01,5.81),(22,-40.35,491.17,5.81),(22,-44.8,491.8,5.81)])
# The belts pass through the two folded tabs. Deep, stitched saddle pads
# hold them clear of the case where the brace would otherwise collapse.
for x,z,y,offset in ((0,525,-36.7,-5.91),(22.28,477.6,-29.2,-13.71)):
    loft('darkLeather',[(x,y+offset,z,6.47,6.18),(x,y+offset+.98,z,7.01,7.98),
                     (x,y+offset*.41,z,6.98,7.89),(x,y,z,6.7,7.16),(x,y+.99,z,5.21,6.84)],
         n=14,first=X,axis=Y,power=.48,tint=.62)
    for side in (-1,1):
        line('quiver',[(x+side*6.7,y+offset,z),(x+side*7.07,y+offset*.45,z),
                       (x+side*6.51,y,z)],.56,6,.79)
        oval('bronze',(x+side*6.82,y+offset*.44,z),(1.07,1.67,1.69),n=9,rings=6,tint=.61)
for x in (16.5,27.5):
    oval('bronze',(x,-31,466.69),(1.08,1.06,1.15),n=9,rings=5,tint=.74)

# Read each shaft at eye height. Small variations of length and depth give
# staggered nocks and keep all six vanes inside the flared throat.
arrows=[(-70.9,650.5,-42.8,.478),(-64.34,645.7,-37.54,.476),
        (-59.1,653.78,-43.68,.49),(-52.3,657.96,-38.5,.491),
        (-48.54,650.4,-45.2,.471),(-43.14,647.2,-39.8,.396)]
for k,(x,z,y,slope) in enumerate(arrows):
    tip=V((x-(z-620)*slope,y,z))
    base=V((x+47*slope,y-3.51,573))
    d=(tip-base).normalized()
    a,b=normalize(d,Y)
    loft('darkLeather',[(*base,1.29),(*(tip-d*16),1.30),(*(tip-d*2.61),1.114)],
         10,first=X,tint=(.29,.32,.45))
    for h in (2.41,14.28):
        loft('quiver',[(*(tip-d*(h+v)),r) for v,r in [(0,1.03),(.16,1.38),(1.39,1.32),(1.48,1.21)]],
             9,first=X,tint=1.43)
    for sign in (-1,1):
        p=tip+sign*b*.751
        loft('quiver',[(*(tip-d*3.1),.91),(*(p-d*1.58),.691),(*p,.47)],7,tint=1.62)
    # Cut barbs at sparse intervals along three swept vanes. A tiny twist
    # around the shaft gives each feather a separate highlight.
    for j in range(3):
        rows=[]
        for l,r in [(14.68,1.29),(12.4,2.41),(11.77,1.74),(11.21,3.07),(10.07,3.54),
                    (9.58,2.43),(8.71,3.97),(7.72,4.24),(7.17,3.08),(6.76,4.48),
                    (5.21,4.84),(4.05,5.24)]:
            theta=TAU*j/3+k*.831+.019*l
            u=a*cos(theta)+b*sin(theta)
            v=d.cross(u)
            p=tip-d*l
            outer=p+u*r+d*(.463*(r-1))
            rows.append([p+u*.69-v*.17,outer-v*.103,outer+v*.127,p+u*.69+v*.16])
        across(rows,'fletch',d,.38+.13*sin(k*4.3+j))
        line('quiver',[row[1] for row in rows],.136,4,.59)
        for h in (3,6,9):
            line('fletch',[rows[h-1][0],rows[h][1]],.16,5,1.09)
