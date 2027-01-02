"""Cropped ecru jacket with a bias cut hem, square quilting and a diagonal tie."""
exec((model_dir/'tailoring.py').read_text())
palette.update({
    'shell':('ADA99F',.828,0),'quilting':('A8A395',.845,0),
    'drawcord':('723A2B',.756,0),'cordTip':('442F28',.524,.137)
})
treatment_overrides.update({'shell':('linenShell',52.6),'drawcord':('linen',22)})

# Landmarks run from the lower cuff to the shoulder. The six rows are
# hem, waist, bottom of scye, chest, upper chest and shoulder. Back panels
# share a plumb centre seam. Each front starts at its own cut edge.
def pattern(side,front):
    s=side
    seam=[(64.26+1.54*s,-3,433.09+14.12*s),(71.71+1.79*s,-2.81,450+4.76*s),
          (83.85,-2.7,474+.65*s)]
    crown=[(31.41,-9,575.23),(62.43,-12.14,564.63),(101.23,-11.58,549.4),
           tuple(scye(s,0)*[s,1,1])]
    if not front:
        ctrl=[[(0,-46.61,428.41),(30.39,-44.61,428.69+9.37*s),
               (53.8+.41*s,-34.53,428.84+13.14*s),(60.54+.28*s,-18.1,430.62+14.92*s),seam[0]],
              [(0,-51,447.14),(31.09,-48,447.96+1.21*s),(56.93,-39.37,448+2.89*s),
               (66.5+1.87*s,-23.55,450.3+4.24*s),seam[1]],
              [(0,-57.25,479.9),(32.34,-55.71,479.41),(61.51,-48.1,478.32),
               (77.7,-32.61,478.8),seam[2]],
              [(0,-60.34,512.63),(33.01,-58.01,511.16),(64.23,-52.14,509.04),
               (87.17,-44.56,505.4),(94,-36,487)],
              [(0,-56.12,541.16),(32.51,-54.72,540.34),(64.23,-49.78,537.26),
               (94,-40.71,529.67),(116,-36,505)],
              [(0,-32.41,577.31),*crown]]
    elif s<0:
        ctrl=[[(6.64,71.83,446.52),(40.76,58.61,430.91),(58.11,32.73,422.61),seam[0]],
              [(7.84,71.23,457.25),(47.97,58.43,450.23),(64.83,36.61,448.66),seam[1]],
              [(10.14,70.64,481.29),(52.42,61.26,481.65),(69.14,44.81,478.27),seam[2]],
              [(14.71,71.07,508.31),(51.53,65.51,510.47),(74.12,51.65,506.28),(94,27,489)],
              [(32.01,53.74,536.81),(51.41,53.95,540.91),(78.31,45.47,536.16),(116,27,506)],
              crown]
    else:
        ctrl=[[(63.62,22.16,449.31),(64.26,15.06,448.52),(65.03,7.08,447.83),seam[0]],
              [(68.83,28.39,457.66),(70.53,24.86,457.41),(72.13,12.73,457.19),seam[1]],
              [(71.83,40.84,477.77),(75.03,33.94,477.1),(80.01,18.51,476.11),seam[2]],
              [(58.96,55.74,506.94),(66.88,52.22,508.81),(80.21,42,506.61),(94,27,489)],
              [(46.42,45.52,536.44),(59.14,45.43,539.5),(84.2,39.1,535.11),(116,27,506)],
              crown]
    m=len(ctrl[0])-1
    count=14
    v=np.linspace(0,5,count*5+1)
    u=np.linspace(0,m,count*m+1)
    # Space extra samples in the seam channels where folded fabric turns.
    u-=.047*np.sin(TAU*u)
    v-=.047*np.sin(TAU*v)
    coords=curve(ctrl,v)
    coords[:,:,0]*=side
    # Constrain the entire armhole, so the cap and sleeve use identical
    # positions rather than the intersection of two unconnected volumes.
    coords[2*count:,-1]=scye(s,(1 if front else -1)*(5-v[2*count:])*pi/3)
    coords[:2*count+1,-1]=curve([*seam,(94,-2.1,488)],v[:2*count+1])
    coords[:2*count+1,-1,0]*=s
    # The steep lapel turn is held by the cord. On the opposite side the
    # lower corner folds away and ends in profile alongside the ribs.
    if front and s<0:
        coords[:,0,0]+=6.44*gauss((v-2.51)/.284)
        coords[:,0,2]-=.95*gauss((v-2.55)/.37)
        coords[:,0,0]-=5.61*gauss((v-4.39)/.44)*(1-gauss((5-v)/.22))
    if front and s>0:
        coords[:,0,0]-=4.08*gauss((v-3.61)/.37)
    if front:
        coords[:,0,1]+=10.61*gauss((v-4.51)/.39)*(1-gauss((5-v)/.22))
        coords[:,1,1]+=7.15*gauss((v-4.53)/.46)*(1-gauss((5-v)/.24))
    p=curve(coords.transpose(1,0,2),u).transpose(1,0,2)
    u,v=np.meshgrid(u,v)
    top_u=np.linspace(0,4,4*count+1)
    cap=curve([(0,-32.41,577.12),*crown],top_u-.047*np.sin(TAU*top_u))
    cap[:,0]*=s
    p[-1]=cap[-p.shape[1]:]
    if not front:
        # A rounded back neck, and a tucked return beneath the low side.
        p[:,:,1]-=6.13*np.sin(np.minimum(1,u)*pi)**2*gauss((v-5)/.72)
        p[:,:,1]+=3.73*gauss(v/.51)*np.clip(4-u,0,1)
        p[:,:,0]+=side*1.19*np.sin(np.minimum(1,u)*pi)**2*gauss((v-5)/.51)
    # A small armhole dart and eased quilting rows avoid four straight
    # lines converging on the underarm. Preserve boundary positions.
    ease=np.sin(pi*u/m)*np.sin(pi*v/5)
    p[:,:,2]+=ease*(1.04*np.sin(4.72*u+2.4*v)+.78*np.cos(3.1*u+1.63*v+side))
    p[:,:,0]+=ease*(.96*np.cos(4.8*v+1.91*u+side)+.59*np.sin(7.3*v-4.91*u))
    # The side seam branches into the front and back of the armhole.
    # Ease some fabric into that fork so the weft doesn't double back.
    reach=m-u
    p[:,:,2]-=(30.21 if front else 25.17)*reach*gauss(reach/.79)*gauss((v-2.52)/.81)
    if front and s<0:
        # Round the corner of the thick lower facing.
        p[:,:,2]+=1.08*gauss(u/.29)*gauss(v/.37)
        p[:,:,0]-=1.18*gauss(u/.28)*gauss(v/.35)
    # A slightly overfilled shoulder rests over the sleeve cap. Tension
    # fades at the three sewn edges and gathers toward the armpit dart.
    shoulder=gauss((reach-.44)/.76)*gauss((v-4.22)/1.31)
    shoulder*=(1-gauss(reach/.48))*(1-gauss((5-v)/.41))
    p[:,:,0]+=s*4.25*shoulder
    p[:,:,1]+=(4.81 if front else -4.28)*shoulder
    p[:,:,2]+=3.22*shoulder
    # Ease the cross grain sideways around the crown, so the shoulder
    # channels meet the sleeve at a bias. Keep the shared armhole fixed.
    bias=np.sin(pi*np.clip(reach/1.51,0,1))*gauss((v-4.16)/.72)
    bias*=1-gauss((v-5)/.34)
    p[:,:,1]-=(5.7 if front else .73)*bias
    p[:,:,2]+=(1.19 if front else -3.19)*bias
    # Over the top of the arm the seam rises above the shoulder instead
    # of following its pitch. This preserves a little air in the crown.
    bolster=gauss((reach-.224)/.239)*gauss((v-4.68)/.46)
    p[:,:,0]+=s*1.56*bolster*np.sin(pi*np.clip(v-4,0,1))*(1-gauss(reach/.12))
    if not front:
        # Give the collar strip a shallow bow across the back.
        p[:,:,2]-=3.18*gauss(u/1.01)*gauss((v-4.78)/.21)*(1-gauss((5-v)/.106))
    width=unit(np.gradient(p,axis=1))
    height=unit(np.gradient(p,axis=0))
    norm=unit(np.cross(height,width))*side*(1 if front else -1)
    # The inset lining follows the broad fold at the bottom of the scye,
    # not the tight turn of the raised outer seam.
    arm=gauss(reach/1.06)*gauss((v-2.49)/.81)
    along=unit(np.stack([side*np.ones_like(u),.041*(p[:,:,1]+3),-.46*np.ones_like(u)],-1))
    norm=unit(norm*(1-arm[...,None])+along*arm[...,None])
    if front and side>0:
        tuck=.53*gauss((u-1.58)/.91)*gauss((v-2.39)/.89)
        norm=unit(norm*(1-tuck[...,None])+along*tuck[...,None])
    # Distance to each sewn edge in pattern units, not screen pixels.
    du=np.pad(np.cumsum(np.linalg.norm(np.diff(p,axis=1),axis=-1),axis=1),((0,0),(1,0)))
    dv=np.pad(np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=-1),axis=0),((1,0),(0,0)))
    welt=dv*.914
    if front:welt=np.minimum(welt,du)
    else:welt=np.minimum(welt,np.hypot((dv[-1:]-dv)*.8,np.maximum(du-36.1,0)))
    # Padded cells compress in narrow grooves. Directional tension creases
    # emanate from the crossed seams; the broad centres remain smooth.
    su=np.abs(np.sin(pi*u));sv=np.abs(np.sin(pi*v))
    # A dart fans out over each shoulder and then narrows at the scye,
    # giving the cap one extra channel without bunching the underarm.
    region=np.clip((v-2.55)/.73,0,1)*np.clip((u-m+1.)*14,0,1)
    # Stagger the outer dart toward the top seam, following the slant of
    # the rear shoulder. The crest narrows again at the armpit.
    pleat=.11*np.cos((v-5)*pi*.92)*np.sin(pi*np.clip(reach,0,1))
    su=su+(np.abs(np.sin(TAU*(u+pleat)))-su)*region
    # Independent compression toward each stitch line gives the fill a
    # broad centre without the hard diagonal ridge of a minimum-distance
    # field. Leave the half cells at the armhole less inflated.
    edge=(su*sv)/np.maximum(.001,(su**5+sv**5)**.2)
    seed=(1.11 if front else 4.13)+side*.47
    a=u+.043*np.sin(v*3.25+seed)
    b=v+.029*np.cos(u*4.1+seed)
    warp=(.52*np.sin(14.1*a+11.84*b+seed)+.33*np.cos(17.71*a-6.42*b)+
          .49*np.sin(15.08*b+8.27*a+1.36*np.sin(a*6.1+seed)))
    wrinkle=(warp+.317*np.cos(27.3*a-13*b+seed))*(
             .28+.85*gauss(su/.62)+.84*gauss(sv/.56))
    top=1+.103*np.sin(5.1*u+6.22*v)+.091*np.cos(7.8*u-2.31*v)
    loft=(1.47*(1-gauss(edge/.216))+2.51*(su*sv)**.46)*top
    # Compressed quilting forms long directional pull lines at the sleeve
    # head and under the lacing, with a shallow ridge alongside each tuck.
    pulls=[(m-.61,2.49,.61,.99,.069,1.48),(m-.64,2.18,-.44,.64,.079,1.56),
           (m-.73,3.23,.69,.76,.081,1.17)]
    if front:
        pulls.extend([(.88,2.5,-.081,1.16,.087,1.92),(1.44,2.67,-.13,.86,.087,1.38),
                      (1.32,1.56,.37,.63,.096,1.34),(1.41,3.51,-.32,.78,.08,.97)])
    else:
        pulls.extend([(.72,2.47,-.17*s,.62,.076,1.37),(1.38,2.61,-.14*s,1.08,.084,1.1),
                      (1.81,3.56,-.28,.66,.079,.78),(2.88,2.47,.43,.56,.087,1.03)])
    for focus,row,angle,spread,gauge,amount in pulls:
        dx=u-focus
        h=(v-row-dx*angle+.11*dx*dx)/gauge
        wrinkle+=amount*(.77*gauss(h-1.3)-gauss(h))*gauss(dx/spread)
    # Shallow sideways creases continue across the whole chest. Uneven
    # spacing makes adjacent filled squares drape as a single piece.
    drape=.56*np.sin(16.48*v+1.81*u+.86*np.cos(5.71*u+seed)+seed)+.19*np.cos(23.15*v+.26*np.sin(8*u+seed))
    wrinkle=1.03*wrinkle+drape*(.19+.33*gauss((v-2.62)/1.16))
    # Narrow vertical and diagonal furrows start at the quilting tacks.
    q=5.2*u+seed
    ripple=np.cos(32*u+4.9*v+1.1*np.sin(q+4*v))+.51*np.cos(19*v-18.4*u)
    wrinkle+=.46*ripple*gauss(sv/.72)+.24*ripple*gauss(su/.56)
    # Tension in the bias-cut cloth produces narrow creases starting at a
    # stitch and fading across the fill. Rotate and stagger them per panel.
    for c in range(m):
        for r in range(1,5):
            phase=seed+1.88*c+2.96*r+sin(c+3.57*r)
            x=u-c-.51-.21*cos(3.72*phase)
            z=v-r-.52-.24*sin(2.51*phase)
            phi=phase*.93+.41
            run=x*cos(phi)+z*sin(phi)
            cross=-x*sin(phi)+z*cos(phi)+.192*run*run
            g=(.91+.37*sin(6.12*phase))*gauss(run/.449)
            wrinkle+=g*(.79*gauss((cross-.12)/.094)-gauss(cross/.081))
    if not front:
        wrinkle*=1.33
    # Fine compression rays pull lengthwise toward the seam, particularly
    # visible at the intersections of the two broad rows across the back.
    wrinkles=np.sin(24.51*a+9.04*b+1.37*np.sin(seed+8.22*b))
    wrinkle+=.41*wrinkles*gauss(sv/.69)+.26*np.sin(23.07*b-7.21*a+seed)*gauss(su/.92)
    loft+=wrinkle*(1-gauss(edge/.202))
    # The added cap darts compress the stuffing but cannot crease the
    # silhouette as deeply as the stitching on the broad torso panels.
    crown_weight=gauss((reach-.56)/.83)*gauss((v-4.3)/1.11)
    loft=loft*(1-.27*crown_weight)+.97*crown_weight
    loft*=1-.74*arm
    if front and side>0:loft*=1-1.09*tuck
    welt_height=(1.32+1.24*gauss((welt-6.8)/4.6)+.18*np.sin(u*8.72+v*3.61)
                 -.39*gauss((welt-2.46)/.83)-.72*gauss((welt-11.31)/.86)
                 +.55*gauss((welt-.9)/.65))
    w=np.clip((welt-11.74)/2.59,0,1)
    # Place a shallow eased fold just inside the seam tape.
    loft=loft*w+welt_height*(1-w)-.73*gauss((welt-12.04)/1.27)
    # The batting tapers to a single layer in the side seams. Avoid a
    # notch at each row end on the profile or bumps along the lower hip.
    side_roll=gauss((p[:,:,1]+1)/24.8)*gauss((v-.94)/1.14)
    back_roll=gauss(u/.69)*gauss((v-2.66)/1.99) if not front else 0
    loft=loft*(1-.63*side_roll-.31*back_roll)+.91*side_roll
    if front and side>0:
        loft*=1-.69*gauss((v-1.26)/1.14)
    tap=np.minimum(np.minimum(m-u,5-v),u if not front else 1)
    loft*=1-gauss(tap/.155)
    if not front:
        # Blend padding into one continuous rear welt. The centre vertices
        # on both sides must coincide to weld on the centre back line.
        fade=(1-w)*gauss(u/.26)
        loft+=1.56*fade*gauss(u/.155)
        loft[:,0]=1.56*(1-w[:,0])*(1-gauss((5-v[:,0])/.16))
        norm[:,0,0]=0
        norm[:,0]=unit(norm[:,0])
        # The diagonal binding is broadest at the deep side and rolls
        # around the lower corner before disappearing into the side seam.
        welt_roll=gauss((welt-6.75)/5.41)*gauss(v/.73)
        loft+=.61*welt_roll
        loft*=1-.31*gauss((u-.51)/.53)*gauss((v-2.3)/1.68)
    if not front and side>0:
        # Ease out the last short row on the high hip. It fits only the
        # binding and a narrow taper of fill before the side seam.
        closure=gauss((v-.91)/.71)*gauss((u-3.22)/1.27)
        loft*=1-.72*closure
        color_fade=1-.66*closure
    else:color_fade=1
    if front and side<0:
        # Less fill at the diagonal shoulder tuck than the chest squares.
        dart=gauss((v-3.42)/.58)*gauss((u-2.43)/.43)
        loft=loft*(1-.47*dart)+1.01*dart
        color_fade*=1-.28*dart
    pinch=gauss(edge/.152)*color_fade
    color=.982-.582*pinch*w-.321*gauss((welt-11.95)/1.16)+.083*wrinkle*w
    color-=.139*gauss(su/.294)*crown_weight
    color-=.154*gauss((v-2.13)/.53)*gauss((m-u)/.7)
    color*=.804+.128*np.clip((v-.53)/2.68,0,1)
    if not front:color*=.529+.069*gauss((v-3)/1.21)
    color*=1-.167*gauss((welt-12.02)/1.38)
    depth=7.08+loft*.6+2.71*gauss((5-v)/.7)+3.77*gauss(v/.53)
    if front:
        # Fold both front edges back toward the side seam. Constrain lining
        # depth at the turn: the lapel is bound with tape, not filled.
        edge=gauss(du/11.5)*(1-.88*gauss(dv/8))
        norm=unit(norm-(width*(.65*edge)[...,None]))
        depth*=1-.21*edge
        if s<0:depth+=2.36*gauss(du/11.71)*gauss((v-4)/.51)
        else:
            # The shorter hem dives into the side seam under the chest.
            turn=gauss(du/16)*gauss(dv/15.1)
            norm=unit(norm*(1-turn[...,None])+np.array([.91,.35,-.25])*turn[...,None])
            depth*=1-.39*turn
    if front and side<0:
        # Direct the lower facing straight back into the chest at the
        # lacing corner, rather than letting its thickness form a spur.
        turn=gauss(du/13.71)*gauss(dv/13.66)
        norm=unit(norm*(1-turn[...,None])+np.array([.014,1.,-.14])*turn[...,None])
        depth+=1.81*turn
    shell=p+norm*loft[...,None]
    # Roll the low corner in toward the body. The other side turns up
    # behind the opening to expose a sliver of the bound underside.
    if s<0:
        roll=gauss(dv/5.71)*gauss((shell[:,:,1]+3)/27.5)
        shell[:,:,0]+=1.14*roll
        shell[:,:,2]+=.97*roll
    elif not front:
        shell[:,:,2]-=2.43*gauss((u-2.06)/.763)*gauss(v/.84)
    if not front:
        # Turn the back-neck corners through a short radius; otherwise
        # they form sharp points in profile above the stand collar.
        turn=gauss(u/.66)*gauss((5-v)/.113)
        shell[:,:,2]-=1.35*turn
        shell[:,:,1]+=1.94*turn
    # Smooth only across the edge of the silhouette, preserving the
    # quilting and microfolds on the broad panels.
    fair=gauss((p[:,:,1]+1)/19.1)*gauss((v-1.21)/.96)
    if not front:fair+=.74*gauss(u/.72)*gauss((v-2.74)/2.1)
    if front and side>0:fair+=.54*gauss((v-1.11)/.86)
    if not front:fair+=.33*gauss((v-2.49)/1.52)*gauss((u-.7)/.67)
    for _ in range(5):
        mid=.5*(shell[2:,1:-1]+shell[:-2,1:-1])
        shell[1:-1,1:-1]+=np.clip(fair[1:-1,1:-1,None],0,.8)*(mid-shell[1:-1,1:-1])
    if not front and side>0:
        # Round the short edge into the hem by relaxing interior points only.
        strength=closure[1:-1,1:-1,None]
        for _ in range(7):
            mid=.25*(shell[2:,1:-1]+shell[:-2,1:-1]+shell[1:-1,2:]+shell[1:-1,:-2])
            shell[1:-1,1:-1]+=strength*(mid-shell[1:-1,1:-1])
    # No amount of local fill, dart shaping or smoothing should move the
    # common edge away from the position sewn into the sleeve.
    shell[2*count:,-1]=coords[2*count:,-1]
    return shell,np.maximum(.116,color),norm,depth,du,dv

