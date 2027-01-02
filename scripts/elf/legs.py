"""Lower costume. Distances are in the front elevation's pixels, starting at the sole."""
exec((model_dir/'legfit.py').read_text())
palette.update({'leggings':('302E28',.443,.071),'boot':('3C2D2B',.571,.046),
                'sabatons':('B7C4CD',.194,.914),'fineBraid':('9C7349',.598,.053),'fittedStrap':('663E2C',.501,.035)})
treatment_overrides.update({'fittedStrap':('hide',36),'sabatons':('forged',33)})
def _elf_legs():
    def grid(mat, rows, tint=1, loop=False, flip=False):
        n=len(rows[0])
        faces=[]
        for j in range(len(rows)-1):
            for i in range(n if loop else n-1):
                a=j*n+i
                b=j*n+(i+1)%n
                faces.append((a,b,b+n,a+n) if not flip else (a,a+n,b+n,b))
        patch(mat,[p for row in rows for p in row],faces,tint=tint)

    def sample(table,z):
        if z<=table[0][0]:return table[0][1:]
        for a,b in zip(table,table[1:]):
            if z<=b[0]:
                t=(z-a[0])/(b[0]-a[0])
                return tuple(i+t*(j-i) for i,j in zip(a[1:],b[1:]))
        return table[-1][1:]

    # Open-ended cord around an ellipse. Unlike line(), its frame does not flip at the poles.
    def welt(mat,fn,r=.5,n=36,tint=1,sides=5):
        rows=[]
        for j in range(sides+1):
            angle=TAU*j/sides
            rows.append([fn(TAU*i/n,r*cos(angle),r*sin(angle)) for i in range(n)])
        grid(mat,rows,tint,loop=True)

    def ring(mat,fn,profile,tint=1,n=36):
        grid(mat,[[fn(TAU*i/n,d,v) for i in range(n)] for d,v in profile],tint,loop=True)

    # Construct the garment on the fitted anatomical surface. All outer
    # lacings and harness pieces sample the resulting garment, not an ellipse.
    surface,measurements=fit_trousers()
    cut=[(z,max(27.5,(x0+x1)*.5),(y0+y1)*.5,(x1-x0)*.5,(y1-y0)*.5)
         for z,x0,x1,y0,y1 in measurements]
    def leg(s,z,a,d=0):
        cx,cy,rx,ry=sample(cut,z)
        center=V((s*cx+.86,cy,z))
        ray=V((s*cos(a),sin(a),0))
        hit=surface.ray_cast(center,ray,85)[0]
        if hit is None:hit=center+ray*rx
        return hit+ray*d

    # Recess the centre seam on each panel. Its two folded lips follow the
    # BVH, including the forward saddle, and disappear into the waistband.
    for side in (-1,1):
        low=356.3 if side>0 else 349.6
        high=401.7 if side>0 else 405.54
        rows=[]
        for z in np.linspace(low,high,32):
            row=[]
            a=.36*math.sin(.056*(z-374))
            t=min(1.,(z-low)/8)
            for offset,r in [(-1.05,-.28),(-.69,.16),(-.27,.08),(0,-.09),(.27,.08),(.69,.16),(1.05,-.28)]:
                x=a+offset
                p=surface.ray_cast(V((x,side*75,z)),V((0,-side,0)),65)[0]
                row.append(p+Y*(side*(r*t-.35*(1-t))))
            rows.append(row)
        grid('leggings',rows,.77,flip=side>0)

    # Two separate, closed leather straps with soft turn-unders. The
    # second loop rises away from the first before either crossover starts.
    # Both are sampled on the same angular lattice to keep the clearance
    # continuous through the fronts, flanks, and back.
    n=144
    angles=np.arange(n)*TAU/n
    levels=[belt_level(angles,i) for i in (0,1)]
    # Distance out, distance from centreline and edge stain. A rounded
    # section rolls over each edge with an embossed fine border below it.
    contour=[(.53,-5.39,.63),(.98,-5.32,.75),(1.42,-5.06,.91),
             (1.71,-4.64,1.08),(1.78,-4.29,1.07),(1.69,-4.06,.79),
             (1.79,-3.76,.98),(1.92,-3.31,1.),(2.08,0,1.02),
             (1.92,3.31,1.),(1.79,3.76,.98),(1.69,4.06,.79),
             (1.78,4.29,1.07),(1.71,4.64,1.08),(1.42,5.06,.91),
             (.98,5.32,.75),(.53,5.39,.63),(.06,5.25,.67),
             (-.11,4.92,.58),(-.14,4.46,.53),(-.14,2.98,.53),
             (-.14,1.49,.53),(-.14,0,.53),(-.14,-1.49,.53),
             (-.14,-2.98,.53),(-.14,-4.46,.53),(-.11,-4.92,.58),(.06,-5.25,.67)]
    for layer,center in enumerate(levels):
        verts=[];quads=[];dyes=[]
        for j,(radius,dz,k) in enumerate(contour):
            z=center+dz
            # A flexible strap returns to the hip where it clears the
            # opposing edge. Keep a full thickness plus clearance over it.
            t=np.clip((np.abs(z-levels[0])-5.24)/6.08,0.,1.)
            lift=2.66*(1-t*t*(3-2*t))
            x,y=waist_outline(angles,z,radius+layer*lift)
            verts.extend(zip(x,y,z))
            dyes.extend(k*(.88+.23*layer)*(1+.024*np.sin(angles*7+dz*.43)))
            for i in range(n):
                a=j*n+i
                b=j*n+(i+1)%n
                quads.append((a,b,(b+n)%(len(contour)*n),(a+n)%(len(contour)*n)))
        patch('darkLeather',verts,quads)
        parts['darkLeather'][3][-len(verts):]=dyes

    # Eyelets and two alternating, interlaced cords along each outer leg.
    for s in (-1,1):
        def binding(z,lift,offset):
            _,_,_,depth=sample(cut,z)
            return leg(s,z,.028+offset/depth,lift-max(0,z-397)*.46)
        zs=list(range(159,402,10))
        grid('darkLeather',[[binding(z,r,k) for k,r in
             ((-6,-1.5),(-5.8,.4),(-5,.78),(0,.36),(5,.78),(5.8,.4),(6,-1.5))]
             for z in range(155,406,5)],.84,flip=s==-1)
        for side in (-1,1):
            line('leather',[binding(z,.62,side*5.45) for z in range(155,406,5)],.35,n=4,tint=.88)
            for j,z in enumerate(zs):
                if s==1 and 252<z<315:continue
                p=binding(z,.65,side*4.4)
                loft('bronze',[(*p,1.26),(*(p+X*(s*.42)),1.12)],n=6)
                if j==len(zs)-1:continue
                line('fineBraid',[binding(z+u*10,.65+sin(pi*u)*(.74+.46*side),side*4.4*(1-2*u))
                             for u in (0,.26,.52,.78,1)],.49,n=5,tint=.83)

    # Straps and fitted, gusseted thigh pouch.
    for center in (260,292):
        def garter(a,d,v):
            return leg(1,center+v+1.3*cos(a)-.8*sin(a),a,d)
        ring('fittedStrap',garter,[(-.9,-4.1),(.9,-4.6),(1.65,-4),(1.85,-3.2),
                             (1.85,3.2),(1.6,4),(.75,4.55),(-1,4.25)],.93)
        for v in (-3.55,3.55):
            welt('leather',lambda a,d,b:garter(a,d+1.78,v+b),.31,32,1.65,4)
    def bag(z,x=0,y=0):
        return V((78.84+(z-290)*.325+x,.8+y,z-x*.093-2.45))
    def gusset(mat,rings,tint=1):
        loft(mat,[(*bag(z,x),rx,ry) for z,x,rx,ry in rings],n=20,first=(1,0,-.093),
             axis=(.093,0,1),power=.47,tint=tint)
    gusset('boot',[(251,-5,1,5),(254,-3,5.5,10),(258,-1.6,8.64,14),(265,-.5,10.3,17),
              (282,1,12.1,19.1),(303,.4,13.38,19.8),(310,0,11.2,19),(312,0,9,17)],1.04)
    gusset('darkLeather',[(285,1,12,19.1),(286.2,1,13.15,20.1),(301,1,13.85,20.65),
                        (308,-.2,13.48,20.7),(312,-.38,12.43,20),(314,-1.3,10.3,18),(314.6,0,8,15)],1.28)
    gusset('fittedStrap',[(292,1,13.4,20),(292.9,1,14.25,21.1),(300,1,14.65,21.25),
                   (300.8,1,13.5,20.6)],.78)
    for y in (-1,1):
        line('leather',[bag(z,x,y*w) for z,x,w in [(256,4.5,11.3),(264,7.5,15.8),(278,10.2,18.1),
             (287,11,18.5),(300,11.5,18.8),(308,10.63,18.2),(313,9,16)]],.72,n=6,tint=.85)
        for i in range(-2,3):
            line('leather',[bag(314.86,3*i,y*12.2),bag(313.6,3*i,y*17.5),
                 bag(311,3*i,y*20.2),bag(305,3*i,y*20.8),bag(300,3*i,y*20.8)],.67,5,tint=1.1)
    for z in (292.83,299.66):
        line('leather',[bag(z,11.1,-20.45),bag(z,14.47,-18.1),bag(z,15.19,-12),
                       bag(z,15.63,0),bag(z,15.19,12),bag(z,14.47,18.1),bag(z,11.1,20.45)],
                       .38,5,smooth=2,tint=.7)
    for y in (-14.81,14.81):
        oval('bronze',bag(296,14.95,y),(.93,1.2,1.2),n=8,rings=5,tint=.62)

    # Curved scabbard, throat, guard and a jade grip.
    def sheath(z):
        t=(z-285)/105
        return V((-75.62+7.2*t**1.51,2+1*t-11*(1-t)**2,z+31*max(0,1-t)**1.36))
    loft('darkLeather',[(*sheath(z),w,h) for z,w,h in
         [(285,.25,.4),(296,1.7,3.7),(312,3.25,6.6),(331,3.82,8.7),(356,4.76,10.1),
          (376,5.6,11.9),(389,6.1,12),(391,5.4,11)]],n=16,axis=Z,power=.78,tint=1.14,smooth=2)
    for s in (-1,1):
        line('leather',[sheath(z)+V((-q,s*w,0)) for z,q,w in
              [(289,.36,1.1),(305,1.4,5.1),(327,2.4,7.9),(354,2.7,9.5),(386,3.2,11.4)]],.53,5,smooth=2)
    loft('bronze',[(*sheath(z),u,v) for z,u,v in [(285,.3,.3),(294,2.25,3.9),(299,2.9,5.2),
          (300,2.9,5.3)]],n=12,axis=Z)
    for z in (373,383):
        loft('steel',[(*sheath(z+d),r,w) for d,r,w in [(-2,5.9,12),(-1.4,6.3,12.43),(1.4,6.4,12.6),(2,5.9,12)]],
             n=14,axis=Z,power=.76)
    loft('bronze',[(*sheath(z),r,w) for z,r,w in [(387,6,12.2),(388,6.6,13.1),(392,6.6,13.3),
         (393,5.5,12)]],n=16,axis=Z)
    loft('gold',[(*sheath(394)+V((0,y,b)),r,h) for y,b,r,h in
         [(-19,-4,.7,.85),(-17,-2,2.6,2),(-10,-.2,4,1.8),(0,0,7.2,2.5),(10,.2,4,1.8),
          (17,2,2.6,2),(19,4,.7,.85)]],n=12,axis=Y,smooth=2)
    loft('jade',[(*sheath(z),r) for z,r in [(394,4.6),(398,5.2),(402,4.38),(410,4.47),
           (415,5),(417,4.7)]],n=14,axis=Z,tint=.66)
    for z in (397,416):
        loft('gold',[(*sheath(z+v),r) for v,r in [(-1,5.25),(-.6,5.9),(1,5.8),(1.5,4.6)]],n=12,axis=Z)
    oval('bronze',sheath(418),(5.7,6.4,3.55),n=12,rings=7)
    oval('jade',sheath(419)-X*3.8,(2.3,3.5,2.2),n=10,rings=6)
    line('darkLeather',[(-54,-11,412),(-62,-9,404),(-69,-8,384),(-74,-7,373)],3,n=9)
    line('darkLeather',[(-54,11,412),(-61,11,405),(-69,10,384),(-74,11,373)],3,n=9)

    # Curved boot lasts. The toe, arch, ankle creases and top of each
    # shaft are a continuous piece of leather with an inset heel.
    def ramp(a,b,x):
        u=min(1,max(0,(x-a)/(b-a)))
        return u*u*(3-2*u)
    def gauss(v):return exp(-v*v)
    shaft=catmull([
        (56,32.42,-11.63,13.96,22.73),(61,32.14,-11.8,13.78,21.81),
        (67,31.82,-12.23,13.17,20.45),(75,31.29,-12.92,12.76,19.02),
        (85,31.52,-13.7,12.61,18.11),(97,32.78,-14.26,14.24,19.76),
        (110,33.88,-15.44,16.48,21.49),(123,34.55,-16.46,18.04,22.73),
        (137,35.36,-16.28,19.52,24.81),(151,36.85,-15.67,21.69,26.73),
        (164,37.24,-14.63,22.92,26.99),(178,36.73,-13.73,22.9,27.08),
        (188,36.44,-12.43,22.98,27.28)],4)
    for s in (-1,1):
        n=56
        angles=[i*TAU/n for i in range(n)]
        def shaft_surface(a,h,off=0):
            cx,cy,w,r=sample(shaft,h)
            c,k=cos(a),sin(a)
            # The tibia has a flatter front, with diagonal crush folds on
            # each side and the pointed tendon running down the back.
            d=.69*gauss((h-101)/32)*(.53*cos(3*a+.019*h)+.51*sin(5*a-.018*h))
            d-=.68*max(-k,0)**8*gauss((h-84)/21)
            d+=.64*max(k,0)**9*gauss((h-109)/19)
            for z0,tilt,amp,depth in [(56,4.3,.68,1.21),(61,4.8,.99,1.42),
                       (67.5,5.1,1.28,1.63),(74,4.3,.84,1.23),(79.71,3.2,.63,1.31),
                       (91.8,-6.72,.47,1.73),(107.4,-7.9,.69,2.15),(118,2,.43,1.76)]:
                v=(h-z0-tilt*c-2.26*k-1.6*sin(2*a+.28*z0+s))/depth
                d+=amp*(.74*gauss(v-1.38)-gauss(v))*(.87+.27*sin(3*a+.21*z0))
            d+=.52*gauss((h-117)/12)*sin(.73*h+2*c+sin(a*4))
            d+=off
            return V((s*(cx+(w+d)*c)+.91,cy+(r+d)*k,h))
        def sole(a,d=0,v=0):
            c,k=cos(a),sin(a)
            y=9.41+(44.51+d)*k
            z=15.43*(1-ramp(-14.72,14.33,y))+.97*ramp(39,54.4,y)+v
            x=32.46+3.04*ramp(-15,43,y)
            w=14.74+5.16*ramp(-.08,.535,k)-6.52*ramp(.45,1,k)+3.8*min(k,0)**2
            return V((s*(x+(w*(.795+.19*ramp(-10,-30,y))+.92*d)*c)+1.12,y,z))
        toe=[(53.93,-36.11,6.79,22.29,.835,.0),
             (52.42,-36.4,10.21,25.31,.928,.046),
             (49.13,-36.9,13.21,28.12,1.023,.119),
             (41.19,-37.21,17.9,30.51,1.044,.231),
             (32.22,-37.08,21.23,33.12,1.063,.41),
             (24.31,-36.71,25.41,36.11,1.053,.58),
             (23.96,-36.28,31.18,39.1,1.032,.73),
             (18.47,-35.64,37.44,42.67,.982,.83),
             (14.71,-34.94,44.51,46.06,.97,.96),
             (12.42,-34.36,51.34,51.7,1,1)]
        def foot(a,j):
            if j==0:return sole(a,-.54,2.89)
            if j==1:return sole(a,-.29,4.08)
            f,b,h,z,spread,blend=toe[j-2]
            c,k=cos(a),sin(a)
            y=(f+b)*.5+(f-b)*.5*k
            w=14.74+5.16*ramp(-.08,.535,k)-6.52*ramp(.45,1,k)+3.8*min(k,0)**2
            w=w*(1-blend)+15.13*blend
            x=32.46+3.04*ramp(-15,43,y)+w*spread*c
            z=z-(z-h)*ramp(-.76,.96,k)
            # Lift the vamp and taper the front edge into a shallow point.
            z+=2.8*(1-abs(c))*ramp(2,6,j)*(1-ramp(6,9,j))*max(k,0)
            z+=.91*sin(j*1.71+3.21*a)*max(k,0)*gauss((j-8.3)/2.55)
            return V((s*x+1.07,y,z))

        rows=[[sole(a,d,h) for a in angles] for d,h in
              [(-1.24,.15),(-.36,.29),(.14,.69),(.43,2.21),(.62,2.76),
               (.69,3.28),(.51,3.89),(-.73,4.44)]]
        across(rows,'darkLeather',tint=.62,cap_start=False,cap_end=False)
        bottom=rows[0]
        faces=[(14,13,15),(42,41,43)]
        for k in range(1,27):faces.append(((14-k)%56,(13-k)%56,15+k,14+k))
        patch('darkLeather',bottom,faces,tint=.46)
        welt('leather',lambda a,d,v:sole(a,d+.51,v+3.21),.38,n,.72,5)
        def heel(mat,profile,tint):
            loft(mat,[(s*31.55+.86,cy,z,w,r) for z,cy,w,r in profile],n=24,
                 first=X,axis=Z,power=.73,tint=tint)
        heel('darkLeather',[(.17,-26.51,7.48,7.4),(.4,-26.51,7.81,7.91),
             (2.91,-26.51,7.91,8.04),(3.67,-26.51,7.67,7.92),(11.92,-26.03,8.5,9.07),
             (14.22,-25.36,9.86,10.03),(17.67,-24.36,11.13,11.07)],.84)
        for h0 in (3.09,8.96,13.21):
            w=7.98+.074*(h0-3)
            heel('boot',[(h0,-26.37,w,w+.28),(h0+.63,-26.37,w+.01,w+.41)],.79)
        upper=[[foot(a,j) for a in angles] for j in range(12)]
        zs=[54.2]+list(range(56,87,2))+list(range(88,131,3))+[133,137,140,143,147]
        upper.extend([[shaft_surface(a,z) for a in angles] for z in zs])
        # Subtle wrinkles through the ankle continue across the front seam.
        grid('boot',upper,.988,loop=True,flip=s<0)
        def plate(j,k):
            # All edge vertices terminate close to the same vertical plane,
            # just behind the toe box. The top edge curves into the instep.
            f,b=(54.65,-35.83) if j<2 else toe[j-2][:2]
            spread=math.acos(min(.998,(31.2-(f+b)*.5)/((f-b)*.5)))
            a=pi/2+spread*k
            p=foot(a,j)
            t=ramp(1,6,j)
            # A raised medial rib catches a thin highlight on blued steel.
            normal=V((s*cos(a),sin(a)*(1-t),t*(1-.48*abs(k)))).normalized()
            p+=normal*(.79+.61*gauss(k/.155)*t)
            p.z+=.63*t*gauss(k/.41)
            return p
        shell=[[plate(j,k/14) for k in range(-14,15)] for j in range(7)]
        grid('sabatons',shell,1.,flip=s<0)
        line('steel',shell[-1],.54,7,tint=1.11)
        for side in (-1,1):
            line('steel',[plate(j,side) for j in range(7)],.53,7)
            line('sabatons',[plate(j,side*.18) for j in range(1,7)],
                 [.04,.13,.21,.26,.14,.06],5,tint=1.06)
            # Backstay and forward quarter meet at the top of the metal lip.
            a=side*pi/2
            path=[foot(a,j)+V((0,.28*side,.1)) for j in range(6 if side>0 else 1,12)]
            path.extend(shaft_surface(a,z,.24) for z in zs if z<131)
            line('darkLeather',path,.67,6,tint=1.16)
            for direction in (-1,1):
                angle=a+.116*direction
                p=[foot(angle,j)+V((0,.24*side,.06)) for j in range(7,12)]
                p.extend(shaft_surface(angle,z,.23) for z in zs if z<131)
                line('leather',p,.284,5,tint=.93)
            def quarter(a,j):
                return foot(a if side==1 else pi-a,j)
            path=[quarter(.16,j) for j in range(1,7)]
            path.extend(quarter(a,j) for a,j in [(.1,7),(-.04,8),(-.23,8),(-.45,8),
                         (-.66,8),(-.83,8),(-1.05,8),(-1.22,8),(-1.4,8),(-pi/2,8)])
            line('leather',path,.41,5,tint=.78)

        def tube(a,z,d=0):
            return shaft_surface(a,z,d)
        # Folded, split upper. A narrow return inside the lip hides the
        # leggings-to-leather transition when seen from above.
        def cuff(a,d,v):
            c=abs(cos(a))
            edge=175.36-24.43*(1-ramp(0,.84,c**.68))-1.91*cos(a)+.98*sin(4*a)
            z=126+(edge-126)*v
            depth=1.23+2.71*v**2+.78*sin(2*a+.6)*sin(pi*v)
            q=v-.61-.145*sin(a*3+.82)
            depth+=-.91*gauss(q/.049)+.53*gauss((q+.076)/.056)
            depth+=sin(pi*v)**2*(.72*sin(13*v+4*a)+.58*sin(19*v-3*a))
            return tube(a,z,depth+d)
        ring('boot',cuff,[(-2,.024),(-.15,0),(.38,.022),(.36,.065),
             (.08,.14),(.2,.24),(.24,.38),(.19,.448),(.16,.5),(.18,.55),(.25,.61),(.3,.66),(.24,.73),(.1,.8),(.57,.94),
             (.78,.974),(.34,1),(-.56,1.01),(-1.83,.997),(-2.52,.969),
             (-2.54,.8),(-2.48,.48),(-2.5,.32),(-2.25,.12),(-2,.024)],1.09,56)
        welt('leather',lambda a,r,b:cuff(a,r+.58,.97+b/40),.56,56,.87)
        welt('leather',lambda a,r,b:cuff(a,r+.28,.033+b/40),.54,40,.86)

        # Bias-cut crossing bands and running stitch around the folded tops.
        def tie(a,d,v):
            z=133+3.7*cos(a-.48)+v
            return tube(a,z,d+2.3)
        ring('darkLeather',tie,[(-.8,-3.4),(.78,-3.42),(1,-2.94),(1,2.9),
                 (.78,3.48),(-.8,3.48)],1.4,36)
        for v in (-3.2,3.2):
            welt('leather',lambda a,d,b:tie(a,d+.78,v+b),.39,36,1.23,4)
        stitched=[]
        for i in range(45):
            a=TAU*i/44
            stitched.append(tie(a,1.18,(-1)**i*2.38))
        line('fineBraid',stitched,.44,n=5,tint=.59)
        def lap(a,d,v):
            z=138-6.7*cos(a-.26)+v
            # Lift only the span wrapping over the embroidered band.
            layer=1.15*exp(-((z-133-3.7*cos(a-.48))/6)**2)
            return tube(a,z,d+2.87+layer)
        ring('boot',lap,[(-2.25,-2.6),(.95,-2.4),(1.06,-2.1),(1.03,2.1),
                        (.8,2.5),(-2.25,2.6)],1.25,40)
        welt('leather',lambda a,d,b:lap(a,d+.84,b+2.25),.4,40,1.13,4)

_elf_legs()
