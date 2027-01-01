"""Follows each planned move as closely as a human body can: joint ranges and solid limbs are hard limits, feet, hands and gear hold."""
import os; os.environ.setdefault('OMP_NUM_THREADS', '1'); os.environ.setdefault('VECLIB_MAXIMUM_THREADS', '1')
import json, sys, numpy as np, mujoco, mink, warnings
from multiprocessing import Pool
from human import *
from mink.limits import Limit, Constraint
warnings.filterwarnings('ignore')
I = json.load(open('intent.json')); SO3, SE3 = mink.SO3, mink.SE3
GEARXML = '<body name="gear" pos="0 1 .5"><freejoint name="gear"/><inertial pos="0 0 0" mass="1" diaginertia=".01 .01 .01"/>{}</body>'

TUNE = json.loads(__import__('os').environ.get('TUNE', 'null')) or {'stick-pass': dict(far=9, grip=3, gear=30, elbow=1., chest=20, more=22), 'kb-halo': dict(more=12, elbow=.06), 'chin-up': dict(arm=8, roll=.5, elbow=.2), **{k: dict(elbow=3.) for k in ('dead-hang', 'scap-pull', 'hang-knees')}} # both need, and train, more shoulder than most people have
HALF = ('kb-halo',) # one arm has to go over the head, which is found from one side only
ROUND = {'stick-around': 0, 'kb-halo': .5} # a circle whose way back is the way there, seen in a mirror, and where in the cycle the mirror stands
FLAT = {'plank': 'LR', 'side-plank': 'L', 'plank-up': 'LR'} # forearms that carry weight: they lie on the floor, and do not hover over it
class Anatomy(Limit):
    def __init__(s, H, more=0): s.more = more; s.H = H; m = H.model; s.dof = {k: m.jnt_dofadr[j] for k, j in H.jid.items()}; s.q = {k: m.jnt_qposadr[j] for k, j in H.jid.items()}
    def compute_qp_inequalities(s, cfg, dt):
        H, d, nv = s.H, cfg.data, cfg.model.nv; G, h = [], []; R = lambda b: d.xmat[H.bid[b]].reshape(3, 3).copy(); eps = 2e-3
        def add(g0, cols):
            for i, g in enumerate(g0):
                if g < -30: continue
                row = np.zeros(nv)
                for dof, g1 in cols: row[dof] = np.clip((g1[i] - g) * D / eps, -4, 4)
                if np.abs(row).max() < .05: continue
                G.append(row); h.append(np.clip((-g + s.more * (i == 2 and len(g0) == 3)) * D * .7, -.25, 9))
        C, P = R('chest'), R('pelvis')
        for S in 'LR':
            U, T = R('uparm' + S), R('thigh' + S); k = d.qpos[s.q['knee' + S]] / D; a, b = s.dof['shoulder' + S], s.dof['hip' + S]
            g0 = shoulder_g(C, U, S)[0]; cols = [(a + i, shoulder_g(C, U @ rot(np.eye(3)[i], eps), S)[0]) for i in range(3)]
            for n in ('clav_lift', 'clav_fwd'): ax = d.xaxis[H.jid[n + S]]; cols.append((s.dof[n + S], shoulder_g(C, rot(ax, eps) @ U, S)[0]))
            add(g0, cols); g0 = hip_g(P, T, S, k)[0]; add(g0, [(b + i, hip_g(P, T @ rot(np.eye(3)[i], eps), S, k)[0]) for i in range(3)] + [(s.dof['knee' + S], hip_g(P, T, S, k + eps / D)[0])])
        return Constraint(G=np.array(G), h=np.array(h)) if G else Constraint()

