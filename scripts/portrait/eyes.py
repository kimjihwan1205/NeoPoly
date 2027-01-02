"""Cornea, limbus and iris travel with the lids in the scan's fit."""
def eyes(center=(32.86,121.55,.56),iris=(80,87,79),white=(182,165,158),size=1.,shine=1.):
    cx,cy,cz=center
    for sign in (-1,1):
        n=80
        rows=[]; colors=[]
        for r in (.01,.5,1.4,1.75,1.85,2.18,2.78,3.46,4.54,4.87,5.2,5.32,5.4,6,7.8,10,11.5,12.1):
            row=[]
            for i in range(n):
                a=i*TAU/n
                k=sin(34*a+.58*sin(19*a)+.32*r)+.8*sin(a*16-.33*r)
                tone=1-.175*sin(a)-.32*exp(-((r*sin(a)-4.5)/2.92)**2)
                if r<2.05:c=[17,16,17]
                elif r<5.35:
                    c=np.array(iris)*(.79+.09*k+.13*sin(3*r))*tone
                    if r>4.72 or r<2:c*=.31
                else:c=np.array(white)*(1-.40*(r/12)**2)*tone**.94
                row.append((sign*cx+size*r*cos(a),cy+sqrt(12.22**2-r*r)+.28*exp(-(r/5)**2),cz+size*r*sin(a)))
                colors.append(c)
            rows.append(row)
        eye=fit(np.vstack(rows))
        across(eye.reshape(len(rows),n,3),'eye')
        parts['eye'][3][-len(eye):]=((np.array(colors)/255)**2.2/np.array(linear(palette['eye'][0]))).tolist()
        for dx,dz,r in ((-1.8,1.89,.52),(1.19,1.35,.24)):
            h=fit(np.array([[sign*cx+size*dx,cy+sqrt(12.22**2-dx*dx-dz*dz)+.22,cz+size*dz]]))[0]
            oval('glint',h,(r*.45*shine,.064,r*.45*shine),n=8,rings=5)
