def sweep_hair():
    # Hair follows two local coordinates. Meridians gather at the leather tie,
    # so the direction used for fibre shading follows each lock as it bends.
    palette.update({'hair':('8C683E',.694,.02),'lightHair':('D1AD78',.612,.024),
                    'honey':('B28B57',.682,.025)})
    treatment_overrides.update({'hair':('silk',12.7),'honey':('silk',12.2),'lightHair':('silk',10)})
    def lock(mat,rows,shades):
        across(rows,mat)
        count=len(rows)*len(rows[0])
        parts[mat][3][-count:]=shades
        parts[mat][2][-count:]=[
            tuple((b-a).normalized()) for j in range(len(rows))
            for a,b in zip(rows[max(0,j-1)],rows[min(len(rows)-1,j+1)])]

    def sweep(mat,centers,radii,color,sections=5):
        rows=[];shades=[]
        up=X
        for j,c in enumerate(centers):
            direction=(centers[min(j+1,len(centers)-1)]-centers[max(0,j-1)]).normalized()
            up,side=normalize(direction,up)
            rows.append([c+radii[j]*(cos(a*TAU/sections)*up+sin(a*TAU/sections)*side)
                         for a in range(sections)])
            shades.extend([color]*sections)
        lock(mat,rows,shades)

    def gauss(t):
        return exp(-t*t)
    # Control meridians are taken from the front and profile of the sheet.
    # Root positions on the brow and nape are fitted to the sculpted skull.
    hairline=np.asarray(catmull([
        (0,0,36.9,680.56),(.22,5.1,36.4,679.53),(.44,10.1,34.2,678.52),
        (.65,14.36,31.1,677.29),(.82,16.71,28.9,676.28),(1.01,19.78,25,673.31),
        (1.16,21.54,22.65,669.63),(1.29,22.19,21.52,665.28),
        (1.43,22.81,18.46,659.67),(1.49,23.13,16.81,655.67),
        (1.56,23.53,17.29,650.95),(1.63,23.99,12.1,654.89),
        (1.73,24.22,9.73,657.05),(1.91,24.11,3.86,657.46),
        (2.03,23.21,2.41,644.57),(2.23,20.46,-2.2,636.13),
        (2.48,16.24,-7.7,631.63),(2.73,11.61,-14.18,625.11),
        (2.94,6.33,-18.23,622.56),(pi,0,-19.32,621.94)],6)).T
    roots={}
    def root(a):
        a=(a+pi)%TAU-pi
        key=round(a,4)
        if key in roots:return roots[key]
        t=abs(a)
        x,y,z=(float(np.interp(t,hairline[0],v)) for v in hairline[1:])
        x=math.copysign(x,a)
        z+=.21*sin(27*a)+.116*cos(14*a)
        back=globals().get('skull_back')
        if 1.01<=t<2.75:
            # Take the outer temple in profile. A ray from the front at
            # this tangent used to snap the hairline to the cheekbone.
            side=math.copysign(1,a)
            hit=vault.ray_cast((0,y,z),(side,0,0),29)[0]
            if hit:x=hit.x
        elif t<1.01 or t>2.86:
            sampler=skin_plane if t<1.01 else back
            if sampler:
                for i in range(5):
                    d=sampler(x,z)
                    if d is not None and abs(d-y)<8.51:
                        y=d
                        break
                    if i<4:x*=.99
        p=V((x,y,z))
        v=V((x/26.47,(y-3.12)/38.16,(z-657.91)/39.78)).normalized()
        ang=a
        arc=math.acos(max(-1,min(1,-.9536*v.y+.301*v.z)))
        roots[key]=(p,ang,arc)
        return roots[key]

    # Front/back samples alone cannot constrain the sides of the skull.
    # Cast outwards from the cranial centre to measure the first surface.
    # Stop before the outside of the ears when a ray crosses a helix.
    head_points=globals().get('points')
    head_faces=globals().get('faces')
    if head_points is None or head_faces is None:
        head_points,head_faces=parts['skin'][:2]
    vault=BVHTree.FromPolygons(list(head_points),list(head_faces))
    center=V((0,3.12,657.91))
    # Smooth the outer envelope in angular space to continue the skull
    # beneath the auricle. The first intersection alone can hit the ear.
    meridians,levels=128,74
    clearance=np.zeros((meridians,levels+1))
    for i in range(meridians):
        a=TAU*i/meridians
        for j in range(levels+1):
            v=2.6*j/levels
            ray=V((26.47*sin(a)*sin(v),38.16*(.301*cos(a)*sin(v)-.9536*cos(v)),
                   39.78*(.9536*cos(a)*sin(v)+.301*cos(v))))
            hit=vault.ray_cast(center,ray.normalized(),57)[0]
            if hit:
                extra=(hit-center).length-ray.length
                limit=5.17-4.61*gauss((hit.z-653.3)/10.7)*gauss((hit.y+3)/12.19)
                clearance[i,j]=min(limit,max(0,extra+1.46))
    for _ in range(8):
        clearance=.38*clearance+.155*(np.roll(clearance,1,0)+np.roll(clearance,-1,0)
                     +np.roll(clearance,1,1)+np.roll(clearance,-1,1))
    def envelope(a,v):
        i=(a%TAU)*meridians/TAU
        j=min(levels-.01,max(.01,v*levels/2.6))
        x,y=int(i)%meridians,int(j)
        xn=(x+1)%meridians
        u,t=i-int(i),j-y
        return ((1-u)*clearance[x,y]+u*clearance[xn,y])*(1-t)+(
                    (1-u)*clearance[x,y+1]+u*clearance[xn,y+1])*t

    def scalp(a,u,h=0):
        p,theta,arc=root(a)
        v=arc*(1-u)+.147*u
        # Broad swept sections, a centre part and finer curved temple locks.
        theta+=sin(pi*u)*(.116*sin(2*a)+.038*cos(4*a)-.037*sin(a))+.016*u
        x=sin(theta)*sin(v)
        y=.301*cos(theta)*sin(v)-.9536*cos(v)
        z=.9536*cos(theta)*sin(v)+.301*cos(v)
        normal=V((1.42*x,y,z)).normalized()
        shell=V((26.47*x,3.12+38.16*y,657.91+39.78*z))
        ring=V((6.26*sin(theta),-35.24+1.22*cos(theta),675.34+6.63*cos(theta)))
        shell=shell.lerp(ring,u**9)
        base_theta,base_arc=root(a)[1:]
        initial=V((26.47*sin(base_theta)*sin(base_arc),
            3.12+38.16*(.301*cos(base_theta)*sin(base_arc)-.9536*cos(base_arc)),
            657.91+39.78*(.9536*cos(base_theta)*sin(base_arc)+.301*cos(base_arc))))
        shell+=(p-initial)*gauss(u/.185)
        shell+=(shell-center).normalized()*envelope(theta,v)*(1-gauss(u/.041))
        edge=1.21*gauss(u/.033)+.396*gauss(u/.083)
        lift=.97*gauss((abs(x)-.21)/.28)*gauss((z-.76)/.33)
        lift-=1.01*gauss(x/.063)*gauss((z-.74)/.4)*(1-gauss(u/.086))
        q=shell+normal*(h+lift-edge)
        q.x*=1-.159*gauss((q.z-651.4)/10.2)*gauss((q.y-1.6)/7.96)
        q.x*=1+.041*gauss((q.z-665.8)/7.14)*gauss((q.y+8.7)/8.27)
        return q

    rows=[];shades=[]
    for j in range(26):
        row=[]
        u=(j/25)**1.25
        for i in range(100):
            a=TAU*i/100
            row.append(scalp(a,u,.41*(1-u**6)))
            shades.append(.52+.114*sin(a*13))
        rows.append(row)
    lock('hair',rows,shades)

    # The individual filaments are narrow ribbons with a fine taper at each
    # end. Use a stable tangent to keep each one flush with the lock below.
    def filament(material,centers,normals,radius,shade):
        verts=[];polys=[];tints=[]
        n=len(centers)
        for j,(pt,normal) in enumerate(zip(centers,normals)):
            tangent=centers[min(n-1,j+1)]-centers[max(0,j-1)]
            side=normal.cross(tangent).normalized()
            w=radius*(.087+.913*sin(pi*j/(n-1))**.61)
            verts.extend((pt+side*w,pt-side*w))
            tints.extend([shade*.91,shade])
            if j:polys.append((2*j-2,2*j-1,2*j+1,2*j))
        patch(material,verts,polys)
        parts[material][3][-len(verts):]=tints

    mats=['honey','hair','honey','honey','honey','hair','honey','honey','hair']
    count=38
    for i in range(count):
        a=TAU*(i-.5)/count
        def path(u,f=0,h=0):
            q=u+.004*sin(21*a)*gauss(u/.22)
            theta=a+(.026*sin(pi*u*1.9+i)+.044*sin(i*.69))*sin(pi*u)
            width=pi/count*(1.23+.17*cos(i*42.93+u*4.6)+.14*sin(i*2.48))*(1-.16*gauss(u/.052))
            b=theta+f*width
            ht=(.72+.21*sin(i*1.696)+.19*cos(i*3.18+u*TAU))*(.55+.45*gauss((u-.18)/.3))
            return scalp(b,q,(ht+h)*(1-u**6)*(.18+.82*min(1,u/.135)))
        rows=[];shades=[]
        for j in range(20):
            u=(j/19)**1.35
            row=[]
            for k in range(12):
                v=TAU*k/12
                height=sin(v)*(.62+.24*gauss((u-.14)/.23)+.18*sin(2.89*i+3.28*u))
                row.append(path(u,cos(v),height))
                c=.641+.284*sin(v)+.136*cos(i*7.515+v*4+.22*u)-.354*gauss(u/.141)
                shades.append(c)
            rows.append(row)
        lock(mats[i%len(mats)],rows,shades)
        for strand in range(2):
            centers=[];radii=[]
            for j in range(16):
                u=(.012+.047*(1+sin(i*6.879)))+.746*j/15
                f=.32*sin(4.5*u+i*8.4)+.66*(strand-.5)
                height=sqrt(1-f*f)*(.62+.24*gauss((u-.14)/.23)+.18*sin(2.89*i+3.28*u))
                centers.append(path(u,f,height+.032))
                radii.append(.008+.082*sin(j*pi/15)**.61)
            sweep('lightHair' if strand else 'hair',centers,radii,.87,4)
        for strand in range(5):
            seed=i*23.13+strand*6.87
            centers=[];normals=[]
            for j in range(22):
                v=j/21
                u=.042+.036*sin(seed*.57)+v*(.76+.149*sin(seed))
                f=(strand-2)*.313+.163*cos(seed+u*3.6)+.038*sin(v*8+seed*4)
                ripple=.12*sin(v*7.31+seed*.87)
                height=sqrt(1-f*f)*(.62+.24*gauss((u-.14)/.23)+.18*sin(2.89*i+3.28*u))
                q=path(u,f,height+.046+ripple)
                centers.append(q)
                normals.append((q-center).normalized())
            filament('lightHair' if strand%2==0 else 'hair',centers,normals,.044+.019*sin(seed),
                     (.97 if strand%2==0 else .43)+.16*cos(2.5*seed))

    # Separate temple wisps, layered diagonally between the larger ridges.
    # The tapered root is embedded tangentially in the forehead.
    for s in (-1,1):
        for i in range(18):
            t=.051+.097*i+.019*sin(i*6.8+s*2.12)
            centers=[];radii=[]
            for j in range(11):
                v=j/10
                u=-.005+(.37+.12*cos(i*9.27+s))*v
                a=s*(t+.026*sin(v*pi+i*.82)-.125*sin(v*pi/2)*sin(t))
                centers.append(scalp(a,u,.83+.99*sin(v*pi)+.19*cos(i*3.2)))
                radii.append(.012+(.165+.087*cos(i*4.03))*sin(v*pi)**.69)
            sweep('hair' if i%3==2 else 'honey',centers,radii,.67+.28*cos(i*6.73))
    # Vary the direction and density of fine hair at the temples. Keep
    # roots embedded, then trace the initial bend of the larger sections.
    for s in (-1,1):
        for i in range(128):
            a=s*((i+.42)*.01178+.0049*sin(24.26*i))
            start=.002+.009*sin(4.178*i)+.007*cos(2.719*i)
            spread=.045+.034*cos(5.34*i)
            centers=[];width=[]
            for j in range(10):
                v=j/9;u=start+v*(.148+.043*sin(1.8*i))
                theta=a-s*spread*sin(v*2.03)*sin(abs(a)+.81*v)
                lift=.143+.831*sin(pi*v)+.203*sin(i*1.16)
                p=scalp(theta,u,lift)
                if abs(a)<1.57 and j<4:
                    # Start in the curved forehead, hug it, then sweep
                    # each fine wisp back into the larger lock above it.
                    p.z-=max(0,1-v*2.5)*(.56+.254*sin(12.057*i))
                    edge=skin_plane(p.x,p.z)
                    if edge is None or abs(edge-p.y)>7:edge=p.y
                    k=.5+.5*cos(pi*j/4)
                    p.y+=(edge-p.y-.068+.287*sin(pi*v))*k
                centers.append(p)
                width.append(.006+(.057+.016*cos(i*12.71))*sin(pi*v)**.84)
            sweep('honey' if i%4 else 'hair',centers,width,.821+.133*sin(i*5.027),4)
    # Binding with two narrow saddle-stitched edges.
    loft('darkLeather',[(0,-32.4,674.67,6.45),(0,-33.8,675.1,7.98),
                         (0,-36.8,675.31,7.95),(0,-38.2,675.56,6.83)],n=28,smooth=2)
    for y in (-33.8,-36.8):
        ring=[(7.98*sin(t*TAU/28),y+1.39*cos(t*TAU/28),
               675.23+7.91*cos(t*TAU/28)) for t in range(29)]
        line('leather',ring,.28,6,tint=1.06)

    # Width, thickness and sweep down the length of the free tail. The loose
    # ends clear the bow case rather than crossing into its rear-facing plane.
    guide=catmull([(0,-35.3,675.11,6.24,6.31),(-.21,-43.3,675.42,9.64,6.92),
                   (-.94,-51.54,672.19,11.12,7.14),(-.59,-55.69,663.13,11.54,8.28),
                   (-.64,-55.5,646,11.76,8.67),(-.52,-54.68,617,11.12,7.94),
                   (-.25,-55.74,596,10.02,7.32),(-.51,-61.28,572,9.23,6.75),
                   (0,-65.41,547.32,8.38,5.24),(-.26,-66.63,523.51,6.34,4.27),
                   (.58,-66.86,506.14,3.4,2.48),(.92,-65.01,495.81,.44,.34)],3)
    centers=[V(d[:3]) for d in guide]
    length=len(guide)-1
    axis=[normalize((centers[min(j+1,length)]-centers[max(j-1,0)]).normalized(),X)
          for j in range(length+1)]
    rows=[];shades=[]
    for j,c in enumerate(centers):
        a,b=axis[j];w,d=guide[j][3:]
        rows.append([c+.886*(a*(w*cos(i*pi/10))+b*(d*sin(i*pi/10))) for i in range(20)])
        shades.extend([.88]*20)
    lock('hair',rows,shades)
    for i in range(17):
        rows=[];shades=[];wisps=[];radii=[]
        phase=i*TAU/17
        for j,c in enumerate(centers):
            a,b=axis[j];w,d=guide[j][3:];u=j/length
            t=phase+.39*sin(u*pi)*sin(phase*1.17+u*TAU*.52)+.12*sin(u*TAU*1.41+phase*4.01)
            depth=.89+.043*sin(i*2.95+u*7.1)
            thick=.173+.035*sin(i*2.38+u*5.57)
            def tail(theta,size):
                v=t+.256*theta
                return (c+(a*(w*cos(v))+b*(d*sin(v)))*(depth+thick*size)
                        +Z*(u**7*(4.88+5.29*sin(phase*4.54)))
                        +X*(u**5*1.7*cos(phase)))
            rows.append([tail(cos(k*TAU/10),sin(k*TAU/10)) for k in range(10)])
            shades.extend([.61+.304*sin(k*TAU/10)+.11*cos(i*7.1+k*4.34) for k in range(10)])
            wisps.append(tail(.31*cos(u*7+phase),1.03))
            radii.append(.018+.15*sin(pi*u)**.67)
        lock(mats[(i*4)%len(mats)],rows,shades)
        if i%2:
            sweep('lightHair',wisps,radii,.92)
        if i%3!=2:
            tips=[]
            for j in range(13):
                u=j/12
                c=wisps[length-12+j]
                tips.append(c+V((sin(phase)*1.68*u,cos(phase)*1.16*u,
                                 -(1+2.1*sin(phase))*u**4)))
            sweep('honey',tips,[.024+.29*sin(k*pi/12) for k in range(13)],.89)
sweep_hair()
