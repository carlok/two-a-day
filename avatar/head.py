# The head: photo skin (MakeHuman, CC0), brows, lashes, hair and eyes from the same set, and a short beard grown here.
from PIL import Image,ImageFilter
D='mhdata/package/public/data/';TEX='tex/';os.makedirs(TEX,exist_ok=True);rng=np.random.default_rng(3)
ft=np.array([t for (h,f),q in zip(F,FT) if h=='body' for t in ([q[0],q[1],q[2]],[q[0],q[2],q[3]])])
keepf=~(cov[body]>0).all(1);uvc=VT[ft].mean(1);ishead=(uvc[:,0]>.64)&(uvc[:,1]<.84)&(uvc[:,1]>.14)&(wb('head','neck','chest')[body].min(1)>.5)
CR=(.635,.135,1.0,.835)  # the face island: u0,v0,u1,v1
u16=lambda a:b64(np.round(np.clip(a,0,1)*65535).astype('<u2'))
def skinpart(name,sel,slot,crop=None):
    tv=body[sel];tt=ft[sel];key=np.stack([tv.ravel(),tt.ravel()],1);u,inv=np.unique(key,axis=0,return_inverse=True);T2=inv.reshape(-1,3);vi,ti=u[:,0],u[:,1]
    out['mesh'][name]=dict(slot=slot);save(name,FIST[vi],OPEN[vi],RW[vi],T2,BLINK[vi],TIGHT[vi]);uv=VT[ti].copy()
    if crop:uv=(uv-[crop[0],crop[1]])/[crop[2]-crop[0],crop[3]-crop[1]]
    out['mesh'][name].update(n=b64(np.round(N0[vi]*127).astype('i1')),uv=u16(uv))
skinpart('skin',keepf&~ishead,'skin');skinpart('face',keepf&ishead,'face',CR)
# ---- where the beard grows
JW=MO.copy()
def beardmask(P):
    """about 1 inside, 0 at the edge, negative outside (cm)"""
    x=np.abs(P[:,0]);y=P[:,1]-MO[1];z=P[:,2]-MO[2]
    back=-z                                        # distance behind the lips
    top=np.interp(back,[-2,0.5,2.2,4.2,6.5,8.6,10.5],[-.1,-.1,-.5,.3,2.4,6.2,9.5])     # cheek line, rising to the sideburn
    bottom=np.interp(back,[-2,2,5,8,11],[-7.2,-7.0,-6.2,-3.6,-.6])
    cheek=np.minimum(top-y,y-bottom);cheek=np.minimum(cheek,(np.where(y>3.2,9.7,np.interp(y,[-3,0,3.2],[6.3,7.2,8.9]))-back)*1.2)
    must=np.minimum.reduce([(2.05-.18*x)-y,y-.25-np.maximum(0,.55-x)*.25,(3.3-x)]) # moustache
    side=np.minimum(3.9-np.abs(x-3.9)*1.0-0*y,np.minimum(2.0-y,y+3))-1.9               # joins it to the chin round the mouth
    near=(4.2-back)*1.2;m=np.maximum(np.maximum(cheek,np.minimum(must,near)),np.minimum.reduce([side,2.0-y,near]))
    xx=x/2.55;lip=np.where(back<3.2,np.minimum((.95*(1-xx**2)+.35*xx)-y,y-(-1.25*(1-xx**2)+.35*xx)),-9)   # leave the lips bare
    return np.minimum(m,-lip*1.5-.05)
# ---- face picture: upscale, then paint the beard shadow and the roots of the hair
im=Image.open(D+'skins/young_caucasian_male/textures/young_lightskinned_male_diffuse.png').convert('RGB');S5=512
im.resize((1024,1024),Image.LANCZOS).save(TEX+'skin.jpg',quality=84)
RX,RY=832,1596
box=(CR[0]*S5,(1-CR[3])*S5,CR[2]*S5,(1-CR[1])*S5)
hi=im.resize((RX,RY),Image.LANCZOS,box=box).filter(ImageFilter.UnsharpMask(5,70,2));A=np.asarray(hi).astype(float)/255
pos=np.full((RY,RX,3),np.nan)
for tv,tt in zip(body[ishead],ft[ishead]):
    q=(VT[tt]-[CR[0],CR[1]])/[CR[2]-CR[0],CR[3]-CR[1]];X2=q[:,0]*RX-.5;Y2=(1-q[:,1])*RY-.5
    x0,x1=int(max(0,np.floor(X2.min())-1)),int(min(RX-1,np.ceil(X2.max())+1));y0,y1=int(max(0,np.floor(Y2.min())-1)),int(min(RY-1,np.ceil(Y2.max())+1))
    gx,gy=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));d=(Y2[1]-Y2[2])*(X2[0]-X2[2])+(X2[2]-X2[1])*(Y2[0]-Y2[2])
    if abs(d)<1e-9:continue
    a=((Y2[1]-Y2[2])*(gx-X2[2])+(X2[2]-X2[1])*(gy-Y2[2]))/d;b=((Y2[2]-Y2[0])*(gx-X2[2])+(X2[0]-X2[2])*(gy-Y2[2]))/d;c=1-a-b;ok=(a>-.06)&(b>-.06)&(c>-.06)
    P3=a[...,None]*FIST[tv[0]]+b[...,None]*FIST[tv[1]]+c[...,None]*FIST[tv[2]];pos[y0:y1+1,x0:x1+1][ok]=P3[ok]
