"""python3 try_audit.py OUT   Does the audit see what is wrong? Takes good moves, spoils each in one known way, and expects the matching note."""
from concurrent.futures import ThreadPoolExecutor
import sys, os, pickle, tempfile, shutil, json, subprocess, numpy as np
OUT = os.path.abspath(sys.argv[1]); HERE = os.path.dirname(os.path.abspath(__file__)); S = pickle.load(open(f'{OUT}/shape.pkl', 'rb')); BN = S['bones']; LAB = np.asarray(S['bone'])
part = lambda *b: np.isin(LAB, [BN.index(x) for x in b])
def slide(r): n = r['n']; r['V'][:, part('footL', 'toeL'), 0] += (600 * np.sin(np.arange(n) / n * 2 * np.pi)).astype('i2')[:, None] # one foot goes 6 cm to and fro
def sink(r): r['V'][:, part('footL', 'toeL'), 1] -= 300 # 3 cm into the floor
def arm(r): P = r['B']; d = (P[:, BN.index('chest'), :3, 3] - P[:, BN.index('handR'), :3, 3]) * 100; r['V'][:, part('handR')] += d[:, None].astype('i2') # a hand in the chest
def lean(r): r['B'][:, :, 0, 3] += 35; r['V'][:, ~part('footL', 'footR', 'toeL', 'toeR'), 0] += 3500 # everything but the feet 35 cm forward
def drop(r): r['V'][:, part('handL', 'handR'), 1] -= 1200 # the hands 12 cm below what they hold
CASES = [('squat', None, None), ('db-curl', None, None), ('squat', slide, 'footL over the floor'), ('squat', sink, 'footL in the floor'), ('squat', arm, 'handR in trunk'), ('squat', lean, 'would topple'), ('db-curl', drop, 'off its db2')]
def go(case):
    id, how, want = case
    with tempfile.TemporaryDirectory() as d:
        for f in ('shape.pkl', 'fields.pkl'): os.symlink(f'{OUT}/{f}', f'{d}/{f}')
        r = pickle.load(open(f'{OUT}/{id}.pkl', 'rb')); r['V'] = r['V'].copy(); r['B'] = r['B'].copy()
        if how: how(r)
        pickle.dump(r, open(f'{d}/{id}.pkl', 'wb')); subprocess.run([sys.executable, f'{HERE}/audit.py', d, id], check=True, capture_output=True)
        got = [b['what'] for b in json.load(open(f'{d}/audit.json'))[id]['bad']]; ok = any(want in g for g in got) if want else not got
        return ok, ' '.join(('ok  ' if ok else 'FAIL', id, how.__name__ if how else 'as it is', '->', '; '.join(got) or 'nothing'))
with ThreadPoolExecutor(3) as ex: R = list(ex.map(go, CASES))
print('\n'.join(l for _, l in R)); sys.exit(not all(ok for ok, _ in R))
