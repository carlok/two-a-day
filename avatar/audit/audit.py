"""Measures what capture.py kept: the drawn body and gear, frame by frame, against geometry and mechanics.

    python3 audit.py OUT [move ids]       # a table, and OUT/audit.json with every number and where in the move it happens

inside     one part of the body in another, on the skinned surface (generalised winding number; depth to the surface)
gear       gear in the body, or the body in gear, bench, bike, floor
hold       a hand that should hold something and does not touch it
slide      a foot or a hand that carries weight and moves over the floor
balance    the forces this movement needs (Newton and Euler, 15 segments with the masses of de Leva 1996, plus the gear), against what
           his contacts can give (they push, with friction; only a hand round a fixed bar pulls). What is left over is said as the
           distance, in cm, between where he is held up and where he would have to be. In the air, he must fall.
"""
import glob, json, os, pickle, sys
import numpy as np
from multiprocessing import Pool
from numba import njit, prange
from scipy.optimize import nnls
from scipy.spatial import cKDTree
from scipy.ndimage import label
import trimesh
OUT = sys.argv[1]; S = pickle.load(open(f'{OUT}/shape.pkl', 'rb')); BN = S['bones']; IX = {b: i for i, b in enumerate(BN)}; LAB = S['bone']; FACE = S['faces'].astype(np.int64)
GROUP = {'head': ['head', 'neck'], 'trunk': ['pelvis', 'belly', 'chest', 'clavL', 'clavR'], 'low trunk': ['pelvis', 'belly'], 'chest': ['chest'], **{f'{g}{s}': [f'{b}{s}' for b in bs] for s in 'LR' for g, bs in
         {'upper arm': ['uparm'], 'forearm': ['forearm'], 'hand': ['hand'], 'arm': ['uparm', 'forearm'], 'thigh': ['thigh'], 'shin': ['shin'], 'foot': ['foot', 'toe'], 'leg': ['thigh', 'shin']}.items()}}
MASK = {g: np.isin(LAB, [IX[b] for b in bs]) for g, bs in GROUP.items()}; TRI = {g: FACE[m[FACE].all(1)] for g, m in MASK.items()}
rng = np.random.default_rng(1)
def some(g, n): i = np.where(MASK[g])[0]; return i if len(i) <= n else np.sort(rng.choice(i, n, replace=False))
PICK = {g: some(g, 260) for g in GROUP}
# who may not be in whom. Flesh gives way, so some pairs get more room: a folded thigh on the belly, a calf on its own thigh.
# How deep two shapes may be in each other, in cm. The figure is stiff, a body is not: where skin lies on skin both sides give, a thumb's width together.
SKIN, GRIP = 1.8, 1.6
MORE = {('side-plank', 'thighL in thighR'): 5, # he lies on his side with one leg on the other: the thighs flatten
        ('kb-highpull', 'kettlebell in armL'): 2, ('kb-highpull', 'kettlebell in armR'): 2} # the bell leans on both forearms
OTHER = {'L': 'R', 'R': 'L'}; PAIRS = []
for s in 'LR':
    o = OTHER[s]
    for a in ('hand', 'forearm'): PAIRS += [(f'{a}{s}', t, SKIN) for t in ('head', 'trunk', 'thighL', 'thighR', 'shinL', 'shinR')]
    PAIRS += [(f'hand{s}', f'arm{o}', SKIN), (f'forearm{s}', f'forearm{o}', SKIN), (f'upper arm{s}', 'head', 2), (f'thigh{s}', 'chest', 3), (f'shin{s}', f'leg{o}', SKIN), (f'foot{s}', f'leg{o}', SKIN), (f'foot{s}', f'foot{o}', .8), (f'foot{s}', 'trunk', 1.5), (f'foot{s}', f'thigh{s}', 2)]
PAIRS += [('thighL', 'thighR', 2.8), ('handL', 'handR', 1.5), ('head', 'armL', 2), ('head', 'armR', 2)]

