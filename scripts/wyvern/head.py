"""Open jaws. The shape of each transverse section follows the gums below,
an orbital recess at the side, and the ridged nasal bone along the centre."""
exec((model_dir/'common.py').read_text(),globals())

# Forward distance, width, crown, widest part and lip.
maxilla=[
 (103,7.5,180.3,171.3,164),(110,12,182.4,171,159),
 (116,15.7,182.6,170,156),(122,17.4,182,167,154.6),
 (128,17.8,180.5,165.6,155.3),(133,16.15,178.5,164.2,156.6),
 (137,14.11,175.6,164.2,156.8),(141,11.86,172.26,162,156.3),
 (145,10.71,168.4,160.2,155.9),(150,9.81,164,158.8,154.8),
 (155,9.12,161.8,157.3,154.1),(161,8.24,161.4,156.1,153.28),
 (166,8.45,162.2,156.4,152.6),(169.8,7.33,161.7,155.53,151.85),
 (172.6,5.92,160,154.12,150.79),(173.8,3.9,158,153,148.69),
 (174.2,.8,156.1,152.65,149.72)]
mandible=[
 (96,1.71,165.8,162.52,159.3),(100,4.44,164.41,157.4,153.12),
 (105,7.1,160.21,154,147.11),(111,10.75,159.47,151,143.32),
 (118,13.85,156.51,148.9,140.11),(123,14.1,153.32,146.13,138.64),
 (129,12.48,148.82,142,136.31),(135,11.7,143.15,138.32,133.4),
 (141,10.62,138.4,134.86,130.03),(148,8.63,133.84,131.7,127.11),
 (153,6.61,132.3,128.74,124.6),(155.8,4.42,132.8,129.15,125.14),
 (157.13,2.78,132.5,129.2,126.19),(157.82,.96,131,129,127)]
upper=np.asarray(catmull(maxilla,4));lower=np.asarray(catmull(mandible,4))
def level(y,jaw=upper):
    i=min(len(jaw)-1,max(1,int(np.searchsorted(jaw[:,0],y))))
    a,b=jaw[i-1],jaw[i]
    return a+(b-a)*sat((y-a[0])/(b[0]-a[0]))

def profile(y,angle,high):
    _,w,top,zc,bottom=level(y,upper if high else lower)
    c,s=cos(angle),sin(angle)
    inside=(c<0)==high
    az=sq(c,.54 if inside else .89)
    z=zc+(top-zc if c>0 else zc-bottom)*az
    x=w*sq(s,.73 if inside else .85)
    if high:
        dip=g(y-137,4.7)*g(z-165,3.6)
        x*=1-.17*dip+.04*g(y-130,5)*g(z-160,5)
        z+=1.65*g(y-135,16)*g(x,3)*max(0,c)
        z+=.72*g(y-164,5)*max(c,0)*g(abs(x)-5,3.2)
    else:
        z-=.51*g(x,3.9)*max(0,-c)
    return V((x,y,z))

def jaw_shape(data,high,n):
    # Project the short, blunt ends in the dominant tangent plane. A radial
    # seam all the way to the tip would collapse many scales onto one point.
    rows=[];vals=[]
    for y,w,top,cz,low in data:
        row=[]
        for i in range(n):
            a=i*TAU/n
            pt=profile(y,a,high)
            row.append(pt)
            f=.95+.11*sin(y*.91+i*.6)+.07*cos(y*.36+3*i)
            if high:f*=1-.59*g(y-137.3,4.7)*g(pt.z-165,3.3)
            vals.append(f)
        rows.append(row)
    mesh_grid('fineScales',rows,closed=True,shades=vals,grain=Y)
jaw_shape(upper,True,44)
jaw_shape(lower,False,36)

# Palate, tongue and floor of the mouth sit inside the margins of the lips.
def inside(y,v,high,lift=0):
    _,w,top,zc,low=level(y,upper if high else lower)
    z=low if high else top
    return V((w*v,y,z+(-1 if high else 1)*(.34+.44*(1-v*v)+lift)))

for high,initial,end in [(True,116,172),(False,113,156.4)]:
    rows=[]
    for j in range(32):
        y=mix(initial,end,j/31)
        rows.append([inside(y,i/10*.844,high,.17*cos(.9*y)) for i in range(-10,11)])
    mesh_grid('oral',rows)
    for j in range(9):
        y=mix(129,164 if high else 154,j/8)
        pipe('gum',[inside(y+.94*abs(i/7),i/7*.71,high,.22) for i in range(-7,8)],
             .32,.76,5)
sweep('oral',[(0,113,155,9,6),(0,122,152,11,5.64),(0,126,151.36,9.8,4.8),
              (0,129,151.18,8.61,2.71),(0,131,150.12,7.23,1.36)],22,3,X,1.15)
sweep('tongue',[(0,123,149,5,1.9),(0,130,145.66,7.51,3.5),
          (0,136,142.36,7.16,2.85),(0,143,139.17,6.48,2.26),
          (0,147,136.57,4.62,1.73),(0,151.95,133.7,3.37,1.14),
          (0,153.8,133.51,1.23,.53)],20,3,X,1,.016,.42)


