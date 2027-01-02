"""Archer's fitted hands, arms, cloth binding, vambraces and left pauldron.
Executed by build_elf.py in the coordinate space of the reference sheet.
"""
start_arms = {key:(len(data[0]),len(data[1])) for key,data in parts.items()}
exec((model_dir/'arm_profile.py').read_text(),globals())

def grid(material, rows, tint=1):
    size=len(rows[0])
    ps=[p for row in rows for p in row]
    faces=[(k,k+1,k+1+size,k+size) for k in range(len(ps)-size) if (k+1)%size]
    patch(material, ps, faces, tint=tint)

def side_normal(tangent, normal):
    return (normal - normal.dot(tangent)*tangent).normalized()

def hand():
    # Source is the left hand of Dan Ulrich's CC0 Body Female - Realistic
    # (Blender Studio Human Base Meshes 1.4.1, level 2). Only the hand and
    # short wrist crop are included. Repose its actual joint centres in mm
    # to the archer's open bow hand, keeping the webbing and nail beds intact.
    with np.load(model_dir/'hand.npz') as data:
        p=data['points'].astype(float)
        faces=data['quads'].astype(int)
        sets=data['sets']
    # Wrist, metacarpals, proximal and distal joints, pads, thumb opposition.
    pins=np.array([
        (326,14,893,162,-2,441),(343,25,865,172,2,429),
        (356,37,839,180,6.9,418),(367,42,814,187,9,409),
        (385,25,769,201.6,.8,396.7),(397,24,743,208.5,.3,385.9),
        (400,25,726,210.3,1.5,377.7),(404,27,707,209.4,2.7,369.9),
        (394,48,771,201.5,10.3,395.1),(407,57,742,208.1,13.3,382.2),
        (409,66,717,209.1,16.9,371.9),(410,72,696,207.3,19,362.4),
        (396,71,776,199.7,19.2,395.8),(408,83,750,205,24.1,383.2),
        (414,97,721,206.6,29.1,370.7),(417,104,699,205.9,31.3,360.5),
        (389,91,785,194.1,27.4,398.5),(400,109,764,198.6,34.5,388.6),
        (404,124,741,199.8,40,378.3),(407,132,722,198.6,43.1,369.4),
        (347,81,826,180.8,23.6,410),(345,98,825,181.3,30.2,408),
        (350,123,804,186.2,40.1,399.8),(354,144,793,189.6,48.5,393.9)])
    # Fit offsets from a local rotation, not from zero, so small features
    # retain their dimensions even where a fingertip curls out of the plane.
    def frame_transform(x):
        u=(x-np.array([343,25,865]))*.407
        return np.array([172,2,429])+u@np.array([
            [.947,.101,.302],[-.103,.995,0],[-.300,-.031,.953]])
    def radial(x):
        ds=x[:,None,:]-pins[None,:,:3]
        return np.sqrt((ds*ds).sum(axis=2)+86.)
    target=pins[:,3:]-frame_transform(pins[:,:3])
    coefs=np.linalg.solve(radial(pins[:,:3])-.36*np.eye(len(pins)),target)
    posed=frame_transform(p)+radial(p)@coefs
    # The thumb opposes gently, while the metacarpals rotate inwards.
    def bend_hand(points):
        x,y,z=points.T
        x+=1.25+2.72*np.exp(-((z-406)/13)**2)-2.73*np.exp(-((z-373)/16)**2)
        y+=5.22*np.exp(-((z-433)/25)**2)-1.46*np.exp(-((z-389)/19)**2)
        z+=1.44*np.exp(-((z-371)/17)**2)
        # Rotate the long fingers towards the palm as they leave the knuckles.
        # Offset the index and thumb less than the outer two fingers.
        flex=np.clip((417-z)/44,0,1)
        flex=flex*flex*(3.-2.*flex)
        little=np.clip((6-y)/11,0,1)
        x-=flex*(3.52+1.17*little)
        z+=flex*(3.7-1.95*little)
        y-=flex*(.089*(y-18))
    bend_hand(posed)
    centres=pins[:,3:].copy()
    bend_hand(centres)
    # Short, rounded creases over the dorsal joints; separate the pads on
    # the opposite flexor surface. The local axis follows each phalanx.
    crease=np.zeros(len(p))
    for finger in range(5):
        group=64+finger*4
        ids=np.unique(faces[(sets>=group)&(sets<group+4)])
        for joint in (1,2):
            k=4+4*finger+joint
            centre=centres[k]
            axis=centres[k+1]-centres[k-1]
            axis/=np.linalg.norm(axis)
            local=posed[ids]-centre
            h=local@axis
            outward=local-h[:,None]*axis
            curve=h+.15*local[:,1]
            channel=np.exp(-((curve-.29)/.52)**2)+.56*np.exp(-((curve+.69)/.4)**2)
            ridge=.83*np.exp(-((curve-.06)/1.75)**2)-channel
            posed[ids]+=outward*ridge[:,None]*.062
            crease[ids]+=channel
    # The wrist compresses where it passes under the last turns of linen.
    # Resolve this in the local elliptical section, including the ulna.
    centre,N,B,D,r,b=frame(196)
    q=posed-np.array(centre)
    axial=q@D
    offset=np.c_[q@N,q@B]
    mag=np.linalg.norm(offset/[7.62,10.11],axis=1)
    pressure=np.clip((10.-axial)/8.,0.,1.)
    offset*=((np.maximum(0.,mag-1)/np.maximum(mag,.001))*pressure)[:,None]
    posed-=np.outer(offset[:,0],N)+np.outer(offset[:,1],B)
    # Finish the transverse crease and pads with a soft warm tint. The nail
    # faces share the finger topology, so no floating overlay is required.
    distances=np.linalg.norm(p[:,None,:]-pins[None,4:,:3],axis=2)
    pressure=np.exp(-np.min(distances,axis=1)**2/115.)
    inside=np.clip((380-p[:,0])/26,0,1)*np.clip((856-p[:,2])/38,0,1)
    colors=np.column_stack([.99+.044*pressure,.937-.143*pressure-.065*inside,
                            .917-.099*pressure-.032*inside])
    colors*=.902-.25*crease[:,None]
    # A pair of oblique flexion lines wraps the thumb mound and distal palm.
    # Subtle pigment in the folds survives minification at normal view size.
    u=p[:,1]-48
    v=p[:,2]-801
    volar=np.clip((373-p[:,0]+.26*u-.41*v)/10.,0.,1.)
    lines=(np.exp(-((v-2.4-.0112*u*u)/2.18)**2-(u/31.)**4)
           +np.exp(-((u-8.4+.37*v-.008*v*v)/2.17)**2-((v-27)/25)**4)
           +np.exp(-((v+13.1-.002*u*u+.31*u)/1.83)**2-((u+6)/31)**4))
    colors*=1-.21*(volar*lines)[:,None]
    nail=(sets>=64)&(sets%4==3)
    for material,which in [('skin',~nail),('nail',nail)]:
        ids,order=np.unique(faces[which],return_inverse=True)
        patch(material,posed[ids],order.reshape(-1,4).tolist())
        if material=='skin':
            parts[material][3][-len(ids):]=colors[ids].tolist()
        else:
            parts[material][3][-len(ids):]=[(.941,.787,.792)]*len(ids)

