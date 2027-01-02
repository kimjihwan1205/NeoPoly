"""Cuirass fitted to the three orthographic elevations of Discover_in_elf03.
Y points forward. Z is height above the boot's sole in reference pixels.
"""
from bisect import bisect_left

palette.update({
 'cuirass':('442E26',.52,.018), 'tooling':('6A4434',.55,.009),
 'welt':('381F18',.497,.013), 'gilt':('C3945B',.32,.73),
 'yoke':('17191F',.568,.017), 'harness':('63402D',.502,.021),
 'gorget':('C7CED2',.179,.89), 'engraving':('525254',.39,.69),
 'relief':('E6DFD3',.164,.854), 'thread':('AD8054',.74,0),
 'garnet':('A91931',.174,.32)
})
treatment_overrides.update({
 'cuirass':('morocco',56), 'tooling':('morocco',55), 'harness':('hide',39),
 'welt':('nappa',36), 'yoke':('voile',28),
 'gorget':('chased',58), 'relief':('chased',44)
})

def g(d,r):return exp(-(d/r)**2)
def ease(t):
    a=max(0,min(1,t))
    return a*a*(3-2*a)

# Actual body sections. The rib cage is forward of the pelvis at the waist
# and retreats toward the nape. The shoulder blade and bust sit off centre.
curves=catmull([
# z    half width, front, back, lateral y, chest projection
 (394,51.2,38,-37,0,0),(405,56.1,42.4,-40,1,0),(415,53.2,44.1,-36,2,0),
 (426,50.1,46.8,-30.1,5,0),(434,47.6,47.4,-26.5,7,0),
 (447,46.69,47.2,-23.8,8,0),(465,47.2,47,-22.4,8.9,0),
 (480,48.85,47.3,-22.6,8.5,.17),(493,51,47.9,-23.3,7,.74),
 (500,52.1,48.6,-24.5,6,2.64),(505,53.1,49.3,-25.1,5.6,6.85),
 (512,54.75,50.05,-25.9,5,12.33),(519,55.91,50.46,-26.76,4.37,15.68),
 (526,56.32,50.02,-27.74,4,17.49),(535,56.72,47.43,-29,3.6,17.61),
 (544,56.12,42.1,-30.1,3.4,14.13),(554,55.03,35.79,-31,3.4,8.49),
 (564,52.88,29.8,-31.2,2.45,3.99),(575,49,23.5,-30,1,1.3),
 (581.4,45,19.12,-28,-.8,.35),
 (586,31.9,16.45,-25.8,-3.2,0),(590,21.73,14.27,-22.9,-3.3,0),
 (595,18.9,13.75,-20.6,-3.6,0),(601,17.45,13.38,-19.4,-3.8,0),
 (609,16.86,13.5,-18.5,-3,0),(613,16.87,14.18,-18.24,-2,0)],7)
zs=[s[0] for s in curves]
def section(z):
    i=min(max(1,bisect_left(zs,z)),len(zs)-1)
    a,b=curves[i-1:i+1]
    t=max(0,min(1,(z-a[0])/(b[0]-a[0])))
    return [p+t*(q-p) for p,q in zip(a[1:],b[1:])]

def form(a,z,offset=0,folds=True):
    w,f,b,c,m=section(z)
    sa,ca=sin(a),cos(a)
    x=w*sa
    d=abs(x)
    if ca>0:
        y=c+(f-c)*ca**.844
        # Continuous paired lobes. Diffuse the central valley towards the
        # sternum and ease the outside into the lateral seam of the hide.
        y+=m*(g(d-27,21.6)+g(d+27,21.6))*ease(ca/.47)
        y-=2.59*g(d,8.4)*g(z-532,18)+.95*g(d,2.6)*g(z-416.4,3.1)
        y+=.74*g(d-12,9)*g(z-419,10)
    else:
        y=c+(c-b)*ca
        y+=2.1*g(d,8.4)*g(z-518,55)-2.6*g(d-22,15)*g(z-549,24)
    if folds:
        # Tension from the side seam and shallow compression over the hip.
        side=abs(sa)
        k=ca+.075*sin(a*4)
        for h,tilt,amp,width in [(439,-9,.81,2.9),(445,10,.85,2.42),(451,17,.55,2.4),
                             (466,-14,.83,3.1),(473,-9,.51,4),(492,20,.71,3.64),(501,23,1.21,2.2)]:
            t=z-h-tilt*k-2.6*sin(a*3-h)
            offset+=amp*side**3*(g(t,width)-.63*g(t-width,1.6))
        offset+=.24*sin(9*a+.065*z)*ease((517-z)/32)
        offset-=.51*g(d-11,8)*g(z-482,27)*max(0,ca)
    return V((x+offset*sa,y+offset*ca,z))

