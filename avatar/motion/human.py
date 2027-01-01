"""A human with the athlete's own measurements, in MuJoCo: joints with human ranges and solid limbs.
World: x to his left, y up, z forward (facing the viewer). Lengths in metres. Every body uses the same local frame as the
matching bone in avatar.js, so poses go back and forth without conversion."""
import json, numpy as np, mujoco
D = np.pi / 180
def unit(v): return v / np.linalg.norm(v)
def frame(d, ref): x = unit(d); y = unit(ref - x * (ref @ x)); return np.column_stack([x, y, np.cross(x, y)])
def quat(R): q = np.empty(4); mujoco.mju_mat2Quat(q, np.asarray(R).flatten()); return q
def rot(ax, a): q = np.empty(4); mujoco.mju_axisAngle2Quat(q, np.asarray(ax, float), a); R = np.empty(9); mujoco.mju_quat2Mat(R, q); return R.reshape(3, 3)
X, Y, Z = np.eye(3)
class Human:
    def __init__(s, intent, gear='', extra='', worn=None):
        J = {k: np.array(v) / 100 for k, v in intent['J'].items()}; s.J = J; G = intent['grip']
        for S in 'LR': J['toe' + S] = np.array([J['foot' + S][0], .018, .13])
        W = {}  # neutral pose: standing, arms hanging
        for b in ('pelvis', 'belly', 'chest', 'neck', 'head'): W[b] = (J['hip' if b == 'pelvis' else b], frame(Y, Z))
        s.len = {}; s.rest = {}; s.grip = {}
        for S in 'LR':
            sh, el, wr, th, kn, an = (J[k + S] for k in ('uparm', 'forearm', 'hand', 'thigh', 'shin', 'foot')); la, lb, lc, ld = [np.linalg.norm(b - a) for a, b in ((sh, el), (el, wr), (th, kn), (kn, an))]; s.len[S] = (la, lb, lc, ld)
            W['clav' + S] = (J['clav' + S], frame(sh - J['clav' + S], Z)); W['uparm' + S] = (sh, frame(-Y, -X)); e = sh - Y * la; W['forearm' + S] = (e, frame(-Y, -X)); w = e - Y * lb; W['roll' + S] = (e, frame(-Y, -X))
            hdir, hax = np.array(G[S]['dir']), np.array(G[S]['axis']); ad = unit(wr - sh); ue = unit(el - sh); hin = unit(np.cross(unit(ue - ad * (ue @ ad)), ad)); fd = unit(wr - el); gp = unit(hax - fd * (hax @ fd)); hp = unit(hin - fd * (hin @ fd)); rest = np.arctan2(np.cross(hp, gp) @ fd, hp @ gp); s.rest[S] = rest
            W['hand' + S] = (w, frame(-Y, rot(-Y, rest) @ -X)); s.grip[S] = frame(hdir, hax).T @ (np.array(G[S]['grip']) - np.array(G[S]['wrist'])) / 100; s.palm = getattr(s, 'palm', {}); s.palm[S] = frame(hdir, hax).T @ np.array(G[S]['palm'])
            W['thigh' + S] = (th, frame(-Y, X)); k = th - Y * lc; W['shin' + S] = (k, frame(-Y, X)); a = k - Y * ld; W['foot' + S] = (a, frame(Z, Y)); W['toe' + S] = (a + J['toe' + S] - an, frame(Z, Y))
        s.W = W; par = dict(belly='pelvis', chest='belly', neck='chest', head='neck'); kids = {}
        for S in 'LR': par |= {'clav' + S: 'chest', 'uparm' + S: 'clav' + S, 'forearm' + S: 'uparm' + S, 'roll' + S: 'forearm' + S, 'hand' + S: 'roll' + S, 'thigh' + S: 'pelvis', 'shin' + S: 'thigh' + S, 'foot' + S: 'shin' + S, 'toe' + S: 'foot' + S}
        for c, p in par.items(): kids.setdefault(p, []).append(c)
        s.par = par
        def jn(n, ax, lo, hi): return f'<joint name="{n}" type="hinge" axis="{" ".join(f"{v:g}" for v in ax)}" range="{lo} {hi}" limited="true"/>'
        def cap(n, a, b, r, off=''): return f'<geom name="{n}" type="capsule" fromto="{" ".join(f"{v:.4f}" for v in (*a, *b))}" size="{r}" {off}/>'
        def joints(b):
            n, S = (b[:-1], b[-1]) if b[-1] in 'LR' and b != 'pelvis' else (b, ''); sg = 1 if S == 'L' else -1
            return {'pelvis': '<freejoint name="root"/>', 'belly': jn('belly_flex', (0, 0, 1), -18, 45) + jn('belly_side', (0, 1, 0), -18, 18) + jn('belly_turn', (1, 0, 0), -14, 14), 'chest': jn('chest_flex', (0, 0, 1), -18, 42) + jn('chest_side', (0, 1, 0), -20, 20) + jn('chest_turn', (1, 0, 0), -34, 34),
                'neck': jn('neck_flex', (0, 0, 1), -35, 30) + jn('neck_side', (0, 1, 0), -22, 22) + jn('neck_turn', (1, 0, 0), -35, 35), 'head': jn('head_flex', (0, 0, 1), -32, 28) + jn('head_side', (0, 1, 0), -18, 18) + jn('head_turn', (1, 0, 0), -38, 38),
                'clav': jn('clav_lift' + S, (0, sg, 0), -8, 38) + jn('clav_fwd' + S, (0, 0, 1), -22, 26), 'uparm': f'<joint name="shoulder{S}" type="ball"/>', 'forearm': jn('elbow' + S, (0, 1, 0), 0, 148), 'roll': jn('roll' + S, (1, 0, 0), -88, 88),
                'hand': jn('wrist' + S, (0, 1, 0), -88, 88) + jn('wdev' + S, (0, 0, 1), -32, 32), 'thigh': f'<joint name="hip{S}" type="ball"/>', 'shin': jn('knee' + S, (0, 1, 0), 0, 148) + jn('kroll' + S, (1, 0, 0), -12, 12),
                'foot': jn('ankle' + S, (0, 0, 1), -52, 36) + jn('invert' + S, (1, 0, 0), -18, 18) + jn('fyaw' + S, (0, 1, 0), -14, 14), 'toe': jn('toes' + S, (0, 0, 1), -5, 82)}[n]
        def geoms(b):
            n, S = (b[:-1], b[-1]) if b[-1] in 'LR' and b != 'pelvis' else (b, '')
            if S: la, lb, lc, ld = s.len[S]
            return {'pelvis': cap('g_pelvis', (0, .01, -.07), (0, .01, .07), .095), 'belly': cap('g_belly', (.02, .02, -.035), (.02, .02, .035), .088), 'chest': cap('g_chest', (.09, .012, -.045), (.09, .012, .045), .098) + cap('g_chest2', (.2, .0, -.06), (.2, .0, .06), .08), 'neck': '', 'head': cap('g_head', (.02, .02, 0), (.07, .012, 0), .078),
                'clav': '', 'uparm': lambda: cap('g_uparm' + S, (.1, 0, 0), (la, 0, 0), .038), 'forearm': lambda: cap('g_forearm' + S, (.03, 0, 0), (lb - .01, 0, 0), .031), 'roll': lambda: '', 'hand': lambda: cap('g_hand' + S, (.03, 0, 0), (.11, 0, 0), .026) + f'<site name="grip{S}" pos="{" ".join(f"{v:.5f}" for v in s.grip[S])}"/><site name="palm{S}"/>',
                'thigh': lambda: cap('g_thigh' + S, (.16, 0, 0), (lc - .02, 0, 0), .058), 'shin': lambda: cap('g_shin' + S, (.03, 0, 0), (ld - .03, 0, 0), .043), 'foot': lambda: cap('g_foot' + S, (-.03, -.03, 0), (.09, -.035, 0), .034), 'toe': lambda: cap('g_toe' + S, (.0, .012, 0), (.045, .01, 0), .024)}[n]
        def body(b, p=None):
            o, R = W[b]; po, pR = (np.zeros(3), np.eye(3)) if p is None else W[p]; l, Q = pR.T @ (o - po), quat(pR.T @ R); g = geoms(b); g = g() if callable(g) else g
            return f'<body name="{b}" pos="{" ".join(f"{v:.6f}" for v in l)}" quat="{" ".join(f"{v:.8f}" for v in Q)}">{joints(b)}<inertial pos="0 0 0" mass="1" diaginertia=".01 .01 .01"/>{g}{"".join(body(c, b) for c in kids.get(b, []))}{worn[1] if worn and worn[0] == b else ""}</body>'
        s.xml = f'<mujoco><compiler angle="degree" autolimits="true"/><option gravity="0 -9.81 0"/><default><geom contype="1" conaffinity="1" margin=".02"/></default><worldbody>{extra}{body("pelvis")}{gear}</worldbody></mujoco>'
        s.model = mujoco.MjModel.from_xml_string(s.xml); s.data = mujoco.MjData(s.model)
        s.jid = {mujoco.mj_id2name(s.model, mujoco.mjtObj.mjOBJ_JOINT, i): i for i in range(s.model.njnt)}; s.bid = {mujoco.mj_id2name(s.model, mujoco.mjtObj.mjOBJ_BODY, i): i for i in range(s.model.nbody)}
    # ---- from bone frames to joint angles ----
    def qpos(s, b):
        m = s.model; q = m.qpos0.copy(); M = {k: np.array(v).reshape(4, 4, order='F') for k, v in b.items()}; R = {k: v[:3, :3] for k, v in M.items()}; N = s.W
        q[:3] = M['pelvis'][:3, 3] / 100; q[3:7] = quat(R['pelvis'])
        put = lambda n, v: q.__setitem__(m.jnt_qposadr[s.jid[n]], v)
        def zyx(A): return np.arctan2(A[1, 0], A[0, 0]), np.arcsin(np.clip(-A[2, 0], -1, 1)), np.arctan2(A[2, 1], A[2, 2])
        for a, p in (('belly', 'pelvis'), ('chest', 'belly'), ('neck', 'chest'), ('head', 'neck')):
            f, sd, t = zyx(R[p].T @ R[a]); put(a + '_flex', f); put(a + '_side', sd); put(a + '_turn', t)
        for S in 'LR':
            sg = 1 if S == 'L' else -1; A = (N['chest'][1].T @ N['clav' + S][1]).T @ R['chest'].T @ R['clav' + S]; d = A[:, 0] # lift about y, then forward about z
            el = np.arctan2(-d[2], np.hypot(d[0], 0)); fw = np.arcsin(np.clip(d[1], -1, 1)); put('clav_lift' + S, el * sg); put('clav_fwd' + S, fw)
            C = R['chest'] @ (N['chest'][1].T @ N['clav' + S][1]) @ rot((0, sg, 0), el * sg) @ rot((0, 0, 1), fw)
            rel = (N['clav' + S][1].T @ N['uparm' + S][1]).T @ C.T @ R['uparm' + S]; ad = m.jnt_qposadr[s.jid['shoulder' + S]]; q[ad:ad + 4] = quat(rel)
            U = R['uparm' + S]; fd = R['forearm' + S][:, 0]; el = np.arctan2(-(U[:, 2] @ fd), U[:, 0] @ fd); put('elbow' + S, el); Fm = U @ rot((0, 1, 0), el)
            H = R['hand' + S]; h0 = N['forearm' + S][1].T @ N['hand' + S][1]; # roll so that the grip axis lines up, wrist for the rest
            A = Fm.T @ H; rho = np.arctan2(h0[2, 1], h0[1, 1]); r = np.arctan2(-A[1, 2], A[2, 2]) - rho; put('roll' + S, (r + np.pi) % (2 * np.pi) - np.pi); put('wrist' + S, np.arcsin(np.clip(A[0, 2], -1, 1))); put('wdev' + S, np.arctan2(-A[0, 1], A[0, 0]))
            rel = (N['pelvis'][1].T @ N['thigh' + S][1]).T @ R['pelvis'].T @ R['thigh' + S]; ad = m.jnt_qposadr[s.jid['hip' + S]]; q[ad:ad + 4] = quat(rel)
            T = R['thigh' + S]; sh = R['shin' + S][:, 0]; kn = np.arctan2(-(T[:, 2] @ sh), T[:, 0] @ sh); put('knee' + S, kn); K = R['shin' + S]; A = (T @ rot((0, 1, 0), kn)).T @ K; put('kroll' + S, np.arctan2(A[2, 1], A[1, 1]))
            A = (N['shin' + S][1].T @ N['foot' + S][1]).T @ K.T @ R['foot' + S]; put('ankle' + S, np.arctan2(-A[0, 1], A[1, 1])); put('invert' + S, np.arcsin(np.clip(A[2, 1], -1, 1))); put('fyaw' + S, np.arctan2(-A[2, 0], A[2, 2]))
            f, _, _ = zyx(R['foot' + S].T @ R['toe' + S]); put('toes' + S, f)
        return q
