"""Two reed-coloured cloth panniers on either flank. The folded-over
rim returns into an open lining and the lower seam rounds under the load.
"""
support=[BVHTree.FromPolygons(parts[k][0],parts[k][1]) for k in ('felt','sack','scales')]

def pannier(s,j):
    # The fore bag sits higher. The rear bag stands almost upright and
    # pinches between the first bag and the pair of tail pads.
    def frame(t,a):
        c=sq(cos(a),.844)
        q=sq(sin(a),.838)
        if not j:
            x=58.67+4.27*t
            u=517.67+11.35*t
            z0=434.34-5.22*q-5.23*c
            bottom=520.11
        else:
            x=51.16+1.74*t
            u=575.84-1.18*t
            z0=446.84-.46*q-4.24*c
            bottom=525.71
        return c,q,x,u,z0,bottom

    def diagonal(a):
        c,q,x,u,z,b=frame(0,a)
        h=510.1-18.73*abs(q)+1.93*q if j else 477.36+11.75*q+1.27*q**3
        return (h-z)/(b-z)

    def spine(t):
        return (.103 if j else .18)-.081*t+.015*s+.031*sin(6.11*t+s)

    def cloth(t,a,r=0):
        c,q,x,u,z0,bottom=frame(t,a)
        z=z0+(bottom-z0)*t
        # Ease the bottom gusset under the wall and leave the mouth
        # asymmetric. The near lip is turned outward on the inner side.
        lower=sqrt(max(.001,1-max(0,(t-.764)/.236)**2))
        width=(14.84-2.23*j+(4.76+j*1.18)*sin(pi*t)**.73)*lower
        length=(24.94-2.12*j+2.71*sin(pi*t)**.73)*lower
        u+=.81*sin(t*4.1+.741*j)+.36*s
        x+=.84*sin(t*4.8-s)
        z+=.63*sin(3*a+1.47*s)*g(t,.14)-1.74*q*lower*t
        z+=.59*c*g(t-.78,.33)+.34*sin(a*5+3*t)*g(t-.89,.113)
        # Pressure from the two ropes, shallow creases radiating from each
        # knot, and short broken folds along the woven side seams.
        cross=t-diagonal(a)
        along=sin(a-spine(t))
        bearing=ramp((t-diagonal(a)+.052)/.082) if not j else 1.
        pull=1.27*ridge(cross,.036)+1.52*ridge(along,.128)*bearing
        fold=.52*sin(4.7*a+7*t+.73*s)+.43*cos(9*a-3*t+1.88*j)
        fold+=.23*cos(17*a-5.48*t)+.27*sin(14*a+9*t+j)
        h=6.1*t+.69*sin(a*3.77+4.2*t)+.17*s
        fold+=.34*sin(7*h-2*a)*(.59+.43*cos(5*a+7*t))
        fold+=.23*cos(31*a+4.03*h)*g(cross,.12)
        fold+=.49*ridge(t-.11-.034*sin(4*a),.023)*g(q+.11,.72)
        fold+=.86*ridge(t-.89-.074*q,.028)*g(c-.66,.33)
        fold+=.54*ridge(t-.798+.15*q,.028)*g(q+.51,.32)
        fold+=.83*ridge(t-.24+.24*q,.024)*g(q+.19,.31)
        fold+=.57*ridge(t-.31-.17*q,.026)*g(q+.07,.43)
        fold+=.48*ridge(t-.071+.009*cos(2*a),.018)
        fold+=.33*ridge(t-.039+.006*cos(2*a),.014)
        fold+=.61*ridge(t-.645-.136*q,.027)*g(q+.576,.312)
        fold+=.51*ridge(t-.398+.265*q,.026)*g(q-.28,.36)
        fold+=.58*ridge(t-.443+.12*q-.06*q*q,.021)*g(q+.52,.42)
        fold+=.69*ridge(t-.783-.171*q+.18*q*q,.022)*g(q-.14,.41)
        radius=(pull+(1.37-.95*g(t,.11))*fold)*lower+r
        x+=(width+radius)*c
        u+=(length+radius)*q
        # The facing edges meet instead of bulging through one another.
        if j:u+=1.27*g(t-.69,.37)*max(-q,0)**3
        else:u-=2.12*g(t-.69,.41)*max(q,0)**3
        # Compress the inner side of each pocket against the actual blanket
        # and flanks, with enough allowance for the folded lining.
        if c<.12 or q<-.57:
            for bvh in support:
                hit=bvh.ray_cast(V((s*126,u,z)),-X*s,126)[0]
                if hit:
                    boundary=abs(hit.x)+.51+max(0,min(4.84,-r))
                    x=.5*(x+boundary+sqrt((x-boundary)**2+1.61))
        return V((s*x,u,z))

    # Follow the binding into the bag. Draw the inner wall further in
    # toward the bottom, so it remains inside the filled corners.
    n=58
    loops=[(.9997,0),(.997,0),(.989,0),(.971,0),(.95,0),(.926,0)]
    loops.extend((t,0) for t in np.linspace(.9,.032,49))
    loops.extend([(.016,.14),(.006,.04),(0,-.39),(0,-1.27),(.007,-1.77),
                  (.021,-1.89),(.056,-2.01),(.123,-2.44),(.28,-3.65),
                  (.44,-5.11),(.572,-8.41),(.63,-11.74)])
    rows=[];shade=[]
    for t,d in loops:
        row=[]
        for i in range(n):
            a=TAU*i/n
            row.append(cloth(t,a,d))
            dye=(.95+.041*j+.061*cos(3*a+4*t)+.036*sin(9*a-11*t))
            dye*=1-.231*g(t-diagonal(a),.039)-.061*g(t-.079,.015)
            dye*=1-.107*g(t-.95,.11)
            if d<-.5:dye*=.73-.63*ramp(t/.29)
            shade.append(dye)
        rows.append(row)
    across(rows,'cloth',Z)
    parts['cloth'][3][-len(shade):]=shade
    # Rolled hem and tiny whip stitches following its irregular edge.
    welting([cloth(.008,TAU*i/n,.034) for i in range(n)],.531,'thread',.724)
    sewing([cloth(.056,TAU*i/n,.13) for i in range(n+1)],'thread',3.08,.239,.82)
    # A continuous cord travels under the bottom and returns inside.
    hit=diagonal(spine(.54))
    start=.004 if j else hit
    line=[cloth(t,spine(t),1.31) for t in np.linspace(start,.937,31)]
    line+=[cloth(t,spine(t),1.12)+Z*.81 for t in [.965,.988,.999]]
    line+=[cloth(t,pi+spine(t),1.19)+Z*.81 for t in [.999,.986,.96]]
    line+=[cloth(t,pi+spine(t),1.22) for t in np.linspace(.935,.03,26)]
    if j:
        line[:0]=[cloth(.089,spine(.089),-4.25),cloth(.002,spine(0),-2.72)-Z*.81,
                  cloth(0,spine(0),-.91)-Z*1.04]
    tube('latigo',line,1.02 if j else 1.11,7)
    # Capture the diagonal at its crossing with a small leather half hitch.
    eye=cloth(hit,spine(hit),1.71)
    tube('latigo',[eye+V((s*x,y,z)) for x,y,z in [(-.33,-1.64,-.91),(.75,-1.61,.39),
         (1.72,-.32,.43),(1.48,1.63,-.19),(.29,1.52,-1.24)]],.782,6,tint=1.31,smooth=2)
    return [cloth(diagonal(a),a,1.27) for a in np.linspace(-1.39,1.38,45)]


for s in (-1,1):
    front=pannier(s,0)
    rear=pannier(s,1)
    # Cross the shallow saddle between the sacks as a single traversal,
    # taking both ends back underneath the pad.
    start=front[0]
    finish=rear[-1]
    inter=front[-1].lerp(rear[0],.42)
    path=[start-X*s*7.13+Y*4.17,start-X*s*3.16+Y*.11]+front+[inter]+rear
    path.extend([finish-X*s*4.77-Y*.26,V((s*46.8,598,491)),V((s*42.64,603.5,489)),
                 V((s*37.88,606,487.5))])
    tube('latigo',path,1.04,7,tint=1.11)
