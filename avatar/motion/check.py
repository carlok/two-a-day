"""Puts every frame on the body in MuJoCo and lists what breaks: joints past their range, limbs in limbs, gear in the body."""
import json, sys, numpy as np, mujoco
from human import *
I = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'intent.json')); rows = []
for mv in I['moves']:
    sol, held = solids(mv); shared = bool(mv['F'][0]['gear'] and sol); room, near = furniture(mv)
    H = Human(I, gear=f'<body name="gear" mocap="true">{sol}</body>' if shared else '', extra=room, held=held); m, d = H.model, H.data; bad = {}
    ids = lambda ps: [(a, b, *(mujoco.mj_name2id(m, mujoco.mjtObj.mjOBJ_GEOM, n) for n in (a, b))) for a, b in ps if (a[2:6] == 'held' or a[0] == 'g' or shared)]
    PP, GP = ids(pairs()), ids(gear_pairs(mv) + near)
    for f in mv['F']:
        q = H.qpos(f['b']); d.qpos[:] = q
        if shared: dd = np.array(f['gear']['d']); d.mocap_pos[0] = np.array(f['gear']['c']) / 100; d.mocap_quat[0] = quat(frame(dd, Y if abs(dd @ Y) < .9 else Z))
        mujoco.mj_kinematics(m, d)
        def note(k, v, lim):
            if v > lim and v > bad.get(k, 0): bad[k] = v
        for j in range(m.njnt):
            if m.jnt_type[j] == 3: v = q[m.jnt_qposadr[j]]; lo, hi = m.jnt_range[j]; note(mujoco.mj_id2name(m, 3, j), max(lo - v, v - hi) / D, 5)
        R = lambda b: d.xmat[H.bid[b]].reshape(3, 3)
        for S in 'LR':
            g, _ = shoulder_g(R('chest'), R('uparm' + S), S)
            for k, v in zip(('reach', 'turned in', 'turned out'), g): note(f'shoulder{S} {k}', v, {'stick-pass': 24, 'kb-halo': 16}.get(mv['id'], 6))
            g, _ = hip_g(R('pelvis'), R('thigh' + S), S, q[m.jnt_qposadr[H.jid['knee' + S]]] / D)
            for k, v in zip(('flex', 'back', 'out', 'in', 'turned out', 'turned in'), g): note(f'hip{S} {k}', v, 6)
        for a, b, x, y in PP:
            if f['gear'] and a == 'g_forearmL' and b == 'g_forearmR' and f['gear']['w'] < 8: continue
            note(f'{a[2:]} in {b[2:]}', -mujoco.mj_geomDistance(m, d, x, y, .1, None) * 100, 1)
        for a, b, x, y in GP: note(f'{a[2:].upper()} in {b[2:] if b[1] == "_" else b}', -mujoco.mj_geomDistance(m, d, x, y, .1, None) * 100, 1)
    if bad: rows.append((max(bad.values()), mv['id'], bad))
for w, k, bad in sorted(rows, key=lambda r: -r[0]): print(f'{k:16}', '; '.join(f'{a} {b:.0f}' for a, b in sorted(bad.items(), key=lambda x: -x[1])[:5]))
print(len(rows), 'of', len(I['moves']), 'moves break something')
