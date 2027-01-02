"""Final lattice for the fitted garments. All pieces, including trim, get the
same displacement in the same world space. It is applied to the geometry only
once before baking. There is no view-dependent deformation in the viewer.
"""
field=np.load(model_dir/'drape.npz')['offset']

def ease(t):
    u=np.clip(t,0.,1.)
    return u*u*(3.-2.*u)

def poise(name,xyz):
    # Put the head over the neck as a unit, including the eyes, lashes
    # and hair tie. Only the upper throat blends into the base of the neck.
    if not np.any(xyz[:,2]>490):return
    x,y,z=xyz.T.copy()
    width=np.abs(x+1.6)
    if name in ('skin','binding','yoke','necklace','thread','portrait'):
        base=ease((z-573)/28)*(1.-ease((width-19)/16))
        retract=-4.68*base
    else:
        retract=np.zeros_like(z)
    if name in ('portrait','eye','glint','arch','lash'):
        rigid=ease((z-600)/21)
        chin=ease((y-13.)/14.)*ease((z-602)/9.)
        rigid+=chin*(1.-rigid)
    elif name in ('honey','lightHair','hair','darkHair'):
        # Let the free end hang over the quiver instead of moving it with
        # the skull. Hair growing at the nape follows the scalp exactly.
        rigid=1.-ease((-y-36)/9)*(1.-ease((z-476)/167))
    elif name in ('leather','darkLeather'):
        rigid=((z>653)&(width<17)).astype(float)
    else:
        xyz[:,1]+=retract
        return
    pitch=radians(1.85)
    dy=(y-4)*(cos(pitch)-1)+(z-639)*sin(pitch)-7.48
    dz=(z-639)*(cos(pitch)-1)-(y-4)*sin(pitch)+5.12
    xyz[:,1]+=retract*(1.-rigid)+dy*rigid
    xyz[:,2]+=dz*rigid
    if name=='portrait':
        # Round the transition from the underside of the jaw to the
        # throat, leaving the lower lip and the point of the chin intact.
        throat=np.exp(-((z-611)/4.7)**2-((y-22)/7.1)**2)
        xyz[:,2]-=2.4*throat
        xyz[:,1]+=.51*throat
        # The neck narrows into the occiput. A shallow oblique ridge
        # traces the sternocleidomastoid from the ear to the clavicle.
        rear=ease((-y-2)/12)
        xyz[:,1]+=3.24*rear*np.exp(-((z-614.)/7.2)**2)
        high=ease((z-602.)/7)*ease((627.-z)/8)*ease((16.-y)/7.)
        tendon=np.exp(-((y-9+.68*(z-604))/4.4)**2)
        hollow=np.exp(-((y-2+.68*(z-604))/5.1)**2)
        xyz[:,0]+=np.sign(x+1.6)*ease((width-5)/9)*high*(.68*tendon-.47*hollow-.62)

for name,(positions,_,__,___) in parts.items():
    if not positions:
        continue
    xyz=np.asarray(positions,float)
    u=np.clip((xyz[:,0]+240)/3,0,field.shape[1]-1.001)
    v=np.clip((xyz[:,2]+20)/3,0,field.shape[0]-1.001)
    i,j=u.astype(int),v.astype(int)
    a,b=u-i,v-j
    dx=((1-b)*((1-a)*field[j,i]+a*field[j,i+1])
        +b*((1-a)*field[j+1,i]+a*field[j+1,i+1]))
    xyz[:,0]+=dx
    if name=='portrait':
        # The complexion is registered in the original portrait space.
        config['portrait_rest']=xyz.copy()
    poise(name,xyz)
    positions[:]=xyz.tolist()
