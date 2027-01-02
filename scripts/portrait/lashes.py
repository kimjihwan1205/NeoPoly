"""Grow eyebrow and lash strands from the curved skin and lid boundaries."""
def eye_detail(*,street=False):
    # Use measured lid depths to avoid straight, floating lash strips.
    palette['arch']=('241918' if street else '624127',.73,0)
    palette['lash']=('190E0E' if street else '291719',.61,0)
    rng=random.Random(407)
    jitter=rng.uniform
    for sign in (-1,1):
        def surface(u,h,dep=.04):
            return V((sign*u,skin_plane(sign*u,h)+dep,h))
        for upper in (True,False):
            curve=[]
            for u in np.linspace(7.05,18.4 if street else 18.15,78):
                # Locate the step from inner socket to the front of the lid.
                h=np.arange(628,636,.043) if street else np.arange(650,657,.043)
                cut=(37.5 if street else 34)-.46*max(0,u-12)
                gap=[v for v in h if skin_plane(sign*u,v)<cut]
                if not gap or max(gap)>=h[-1] or min(gap)<=h[0]:continue
                edge=max(gap)+.18 if upper else min(gap)-.18
                lid=surface(u,edge,.078)
                lid.y=max(lid.y,skin_plane(sign*u,edge+(.38 if upper else -.31))+.024)
                curve.append(lid)
            n=len(curve)
            line('lash',curve,[.016+((.109 if street else .235) if upper else .043)*sin(pi*i/(n-1))**.52*(.78+.48*i/n) for i in range(n)],6,1 if upper else 5.15)
            if upper:
                crease=[surface(abs(c.x),c.z+.92*sin(pi*(i+1)/n)**.53+.18,.009) for i,c in enumerate(curve)]
                line('arch',crease,[.01+.046*sin(pi*i/n) for i in range(n)],5,1.05)
            for i,start in enumerate(curve[2:-2]):
                u=(i+2)/(n-1)
                if u<.08 or (not upper and i%2):continue
                span=(.48 if street else 1.16)*(.69+u*1.61)*jitter(.87,1.25)*(.66+.46*sin(u*pi))
                a=(u-.32)*1.2+jitter(-.24,.24)
                v=1 if upper else -.71
                end=V((sign*a,1.25-.32*u,v*(1-.34*u)))*span
                mid=V((sign*a*.48,.67-.28*u,v*.139))*span
                r=jitter(.038,.079)*(.77+.46*u)*(1 if upper else .71)
                line('lash',[start-Y*.03,start+mid,start+end],[r,r*.61,.005],4,jitter(.64,1.33),2)
        for k in range(250):
            t=rng.random()
            u=5.07+(18.06 if street else 14.83)*t
            h=659.63+1.84*sin(2.8*t)-.09*t-.59*t**7
            height=(.35+1.11*sin(pi*t)**.45)*(1-.63*t**3)
            if street:
                h=636.93+1.93*sin(2.91*t)-.17*t
                height*=1.22
            else:
                height*=1.12
            h+=jitter(-.92,.73)*height
            width=jitter(.58,1.49)*(.49+min(1,4*t))
            slope=.71*math.cos(2.8*t)-.7*t**5
            dz=width*slope+jitter(-.18,.22)+.12
            start=surface(u,h,-.035)
            mid=surface(u+width*.42,h+dz*.59+.20,.095)
            end=surface(u+width,h+dz,.106)
            r=jitter(.022,.064)*(.97-.22*t)
            line('arch',[start,mid,end],[r,r*.90,.006],4,jitter(.61,1.42),2)
