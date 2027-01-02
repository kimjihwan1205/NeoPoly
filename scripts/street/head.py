"""Street athlete. Surface constraints from the level 3-view portrait.
The face, ears, lids and neck remain a single connected mesh.
"""
palette.update({'skin':('503323',.562,0),'eye':('93827B',.32,0),
    'crop':('211916',.849,0),'beanie':('514437',.879,0),'wool':('564635',.85,0)})
treatment_overrides.update({'beanie':('wool',30.6),'wool':('wool',27.2),'crop':('hide',10),'skin':('complexion',22)})
start={k:len(part[0]) for k,part in parts.items()}
exec((root/'portrait'/'fit.py').read_text(),globals())
base=np.load(root/'portrait'/'male.npz')
rest=base['points'].astype(float)
faces=base['quads']
regions=base['regions']
controls=[
    # Calvarium under the knit hat, temporal planes, ears and brow
    (0,35,110,0,4.5,675),(0,-56,17,0,-28.6,640),
    (67,42,68,21.5,5,658),(81,32,27,28.1,3,643),
    (75,46,2,28.2,5,632),(70,80,22,26.2,21,640),
    (0,125,70,0,35.2,658),(0,135,53,0,39.5,652),
    (0,142,29,0,44.6,644.8),(0,144,14,0,46.1,638.3),
    (30,140,18,13,44.5,639),(50,127,18,21.5,37.6,639),
    (60,108,8,25,30,635),(40,122,53,15,33,652),
    (72,50,-14,28,6,627),(86,43,3,31.6,1.6,632),
    (91,23,-12,32,-6.3,626.6),(83,34,-38,30,-2.6,616),
    (76,45,-48,27.5,2.9,612.5),
    # Eyes, zygoma and canthi
    (23,130,-2,6.94,40.6,630.85),(33,133.7,0,12.71,40.71,632.45),
    (45,126,-2,18.6,37,631.92),(33,133.4,3.35,12.7,40.62,633.94),
    (33,132.8,-5.7,12.66,40.4,630.18),(42,130,3,17.3,38.76,633.57),
    (23,132,4,7,41.1,633.27),(25,131,-5,8.27,40.5,630.4),
    (31,131,-14,12.5,39.4,626.81),(48,125,-12,20.6,36.6,627.89),
    (32,134,-37,13.55,40.33,617.86),(56,118,-30,24.16,32,620.18),
    (68,98,-23,27.5,25,622.24),(60,99,-55,25.54,23.47,610.67),
    # The nasal root and outside of the alae set different widths.
    (0,141,6,0,44.63,634.7),(0,140.61,0,0,44.32,631.85),
    (0,152,-14,0,46.14,625.93),(0,164.2,-34.57,0,53.33,617.16),
    (0,162,-41,0,52.36,614.8),(0,152,-46,0,47.82,612.6),
    (10,151,-24,4.7,46.71,621.38),(11,152,-43,5.04,49.6,615.2),
    (17,144,-38,8.22,45.83,617),(21,137,-28,9.39,42,621),
    # Vermilion, premaxilla and chin
    (0,150,-52,0,48.15,610.54),(0,155,-66,0,50,606),
    (0,150,-72,0,47.81,603.69),(0,153.2,-78,0,49.14,600.86),
    (0,145.5,-89,0,46,596.67),(10,153,-66,3.76,49.55,606.22),
    (10,148,-72,3.9,47.6,603.8),(17,147,-71,6.75,46.85,603.78),
    (27,141,-71,10.46,43.54,603.81),(45,124,-66,18.72,33.03,605.77),
    (0,145.6,-98,0,46.63,591.77),(0,140,-111,0,45.42,586.44),
    (0,118,-118,0,37.32,584.1),(28,136,-100,11.42,40,590.76),
    (40,125,-89,17.77,35.88,595.17),(54,99,-89,23.51,22,597.9),
    (59,65,-78,24.74,9,602.16),(64,69,-48,26,11,612),
    # Nape and contact with the high crew neck
    (56,29,-93,22.8,.17,593.87),(58,23,-120,23.4,-1,584),
    (0,88,-130,0,22.67,580),(0,-22,-119,0,-23.7,585),
    (0,76,-149,0,20,570),(89,20,-147,22,-3,570),(0,-43,-145,0,-21,571),
    (0,-26,-57,0,-25,610)
]
fit=warp(controls)
points=fit(rest)
sx,sy,sz=rest.T
# Maintain width at the masseters. Bring the small hollow below the
# zygomatic arch forward without widening the front edge of the chin.
points[:,1]+=1.74*np.exp(-((abs(sx)-48)/18)**2-((sz+60)/20)**2)*fade((sy-93)/18)
points[:,0]*=1+.039*np.exp(-((sz+61)/25)**2)*fade((abs(sx)-29)/24)*fade((sy-48)/18)
points[:,0]*=1+.087*np.exp(-((sz+37)/10)**2-(sx/21)**4)*fade((sy-128)/13)
points[:,1]+=.86*np.exp(-((sz+39)/7)**2-((abs(sx)-13)/5)**2)*fade((sy-134)/14)
points[:,2]-=.33*np.exp(-((sz-4)/6)**2-((abs(sx)-33)/12)**4)*fade((sy-116)/12)
# Remove the corner in the neck silhouette below the occipital bone.
blend=fade((-sz-87)/39)*fade((110-sy)/29)
dist=np.hypot(points[:,0],points[:,1]+.42)
points[:,:2]+=(points[:,:2]+[0,.42])*(blend*(23.34/np.maximum(dist,1)-1))[:,None]
points[:,0]*=1-.048*fade((abs(sx)-34)/20)*np.exp(-((sz+78)/20)**2)
# Relax the cheeks and jaw on their own quad lattice, keeping the lip,
# ear and orbital folds outside the smoothing mask.
edges=faces.astype(int)
src=edges.ravel()
dst=np.roll(edges,1,axis=1).ravel()
weight=fade((abs(sx)-23)/16)*fade((sy-48)/32)*fade((-sz-14)/22)*fade((sz+119)/17)
degree=np.maximum(1,np.bincount(src,minlength=len(points)))
for _ in range(14):
    average=np.column_stack([np.bincount(src,w[dst],minlength=len(points))/degree for w in points.T])
    points+=(average-points)*(.71*weight[:,None])
