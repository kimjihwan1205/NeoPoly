"""Set-in sleeves with separate tie channels, biased folds and a rib cuff."""
exec((model_dir/'tailoring.py').read_text())
palette.update({'sleeve':('334463',.759,0),'ribRed':('582722',.837,0),'cord':('592221',.768,0)})
treatment_overrides.update({'sleeve':('quilts',69),'ribRed':('ribbed',32.5),'cord':('linen',20)})

def sleeve_panel(rows,colors,material,grain,circumference):
    """Carry the weave over gathers and roll the knit back inside the cuff."""
    start=len(parts[material][0])
    across(rows,material,grain)
    parts[material][3][start:]=colors
    if not args.quick:
        width=len(rows[0])
        tex=hair_uv.setdefault(material,{})
        runs=np.linalg.norm(np.diff(np.asarray(rows),axis=0),axis=-1).mean(axis=1)
        for j,v in enumerate(np.r_[0,np.cumsum(runs)]):
            for i in range(width):
                tex[start+j*width+i]=(i,width,circumference,v,0.)

# Shoulder to wrist. Centre in X/Y/Z, cross-section radii, outward pitch,
# then a non-uniform distance parameter for the tension falloff.
ctrl=np.array([
    (105.4,-4.5,495.1,29.7,35.7,43,0),
    (108.2,-4.2,491.8,30.59,35.12,40,4),
    (113.61,-3.82,484.36,31.48,35.93,37,12),
    (118.97,-3.41,478.32,33.32,36.17,35,20),
    (125.88,-2.85,470.28,36.94,38.56,34,31),
    (130.01,-2.3,464,36.19,37.90,33,39),
    (133.16,-2.03,458.11,32.47,34.45,32,46),
    (134.51,-1.68,454.71,28.36,29.33,32,50),
    (135.6,-1.27,452.3,25.08,25.24,32,53),
    (136.3,-1.11,451.1,23.31,23.86,32,54.4),
    (137.3,-.93,449.96,25.03,25.64,32,56),
    (139.36,-.48,446.89,29.21,30.92,32,59),
    (144.66,.59,440.55,32.64,34.63,33,66),
    (150.36,1.88,433.22,33.13,34.50,34,75),
    (154.77,3.31,427.4,31.06,32.46,34,83),
    (156.8,3.96,424.36,28.62,30.1,34,87),
    (158.32,4.41,422.8,26.39,27.1,34,89),
    (159.21,4.81,421.11,24.72,25.5,34,91),
    (160.49,5.1,419.6,25.39,26.6,34,93),
    (162.18,5.76,417.11,27.34,28.5,34,96),
    (166.49,6.39,410.73,29.44,29.81,33,103),
    (170.51,7.12,404.87,29.28,29.64,32,111),
    (173.23,7.8,400.01,27.44,27.83,31,117),
    (175.44,8.13,396.66,24.53,25.19,30,120),
    (176.79,8.67,394.3,20.52,21.13,30,122),
    (177.86,9.11,393.1,15.12,15.62,30,125)])