hand()

palette.update({'gauze':('C2B69E',.811,0),'armSteel':('B3BABF',.282,.842)})
treatment_overrides.update({'gauze':('linen',35),'armSteel':('chased',54)})

def binding():
    # The cloth is one connected shell. Stagger the seam of each course
    # across the elbow; each turned edge casts a shadow onto the next turn.
    cuts = [(62,.2,-.7),(73,1,1),(83,2.7,2),(94,3.8,3),(105,3.5,3.3),
            (115,2.6,3.9),(125,3.3,5),(135,3.7,5.4),(146,3,4.9),
            (157,3.8,4.2),(167,3.6,3.8),(177,2.3,3.6),(188,1.9,4),(197,.4,2)]
    def edge(i,a):
        x,h,p=cuts[i]
        return x+h*sin(a+p)+.41*sin(3*a-1.2*i)+.11*sin(8*a+.4*i)
    rows,shades=[],[]
    def course(i,t,r,brightness):
        row=[]
        for k in range(48):
            a=TAU*k/48
            s=edge(i,a)*(1-t)+edge(i+1,a)*t
            bulk=r+.13*sin(4*a+s*.28)+.18*sin(2*a-s*.31)
            bulk+=bell(s,115,14)*(.19+.37*sin(1.4*s+1.5*a))
            inside=max(0,sin(a-.51))**3*bell(s,115,16)
            crease=sin(s*.98-2.7*sin(a)-.4*sin(2*s))
            bulk+=inside*(.11+.59*crease)-.21*bell(s,74,6)
            bulk+=.144*sin(5*a+1.1*i)*bell(t,.73,.32)+.12*sin(8*a+s*.41)
            row.append(on_arm(s,a,bulk))
            shades.append(brightness*(.922+.025*sin(i*2.4)+.051*sin(s*1.31+1.7*sin(4*a+s*.05))+.10*inside*crease))
        rows.append(row)
    course(0,0,-.65,.64)
    course(0,0,1,.86)
    for i in range(len(cuts)-1):
        for t,r,j in [(.045,1.42,.93),(.27,1.58,1),(.6,1.5,.989),(.83,1.51,.969),
                      (.911,1.64,1.021),(.986,1.54,.993),(.999,1.1,.81)]:
            course(i,t,r,j)
    course(len(cuts)-2,1,-.7,.66)
    start=len(parts['gauze'][0])
    across(rows,'gauze')
    parts['gauze'][3][start:]=shades
    if not args.quick:
        # The woven grain follows each oblique wrap, avoiding box-projection
        # seams across the crook of the elbow.
        uv=hair_uv.setdefault('gauze',{})
        for j,row in enumerate(rows):
            for i in range(len(row)):
                uv[start+j*len(row)+i]=(i,len(row),105,j*1.53,0.)

