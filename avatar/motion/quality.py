import json, sys, numpy as np
I = json.load(open(sys.argv[1])); rows = []; G = I['grip']
def unit(v): return v / np.linalg.norm(v)
def frame(d, ref): x = unit(d); y = unit(ref - x * (ref @ x)); return np.column_stack([x, y, np.cross(x, y)])
loc = {S: frame(np.array(G[S]['dir']), np.array(G[S]['axis'])).T @ (np.array(G[S]['grip']) - np.array(G[S]['wrist'])) for S in 'LR'}
for mv in I['moves']:
    F = mv['F']; n = len(F); B = {k: np.array([f['b'][k] for f in F]).reshape(n, 4, 4).transpose(0, 2, 1) for k in F[0]['b']}; P = {k: v[:, :3, 3] for k, v in B.items()}; bad = {}
    def note(k, v, lim):
        if v > lim: bad[k] = max(v, bad.get(k, 0))
    for S in 'LR':
        if F[0]['gear']:
            grip = P['hand' + S] + B['hand' + S][:, :3, :3] @ loc[S]; c = np.array([f['gear']['c'] for f in F]); d = np.array([f['gear']['d'] for f in F]); w = F[0]['gear']['w'] * (1 if S == 'R' else -1); al = (grip - c) * 1; s = (al * d).sum(1)
            if not mv['ring']: note('hand off its place on the gear', np.linalg.norm(grip - c - d * w, axis=1).max(), .7); note('hand slides along', s.max() - s.min(), .5)
        on = np.array([f['foot'][S] for f in F]); heel = np.array([f['b']['foot' + S] for f in F]).reshape(n, 4, 4).transpose(0, 2, 1); toe = P['toe' + S]; tip = toe + B['toe' + S][:, :3, 0] * 7.5 - B['toe' + S][:, :3, 1] * 1.8; hl = P['foot' + S] - B['foot' + S][:, :3, 0] * 7.1 - B['foot' + S][:, :3, 1] * 6.8
        note('foot in the floor', -min(tip[:, 1].min(), hl[:, 1].min()), .6)
        i = 0
        while i < n:
            if on[i]:
                j = i
                while j < n and on[j]: j += 1
                note('standing foot slides', np.linalg.norm((toe[i:j] - toe[i:j].mean(0))[:, [0, 2]], axis=1).max() * 2, 1); i = j
            i += 1
        h = np.array([f['hand'][S] for f in F]); k = np.where(h)[0]
        if len(k) > 1:
            for a in range(len(k) - 1):
                if k[a + 1] == k[a] + 1: note('hand on the floor moves (per frame)', np.linalg.norm(P['hand' + S][k[a + 1]] - P['hand' + S][k[a]]), .5)
    fps = n / mv['d']
    for k, p in P.items(): a = np.linalg.norm(np.roll(p, -1, 0) - 2 * p + np.roll(p, 1, 0), axis=1) * (fps / 60) ** 2; note(f'jump {k}@{a.argmax() / n:.2f}', a.max(), 2.5)
    if bad: rows.append((mv['id'], bad))
for k, b in rows: print(f'{k:16}', '; '.join(f'{a} {v:.1f}' for a, v in sorted(b.items(), key=lambda x: -x[1])[:4]))
print(len(rows), 'of', len(I['moves']))