sheets=[pattern(side,front) for side,front in ((-1,False),(1,False),(-1,True),(1,True))]
points,shade,normals,depths,distance_u,distance_v=zip(*sheets)
# Use one canonical position per shared edge, including halfway rounding
# cases in the interpolated side seam. The shell has only two armholes.
points[1][:,0]=points[0][:,0]
for i in range(2):
    points[i+2][:29,-1]=points[i][:29,-1]
    points[i+2][-1]=points[i][-1,14:]
facing(points,'shell',shade,normals,depths)

def hemline(index,offset,across):
    p=points[index]+.091*normals[index]
    steps=distance_u[index]
    if across:p=p.transpose(1,0,2);steps=distance_v[index].T
    pts=[]
    for row,d in zip(p,steps):
        j=np.searchsorted(d,offset)
        if j>=len(row):j=len(row)-1
        a=min(1.,(offset-d[j-1])/(d[j]-d[j-1]))
        pts.append(V(row[j]*a+row[j-1]*(1-a)))
    return pts

def needle(path,spacing=2.36):
    """Short machine stitches with the tips tucked into the cloth."""
    arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))]
    def sample(d):
        i=min(len(arc)-1,np.searchsorted(arc,d))
        return V(path[i-1]).lerp(V(path[i]),(d-arc[i-1])/max(1e-8,arc[i]-arc[i-1]))
    for i,d in enumerate(np.arange(.65,arc[-1]-1.7,spacing)):
        start=sample(d)
        end=sample(d+1.53+.093*sin(1.17*i))
        line('quilting',[start,end],.148,4,tint=.543+.103*sin(i*1.92))