# Round the tip above the columella.
points[:,1]+=1.21*np.exp(-((sz+29)/6)**2-(sx/8)**2)*fade((sy-143)/8)
points[:,1]-=.55*np.exp(-((sz+34)/4)**2-(sx/6)**2)*fade((sy-143)/8)
points[:,2]+=.32*np.exp(-((sz+71)/5.1)**2-((abs(sx)-26)/8)**2)*fade((sy-128)/10)
points[:,1]+=.94*np.exp(-((sz+40)/5)**2-(sx/7)**2)*fade((sy-146)/8)
points[:,0]*=1+.052*fade((sy-138)/12)*np.exp(-((sz+37)/9)**2-(sx/15)**4)
points[:,2]+=.56*fade((sy-137)/14)*np.exp(-((sz+73)/5.6)**2-((abs(sx)-21)/7)**2)
exec((model_dir/'expression.py').read_text(),globals())
x,y,z=points.T
d=abs(x)
mask=fade((y-24)/11)*fade((652-z)/4)*fade((z-584)/7)*fade((28-d)/4)
mask*=fade((((d-12.76)/6)**2+((z-632.04)/2.38)**2-.92)/.52)
col=complexion(points,(385,681.25*6.12),6.12,'street',[67,46,35],12.75,632,603.74,(10,7,11,5),mask)
# The neutral pigment continues around the jaw. Limit the baked frontal
# lighting in the three-view portrait, especially under the brim.
base_color=np.array([76.,55.,44.])
col=base_color+(col-[67.,46.,35.])*.29
def glaze(color,alpha):
    col[:]+=(np.array(color)-col)*np.clip(alpha,0,1)[:,None]
