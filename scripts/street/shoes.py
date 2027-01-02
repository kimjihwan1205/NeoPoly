"""Blue high-tops. The outsole, last, padded opening and over-vamp fastener
are separate closed surfaces rather than concentric ellipsoids."""
palette.update({'trainer':('364C8A',.631,.016),'toeBox':('293D7A',.574,.005),
    'pad':('D6D3C6',.625,0),'midsole':('BCBAB1',.681,0),'tread':('585451',.787,0),
    'panel':('5367A1',.654,.005),'lining':('233157',.777,.01)})
treatment_overrides.update({'trainer':('twill',44),'toeBox':('nappa',37),'pad':('hide',46),
    'panel':('stretch',36),'midsole':('stretch',39)})

def g(x):return exp(-x*x)
n=48
# Last from the toe to the lateral arch, heel and medial ball.
outline=catmull([(0,95),(11.7,93.4),(19.7,85),(22.78,69),(23.26,51),
    (22.67,32),(20.72,12),(21.38,-10),(19.41,-24),(13.37,-30.4),(2,-32),
    (-9,-31.41),(-16.51,-26.4),(-19.3,-17.38),(-18.77,-.74),(-17.51,17.2),
    (-21.41,38.36),(-23.75,55.67),(-22.17,75.5),(-18.11,88.2),(-10.2,94.14),(0,95)],4)
