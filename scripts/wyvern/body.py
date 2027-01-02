"""Continuous belly, articulated osteoderms and the S-curve of the tail."""
exec((model_dir/'common.py').read_text(),globals())

rows=[];shades=[];uv=[];length=0
for j,(y,z,x,up,down,theta) in enumerate(coarse):
    if j:length+=math.hypot(y-coarse[j-1][0],z-coarse[j-1][1])
    row=[]
    for i in range(60):
        a=i*TAU/60
        row.append(hide(y,a))
        d=max(0,-cos(a));k=(.89+.18*cos(6*a+y*.37)+.08*sin(y*.77-11*a))
        shades.append((k*(1+d*.37),k*(1+d*.22),k))
        # The taper of the tail gradually reduces the apparent scale size.
        uv.append((i,60,TAU*(14+.42*x),length,0))
    rows.append(row)
mesh_grid('scales',rows,closed=True,shades=shades,uv=uv)

def lamella(y0,y1,span,dorsal,thickness,point,mat,N=22,crest=0,flair=0,rim=True):
    # A chevron arch on the chest, a keeled shield elsewhere. The ventral
    # plates curve towards the tail while their lateral corners climb the ribs.
    def skin(t,v,r=0):
        sign=1 if dorsal else -1
        w=(1-.18*t)
        a=v*span*w
        y=mix(y0,y1,t)+point*(abs(v)**.84-.49)*(.93+.07*t)
        y+=flair*(t-.2)*g(abs(v)-.79,.18)
        y=min(125,max(-337,y))
        k=thickness*(.63+.48*sin(pi*t)+.42*(1-t)-.29*abs(v))
        k+=crest*(1-.54*t)*g(v,.128)
        k+=.22*sin(a*11+y*.39)+.145*cos(a*5-y*.67)
        k+=.26*cos(a*23+2.6*t+y0)*sin((v+1)*2*pi)
        return hide(y,a if dorsal else pi-a,k+r)
    layers=[(-.014,-thickness*1.17),(0,-.18),(.047,.046),(.12,.036),(.31,0),(.57,0),(.8,0),(1,-.37),(1.03,-thickness*1.24)]
    rows=[];tints=[]
    for j,(t,r) in enumerate(layers):
        row=[]
        for i in range(N+1):
            v=i*2/N-1
            row.append(skin(t,v,r-(max(0,abs(v)-.86)/.14)**3*.65*thickness))
            val=[.39,.8,1.21,1.04,.96,.89,.68,.54,.38][j]
            tints.append(val*(.93+.15*cos(4*v+y0*.16)+.09*cos(12*v)))
        rows.append(row)
    mesh_grid(mat,rows,shades=tints,grain=spine(y0)[1])
    if rim:
        pipe('edge',[skin(.068,i*1.9/N-.95,.06) for i in range(N+1)],
             min(.64,thickness*.205),.76,5)
    return skin

# Upper tail from a lance point to the pelvic plate.
bands=[-323,-312,-301,-290,-279,-268,-256,-243,-230,-218,-207,-196,-185,
       -174,-162,-150,-137,-124,-112,-102,-94,-86,-78,-70,-61,-52,-43,-34,-25,-16]
for i,(a,b) in enumerate(zip(bands,bands[1:])):
    x=spine(a)[3]
    f=min(x/10,1)
    pitch=1.7*f+1.32*g(a+71,65)
    s=lamella(a,b+2.31,1.42,True,1.24*f+.53,pitch*1.8,'carapace',16,1.39*f)
    if i<24:
        lamella(a+.4,b+2,1.46,False,.79*f+.76,pitch*1.9,'scoot',14,.44*f,rim=(i%2==0))
    p=s(.34,0)
    _,D,N,*_=spine(a)
    size=f*(4.86+3.22*g(a+122,71)+2.4*g(a+48,24))
    horn(p-N*1.65,p+N*size-D*size*.77,size*.315,-D*2.8,'carapace',9,1.32)
    for sign in [-1,1]:
        side=normal_at(a,.98*sign)
        p=s(.44,.705*sign)
        shield('carapace',p-side*.42,-D,side,9.8*f,3.6*f,1.1,1.37,1.3)
        if i>5:
            horn(p-side,p-D*(3+f*1.81)+side*(2+f*1.84),1.68*f,-D,'edge',8,.78)
    if 15<=i<=18:
        q=hide(a,pi,.61)
        size=[18,14,11,7][i-15]
        horn(q,q-D*size-N*(size*.61),3.2,-N*12,'horn',10,.86)

# The distal tail has three pairs of flat, backward-swept barbs in plan view.
for side in (-1,1):
    for j in range(3):
        y=-314+13*j
        C,D,N,w,*_=spine(y)
        s=X*side
        r=5.3+2.61*j
        p=C+s*(w-.94)+N*.54
        tip=p+s*r-D*(12.2+.84*j)-N*(2.21+.52*j)
        sweep('carapace',[(*(p+D*2.74),3.32,1.51),(*(p+s*2.31),5.23,1.78),
                         (*(p.lerp(tip,.54)+D*1.44),2.8,1.26),
                         (*(p.lerp(tip,.86)+D*.9),1.12,.54),(*tip,.043,.047)],
              10,3,D,1.34,.018,.28)
        pipe('edge',[p+D*5.21+N,p+s*3.36+D*3+N,
                     p.lerp(tip,.52)+D*4.12+N*.62,tip],
             [.24,.46,.24,.038],.67,5,3)

# The throat and breast have broad, overlapping shield rows.
breast=[-54,-45,-36,-28,-20,-12,-4,5,15,25,35,45,55,64,73,82,91,100,109,118]
for i,(a,b) in enumerate(zip(breast,breast[1:])):
    wide=g(a-2,43)
    cap=lamella(a,b+3,1.08+.16*wide,False,1.55+1.37*wide,
                  6.8+13.5*wide,'scoot',24,1.9*wide,1.62*wide)
    if wide>.25:
        for side in [-1,1]:
            pipe('edge',[cap(.31,v*side,.1) for v in [.01,.16,.27,.35,.41]],
                 [.28,.33,.3,.17,.055],.65,5)

# Raised collar and saw-toothed nuchal plates lead into the horned brow.
neck=[-12,0,12,24,35,46,56,67,78,89,100,110,120]
for i,(a,b) in enumerate(zip(neck,neck[1:])):
    cap=lamella(a,b+3,1.55,True,2.3,6.7,'carapace',22,2.09,.9)
    _,D,N,x,_,_=spine(a)
    height=3.5+6.18*g(a-70,38)+2*g(a-109,18)
    p=cap(.3,0)
    if a>34:
        horn(p-N*.99,p-D*height*.79+N*height,height*.339,-D*2,'carapace',12,1.25)
    for sign in (-1,1):
        for j in [.48,.84]:
            p=cap(.49,j*sign)
            outer=normal_at(a,1.5*j*sign)
            shield('carapace',p-outer,-D,outer,11,3.8,1.46,1.2,4)
            horn(p-outer,p-D*6+outer*3.34,1.63,outer,'edge',8,.86)
