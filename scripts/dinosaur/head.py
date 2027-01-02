"""Recessed eyes and leatherwork fitted to the fused skull."""
exec((model_dir/'tools.py').read_text())
palette.update({'amber':('915C2A',.219,.021),
                'band':('847554',.59,.034)})
treatment_overrides.update({'band':('hide',49)})
face=BVHTree.FromPolygons(parts['scales'][0],parts['scales'][1])

def cheek(s,u,v,offset=0):
    p=face.ray_cast((s*43,u,v),-s*X,43)[0]
    return p+s*offset*X

def eye(s):
    # Radial rings keep the catchlight, pupil and iris on one convex lens.
    # The sclera darkens to the canthi and the skin laps over the lens.
    def aperture(a):
        c,h=cos(a),sin(a)
        return 4.13*c,2.34*h*(1-.34*c*c)-.89*c+.036*h*h
    def lens(x,z):
        depth=22.34+.18*x-.138*(x*x+z*z)
        return V((s*depth,144+x,485+z))
    angles=[TAU*i/48 for i in range(48)]
    colors=[]
    rows=[]
    for r,tint in ((.05,.027),(1.14,.027),(1.66,.04),(1.78,.43),(1.94,.82),
                   (2.38,.71),(2.65,.24),(2.91,.087),(3.65,.068),(4.71,.035)):
        row=[]
        for a in angles:
            row.append(lens(-.69+r*cos(a),-.09+r*sin(a)))
            k=tint*(.75+.46*sin(a)+.097*cos(17*a)+.071*sin(11*a))
            colors.append((k,k,k*1.27))
        rows.append(row)
    offset=len(parts['amber'][0])
    # The annulus is wound outward in both hemispheres for single-sided glTF.
    if s>0:
        rows.reverse()
        colors=[c for i in reversed(range(len(rows))) for c in colors[i*48:i*48+48]]
    across(rows,'amber',Y,cap_start=s<0,cap_end=s>0)
    parts['amber'][3][offset:]=colors
    oval('glint',lens(-1.26,-1.13),(.25,.44,.39),n=12,rings=7)
    oval('glint',lens(.29,-1.54),(.13,.16,.16),n=8,rings=5,tint=.46)
    rows=[]; colors=[]
    for t in (0,.043,.1,.19,.31,.43,.6,.76,.9,1):
        row=[]
        for a in angles:
            x,z=aperture(a)
            point=lens(x,z)
            u=point.y+5.1*t*cos(a)
            v=point.z+4.96*t*sin(a)
            skin=cheek(s,u,v)
            edge=max(abs(point.x)+.08,abs(cheek(s,point.y,point.z).x)+.21)
            blend=ramp(t)
            raised=(.85-.22*sin(a))*g(t-.23,.21)-.19*g(t-.53,.098)
            row.append((s*(edge*(1-blend)+blend*abs(skin.x)+raised-.56*t**4),u,v))
            colors.append(.065+.48*ramp(t/.42)-.091*g(t-.56,.18)+.085*sin(a)*t)
        rows.append(row)
    if s>0:
        rows.reverse()
        colors=[c for i in reversed(range(len(rows))) for c in colors[i*48:i*48+48]]
    offset=len(parts['scales'][0])
    across(rows,'scales',Y,cap_start=False,cap_end=False)
    parts['scales'][3][offset:]=colors

for s in (-1,1):eye(s)
exec((model_dir/'headstall.py').read_text())