def band(mid,width,tilt,leather):
    def surface(t,a,d=0):
        return on_arm(mid+width*t+tilt*sin(a),a,3.1+d)
    rows=[[surface(t,i*TAU/32,d) for i in range(32)] for t,d in
          [(-.47,-2.15),(-.5,-1.36),(-.5,-.3),(-.46,.143),(-.39,.112),(-.26,.08),
           (0,.1),(.26,.08),(.39,.112),(.46,.143),(.5,-.3),(.5,-1.4),(.46,-2.12)]]
    across(rows,leather,tint=.644)
    for edge in [-1,1]:
        grid('darkLeather',[[surface(edge*t,TAU*i/32,.08) for i in range(33)] for t in [.36,.414]])
        # Short blind stitches sit inside the bevel on the raised borders.
        for i in range(24):
            a=i*TAU/24
            row=[]
            for turn in [0,.04,.116,.154]:
                w=.007 if turn in (0,.154) else .0175
                row.append([surface(edge*(.33+h*w),a+turn,.143-.035*abs(h)) for h in [-1,0,1]])
            grid('seam',row,.549)
    a=-1.46
    grid('darkLeather',[[surface(j*.095,a+.052*i,.45) for j in range(-5,6)] for i in range(-4,5)])
    for t in (-.26,.26):
        oval('bronze',surface(t,a,.51),(.9,.6,.9),n=8,rings=4)

binding()
for args_band in [(74.6,9.8,-1,'leather'),(150.5,8.6,1.5,'strap'),(183,9,-.8,'leather')]:
    band(*args_band)

