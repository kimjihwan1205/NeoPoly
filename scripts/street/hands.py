"""Boxer-style fingerless gloves and bare articulated fingertips."""
palette.update({'gauntlet':('272727',.574,.021),'glovePiping':('151516',.574,.017),
    'fingernail':('573D30',.619,0)})
treatment_overrides.update({'gauntlet':('nappa',39)})
for s in (-1,1):
    bias=1.95 if s==1 else -1.58
    # Local D runs distally along the palm, A across its first knuckles,
    # B normal to the back of the hand. Thumb faces the front of the sheet.
    wrist=V((2+s*187.49,11.05,373.63+bias))
    D=V((s*.403,.29,-.867)).normalized()
    A,B=normalize(D,(-s*.061,1,.342))
    B*=s
    def p(u,v,d):
        return wrist+A*u+B*v+D*d
    profile=catmull([(-7,0,0,12.4,11.57),(2,0,0,12.8,11.23),(7,.34,.26,12.03,10.01),
                     (16,1.08,.31,14.62,10.78),(24,.71,.98,17.13,10.16),
                     (32,-.41,1.03,17.21,9),(38,-.86,.84,16.09,7.36),
                     (41,-.16,.16,14.81,5.44)],3)
    def palm(row,t):
        d,x,y,wx,wy=row
        k=sin(t)
        u=x+wx*sq(cos(t),.829)
        bulge=exp(-((d-32)/7.2)**2)*max(0,k)*(.58*cos(4*t+.63)+.46*cos(8*t))
        thenar=1.47*max(0,-k)*exp(-((u-6.6)/8.2)**2-((d-19)/12)**2)
        v=y+(wy+.22*sin(5*t+.59*d))*sq(k,.748)+bulge-thenar
        return p(u,v,d-.0139*u*u*exp(-((d-41)/11)**2))
    across([[palm(row,TAU*i/30) for i in range(30)] for row in profile],'gauntlet',D)
    for j in (5,7,17):
        line('glovePiping',[palm(profile[j],TAU*i/30) for i in range(31)],.34,5)
    for a in (.959,1.416,1.866,2.23):
        line('glovePiping',[palm(row,a) for row in profile[8:18]],.26,5,tint=1.31)
    # Keep the fingertips aligned with the curled palm in the front view.
    digits=[(11.76,38.21,4.38,.024,3.86),(3.38,41.34,4.54,-.021,5.86),
            (-5.05,37.27,4.18,-.069,7.66),(-12.66,31.39,3.68,-.115,9.39)]
    for i,(u,length,r,fan,curl) in enumerate(digits):
        y0=1.39-.081*abs(u)
        d0=34.26-.012*u*u
        def joint(t):
            return p(u+fan*length*t+.71*sin(t*pi),y0+3.2*t-(curl+2.74)*t**2,d0+length*t)
        sleeve=[(*joint(t),r*k,r*k*1.22) for t,k in
                ((-.105,1.13),(.091,1.29),(.225,1.125),(.34,1.041),(.361,1.093),(.398,1.09))]
        loft('gauntlet',sleeve,12,first=A)
        loft('glovePiping',[(*joint(t),r*1.11,r*1.34) for t in (.355,.39)],12,first=A)
        finger=[(*joint(t),r*k,r*k*1.081) for t,k in
                ((.24,.97),(.417,.94),(.51,.972),(.56,.904),(.689,.821),
                 (.74,.858),(.79,.83),(.88,.824),(.946,.726),(.993,.409),(1,.136))]
        loft('hand',finger,12,first=A,tint=.95+.048*cos(i))
        tangent=(joint(.976)-joint(.794)).normalized()
        U,N=normalize(tangent,A)
        N*=s
        oval('fingernail',joint(.878)+N*r*.778,(r*.542,r*.107,r*.719),
             axes=(U,N,tangent),n=10,rings=5,power=.732)
        for t in (.496,.726):
            line('hand',[joint(t)+A*(r*.63*sin(a))+B*(r*.979*cos(a)) for a in (-.79,-.38,0,.38,.79)],
                 .114,5,tint=.58)
    # Thumb metacarpal and web sit inside the glove envelope.
    thumb=[(7.18,-.27,8.41,6.4),(12,-1.82,13.81,7.1),(15.14,-4.17,21.75,6.62),
           (18.56,-7.03,28.54,5.71),(20.34,-10.21,33.01,5.2)]
    loft('gauntlet',[(*p(u,v,d),r) for u,v,d,r in thumb],14,first=B,smooth=2)
    loft('glovePiping',[(*p(u,v,d),r) for u,v,d,r in
         [(19.47,-9.21,31.91,5.43),(20.34,-10.21,33.07,5.37)]],14,first=B)
    tip=[(19,-7.41,29.3,4.87),(20.5,-10.4,33.1,4.81),(21.9,-12,36.1,4.51),
         (23.07,-13.57,39.8,4.36),(23.03,-14.22,43.57,3.9),(22.63,-14.28,45.76,2.6),
         (22.31,-14.3,46.3,.63)]
    loft('hand',[(*p(u,v,d),r) for u,v,d,r in tip],13,first=B)
    oval('fingernail',p(26.76,-13.42,41.31),(2.31,.37,3.32),axes=(B,A,D),n=10,rings=5,power=.782)