def cord(name,path,r=.45,n=30,tint=1,sides=5):
    line(name,[path(i/n) for i in range(n+1)],r,sides,tint)

def running(path,n,r=.14,tint=.69):
    for j in range(n):
        line('thread',[path((j+t)/n) for t in (.12,.47,.82)],r,4,tint)

def belt(name,path,thickness,half,n=96,tint=1):
    outline=[(-1,.4),(-.93,.84),(-.79,1),(.79,1),(.93,.84),(1,.4),(.91,0),(-.91,0),(-1,.4)]
    rows=[[path(TAU*i/n,h*half,d*thickness) for i in range(n)] for h,d in outline]
    across(rows,name,X,tint,cap_start=False,cap_end=False)

# The exposed arm roots share their boundary vertices with the thorax.
exec((model_dir/'arm_profile.py').read_text(),globals())
exec((model_dir/'bodice.py').read_text(),globals())

# The corslet is wrapped as a single piece and patterned from the front
# scallops around to the back closure. Each half has hand-set studs.
def upper(a):
    q=abs((a+pi)%TAU-pi)
    peaks=[(0,533),(.148,544),(.294,548),(.396,546),(.5,551),(.643,552),(.709,555),
        (.818,554),(.885,549),(1.01,549.6),(1.12,543.55),(1.21,537.6),
        (1.34,533.84),(1.47,532.54),(1.59,532.48),(1.91,533.6),(2.6,535),(pi,536)]
    return float(np.interp(q,*zip(*peaks)))

def hem(a):return 430.2-1.9*cos(a)+1.36*cos(2*a)+.24*cos(7*a)
def armor(a,z,d=0):
    q=abs((a+pi)%TAU-pi)
    line_z=505.45+12.1*((q-.49)/.61)**2
    extra=.85*g(z-527,23)*max(0,cos(a))-.53*g(z-line_z,1.51)*ease((1.33-q)/.4)
    return form(a,z,2.2+extra+d)

rows=[]
n=160
for j in range(58):
    v=j/57
    rows.append([armor(a,(1-v)*hem(a)+v*upper(a)) for a in [i*TAU/n for i in range(n)]])
across(rows,'cuirass',cap_start=False,cap_end=False)
for h in (hem,upper):
    cord('welt',lambda t:armor(t*TAU,h(t*TAU)),.78,172,.87,6)
    off=1 if h==hem else -1
    running(lambda t:armor(t*TAU,h(t*TAU)+off*1.53,.17),103,.133,.59)

for s in (-1,1):
    for a in (.19,.405,.684,.856,1.08,1.32):
        oval('gilt',armor(s*a,upper(a)-1.71,.68),(1.01,1.04,1.01),n=9,rings=5)
    for q in (1.48,2.16,2.98):
        def path(t,offset=0):
            a=s*(q+.054*sin(3*t+q)-.018*cos(4*t)+offset)
            return armor(a,hem(a)+2+(upper(a)-hem(a)-3.1)*t,.12)
        cord('welt',path,.54,52,.93)
        running(lambda t:path(t,.027),31,.122,.49)
    for k,r in ((0,.63),(1.45,.27)):
        cord('tooling',lambda t:armor(s*(.07+1.01*t),505.45+12.1*((.07+1.01*t-.49)/.61)**2+k,.39),r,48,.71)

def crossband(a,h,d):
    z=524.66+2.21*sin(a)**2-.87*sin(a)+h
    return armor(a,z,.017+d)
belt('harness',crossband,1.54,4.05,116,.91)
for h in (-3.16,3.16):
    cord('welt',lambda t:crossband(TAU*t,h,1.56),.37,116)
    running(lambda t:crossband(TAU*t,h*.78,1.62),96,.129,.84)


exec((model_dir/'escutcheon.py').read_text(),globals())

