"""Subtle compression over knee, calf, Achilles and ankle opening."""
profile=catmull([(47,67.1,-14.8,11,12.61),(73,66.84,-13.51,11.95,13.68),
    (81,66.14,-13.21,12.11,13.74),(100,65.77,-12.44,13.19,15.01),
    (124,65.12,-10.85,17.12,18.9),(145,64.62,-7.91,22.09,24.19),
    (158,63.85,-5.75,24.37,26.38),(169,62.32,-2.13,24.18,26.76),
    (181,60.75,1.26,23.44,25.68),(193,59.28,4.31,22.57,23.58),
    (203,58.37,6.87,23.28,23.88),(212,56.95,7.98,25.22,24.95),
    (227,54.74,7.66,27.52,27.91),(255,50.86,7.32,32.32,31.82),
    (282,47,7.21,35.52,33.1)],3)
def g(t):return exp(-t*t)
for s in (-1,1):
    rows=[];colors=[]
    for z,x,y,w,r in profile[5:]:
        ring=[]
        for i in range(38):
            t=i*TAU/38
            a=cos(t);b=sin(t)
            knee=g((z-207.83)/10)
            flex=2.63*knee*g((a-.12)/.49)*max(0,b)
            flex+=1.21*g((a+.16)/.25)*g((z-154)/46)*max(0,b)
            flex+=1.14*g((z-164)/19)*max(0,-b)*(sin(2.7*t)+.56*cos(4*t))
            flex+=1.81*g((z-173)/16)*max(0,-a)
            flex+=.86*sin(.81*z+2.6*a)*g((z-192-.6*a)/9.1)*max(0,-b)
            flex+=.45*sin(.721*z+1.91*a)*g((z-96)/7.38)
            ring.append((2.01+4.19*g((z-116)/116)+s*(x+(w+flex)*a),y+(r+flex)*b,z))
            colors.append(1.04+.054*flex+.04*a)
        rows.append(ring)
    across(rows,'stretch')
    parts['stretch'][3][-len(colors):]=colors
    # Narrow piping down each leg and a rolled opening above the sneaker.
    line('binding',[rows[j][0] for j in range(len(rows))],.46,5)
    across([[V(p)+Z*dz+(V(p)-V((6.21+s*66.14,-13.21,p[2])))*.023 for p in rows[0]]
            for dz in (-.38,1.96)],'binding')
    loft('hand',[(6.21+s*67.1,-13.9,27,11.9,13.9),(6.21+s*67.1,-13.9,44,11.63,13.91),
        (6.21+s*66.9,-13.8,60,11.43,13.23),(6.21+s*66.31,-13,78,11.08,12.78),
        (6.21+s*66.11,-13,87,11.28,12.91)],
        n=24,axis=Z,smooth=2,tint=.89)
treatment_overrides.update({'hand':('complexion',34)})
