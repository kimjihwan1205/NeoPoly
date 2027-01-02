"""Elf portrait. The fitting constraints pair scan coordinates in mm with
locations measured across the three views in portrait/refs/elf.png.
"""
start={k:len(v[0]) for k,v in parts.items()}
exec((root/'portrait'/'fit.py').read_text(),globals())
base=np.load(root/'portrait'/'female.npz')
rest=base['points'].astype(float)
faces=base['quads']
controls=[
    # Vault and the planes of the forehead
    (0,48,107.3,0,1,696.4),(0,-46,15,0,-32,660),
    (60,0,66,20,-15,680),(76,45,25,24.5,-1,664.5),
    (76,47,2,24.7,.3,654),(70,80,22,23.3,15,663),
    (0,119,78,0,33,683),(0,137,53,0,38.7,674),
    (0,142,29,0,40.5,665.5),(0,142,15,0,40.6,660),
    (30,136,18,12.3,39.6,661),(50,127,18,19.1,34,661),
    (60,111,8,21.8,28,657),(40,123,53,15,33.2,674),
    # Inner/outer canthi, upper and lower orbits
    (21,130,-2,6.8,36.4,652.6),(33,133.5,0,12.4,37.2,653.6),
    (45,125,-2,18.2,32.7,653.7),(33,132.7,5.5,12.4,36.9,655.95),
    (33,133,-4.6,12.4,37,651.7),(42,129,4,16.7,34.5,655.9),
    (23,131,4,7.63,36.4,654.94),(25,133,-5,8.66,36.55,651.48),
    (31,133,-14,11.8,36.4,648.3),(48,126,-12,18.4,33.2,649),
    # Bridge, nasal spine, anterior tip, alae
    (0,141.6,7,0,39.5,656.6),(0,144.4,0,0,39.24,653.6),
    (0,156.3,-14,0,42.7,647.52),(0,167.4,-29,0,47.67,641),
    (0,165,-36.5,0,46.55,638.67),(0,155,-44,0,42,637.2),
    (9,155,-24,3.21,43.46,643),(10,154,-40,3.44,42.68,638.8),
    (17,145,-37,6.1,39.9,640.2),(20,140,-24,7.11,38,644.25),
    # Cheek, philtrum, mouth corners and chin
    (34,138,-37,12.4,36.25,640.25),(56,121,-30,20.8,29,642.9),
    (68,98,-23,23.71,21.56,645.67),(60,99,-55,21.62,21.15,633),
    (0,154,-52,0,41.82,634.23),(0,157.3,-60,0,43.6,631.34),
    (0,151.5,-67,0,40.8,629.07),(0,155,-74,0,42.1,627.01),
    (0,147,-82,0,40.52,624.64),(9,155,-60,2.79,43.06,631.7),
    (10,150,-67,3.01,40.63,629.16),(17,147,-67,5.2,39.85,628.91),
    (26,142,-67,8.15,38,628.42),(45,125,-66,15.6,30.9,629.46),
    (0,144.8,-92,0,39.45,621.5),(0,143,-102,0,39.4,617.7),
    (0,131.4,-112,0,36.2,613.66),(0,110,-115,0,29.4,612.9),
    (28,129,-96,10.48,33.58,618.42),(40,122,-84,14.76,31.18,622.7),
    (53,99,-83,18.63,21,623.4),(54,65,-73,19.2,7.9,626.7),
    (64,69,-48,22.4,10,635),(65,53,-1,22.8,7,653),
    # Ear roots and the neck inside the high collar
    (67,51,-25,22.45,6,644.5),(77,49,-51,22.5,5.5,633.6),
    (86,35,0,27.42,-1,657),(87,29,-23,26.41,-2.5,646.31),
    (49,30,-89,16.4,-2,622.5),(50,27,-117,16.73,-2,611.9),
    (0,85,-127,0,14.85,607),(0,-19,-121,0,-18,609),
    (0,76,-146,0,13.2,598),(73,12,-146,15,-5,597),(0,-34,-140,0,-16,598)
]
fit=warp(controls)
points=fit(rest)
sx,sy,sz=rest.T
# Pull the helix out into a tapered point. Keep the concha, tragus and
# lobe on the original topological loops and leave the skull undisturbed.
ear=fade((abs(sx)-72)/12)*fade((61-sy)/15)*fade((sy-12)/13)*fade((sz+47)/45)*fade((16-sz)/15)
tip=ear*np.exp(-((sy-34)/13)**2-((sz+2)/21)**2)
points+=np.column_stack((np.sign(sx)*(6*ear+5*tip),-8.25*ear-7.1*tip,6.4*ear+10.85*tip))
# Taper the jaw from cheekbone to chin without pinching the throat.
points[:,0]*=1-.137*np.exp(-((sz+98)/20)**2)*fade((sy-32)/52)
points[:,2]-=.44*fade((sy-123)/8)*np.exp(-((sz-5)/5.4)**2-((abs(sx)-32)/13)**4)
# Roll the lids over the outer globe, and shorten the white triangle
# between the iris and the outer canthus when seen from the side.
orbital=fade((sy-112)/10)*np.exp(-((abs(sx)-32.8)/15)**4-(sz/10)**4)
points[:,2]+=.23*orbital*np.exp(-((sz+4)/3.2)**2)
points[:,2]+=.35*orbital*np.exp(-((sz-4)/3.5)**2-((abs(sx)-32)/6.8)**2)
points[:,2]-=.41*np.exp(-((abs(sx)-40)/5.84)**2-((sz-3)/3.53)**2)*fade((sy-119)/8)
points[:,2]-=.27*orbital*np.exp(-((abs(sx)-34)/7.9)**2-((sz+5)/2.4)**2)
points[:,2]-=.96*fade((sy-115)/7)*np.exp(-((abs(sx)-44)/6.7)**2-((sz-1)/8.19)**2)
points[:,0]-=np.sign(sx)*.69*fade((sy-114)/7)*np.exp(-((abs(sx)-45)/5.7)**2-(sz/7.6)**2)
points[:,1]+=.57*orbital*np.exp(-((abs(sx)-43)/7)**2)
# The upper lid overlaps the globe slightly more at each outer corner.
points[:,2]+=.27*fade((sy-117)/7)*np.exp(-((abs(sx)-43)/5.6)**2-((sz+3)/6)**2)
points[:,2]+=.19*fade((sy-122)/10)*np.exp(-((sz+67.5)/6)**2-((abs(sx)-8)/5)**2)
points[:,2]+=.42*fade((sy-134)/4)*np.exp(-((sz+67)/9)**2-((abs(sx)-24)/8)**2)
# Lift the underside at the chin and soften the mandibular corners.
points[:,2]+=fade((-sz-86)/22)*fade((sy-71)/43)*(.32+1.94*fade((abs(sx)-6)/27))
points[:,0]+=np.sign(sx)*1.96*np.exp(-((sz+42)/14)**2)*fade((abs(sx)-70)/9)*fade((sy-28)/9)
points[:,1]+=1.32*fade((abs(sx)-64)/14)*np.exp(-((sz+32)/24)**2)
points[:,1]-=2.8*np.exp(-((sy-93)/17)**2-((sz+122)/10)**2)
points[:,0]*=1-.079*np.exp(-((sz+73)/18)**2)*fade((abs(sx)-27)/24)*fade((sy-31)/32)
points[:,0]*=1+.065*np.exp(-((sz+68)/12)**2)*fade((sy-128)/12)
# A soft return below the vermilion and a little more central lip volume.
points[:,1]+=.33*np.exp(-((sz+75)/4.9)**2-(sx/15)**4)*fade((sy-140)/10)
# Fair the contour under each ear without moving the lips or eye sockets.
i=faces.flatten()
j=np.roll(faces,-1,1).flatten()
t=fade((abs(sx)-27)/21)*fade((-sz-41)/19)*fade((sy-25)/31)*fade((sz+119)/18)
count=np.maximum(1,np.bincount(i))
for _ in range(12):
    avg=np.column_stack([np.bincount(i,weights=w[j])/count for w in points.T])
    points+=(avg-points)*(.66*t[:,None])
