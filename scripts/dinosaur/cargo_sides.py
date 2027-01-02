"""Sewn oxblood bags and the small tapering horn cups behind them."""
palette.update({'gusset':('582624',.591,.013),'cup':('846041',.622,.019)})
treatment_overrides.update({'gusset':('hide',39),'cup':('briar',28)})

# The teardrop end gussets show how the hide rolls over the filled base.
# Map the same outline across both sides and tuck the corners independently.
cross_section=[(53.6,448.2),(56.5,442.8),(63.2,440.4),(70.9,441.6),
               (78.1,448.5),(84.1,457.9),(90.4,470.7),(94.2,481.4),
               (92.6,486.8),(88,489.5),(81.6,488.5),(74.6,482.9),
               (63,465.6),(55.9,454.6)]
section=catmull([cross_section[-1],*cross_section,*cross_section[:2]],3)[3:-4]
cover_cut=catmull([(49.8,448.6),(51.5,441.9),(55.1,439.1),(62.1,437.3),
                   (70.2,437.8),(77.2,441.9),(82.6,448.3),(86.2,454.1),
                   (89.1,460.7),(91.6,467.4)],3)

for s in (-1,1):
    def gusset(x,z,t):
        u=438+26.43*t-.046*(z-463)
        gathered=(g(t-.86,.17)+g(t+.86,.17))*g(z-468,17)
        x+=.74*s*t+.38*cos(.37*z+1.66*t)
        x+=gathered*(.79*sin(11.31*t+.41*z)+.69*cos(18.41*t-.35*z))
        z+=.37*s*t+1.06*(1-t*t)*g(z-488,9)
        z-=.31*cos(x*.36-.17*u)*g(z-471,21)
        return V((s*x,u,z))
    def bag(t):
        k=abs(t)
        trim=1-.064*k**5
        return [gusset(75+(x-75)*trim,465+(z-465)*trim,t) for x,z in section]
    def end(sign,h):
        lip=bag(sign)
        ctr=V((s*76.2,438+sign*26.65,465.4))
        return [p.lerp(ctr,h)+Y*sign*sin(pi*h)*(1.69+.61*sin(j*.62-.5*s))
                for j,p in enumerate(lip)]
    rows=[end(-1,t) for t in (.944,.72,.46,.28,.14,.06)]
    rows+=[bag(t) for t in np.linspace(-1,1,29)]
    rows+=[end(1,t) for t in (.06,.14,.28,.46,.72,.944)]
    wind('gusset',rows,Y,[.91 if i<6 or i>34 else 1.17 for i in range(len(rows))])

    def lid(i,t):
        x,z=cover_cut[i]
        f=i/(len(cover_cut)-1)
        # Bow the front of the flap around the clasp, with a short straight
        # cut on either side rather than a scallop along the entire flap.
        lift=(abs(t)**1.24*6.87+.81*t)*ramp((f-.44)/.56)
        z+=.58*t*s-lift-.56*sin(3.1*t+.7*s)*g(f-.27,.18)
        x+=.42*sin(4.91*t+.35*i)*g(f-.62,.33)
        x-=.45*lift+.37*t*t
        x+=.57*ridge(t-.75*s+.84*(f-.75),.09)*g(f-.82,.28)
        u=438.1+t*(27.19-.76*g(f-.97,.14))-.044*(z-461)
        return V((s*x,u,z))
    rows=[[lid(i,j/15) for j in range(-15,16)] for i in range(len(cover_cut))]
    shell('satchel',rows,lambda p:V((s*(abs(p.x)-63),0,min(-6,p.z-462))),1.31,1.13)
    tube('latigo',rows[-1],.47,6,tint=.78)
    tube('satchel',rows[-2],.262,5,tint=1.37)
    for j in (-1,1):
        welting(bag(j),.59,'latigo',.91)
        edge=[lid(i,j) for i in range(len(cover_cut))]
        tube('latigo',edge,.51,6,tint=.92)
        # Saddle stitches alternate across the turned leather and gusset.
        for k in range(5,len(edge)-2,2):
            a=lid(k,.957*j)
            b=lid(k+1,j)
            normal=V((s*(abs(b.x)-63),0,min(-6,b.z-462))).normalized()
            tube('thread',[a+normal*.47,b+normal*.61+Y*j*.21,b+Y*j*.51-normal*.86],
                 .315,5,tint=1.06)
        lip=bag(j)
        for k in range(17,29):
            a,b=lip[k],lip[k+1]
            out=V((s*(abs(a.x)-79),0,a.z-462)).normalized()
            tube('thread',[a+out*.72-Y*(.88*j),a.lerp(b,.24)+out*.83+Y*(.27*j),
                           a.lerp(b,.57)+Y*(.79*j)-out*.39],.281,5,tint=.86)

    # Thread a narrow leather thong through the centre and under the toggle.
    tip=lid(len(cover_cut)-1,0)
    buckle=[lid(i,0)+X*(s*.67) for i in range(22,len(cover_cut))]
    buckle.extend([tip+V((s*1.1,-.12,1.58)),tip+V((s*.46,.07,3.74)),tip+V((s*1.2,.21,5.64))])
    strip('latigo',buckle,1.03,.49,X*s,1.06)
    for k in (0,-2):
        oval('bronze',buckle[k]+X*(s*.51),(.58,.81,.81),n=10,rings=5,tint=.82)
    tube('darkLeather',[tip+V((x*s,y,z)) for x,y,z in
        [(.07,-2.19,1.59),(1.45,-1.48,1.77),(1.77,.39,1.91),(1.42,1.62,1.72),(.04,2.31,1.61)]],
        .61,6,tint=.71,smooth=2)
    # A short band around the flared opening of the drinking horn. The
    # narrow end bends back and rests on the upper thigh.
    horn=catmull([(65.21,476.9,439.3,10.71),(67.1,476.7,445.1,10.32),
                (69.16,476.6,452.1,9.44),(71.89,476.8,462.1,8.17),
                (74.97,478.92,471.9,6.41),(77.2,482.7,480.02,5.41),
                (78.15,486.4,484.78,3.47),(78.39,488.08,486.03,1.06)],4)
    def band(st,a,d=0):
        x,u,z,r=st
        radius=r+d+.157*cos(8*a+.328*z)
        return V((s*(x+cos(a)*radius),u+sin(a)*radius,
                 z-(.27*cos(a)+.08*sin(a))*radius+.18*cos(4*a)))
    rows=[ring(band,station,28) for station in horn[::-1]]
    rows.extend([[band(horn[i],j*TAU/28,-1.12) for j in range(28)] for i in range(12)])
    wind('cup',rows,Z,[1.08]*len(horn)+[.48-.033*i for i in range(12)])
    for i in (1,4,12):
        welting([band(horn[i],j*TAU/32,.58) for j in range(32)],1.14 if i<6 else .81,
                'thread' if i<6 else 'latigo',1.08)
    if s>0:
        oval('cup',(65.3,476.9,439.4),(9.71,9.44,1.91),n=24,rings=6,tint=.64)
