"""The wings are the forelimbs. Membrane bays are bounded by the same
curves as the wing digits, with a lobed trailing edge and a cambered section.
"""
exec((model_dir/'common.py').read_text(),globals())
start=mark()
wrist=(119,65,207)
arm=[(14,3,151,18,16),(25,9,154,18.7,16.1),(37,17,157,15.1,14.3),
     (54,22,160,13.3,12.5),(70,24,161,11.2,10.6),(82,26,163,10.6,10.4),
     (88,31,167,10.1,9.8),(99,44,180,8.1,8),(109,54,194,6.2,7.1),
     (115,61,202,6.9,7.2),(*wrist,7.5,7.1)]
sweep('scales',arm,26,4,Y,1.04,.022,uv=True,warp=.087)
# Extensor tendon, heel of the elbow, metacarpals and paired hooks.
sweep('scales',[(25,18,165,3),(36,23,167,6.9),(60,28,166,5.7),
               (78,31,166,3.3),(84,32,165,.85)],14,3,Z,1.03,.031,uv=True)
sweep('fineScales',[(79,32,160,1.2),(85,34,166,3.66),(97,46,182,2.03),
                    (109,57,196,.94),(115,63,201,.23)],10,3,X,.89,.045,uv=True)
sweep('fineScales',[(122,60,202,5.52),(119,65,207,7.7),(117,70,213,6.4),
                   (114,76,220,5.3),(113,80,224,4.27),(113,82,226,3.27)],
                   17,3,X,.97,.054,uv=True)
sweep('talon',[(113,80,224,3.91),(113,83,226,4.03),(114,87,226.5,3.15),
              (116,90,224,1.77),(116.4,91,220,.1)],13,3,X,1.36,.059,.58)
sweep('fineScales',[(119,65,207,4.5),(115,67,209,4.64),(110,69,211,3.79),
                  (106,71,212,2.67)],13,3,Y,1.04,.028)
sweep('talon',[(108,70,211,2.92),(105,72,212,2.46),(103,74,210,1.59),
               (102.7,73,206,.041)],12,3,X,1.4,.04,.58)

root_edge=curve([wrist,(105,51,189),(88,32,168),(69,23,159),(49,17,154),(33,4,147),(27,-15,133),(23,-35,108)])
lead=[wrist,(147,54,196.5),(179,39.7,187.1),(215,27.6,176.9),(250,18.1,163),
      (280,11.5,145),(302.4,8,126.4)]
middle=[wrist,(144,46,191.1),(170,28.1,170),(195,13,145.5),(216,1,118.2),(235,-9,90.7)]
inner=[wrist,(133,45,183),(144,24,153),(150,4,123),(154.5,-14,91.2),(157,-27,59)]
def digit(pts,radii,tip,depth):
    data=[(*p,r,r*depth) for p,r in zip(pts,radii)]
    sweep('scales',data,16,6,Y,1,.031,.09,True)
    sweep('talon',[(*pts[-1],radii[-1]*1.04),*tip],12,4,Y,1.08,.05,.28)
    return curve(pts)
main=digit(lead,[7.6,5.96,5.46,4.88,4.6,3.87,3.06],
          [(311,7.7,119.58,2.67),(321,7,111.4,1.66),(330,6.9,100.86,.035)],.911)
medium=digit(middle,[5.4,4.95,4.65,4,3.68,2.83],
          [(239,-11,84.43,2.36),(246.4,-14,75.1,.052)],1.02)
short=digit(inner,[5.55,5.12,4.62,4.36,3.89,2.96],
          [(157.9,-28,46.4,1.84),(156.4,-31,34,.08)],1.01)

def bez(a,b,c,d,t):
    return a*(1-t)**3+b*(3*t*(1-t)**2)+c*(3*t*t*(1-t))+d*t**3

