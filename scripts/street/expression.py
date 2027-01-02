"""Local sculpt in reference space, after registering the scan.
Keep eyelid openings, alar edges and the lip seam on the original loops.
"""
def shape_face():
    x,y,z=points.T
    d=abs(x)
    def bell(v):
        return np.exp(-v*v)
    def spot(mid,height,w,h):
        return bell((d-mid)/w)*bell((z-height)/h)
    front=fade((sy-67)/35)
    # The face narrows under the zygoma and has a separate angle at the
    # ramus. Keep the lateral canthus and the root of the ear stationary.
    side=fade((d-14)/12)*fade((sy-45)/31)
    cut=1.78*bell((z-615)/12)+.91*bell((z-632)/9)
    corner=.98*bell((z-598.5)/7.1)
    x+=np.sign(x)*side*(corner-cut)
    y+=front*(.59*spot(19,624,5.9,4.7)-1.02*spot(21,612,7.1,8.4))
    y+=.66*spot(16,598,6.1,6.3)*front
    # Carry the width of the chin pad lower before turning it under the jaw.
    x+=np.sign(x)*front*(.83*spot(9.8,588.3,6,4.94)+.53*spot(17.3,592,4.3,4.8))
    y+=front*(.82*spot(4.7,591,7,4.6)+.43*spot(12,587,7,3.6))
    z-=.55*front*spot(7,585.4,5.7,2.81)
    # Inner ends of the brows slope down to the bridge. Draw the upper lid
    # over the iris and raise the lower rim less at the two corners.
    orbit=fade((sy-102)/24)*bell((d-12.67)/6.31)**.6
    height=z-631.76
    z-=orbit*(.32*bell((height-2.16)/1.41)+.65*bell((height+1.57)/1.31))
    # Shorten the outer scleral wedge and soften the angular lower lid.
    outer=spot(18.57,631.91,2.86,3.3)*fade((sy-107)/15)
    x-=np.sign(x)*outer*.96
    z-=.24*outer
    z+=.61*spot(17.1,630.1,3,1.64)*fade((sy-108)/15)
    z-=.36*spot(8,632,2.96,2.11)*fade((sy-113)/15)
    y+=front*(.72*spot(7.7,637,6.16,2.77)+.38*spot(13.2,629.62,6.12,1.23))
    y+=front*(.42*spot(10.6,626.5,5.3,1.62)-.29*spot(5.9,629.2,2.32,3.26))
    y-=front*.36*spot(12.8,628.25,6.83,.76)
    # Smooth the transition from the dorsum to the tip. Pull back the
    # sharp point on the tip and give the wings a short alar groove.
    nasal=fade((sy-126)/14)
    y+=nasal*(1.28*spot(0,623.5,5.31,5.15)+.41*spot(0,616.83,3.97,2.04))
    y+=nasal*(-.37*spot(5.7,617.6,2.3,1.96)-.32*spot(8.53,617.31,1.62,2.74))
    z+=nasal*(-1.41*spot(0,617.96,5.91,4.86)-.52*spot(5.11,616.72,2.33,1.27))
    x+=np.sign(x)*nasal*(.34*spot(5.56,618,5.9,2.6)-.67*spot(7.28,615.1,3.4,2.19))
    # Philtral columns, bow, lower vermilion and mental crease.
    lip=fade((sy-126)/18)
    arch=.74*spot(3.08,607,2.12,2.58)-.27*spot(0,606.8,1.27,1.79)
    z+=lip*(arch+.19*spot(9.31,604,3.05,3.9)+.07*spot(3,604.1,2.32,1.71))
    y+=lip*(.53*spot(2.12,609,1.1,2.56)-.37*spot(0,609,1.54,2.12))
    y+=lip*(.61*spot(4.81,606,2.82,1.6)-.18*spot(1.17,606.34,1.98,2.02))
    y+=lip*(.55*spot(5.58,601.6,3.03,2.57)-.51*spot(2.4,597.87,5.12,1.46))
    y-=.43*lip*spot(10.35,604.22,1.75,1.31)
    y-=1.05*lip*spot(0,609.74,6.84,2.18)
    y-=.54*lip*spot(1.61,601.52,5.18,1.94)
    # Keep the angular silhouette of the jaw, but fair the cheek planes
    # and nasal tip across the existing quad rings on both sides.
    tip=spot(0,619.3,6.,4.8)*fade((y-46)/5)
    tip=np.maximum(tip,spot(7.34,618.48,3.5,3.6)*fade((y-39)/6))
    cheeks=fade((d-16)/7)*fade((sy-54)/28)*bell((z-609.)/15)
    blend=np.maximum(tip,cheeks)[:,None]
    for _ in range(9):
        avg=np.column_stack([np.bincount(src,weights=w[dst],minlength=len(points))/degree
                             for w in points.T])
        points[:]+=.63*blend*(avg-points)
shape_face()