good=~np.isnan(pos[...,0]);PP=pos[good]
noise=lambda s:np.asarray(Image.fromarray((rng.random((RY//s,RX//s))*255).astype('u1')).resize((RX,RY),Image.BICUBIC)).astype(float)/255
n1=noise(2);n2=noise(7)
bm=np.zeros((RY,RX));bm[good]=np.clip(beardmask(PP)/.9+.25,0,1);bm=bm*(.72+.5*(n1-.5)+.35*(n2-.5))
HC=np.array([.30,.195,.125])
A=A*(1+.05*(n1-.5))[...,None];A=A*(1-np.clip(bm,0,1)[...,None]*.78)+HC*np.clip(bm,0,1)[...,None]*.78
sc=np.zeros((RY,RX));yh=PP[:,1]-dY;zz=PP[:,2];sc[good]=np.clip((yh-np.where(zz>6.5,162.3,np.where(zz>3.2,159.5,np.clip(154.5+(zz-2)*.9,149.5,160))))/1.2,0,1)*np.where((np.abs(PP[:,0])>7.2)&(yh<158.5),0,1)
A=A*(1-sc[...,None]*.8)+HC*.8*sc[...,None]*.8
Image.fromarray((np.clip(A,0,1)*255).astype('u1')).save(TEX+'face.jpg',quality=86)
# ---- proxies that sit on the head
def proxy(name,path,slot,blink=False,split=False,clear=None):
    d=js.load(open(D+path));m=d['metadata'];ref=np.array(d['ref_vIdxs']);w=np.array(d['weights']);off=np.array(d['offsets'])
    Pm=(V[ref]*w[...,None]).sum(1)+off;Pf=fix(Pm);BD=(BLINK[ref]*w[...,None]).sum(1);uv=np.array(d['uvs'][0]).reshape(-1,2);f=d['faces'];i=0;tr=[];tu=[]
    nuv=len(d['uvs'])
    while i<len(f):
        t=f[i];i+=1;q=4 if t&1 else 3;vs=f[i:i+q];i+=q
        if t&2:i+=1
        if t&4:i+=nuv
        us=None
        if t&8:us=f[i:i+q];i+=q*nuv
        if t&16:i+=1
        if t&32:i+=q
        if t&64:i+=1
        if t&128:i+=q
        for a in ([0,1,2],[0,2,3])[:q-2] if q==4 else ([0,1,2],):tr.append([vs[k] for k in a]);tu.append([us[k] for k in a])
    tr=np.array(tr);tu=np.array(tu);N1=nrm(Pf,tr);key=np.stack([tr.ravel(),tu.ravel()],1);u,inv=np.unique(key,axis=0,return_inverse=True);T2=inv.reshape(-1,3);P=Pf[u[:,0]];UV=uv[u[:,1]];nn=N1[u[:,0]]
    if clear is not None: # drop faces that only show the see-through part of the picture
        al=np.asarray(Image.open(clear).convert('RGBA'))[...,3];q=uv[tu].mean(1);h2,w2=al.shape;seen=al[np.clip(((1-q[:,1])*h2).astype(int),0,h2-1),np.clip((q[:,0]*w2).astype(int),0,w2-1)]>128;T2=T2[seen]
    def put(nm,sel):
        t=T2[sel];k,iv=np.unique(t,return_inverse=True);ww=np.zeros((len(k),len(B)));ww[:,BI['head']]=1;out['mesh'][nm]=dict(slot=slot)
        save(nm,P[k],None,ww,iv.reshape(-1,3),BD[u[k,0]] if blink else None);out['mesh'][nm].update(n=b64(np.round(nn[k]*127).astype('i1')),uv=u16(UV[k]))
    if split:
        cx=P[T2].mean(1)[:,0];put('leye',cx>0);put('reye',cx<0)
    else:put(name,np.ones(len(T2),bool))
    return Pf
HS=os.environ.get('HAIRCUT','short01');proxy('hair',f'proxies/hair/{HS}/{HS}.json','hair');proxy('brows','proxies/eyebrows/eyebrow009/eyebrow009.json','brow')
ep=proxy('eyes','proxies/eyes/HighPolyEyes/HighPolyEyes.json','eye',split=True,clear=D+'proxies/eyes/HighPolyEyes/textures/brownlight_eye.png');ec=[ep[ep[:,0]>0].mean(0),ep[ep[:,0]<0].mean(0)];out['eyes']=[e.round(3).tolist() for e in ec]
LT=[p for p in('eyelashes02','eyelashes03','eyelashes04') if os.path.isdir(D+f'proxies/eyelashes/{p}/textures')]
if LT:proxy('lash',f'proxies/eyelashes/{LT[0]}/{LT[0]}.json','lash',blink=True)
def tint(src,dst,lo,hi,size=512,gain=1.0):
    a=np.asarray(Image.open(src).convert('RGBA').resize((size,size),Image.LANCZOS)).astype(float)/255;l=a[...,:3].mean(-1);al=a[...,3];l=(l-l[al>.5].min())/(np.ptp(l[al>.5])+1e-6);l=np.clip(l,0,1)[...,None]
    a[...,:3]=np.array(lo)*(1-l)+np.array(hi)*l;a[...,3]=np.clip(al*gain,0,1);Image.fromarray((np.clip(a,0,1)*255).astype('u1')).save(dst,optimize=True)
tint(D+f'proxies/hair/{HS}/textures/{HS}_diffuse.png',TEX+'hair.png',(.17,.10,.055),(.98,.70,.46))
tint(D+'proxies/eyebrows/eyebrow009/textures/eyebrow009.png',TEX+'brow.png',(.17,.10,.06),(.30,.19,.12),256,.95)
Image.open(D+'proxies/eyes/HighPolyEyes/textures/brownlight_eye.png').convert('RGB').resize((256,256),Image.LANCZOS).save(TEX+'eye.jpg',quality=88)
if LT:
    g=[f for f in os.listdir(D+f'proxies/eyelashes/{LT[0]}/textures')][0];tint(D+f'proxies/eyelashes/{LT[0]}/textures/{g}',TEX+'lash.png',(.1,.06,.04),(.16,.1,.07),256)
# ---- the beard: thin shells with hair strands cut out of them
bmv=beardmask(FIST);sel=(bmv[body]>-2.5).any(1)&ishead;P,O,w,T=compact(FIST,OPEN,RW,body[sel]);P0,w0,T0=P,w,T;P0=P0+(smoothm(P0,T0,.5,2)-P0)*.7
nb=nrm(P0,T0);mb=np.clip(beardmask(P0)/1.0,-1,1.15);t0=T0[(mb[T0]>-.25).any(1)];k,iv=np.unique(t0,return_inverse=True);P0,w0,nb,mb=P0[k],w0[k],nb[k],mb[k];T0=iv.reshape(-1,3)
LAY=6;PL=[];TL=[];WL=[];NL=[];UL=[];CL=[]
ang=np.arctan2(P0[:,0],P0[:,2]-4)*9.5;down=np.array([0,-1,.25])
for q in range(LAY):
    h=(q+.6)/LAY*.46*np.clip(mb*.8+.35,.15,1);PL.append(P0+nb*h[:,None]+down*(h**2*.55)[:,None]);TL.append(T0+q*len(P0));WL.append(w0);NL.append(nb)
    UL.append(np.c_[ang/5.2,(P0[:,1]-.85*P0[:,2]+h*.9)/5.2]);CL.append(np.clip((mb*.75+.62)*(1.06-.62*q/(LAY-1)),0,1))
P=np.concatenate(PL);T=np.concatenate(TL);out['mesh']['beard']=dict(slot='beard');save('beard',P,None,np.concatenate(WL),T)
UV=np.concatenate(UL);UV-=UV.min(0);out['mesh']['beard'].update(n=b64(np.round(np.concatenate(NL)*127).astype('i1')),uv=b64((UV/8*65535).astype('<u2')),us=8,a=b64(np.round(np.concatenate(CL)*255).astype('u1')))
# strands: short strokes, mostly pointing down, each with its own tone
N2=256;AL=np.zeros((N2,N2));TN=np.zeros((N2,N2))
for _ in range(5200):
    x,y=rng.random(2)*N2;a=np.radians(-90+rng.normal(0,17));l=rng.uniform(7,20);tn=rng.random();st=rng.uniform(.55,1)
    for s in np.linspace(0,1,int(l*2)):
        X3,Y3=(x+np.cos(a)*l*s)%N2,(y-np.sin(a)*l*s)%N2;i0,j0=int(Y3),int(X3);v=st*(1-abs(2*s-1)**3)
        for di,dj,g in((0,0,1),(0,1,.45)):
            i,j2=(i0+di)%N2,(j0+dj)%N2
            if v*g>AL[i,j2]:AL[i,j2]=v*g;TN[i,j2]=tn
col=np.array([.20,.125,.075])*(1-TN[...,None])+np.array([.50,.33,.20])*TN[...,None]
Image.fromarray((np.clip(np.dstack([col,AL]),0,1)*255).astype('u1')).save(TEX+'strand.png',optimize=True)
print('textures',{f:os.path.getsize(TEX+f)//1024 for f in os.listdir(TEX)})