@njit(parallel=False, fastmath=True, cache=True)
def winding(P, A, B, C):
    """How often a surface goes round a point: about 1 inside, 0 outside, also when it has holes."""
    o = np.zeros(len(P))
    for i in range(len(P)):
        t = 0.
        for k in range(len(A)):
            ax, ay, az = A[k, 0] - P[i, 0], A[k, 1] - P[i, 1], A[k, 2] - P[i, 2]; bx, by, bz = B[k, 0] - P[i, 0], B[k, 1] - P[i, 1], B[k, 2] - P[i, 2]; cx, cy, cz = C[k, 0] - P[i, 0], C[k, 1] - P[i, 1], C[k, 2] - P[i, 2]
            a = np.sqrt(ax * ax + ay * ay + az * az); b = np.sqrt(bx * bx + by * by + bz * bz); c = np.sqrt(cx * cx + cy * cy + cz * cz)
            d = ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx); e = a * b * c + (ax * bx + ay * by + az * bz) * c + (bx * cx + by * cy + bz * cz) * a + (cx * ax + cy * ay + cz * az) * b
            t += np.arctan2(d, e)
        o[i] = t / 2 / np.pi
    return o
def sunk(P, V, g, off=None):
    """The deepest of the points P in part g, in cm, and where."""
    T = TRI[g]; Q = V[MASK[g]]; near = np.all((P > Q.min(0) - .5) & (P < Q.max(0) + .5), 1)
    if not near.any(): return 0, None
    p = P[near]; w = winding(p, V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]); p = p[w > .55]
    if not len(p): return 0, None
    d, _ = cKDTree(Q).query(p); k = d.argmax(); return float(d[k]), p[k]
