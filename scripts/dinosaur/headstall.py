"""Fitted poll strap, noseband, cheek straps and bit rings."""
def arch(u,v,tilt,clearance):
    origin=V((0,u,v))
    up=V((0,-tilt,-1)).normalized()
    points=[]
    for j in range(-32,33):
        a=j*pi/64
        d=X*sin(a)+up*cos(a)
        surface=face.ray_cast(origin+80*d,-d,80)[0]
        points.append(surface+d*clearance)
    # Ease the stiff leather over individual scales and shallow hollows.
    for _ in range(7):
        points=[points[0]]+[(a+2*b+c)*.25 for a,b,c in zip(points,points[1:],points[2:])]+[points[-1]]
    def outward(p):return (p-origin).normalized()
    return points,outward

brow,outward=arch(166,492,.80,.57)
strip('darkLeather',brow,5.55,1.53,outward)
strip('band',[p+outward(p)*1.67 for p in brow],4.91,1.4,outward)
def frame(j):
    p=brow[j]
    t=(brow[min(j+1,64)]-brow[max(0,j-1)]).normalized()
    n,b=normalize(t,outward(p))
    return p+outward(p)*1.67+n*1.4,t,n,b

for side in (-1,1):
    seam=[]
    for j in range(len(brow)):
        c,t,n,b=frame(j)
        seam.append(c+b*3.95*side)
    tube('seam',seam,.23,5,tint=.58)
    for j in range(1,len(seam)-2,2):
        p,q=seam[j],seam[j+1]
        tube('seam',[p,p.lerp(q,.57)],.32,6,tint=1.31)
    c,t,n,b=frame(32+side*18)
    c+=.5*n
    tube('bronze',[c+b*i+t*j for i,j in
          ((-4.8,-2.4),(-4.3,-3),(4.3,-3),(4.8,-2.4),(4.8,2.4),
           (4.3,3),(-4.3,3),(-4.8,2.4),(-4.8,-2.4))],.66,7)
    tube('gold',[c-b*4.6,c+b*4.6],.47,6,tint=.72)
    for k in (23,27):
        c,t,n,b=frame(32+side*k)
        oval('bronze',c,(1.39,1.39,.77),(t,b,n),12,7)
        oval('gold',c+n*.73,(.79,.79,.22),(t,b,n),10,6,tint=.67)
    torus('bronze',V((side*26.7,166,492)),Y*3.1,Z*3.1,.83,23)
    for lower in (False,True):
        trace=[]
        for j in range(37):
            t=j/36
            arc=sin(t*pi)
            u=115+51*t+8*arc*lower
            v=519-27*t+(3.72+7.03*lower)*arc
            p=cheek(side,u,v,1.13)
            p.x=side*max(abs(p.x),16+(26.7-16)*t)
            trace.append(p)
        strip('leather' if lower else 'darkLeather',trace,.92,.79,side*X,tint=.92)
    torus('bronze',V((side*16,115,519)),Y*2.86,Z*2.86,.96,22)

nose,radial=arch(115,519,.47,.89)
strip('darkLeather',nose,1.95,1.21,radial,tint=1.17)
strip('leather',[p+radial(p)*1.05 for p in nose],1.48,.6,radial,tint=.8)
torus('darkLeather',V((0,211,432.9)),X*9.06,Z*7.13,1.68,36)
for j in (-1,1):
    torus('leather',V((0,211+j*1.36,432.9)),X*9.1,Z*7.28,.46,36,tint=.83)
