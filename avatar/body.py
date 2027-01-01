# Loads the MakeHuman base mesh and shapes it: a fit young European man with a slight smile, eyes open and shut.
import json,re,os,numpy as np
MH='mh/'
V=[];F=[];VT=[];FT=[];g=None
for l in open(MH+'base.obj'):
    if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '):g=l[2:].strip()
    elif l.startswith('vt '):VT.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('f '):F.append((g,[int(t.split('/')[0])-1 for t in l.split()[1:]]));FT.append([int(t.split('/')[1])-1 for t in l.split()[1:]])
V=np.array(V);VT=np.array(VT)
def tgt(f,k,V=V):
    for l in open(MH+f):
        if l[0]=='#' or not l.strip():continue
        p=l.split();V[int(p[0])]+=k*np.array([float(x) for x in p[1:4]])
tgt('caucasian-male-young.target',1)
tgt('universal-male-young-maxmuscle-averageweight.target',.5);tgt('universal-male-young-averagemuscle-averageweight.target',.5)
SMILE=json.loads(os.environ.get('SMILE','{"mouth-corner-puller":0.8,"mouth-retraction":0.1,"eyebrows-left-up":0.2,"eyebrows-right-up":0.2,"eye-left-opened-up":0.25,"eye-right-opened-up":0.25}'))
for t,k in SMILE.items():tgt(f'ex-caucasian-{t}.target',k)
VB=V.copy()
for t in('eye-left-closure','eye-right-closure'):tgt(f'ex-caucasian-{t}.target',.95,VB)
SK=json.load(open(MH+'default.mhskel'));J={k:V[v].mean(0) for k,v in SK['joints'].items()}
W=json.load(open(MH+'default_weights.mhw'))['weights']
H=lambda b:J[SK['bones'][b]['head']];T=lambda b:J[SK['bones'][b]['tail']]
