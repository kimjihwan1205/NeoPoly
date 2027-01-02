"""Close-fitting stretch-knit base layer. Dimensions in turnaround pixels.
Front centre is (282, 712) on the sheet. Y is depth, positive toward the face.
"""
palette.update({
    'stretch':('202121',.738,0),'binding':('171819',.647,.01),
    'rib':('212223',.699,0),'hand':('493327',.673,0),
})
treatment_overrides.update({'stretch':('stretch',41),'hand':('complexion',21),'rib':('ribbed',37)})

# Z, width, front, rear, centre of lateral wall.
profile=catmull([(349,66,47,-37,3),(375,67,53,-38,6),(391,67,55.4,-38,7),
    (418,59.98,55.7,-38.8,8),(437,64.1,56.3,-41,9),(464,75,58,-41,9),
    (480,81,60.81,-44,8),(505,85,62.49,-46,6),(524,82,58.7,-43,4),
    (540,66,45.41,-37,3),(557,46,30.12,-32,1),(570,31,26.7,-26,0),
    (575,25,24.8,-25,0),(581,25,24.7,-24,0)],9)

def gaussian(v):
    return exp(-v*v)

rows=[];tints=[]
for z,w,f,b,yc in profile:
    w*=1-.094*gaussian((z-484)/51)
    ring=[]
    for i in range(88):
        t=TAU*i/88
        x=w*sin(t)
        a=abs(x)
        c=cos(t)
        y=yc+((f-yc) if c>0 else (yc-b))*sq(c,.854)
        if c>0:
            # Stretch across the pectorals falls away to softer rib folds.
            y+=c*(4.26*gaussian((a-29)/20)*gaussian((z-505)/21)
                -1.24*gaussian((x+2.1)/4.88)*gaussian((z-513)/39)
                -1.94*gaussian((z-478-.091*x+.002*a*a)/4.4)*gaussian((a-28)/21)
                +1.58*gaussian((a-15)/13)*gaussian((z-443)/35)
                -1.56*gaussian((z-553+.15*a)/4.98)*gaussian(a/27))
        d=0
        for h,tilt,amp in [(401,.31,1.42),(415,.41,1.23),(427,-.28,1.57),(446,.31,1.09)]:
            v=z-h-tilt*(a-34)-3.8*sin(t*4.1+h)
            d+=amp*(.97*gaussian(v/5.25)-.79*gaussian((v+4.7)/2.1))*gaussian((a-44)/26)
        d+=.83*sin(17*t+.016*z)*gaussian((z-386)/22)
        # Pull from the waistband, under the left lapel and across the ribs.
        # The turned side seam is topstitched on the compression panel.
        side=abs(c)+.032*sin(z*.057)
        d-=1.03*gaussian((side-.287)/.036)*gaussian((z-410)/78)
        d+=.57*gaussian((side-.351)/.048)*gaussian((z-410)/78)
        for h,x0,tilt,width,reach,amp in [(401,-35,-.21,3.31,32,1.56),(426,31,-.104,2.94,28,1.64),
                (443,41,.39,2.96,32,1.71),(463,37,.297,2.87,24,1.25),
                (469,-29,.24,3.36,27,.97),(404,33,.55,2.88,28,1.48),(411,14,.19,3.42,26,1.36),(541,13,-.37,4.7,23,.67)]:
            v=z-h-tilt*(x-x0)-.0037*(x-x0)**2
            d+=amp*(gaussian(v/width)-.86*gaussian((v+width*1.31)/width))*gaussian((x-x0)/reach)*max(0,c)
        # Opposing pulls from the waistband and chest break up long,
        # repeated folds. Fabric is flatter where tucked under the waist.
        d*=1-.47*gaussian((z-382)/8)
        if c>0:
            d+=.73*gaussian((z-417+.167*x+.0014*x*x)/4.08)*gaussian((x+5)/45)
            d-=1.28*gaussian((z-456-.44*x)/5.22)*gaussian((x-24)/29)
            y-=1.09*gaussian(x/3.77)*gaussian((z-435.31)/29.42)
            y+=1.1*gaussian((a-12.6)/9.4)*gaussian((z-461.67)/13)
            y+=.89*gaussian((a-16.6)/9.4)*gaussian((z-438.67)/12)
            y+=.87*gaussian((a-15.7)/10.4)*gaussian((z-417.3)/11)
        # Follow the neckline down the sternum and up the nape. Ease
        # diagonal tension out into the wider shoulder below the turn.
        ease=max(0,min(1,(z-536)/43))
        ease=ease*ease*(3-2*ease)
        drop=(5.28*c+3.21*max(0,c)**2+.42*sin(t*3))*ease
        wrinkle=gaussian((z-548)/15)*gaussian((a-17)/15)
        d+=wrinkle*(.78*sin(.56*z+.25*a+.27*sin(.44*x))+.38*sin(.95*z+.3*x))*max(c,0)
        q=z-566.63-.00097*x*x
        d+=.51*gaussian((q+1.84)/1.67)-.51*gaussian(q/1.12)
        # Offset the rolled rim with the neck, keeping the shoulder seam
        # fixed. The lining tucks under the neck instead of capping the hole.
        # The rear neckline sits underneath the padded yoke at both
        # shoulder corners. Keep the standing rim clear of the fold.
        saddle=gaussian((z-566)/7.1)*gaussian((a-25.3)/10.8)
        drop+=4.45*saddle*min(1,max(0,.56-2.71*c))
        tuck=gaussian((z-582)/7.6)
        ring.append((x+d*sin(t)-2.06*ease-.75*tuck*sin(t),
                     y+d*c-.96*tuck*c,z-drop))
        tints.append((.98+.099*d+.051*c-.151*gaussian((z-552)/9)*gaussian(x/9))*
                     (1-.23*gaussian((z-385)/5)-.39*gaussian(q/1.16)))
    rows.append(ring)

def jersey(grid,mat,repeat):
    start=len(parts[mat][0])
    across(grid,mat,cap_end=False,cap_start=mat!='rib')
    if args.quick:return
    # Knit runs around the entire piece, with the same wale on both
    # sides of the join. Follow the fall of the cloth down the front.
    tex=hair_uv.setdefault(mat,{})
    count=len(grid[0])
    for j,row in enumerate(grid):
        for i,p in enumerate(row):
            tex[start+j*count+i]=(i,count,repeat,profile[j][0] if mat=='stretch' else p[2],0.)

jersey(rows,'stretch',41*9)
parts['stretch'][3][-len(tints):]=tints
collar=[]
for (h,*_),row in zip(profile,rows):
    if h<566.4:continue
    ring=[]
    for i,p in enumerate(row):
        x,y,z=p
        a=TAU*i/len(row)
        roll=.23+.66*gaussian((h-574)/5.94)+.57*gaussian((h-580)/1.47)
        roll+=.21*sin(2.2*a+1.37*h)*gaussian((h-572)/4.36)
        ring.append(V(p)+V((x,y,0)).normalized()*roll)
    collar.append(ring)
rim=collar[-1]
for dz,radius in ((.2,.38),(-.11,.89),(-.89,1.14),(-2.67,3.31),(-5.81,4.27)):
    collar.append([p+Z*dz-V((p.x,p.y,0)).normalized()*radius for p in rim])
jersey(collar,'rib',37*4)
for ring,radius in ((collar[1],.253),(collar[3],.152),(rim,.183)):
    loft('binding',[(*v,radius) for v in ring+[ring[0]]],n=6,first=Z,tint=.94)