for index,mesh in enumerate(points):
    offset=mesh+.032*normals[index]
    # Sew narrow thread into the pressed channels, leaving the welt clear.
    for r in (14,28,42,56):
        i=np.searchsorted(distance_u[index][r],11.5) if index>=2 else 0
        path=offset[r,i:]
        if len(path)>3:line('quilting',path,.162,5,tint=.52)
    for c in range(14,mesh.shape[1]-1,14):
        i=np.searchsorted(distance_v[index][:,c],10)
        path=offset[i:,c]
        if len(path)>2:line('quilting',path,.173,5,tint=.54)
    dart=[]
    for i,row in enumerate(offset[43:],43):
        column=len(row)-8-1.54*cos((i/14-5)*pi*.92)
        dart.append(V(row[int(column)]).lerp(V(row[int(column)+1]),column%1))
    line('quilting',dart,.178,6,tint=.619)
    for width in (1.54,11.61):
        seam=hemline(index,width/.914,True)
        strand=seam[(4 if width>4 else 1) if index>=2 else 0:]
        loft('quilting',[(*p,.22 if width<4 else .314) for p in strand],n=6,first=Z,tint=.825)
        if width>4:needle(hemline(index,9.92/.914,True)[4 if index>=2 else 0:])
        if index>=2:
            side=hemline(index,width,False)
            j=3 if width<4 else np.searchsorted(distance_v[index][:,0],11.69)
            loft('quilting',[(*p,.24 if width<4 else .327) for p in side[j:]],n=6,first=X,tint=.914)
            if width>4 and index==2:
                p=side[j]
                start=V(mesh[0,0])+.29*V(normals[index][0,0])
                line('quilting',[start,start.lerp(p,.42)+Y*1.38,p],.265,6,tint=.819,smooth=3)
            if width>4:needle(hemline(index,9.92,False)[j:])
