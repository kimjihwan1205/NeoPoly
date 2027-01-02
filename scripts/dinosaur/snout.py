"""Crest and facial anatomy in the same frame as the side elevation.
The ridge, jaw and lids are defined in sheet units, before registration.
"""
from bisect import bisect_right

def build_crest():
    # Column, dorsal and ventral contours, half breadth. The web under the
    # horn narrows continuously into the nape behind the cheek strap.
    profile=[
        (94,509,521,5),(99,503,518,8.4),(108,489,508,10.5),
        (119,474,500,11.8),(131,462,489,14.6),(142,453,483,15.3),
        (155,444,480,16.1),(164,439,480,15.7),(172,435,477,14.1),
        (176,433,465,12.8),(181,431,454,11.4),(190,429,447,10.1),
        (201,427,442,9.3),(214,425.6,439.6,8.7),(225,426,439.5,8.4),
        (231,427.1,440,7.1),(234.6,429.5,439.4,5),(236,433,437,2)]
    rows=[]
    for u,top,base,r in catmull(profile,3):
        row=[]
        for j in range(40):
            a=j*TAU/40
            f=.5+.5*sq(sin(a),.93)
            x=r*sq(cos(a),.88)*(1-.16*f*g(u-174,18))
            row.append((x,u,top+(base-top)*f))
        rows.append(row)
    across(rows,'scales',Y)

# Boundary between the darker keratin and the softer underside of the crest.
boundary=catmull([(86,531),(100,516),(110,504.8),(122,492.8),
           (139,476.4),(154,463.3),(165,455.6),(178,447),(193,440),
           (211,435.5),(226,435.1),(239,436)],4)
columns=[a[0] for a in boundary]
def rim(u):
    k=max(1,min(len(columns)-1,bisect_right(columns,u)))
    x,a=boundary[k-1]
    y,b=boundary[k]
    return a+(u-x)*(b-a)/(y-x)

def details(u,v):
    lip=v-520.1-7.5*g(u-91,13.3)-.17*sin((u-88)*.3)
    # Rotate the nasal slit to follow the slope of the muzzle.
    a,b=u-97.36,v-514.9
    nose=sqrt(((.53*a-.85*b)/2.52)**2+((.85*a+.53*b)/1.18)**2)
    brow=v-478.9-.026*(u-144)**2+.21*(u-144)
    return lip,nose,brow

def facial_relief(u,v,w,d):
    edge=v-rim(u)
    crest=ramp((457-v)/18)*ramp((u-155)/28)
    d*=.75-.23*crest
    d+=(.71*g(edge+1.7,1.66)-.56*g(edge-.25,.99))*ramp((u-100)/10)
    d+=crest*(.39*g(edge+5,1.5)-.43*g(edge,1))
    d+=.10*g(edge+6,7)*sin(.88*u+.72*v+.28*sin(.51*v))
    if u>192:return d
    lip,nose,brow=details(u,v)
    d+=(.24*g(lip+1.95,1.66)+.22*g(lip-1.86,1.27)-.71*g(lip,1.1))*ramp((128-u)/17)*(.42+.58*ramp((u-91)/6))
    d+=.91*g(u-93,6.8)*g(v-524,6.55)
    d+=.61*g(nose-1.34,.56)-2.14*g(nose,.91)
    side=ramp((w-6)/11)
    d+=side*(2.37*g(brow,3.5)*g(u-143,10)-3.22*g(u-144,7.46)*g(v-485,5.54))
    d+=side*(1.78*g(u-151,13)*g(v-510,10)-1.15*g(u-126,9)*g(v-509,9))
    # Broken skin creases, radiating back from the muzzle and eye.
    for i,(a,b,m,l) in enumerate(((121,502,.91,12),(123,499,.83,14),(132,497,.8,17),
                                  (138,494,.57,12),(149,490,.23,8),(150,488,.08,8))):
        q=v-b-m*(u-a)+.54*sin(.51*u+i*3)+.63*sin(.29*v-i)
        d+=side*(.23*g(q+1.4,1.33)-.34*g(q,.96))*g(u-a,l)
    # The hanging jaw rolls back toward the throat. Compress the skin
    # vertically at the crest root as the surface fans out.
    d+=1.23*g(u-155,9)*g(v-520,8)*side
    for j in range(3):
        q=u-163-2.83*j+.31*(v-462)-.022*(v-461)**2
        d+=g(v-462,8)*(.27*g(q+1,1)-.32*g(q,.86))
    return d

def facial_pigment(u,v,w,color):
    edge=v-rim(u)
    lip,nose,brow=details(u,v)
    grain=.53*sin(u*.84+v*.56)+.24*sin(w*1.1-v*.58)+.23*cos(.61*u+1.27*v)
    horn=ramp((1.38-edge+.39*grain)/2.9)*ramp((u-98)/9)
    bill=ramp((110-u+.26*(518-v)+grain)/9)*ramp((2.6-lip)/4)
    beige=g(u-126,30)*g(v-507,18)
    jaw=g(u-115,32)*g(v-526,8)
    shadow=1-.78*g(u-143,9)*g(v-485,5.74)-.32*g(brow+1,3.44)*g(u-144,11)
    shadow*=1-.76*g(lip,1.12)*ramp((130-u)/20)
    shadow*=1-.86*g(nose,.83)
    shadow*=1-.37*g(edge,.95)*ramp((u-100)/9)
    pigment=[]
    for i,c in enumerate(color):
        c=c*(1+(.4+.22*i)*beige)+(.17+.15*i)*jaw
        c=c*(1-bill)+(.163,.258,.371)[i]*bill
        shell=(.092,.129,.191)[i]*(1+.17*grain+.19*g(edge+2,1.63))
        pigment.append(((1-horn)*c+horn*shell)*shadow)
    return tuple(pigment)