# Embossed leather is deliberately subtler than the burnished metal.
for s in (-1,1):
    def filigree(ctrl):scroll([(s*u,h) for u,h in ctrl],.53)
    filigree([(.931,503),(.612,494),(.403,477),(.337,452),(.536,435)])
    filigree([(.47,485),(.584,472),(.781,463),(.844,452)])
    filigree([(.639,495),(.331,495),(.174,502)])
    for a,h,b,k in [(.759,499,.897,491),(.634,494,.618,485),(.569,494,.394,488),(.463,494,.267,498),
                 (.403,479,.363,489),(.384,472,.227,481),(.377,467,.279,452),(.362,456,.492,464),
                 (.411,444,.604,448),(.438,444,.344,434),(.502,438,.717,439),(.589,471,.821,472),
                 (.711,465,.679,452),(.761,463,.956,460),(.833,457,.79,446)]:
        leaf((s*a,h),(s*b,k),1.24)
filigree_left=[(-.39,529),(-.51,537),(-.53,543),(-.6,547)]
scroll(filigree_left,.49)
for a,z,b,k in ((-.435,531,-.693,535),(-.48,534,-.348,543),(-.403,530,-.268,536),(-.518,541,-.644,544)):
    leaf((a,z),(b,k),1.21)

# The two straps go around the shoulder and lateral chest. Orient the
# width along the skin at each sample to keep both edges seated.
def strap(points,width,guide):
    path=[V(p) for p in catmull(points,5)]
    rows=[]
    for i,p in enumerate(path):
        tangent=(path[min(len(path)-1,i+1)]-path[max(0,i-1)]).normalized()
        side,n=normalize(tangent,guide)
        # The helix winds clockwise. Keep the stitching and rolled face
        # on the outside of the leather throughout the turn.
        n=-n
        # The tip of each strap is skived where it enters the pad.
        seat=ease((p.z-564)/9)
        profile=[(-.5,.41),(-.46,1.09),(-.38,1.27),(.38,1.27),
                 (.46,1.09),(.5,.41),(.48,-1.16),(-.48,-1.16)]
        row=[p+side*(width*u*(1-.16*seat))+n*(h*(1-.57*seat)) for u,h in profile]
        rows.append(row)
    across(rows,'harness',tint=.89)
    for i in (0,5):line('welt',[r[i] for r in rows],.39,5,.73)
    for i in (2,3):
        for j in range(0,len(rows)-1,2):line('thread',[rows[j][i],rows[j+1][i]],.157,4,.73)
# The front and rear sling tabs terminate inside the leather pad on
# either side of the shoulder, leaving the central cup clear.
strap([(29,58.6,539),(35,49.1,546.9),(40,40.86,553),(45,35.24,558.7),(50,32.72,563.6),
    (55,29.7,568.4),(59.2,26.6,572.32),(61.2,24.6,573.73)],9,(-.56,0,.81))
strap([(60.6,-14.73,572.38),(57.8,-17.99,570.08),(49,-25.8,562),(33,-32.6,548),(15,-34.8,535),
    (-3,-33.3,523),(-23,-26,508),(-40,-17.6,495),(-49,-6,490),(-51,5,486)],9,(-.56,0,.81))
strap([(42,45,513),(50,32,505),(54,19,500),(54,7,495),(51,-6,489),(42,-13,484),
    (32,-18.6,480),(19,-24.2,478),(9,-25.7,478)],9.4,Z)

for s in (-1,1):
    def back(l,h,d=0):return armor(pi+s*l,h,d)
    cord('welt',lambda u:back(.129,432+u*89,.28),1.16,46)
    for i in range(9):
        h=434+10*i
        p=back(.114,h,.97)
        oval('gilt',p,(1.32,.79,1.32),n=10,rings=5)
        oval('welt',p-Y*.49,(.91,.73,.91),n=8,rings=5,tint=.4)
        q=back(-.114,h+10,.85)
        line('tooling',[p,(p+q)*.5-Y*(1.83+s*.48),q],.73,6,.94,3)
    tie=armor(pi,434,1.61)
    line('tooling',[back(.114,434,1.18),tie-Y*1.15,(s*7,-33.6,433),
                    (s*10,-35.1,428),(s*6,-35.6,426),tie-Y,
                    (s*2.2,-36.4,426),(s*3.5,-40.91,418)],.74,6,smooth=3)
    oval('tooling',tie-Y,(1.98,1.54,1.68),n=12,rings=8,tint=.82)