line('quilting',points[0][6:-4,0]+normals[0][6:-4,0]*.031,.177,5,tint=.792)
for index in (0,1):
    # The topstitch line continues behind the neck and along each saddle.
    edge=points[index]+.2*normals[index]
    height=distance_v[index]
    back=[]
    for i in range(16):
        dist=height[-1,i]-height[:,i]
        j=np.searchsorted(dist[::-1],14.38)
        a=(14.38-dist[-j])/(dist[-j-1]-dist[-j])
        back.append(V(edge[-j,i]).lerp(V(edge[-j-1,i]),a))
    line('quilting',back,.373,6,tint=.871)
    line('quilting',edge[-1,14:],.236,6,tint=.971)

def eyelet(index,v):
    a=int(v*14)
    p=points[index]
    q=V(p[a,0]).lerp(V(p[a+1,0]),v*14-a)
    along=(V(p[a,1])-V(p[a,0])).normalized()
    up=(V(p[a+1,0])-V(p[a,0])).normalized()
    face=along.cross(up).normalized()
    if face.y<0:face.negate()
    x=up.cross(face).normalized()
    center=q+along*1.45+face*.21
    # A pressed opening surrounded by four little overcast stitches. The
    # lace emerges through the hole rather than resting above the edge.
    oval('quilting',center,(1.66,1.54,.23),(x,up,face),n=12,rings=4,tint=.179)
    for j in range(4):
        start=TAU*j/4
        line('quilting',[center+(x*cos(t)+up*sin(t))*1.51+face*.14
                         for t in np.linspace(start,start+1.38,5)],.194,5,tint=.76)
    return center-face*.447