def etch(surface, path, mat, radius, height=0, steps=3, tint=1):
    path=catmull(path,steps)
    pts=[surface(u,v,height) for u,v,w in path]
    widths=[max(.035,w*radius) for u,v,w in path]
    # Parallel transport along the engraving prevents tangent singularities.
    rows=[]
    for i,(u,v,w) in enumerate(path):
        p=pts[i]
        tangent=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
        n=side_normal(tangent,(surface(u,v,height+.1)-p).normalized())
        b=n.cross(tangent)
        rows.append([p+widths[i]*(n*cos(j*TAU/6)+b*sin(j*TAU/6)) for j in range(6)])
    across(rows,mat,tint=tint)

def plate(surface,n,m,depth,trim=.73):
    # Folded metal shell: broad polished face, dark reveal, then rolled lip.
    rows=[[surface(i/n,j/m*2-1) for j in range(m+1)] for i in range(n+1)]
    grid('armSteel',rows)
    def edge(z):
        return ([surface(0,j/m*2-1,z) for j in range(m)] +
                [surface(i/n,1,z) for i in range(n)] +
                [surface(1,1-j/m*2,z) for j in range(m)] +
                [surface(1-i/n,-1,z) for i in range(n)])
    across([edge(0),edge(-depth*.18),edge(-depth*.87),edge(-depth)],
           'steel',cap_start=False,cap_end=False)
    grid('steel',[[surface(i/n,j/m*2-1,-depth) for j in range(m+1)] for i in range(n+1)],.68)
    for sign in (-1,1):
        etch(surface,[(i/n,sign,1) for i in range(n+1)],'iron',trim,0,1,1.08)
        etch(surface,[(i/n,sign*.915,1) for i in range(n+1)],'steel',trim*.36,.02,1,.83)
    for i in [0,1]:
        etch(surface,[(i,j/m*2-1,1) for j in range(m+1)],'iron',trim*1.15,0,1,1.18)

def stud(surface,u,v,r):
    p=surface(u,v,.05)
    n=(surface(u,v,1.05)-p).normalized()
    a,b=normalize(n,Y)
    oval('steel',p,(r,r,.48*r),(a,b,n),n=10,rings=4,tint=.78)
    oval('gold',p+n*.18*r,(r*.7,r*.7,.5*r),(a,b,n),n=10,rings=4,tint=.96)

def padding(surface,depth,thickness=2.9):
    # Dark backing just visible between the armour and skin at low angles.
    rows=[]
    for i in range(11):
        row=[]
        for j in range(29):
            v=(j/14-1)*.987
            u=.016+.967*i/10
            row.append(surface(u,v,-depth))
        for j in range(28,-1,-1):
            v=(j/14-1)*.982
            u=.026+.941*i/10
            row.append(surface(u,v,-depth-thickness))
        rows.append(row)
    across(rows,'darkLeather',tint=.72)

def repousse(surface,base,tip,bend,width,scale=1.):
    """A tapered beaten leaf with a dark chased outline and peaked vein."""
    ux,vy=base
    dx,dy=tip[0]-ux,tip[1]-vy
    def leaf(t,a):
        f=max(.008,sin(t*pi))**.73
        u=ux+dx*t+f*(bend[0]+a*width[0])
        v=vy+dy*t+f*(bend[1]+a*width[1])
        h=(.055+.71*f*(1-abs(a)**1.56)-.14*f*bell(a,0,.161))*scale
        return surface(u,v,h)
    q=[i/11 for i in range(12)]
    grid('iron',[[leaf(t,a) for a in [-1,-.65,-.23,0,.23,.65,1]] for t in q],1.07)
    for side in (-1,1):
        path=[(ux+dx*t+(bend[0]+side*width[0])*max(.008,sin(t*pi))**.73,
               vy+dy*t+(bend[1]+side*width[1])*max(.008,sin(t*pi))**.73,
               min(1.,.18+sin(t*pi))) for t in q]
        etch(surface,path,'steel',.18*scale,.073,1,.61)

