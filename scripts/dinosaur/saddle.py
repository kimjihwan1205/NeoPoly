"""Scalloped saddle blanket, contoured seat and double cinch."""
exec((model_dir/'tools.py').read_text())
palette.update({'oxblood':('732E32',.625,.02),'seat':('7F4B32',.615,.015),
    'olive':('5C5634',.693,.014),'felt':('513427',.724,.014),'rope':('6B442C',.604,.016),
    'lining':('6C412F',.633,.018),'thread':('A17C50',.594,0),'canvas':('76563D',.784,0)})
treatment_overrides.update({'oxblood':('hide',48),'seat':('hide',56),'olive':('linen',47),
    'felt':('twill',83),'rope':('briar',38),'lining':('hide',65),'canvas':('twill',64)})

skin=BVHTree.FromPolygons(parts['scales'][0],parts['scales'][1])
def skinpoint(u,a,h=0):
    v=532-.13*(u-332)
    p=V((0,u,v));d=V((sin(a),0,-cos(a)))
    point=skin.ray_cast(p,d,155)[0]
    return (point if point is not None else p+80*d)+h*d

# Straps are wrapped over the actual underside, not a second concentric ellipsoid.
for side in (1,-1):
    def girth(a,v,d=0):
        center=352+side*22-13*sin(a)**2+9*side*(cos(a)+.35)
        if side==-1:center+=24*sin(a)**2+8*cos(a)
        return skinpoint(center+v,a,d+2.45)
    width=8 if side==-1 else 10.4
    for i,mat in enumerate(('oxblood' if side==1 else 'felt','lining')):
        w=width if i==0 else width-3.7
        rows=[[girth(TAU*j/96,t*w,d+(1.92 if i else 0)) for j in range(96)] for t,d in
              [(-1,-3),(-1,.05),(-.95,.9),(-.86,1),(0,1.09),(.86,1),(.97,.9),(1,.05),(1,-3),(-1,-3)]]
        across(rows,mat,Y,.94 if i==0 else 1.18,cap_start=False,cap_end=False)
    for edge in (-1,1):
        tube('leather',[girth(TAU*j/98,edge*(width-2),1.04) for j in range(99)],.61,5,tint=1.48)
# Saddle blanket. Upper binding is hidden below the seat, while two visible
# corners hang onto the flanks and support the weight of the side pouches.
def blanket(f,t,r=0):
    u=289+102*f+17*t*t*(1-.73*f)
    angle=t*(1.15-.17*sin(pi*f))
    p=skinpoint(u,angle,r+3.9+.84*sin(5*pi*f+2*t)*t*t)
    return p
def outer(p):return V((p.x,0,p.z-531))
rows=[[blanket(i/22,j/20) for j in range(-20,21)] for i in range(23)]
shell('oxblood',rows,outer,5.2)
for s in (-1,1):
    tube('darkLeather',[blanket(i/26,s,.36) for i in range(27)],1.43,7)
for f in (0,1):
    tube('darkLeather',[blanket(f,i/20,.17) for i in range(-20,21)],1.33,7)

# Side flaps: curved, elongated triangular panels with a narrow raised welt.
for s in (-1,1):
    def flap(t,a,h=0):
        u=349+3*a+(t-.5)*(108-94*a**1.41)
        return skinpoint(u,s*(.5+.99*a+.052*t),9.07+h+1.47*sin(2*pi*t)*sin(pi*a))
    rows=[[flap(i/16,j/16) for i in range(17)] for j in range(17)]
    shell('seat',rows,outer,3.1,.97)
    for t in (0,1):
        tube('lining',[flap(t,j/16,.19) for j in range(17)],1.18,7,tint=.73)
        tube('thread',[flap(.05+.9*t,j/16,.22) for j in range(17)],.34,5)
    # Girthing brass studs and slotted stirrup rings.
    for z in (529,539,549):
        u=360+.045*(z-534)
        p=skinpoint(u,s*(pi/2+(z-531)/85),6.35)
        oval('darkLeather',p,(1.15,4.55,4.7),n=14,rings=8)
        oval('bronze',p+X*s*.93,(1.8,3.9,4),n=15,rings=8)
        oval('gold',p+X*s*2.3,(.75,2.28,2.35),n=12,rings=6,tint=.7)
    # Double running stitch, inset from the diagonal cut.
    for edge in (0,1):
        for j in range(16):
            t=.073 if edge==0 else .927
            tube('thread',[flap(t,(j+.08)/16,.28),flap(t,(j+.65)/16,.28)],.39,5,tint=1.3)
    p=V((s*74,330,555))
    torus('bronze',p,Y*8.2,Z*10.4,1.92,28)
    strip('leather',[(s*72.2,331,551),(s*73,330,541),(s*70,337,533),(s*59,341,518)],4,1.4,X,tint=1.14)
    for j in range(6):
        u=324+2.33*j
        tube('thread',[(s*72,u,562),(s*75,u,562.7),(s*76,u,565),(s*72,u,568)],1.11,6,tint=.81)
    for f in (0,1):
        path=[flap(f,j/18,2.6) for j in range(19)]
        path.extend([(s*76,342+f*4,535),(s*77,337,541),(s*75,331,547)])
        tube('olive',path,2.14,8)
    for j in range(4):
        tube('olive',[(s*71,339,529+2.6*j),(s*77,341,530+2.6*j),(s*78,346,532+2.6*j),
                      (s*76,350,533+2.6*j),(s*71,350,532+2.6*j)],1.43,6)

# Registered seat stations: along the spine, breadth, height at the
# midline, depth at the skirt. The front edge curves into the pommel.
centers=catmull([(239,4.5,409,414),(251,8.5,416,422),(266,17,423,430),
     (286,29,429,442),(305,42,434,456),(326,51,438,464),
     (345,55,438.5,465),(365,55,435.5,462),(383,49.5,430,454),
     (399,40,420,440),(411,28,412.6,428),(416,17,411,421),(418,6,411,416)],3)
def seat(i,t,r=0):
    u,x,z,v=centers[i]
    h=z+(v-z)*abs(t)**1.72+r-8*ramp((u-355)/58)
    return V((x*t,u,h+.48*sin(18*t+i*.5)*abs(t)))
last=len(centers)-1
for mat,r,d in [('felt',3,6),('canvas',0,4.4)]:
    rows=[[seat(i,t/15,r) for t in range(-15,16)] for i in range(last+1)]
    shell(mat,rows,-Z,d)
for s in (-1,1):
    tube('olive',[seat(i,s,.2) for i in range(last+1)],2.13,8)
    tube('thread',[seat(i,s*.92,-.44) for i in range(last+1)],.59,6)
    for i in range(6,last-3):
        tube('thread',[seat(i,s*.86,-.5),seat(i+1,s*.86,-.5)],.43,5,tint=1.37)
for i in (5,10,15,20,25,30,34):
    pts=[seat(i,j/19,-.5) for j in range(-19,20)]
    strip('seat',pts,1.27,.7,-Z,tint=1.04)
    tube('thread',[p-Y*1.08-Z*.73 for p in pts],.36,5)
# Small tree at the prow with a bound, turned wood handhold.
loft('felt',[(0,244,415,3.4,3.2),(0,263,427,6.6,3.1),
    (0,286,448,15,6),(0,305,459,24,10)],18,first=X,smooth=3)
tube('bow',[(0,236,411),(0,246,416),(0,256,421),(0,270,428)],[4.7,4.4,3.4,3.5],12)
for u,z in [(238,412),(260,423),(263,424.5)]:
    torus('band',V((0,u,z)),X*5.3,V((0,-2.6,4.9)),1.76,20)
