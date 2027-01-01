# Scales the body, cuts the rig down to 19 bones, and poses three hands: round a handle, flat, and a fist.
from body import *
S=9.37
foot=V[[i for g,f in F if g=='body' for i in f]][:,1].min()
def fix(p):
    p=np.array(p,float)*S;p[...,1]-=foot*S
    h0,h1=hipy,shy;y=p[...,1];k=1.066
    p[...,1]=np.where(y<h0,y,np.where(y>h1,y+(k-1)*(h1-h0),h0+(y-h0)*k));return p
hipy=(H('upperleg01.L')[1]-foot)*S;shy=(H('upperarm01.L')[1]-foot)*S
V2=fix(V);BLINK=fix(VB)-V2;J2={k:fix(v) for k,v in J.items()}
H=lambda b:J2[SK['bones'][b]['head']];T=lambda b:J2[SK['bones'][b]['tail']]
SIDES=('L','R')
B=['pelvis','belly','chest','neck','head']+[b+s for s in SIDES for b in('clav','uparm','forearm','hand','thigh','shin','foot')]
def red(n):
    b=n.split('.')[0];s=n.split('.')[1] if '.' in n else ''
    if b in('root','pelvis'):return 'pelvis'
    if b in('spine05',):return 'pelvis'
    if b in('spine04','spine03'):return 'belly'
    if b in('spine02','spine01','breast'):return 'chest'
    if b in('neck01','neck02'):return 'neck'
    if b.startswith('clavicle') or b.startswith('shoulder'):return 'clav'+s
    if b.startswith('upperarm'):return 'uparm'+s
    if b.startswith('lowerarm'):return 'forearm'+s
    if b.startswith(('wrist','finger','metacarpal')):return 'hand'+s
    if b.startswith('upperleg'):return 'thigh'+s
    if b.startswith('lowerleg'):return 'shin'+s
    if b.startswith(('foot','toe')):return 'foot'+s
    return 'head'
N=len(V2);RW=np.zeros((N,len(B)));FW={}
for n,l in W.items():
    for i,x in l:RW[i,B.index(red(n))]+=x
    if n.startswith('finger'):FW[n]=l
# pelvis.L carries hip flesh: fine on the pelvis. Head helpers follow the head.
z=RW.sum(1)==0;RW[z,B.index('head')]=1;RW/=RW.sum(1,keepdims=True)
unit=lambda v:v/np.linalg.norm(v)
def R(ax,a):
    a=np.radians(a);x,y,z=unit(ax);c,s=np.cos(a),np.sin(a);C=1-c
    return np.array([[c+x*x*C,x*y*C-z*s,x*z*C+y*s],[y*x*C+z*s,c+y*y*C,y*z*C-x*s],[z*x*C-y*s,z*y*C+x*s,c+z*z*C]])
GX,GY=-1.3,3.45 # where the handle lies in the hand: along it from the knuckles, and out from the palm
# ---- hands: closed around a handle 1.5 cm thick in radius (bind shape) and a flat open hand (morph)
from scipy.optimize import minimize
FIST=V2.copy();OPEN=V2.copy();TIGHT=V2.copy();GR={}
def turn(p,ax,a):
    q=np.eye(4);r=R(ax,a);q[:3,:3]=r;q[:3,3]=p-r@p;return q