def bracer(u,v,h=0):
    # Broad shield at the elbow, a pinch at the wrist and a scalloped cuff.
    start=149.3+5.27*v*v
    end=205.3-2.36*v*v+1.59*cos(v*pi)
    s=start+(end-start)*u
    opening=1.102-.232*bell(u,.58,.22)+.16*bell(u,0,.35)+.074*bell(u,1,.085)
    a=.09+opening*v
    relief=1.11*(1-abs(v))+.59*bell(v,0,.099)+.23*cos(12*v+1.21*u)
    relief+=.47*bell(abs(v),.73,.12)-.32*bell(abs(v),.85,.086)
    relief+=.36*bell(u,.16,.15)*cos(v*7)
    return on_arm(s,a,h+4.5+relief+.34*bell(u,.966,.046)-1.28*bell(u,1,.15))

padding(bracer,1.58,2.54)
plate(bracer,28,26,1.65,.61)
for sign in [-1,1]:
    repousse(bracer,(.212,.39*sign),(.073,.21*sign),(.022,.074*sign),(-.013,.088*sign),.88)
    repousse(bracer,(.815,.36*sign),(.665,.16*sign),(.028,.062*sign),(-.016,.082*sign),.77)
    for u in [.068,.803]:
        stud(bracer,u,.737*sign,1.12 if u<.1 else .91)
    etch(bracer,[(.04,0,.36),(.122,.45*sign,1),(.23,.52*sign,.88),
                  (.34,.3*sign,.78),(.59,0,.1)],'steel',.4,.1,4)
    etch(bracer,[(.12,.46*sign,.1),(.188,.63*sign,.7),(.236,.51*sign,.28),
                  (.206,.41*sign,.1)],'iron',.49,.21,3,1.22)
    etch(bracer,[(.61,0,.06),(.812,.32*sign,.82),(.94,.48*sign,1),
                  (.96,.77*sign,.6)],'steel',.33,.08,4)
etch(bracer,[(.88,-.88,.38),(.934,-.52,1),(.97,0,1),(.934,.52,1),(.88,.88,.38)],
     'iron',.52,.13,4,1.18)

# Mirror only the hands and forearm equipment. The shoulders and upper
# arms are already part of the thorax mesh. Reverse the mirrored winding.
for mat,(pts,faces,grains,tints) in list(parts.items()):
    if mat not in start_arms: start_arms[mat]=(0,0)
    ip,ifc=start_arms[mat]
    n=len(pts)-ip
    # The string arm rests a fraction farther out than the bow arm.
    # Preserve the width of the bracer
    # as it pivots with the forearm and the hand relaxes toward the palm.
    def relax(x,y,z):
        bend=4.33*bell(z,499,36)+3.39*bell(z,456,22)+2.49*bell(z,428,13)
        open_fingers=min(1,max(0,(418-z)/32))
        return (-x-bend-1.24*open_fingers,y,z)
    pts.extend([relax(x,y,z) for x,y,z in pts[ip:]])
    if mat in hair_uv:
        uv=hair_uv[mat]
        uv.update({i+n:uv[i] for i in range(ip,ip+n) if i in uv})
    grains.extend([(-x,y,z) for x,y,z in grains[ip:]])
    tints.extend(tints[ip:])
    faces.extend([[j+n for j in reversed(poly)] for poly in faces[ifc:]])

# Three silver lames on the bow shoulder. The main plate overlaps both
# sliding ends. All three share the arc length of the fitted deltoid.
palette.update({'shoulderSilver':('B1BDC8',.226,.922),
                'shoulderEdge':('C6CDD2',.242,.911)})
treatment_overrides.update({'shoulderSilver':('chased',61),
                            'shoulderEdge':('chased',46)})

def pad_settle(s):
    # Sink both the narrow end of the lining and the metal lip into the
    # slope of the trapezius. Fade before the central shell overlaps it.
    return 2.21*bell(s,2.4,9.8)