n=len(outline)-1
for s in (-1,1):
    steer=.181 if s<0 else .199
    side=V((s*cos(steer),-sin(steer),0))
    forward=V((s*sin(steer),cos(steer),0))
    origin=V((6.21+s*67.11,-13.48,0))
    def p(x,y,z):
        # Size the last around the ankle joint. Keep space at the heel and
        # instep while taking most of the excess length out of the toe.
        width=.884+.048*g(y/25)*g((z-46)/20)
        length=.93-.098/(1+exp(-(y-32)/11))
        height=.868-.055*g((y-15)/26)*g((z-59)/11)
        return origin+side*(x*width)+forward*(y*length)+Z*(z*height)
    def sole(x,y,h,k):
        roll=6.13*g((y-99.41)/13.21)+2.07*g((y+35)/9.13)+2.53*g((y-18)/16.51)
        return p(x*k,(y-28)*k+28,h+roll)
    for mat,levels in [
        ('tread',[(.36,.941),(.14,.976),(1.83,1.001),(4.5,1.023),(5,1.011)]),
        ('midsole',[(4.11,1.02),(4.76,1.034),(6.11,1.032),(8.62,1.017),(9.84,.991),(10.41,.94)])]:
        rows=[]
        for h,k in levels:
            rows.append([sole(x,y,h+(h-4)*.591*g((y+28)/21),k) for x,y in outline[:-1]])
        across(rows,mat)
    line('midsole',[sole(x,y,7.14+1.77*g((y+28)/21),1.022) for x,y in outline],.633,5,tint=1.19)
    # Forefoot tread, flex breaks and stabilizing heel pads.
    for i in range(14):
        y=-22+i*7.79
        w=float(np.interp(y,[-25,-9,17,37,59,74,82], [14,17.9,16.29,18.3,20.77,19.4,17.61]))
        rows=[]
        for x in (-w,-.21*w,w):
            rows.append([sole(x,y+2.57*sq(cos(j*TAU/8),.45)+.13*abs(x),
                       .23+.59*sq(sin(j*TAU/8),.45),1) for j in range(8)])
        across(rows,'tread',side,tint=.81+.15*(i%2))
    # Progression from the broad outsole to a padded ankle opening.
    levels=[(8.54,1.012,1.0,0),(14,1.018,1,0),(18,1.004,1,.007),
        (21.87,.976,.96,.013),(27.31,.911,.838,.036),(32.46,.911,.659,.101),
        (39.74,.97,.493,.132),(47.62,1,.37,.153),(54.14,1.036,.267,.198),
        (56.18,.98,.212,.24),(55.96,.942,.192,.28),(53.41,.88,.157,.31),
        (44.21,.811,.157,.31),(32.18,.794,.157,.31)]
    def last(row,i):
        h,k,front,rear=row
        x,y=outline[i%n]
        back=g((y+38)/15)
        heel=g((y+30)/10)
        toe=max(0,min(1,(y-24)/34))
        rr=front if y>0 else 1-rear
        yr=y*rr
        xr=x*k*(1-.123*toe*(1-front))
        z=h+4.06*g((y-99)/15)*max(0,(33-h)/23)
        z+=3.03*back+7.14*toe*g((h-56)/12)-4.77*g(y/17)*g((h-56)/8)
        z+=1.54*g((y-61)/19.1)*g((h-27)/8)
        z-=2.93*g((y-79)/25.4)*g((h-21)/12)
        z-=5.18*g((h-56)/5.31)*g((y-59.61)/19.81)
        return p(xr,yr,z)
    rows=[[last(level,i) for i in range(n)] for level in levels]
    across(rows,'trainer')
    line('lining',[last(levels[10],i)+Z*.44 for i in range(0,n+1,2)],1.51,7)
    # Sample the upper itself when laying down the strips and toe overlay.
    upper=BVHTree.FromPolygons(parts['trainer'][0],parts['trainer'][1])
    # Padded tongue and contrasting pull at the back.
    for mat,seq in [
        ('toeBox',[(2,36,29,13,3.2),(0,29,42,14,4.2),(0,17,57,14.1,4.12),
                   (0,15.91,71.12,13.52,4.43),(0,15.61,78.1,12.66,3.41),(0,15.4,79.7,10.34,2.26)]),
        ('pad',[(0,19.41,58.71,8.12,1.57),(0,20.27,75.87,7.29,1.6),
                (0,19.31,78.23,6.34,1.37)]),
        ('pad',[(0,-27.11,35.47,7.83,2.76),(0,-28.06,42.84,11.95,3.36),
                (0,-26.91,54.7,10.53,3.56),(0,-26.18,60.14,8.81,3.41),
                (0,-23.07,62.13,7.39,3.53)])]:
        loft(mat,[(*p(x,y,z),r,d) for x,y,z,r,d in seq],n=14,first=side,axis=Z,power=.55,smooth=2)
    # Low toe reinforcement follows the contour of the last.
    def toe(i,j):
        v=last(levels[j],i)
        a=.5*pi*i/18
        offset=(side*sin(a)+forward*cos(a))*.46+Z*(.086*j)
        return v+offset
    rows=[]
    for i in range(-16,17):
        row=[toe(i,j) for j in range(1,6)]
        row.extend([last(levels[5],i)-Z*.66,last(levels[1],i)-Z*.77])
        rows.append(row)
    across(rows,'toeBox')
    line('panel',[toe(i,5) for i in range(-16,17)],.32,5)
    # Broad heel counter returning into the waist of the sole.
    rows=[]
    for i in range(18,n-17):
        x,y=outline[i]
        t=g((y+26)/34)
        rows.append([last((h,k,1,0),i)+Z*dh for h,k,dh in [
            (8.3,1.005,0),(8.9,1.037,0),(10,1.043,4*t),(10,1.036,8.5*t),
            (10,1.018,9.4*t),(10,.978,9.3*t),(8.3,.98,0)]])
    across(rows,'midsole',side,tint=.66)
    for flank in (-1,1):
        # Flat piping with the lower ends tucked into the heel counter.
        for dz in (0,4.7):
            rows=[]
            for i in range(22):
                t=i/21
                row=[]
                for j in range(10):
                    a=j*TAU/10
                    h=15.4+18*t+3.5*t*t+dz+1.82*sq(sin(a),.57)
                    axis=side*flank
                    q=origin+forward*(-20.3+43.5*t)+Z*h+axis*32
                    pt=upper.ray_cast(q,-axis,29)[0]
                    row.append(pt+axis*(.39+.78*sq(cos(a),.6)))
                rows.append(row)
            across(rows,'pad',forward,tint=.96)
    # Tonal top panel visible on the elevated turnaround.
    rows=[]
    for i in range(10):
        t=i/9
        row=[]
        for j in range(26):
            a=j*TAU/26
            x=sq(sin(a),.9)
            start=40-3.6*x*x
            q=origin+side*(x*(14-3.7*t))+forward*(start+(18-2*x*x)*t)+Z*58
            pt=upper.ray_cast(q,-Z,46)[0]
            row.append(pt+Z*(.38+.67*sq(cos(a),.26)))
        rows.append(row)
    across(rows,'panel',forward,tint=.81)
    # A broad fleece-backed hook-and-loop band wrapping the instep.
    def fastener(t,u):
        q=abs(t)
        return p(21.47*sq(sin(t*pi/2),.81),34.04+(14.11-6.7*q**4)*u-8.16*q*q,
                 32.8+(25.92-10.82*u)*sq(cos(t*pi/2),.692)-2.34*u+2.9*q**4)
    rows=[]
    for j in range(31):
        t=j/15-1
        rows.append([fastener(t,sq(cos(i*TAU/16),.491))+
                     (Z*cos(t*pi/2)+side*sin(t*pi/2))*1.94*sq(sin(i*TAU/16),.661)
                     for i in range(16)])
    across(rows,'pad',side)
    for k in (-.82,.82):
        line('midsole',[fastener(j/15-1,k)+(Z*cos((j/15-1)*pi/2)+side*sin((j/15-1)*pi/2))*1.78
                        for j in range(31)],.27,5)