marker=mark()
# Substantial jaw muscles and the flexible tissue of the cheek.
sweep('fineScales',[(7.5,103,158.3,1.55),(10.8,109,153.1,3.27),(14,114,151.4,4.17),
    (14.86,120,148.75,4.03),(14.38,125,145,3.17),(10,131,139.27,1.24)],14,3,X,1.02,.028,uv=True)
sweep('gum',[(11,120,154,1.64),(11.45,124,152.3,1.5),(11.8,127,149.9,.93),
         (11.24,130,148.6,.32)],11,3,X,.79)
for high,y0,y1 in [(True,123,172.8),(False,122,156.5)]:
    margin=[inside(mix(y0,y1-1.9,i/24),.74,high,.22) for i in range(25)]
    margin.extend([inside(y1-1.2,.66,high,.17),inside(y1-.55,.55,high,.07),inside(y1,.28,high,0),inside(y1,.0,high,-.07)])
    pipe('gum',margin,.71,.89,7)
    margin=[inside(mix(y0,y1-1.89,i/28),.858,high,-.72) for i in range(29)]
    margin.extend([inside(y1-1.2,.729,high,-.48),inside(y1,.49,high,-.25),inside(y1+.6,.17,high,-.12),inside(y1+.63,0,high,-.19)])
    pipe('fineScales',margin,.89,.98,7)
    teeth=16 if high else 13
    for i in range(teeth):
        u=i/(teeth-1)
        y=mix(128.96 if high else 126,y1-1.83,u)
        pos=inside(y,.702,high,-.58)
        h=(2.5+1.8*u+(.3 if i%2 else -.27))*(1 if high else .874)
        if i in (4,10,14):h*=1.45
        d=V((-.16,-.34 if high else .37,-1 if high else 1))
        r=min(1.12,h*.215)
        sweep('ivory',[(*pos,r),(*(pos+d*h*.27),r*.88),(*(pos+d*h*.66+Y*.49),r*.5),
                       (*(pos+d*h),.03)],8,2,X,.96,.018,.28)
    for x in [1.15,3.03]:
        y=y1-.53
        p=inside(y,.1,high,-.12);p.x=x
        horn(p,p+V((-.3,-.5,-3.16 if high else 2.39)),.77,Y*1.62,'ivory',8)

# The pupil plane is turned towards the nose, so both eyes remain visible head-on.
center=V((13.54,137.79,165.18))
N=V((.736,.666,.132)).normalized()
A=V((-N.y,N.x,-.355)).normalized()
B=N.cross(A).normalized()
A=B.cross(N).normalized()
def lid(t,top=True,depth=0):
    width=3.04
    h=(1.04 if top else -1.21)*max(0,1-t*t)**.718
    return center+A*(t*width)+B*h+N*(.72-.84*t*t+depth)
oval('groove',center-N*.48,(5.55,3.08,1.26),(A,B,N),22,10,tint=.44)
oval('iris',center-N*.1,(2.86,1.14,1.29),(A,B,N),22,11,tint=1.22)
oval('ember',center+N*.75,(1.22,1.02,.67),(A,B,N),20,10)
oval('pupil',center+N*1.23,(.34,.91,.23),(A,B,N),14,9)
oval('glint',center+N*1.39+A*.41+B*.29,(.2,.15,.11),(A,B,N),9,6)
for top in [True,False]:
    pipe('groove',[lid(t/9,top,.08) for t in range(-9,10)],.33,.79,6)
    pipe('fineScales',[lid(t/9,top,.13)+B*(.73 if top else -.83) for t in range(-9,10)],
         [(1.21 if top else .92)*(1-.51*(t/10)**2) for t in range(-9,10)],1.27,8)
# The brow terminates at the nasal bridge and launches the outer horn.
sweep('carapace',[(20.4,114,178.7,.3),(19.3,120,176.9,2.7,3.2),
     (17.62,126.28,174.2,4.3,4.33),(15.92,132.82,170.13,3.72,3.15),
     (13.53,138.33,167.91,2.31,1.83),(10.5,142.7,165.6,1.8,1.39),
     (8.37,147,164,1.16,.91),(5.7,157.5,161.5,.26)],18,3,X,1.23,.039,uv=True)
pipe('edge',[(19.48,121,177.36),(20.47,127,174),(18.1,133.6,170.04),
              (14.1,139.5,167.51),(9.8,144.5,165.73),(7.21,151,163.26)],
              [.31,.74,.97,.72,.42,.09],.91,7,4)
sweep('fineScales',[(8.29,147.1,158.71,.48),(11.67,141.8,160.01,1.55),
          (15.1,136.22,161.34,2.39),(18.5,128.65,161.61,3.27),
          (19.6,122,162.34,4.03),(19.63,116,162.72,3.23),
          (22.11,106.2,163.91,.049)],15,3,X,1.16,.048)
for j in range(5):
    y=136-4.1*j
    n=V((.93,.26,.18)).normalized()
    shield('carapace',V((16.6+min(3,j*1.48),y,161.4+j*.53)), -Y+.36*Z,n,
           6+j*1.39,1.91+j*.41,1.14+j*.128,.97+j*.07,2.54)