# The chin in the front elevation describes a shallow arc. Narrow only the
# masseter and angle of the jaw, leaving the articulated ears in place.
points[:,0]*=1-.046*np.exp(-((sz+86)/24)**2)*fade((abs(sx)-17)/18)*fade((sy-36)/29)
points[:,2]+=.76*fade((-sz-91)/19)*fade((sy-80)/20)*fade((abs(sx)-8)/16)
points[:,0]*=1+.079*np.exp(-((sz+36)/9.5)**2-(sx/18)**4)*fade((sy-132)/11)
points[:,1]+=.49*np.exp(-((sz+31)/7)**2-(sx/10)**2)*fade((sy-149)/10)
points[:,2]+=.24*np.exp(-((sz+37)/9)**2-(sx/17)**4)*fade((sy-131)/10)
points[:,0]*=1-.035*np.exp(-((sz+67)/7)**2)*fade((sy-133)/10)
points[:,1]+=.55*np.exp(-((sz+60)/6.2)**2-((abs(sx)-5)/3)**2)*fade((sy-142)/9)
points[:,2]+=.37*np.exp(-((sz+59)/5)**2-((abs(sx)-5)/5)**2)*fade((sy-140)/9)
# The profile sheet is aligned on the collar and pupil line. Rebuild the
# transition from the mental crease to the hyoid independently of the mouth.
x,y,z=points.T
jaw=fade((y-11)/10)*fade((625-z)/8)
z+=jaw*(.58-1.79*fade((y-21)/11))*(1-.40*fade((abs(x)-6)/6))
y+=jaw*(1.01*fade((y-23)/11)-.22)*np.exp(-(x/10)**2)
# Roll the labiomental fold back under the lower lip.
y-=.24*fade((sy-128)/14)*np.exp(-((sz+68)/14)**4-(sx/22)**4)
z-=.69*fade((sy-126)/14)*np.exp(-((sz+62)/16)**4-(sx/27)**4)
# Round the front of the chin. Give the lower cheek a continuous sweep
# out to the angle of the jaw, instead of a step below the mouth.
y-=.19*fade((y-34)/5)*np.exp(-((z-620.9)/1.67)**2)
y+=.59*fade((y-34)/5)*np.exp(-((z-623.16)/1.54)**2)
y-=.31*fade((y-34)/5)*np.exp(-((z-616.43)/2.57)**2)
x*=1+.124*np.exp(-((z-618.25)/6.2)**2)*fade((y-14)/13)
x*=1+.116*np.exp(-((z-615)/4.9)**2)*fade((y-25)/9)
x*=1-.067*np.exp(-((z-634)/7.01)**2)*fade((abs(x)-11)/9)*fade((y-1)/9)
# The nasal root meets the brow more gradually in profile. Carry the tip
# into the septum, roll the alae around and below the nostril openings.
y+=1.01*np.exp(-((sz-1.01)/10.8)**2-(sx/13)**4)*fade((sy-129)/10)
y+=1.41*np.exp(-((sz+44)/9)**2-(sx/15)**4)*fade((sy-139)/10)
z-=.93*np.exp(-((sz+40.6)/7.25)**2-(sx/19)**4)*fade((sy-136)/12)
alar=np.exp(-((abs(sx)-15)/4.2)**2-((sz+35)/7)**2)*fade((sy-137)/8)
y+=1.33*alar
y-=.52*np.exp(-((abs(sx)-18.3)/2.46)**2-((sz+36)/5.68)**2)*fade((sy-136)/6)
z+=.27*np.exp(-((sz+28)/4.8)**2-(sx/15)**4)*fade((sy-145)/10)
x-=np.sign(x)*.12*alar
z-=.24*alar
y+=.36*fade((sy-131)/10)*np.exp(-((sz+61)/10)**2-(sx/21)**4)
# Relax the ramus into the mandible. Mask off the mouth and the ears.
strength=fade((635-z)/11)*fade((z-604)/6)*fade((y-1)/11)
strength*=1-fade((y-26)/8)*fade((z-616)/7)
strength*=.72*fade((abs(x)-2)/6)+.28
for _ in range(42):
    avg=np.column_stack([np.bincount(i,weights=w[j])/count for w in points.T])
    points+=(avg-points)*strength[:,None]*.66
