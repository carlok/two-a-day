import json, sys, numpy as np, mujoco
from human import *
I = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'intent.json')); H = Human(I, gear='<body name="gear" mocap="true"><geom name="g_rod" type="capsule" fromto="-.64 0 0 .64 0 0" size=".014"/></body>'); m, d = H.model, H.data
gid = lambda n: mujoco.mj_name2id(m, mujoco.mjtObj.mjOBJ_GEOM, n); PP = [(a, b, gid(a), gid(b)) for a, b in pairs()]; tot = 0; rows = []
for mv in I['moves']:
    bad = {}
    for i, f in enumerate(mv['F']):
        q = H.qpos(f['b']); d.qpos[:] = q; rod = f['gear'] and mv['e'] in ('stick', 'bar')
        if rod: g = f['gear']; dd = np.array(g['d']); d.mocap_pos[0] = np.array(g['c']) / 100; d.mocap_quat[0] = quat(frame(dd, Y if abs(dd @ Y) < .9 else Z))
        mujoco.mj_kinematics(m, d); mujoco.mj_comPos(m, d)
        def note(k, v, lim):
            if v > lim and v > bad.get(k, 0): bad[k] = v
        for j in range(m.njnt):
            if m.jnt_type[j] == 3: v = q[m.jnt_qposadr[j]]; lo, hi = m.jnt_range[j]; note(mujoco.mj_id2name(m, 3, j), max(lo - v, v - hi) / D, 5)
        R = lambda b: d.xmat[H.bid[b]].reshape(3, 3)
        for S in 'LR':
            g, _ = shoulder_g(R('chest'), R('uparm' + S), S)
            for k, v in zip(('reach', 'turned in', 'turned out'), g): note(f'shoulder{S} {k}', v, 6 if mv['id'] != 'stick-pass' else 24)
            g, _ = hip_g(R('pelvis'), R('thigh' + S), S, q[m.jnt_qposadr[H.jid['knee' + S]]] / D)
            for k, v in zip(('flex', 'back', 'out', 'in', 'turned out', 'turned in'), g): note(f'hip{S} {k}', v, 6)
        if rod:
            for b in ('g_head', 'g_chest', 'g_chest2', 'g_belly'): note('bar in ' + b[2:], -mujoco.mj_geomDistance(m, d, gid('g_rod'), gid(b), .1, None) * 100, .5)
        for a, b, x, y in PP:
            if f['gear'] and a == 'g_forearmL' and b == 'g_forearmR' and f['gear']['w'] < 8: continue
            dist = mujoco.mj_geomDistance(m, d, x, y, .1, None) * 100; note(f'{a[2:]} in {b[2:]}', -dist, 1)
    if bad: tot += 1; rows.append((max(bad.values()), mv['id'], bad))
for w, k, bad in sorted(rows, reverse=True)[:int(sys.argv[2]) if len(sys.argv) > 2 else 200]: print(f'{k:16}', '; '.join(f'{a} {b:.0f}' for a, b in sorted(bad.items(), key=lambda x: -x[1])[:5]))
print(tot, 'of', len(I['moves']), 'moves break something')
