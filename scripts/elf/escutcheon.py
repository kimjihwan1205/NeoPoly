"""Raised silver panel on the bow side of the cuirass.

Runs in the namespace of torso.py. Pattern space uses distances around the
rib cage and heights above the sole, in the units of the turnaround.
"""

def breastplate():
    # Three eased tips and almost straight sides. Compensate the foreshortening
    # of the long edge as it goes around the ribs, keeping the point on the belt.
    corners=[
        (1.86,524.78),(2.63,526.65),(4.93,528.39),(10.6,531.94),
        (18.5,536.71),(26.37,541.31),(34.3,545.65),(42.63,549.51),
        (49.67,552.38),(52.44,552.84),(54.28,551.39),(54.84,548.62),
        (54.57,542.73),(54.01,535.38),(53.91,526.16),(54.26,517.92),
        (55.23,510.52),(55.61,506.57),(55.03,504.08),(53.28,502.93),
        (50.31,503.14),(42.54,505.05),(34.31,507.81),(26.1,511.13),
        (18.12,514.78),(10.2,518.89),(4.61,521.97),(2.65,523.34)]
    outline=catmull(corners[-1:]+corners+corners[:2],4)[4:-5]

    def plate(u,z,h=0):
        # Roll the middle of the outer edge around the armour. This also
        # keeps the distal edge straight in the three-quarter view.
        sweep=(3.08*g(z-526.15,15.37)-1.05)*ease((u-25)/28)
        a=(u+sweep)/60.
        # Span the recessed stitching of the leather with a continuous
        # forged surface. A shallow crown rises between the three fasteners.
        crown=1.38*g(u-28.43,19.12)*g(z-525.49,16.36)
        saddle=1.21*g(u-38,12.3)*g(z-546.5,7.12)
        hammer=.048*sin(u*.5+z*.18)*sin(.54*z-.12*u)+.022*sin(1.1*u-.82*z)
        return form(a,z,5.47+crown+saddle+hammer+h,False)

    # Turn the outer sheet over a narrow darker return. Every perimeter row
    # shares the same vertices all the way round, including the three tips.
    centre=(31.53,526.7)
    def inset(pt,d):
        dx,dz=centre[0]-pt[0],centre[1]-pt[1]
        frac=d/math.hypot(dx,dz)
        return pt[0]+dx*frac,pt[1]+dz*frac

    rows=[];tones=[]
    def ring(frac,offset,height,tint):
        row=[]
        for u,z in outline:
            x,y=inset((u,z),offset)
            x=centre[0]+(x-centre[0])*frac
            y=centre[1]+(y-centre[1])*frac
            row.append(plate(x,y,height))
            shade=tint*(.942+.046*sin(x*.91)*cos(y*.57)+.032*cos(x*.83-y*.67))
            tones.append((shade,shade*.979,shade*.962))
        rows.append(row)

    for t in np.linspace(.03,1,21):
        ring(t,2.11,0,.908)
    for d,h,c in [(1.71,-.05,.856),(1.54,-.184,.612),(1.38,-.12,.708),
                  (1.18,.161,.968),(.84,.475,1.102),(.56,.51,1.186),
                  (.21,.342,1.041),(.034,.082,.91),(0,-.49,.663),
                  (.062,-1.43,.476),(.38,-1.84,.449),(.86,-1.96,.536)]:
        ring(1,d,h,c)
    for t in np.linspace(1,.03,9):
        ring(t,1.34,-2.01,.52)
    across(rows,'gorget',Z)
    parts['gorget'][3][-len(tones):]=tones

    # A pressed border and its patinated inner groove surround the blank.
    def border(distance,h):
        return [plate(*inset(pt,distance),h) for pt in outline]
    across([border(1.42,-.05),border(1.58,-.097),border(1.72,.004)],
           'engraving',Z,.716,cap_start=False,cap_end=False)

    def stud(u,z,r):
        p=plate(u,z,.036)
        du=plate(u+.07,z)-plate(u,z)
        dv=plate(u,z+.07)-plate(u,z)
        n=dv.cross(du).normalized()
        a,b=normalize(n,Z)
        axes=(a,b,n)
        oval('engraving',p,(1.24*r,1.24*r,.31*r),axes,12,5,tint=.613)
        oval('gilt',p+n*.15*r,(r,r,.69*r),axes,12,7,tint=1.046)
        oval('relief',p+n*.65*r,(.562*r,.562*r,.304*r),axes,10,5,tint=.951)
    for pin in [(5.91,524.86,1.08),(50.49,549.24,1.12),(51.06,506.38,1.15)]:
        stud(*pin)

    def chased(u,z,h):
        # Taper the relief in the narrow part so no leaf crosses the rim.
        t=ease((u-8)/33)
        return plate(3.7+.877*u,525.6+(z-525.6)*(.574+.39*t),h)

    def strip(material,rows,light):
        n=len(rows[0])
        fs=[(k,k+1,k+n+1,k+n) for k in range((len(rows)-1)*n) if (k+1)%n]
        patch(material,[p for row in rows for p in row],fs,Z,light)

    # Burnish one edge of each stem, recess the opposite edge. A narrow
    # concave valley left between the polished facets catches the light.
    def chase(path):
        path=catmull(path,5)
        ridge=[];groove=[]
        for i,(x,y,r) in enumerate(path):
            a,b=path[max(0,i-1)],path[min(i+1,len(path)-1)]
            u,v=a[1]-b[1],b[0]-a[0]
            w=max(.01,math.hypot(u,v))
            def point(t,h):
                return chased(x+r*t*u/w,y+r*t*v/w,.061+r*h)
            groove.append([point(t,.038) for t in (-1.19,0,1.15)])
            ridge.append([point(t,h) for t,h in [(-.86,0),(-.42,.61),(-.13,.83),
                                                  (.19,.812),(.51,.63),(.89,0)]])
        strip('engraving',groove,.552)
        strip('relief',ridge,1.064)

    # Main diagonal vein and the two sprays curling back from the bottom
    # corner. Widths are given at each bend, including the tapered ends.
    chase([(49.39,508.15,.29),(47.53,511.87,1.04),(42.51,517.43,.85),
           (34.45,522.09,.72),(25.78,525.18,.54),(17.39,527.37,.41),(11.34,529.6,.09)])
    chase([(42.56,517.39,.37),(36.42,523.36,.67),(31.41,527.39,.59),
           (28.29,532.28,.58),(28.96,535.64,.47),(35.55,541.99,.071)])
    chase([(34.47,522.09,.32),(27.38,523.12,.58),(21.2,523.33,.46),
           (16.49,522.68,.33),(11.31,520.92,.067)])
    chase([(46.87,512.03,.26),(43.18,515.52,.55),(37.29,517.31,.43),
           (30.71,517.14,.28),(23.32,515.27,.051)])
    chase([(47.61,511.58,.42),(46.69,517.62,.54),(47.39,521.58,.46),
           (49.67,524.79,.32),(54.82,528.21,.071)])
    chase([(43.51,516.42,.37),(41.09,522.01,.51),(40.68,526.82,.44),
           (41.88,534.35,.067)])
    chase([(30.49,523.36,.27),(25.06,527.13,.43),(22.66,531.14,.34),(22.9,536.12,.051)])
    chase([(47.33,511.51,.29),(44.62,512.26,.42),(41.33,511.97,.28),(38.96,510.67,.126)])
    chase([(34.27,539.07,.23),(39.32,540.37,.38),(44.59,539.84,.294),(49.47,536.35,.052)])

    def lobe(base,tip,bow,width,lobes=1):
        x,y=base
        dx,dy=tip[0]-x,tip[1]-y
        length=math.hypot(dx,dy)
        ux,uy=-dy/length,dx/length
        rows=[];edges=[[],[]]
        # The raised spines are folded into the sheet rather than
        # attached as flat silhouettes. Notches separate paired lobes.
        for i in range(19):
            t=i/18
            arch=sin(pi*t)
            mid=bow*arch
            r=width*(.019+arch**.76)*(.686+.618*t)
            row=[]
            for k in (-1,-.91,-.69,-.32,-.083,0,.12,.36,.75,.91,1):
                notch=sum(g(t-j/lobes+.048*k,.048) for j in range(1,lobes))
                side=k*r*(1-.34*notch)
                rake=(.21+notch*.23)*abs(k)*arch*width
                depth=(1-abs(k)**1.57)*(.381+.12*k)+.167*g(k,.21)
                depth-=.093*g(abs(k)-.29,.13)
                p=chased(x+t*dx+(mid+side)*ux+rake*dx/length,
                        y+t*dy+(mid+side)*uy+rake*dy/length,.045+r*depth)
                row.append(p)
            rows.append(row)
            edges[0].append(row[0]);edges[1].append(row[-1])
        strip('relief',rows,.981)
        for edge in edges:
            line('engraving',edge,[.066+.104*sin(i*pi/18) for i in range(19)],5,.729)

    lobe((17.92,527.24),(9.19,532.69),1.15,2.31,2)
    lobe((22.83,523.32),(11.27,520.85),-.39,1.39)
    lobe((22.93,530.21),(23.18,538.67),.871,1.92,2)
    lobe((28.83,535.46),(36.44,541.45),.42,2.17,2)
    lobe((40.68,525.32),(42.59,536.86),.58,2.25,3)
    lobe((47.43,521.24),(55.14,528.51),1.16,2.26,2)
    lobe((46.81,516.29),(51.01,519.89),.332,1.16)
    lobe((36.39,517.14),(22.17,515.24),.951,2.16,2)
    lobe((44.58,512.21),(38.43,510.69),-.283,1.04)
    lobe((41.53,540.32),(47.06,541.69),-.438,.94)
    lobe((43.46,540.06),(49.71,536.18),.537,1.09)