at=lambda m,p:(m@np.append(p,1))[:3]
for s in SIDES:
    wr=H('wrist.'+s);k2=H('finger2-1.'+s);k5=H('finger5-1.'+s);k3=H('finger3-1.'+s)
    d=unit(k3-wr);kn=unit(k5-k2);pn=unit(np.cross(d,kn))
    tip=T('finger3-3.'+s)
    if np.dot(tip-k3-np.dot(tip-k3,d)*d,pn)<0:pn=-pn
    kn=unit(kn-d*(kn@d));bend=np.cross(d,pn) # fingers bend about this, from straight on towards the palm
    knuck=np.mean([H(f'finger{f}-1.{s}') for f in '2345'],0)
    res={}
    for kind,RB in (('grip',1.5),):
        C=knuck+d*GX+pn*GY                     # the middle of the handle, across the palm just below the knuckles
        ax_=unit(kn-pn*.0);dist=lambda p:np.linalg.norm((p-C)-ax_*((p-C)@ax_))
        def chain(f,a,names='123'):
            M={};m=np.eye(4)
            for jn,rot_ in zip(names,a):
                b=f'finger{f}-{jn}.{s}'
                for ax,an in rot_:m=m@turn(H(b),ax,an)
                M[b]=m
            return M
        MF={};MO={}
        for f in '2345':
            b1=f'finger{f}-1.{s}';fd=unit(T(f'finger{f}-3.{s}')-H(b1));side=np.degrees(np.arctan2(fd@kn,np.hypot(fd@d,fd@pn))) # how far the finger leans sideways
            par=np.cross(kn,d)*1.0;sg=1
            if (R(np.cross(d,kn),5)@d)@kn<0:sg=-1
            adj=lambda q:(np.cross(d,kn),-sg*side*q)
            th={'2':.82,'3':.86,'4':.8,'5':.7}[f] # half the finger's thickness
            def cost(a,out=False):
                M=chain(f,[[(bend,a[0]),adj(.9)],[(bend,a[1])],[(bend,a[2])]]);c=0
                for jn,w in zip('123',(1,1.3,1)):
                    b=f'finger{f}-{jn}.{s}';p,q=at(M[b],H(b)),at(M[b],T(b))
                    for t in (.35,.65,1.):c+=w*(dist(p+(q-p)*t)-RB-th)**2*(3 if dist(p+(q-p)*t)<RB+th else 1)
                return M if out else c+2e-5*((a[1]-a[2]*1.6)**2)+1e-5*(a[0]-60)**2
            best=min((minimize(cost,x0,method='L-BFGS-B',bounds=[(-5,95),(5,112),(5,85)]) for x0 in ((50,70,40),(70,90,50),(30,60,40))),key=lambda r:r.fun)
            print(s,'finger',f,'bends',best.x.round(0),'off the handle',round(float(np.sqrt(best.fun/10)),2));MF|=cost(best.x,True)
            MO|=chain(f,[[(bend,-14)],[(bend,-16)],[(bend,-12)]])
        # the thumb goes round the other way and closes beside the index finger
        ix=(H(f'finger2-2.{s}')-C)@ax_;names=[f'finger1-{k}.{s}' for k in '123'];fr=[]
        for b in names:td=unit(T(b)-H(b));x=unit(np.cross(td,pn));fr.append((x,np.cross(td,x),td))
        i3=at(MF[f'finger2-3.{s}'],T(f'finger2-3.{s}'))
        def tcost(a,out=False):
            M=chain('1',[[(fr[0][0],a[0]),(fr[0][1],a[1]),(fr[0][2],a[2])],[(fr[1][0],a[3]),(fr[1][1],a[4])],[(fr[2][0],a[5]),(fr[2][1],a[6])]])
            p2,p3,pt=at(M[names[1]],H(names[1])),at(M[names[2]],H(names[2])),at(M[names[2]],T(names[2]));rr=RB+1.3
            c=4*(dist(p3)-rr-.1)**2+6*(dist(pt)-rr+.1)**2+2*(dist((p2+p3)/2)-rr-.35)**2+3*(dist((p3+pt)/2)-rr)**2
            u=lambda p:(p-C)@ax_
            c+=3*(u(pt)-(ix-1.75))**2+2*(u(p3)-(ix-2.1))**2 # next to the index finger, along the handle
            e=unit((pt-C)-ax_*u(pt));c+=2.5*(1-e@unit(d*.75+pn*.65))                 # its tip ends up on the far side
            return M if out else c+4e-4*(np.array(a)**2).sum()
        b=[(-40,60),(-60,60),(-50,50),(-15,75),(-15,15),(-10,85),(-8,8)];best=min((minimize(tcost,x0,method='L-BFGS-B',bounds=b) for x0 in ((10,10,0,20,0,30,0),(20,-20,20,30,0,40,0),(0,30,-20,40,0,20,0),(30,20,30,10,0,60,0),(-10,-30,-30,40,0,50,0))),key=lambda r:r.fun)
        print(s,'thumb',best.x.round(0),round(float(best.fun),2));MF|=tcost(best.x,True)
        m=np.eye(4)
        for jn,(a1,a2) in zip('123',((-4,-8),(0,-6),(0,-4))): # the open hand's thumb leans out a little
            b_=f'finger1-{jn}.{s}';td=unit(T(b_)-H(b_));r=R(np.cross(td,pn),a1)@R(np.cross(td,unit(k5-k2)),a2);p=H(b_);q=np.eye(4);q[:3,:3]=r;q[:3,3]=p-r@p;m=m@q;MO[b_]=m
        res[kind]=(MF,C)
    MF,C=res['grip'];MT={} # a tight fist: fingers curled right in side by side, the thumb across them
    for f,ang,to in (('2',(70,98,50),(-2.35,-2.1,-1.9)),('3',(72,100,52),(-.35,-.2,-.1)),('4',(70,90,40),(1.45,1.35,1.3)),('5',(62,76,26),(3.05,2.75,2.6))):
        nx=np.cross(d,kn);k0=(H(f'finger{f}-1.{s}')-wr)@kn
        curl=lambda a:chain(f,[[(bend,an),(nx,a[2*q]),(d,a[2*q+1])] for q,an in enumerate(ang)])
        def ccost(a):
            M=curl(a);return sum((((at(M[f'finger{f}-{jn}.{s}'],T(f'finger{f}-{jn}.{s}'))-wr)@kn)-to[q])**2 for q,jn in enumerate('123'))+1e-4*(a**2).sum()
        best=minimize(ccost,np.zeros(6),method='L-BFGS-B',bounds=[(-28,28)]*6);MT|=curl(best.x);print(s,'fist finger',f,'from',round(float(k0),1),'sideways',[round(float((at(MT[f'finger{f}-{jn}.{s}'],T(f'finger{f}-{jn}.{s}'))-wr)@kn),1) for jn in '123'],best.x.round(0))
    wf=lambda q:np.array([(q-wr)@d,(q-wr)@kn,(q-wr)@pn])
    def fcost(a,out=False):
        M=chain('1',[[(fr[0][0],a[0]),(fr[0][1],a[1]),(fr[0][2],a[2])],[(fr[1][0],a[3]),(fr[1][1],a[4])],[(fr[2][0],a[5]),(fr[2][1],a[6])]])
        p3,pt=at(M[names[2]],H(names[2])),at(M[names[2]],T(names[2]))
        return M if out else ((wf(p3)-aimI)**2).sum()+2*((wf(pt)-aimT)**2).sum()+3e-4*(np.array(a)**2).sum()
    aimI,aimT=np.array([7.3,-2.4,4.5]),np.array([9.2,.2,4.9]);best=min((minimize(fcost,x0,method='L-BFGS-B',bounds=b) for x0 in ((10,10,0,20,0,30,0),(20,-20,20,30,0,40,0),(0,30,-20,40,0,20,0),(30,20,30,10,0,60,0),(-10,-30,-30,40,0,50,0))),key=lambda r:r.fun)
    M=fcost(best.x,True);print(s,'fist thumb',best.x.round(0),round(float(best.fun),2),wf(at(M[names[2]],H(names[2]))).round(1),wf(at(M[names[2]],T(names[2]))).round(1),'middle joints',[wf(at(MT[f'finger{f}-2.{s}'],T(f'finger{f}-2.{s}'))).round(1).tolist() for f in '2345'],[wf(at(MT[f'finger{f}-1.{s}'],T(f'finger{f}-1.{s}'))).round(1).tolist() for f in '2345']);MT|=M
    for out,M in ((FIST,MF),(OPEN,MO),(TIGHT,MT)):
        acc=np.zeros((N,3));w=np.zeros(N)
        for b,l in FW.items():
            if b in M:
                for i,x in l:acc[i]+=x*at(M[b],V2[i]);w[i]+=x
        out[:]=out*(1-w[:,None])+acc
    GR[s]=dict(wrist=wr,dir=d,palm=pn,grip=C,axis=kn)
