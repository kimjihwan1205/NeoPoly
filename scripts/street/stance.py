"""Fit the clothed figure in world space, before baking UVs and normal maps.
The turnaround looks down on the feet. Its projected knee and inseam heights
are foreshortened, so use separate leg, pelvis and shoulder landmarks.
"""
def fit_stance():
    # At the waistband, hem, breastbone, clavicle and nape respectively,
    # match the back contour first, then take in the front above the chest.
    curve=np.array(catmull([(385,0,0),(410,0,0),(438,5.2,0),
            (460,6.3,0),(480,6.1,2.6),(499,6.,6.6),(516,5.1,11.4),
            (534,4.6,14.7),(548,4.9,11.8),(561,5.7,3.2),
            (574,5.4,0),(586,3.4,0),(600,3.,0),(684,3.,0)],9))
    # Vertical offsets in the original drafting units. Anchor the shoes and
    # cuffs, extend shin and thigh separately and translate the pelvis as one.
    lift=np.array(catmull([(0,0),(76,0),(105,1.3),(161,9.2),(206,14.2),
                          (224,19.4),(279,30.6),(311,32.6),(365,31),
                          (418,31),(489,32),(555,33),(581,35),(686,35)],8))
    def step(t):
        t=np.clip(t,0,1)
        return t*t*(3-2*t)
    for name,(points,*_) in parts.items():
        if not points:continue
        xyz=np.array(points,dtype=float)
        x,y,z=xyz.T
        bias=np.interp(z,curve[:,0],curve[:,1])
        take_in=np.interp(z,curve[:,0],curve[:,2])
        a=np.clip((y+2)/63,0,1)
        y-=bias+take_in*a*a*(3-2*a)
        # Preserve the portrait atlas in the original pose, before scaling the head.
        if name=='skin':
            config['portrait_rest']=xyz.astype(np.float32)
        # Keep the shoulder width under the puffer. Ease the waistband and
        # the flare of the shorts, without changing the seam or buckle offsets.
        trunk=1-step((np.abs(x)-92)/34)
        ease=.035*np.exp(-((z-413)/59)**2)+.043*np.exp(-((z-238)/48)**2)
        x*=1-ease*trunk
        y-=2.43*trunk*np.exp(-((z-339)/52)**2)
        # Carry the glove and ribbed cuff together, including the fingertips.
        reach=step((np.abs(x)-112)/70)
        offset=np.interp(z,lift[:,0],lift[:,1])
        offset+=reach*(23-offset)
        # Preserve the portrait and knitted brim as a unit with a small
        # transition inside the collar.
        head=step((z-561)/25)
        x-=.025*head*(x+3.5)
        y-=.025*head*(y+3.)
        z+=offset-.025*head*(z-581)
        points[:]=xyz.tolist()

fit_stance()