# Keep the lower lip round where the red border turns up to the
# corners. Carry the cupid's bow into the base of the philtrum.
z+=.56*np.exp(-((abs(sx)-13)/7)**2-((sz+74)/5.6)**2)*fade((sy-129)/11)
z+=.21*np.exp(-(sx/13.6)**4-((sz+66)/4.3)**2)*fade((sy-135)/11)
y+=.26*np.exp(-((abs(sx)-6)/3.74)**2-((sz+53)/6.1)**2)*fade((sy-140)/7)
# Let the sides of the jaw broaden under the cheek and carry that
# volume into the jaw angle. Preserve the midline under the tongue.
x*=1+fade((y-6)/9)*(.077*np.exp(-((z-624.58)/5.97)**2-((y-18.9)/12.01)**2)
      -.051*np.exp(-((z-619.2)/5.5)**2-((y-30.7)/7)**2))
# Round the pogonion towards the underside and soften the labial break.
y-=.49*np.exp(-((z-613.49)/3.34)**2)*fade((y-31)/6)
z+=.35*np.exp(-((y-37.2)/2.24)**2)*fade((618.6-z)/4)
y+=.48*np.exp(-((z-637.44)/1.46)**2)*fade((y-39)/3)
y+=.29*np.exp(-((z-624.96)/2.03)**2)*fade((y-33)/6)
y-=.23*np.exp(-((z-621.85)/1.22)**2)*fade((y-34)/5)
y+=.29*np.exp(-((z-628.55)/1.08)**2)*fade((y-33)/6)
z+=.59*fade((sy-150)/10)*np.exp(-((sz+35)/6.67)**2-(sx/12)**4)
y+=.35*np.exp(-((z-647.2)/3.4)**2-(x/4.36)**4)*fade((y-34)/4)
y+=.34*np.exp(-((z-659.61)/3.3)**2-(x/8.15)**4)*fade((y-34)/4)
y-=1.31*np.exp(-((z-677.1)/5.31)**2)*fade((y-30)/6)
# Fit the far contour at 40 degrees by advancing the cheek only.
# The nose, lips and the centre section under the chin stay in profile.
malar=fade((y-11)/17)*fade((abs(x)-3)/9)
y+=malar*(2.78*np.exp(-((z-639.3)/8.13)**2-((abs(x)-18.1)/9.74)**2)
       +1.68*np.exp(-((z-626.9)/7.94)**2-((abs(x)-13)/8.31)**2))
