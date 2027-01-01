# Packs body, kit, shoes and gear into one small script for the page.
exec(open('pose.py').read())
WEB='../app/src/main/assets/web/'
import struct,base64,json as js
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def glb(f):
    d=open(f,'rb').read();n=struct.unpack('<I',d[12:16])[0];g=js.loads(d[20:20+n]);b=d[28+n:]
    def acc(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];t={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']];c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
        o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',0);sz=np.dtype(t).itemsize*c
        if st and st!=sz:return np.array([np.frombuffer(b,t,c,o+k*st) for k in range(a['count'])])
        return np.frombuffer(b,t,a['count']*c,o).reshape(-1,c)
    out={}
    def walk(i,M):
        q=g['nodes'][i];m=np.eye(4)
        if 'matrix' in q:m=np.array(q['matrix']).reshape(4,4).T
        else:
            if 'scale' in q:m=np.diag(q['scale']+[1])@m
            if 'rotation' in q:
                x,y,z,w=q['rotation'];r=np.eye(4);r[:3,:3]=[[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]];m=r@m
            if 'translation' in q:t=np.eye(4);t[:3,3]=q['translation'];m=t@m
        M=M@m
        if 'mesh' in q:
            for p in g['meshes'][q['mesh']]['primitives']:
                v=acc(p['attributes']['POSITION']).astype(float);nn=acc(p['attributes']['NORMAL']).astype(float);ix=acc(p['indices']).reshape(-1,3).astype(int)
                v=(np.c_[v,np.ones(len(v))]@M.T)[:,:3];nn=nn@np.linalg.inv(M[:3,:3]);nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9
                out.setdefault(q.get('name') or g['meshes'][q['mesh']].get('name'),[]).append((v,nn,ix))
        for c in q.get('children',[]):walk(c,M)
    for r in g['scenes'][g.get('scene',0)]['nodes']:walk(r,np.eye(4))
    return out
gear=glb('gear.glb');wear=glb('wear.glb');HAIR={}
0 and print({k:(sum(len(x[0]) for x in v),v[0][0].min(0).round(1).tolist(),v[0][0].max(0).round(1).tolist()) for k,v in {**gear,**wear}.items()})
out={'gear':{},'mesh':{}}
def weld(v,n,ix):
    k=np.round(np.c_[v*50,n*40]).astype(int);u,a,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();ix=inv[ix];ok=(ix[:,0]!=ix[:,1])&(ix[:,1]!=ix[:,2])&(ix[:,0]!=ix[:,2]);return v[a],n[a],ix[ok]
def pack(v,n,ix):
    s=np.abs(v).max()/32000;return dict(s=float(s),v=b64(np.round(v/s).astype('<i2')),n=b64(np.round(n*127).astype('i1')),i=b64(ix.astype('<u2')))
for k,pp in gear.items():
    v=np.concatenate([p[0] for p in pp]);n=np.concatenate([p[1] for p in pp]);o=0;ii=[]
    for p in pp:ii.append(p[2]+o);o+=len(p[0])
    v,n,ix=weld(v,n,np.concatenate(ii));out['gear'][k]=pack(v,n,ix)
# ---- body and kit
tri=lambda g:np.array([t for h,f in F if h==g for t in ([f[0],f[1],f[2]],[f[0],f[2],f[3]])])
body=tri('body');BI={b:i for i,b in enumerate(B)}
def nrm(P,T):
    n=np.zeros_like(P);f=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    for k in range(3):np.add.at(n,T[:,k],f)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
N0=nrm(FIST,body)
def cut(P,O,Wt,T,c,att=None):
    """keep c>=0, splitting triangles on the line"""
    P=list(P);O=list(O);Wt=list(Wt);c=list(c);E={};o=[]
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in E:
            t=c[a]/(c[a]-c[b]);P.append(P[a]+(P[b]-P[a])*t);O.append(O[a]+(O[b]-O[a])*t);Wt.append(Wt[a]+(Wt[b]-Wt[a])*t);c.append(0);E[k]=len(P)-1
        return E[k]
    for t in T:
        s=[c[i]>=0 for i in t];m=sum(s)
        if m==3:o.append(list(t))
        elif m:
            k=s.index(True) if m==1 else s.index(False);a,b,d=t[k],t[(k+1)%3],t[(k+2)%3];x,y=mid(a,b),mid(a,d)
            o+= [[a,x,y]] if m==1 else [[x,b,d],[x,d,y]]
    return np.array(P),np.array(O),np.array(Wt),np.array(o)
def compact(P,O,Wt,T):
    u,inv=np.unique(T,return_inverse=True);return P[u],O[u],Wt[u],inv.reshape(-1,3)
def smoothm(P,T,k,it,keep=None):
    n=len(P);A=[set() for _ in range(n)]
    for a,b,c in T:A[a]|={b,c};A[b]|={a,c};A[c]|={a,b}
    for _ in range(it):
        Q=np.array([P[list(s)].mean(0) if s else P[i] for i,s in enumerate(A)]);P=P+(Q-P)*(k if keep is None else (k*keep)[:,None])
    return P
def subdiv(P,O,Wt,T):
    P=list(P);O=list(O);Wt=list(Wt);E={};o=[]
    def m(a,b):
        k=(min(a,b),max(a,b))
        if k not in E:P.append((P[a]+P[b])/2);O.append((O[a]+O[b])/2);Wt.append((Wt[a]+Wt[b])/2);E[k]=len(P)-1
        return E[k]
    for a,b,c in T:x,y,z=m(a,b),m(b,c),m(c,a);o+=[[a,x,z],[x,b,y],[z,y,c],[x,y,z]]
    return np.array(P),np.array(O),np.array(Wt),np.array(o)
X,Y,Z=FIST.T;ax=np.abs(X)
wb=lambda *n:sum(RW[:,BI[k]] for k in n)
arm=wb('uparmL','forearmL','handL','uparmR','forearmR','handR');leg=wb('thighL','shinL','footL','thighR','shinR','footR')
torso=(arm<.9)&(wb('head')<.5)
# Each piece is the body skin, smoothed and pushed out, then cut along a line measured on the finished cloth.
ta,tb=H('upperleg01.L'),H('lowerleg01.L');td=unit(tb-ta)
dH=H('upperleg01.L')[1]-86.11;dS=H('upperarm01.L')[1]-132.1
def shirtc(P):
    ax,Y,Z=np.abs(P[:,0]),P[:,1]-dS,P[:,2];front=Z>-1.2
    neck=np.where(front,np.hypot(ax/7.4,np.minimum(0,Y-141)/13.5),np.hypot(ax/7.4,np.minimum(0,Y-141.5)/5.5))-1
    armh=15.2-np.clip((Y-113)/11,0,1)**.8*2.6-ax+np.where(Y<113,(113-Y)*2,0)
    return np.minimum.reduce([P[:,1]-95.6-dH,neck*6,armh])
def shortc(P):
    al=((np.c_[np.abs(P[:,0]),P[:,1],P[:,2]]-ta)@td);return np.minimum(99+dH-P[:,1],22.5-al)
EY=V2[sorted({i for g,f in F if g=='helper-l-eye' for i in f})].mean(0)
dY=EY[1]-154.8
bandc=lambda P:1.35-np.abs(P[:,1]-160.9-dY+(P[:,2]-5)*-.07)
sockc=lambda P:np.minimum(14.5-P[:,1],P[:,1]-5)
hairc=lambda P:P[:,1]-dY-np.where(P[:,2]>6.2,np.clip(157.2+(P[:,2]-6.2)*1.6,0,161.9),np.where(P[:,2]>3.0,155.6,np.clip(155.2+(P[:,2]-2.5)*.5,148.8,160)))
def browc(P):
    x=(np.abs(P[:,0])-EY[0]);t=np.clip((x+1.9)/4.3,0,1);y=EY[1]+2.05+.75*np.sin(t*2.3)-.35*t
    return np.minimum(np.minimum(x+1.9,2.5-x)*.9,(.40-.20*t)-np.abs(P[:,1]-y))
def lipc(P):
    x=np.abs(P[:,0])/2.45;up=MO[1]+.62*(1-x**2)*(1-.18*np.exp(-(x/.22)**2))+.25*x;lo=MO[1]-.95*(1-x**2)+.25*x
    return np.minimum(np.minimum(up-P[:,1],P[:,1]-lo),(1-x)*2)
mw=sorted({i for k in('oris05','oris01') for i,x in W[k] if x>.35});MO=FIST[mw].mean(0);lips=FIST[[i for i in mw if FIST[i,2]>12]];print('mouth',MO.round(2),lips.min(0).round(2),lips.max(0).round(2))
def garment(name,cf,ok,off,sm,slot,sub=0,flare=None,lo=-7,mask=None):
    c=np.where(ok,cf(FIST),-99);S0=body[(c[body]>lo).all(1)];P,O,w,T=compact(FIST,OPEN,RW,S0);u=np.unique(S0);P0=P.copy();n=N0[u]
    if sm:P=smoothm(P,T,.5,sm,None if mask is None else mask[u])
    if name=='shorts':P=smoothm(P,T,.5,160,(np.exp(-((P0[:,0]/8)**2+((P0[:,1]-84-dH)/9)**2))*(P0[:,2]>1))*.9)
    d=((P-P0)*n).sum(1)*(1 if name!='shorts' else 1);o=off if flare is None else off+flare[u];P=P+n*np.maximum(0,o-d)[:,None]
    for _ in range(sub):P,O,w,T=subdiv(P,P,w,T)
    P,O,w,T=cut(P,P,w,T,cf(P));P,O,w,T=compact(P,P,w,T);out['mesh'][name]=dict(slot=slot);save(name,P,None,w,T)
def save(name,P,O,w,T,blink=None,tight=None):
    ix=np.argsort(-w,axis=1)[:,:4];ww=np.take_along_axis(w,ix,1);ww/=ww.sum(1,keepdims=True);q=np.round(ww*255).astype(int);q[:,0]+=255-q.sum(1)
    s=np.abs(P).max()/32000;m=out['mesh'][name];m.update(s=float(s),v=b64(np.round(P/s).astype('<i2')),i=b64(T.astype('<u2')),j=b64(ix.astype('u1')),w=b64(q.astype('u1')))
    if blink is not None:
        mv=np.where(np.abs(blink).max(1)>.01)[0];m.update(bi=b64(mv.astype('<u2')),bv=b64(np.round(blink[mv]/s).astype('<i2')))
    if O is not None:
        mv=np.where(np.abs(O-P).max(1)>.02)[0];m.update(oi=b64(mv.astype('<u2')),ov=b64(np.round((O-P)[mv]/s).astype('<i2')))
        if tight is not None:mv=np.where(np.abs(tight-P).max(1)>.02)[0];m.update(ti=b64(mv.astype('<u2')),tv=b64(np.round((tight-P)[mv]/s).astype('<i2')))
    print(name,len(P),len(T))
headv=wb('head')>.9
al=((np.c_[ax,Y,Z]-ta)@td)
garment('shirt',shirtc,torso,.75,26,'top',sub=1,mask=np.clip((127+dS-Y)/12,.06,1))
garment('shorts',shortc,arm<.3,1.15,55,'short',sub=1,mask=np.clip((101+dH-Y)/9,.04,1),flare=np.clip(al/22,0,1)*1.5)
garment('sock',sockc,wb('footL','footR','shinL','shinR')>.9,.4,2,'sock')
faceok=headv&(Z>8)
shirt=np.where(torso,shirtc(FIST),-99);hem=22.5-al
cov=np.maximum.reduce([np.minimum(shirt-4,Y-103-dH),np.where((98.5+dH-Y>1.6)&(hem>10)&(arm<.3),1,-1)*1.0,np.where((Y<7.5)&(leg>.9),1,-1)*1.0])
exec(open('head.py').read())
for k,pp in wear.items():
    for s in 'LR':
        v=np.concatenate([p[0] for p in pp]).copy();n=pp[0][1];o=0;ii=[]
        for p in pp:ii.append(p[2]+o);o+=len(p[0])
        v,n2,ix=weld(v,np.concatenate([p[1] for p in pp]),np.concatenate(ii))
        if s=='R':v[:,0]*=-1;n2=n2*[-1,1,1];ix=ix[:,::-1]
        out['mesh'][k+s]=dict(slot={'shoe_sole':'sole','shoe_upper':'shoe','shoe_lace':'lace'}[k],rigid='foot'+s,**pack(v,n2,ix))
Jn={'hip':(H('upperleg01.L')+H('upperleg01.R'))/2,'belly':H('spine04'),'chest':H('spine02'),'neck':H('neck01'),'head':H('head')}
for s in SIDES:Jn.update({'clav'+s:H('clavicle.'+s),'uparm'+s:H('upperarm01.'+s),'forearm'+s:H('lowerarm01.'+s),'hand'+s:GR[s]['wrist'],'thigh'+s:H('upperleg01.'+s),'shin'+s:H('lowerleg01.'+s),'foot'+s:H('foot.'+s)})
out['bones']=B;out['J']={k:v.round(3).tolist() for k,v in Jn.items()};out['grip']={s:{k:v.round(4).tolist() for k,v in GR[s].items()} for s in SIDES}
out['eye']=V2[sorted({i for g,f in F if g=='helper-l-eye' for i in f})].mean(0).round(2).tolist()
out['tex']={f:'data:image/'+('png' if f.endswith('png') else 'jpeg')+';base64,'+base64.b64encode(open(TEX+f,'rb').read()).decode() for f in sorted(os.listdir(TEX))}
open('../app/src/main/assets/web/avatar-data.js','w').write('/* Body, skin, hair, brows and eyes: MakeHuman (CC0). Gear and shoes: modelled in Sculta. Beard: grown by head.py. Packed by data.py. */\nconst AV='+js.dumps(out,separators=(',',':'))+';\n')
print(os.path.getsize('../app/src/main/assets/web/avatar-data.js')//1024,'KB')
