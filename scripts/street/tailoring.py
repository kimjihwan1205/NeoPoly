"""Shared pattern geometry for the cropped jacket and each set-in sleeve.
World X goes from the long side of the hem to the short one. One unit is
one pixel in the standing turnaround. Pattern dimensions below are seam
lines, measured before adding the rise of the down-filled chambers.
"""
def gauss(x):
    return np.exp(-(x*x))

def curve(ctrl,parameter):
    """Cubic interpolation along an ordered set of sewn pattern landmarks."""
    data=np.asarray(ctrl,float)
    upper=len(data)-1
    t=np.clip(np.asarray(parameter),0,upper)
    k=np.minimum(t.astype(int),upper-1)
    u=t-k
    for _ in range(data.ndim-1):
        u=u[...,None]
    a,b,c,d=(data[np.clip(k+delta,0,upper)] for delta in (-1,0,1,2))
    a=np.where((k==0).reshape(k.shape+(1,)*(data.ndim-1)),2*b-c,a)
    d=np.where((k==upper-1).reshape(k.shape+(1,)*(data.ndim-1)),2*c-b,d)
    return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))

def unit(v):
    return v/np.maximum(1e-9,np.linalg.norm(v,axis=-1,keepdims=True))

def scye(side,angle):
    # The opening slopes down from the acromion to the axillary crease.
    # Position and slope at the front and rear balance the sleeve's pitch.
    c=np.cos(angle);s=np.sin(angle)
    x=105.4+21.55*c-1.1*s*s
    y=-4.5+35.9*s-1.8*c
    z=495.1+21.1*c+1.64*s+1.51*s*s+side*.65
    return np.stack([side*x,y,z],-1)

def facing(rows,material,colors,normals,depth,fade=.62):
    """Stitch adjoining panels into one shell with continuous normals.
    The inner lining returns all the way around the neck, both armholes,
    opening and hem. The inward surface is deliberately less quilted.
    """
    positions=[];faces=[];shades=[];mapping={};dirs=[];dist=[];boundary={}
    for sheet,tint,norm,size in zip(rows,colors,normals,depth):
        h,w=sheet.shape[:2]
        grid=np.empty((h,w),int)
        for r in range(h):
            for c in range(w):
                point=sheet[r,c]
                key=tuple(np.round(point,4)) if r in (0,h-1) or c in (0,w-1) else None
                if key and key in mapping:
                    i=mapping[key]
                    dirs[i]+=norm[r,c]
                else:
                    i=len(positions)
                    positions.append(point)
                    shades.append(float(tint[r,c]))
                    dirs.append(norm[r,c].copy())
                    dist.append(float(size[r,c]))
                    if key:mapping[key]=i
                grid[r,c]=i
        for r in range(h-1):
            for c in range(w-1):
                faces.append([grid[r,c],grid[r,c+1],grid[r+1,c+1],grid[r+1,c]])
        for path in (grid[0],grid[-1],grid[:,0],grid[:,-1]):
            for a,b in zip(path[:-1],path[1:]):
                edge=tuple(sorted((a,b)))
                if edge in boundary:del boundary[edge]
                else:boundary[edge]=(a,b)
    n=len(positions)
    coords=np.array(positions)
    axis=unit(np.array(dirs))
    inner=coords-axis*np.array(dist)[:,None]
    faces+=[[i+n for i in reversed(face)] for face in faces]
    positions+=list(inner)
    shades+=[v*fade for v in shades]
    # Two intermediate loops round the lining turn without inflating the hem.
    mids={}
    for a,b in boundary.values():
        for i in (a,b):
            if i not in mids:
                mids[i]=len(positions)
                positions.extend((coords[i]-.91*axis[i],inner[i]+axis[i]*.93))
                shades.extend((shades[i]*.92,shades[i]*.76))
        a1,b1=mids[a],mids[b]
        faces.extend(([a,b,b1,a1],[a1,b1,b1+1,a1+1],[a1+1,b1+1,b+n,a+n]))
    patch(material,positions,faces)
    parts[material][3][-len(shades):]=shades