glaze([28,18,16],fade((sy-96)/26)*fade((sz+26)/6)*np.exp(-((d-13.3)/8.51)**4-((z-632.61)/4.23)**2)*.51)
glaze([34,21,18],.80*fade((sy-114)/16)*np.exp(-((z-637.22-1.54*np.sin((d-5)*.163))/1.36)**2-((d-13.4)/8.76)**6))
glaze([26,12,10],.69*fade((sy-130)/12)*np.exp(-((d-5.42)/1.96)**2-((z-615.9)/1.15)**2))
glaze([48,27,21],.66*fade((abs(sx)-64)/10)*np.exp(-((sy-41)/14)**2-((sz+18)/19)**2))
glaze([32,22,20], .16*fade((sy-90)/36)*fade((618-z)/8)*fade((d-8)/8))
glaze([21,14,13],fade((132-sy)/5)*fade((26-abs(sx))/5)*fade((11-abs(sz+72))/4)*fade((sy-82)/40))
lip=fade((y-42)/3)*fade((11.8-d)/3.2)*fade((5.19-.033*d**2-abs(z-603.81))/1.43)
glaze([72,45,35],.8*lip)
glaze([43,29,22],.38*fade((596-z)/9)*fade((40-y)/14)*fade((y+11)/27))
glaze([46,25,22],.72*fade((sy-134)/9)*np.exp(-((sz+71.37)/1.44)**2-(abs(sx)/26)**8))
temple=fade((sy-92)/25)
glaze([60,41,33],.29*temple*fade((617-z)/9)*fade((d-10)/7))
glaze([39,25,20],.12*temple*np.exp(-((d-13.3)/7.61)**4-((z-628.52)/2.93)**2))
glaze([90,62,50],.49*temple*np.exp(-((d-16.75)/6.04)**2-((z-623.14)/3.71)**2))
glaze([25,17,13],.73*temple*np.exp(-((d-12.41)/7.68)**4-((z-637.46+.18*(12.-d))/1.12)**2))
glaze([98,66,53],.32*fade((sy-130)/19)*np.exp(-(d/3.74)**2-((z-620)/7.)**2))
lip=fade((sy-129)/10)*fade((11.78-d)/2.53)
philtrum=1.15*np.exp(-((d-3.73)/2.28)**2)
glaze([80,50,46],.97*lip*fade((608.22+philtrum-.034*d*d-z)/1.06)*fade((z-603.35)/1.5))
glaze([91,62,56],.86*lip*fade((z-597.7-.041*d*d)/1.78)*fade((603.99-z)/1.02))
glaze([35,20,18],.78*lip*np.exp(-((z-603.68-.0041*d*d)/.41)**2))
pigment('skin',points,faces,col)
skin_plane,skull_back=surface_sampler(points,faces)
exec((root/'portrait'/'eyes.py').read_text(),globals())
eyes((32.69,120.16,-2.35),(68,47,32),(122,110,99),1.064,.83)
# The portrait fit compresses the cornea along the vertical axis.
# Recover a circular iris without moving the lid boundaries.
for name in ('eye','glint'):
    coords=parts[name][0]
    for i,(u,v,h) in enumerate(coords):
        scale=1+.115*np.exp(-((h-631.8)/3.28)**4)
        # The outside edge of the socket recedes rapidly at the temple.
        # Let the sclera follow it underneath both lid margins.
        depth=.098*max(0,abs(u)-14)**2
        coords[i]=(u,v-depth+(.15 if name=='glint' else 0),631.8+(h-631.8)*scale)
exec((root/'portrait'/'lashes.py').read_text(),globals())
eye_detail(street=True)
def g(t):return exp(-t*t)
exec((model_dir/'cap.py').read_text(),globals())
for name,part in parts.items():
    coords=part[0]
    for i in range(start.get(name,0),len(coords)):
        x,y,z=coords[i]
        f=max(0,min(1,(z-558)/40))
        radius=math.hypot(x,y+.42)
        limit=24.31+max(0,z-580)**2*1.67
        if radius>limit and z<583:
            x*=limit/radius
            y=(y+.42)*limit/radius-.42
        coords[i]=(x-3.5*f,y,z)