n=120
steps=4
rings=curve(ctrl,np.linspace(0,len(ctrl)-1,(len(ctrl)-1)*steps+1))
angles=TAU*np.arange(n)/n
for s in (-1,1):
    rows=[];shades=[]
    for x,y,z,w,r,pitch,t in rings:
        theta=radians(pitch)
        outward=np.array([s*cos(theta),0,sin(theta)])
        along=np.array([s*sin(theta),0,-cos(theta)])
        center=np.array([s*x+1.74*t/125,y,z+.61*s])
        a=angles
        outer=np.cos(a);front=np.sin(a)
        alpha=a+.028*np.sin(5.61*t/55+4*a+s)+.047*np.sin(.087*t+2*a+s)
        seam=gauss(np.sin(a-.011*np.sin(.054*t)-.004*s)/.047)
        folds=(.72*np.sin(3*alpha+.059*t)+.59*np.sin(5*alpha-.059*t+s)+
               .46*np.sin(9*alpha-.083*t)+.16*np.sin(6*alpha+.184*t))
        # A gathered sleeve has tapered tension furrows. Each alternates
        # between a ridge and an adjacent valley at the cord.
        for ti,reach,count,amp in ((0,11,11,.84),(54.4,13.84,12,2.68),
                                   (91,9.37,13,2.20),(124,12.83,17,2.28)):
            delta=t-ti
            # A short, sharp pleat on the near side of the tie divides into
            # looser, uneven folds as the fabric opens away from it.
            phase=(alpha*count+.081*delta*np.sin(3*a+.088*ti)+s*.39+
                   .62*np.cos(6*a+.19*ti)+.46*np.sin(2*a+.15*delta+s))
            length=reach*(1+.39*np.cos(5*a-.091*ti+s)+.21*np.sin(3*a+.33*ti))
            pressure=gauss(delta/length)*(1-.94*gauss(delta/2.03))
            pinch=gauss(np.sin(.5*phase)/(.356+.008*abs(delta)))
            shoulder=gauss(np.sin(.5*phase-.78)/.65)
            folds+=pressure*amp*(.57*shoulder-1.57*pinch+.19*np.cos(7*a+.087*delta))
            folds-=gauss(delta/5.2)*gauss(np.sin(phase+.41)/.62)*(1-gauss(delta/1.7))*1.22
        # The elbow ties collect large folds in the direction of the grain.
        # Set the long ones separately so that they fan out on the biceps,
        # turn the corner of the elbow and die away on the flat of the cuff.
        for origin,drift,span,ti,amp,width in (
                (.31,-.009,-13,54.4,2.75,.09),(.91,-.012,-19,54.4,3.39,.097),
                (1.34,-.009,-21,54.4,4.32,.092),(1.74,.004,-14,54.4,3.07,.121),
                (2.25,.018,-16,54.4,2.52,.086),(-.71,.005,-12,54.4,3.16,.089),
                (-1.19,-.016,-16,54.4,3.24,.103),(-1.67,.018,-10,54.4,2.94,.11),
                (1.18,-.009,13,54.4,2.82,.113),(1.67,.011,9,54.4,2.48,.087),(2.19,.021,16,54.4,1.63,.098),
                (1.38,.009,-9,91,3.08,.086),(1.74,-.012,-11,91,2.41,.099),
                (1.27,-.005,18,91,2.92,.12),(1.78,.009,16,91,2.57,.105),
                (-1.4,.007,15,91,1.48,.089),(-.8,.01,10,91,2.21,.088)):
            u=(t-ti)/span
            if u<=0 or u>2.5:continue
            phase=a-origin-drift*(t-ti)-.052*np.sin(1.86*u+origin*6+s)
            depth=gauss((u-.35)/.75)*(1-gauss((t-ti)/2.8))
            taper=width*(.68+.48*u)
            trough=gauss(2*np.sin(phase*.5)/taper)
            lip=gauss(2*np.sin(phase*.5+.85*taper)/(1.44*taper))
            folds+=amp*depth*(.46*lip-1.26*trough)
        # A few shallow tucked creases break up the flatter panels. Each
        # rolls over a soft ridge, narrower and deeper near the bend.
        for ti,angle,slope,span,width,amp in (
                (19,1.45,-8.6,.67,2.17,.94),(26,1.67,-9.3,.7,1.8,.85),
                (32,2.23,7.3,.37,1.73,.74),(38,2.54,-12.5,.48,2.15,1.28),
                (73,2.17,-10.4,.48,2.12,1.77),(78,2.38,-13.2,.53,1.95,1.45),
                (80,-2.03,8.14,.42,1.82,1.08),(110,2.63,-9.9,.62,1.82,.96)):
            phase=a-angle+.044*s
            envelope=gauss(2*np.sin(.5*phase)/span)
            band=(t-ti-slope*np.sin(phase)+1.8*np.cos(phase*3+s))/width
            folds+=amp*envelope*(.55*gauss((band-1.58)/1.45)-gauss(band))
        folds-=.72*seam
        # The shoulder stretches on the bias between seam and elbow, with
        # longer diagonal pull lines at the back than over the biceps.
        for station,slope,width,amp,orientation in (
                (15,9.6,2.25,1.92,-1),(25,10.2,2.17,2.13,-1),
                (12,-5.2,2.42,1.66,1),(21,-8.9,2.58,1.21,1),
                (36,7.4,2.39,.81,1),(74,6.2,2.47,.38,-1)):
            u=(t-station-slope*outer+1.81*s+2.87*np.cos(a*3+.03*t))/width
            bias=np.maximum(0,orientation*front)*np.clip(.61-orientation*.38*s+.38*outer,0,1)
            folds+=amp*bias*(.63*gauss((u-1.39)/1.26)-gauss(u))
        folds-=1.46*gauss((t-44)/13.41)*gauss((front-.067)/.063)*np.maximum(0,outer)
        folds-=1.53*gauss((t-29+4.72*front)/3.21)*np.maximum(0,outer)
        # The outer edge of the last puff has less excess fabric than
        # the inside of the wrist, so only shallow folds reach the grainline.
        folds*=1-.29*gauss((t-108)/9.81)*np.maximum(0,outer)**2
        folds*=np.clip((125-t)/3.2,0,1)*np.clip(t/3.4,0,1)
        depth=(.71*np.sin(a*3+.022*t)+.33*np.sin(a*6+.052*t)+
               .47*np.sin(2*a+.121*t+s)+gauss((t-119)/7)*.49*np.sin(10*a+s))
        shell=(center+outward*((w+folds)*outer)[:,None]+[0,1,0]*((r+folds)*front)[:,None]
               +along*depth[:,None])
        # Sew the cap to the pattern line before letting the fabric stand free.
        tuck=gauss(t/9.5)
        shell+=tuck*(scye(s,a)-np.array([s*105.4,-4.5,495.1+.61*s])-
                       np.array([s*21.71,0,20.28])*outer[:,None]-np.array([0,35.7,0])*front[:,None])
        shell-=outward*(1.98*gauss((t-4.)/5.63)*np.maximum(0,-outer)**3)[:,None]
        if t<.1:
            inset=outward*outer[:,None]+[0,1,0]*front[:,None]
            shell=scye(s,a)-along*.71-inset*.67
        rows.append(shell)
        shade=(.965+.082*folds-.126*seam-.241*gauss((t-54.4)/3.1)
               -.214*gauss((t-91)/3.1)-.293*gauss((t-125)/3.31)-.193*tuck)
        shades.extend(np.clip(shade,.26,1.28))
    sleeve_panel(rows,shades,'sleeve',(s*.53,.14,-.84),220.)
    # Lay the backstitch on the rolled seam allowance at the cap.
    # The stitch lies tangent to the shell, never a floating dashed line.
    rim=rows[steps-1]
    nn=unit(np.cross(np.roll(rim,-1,axis=0)-np.roll(rim,1,axis=0),rows[steps]-rows[steps-2]))*-s
    for i in range(n):
        j=(i+1)%n
        edge=V(rim[j])-V(rim[i])
        anchor=V(rim[i])+edge*.11
        stitch=[anchor+edge*r+V(nn[i])*(.105*sin(pi*r/.78)-.042) for r in (0,.39,.78)]
        loft('sleeve',[(*p,.107) for p in stitch],n=5,first=V(nn[i]),tint=1.27)
    # Project the free ties against the real gathers on each arm.
    surface=BVHTree.FromPolygons(parts['sleeve'][0],parts['sleeve'][1])
    seams=[]
    for row,(x,y,z,w,r,pitch,t) in zip(rows,rings):
        if t>=52:break
        seams.append(V(row[0])+V((s*cos(radians(pitch)),0,sin(radians(pitch))))*.083)
    line('sleeve',seams,.284,6,tint=1.02)
    for index in (9,17):
        ring=rows[index*steps]
        radii=np.array([[s*cos(radians(ctrl[index,5]))*cos(a),sin(a),sin(radians(ctrl[index,5]))*cos(a)]
                        for a in angles])
        path=ring+radii*.965
        # The elastic spans small hollows, but still follows the larger
        # compression around the elbow and inside of the forearm.
        for _ in range(2):
            path=.54*path+.23*(np.roll(path,1,axis=0)+np.roll(path,-1,axis=0))
        points=[V(p) for p in path]

        # One loop and one tail resting over the outside of each chamber.
        q=points[0]
        a=V(radii[0])
        d=V((s*a.z,.07,-abs(a.x))).normalized()
        # Orient every circular cross section along the sleeve axis. A
        # fixed world axis would twist the tie where a tangent becomes
        # parallel to it, leaving pinched sections visible from the side.
        loft('cord',[(*p,1.392+.067*sin(i*1.14)+.041*sin(i*2.74)) for i,p in enumerate(points+[points[0]])],n=8,first=d)
        upper=index==9
        ramp=(1.57+.047*s) if upper else (.744+.028*s)
        def cord(u,v,h):
            return q+a*((h-.39)*ramp)+Y*v+d*u
        def lay_on_sleeve(path):
            path=[V(v) for v in catmull(path,4)]
            floor=[]
            for p in path:
                hit=surface.ray_cast(p+24*a,-a,48)[3]
                floor.append(0 if hit is None else max(0,25.19-hit))
            # The cord is stiffer than the shell. Bridge narrow troughs,
            # stopping just above the crests to keep the tail continuous.
            stations=np.r_[0,np.cumsum([(u-v).length for u,v in zip(path,path[1:])])]
            rise=np.max(np.array(floor)*gauss((stations[:,None]-stations)/4.77),axis=1)
            return [p+a*k for p,k in zip(path,rise)]
        # Capture the cord at the two side seams with short fabric
        # keepers. They cinch the round tie at the same depth as the shell.
        for j in (n//4,3*n//4):
            keeper=V(radii[j])
            arc=[points[j]+keeper*v+d*u for u,v in ((-3.5,-1.9),(-2.3,.3),
                   (-1.66,1.35),(-.72,1.81),(.61,1.86),(1.66,1.29),(2.45,.34),(3.49,-1.96))]
            loft('cord',[(*p,.49,.75) for p in arc],n=6,first=a,tint=.89)
        oval('cord',q,(2.74,2.44,2.41),n=12,rings=7)
        loop=[cord(0,.17,0),cord(3,-1.5,5.52),cord(7.3,-6.11,9.36),cord(12.4,-11.51,11.21),
              cord(20.87,-14.73,11.51),cord(22.16,-12.72,10.87),cord(16.61,-7.02,8.93),
              cord(8.3,-2.11,6.88),cord(3,-.42,3.58),cord(.21,0,.31)]
        if not upper:
            loop=[cord(0,.1,0),cord(2.81,-2.48,5.25),cord(6.5,-5.08,9.22),
                  cord(12.8,-8.9,11.64),cord(22.34,-11.45,9.32),
                  cord(20.41,-7.68,8.02),cord(12.52,-4.26,7.53),cord(4.3,-1.58,4.67),
                  cord(.3,0,.21)]
        loft('cord',[(*p,1.,1.08) for p in lay_on_sleeve(loop)],n=9,first=Y,tint=1.05)
        tail=[cord(0,0,0),cord(3.3,3.1,4.72),cord(9.42,6,7.46),
              cord(18.71,7.51,8.46),cord(25.63+1.78*s,8.1,8.17-.69*s)] if upper else [
              cord(0,0,0),cord(3.3,3.1,6.79),cord(9.42,6,10.17),
              cord(15.54,10.92,11.84),cord(24.12+.65*s,14.1-.65*s,10.32)]
        tail=lay_on_sleeve(tail)
        loft('cord',[(*p,r) for p,r in zip(tail,np.linspace(1.34,1.02,len(tail)))],
             n=9,first=Y,tint=1.03)
        tip=(tail[-1]-tail[-2]).normalized()
        loft('cord',[(*(tail[-1]+tip*u),r) for u,r in ((-.63,1.04),(-.46,1.1),(1.43,.99),(1.67,.83))],
             n=9,first=Y,tint=.71)
        top=a*(2.95 if index==9 else 2.46)
        arc=[q+top+Y*u+d*v+a*h for u,v,h in ((-2.9,.74,-1.24),(-1.53,.1,.22),
                                              (.57,-.18,.57),(2.55,1.37,-.47))]
        loft('cord',[(*p,1.16) for p in arc],n=8,first=d,smooth=3,tint=1.08)
        wrap=[q+top+Y*u+d*v+a*h for u,v,h in ((-1.41,-2.1,-1.07),(-.73,-1.78,.54),
                                                (.38,.49,1.39),(.81,2.93,1.02),(1.1,3.47,.24))]
        loft('cord',[(*p,1.12) for p in wrap],n=8,first=Y,smooth=2,tint=1.19)
    a=V((s*.866,0,.5));d=V((s*.5,.096,-.866)).normalized()
    rows=[];colors=[]
    # The compressed ribs emerge from inside the gathered shell, narrow
    # over the wrist, then flare around the top of the leather glove.
    for u,rad in [(-4.6,14.81),(-2.47,16.89),(-1.2,16.51),(1.61,16.16),
                  (5.36,15.72),(9.74,15.08),(14.74,14.56),(16.87,14.34),
                  (17.33,14.31),(17.69,14.61),(18.21,14.84),
                  (19.14,14.69),(19.83,14.18),(20.16,13.21),(19.12,11.81)]:
        row=[]
        # Track the wrist centre at the cuff opening, including the
        # different pitch of the left and right hand.
        wrist=V((2+s*187.49,11.05,373.63+(1.95 if s>0 else -1.58)))
        base=V((s*179.11+1.8,8.9,391.66+s))
        offset=(wrist-base-d*19.73)*max(0,u/19.73)**2
        for i in range(144):
            t=i*TAU/144
            turn=.021*sin(.11*u+2*t+s)
            rib=cos(36*t)
            k=rad+(.386*rib-.079*cos(72*t))*min(1.,(21-u)/2)+.27*sin(4*t+.043*u)
            v=u+.37*sin(3*t+.07*u+s)+.11*sin(11*t)
            row.append(base+offset+(a*cos(t+turn)+Y*sin(t+turn))*k+d*v)
            colors.append((.928+.209*rib+.041*cos(7*t+s)-.21*gauss((u-17.25)/.53))*(1-.39*gauss((u+2.47)/2.31)))
        rows.append(row)
    sleeve_panel(rows,colors,'ribRed',d,93.6)