# Fair the cheek against the nasolabial plane without moving lip corners.
cheek=fade((y-14)/10)*fade((abs(x)-8)/5)*fade((649-z)/5)*fade((z-615)/5)
for _ in range(12):
    avg=np.column_stack([np.bincount(i,weights=w[j])/count for w in points.T])
    points+=(avg-points)*cheek[:,None]*.52
x*=1-.027*np.exp(-((z-651.8)/9.46)**2)*fade((abs(x)-19)/4)*fade((y-1)/10)
# Seat the auricle higher on the jaw. Keep its base attached to the temple.
auricle=fade((abs(sx)-59)/12)*fade((69-sy)/19)*fade((sz+73)/20)*fade((18-sz)/16)
points[:,2]+=2.53*auricle*np.exp(-((sz+40)/23)**2)
points[:,1]-=.87*auricle*fade((sy-21)/15)
helix=fade((abs(sx)-67)/7)*fade((60-sy)/10)*fade((sy-22)/9)*fade((14-sz)/16)
z+=6.67*helix*np.exp(-((sz+7)/13)**2)*fade((86-abs(sx))/11)
y+=2.11*helix*np.exp(-((sz+12)/17)**2)-1.93*tip
x+=np.sign(x)*2.54*helix*fade((sz+40)/19)*fade((88-abs(sx))/9)
x+=np.sign(x)*1.16*auricle*np.exp(-((sz+30)/14)**2)
z-=1.16*auricle*fade((-sz-32)/13)
z-=3.55*tip
x+=np.sign(x)*1.02*tip
y+=1.14*auricle*fade((-sz-26)/15)
# A curved antihelix and the small tragus interrupt the flat inner ear.
ridge=fade((abs(sx)-65)/8)*np.exp(-((sy-35.4)/3.7)**2-((sz+23)/8.9)**2)
x+=np.sign(x)*1.76*ridge
# Keep the outer rim fine in the front projection.
x-=np.sign(x)*.67*fade((abs(sx)-73)/7)*fade((55-sy)/11)*np.exp(-((sz+31)/16.23)**2)
z-=.86*auricle*fade((-sz-34)/8)
y+=.83*helix*fade((sz+32)/15)*fade((87-abs(sx))/9)
y+=1.26*auricle*np.exp(-((sy-52)/8.4)**2-((sz+17)/17.4)**2)
x-=np.sign(x)*.95*auricle*np.exp(-((sy-49)/11)**2-((sz+18)/18)**2)
x+=np.sign(x)*.93*np.exp(-((sy-53)/3.1)**2-((sz+24)/4.9)**2)*fade((abs(sx)-61)/8)
# Enlarge the conchal bowl, keeping the lower helix rolled around it.
x-=np.sign(x)*1.06*fade((abs(sx)-58)/7)*np.exp(-((sy-46)/6)**2-((sz+24)/7)**2)