left=eyelet(2,2.55)
right=eyelet(3,3.606)
f=(26.14-left.x)/(right.x-left.x)
knot=left.lerp(right,f)
knot.y=67.62
knot.z-=.173

def braid(path,radius,steps=3,tint=1.):
    # Slightly flattened tubular braid, compressed under the wraps.
    path=[V(p) for p in catmull(path,steps)]
    rows=[]
    for i,c in enumerate(path):
        a=(path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized()
        b,cross=normalize(a,Y)
        phase=i*.384
        row=[c+(b*cos(t)*.91+cross*sin(t))*radius*(1+.047*cos(t*4-phase)) for t in np.arange(10)*TAU/10]
        rows.append(row)
    across(rows,'drawcord',tint=tint)

def span(start,end,relief):
    for t in np.linspace(0,1,6):
        yield start.lerp(end,t)+Y*relief*sin(t*pi)-Z*.136*sin(t*pi)

# A single tensioned diagonal travels between the two welt attachments.
braid([*span(left,knot,1.21),*list(span(knot,right,1.56))[1:]],1.107)
for s in (-1,1):
    def pt(a,y,z):
        return knot+V((s*a,y,z))
    # Tilt both loops with gravity, leaving one a little wider and longer.
    drift=1.23*s
    bight=[pt(.73,.54,-.71),pt(4.47,2.2,-6.4),pt(7.78+drift,2.61,-14.69),
           pt(10.37+drift,3.96,-22.54),pt(9.78+drift,4.36,-27.91+s*.51),
           pt(5.71+drift,4.46,-29.88+s*.76),pt(3.17+drift,4.6,-28.31+s*.75),
           pt(1.72+drift,3.51,-20.51),pt(1.41,2.31,-8.71),pt(.61,1.1,.36)]
    braid(bight,1.17,tint=.971)
    lace=[pt(.61,-.63,-1.1),pt(2.86,-.83,-9.42),pt(4.37,-.32,-21.11),
          pt(5.18,.12,-37.8),pt(5.36+s*.34,-2.02,-60.66+s*.65)]
    braid(lace,1.027,4,.904)
    axis=(lace[-1]-lace[-2]).normalized()
    loft('cordTip',[(*(lace[-1]+axis*d),r) for d,r in
                    [(-1.21,1.05),(-.86,1.106),(4.07,1.029),(4.38,.906)]],n=10,first=Y)
    # Opposing ends wrap the core of the knot, crossing on the front.
    braid([pt(-1.47,.21,-.41),pt(-.48,.31,1.91),pt(1.41,1.78,2.35),
           pt(2.33,2.36,.36),pt(1.38,2.33,-1.84),pt(.54,1.13,-2.31)],1.09,4,.92)
braid([knot+V(p) for p in [(-1.47,.12,1.23),(-.98,2.41,2.19),
       (.11,3.41,.74),(.74,3.13,-1.59),(.41,1.21,-2.21)]],1.11,4)