def shoulder_blank(piece):
    def surface(u,v,h=0):
        side=abs(v)
        # Trim the corners in pattern space before forming the cups. On the
        # central plate the shoulder edge cuts across the underlying cap,
        # while the outer lip flares out over the smaller arm plate.
        corner=max(0.,(side-.8)*5.)
        bevel=corner**1.43
        if piece=='cap':
            start=.58+2.34*side+1.55*bevel
            end=22.98-.94*side
            angle=v*(.896+.069*u+.033*sin(pi*u))
            # The inner flange rises off the clavicle and curls down under
            # the central plate, keeping the top step visible from the side.
            rise=5.37+3.89*bell(u,.15,.396)+.47*bell(u,.075,.083)
            height=1.01
        elif piece=='fan':
            start=17.76+1.41*side+1.44*bevel
            end=43.2-.84*side-1.47*bevel
            angle=v*(.94+.265*u+.072*sin(pi*u))
            rise=8.06-1.58*u+1.33*sin(pi*u)+.69*bell(u,.956,.103)
            height=1.54
        else:
            start=36.36+1.4*side+1.43*bevel
            end=58.17+1.13*cos(v*pi*1.63)-1.91*bevel
            angle=v*(1.18-.129*u+.034*sin(pi*u))
            rise=4.12-1.84*u+.28*bell(u,.942,.133)
            height=.817
        s=start+(end-start)*u
        # Broad planished planes, each meeting on a softly broken ridge.
        # A shallow crease on either side of the central arris carries
        # the reflected light over the shoulder when seen in profile.
        facet=abs((side*3)%1-.5)*2
        shoulder=height*((1.-.89*side)-.43*(1.-facet**2))
        shoulder+=height*(.496*bell(v,0,.057)-.177*bell(side,.098,.048))
        shoulder*=.338+.662*sin(pi*u)
        # Compress the hidden first edge under its neighbour. The outer
        # edge of the lowest plate is turned up a little above the skin.
        if piece=='skirt':
            shoulder-=.78*bell(u,0,.34)
            shoulder+=.32*bell(u,.723,.078)-.27*bell(u,.994,.083)
        return on_arm(s,angle,rise+shoulder+h-pad_settle(s))
    return surface

def shoulder_shell(surface,middle):
    """Return the silver over its folded edge in one closed mesh."""
    # Shared trim and crown loops avoid gaps between the bright lip,
    # recessed channel and the darker lining seen inside each overlap.
    n,m=(24,48) if middle else (15,36)
    coords=[];colors=[];faces=[]
    def vertex(point,c):
        coords.append(point)
        colors.append(c)
        return len(coords)-1
    def link(lo,hi):
        for j in range(len(lo)):
            faces.append((lo[j-1],lo[j],hi[j],hi[j-1]))
    margin=.075 if middle else .077
    narrow=.057 if middle else .064
    def point(u,v,f,h):
        return surface(u+(1-2*u)*margin*f,v*(1-narrow*f),h)
    def face(front):
        sheet=[]
        for i in range(n+1):
            row=[]
            for j in range(m+1):
                u=i/n;v=2*j/m-1
                c=(.982 if middle else .754)+.033*cos(v*9.4+.43*u)
                if not middle:c*=.932+.056*sin(pi*u)
                row.append(vertex(point(u,v,1,0 if front else -1.89),c if front else .249))
                if i and j:
                    f=(sheet[i-1][j-1],sheet[i-1][j],row[j],row[j-1])
                    faces.append(f if front else f[::-1])
            sheet.append(row)
        return [sheet[i][j] for i,j in rim]
    rim=([(0,j) for j in range(m)]+[(i,m) for i in range(n)]+
         [(n,m-j) for j in range(m)]+[(n-i,0) for i in range(n)])
    prev=face(True)
    for f,h,c in ((.841,-.034,.891),(.727,-.187,.367),(.614,-.144,.489),
                  (.53,.121,.91),(.36,.362,1.14),(.191,.389,1.2),
                  (.054,.196,.976),(0,-.261,.674),(0,-1.176,.384),
                  (.117,-1.64,.215),(.482,-1.851,.236)):
        row=[vertex(point(i/n,2*j/m-1,f,h),c) for i,j in rim]
        link(prev,row)
        prev=row
    link(prev,face(False))
    patch('shoulderSilver',coords,faces)
    parts['shoulderSilver'][3][-len(colors):]=colors