def web(A,B,c1,c2,width,longitudinal,swell,index):
    end_a,end_b=A(1),B(1)
    def point(u,v,h=0):
        free=bez(end_a,V(c1),V(c2),end_b,v)
        arc=free-end_a.lerp(end_b,v)
        axis=A(u).lerp(B(u),v)
        radial=sin(pi*v)
        camber=sin(pi*u)*radial
        p=axis+arc*(u**1.58)
        # Smooth under tension near the wrist and softly pleated at the tips.
        fluting=(sin(v*29+u*1.73)+.47*cos(63*v-3*u)+.19*sin(12*v+u*5))
        side=.97*sin(pi*u)**.9*exp(-min(v,1-v)*12)
        p+=V((.032,-.824,.566))*(swell*camber+fluting*(.85*camber+side)+h)
        p+=V((.6,.8,1))*(.39*sin(34*v+index)*radial*u**3)
        return p
    rows=[];colours=[];tex=[]
    N,M=34,27
    for j in range(N+1):
        u=.015+.985*j/N
        r=[]
        for i in range(M+1):
            v=i/M
            r.append(point(u,v))
            # Colour is darkest at the bones, ochre where light penetrates the sail.
            d=min(v,1-v)
            f=(.28+.52*(1-exp(-d*u*18)))*(.61+.68*sqrt(u))
            f*=1+.063*sin(26*v+1.73*u)+.04*cos(61*v-3*u)
            f*=1-.39*exp(-abs(u-.97)*50)
            thin=smooth((u-.54)*2.26)*sin(pi*v)**2
            colours.append((f*(.72+.27*thin),f*(.886+.09*thin),f*(.81-.07*thin)))
            tex.append((i,M+2,width*(.5+.5*u),u*longitudinal,10*index))
        rows.append(r)
    mesh_grid('membrane',rows,shades=colours,uv=tex)
    # A rolled trailing edge keeps the silhouette readable from below.
    pipe('vein',[point(1,t/34) for t in range(35)],.66,.95,7)
    pipe('edge',[point(.99,t/34,.03) for t in range(35)],.24,.77,5)
    # Primary tendons and finer, branching capillaries follow the curvature.
    for v in [.074,.19,.41,.69,.87,.961]:
        pos=[(.28+.68*i/16, v+.019*sin(7*i/16+v*38)+.007*sin(i*.91)) for i in range(17)]
        pipe('vein',[point(u,w) for u,w in pos],[.23*(1-i/19) for i in range(17)],1.23,5)
        u,w=pos[8]
        pipe('vein',[point(u+.26*i/7,w+(1 if v<.5 else -1)*.092*i/7+.005*cos(i)) for i in range(8)],
             [.14,.13,.1,.086,.08,.07,.05,.03],1.16,4)
web(root_edge,short,(81,-22,142),(138,-16,133),167,174,9.4,0)
web(short,medium,(165,-23,111),(213,-16,118),111,152,6.73,1)
web(medium,main,(244,-3,140),(288,1,137),95,181,5.75,2)

# Sawteeth and small keratin scales, then the vestigial fourth digit.
for j in range(5):
    u=.074+j*.038
    p=main(u)
    horn(p+Z*4,p+Z*(12.4-j*1.04)+X*(6.2-j*.52),2.6-j*.19,Z,'carapace',10,1.1)
sweep('carapace',[(221,26,177.4,1.15),(231,25.4,175,3.1),(240,24.2,172.6,2.64),
        (257,23.5,168.2,1.42),(272,21,162.9,.07)],12,4,Y,1.05,.047,.42)
for j in range(23):
    u=.04+.04*j
    radius=mix(5.86,3.32,u)
    point=main(u)
    D=(main(u+.008)-main(u-.008)).normalized()
    shield('carapace',point+Z*(radius-.55),-D,Z,10.47,2.36,
           .93 if j<14 else .61,.88+.22*sin(j))
for i in range(10):
    t=i/9
    center=V((38+t*38,28+t*1.6,169.4))
    shield('carapace',center,X,Z,6.4,3.07,1.22,.99)
for i in range(4):
    t=i/3
    p=V((118-5.4*t,70+12*t,209+11.74*t))
    n=V((-.41,.72,-.38)).normalized()
    shield('carapace',p,V((.14,-.62,-1)),n,6.9,4.24-t*1.18,1.13,1.19)
mirrored(start)