d=abs(x)
# The reference is a lit frontal portrait. Separate small pigment variations
# from its key light and rim light before blending into the sides of the head.
# Diffusion follows the mesh so the filter cannot jump across a lip or eyelid.
def face_pigment():
    reference=complexion(points,(349,701*6.71),6.71,'elf',[183,126,101],
                         12.4,653.65,629,(9,7,9,4.1),np.ones_like(x))
    light=reference.copy()
    for _ in range(18):
        local=np.column_stack([np.bincount(i,weights=w[j])/count for w in light.T])
        light+=.65*(local-light)
    detail=np.clip(reference-light,-9,9)
    front=fade((y-13)/19)*fade((682-z)/9)*fade((z-610)/9)*fade((25-d)/8)
    orbit=((d-12.4)/6.1)**2+((z-653.63)/2.45)**2
    front*=fade((orbit-.95)/.78)
    return np.array([193.,141.,115.])+.69*detail*front[:,None]

col=face_pigment()
def glaze(color,alpha):
    col[:]+=(np.array(color)-col)*np.clip(alpha,0,1)[:,None]
glaze([176,95,83],auricle*.41)
glaze([42,21,24],fade((135-sy)/5)*fade((25-abs(sx))/5)*fade((9-abs(sz+67))/4)*fade((sy-82)/40))
lip_mask=fade((y-35)/3)*fade((9.42-d)/2.44)
glaze([147,72,60],.79*lip_mask*fade((3.59+.91*np.exp(-((d-2.4)/2.6)**2)-.031*d**2-abs(z-629.07+.011*d*d))/1.46))
glaze([165,89,74],.51*lip_mask*np.exp(-((z-626.91)/1.4)**2-(d/6.91)**4))
glaze([72,30,24],.49*fade((sy-136)/7)*np.exp(-((sz+67.15)/.86)**2-(abs(sx)/26)**8))
glaze([124,77,53], .49*fade((sy-120)/10)*np.exp(-((z-660.82-.96*np.sin((d-9)*.38))/1.2)**2-((d-12.55)/7.3)**6))
glaze([70,32,26],.64*fade((sy-126)/4)*np.exp(-((d-3)/1.36)**2-((z-639)/.79)**2))
glaze([67,34,27],.76*np.exp(-((abs(sx)-72)/4)**2-((sz+30)/8.7)**2-((sy-46)/10)**2))
glaze([147,81,63],.66*fade((abs(sx)-64)/8)*np.exp(-((sy-40)/13)**2-((sz+22)/17)**2))
glaze([176,86,75],.21*fade((y-9)/16)*np.exp(-((d-16)/9)**2-((z-644.3)/6.6)**2))
glaze([112,59,48],.42*fade((sy-120)/6)*np.exp(-((d-12.5)/7.4)**4-((z-655)/4.3)**2))
# Warmth in the lower lid, alae and ear rim. Cool down the nasojugal groove.
glaze([153,86,72],.35*fade((sy-121)/6)*np.exp(-((d-3.69)/3.3)**2-((z-641)/3.16)**2))
glaze([134,84,67],.57*fade((sy-125)/6)*np.exp(-((d-8.1)/3.7)**2-((z-651.5)/2.3)**2))
glaze([148,78,64],.29*fade((sy-126)/5)*np.exp(-((d-4.5)/1.7)**2-((z-647.2)/5.1)**2))
glaze([100,58,48],.27*fade((sy-126)/5)*np.exp(-((d-13.1)/7.52)**4-((z-651.09)/.81)**2))
glaze([74,33,24],.54*fade((abs(sx)-57)/6)*np.exp(-((sy-46)/6.7)**4-((sz+25)/9)**4))
glaze([61,24,16],.31*np.exp(-((abs(sx)-9)/3.7)**4-((sz+40)/2.3)**2)*fade((sy-143)/5))
glaze([66,29,17],.71*fade((151-sy)/4)*np.exp(-((abs(sx)-10)/4.56)**4-((sz+39.6)/2.94)**4))
glaze([147,75,63],.51*np.exp(-((z-625.95)/1.71)**2-(d/6.23)**4)*fade((sy-133)/12))
glaze([167,93,79],.62*np.exp(-((z-626.77)/1.03)**2-(d/5.8)**4)*fade((sy-133)/12))
glaze([94,55,39],.16*np.exp(-((z-654)/3.25)**2-((d-15)/6.5)**4)*fade((sy-117)/9))
glaze([136,70,57],.26*np.exp(-((z-655.93)/1.69)**2-((d-12.5)/6.1)**4)*fade((sy-118)/8))
glaze([119,71,54],.16*np.exp(-((z-650.82)/.69)**2-((d-13.17)/6)**4)*fade((sy-117)/8))
# Keep the jaw, temple and neck on the same albedo. Contact occlusion and
# the scene lights supply the shadow beneath the chin.
col*=.883
palette['portrait']=palette['skin']
pigment('portrait',points,faces,col)
skin_plane,skull_back=surface_sampler(points,faces)
exec((root/'portrait'/'eyes.py').read_text(),globals())
eyes((32.86,121.55,.23),(83,91,83),(166,152,142),.997,1.13)
# Falloff near the corners of the eye where the lids occlude the sclera.
for k,(px,py,pz) in enumerate(parts['eye'][0]):
    falloff=1-.62*min(1,(abs(abs(px)-12.48)/5.6)**2.17)
    parts['eye'][3][k]=[v*falloff for v in parts['eye'][3][k]]