TAB = np.array([(-180, 35), (-150, 42), (-120, 52), (-90, 62), (-60, 80), (-35, 120), (-12, 172), (0, 180), (90, 180), (110, 152), (130, 128), (150, 85), (180, 35)], float)
def smooth(t): t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)
def swing_twist(dirv, hinge, d0, h0):
    """How far a bone has turned about its own axis, compared with swinging it there by the shortest way."""
    c = d0 @ dirv; ax = np.cross(d0, dirv); n = np.linalg.norm(ax)
    h = h0 if n < 1e-9 else rot(ax / n, np.arctan2(n, c)) @ h0
    return np.arctan2(np.cross(h, hinge) @ dirv, h @ hinge) / D
def shoulder_g(C, U, S):
    """Each value must stay below 0 (degrees). C chest, U upper arm, as 3x3 world frames. Returns limits and the readings."""
    sg = 1 if S == 'L' else -1; u = C.T @ U[:, 0]; h = C.T @ U[:, 1]; up, fw, lat = u[0], u[1], u[2] * sg
    e = np.arccos(np.clip(-up, -1, 1)) / D; ph = np.arctan2(fw, lat) / D; emax = np.interp(ph, TAB[:, 0], TAB[:, 1])
    tw = swing_twist(u, h, np.array([-1., 0, 0]), np.array([0, 0, -1.])) * sg # inward is positive
    c = -(90 - ph) * smooth((e - 60) / 110); w = smooth((e - 8) / 30); side = np.cos(ph * D) ** 2 if fw > 0 else 1
    ir, er = 88 - 8 * side * w, 78 + 16 * side * smooth((e - 30) / 50); d = (tw - c + 180) % 360 - 180
    return np.array([min(e - emax, 164 - e) if e > 12 else -50, d - ir, -d - er]), dict(elevation=e, plane=ph, turn=d)
