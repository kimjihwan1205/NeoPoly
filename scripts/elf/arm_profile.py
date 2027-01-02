# Arc length, lateral position, depth, height, pitch, dorsal radius, transverse
# radius, and yaw. Cross sections follow the turn from the biceps to the ulna.
sections = [
    # Let the head of the humerus sit under the outer clavicle. The elbow
    # and wrist describe a shallow forward sweep rather than a backward kink.
    (  0, 30, .3,565,13,23,20, 2),
    ( 10, 40,1.9,564,20,22.6,23.8,4),
    ( 23, 52,4.4,560,32,21.6,25.1,5),
    ( 35, 63,5.9,554,41,20.4,23.9,3),
    ( 47, 73,6.4,546,49,18.65,21.8,1),
    ( 57, 80,6.3,538,54,16.9,19.4,-1),
    ( 69, 88,5.7,528,55,14.8,16.9,-4),
    ( 84, 98,4.5,515,55,13.2,15.8,-5),
    ( 98,106,3.24,503,56,12.2,14.8,-5),
    (111,113,2.02,492,52,11.4,13.9,-4),
    (121,120,1.21,484,46,12.1,14.1,-3),
    (130,127,.55,478,42,13.6,15.5,-2),
    (141,135,.11,471,41,14.4,15.9,0),
    (153,144,.15,462,43,14.2,14.9,2),
    (165,152,.84,453,45,12.5,13.9,6),
    (178,161,2.32,443,46,10.9,12.2,12),
    (189,168,4.26,435,47,9.2,11.3,17),
    (196,173,6.1,429,47,8.3,10.8,20),
    (208,181,9.9,421,48,7.9,11.7,21),
]
samples = np.array(catmull(sections, 6))
def frame(s):
    i = min(len(samples)-1, max(1, int(np.searchsorted(samples[:,0],s))))
    lo,hi = samples[i-1],samples[i]
    _,x,y,z,p,r,b,q = lo + (hi-lo)*((s-lo[0])/(hi[0]-lo[0]))
    p,q = radians(p),radians(q)
    outer = V((sin(p),0,cos(p)))
    transverse = V((-sin(q)*cos(p),cos(q),sin(q)*sin(p)))
    return V((x,y,z)),outer,transverse,transverse.cross(outer),r,b

def bell(x,mid,width):
    return exp(-((x-mid)/width)**2)

def on_arm(s,a,extra=0):
    center,N,B,D,r,b = frame(s)
    ca,sa = cos(a),sin(a)
    # The acromion and deltoid transition into the long head of the
    # triceps. The front insertion, behind the collar, is less prominent.
    def project(axis):
        return max(0,cos(a-axis))
    r += 1.76*bell(s,35,17)*project(.11)**3 - .84*bell(s,59,7)*project(.09)**4
    b += bell(s,11,15)*(5.15*max(sa,0)**2-4.65*max(-sa,0)**3)
    shape=1.33*bell(s,42,19)*project(.84)**8
    shape+=1.90*bell(s,47,19)*project(-1.08)**9
    shape-=1.15*bell(s,52,13)*project(2.34-.015*s)**19
    shape+=1.77*bell(s,73,24)*project(2.17)**4
    shape+=1.78*bell(s,68,23)*project(-1.68)**6
    shape-=.76*bell(s,83,21)*project(1.26)**9
    # Olecranon, extensor origin and two epicondyles under the gauze.
    shape+=2.53*bell(s,115,7.3)*project(-1.63)**8
    shape+=1.29*bell(s,111,7)*(project(.03)**9+project(2.95)**9)
    shape-=1.24*bell(s,113,5.4)*project(1.56)**5
    shape+=1.04*bell(s,137,14)*project(1.15)**5
    shape+=.61*bell(s,142,22)*project(-.95)**9
    shape-=.76*bell(s,170,23)*project(-1.74)**8
    return center+N*((r+shape+extra)*ca)+B*((b+shape+extra)*sa)
