"""Hanging haunches, flexed ankle and three curled toes per foot."""
exec((model_dir/'common.py').read_text(),globals())
start=mark()
# Right hip, strong thigh, bent knee and the tendon at the hock.
sweep('scales',[(10,-72,71,14,15),(14,-64,72.8,17,19.92),(19,-56,72.9,18.3,20.67),
       (24,-45,72.1,18.8,19.8),(29,-35,75,17.4,18.41),
       (34,-26,80,13.72,15.7),(37,-19,84.1,11.8,12.5),
       (38,-13,85,9.12,9.58),(39,-9,84,5.12,5.74)],24,4,X,.99,.018,uv=True,warp=.063)
sweep('scales',[(36,-22,87,8),(38,-15,83.72,10.3,13.36),(39.6,-15.4,76,11.1,12.4),
       (40,-18.8,67,9.2,10.03),(40.9,-22.1,55,7.41,8.7),(41.8,-25,43,7,8.3),
       (42,-25.3,37.14,6.98,7.52),(42.07,-23.2,34.92,4.6,4.81)],23,4,X,1.08,.026,uv=True,warp=.056)
sweep('fineScales',[(38,-7.5,83,5.15),(39,-6.4,78.72,6.24),(39.3,-8.41,71,5.3),
       (40.8,-13.94,57.85,2.5),(42,-17.74,40.7,1.44)],12,3,X,1.08,.02,uv=True)
# Rows of scutes down the shins and along the high point of the thigh.
for j in range(8):
    t=j/7
    n=V((.02,1,-.16)).normalized()
    p=V((39+2.7*t,ramp([-.5,-.45,-2.1,-5.64,-7.88,-10.71,-12.3,-14.3],t),83-34*t))
    shield('scoot',p,-Z,n,7.5,5.97-2*t,1.3,1.15+.1*sin(j*1.32))
for i in range(8):
    t=i/7
    p=V((19+18.4*t,-61+39*t,92.21+3.56*t))
    shield('carapace',p,-Y+.57*X,Z,8.1,5.26,1.43,1.16,2.24)
    if i%2==0:horn(p,p+V((1.79,-6.42,4.41)),2,-Y,'carapace',9)
for i in range(6):
    t=i/5
    p=V((35.8+10.8*t,-60+34*t,81+4.35*t))
    n=V((.77,-.14,.62)).normalized()
    shield('carapace',p,-Y,n,10.35,4.43,1.29,1.21,1.32)

# Long metatarsal with a strong lower pad and a backward-facing spur.
sweep('scales',[(41.6,-30,38,3.72),(42,-26,37.7,6.35),(42,-22,36,6.23),
               (42.3,-14,33.3,6.14),(43,-7,32.9,7.57),(43,-1,33.35,9,7.32),
               (43,4,35,9.54,7.3),(43,8,36,6.33,5.32)],20,3,X,1,.021,uv=True)
sweep('fineScales',[(43,-10,31,4.61),(42.5,-11,25,4.03),(42,-10.42,21,3.4),
       (42,-8.5,18.52,2.68)],12,3,X,.96,.05)
sweep('talon',[(42,-10.26,21.5,3.63),(42,-9.32,16.97,2.56),
       (42,-6,13,1.69),(42.61,1.62,11,.064)],10,4,X,1.15,.047,.29)
for off,end_y,end_z in [(-1,25.26,43.32),(0,32.63,47.2),(1,26.74,47.71)]:
    base=44+off*5.94
    tip=47.64+off*11.83
    ctrl=[(base,1,33.36,4.42),(base+off*1.59,6,36,4.34),
          (mix(base,tip,.58),end_y*.47,39.71,3.54),
          (mix(base,tip,.77),end_y*.63,end_z-1.87,3.16),
          (mix(base,tip,.85),end_y*.73,end_z-.16,3.36),
          (mix(base,tip,.897),end_y*.81,end_z,2.63)]
    sweep('fineScales',ctrl,13,3,X,1,.022,uv=True)
    for i in [1,2,3,4]:
        p=V(ctrl[i][:3])+Z*(ctrl[i][3]-.61)
        shield('scoot',p,Y+.21*off*X,Z,5.6,2.85,.77,.96)
    sweep('talon',[(mix(base,tip,.85),end_y*.74,end_z,3.14),
          (mix(base,tip,.91),end_y*.82,end_z+.38,2.98),
          (tip,end_y*.924,end_z-1.39,1.95),(tip+off*.47,end_y,end_z-4.73,1.14),
          (tip+off*.53,end_y+.53,end_z-8.64,.034)],12,3,X,1.19,.048,.55)

def anklet(t,a,h):
    center=V((42,-17,34.5))
    D=V((0,.944,-.333))
    N=V((0,.333,.944))
    return center+D*t+(X*sin(a)+N*cos(a))*(6.84+h)
rows=[[anklet(t,i*TAU/24,h) for i in range(24)] for t,h in
      [(-3.24,-1.4),(-3.14,.3),(-2.75,.8),(-1,.8),(1,.8),(2.85,.8),(3.18,.37),(3,-1.4)]]
mesh_grid('strap',rows,closed=True)
for t in (-2.36,2.36):
    pipe('wax',[anklet(t,i*TAU/26,.82) for i in range(27)],.18,.86,5)
oval('bronze',anklet(0,pi,.84),(1.86,1.68,1.68),n=10,rings=5)
# Short loose swivel links under the jesses, visible in both side views.
for j in range(4):
    p=V((42.1,-19.41-j*1.3,24.83-j*4.49))
    A=V((0,.24,.971))
    B=(X*.8+Y*.6) if j%2 else (X*.32-Y*.95)
    pipe('buckle',[p+A*(3.13*cos(i*TAU/12))+B*(1.71*sin(i*TAU/12)) for i in range(13)],.644,.76,6)
mirrored(start)