def foundation(u,v,h=0):
    s=2.38+u*54.56+abs(v)**3*(2.85*(1-u)-1.72*u)
    width=1.128-.32*bell(u,.106,.312)-.138*bell(u,1,.213)
    rise=1.63+5.46*bell(s,4.72,8.07)+2.77*bell(s,31,8.73)-1.21*bell(u,1,.24)
    return on_arm(s,v*width,h+rise-pad_settle(s))
# Ease the lining into the clavicle with a folded edge, so that its exposed
# corners look like a pressed leather pad rather than a square spacer.
def shoulder_lining():
    rows=[]
    for i in range(27):
        u=i/26
        row=[]
        for j in range(18,-19,-1):
            v=j/18
            curl=bell(u,0,.047)+bell(u,1,.052)+.96*bell(abs(v),1,.088)
            row.append(foundation(u,v,-.082-.84*curl))
        for j in range(-18,19):
            v=j/18
            row.append(foundation(.048+.934*u,v*.928,-8.65))
        rows.append(row[::-1])
    across(rows,'darkLeather',tint=.695)
shoulder_lining()
for side in (-1,1):
    etch(foundation,[(.018+j/23,.959*side,1.) for j in range(23)],'leather',.37,-.70,1,.641)

def silver_stud(surface,u,v,r):
    p=surface(u,v,.054)
    normal=(surface(u,v,1.054)-p).normalized()
    a,b=normalize(normal,Y)
    axes=(a,b,normal)
    oval('steel',p,(r,r,.37*r),axes,n=10,rings=4,tint=.529)
    oval('shoulderEdge',p+normal*.16*r,(r*.748,r*.748,.591*r),axes,n=10,rings=5)

cap=shoulder_blank('cap')
fan=shoulder_blank('fan')
skirt=shoulder_blank('skirt')
shoulder_shell(cap,False)
shoulder_shell(skirt,False)
shoulder_shell(fan,True)
for side in (-1,1):
    # Recessed fixing heads on the outer corners. Leave the two smaller
    # pieces plain to frame the chased central fan.
    silver_stud(fan,.141,.836*side,1.06)
    silver_stud(fan,.865,.85*side,.936)
    silver_stud(cap,.194,.787*side,.844)
    silver_stud(skirt,.831,.816*side,.864)
    # The chased lines end in a pair of folded leaves on each face of the
    # large plate. The thin lower register follows the turn of the arm.
    path=[(.858,.047*side,.11),(.787,.257*side,.54),(.659,.409*side,.81),
          (.476,.531*side,1),(.271,.613*side,.22)]
    etch(fan,path,'steel',.352,.031,5,.66)
    etch(fan,[(u,v+.017*side,r) for u,v,r in path],'shoulderEdge',.31,.107,5,1.18)
    repousse(fan,(.687,.399*side),(.245,.324*side),
             (.025,-.043*side),(.019,.065*side),1.19)
    repousse(fan,(.582,.469*side),(.356,.754*side),
             (.054,.027*side),(.082,.041*side),1.07)
    repousse(fan,(.787,.266*side),(.42,.156*side),
             (-.029,.017*side),(-.038,.044*side),.837)
    sweep=[(.736,0,.16),(.686,.304*side,.96),(.711,.635*side,.93),(.79,.873*side,.36)]
    etch(skirt,sweep,'steel',.214,.03,5,.645)
    etch(skirt,[(u+.028,v,r) for u,v,r in sweep],'shoulderEdge',.314,.062,5,1.04)