# The specular spots sit on the corneal apex. Keep a curved rim in
# side view where the lid meets the limbus.
for material in ('eye','glint'):
    eyeball=np.asarray(parts[material][0])
    r2=((abs(eyeball[:,0])-12.44)/2.07)**2+((eyeball[:,2]-653.66)/1.97)**2
    eyeball[:,1]+=.26*np.exp(-r2*1.11)
    parts[material][0][:]=eyeball.tolist()
exec((root/'portrait'/'lashes.py').read_text(),globals())
eye_detail()

# Curl a second row towards the outer canthus. The depth step at the
# orbital aperture supplies both roots and the arc of the supratarsal fold.
def curl_lashes():
    rng=random.Random(610)
    for sign in (-1,1):
        fold=[]
        for k,u in enumerate(np.linspace(7.6,17.57,54)):
            t=k/53
            def depth(h):return skin_plane(sign*u,h)
            cut=34-.46*max(0,u-12)
            opening=[h for h in np.arange(650,657,.041) if depth(h)<cut]
            if not opening or max(opening)>656.8:continue
            lid=max(opening)+.17
            base=V((sign*u,max(depth(lid),depth(lid+.36))+.11,lid))
            h=lid+.26+1.04*sin(pi*t)**.63
            fold.append((sign*u,depth(h)+.076,h))
            span=(.69+1.67*t)*rng.uniform(.81,1.14)
            a=(t-.33)*1.46+rng.uniform(-.17,.17)
            mid=base+V((sign*.43*a,.54-.17*t,.109))*span
            end=base+V((sign*a,.8-.48*t,.84-.29*t))*span
            r=.061+.039*t
            line('lash',[base,mid,end],[r,r*.77,.008],5,.71,3)
        line('arch',fold,[.011+.065*sin(pi*i/len(fold)) for i in range(len(fold))],5,1.36)
curl_lashes()
exec((model_dir/'hair.py').read_text(),globals())

# Retract the head as a unit around the upper neck. Fade out before the
# collar and the ponytail. The same transform applies to lids and eyes.
for name,(verts,*_) in parts.items():
    for i in range(start.get(name,0),len(verts)):
        x,y,z=verts[i]
        t=max(0,min(1,(z-605)/12))
        crown=max(0,min(1,(z-673)/21))
        ear=max(0,min(1,(abs(x)-28)/8))*t
        verts[i]=(x*(.98+.02*min(1,abs(x)/25))-(1.92+.26*crown)*t,
                  y+1.23*t*max(0,min(1,(y+28)/33))
                  -1.64*max(0,min(1,(z-610)/6))*max(0,min(1,(y+30)/24)),
                  z-1.76*t+2.26*crown+1.73*ear)