class Rest(mink.Task):
    """Skin that lies on something: its lowest points are at the height of the floor or the bench. A part with ! always lies there."""
    def __init__(s, H, part, mv, M):
        super().__init__(cost=np.array([1.]), gain=.6, lm_damping=.02); body = part.strip('!'); N = I['soft']['names']; J, W = np.array(I['soft']['J']), np.array(I['soft']['W']) / 255; own = np.where(J == N.index(body), W, 0).sum(1)
        k = np.where(own > (.05 if body == 'pelvis' else .5))[0]; k = k[:: max(1, len(k) // 900)]; J, W = J[k], W[k]; P = np.c_[np.array(I['soft']['P'])[k], np.ones(len(k))]; s.on = []
        for b in np.unique(J[W > .02]): w = np.where(J == b, W, 0).sum(1); A = np.array(I['inv'][N[b]]).reshape(4, 4, order='F'); s.on.append((N[b], w, (P @ A.T)[:, :3] / 100))
        b = mv['bench']; s.pad = None; s.y = .004 if mv['mat'] else 0; s.H = H
        if b: c = mv['cross'] if mv['cross'] is not None else sum(b) / 2; x, z = (.14, .58) if mv['cross'] is not None else (.58, .14); s.pad = (c / 100 - x, c / 100 + x, mv['side'] / 100 - z, mv['side'] / 100 + z); s.y = .36
        gap = np.array([s.low(lambda b: m[b])[0] for m in M]); s.w = np.ones(len(M)) if part[-1] == '!' else 1 - smooth((gap - gap.min() - .02) / .04)
    def low(s, at):
        X = sum(w[:, None] * (p @ at(b)[0].T + at(b)[1]) for b, w, p in s.on); k = np.arange(len(X))
        if s.pad: a = s.pad; i = np.where((X[:, 0] > a[0]) & (X[:, 0] < a[1]) & (X[:, 2] > a[2]) & (X[:, 2] < a[3]))[0]; k = i if len(i) else k
        h = X[k, 1]; w = np.exp(-(h - h.min()) / .003); return float(h.min()), k, w / w.sum()
    def at(s, i): s.cost = np.array([90 * s.w[i]])
    def body(s, cfg): d = cfg.data; return lambda b: (d.xmat[s.H.bid[b]].reshape(3, 3), d.xpos[s.H.bid[b]])
    def compute_error(s, cfg): return np.array([s.low(s.body(cfg))[0] - s.y + .003])
    def compute_jacobian(s, cfg):
        at = s.body(cfg); _, k, c = s.low(at); O = np.zeros((1, cfg.model.nv)); J = np.zeros((3, cfg.model.nv))
        for b, w, p in s.on:
            v = c * w[k]; t = v.sum()
            if t > 1e-4: R, o = at(b); mujoco.mj_jac(cfg.model, cfg.data, J, None, R @ (v @ p[k] / t) + o, s.H.bid[b]); O += t * J[1:2]
        return O

def turn_to(cur, have, want):
    """The smallest turn of a frame that brings one of its axes onto a direction."""
    a = cur @ have; ax = np.cross(a, want); n = np.linalg.norm(ax); return cur if n < 1e-9 else rot(ax / n, np.arctan2(n, a @ want)) @ cur
def mirror(H, q, side):
    """The same pose seen in a mirror. side: the world axis that points to his left."""
    m = H.model; o = q.copy(); A = lambda n: m.jnt_qposadr[H.jid[n]]; W = np.eye(3); W[side, side] = -1
    o[side] = -q[side]; R = np.empty(9); mujoco.mju_quat2Mat(R, q[3:7]); o[3:7] = quat(W @ R.reshape(3, 3) @ np.diag([1, 1, -1]))
    for b in ('belly', 'chest', 'neck', 'head'):
        for k in ('_side', '_turn'): o[A(b + k)] = -q[A(b + k)]
    for S, P in ('LR', 'RL'):
        for n, sg in (('clav_lift', 1), ('clav_fwd', 1), ('elbow', 1), ('roll', -1), ('wrist', -1), ('wdev', 1), ('knee', 1), ('kroll', -1), ('ankle', 1), ('invert', -1), ('fyaw', -1), ('toes', 1)): o[A(n + S)] = sg * q[A(n + P)]
        for n in ('shoulder', 'hip'): o[A(n + S):A(n + S) + 4] = q[A(n + P):A(n + P) + 4] * [1, -1, 1, -1]
    if 'gear' in H.jid: # its ends change hands, so it keeps pointing from left to right
        a = A('gear'); o[a + side] = -q[a + side]; mujoco.mju_quat2Mat(R, q[a + 3:a + 7]); G = R.reshape(3, 3); d = -(W @ G[:, 0]); o[a + 3:a + 7] = quat(frame(d, W @ G[:, 1]))
    return o
def even(H, q, side):
    dv = np.zeros(H.model.nv); mujoco.mj_differentiatePos(H.model, dv, 1., q, mirror(H, q, side)); o = q.copy(); mujoco.mj_integratePos(H.model, o, dv, .5); return o
def se3(R, p): return SE3.from_rotation_and_translation(SO3.from_matrix(R), np.asarray(p))

def solve(mv, sub=5, cycles=2, width=None):
    F = mv['F']; n = len(F); two = F[0]['gear'] is not None and not mv['ring']; worn = {'stickN': 'chest', 'barH': 'pelvis'}.get(mv['e']); rod = mv['e'] in ('stick', 'stickN', 'bar', 'barH', 'rack'); long = .64 if mv['e'].startswith('stick') else .6
    sol, held = solids(mv); gx = GEARXML.format(sol or '<geom name="s_none" type="sphere" size=".001"/>') if two else ''
    room, near = furniture(mv); wx = None
    if worn: # the stick lies on his back, the bar on his hips: part of that body
        B0 = {k: np.array(v).reshape(4, 4, order='F') for k, v in F[0]['b'].items()}[worn]; g = F[0]['gear']; d = unit(np.array(g['d'])); Rr = B0[:3, :3].T @ frame(d, Y if abs(d @ Y) < .9 else Z); pr0 = B0[:3, :3].T @ (np.array(g['c']) - B0[:3, 3]) / 100
        wx = (worn, gx.replace('<freejoint name="gear"/>', '').replace('pos="0 1 .5"', f'pos="{" ".join(f"{v:.5f}" for v in pr0)}" quat="{" ".join(f"{v:.7f}" for v in quat(Rr))}"')); gx = ''
    H = Human(I, gear=gx, extra=room, worn=wx, held=held, opened=[float(np.mean([f['open'][S] for f in F])) for S in 'LR']); m = H.model; cfg = mink.Configuration(m); lie = bool(mv['mat']) or mv['palm'] or mv['bench']
    pr = [(a, b) for a, b in pairs() if a[:6] not in ('g_hand', 'g_fore') or a == 'g_forearmL' and b == 'g_forearmR'] # flesh on flesh gives way: capsules
    pr = [(a, b) for a, b in pr if not (two and F[0]['gear']['w'] < 8 and a == 'g_forearmL' and b == 'g_forearmR')]
    pr += [p for p in gear_pairs(mv) if not (TUNE.get(mv['id'], {}).get('free') and p[0] == 's_bar')]
    touch = near + [('h_' + b, 'floor') for b in SOLID]; skin = [p for p in skin_pairs() if p != ('h_handL', 'h_handR') or not (mv['e'] or mv['palm'])]
    col = mink.CollisionAvoidanceLimit(m, [([a], [b]) for a, b in pr], gain=.5, minimum_distance_from_collisions=.002, collision_detection_distance=.06, bound_relaxation=-.0025)
    give = lambda ps, d: mink.CollisionAvoidanceLimit(m, [([a], [b]) for a, b in ps], gain=.5, minimum_distance_from_collisions=-d, collision_detection_distance=.05, bound_relaxation=-.002)
    cols = [col, give(skin, .009), give(touch, .011), give([('h_thighL', 'h_thighR')], .026), give([(f'h_thigh{S}', f'h_{b}') for S in 'LR' for b in ('chest',)], .034)]
    lim = mink.ConfigurationLimit(m, gain=.6); ana = Anatomy(H, TUNE.get(mv['id'], {}).get('more', 0))
    ft = lambda b, p, o, k='body': mink.FrameTask(b, k, position_cost=p, orientation_cost=o, lm_damping=.02)
    bike = mv['bike']; T = {'pelvis': ft('pelvis', 30, 5), 'chest': ft('chest', 1, TUNE.get(mv['id'], {}).get('chest', 4)), 'head': ft('head', 0, 1.2)}
    for S in 'LR':
        for b, p, o in (('foot', 8, 3), ('toe', 1, .5), ('shin', 2, 0), ('forearm', TUNE.get(mv['id'], {}).get('arm', .8), 0), ('hand', 10, .25)): T[b + S] = ft(b + S, p, o)
        if two: T['grip' + S] = mink.RelativeFrameTask('grip' + S, 'site', 'gear', 'body', position_cost=120, orientation_cost=0, lm_damping=.02)
    if two and not worn: T['gear'] = ft('gear', TUNE.get(mv['id'], {}).get('gear', 9), 4)
    pc = np.full(m.nv, .06); tune = TUNE.get(mv['id'], {})
    for S in 'LR':
        pc[m.jnt_dofadr[H.jid['roll' + S]]] = tune.get('roll', .03); pc[m.jnt_dofadr[H.jid['elbow' + S]]] = tune.get('elbow', 1.2)
    post = mink.PostureTask(m, cost=pc); q0 = m.qpos0.copy(); post.set_target(q0); damp = mink.DampingTask(m, cost=.05)
    hulls = lambda b, R, y0=.007: -float((H.skin[b] @ R[1]).min()) - y0 # how high a part must be to lie on 0
    M = [{k: (np.array(v).reshape(4, 4, order='F')[:3, :3], np.array(v)[12:15] / 100) for k, v in f['b'].items()} for f in F]
    w0 = width or (F[0]['gear']['w'] / 100 if two else 0)
    bend = [{S: 0 if 'elbow' in tune else Human.qpos(H, f['b'])[m.jnt_qposadr[H.jid['elbow' + S]]] for S in 'LR'} for f in F] # an arm that should be straight is straight
    rests = [Rest(H, b, mv, M) for b in REST.get(mv['id'], ())]
    def target(i):
        f, B = F[i], M[i]; aim = q0.copy()
        for r in rests: r.at(i)
        for S in 'LR': aim[m.jnt_qposadr[H.jid['elbow' + S]]] = bend[i][S]
        post.set_target(aim)
        for b in ('pelvis', 'chest', 'head'): T[b].set_target(se3(*B[b]))
        for S in 'LR':
            on = f['foot'][S]; w = max(on, f['fw'][S] ** 2)
            fc = 8 + 140 * w if not bike else 60; T['foot' + S].set_position_cost(fc); T['foot' + S].set_orientation_cost(3 + 40 * w); T['toe' + S].set_position_cost(1 + 120 * w); T['toe' + S].set_orientation_cost(.5 + 20 * w)
            for b in ('foot', 'toe', 'shin', 'forearm'): T[b + S].set_target(se3(*B[b + S]))
            pl = f['hand'][S]; h = T['hand' + S]; hw = f['hw'][S] ** 2; h.set_position_cost(10 + 130 * hw if hw > .01 else 0 if two else 10); h.set_orientation_cost(12 * hw if hw > .01 else 2 if mv['palm'] and not mv['e'] else 0 if two or not mv['e'] or (mv['e'] in ('db1', 'kb') and S != f['near']) else 1.2); 
            Rh, ph = B['hand' + S]
            if hw > .01 and mv['palm']: top = .36 if mv['bench'] and ph[1] > .3 else .004 if mv['mat'] else 0; ph = ph + Y * (top + hulls('hand' + S, Rh) - ph[1]) * hw # the skin lies on the floor, whatever height that gives the wrist
            h.set_target(se3(Rh, ph))
        if two and not worn:
            g = f['gear']; d = unit(np.array(g['d'])); up = Y if abs(d @ Y) < .9 else Z; T['gear'].set_target(se3(frame(d, up), np.array(g['c']) / 100))
            if bike or mv['e'] == 'rack': T['gear'].set_position_cost(400 if mv['e'] == 'rack' else 60) # it stands on the floor
        for S in FLAT.get(mv['id'], ''):
            w = np.clip((.115 - B['forearm' + S][1][1]) / .05, 0, 1); w = w * w * (3 - 2 * w); still = mv['id'] != 'plank-up'
            for b, y, c in (('forearm', .004 * bool(mv['mat']) + hulls('forearm' + S, B['forearm' + S][0]), .8), ('hand', .004 * bool(mv['mat']) + hulls('hand' + S, B['hand' + S][0]), 10)):
                p0 = (M[0] if still else B)[b + S][1]; T[b + S].set_target(se3(B[b + S][0], np.array([p0[0], p0[1] + (y - p0[1]) * w, p0[2]]))); T[b + S].set_position_cost(max(c + 80 * w, T[b + S].cost[0] if b == 'hand' else 0)); b == 'hand' and mv['palm'] and T[b + S].set_orientation_cost(max(12 * w, T[b + S].cost[3]))
        if mv.get('cup'):
            g = f['gear']; d = unit(np.array(g['d'])); G0 = frame(d, Y if abs(d @ Y) < .9 else Z)
            for S in 'LR': al[S].set_target(se3(G0.T @ B['hand' + S][0], np.zeros(3))) # open hands keep their angle to what they press on
    def step():
        R = lambda b: cfg.data.xmat[H.bid[b]].reshape(3, 3)
        ts = [t for k, t in T.items()] + rests
        if two:
            Rg = R('gear')
            for S in 'LR':
                sg = 1 if S == 'R' else -1; want = Rg[:, 0] * sg * (-1 if mv['g'] == 'L' else 1) # the gear points from his left hand to his right
                T['grip' + S].set_target(SE3.from_translation(np.array([sg * w0, 0, 0])))
                if mv.get('cup'): ts.append(al[S])
                elif rod or mv['g'] in ('l', 'L'): ts.append(al[S]); al[S].set_target(se3(Rg.T @ turn_to(R('hand' + S), Y, want), np.zeros(3)))
        try: v = mink.solve_ik(cfg, ts + [post, damp], 1., 'daqp', damping=1e-4, limits=[lim, ana, *cols])
        except Exception:
            try: v = mink.solve_ik(cfg, ts + [post, damp], 1., 'daqp', damping=1e-3, limits=[lim, ana]); step.miss += 1
            except Exception: v = mink.solve_ik(cfg, ts + [post, damp], 1., 'daqp', damping=1e-2, limits=[lim]); step.miss += 1
        k = max(np.abs(v).max() / .22, np.abs(v[far]).max() / TUNE.get(mv['id'], {}).get('far', .03)); cfg.integrate_inplace(v / max(1, k), 1.) # small steps, so nothing skips through anything
    far = list(range(3)) + ([m.jnt_dofadr[H.jid['gear']] + i for i in range(3)] if two and not worn else []); step.miss = 0; al = {S: mink.RelativeFrameTask('hand' + S, 'body', 'gear', 'body', position_cost=0, orientation_cost=TUNE.get(mv['id'], {}).get('grip', 5), lm_damping=.02) for S in 'LR'} if two else {}
    q = m.qpos0.copy(); qh = Human.qpos(H, F[0]['b'])
    for j in range(m.njnt):
        if m.jnt_type[j] == 3: a = m.jnt_qposadr[j]; qh[a] = np.clip(qh[a], *m.jnt_range[j])
    if two and not worn: a = m.jnt_qposadr[H.jid['gear']]; qh[a:a + 3] = np.array(F[0]['gear']['c']) / 100; qh[a + 3:a + 7] = quat(frame(np.array(F[0]['gear']['d']), Y if abs(unit(np.array(F[0]['gear']['d'])) @ Y) < .9 else Z))
    cfg.update(qh); target(0)
    for _ in range(200): step()
    Q = np.zeros((n, m.nq)); side = 0 if mv['v'] == 'f' else 2; gap = 0
    for f in F: # does the plan look the same in a mirror?
        a = Human.qpos(H, f['b']); dv = np.zeros(m.nv); b = mirror(H, a, side)
        if two and not worn: k = m.jnt_qposadr[H.jid['gear']]; b[k:k + 7] = a[k:k + 7]
        mujoco.mj_differentiatePos(m, dv, 1., a, b); gap = max(gap, np.abs(dv[3:]).max())
    same = gap < .12 and not mv['side'] and not mv['ring']
    if mv['id'] in HALF: # bell from his left ear to the back, then from the same ear to the front. The other side is this one in a mirror
        h = n // 4; start = cfg.q.copy()
        for way in (1, -1):
            cfg.update(start)
            for k in range(h + 1):
                i = way * k % n; target(i)
                for _ in range(sub * 2): step()
                Q[i] = cfg.q; Q[(n // 2 - i) % n] = mirror(H, cfg.q.copy(), side)
        for i in range(n):
            if not Q[i].any(): Q[i] = Q[i - 1]
        cycles = 0
    for c in range(cycles):
        for i in range(n):
            target(i)
            for _ in range(sub): step()
            if same: cfg.update(even(H, cfg.q.copy(), side))
            Q[i] = cfg.q
    # even out what is left of the jitter, round the loop, then put hands and feet back exactly where they hold
    win = [(k, np.exp(-k * k / 2 / 1.3 ** 2)) for k in range(-4, 5)]; W = sum(w for _, w in win); S2 = np.zeros_like(Q)
    for i in range(n):
        dv = np.zeros(m.nv); t = np.empty(m.nv)
        for k, w in win: mujoco.mj_differentiatePos(m, t, 1., Q[i], Q[(i + k) % n]); dv += t * w / W
        q = Q[i].copy(); mujoco.mj_integratePos(m, q, dv, 1.); S2[i] = q
    if mv['id'] in ROUND: # both halves of the circle meet in the middle
        half = lambda a, b: (lambda o: (mujoco.mj_integratePos(m, o, diff(a, b), .5), o)[1])(a.copy())
        def diff(a, b): dv = np.zeros(m.nv); mujoco.mj_differentiatePos(m, dv, 1., a, b); return dv
        S2 = np.array([half(S2[i], mirror(H, S2[(round(ROUND[mv['id']] * n) - i) % n], side)) for i in range(n)])
    post.set_cost(2.5) if hasattr(post, 'set_cost') else None
    for i in range(n):
        cfg.update(S2[i]); target(i); post.set_target(S2[i])
        for _ in range(4): step()
        Q[i] = even(H, cfg.q.copy(), side) if same else cfg.q
    step.same = same; return H, Q, step.miss

def bones(H, q):
    """Back from joint angles to the bone frames that the drawing uses."""
    m, d = H.model, H.data; d.qpos[:] = q; mujoco.mj_kinematics(m, d); out = {}
    for b in H.W:
        if b[:4] == 'roll': continue
        R, p = d.xmat[H.bid[b]].reshape(3, 3).copy(), d.xpos[H.bid[b]] * 100
        if b[:7] == 'forearm': R = R @ rot(X, q[m.jnt_qposadr[H.jid['roll' + b[-1]]]] * .5) # the skin twists half way down the forearm
        E = np.eye(4); E[:3, :3] = R; E[:3, 3] = p; out[b] = E.flatten(order='F')
    return out
def run(mv):
    try:
        H, Q, miss = solve(mv); F = []
        for i, q in enumerate(Q):
            f = {**mv['F'][i], 'b': {k: v.round(4).tolist() for k, v in bones(H, q).items()}}
            if f['gear'] and not mv['ring']: R = H.data.xmat[H.bid['gear']].reshape(3, 3); f['gear'] = {'c': (H.data.xpos[H.bid['gear']] * 100).round(4).tolist(), 'd': R[:, 0].round(5).tolist(), 'w': f['gear']['w']}
            F.append(f)
        return {**mv, 'F': F}, Q.tolist(), miss
    except Exception as e: import traceback; return None, traceback.format_exc(), 0
if __name__ == '__main__':
    ids = sys.argv[2:]; mv = [m for m in I['moves'] if not ids or m['id'] in ids]; out = []; QQ = {}
    with Pool() as p:
        mv.sort(key=lambda m: -m['n'] * (3 if m['mat'] or m['bench'] else 2)) # the long ones first, so that none is left at the end
        for a, (r, q, miss) in zip(mv, p.imap(run, mv)):
            if r is None: print(a['id'], 'FAILED', q[-600:], flush=True); continue
            out.append(r); QQ[a['id']] = q
            if miss: print(a['id'], 'steps without all limits:', miss, flush=True)
    json.dump({**{k: I[k] for k in ('J', 'grip')}, 'moves': out}, open(sys.argv[1], 'w')); json.dump(QQ, open(sys.argv[1].replace('.json', '-q.json'), 'w')); print(len(out), 'solved')
