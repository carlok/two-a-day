# Scales the body, cuts the rig down to 19 bones, and poses a closed fist and a flat hand.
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
# ---- hands: a closed fist (bind shape) and a flat open hand (morph)
FIST=V2.copy();OPEN=V2.copy();GR={}
for s in SIDES:
    wr=H('wrist.'+s);k2=H('finger2-1.'+s);k5=H('finger5-1.'+s);k3=H('finger3-1.'+s)
    d=unit(k3-wr);kn=unit(k5-k2);pn=unit(np.cross(d,kn))
    th=H('finger1-2.'+s);   # palm side: where the curled fingertips already lean
    tip=T('finger3-3.'+s)
    if np.dot(tip-k3-np.dot(tip-k3,d)*d,pn)<0:pn=-pn
    for name,out,ang in(('fist',FIST,(62,88,48)),('open',OPEN,(-14,-16,-12))):
        M={}
        for f in '2345':
            m=np.eye(4);ax=np.cross(d,pn)
            for j,a in zip('123',ang):
                b=f'finger{f}-{j}.{s}';p=H(b);q=np.eye(4);r=R(ax,a);q[:3,:3]=r;q[:3,3]=p-r@p;m=m@q;M[b]=m
        # thumb wraps across the fingers, or lies flat beside the palm
        m=np.eye(4)
        for j,(a1,a2) in zip('123',((18,26),(10,30),(0,38)) if name=='fist' else ((-4,-8),(0,-6),(0,-4))):
            b=f'finger1-{j}.{s}';p=H(b);td=unit(T(b)-H(b));ax=np.cross(td,pn);ax2=np.cross(td,unit(k5-k2))
            r=R(ax,a1 if name=='fist' else a1)@R(ax2,a2 if name=='fist' else a2);q=np.eye(4);q[:3,:3]=r;q[:3,3]=p-r@p;m=m@q;M[b]=m
        acc=np.zeros((N,3));w=np.zeros(N)
        for b,l in FW.items():
            if b in M:
                for i,x in l:acc[i]+=x*(M[b]@np.append(V2[i],1))[:3];w[i]+=x
        out[:]=out*(1-w[:,None])+acc
    mid=k2*.5+k5*.5
    GR[s]=dict(wrist=wr,dir=d,palm=pn,grip=mid+d*1.2+pn*3.1,axis=kn)
