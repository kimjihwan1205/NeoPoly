"""Small construction aids shared only by the caravan costume parts."""
def g(x,w):
    return exp(-(x/w)**2)

def ramp(t):
    t=max(0,min(1,t))
    return t*t*(3-2*t)

def tube(mat,pts,r,n=8,tint=1,first=Z,smooth=1):
    # Parallel transport avoids frame flips on the hanging reins.
    if isinstance(r,(int,float)):r=[r]*len(pts)
    data=catmull([(*p,d) for p,d in zip(pts,r)],smooth)
    path=[V(p[:3]) for p in data]
    a=V(first)
    rows=[]
    for j,p in enumerate(path):
        tangent=(path[min(len(path)-1,j+1)]-path[max(0,j-1)]).normalized()
        if abs(tangent.dot(a))>.98:a=X if abs(tangent.x)<.98 else Y
        a,b=normalize(tangent,a)
        rows.append([p+data[j][3]*(a*cos(TAU*i/n)+b*sin(TAU*i/n)) for i in range(n)])
    across(rows,mat,(path[-1]-path[0]).normalized(),tint)

def strip(mat,points,width,depth,normal,tint=1):
    """Stitched or bound lengths with a rectangular section and softened edges."""
    rows=[]
    for i,p in enumerate(points):
        p=V(p)
        tangent=(V(points[min(i+1,len(points)-1)])-V(points[max(0,i-1)])).normalized()
        guide=normal(p) if callable(normal) else normal
        a,b=normalize(tangent,V(guide).normalized())
        rows.append([p+a*(r*depth)+b*(s*width) for r,s in (
            (-.91,-.92),(-.48,-1),(.44,-1),(.94,-.91),(1,0),
            (.94,.91),(.44,1),(-.48,1),(-.91,.92),(-1,0))])
    across(rows,mat,(V(points[-1])-V(points[0])).normalized(),tint)

def torus(mat,c,a,b,r,n=26,tint=1):
    tube(mat,[V(c)+a*cos(i*TAU/n)+b*sin(i*TAU/n) for i in range(n+1)],r,8,tint,a.normalized())

def shell(mat,rows,direction,depth,tint=1):
    n=len(rows[0]);m=len(rows)
    pts=[V(p) for row in rows for p in row]
    count=len(pts)
    pts+=[p-V(direction(p) if callable(direction) else direction).normalized()*depth for p in pts]
    faces=[]
    for j in range(m-1):
        for i in range(n-1):
            k=j*n+i
            faces.extend([(k,k+1,k+1+n,k+n),(k+n+count,k+n+1+count,k+1+count,k+count)])
    rim=list(range(n))+[i*n+n-1 for i in range(1,m)]+list(range(count-2,count-n-1,-1))+[i*n for i in range(m-2,0,-1)]
    for i,j in zip(rim,rim[1:]+rim[:1]):faces.append((i,i+count,j+count,j))
    patch(mat,pts,faces,Y,tint)
