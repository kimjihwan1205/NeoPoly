"""Split-front running shorts, gathered waistband, belt loops and tail."""
palette.update({'shorts':('201F20',.704,.006),'wales':('222123',.548,.009),
    'belt':('2C3437',.702,.014),'keeper':('1D1F21',.54,.042),'buckle':('44484A',.423,.57)})
treatment_overrides.update({'shorts':('twill',72),'wales':('ribbed',34),
    'belt':('twill',38),'keeper':('nappa',36),'buckle':('forged',32)})
def g(t):return exp(-t*t)
# The upper part follows the whole pelvis; below the fly the rings separate
# and turn continuously into the two leg openings, with an inset returned hem.
profile=catmull([
  (369,71.84,-1.2,53,-40,4,1),(357,74,-1.08,54.5,-44,5,1),
  (339,78.51,-.95,57.51,-49,5,1),(319,84.21,-.7,59.8,-51.78,5,.823),
  (305,86.2,-.7,61,-50.38,6.1,.63),(298,86.86,-.8,59.04,-49.38,7.21,.51),
  (292,87.5,-.57,57.32,-47.54,9.17,.398),(286,88,.81,55.81,-45.16,10.1,.286),
  (272,89.22,3.1,55.98,-39,10.81,.128),(248,92.44,7.28,57.7,-34.21,11,0),
  (230,94.76,9.2,58.08,-32.3,12.2,0),(225,95.09,9.34,57.84,-32.2,12.6,0),
  (223,94.18,10.22,56.45,-30.8,12.59,0),(225,91.22,12.9,53.29,-28.6,12,0),
  (241,88.7,13,51,-26.1,12.01,0)],3)

def fabric(s,row,t):
    z,w,xin,f,b,yc,join=row
    q=abs(t)
    a=min(pi/2,q*pi/1.78)
    k=max(0,min(1,(1-q)/.11))
    x=(1-join)*(.5*(w+xin+(w-xin)*sq(cos(pi*t),.84)))+join*(xin+(w-xin)*cos(a))
    y1=(sin(pi*t))
    y2=sin(a)*k*(1 if t>=0 else -1)
    y=yc+((f-yc) if t>=0 else (yc-b))*((1-join)*sq(y1,.908)+join*sq(y2,.896))
    h=g((z-342)/24)
    folds=1.06*sin(44*t+.056*z+.54*s)*h+.78*sin(63*t+.036*z+s)*h
    folds+=.98*sin(13.54*t+.041*z+s*.37)*g((z-267)/45)
    folds+=1.92*cos(28*t+.13*z+.77*sin(t*9))*g((q-.73)/.143)*g((z-290)/17)
    folds+=1.07*sin(16*t+z*.07)*g((z-253)/34)
    # Tucked seam at the hip, side pocket and centre front darts.
    pocket=t-(.024+max(0,z-305)*.00376)
    folds-=(1.52*g(pocket/.023)-.66*g((pocket-.039)/.027))*g((z-325)/23)
    folds-=1.21*g((t-.843)/.022)*g((z-325)/29)
    angle=pi*t*(1-join*.438)
    x+=cos(angle)*folds
    y+=sin(angle)*folds
    z+=g((z-224)/22)*(5.27*cos(t*pi)+1.31*sin(3*t*pi+s))
    return V((s*x+2.13,y,z)),.99+.094*folds-.159*g(t/.029)
for s in (-1,1):
    rows=[];colors=[]
    for row in profile:
        ring=[]
        for i in range(-36,36):
            p,tint=fabric(s,row,i/36)
            ring.append(p)
            colors.append(tint)
        rows.append(ring)
    across(rows,'shorts')
    parts['shorts'][3][-len(colors):]=colors
    pts=[fabric(s,row,0)[0]+s*.21*X for row in profile[:-7]]
    line('keeper',pts,.61,5,tint=.9)
    pts=[fabric(s,row,.026+max(0,row[0]-305)*.00376)[0]+s*.9*X+Y*1.45 for row in profile if 304<row[0]<351]
    line('keeper',pts,.91,6,tint=1.1)
    hem=[fabric(s,profile[32],i/36)[0] for i in range(-36,37)]
    line('keeper',hem,.612,5,tint=1.21)

# Elastic gathers and a flat, slightly bowed, webbing strap.
rows=[];colors=[]
for h,r in [(365,71.43),(368,72.6),(375,72.78),(381,72.43),(384,71.51),(385,70.41)]:
    row=[]
    for i in range(218):
        a=TAU*i/218
        wave=sin(63*a+.11*h)+.57*sin(49*a-.66*h)+.44*sin(81*a)
        row.append((2.16+(r+1.16*wave)*sin(a),7.71+(r-20.63+wave)*cos(a),h+.55*wave))
        colors.append(.89+.187*wave)
    rows.append(row)
across(rows,'wales')
parts['wales'][3][-len(colors):]=colors

def band(a,r,z):
    return V((2.1+(74.77+r)*sin(a),7.94+(51.82+r)*cos(a),
              362.71+z-3.34*cos(a)+3.13*sin(a)+1.18*sin(2*a)))
def strap(mat,span,steps,r,rx,rz):
    rows=[]
    for j in range(steps+1):
        a=span[0]+(span[1]-span[0])*j/steps
        rows.append([band(a,r+rx*sq(cos(i*TAU/12),.446),rz*sq(sin(i*TAU/12),.458)) for i in range(12)])
    across(rows,mat)
strap('belt',(-pi,pi),93,1.19,1.86,7.36)
for pos in (-2.59,-1.53,-.57,.48,1.57,2.52):
    strap('keeper',(pos-.048,pos+.048),4,3.22,2.1,10.15)
    for off in (-.029,.029):
        line('binding',[band(pos+off,5.01,h) for h in (-8,-6,0,6,8)],.43,5,tint=1.3)
strap('buckle',(.463,.632),7,4.62,1.78,9.21)
strap('keeper',(.491,.59),6,5.43,1.71,7.51)
# Loose strap gets a return behind the buckle and twists toward the knee.
tip=catmull([(42,53,368,3),(47,56,367,6),(51.8,58.5,359,6.1),(53.81,59.1,342,6.1),
             (54,60.3,311,5.97),(55,60.61,274,5.8),(56.1,60.31,218,5.6),(56.3,61.41,204,5.39)],3)
rows=[]
for x,y,z,w in tip:
    a=.2*sin(z*.026)
    rows.append([V((x,y,z))+V((cos(a),sin(a),.05))*w*sq(cos(i*TAU/12),.42)+Y*1.28*sq(sin(i*TAU/12),.59)
                 for i in range(12)])
across(rows,'belt')
loft('buckle',[(56.3,61.41,202,5.38,1.37),(56.29,61.41,206,5.41,1.44)],n=12,power=.43)