for j in range(3):
    p=V((16.58,118.4-j*1.23,153.6-j*4.5))
    horn(p,p+V((4.88,-9.83-1.6*j,-1.11-j*1.58)),1.95+.37*j,-Z*1.73,'horn')
for j in range(3):
    y=127+5.68*j
    p=V((13.5-j*.85,y,139.7-2.96*j))
    shield('fineScales',p,-Y-.25*Z,X,10.25-j*.68,3.26-j*.47,1.23,1.08)
    horn(p,p+V((2.63,-8.93+j*1.27,-5.45+j*.7)),1.88-j*.23,-Z*2,'horn',9,1.2)

# Fluted horns have a thicker, ringed root and a fine recurved point.
for j,(base,ctrl,guide) in enumerate([
    ((15,124,174),[(18.21,121.6,180.1,4.2),(21.64,116.36,186,3.09),
      (23.2,109.58,192.6,2.58),(25.73,106.12,197.1,1.43),
      (26.93,102.2,202.74,.06)],X),
    ((8.2,137.5,174.1),[(8.88,134.3,178.9,3.11),(10.69,129.53,184.1,2.54),
      (12,125.29,189.6,1.46),(13.7,121.52,194.62,.07)],X)]):
    data=[(*base,5.14 if not j else 3.6),*ctrl]
    sweep('horn',data,18,5,guide,.93,.097,.36,True)
    data=catmull(data,5)
    for k in range(3,len(data)-3,3):
        p,r=V(data[k][:3]),data[k][3]
        D=(V(data[k+1][:3])-V(data[k-1][:3])).normalized()
        a,b=normalize(D,guide)
        pipe('edge',[p+r*(a*cos(i*TAU/13)+b*sin(i*TAU/13))+D*.25*sin(i*TAU/13*3) for i in range(14)],
             min(.32,r*.121),.53,5)
for j in range(4):
    y=119.8+6.65*j
    z=level(y)[2]
    for i in [1,2]:
        x=i*(5.74-j*.38)
        shield('carapace',V((x,y,z-.244*x)),V((.25,-1,.08)),V((.28*i,.17,1)).normalized(),
               10.6+i*.48,3.94+.27*sin(j*1.24),1.28,.93+.14*sin(j*2.2),3.22)
# Nostrils with a raised fold and a black oval set into the muzzle.
def nose(t,w,h):
    angle=.896+.228*w+.061*t
    y=168.4+2.78*t-.42*w
    p=profile(y,angle,True)
    return p+V((.65,.44,.63))*h
rows=[]
for r,h in [(1.44,-.15),(1.22,.52),(1,.78),(.83,.39)]:
    rows.append([nose(cos(i*TAU/24)*r,sin(i*TAU/24)*r,h) for i in range(25)])
mesh_grid('fineScales',rows,tint=1.07)
mesh_grid('groove',[[nose(cos(i*TAU/24)*r,sin(i*TAU/24)*r,h) for i in range(25)]
         for r,h in [(.872,.423),(.5,.28),(.016,.16)]],tint=.46)
for j in range(5):
    y=147+j*4.54
    x=level(y)[1]
    shield('fineScales',V((x-.71,y,level(y)[3]+.4)),-Y,X,6,2.43,.81,1.14)
mirrored(marker)

def casque(u,v,h=0):
    # A swept nasal shield: the temples branch up towards the horn roots.
    y=112+36.1*u+(1-u)*2.55*abs(v)-4.3*u*v*v
    a=v*(.14+.70*sin(pi*u)**.78)
    amount=(1.55-.69*abs(v))*(.36+.99*sin(pi*u))+.48*cos(v*3*pi)
    amount+=.91*g(v,.1)
    return profile(y,a,True)+V((sin(a),.38*g(y-144,8),cos(a)))*(amount+h)
rows=[];tints=[]
for j in range(24):
    u=j/23
    row=[]
    for i in range(-14,15):
        k=(abs(i)/14)**12
        row.append(casque(u,i/14,-1.6*k-2.11*(u**13+(1-u)**13)))
        tints.append(.49+.14*k+.11*cos(i*1.55))
    rows.append(row)
mesh_grid('carapace',rows,shades=tints)
for side in [-1,1]:
    for j in range(3):
        pipe('horn',[casque(.19+.133*j+.4*i/10,side*(.79-.75*i/10),.06)
            for i in range(11)],[.086+.4*sin(i*pi/10) for i in range(11)],.96,6)
    pipe('carapace',[casque(.15+.72*i/20,side*.916,.12) for i in range(21)],
        [.12+.6*sin(i*pi/20) for i in range(21)],1.35,7)
for i in range(4):
    rows=[]
    for j in range(6):
        u=j/5
        row=[]
        for k in range(-5,6):
            v=k/5
            y=143.4+i*4.25+u*5.1-abs(v)*1.4
            p=profile(y,.47*v,True)+Z*(.25+.67*(1-u)-.4*abs(v)**6-.44*u**5)
            row.append(p)
        rows.append(row)
    mesh_grid('carapace',rows,tint=.97+i*.04)