breastplate()


def scroll(path,scale):
    """Low-relief leather tooling used on the uncovered half of the jerkin."""
    curve=catmull(path,5)
    size=[scale*(.12+.93*sin(pi*i/(len(curve)-1))**.51) for i in range(len(curve))]
    line('welt',[armor(u,v,.096) for u,v in curve],size,6,.58)
    line('tooling',[armor(u,v,.14+width*.51) for width,(u,v) in zip(size,curve)],
         [.54*k for k in size],6,.96)

def leaf(a,b,w):
    dx,dy=b[0]-a[0],b[1]-a[1]
    norm=math.hypot(dx*46,dy)
    rows=[]
    for i in range(10):
        t=i/9
        row=[]
        width=(.031+sin(pi*t)**.77)*w*(1.23-.64*t)
        for k in (-1,-.41,0,.44,1):
            side=width*(k-.39*sin(t*pi))
            u=a[0]+t*dx-side*dy/norm/46
            v=a[1]+t*dy+side*dx*46/norm
            row.append(armor(u,v,((1-abs(k))*.59*width+.067)*.51))
        rows.append(row)
    patch('tooling',[p for row in rows for p in row],
          [(i,i+1,i+6,i+5) for i in range(45) if i%5<4],Z,.83)
    line('welt',[r[2] for r in rows],.083,4,.7)
    for edge in (0,4):
        line('welt',[r[edge] for r in rows],.109,4,.71)