def hip_g(P, T, S, knee):
    sg = 1 if S == 'L' else -1; u = P.T @ T[:, 0]; h = P.T @ T[:, 1]; dn, fw, lat = -u[0], u[1], u[2] * sg
    fl = np.arctan2(fw, dn) / D; fl = fl if fl > -120 else fl + 360; ab = np.arcsin(np.clip(lat, -1, 1)) / D; tw = -swing_twist(u, h, np.array([-1., 0, 0]), np.array([0, 0, 1.])) * sg # outward is positive
    return np.array([fl - (98 + 32 * min(1, max(0, knee) / 70)), -fl - 28, ab - 52, -ab - 30, tw - 55, -tw - 42]), dict(flex=fl, out=ab, turn=tw)
PAIRS = [('g_forearm?', 'g_chest'), ('g_forearm?', 'g_chest2'), ('g_forearm?', 'g_belly'), ('g_forearm?', 'g_pelvis'), ('g_forearm?', 'g_head'), ('g_hand?', 'g_chest'), ('g_hand?', 'g_belly'), ('g_hand?', 'g_pelvis'), ('g_hand?', 'g_head'), ('g_forearm?', 'g_thighL'), ('g_forearm?', 'g_thighR'), ('g_hand?', 'g_thighL'), ('g_hand?', 'g_thighR'), ('g_forearm?', 'g_shinL'), ('g_forearm?', 'g_shinR'), ('g_hand?', 'g_shinL'), ('g_hand?', 'g_shinR'), ('g_uparm?', 'g_head'), ('g_uparm?', 'g_belly'), ('g_uparm?', 'g_pelvis'), ('g_uparm?', 'g_thighL'), ('g_uparm?', 'g_thighR'), ('g_forearmL', 'g_forearmR'), ('g_thighL', 'g_thighR'), ('g_shinL', 'g_shinR'), ('g_thighL', 'g_shinR'), ('g_thighR', 'g_shinL'), ('g_footL', 'g_shinR'), ('g_footR', 'g_shinL'), ('g_footL', 'g_footR'), ('g_toeL', 'g_footR'), ('g_toeR', 'g_footL'), ('g_thigh?', 'g_chest'), ('g_shin?', 'g_pelvis'), ('g_foot?', 'g_pelvis')]
def pairs(): return [(a.replace('?', S), b.replace('?', S)) for a, b in PAIRS for S in ('LR' if '?' in a + b else 'L')]