class Field:
    """Distance to a piece of gear, negative inside, on a grid in its own frame."""
    def __init__(s, v, f):
        m = trimesh.Trimesh(v, f); m.merge_vertices(); s.lo = m.bounds[0] - 3; hi = m.bounds[1] + 3; s.h = max(.35, float((hi - s.lo).max()) / 150); n = np.ceil((hi - s.lo) / s.h).astype(int) + 1; s.n = n
        g = np.stack(np.meshgrid(*[s.lo[i] + s.h * np.arange(n[i]) for i in range(3)], indexing='ij'), -1).reshape(-1, 3); pts, _ = trimesh.sample.sample_surface(m, 60000, seed=1); s.pts = pts[:: 60000 // 500]
        d = cKDTree(pts).query(g, workers=1)[0].reshape(n); t = np.asarray(m.triangles); wall = d < s.h * 1.8; part, _ = label(~wall); inside = (part != part[0, 0, 0]) & ~wall # far from the surface the sign is that of the whole region
        for c in np.unique(part[inside]): k = np.argmax(part == c); inside[part == c] = abs(winding(g[k:k + 1], t[:, 0].copy(), t[:, 1].copy(), t[:, 2].copy())[0]) > .5
        w = winding(g[wall.ravel()], t[:, 0].copy(), t[:, 1].copy(), t[:, 2].copy()); inside[wall] = np.abs(w) > .5; s.d = np.where(inside, -d, d).astype('f4')
    def __call__(s, p):
        x = (p - s.lo) / s.h; ok = np.all((x >= 0) & (x < s.n - 1.001), 1); o = np.full(len(p), 9.); x = x[ok]; i = x.astype(int); t = x - i; r = np.zeros(len(x))
        for c in np.ndindex(2, 2, 2): r += s.d[i[:, 0] + c[0], i[:, 1] + c[1], i[:, 2] + c[2]] * np.prod(np.where(c, t, 1 - t), 1)
        o[ok] = r; return o
def field(k): v, i = S['gear'][k]; return k, Field(v.astype(float), i.astype(int))
def fields():
    f = f'{OUT}/fields.pkl'
    if not os.path.exists(f):
        with Pool() as p: pickle.dump(dict(p.imap_unordered(field, S['gear'])), open(f, 'wb'))
    return pickle.load(open(f, 'rb'))
# ---- masses: share of the body, and where along the bone (de Leva 1996, men)
SEG = [('pelvis', 'pelvis', None, .1117, 2), ('belly', 'belly', None, .1633, 6), ('chest', 'chest', None, .1596, 20), ('head', 'head', None, .0694, 7)]
for s in 'LR': SEG += [('ua', f'uparm{s}', f'forearm{s}', .0271, .5772), ('fa', f'forearm{s}', f'hand{s}', .0162, .4574), ('ha', f'hand{s}', None, .0061, 7), ('th', f'thigh{s}', f'shin{s}', .1416, .4095), ('sh', f'shin{s}', f'foot{s}', .0433, .4459), ('ft', f'foot{s}', None, .0137, 5)]
KG = {'dumbbell': 8, 'kettlebell': 12, 'stick': .4, 'barbell': 30}; BODY = 75.; G = 981.
HOLD = {'db2': 'LR', 'db1': 'N', 'kb': 'N', 'dbm': 'LR', 'kba': '', 'kbm': 'LR', 'stick': 'LR', 'stickN': 'LR', 'bar': 'LR', 'barH': 'LR', 'rack': 'LR'}
def smooth2(x, d, cut=6.):
    """Second derivative round the loop, without what is faster than a body moves."""
    n = len(x); f = np.fft.rfftfreq(n, d / n); F = np.fft.rfft(x, axis=0); w = np.exp(-(f / cut) ** 4); return np.fft.irfft(-(2 * np.pi * f)[:, None] ** 2 * (F * w[:, None]), n, axis=0), np.fft.irfft(F * w[:, None], n, axis=0)
def audit(id):
    r = pickle.load(open(f'{OUT}/{id}.pkl', 'rb')); FLD = fields(); n, d = r['n'], r['d']; VV = r['V'].astype('f4') / 100; B = r['B']; gear = [k for k in S['gear']]; gear = gear + ['bike_pedal2']; bad = {}; per = {}
    def note(kind, what, v, lim, f, **k):
        lim = MORE.get((id, what), lim)
        if v > lim and v > bad.get((kind, what), {'v': 0})['v']: bad[(kind, what)] = dict(v=round(float(v), 2), at=round(f / n, 2), lim=lim, **k)
        if v > lim: per[(kind, what)] = per.get((kind, what), 0) + 1
    step = max(1, n // 40); ids = list(S['gear'])
    def world(M, p): return p @ M[:3, :3].T + M[:3, 3]
    def local(M, p): return (p - M[:3, 3]) @ M[:3, :3]
    hands = MASK['handL'] | MASK['handR']; fore = MASK['forearmL'] | MASK['forearmR']; rows = []; shown = None
    for f in range(0, n, step):
        V = VV[f].astype(float); gm = {k: np.array(m).reshape(4, 4).T for k, m in zip(r['names'], r['G'][f]) if m}
        for a, b, lim in PAIRS: v, p = sunk(V[PICK[a]], V, b); note('inside', f'{a} in {b}', v, lim, f)
        low = 0.4 if any(k.startswith('mat') for k in gm) else 0
        for g in ('head', 'trunk', 'handL', 'handR', 'forearmL', 'forearmR', 'upper armL', 'upper armR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'):
            note('gear', f'{g} in the floor', -V[MASK[g]][:, 1].min(), 1 if g[:4] in ('foot', 'hand') else 1.5, f)
        for k, M in gm.items():
            name = k.split('_')[0]; F = FLD['bike_pedal' if k == 'bike_pedal2' else k]
            if name == 'mat': continue
            soft = name in ('bench', 'bike'); skip = None if soft else hands
            if name in ('dumbbell', 'kettlebell', 'barbell', 'stick'): note('gear', f'{name} in the floor', -world(M, F.pts)[:, 1].min(), .6, f)
            dist = F(local(M, V))
            for g in ('head', 'trunk', 'forearmL', 'forearmR', 'upper armL', 'upper armR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', *(('handL', 'handR') if soft else ())):
                note('gear', f'{g} in the {k.replace("_", " ") if soft else name}', -dist[MASK[g]].min(), 2.5 if soft and g[:4] not in ('foot', 'hand') else GRIP, f)
            if not soft:
                P = world(M, F.pts)
                for g in ('head', 'trunk', 'thighL', 'thighR', 'shinL', 'shinR', 'armL', 'armR'): v, p = sunk(P, V, g); note('gear', f'{name} in {g}', v, 2 if r['e'] in ('stickN', 'barH') else GRIP, f)
    # hands on what they hold
    want = HOLD.get(r['e'], ''); held = {}
    grips = {s: np.full(n, 99.) for s in 'LR'}
    for f in range(0, n, step):
        V = VV[f].astype(float); gm = [(k, np.array(m).reshape(4, 4).T) for k, m in zip(r['names'], r['G'][f]) if m and k.split('_')[0] in ('dumbbell', 'kettlebell', 'barbell', 'stick', 'rack', 'bike') and k not in ('bike_prop', 'bike_propd')]
        for s in 'LR': grips[s][f] = min([FLD['bike_pedal' if k == 'bike_pedal2' else k](local(M, V[MASK['hand' + s]])).min() for k, M in gm] or [99])
    used = {s: grips[s][::step] for s in 'LR'}; want = '' if id == 'kb-around' else want; near = min('LR', key=lambda s: used[s].mean())
    for s in {'LR': 'LR', 'N': near}.get(want, 'LR' if r['bike'] else ''): k = used[s].argmax(); note('hold', f'hand{s} off its {r["e"] or "handlebar"}', used[s][k], 1.2, k * step)
    if r['e'] == 'kba' or id == 'kb-around': m = np.minimum(used['L'], used['R']); note('hold', 'nobody holds the kettlebell', m.max(), 1.2, m.argmax() * step)
    # what should stand and slides: how far the skin that touches the floor travels while it touches. A shoe that rolls over its heel or its ball does not slide
    for c, g in enumerate(('footL', 'footR', 'handL', 'handR')):
        on = np.array(r['on'])[:, c].astype(bool); X = VV[:, MASK[g]]
        if not on.any(): continue
        f0 = int(on.argmin()); at = np.zeros(2); seen = [at]; worst = (0, 0)
        for k in range(n):
            a, b = (f0 + k) % n, (f0 + k + 1) % n
            if on[a] and on[b]: low = (X[a, :, 1] < X[a, :, 1].min() + .6) & (X[b, :, 1] < X[b, :, 1].min() + .6); at = at + ((X[b] - X[a])[low][:, [0, 2]].mean(0) if low.any() else 0); seen.append(at); q = np.array(seen); worst = max(worst, (float(np.linalg.norm(np.ptp(q, 0))), b))
            else: at = np.zeros(2); seen = [at]
        note('slide', f'{g} over the floor', worst[0], 1.5, worst[1])
    # mechanics
    X, M = [], []
    for _, b, e, m, k in SEG: p = B[:, IX[b], :3, 3].astype(float); X.append(p + (B[:, IX[e], :3, 3] - p) * k if e else p + B[:, IX[b], :3, 0] * k); M.append(m * BODY)
    for j, k in enumerate(r['names']):
        nm = k.split('_')[0]
        if nm in KG and k in ('dumbbell_eq', 'kettlebell_eq', 'stick_eq', 'barbell_eq') and r['G'][0][j]: X.append(np.array([np.array(r['G'][f][j]).reshape(4, 4).T @ [*S['gear'][k][0].mean(0), 1] for f in range(n)])[:, :3]); M.append(KG[nm])
    X = np.array(X); M = np.array(M); A = []; XS = []
    for x in X: a, x2 = smooth2(x, d); A.append(a); XS.append(x2)
    A, XS = np.array(A), np.array(XS); tot = M.sum(); com = np.einsum('s,sfc->fc', M, XS) / tot; off = np.zeros(n); air = np.zeros(n, bool); way = [None] * n; need = np.einsum('s,sfc->fc', M, A) / tot + [0, G, 0]
    near_ = max(1, round(.35 / d * n)) # at a step or a hop he may be further off: the spin of each limb is not in this sum. While the feet hop and the hands stay down he swings over the hands, as in flight
    if not r['bike']:
        for f in range(n):
            V = VV[f].astype(float); pts, nor = [], []; c = V[:, 1] < 1.5; q = V[c]
            if len(q): u = np.linspace(0, 2 * np.pi, 24, endpoint=False); e = np.unique([(q[:, [0, 2]] @ [np.cos(t), np.sin(t)]).argmax() for t in u]); pts += list(q[e]); nor += [[0, 1, 0]] * len(e)
            fix = []
            for k, m in zip(r['names'], r['G'][f]):
                if not m: continue
                Mx = np.array(m).reshape(4, 4).T; nm = k.split('_')[0]
                if nm == 'bench' and k == 'bench_prop':
                    q = V[~hands | True]; D = FLD[k](local(Mx, q)); q = q[np.abs(D) < 1.5] if (np.abs(D) < 1.5).any() else q[D < 1.5]; q = np.concatenate([q, V[D < -1.5]]) if (D < -1.5).any() else q
                    if len(q): q = q[rng.permutation(len(q))[:60]]; h = .5; lo = local(Mx, q); g = np.stack([FLD[k](lo + h * np.eye(3)[i]) - FLD[k](lo - h * np.eye(3)[i]) for i in range(3)], 1); g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-9; pts += list(q); nor += list(g @ Mx[:3, :3].T)
                if nm in ('dumbbell', 'kettlebell', 'barbell'):
                    P = world(Mx, FLD[k].pts); P = P[P[:, 1] < 1]; P = P[:16]; pts += list(P); nor += [[0, 1, 0]] * len(P)
                if k == 'rack_metal': fix = [V[MASK['hand' + s]].mean(0) for s in 'LR']
            cols = []
            for p, nn in zip(pts, nor):
                nn = np.asarray(nn, float); t1 = np.cross(nn, [1, 0, 0] if abs(nn[0]) < .8 else [0, 0, 1]); t1 /= np.linalg.norm(t1) + 1e-9; t2 = np.cross(nn, t1)
                for t in (t1, -t1, t2, -t2): fo = nn + .8 * t; cols.append([*(fo * 60), *np.cross(p - com[f], fo)])
            for p in fix:
                for i in range(3):
                    for sg in (1, -1): fo = sg * np.eye(3)[i]; cols.append([*(fo * 60), *np.cross(p - com[f], fo)])
            fo = need[f] / G; T = np.einsum('s,sc->c', M, np.cross(XS[:, f] - com[f], A[:, f])) / tot / G; b = np.array([*(fo * 60), *T])
            if not cols: air[f] = True; off[f] = np.linalg.norm(fo) * 60; continue
            _, res = nnls(np.array(cols).T, b, maxiter=2000); off[f] = res
            p = np.array([q_ for q_ in pts]) if pts else com[f:f + 1]; z = com[f] - need[f] / max(need[f][1], 1) * com[f][1]; way[f] = [(f'{z[0]:.0f}', p[:, 0].min(), p[:, 0].max()), (f'{z[2]:.0f}', p[:, 2].min(), p[:, 2].max())] # where the weight comes down, and where he stands
        # a moment of imbalance is how people move; what lasts is not
        w = max(1, round(.15 / d * n)); held_ = np.array([np.min(np.take(off, range(f, f + w), mode='wrap')) for f in range(n)]); k = held_.argmax()
        if not air.any() or held_[k] > 0: note('balance', 'in the air but not falling' if air[k] else 'would topple' + (' (weight at x {} of {:.0f}..{:.0f}, z {} of {:.0f}..{:.0f})'.format(*way[k][0], *way[k][1]) if way[k] else ''), held_[k], 25 if air[k] else 30 if not np.array(r['on'])[k, :2].any() and np.array(r['on'])[k, 2:].any() and np.array(r['on'])[:, :2].any() else 10 if np.ptp(np.take(np.array(r['on'])[:, :2], range(k - near_, k + near_), axis=0, mode='wrap'), axis=0).any() else 7, k)
    return id, [dict(kind=a, what=b, share=round(per[(a, b)] / (n / step if a not in ('balance', 'slide', 'hold') else 1), 2), **v) for (a, b), v in bad.items()], dict(off=off.round(1).tolist(), air=float(air.mean()), grip={s: [round(float(used[s].min()), 1), round(float(used[s].max()), 1)] for s in 'LR'})
if __name__ == '__main__':
    ids = sys.argv[2:] or [os.path.basename(f)[:-4] for f in glob.glob(f'{OUT}/*.pkl') if os.path.basename(f) not in ('shape.pkl', 'fields.pkl')]; fields(); res = {}
    with Pool() as p:
        for id, bad, more in p.imap_unordered(audit, ids): res[id] = dict(bad=bad, **more)
    json.dump(res, open(f'{OUT}/audit.json', 'w')); score = lambda b: max([x['v'] / x['lim'] for x in b['bad']] or [0])
    for id in sorted(res, key=lambda i: -score(res[i])):
        if res[id]['bad']: print(f'{id:16}', '; '.join(f"{x['what']} {x['v']:.1f}@{x['at']:.2f}" + (f" ({x['share']:.0%})" if x['kind'] in ('inside', 'gear') else '') for x in sorted(res[id]['bad'], key=lambda x: -x['v'] / x['lim'])[:7]))
    print(sum(bool(r['bad']) for r in res.values()), 'of', len(res), 'moves have something to look at')
