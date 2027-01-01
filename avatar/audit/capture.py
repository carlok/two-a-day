"""Plays every move in a real browser and keeps what is drawn: each corner of the skinned body and each piece of gear, frame by
frame. audit.py measures the result, sheet.py draws it.

    python3 capture.py OUT [move ids]
"""
import base64, functools, http.server, json, os, pickle, re, sys, threading
import numpy as np
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); WEB = os.path.join(HERE, '../../app/src/main/assets/web')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def page(p):
    """A browser page with the athlete in it, and nothing else of the app."""
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=WEB)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{srv.server_address[1]}/'; b = p.chromium.launch(channel='chrome'); pg = b.new_page(); pg.goto(url + 'three.LICENSE.txt')
    for f in ('three.min.js', 'moves.js', 'session.js', 'avatar-data.js', 'motion-data.js'): pg.add_script_tag(url=url + f)
    pg.evaluate('window.AV=AV;window.CLIPS=CLIPS'); pg.add_script_tag(url=url + 'avatar.js')
    look = re.search(r'const LOOK = (\{.*?\n\});', open(f'{WEB}/index.html').read(), re.S).group(1)
    pg.evaluate("async l=>{window.LOOK=eval('('+l+')');window.A=Athlete.create(document.createElement('canvas'));A.awake=1;A.palette(LOOK.am);await A.ready;A.size(64,64,1);A.draw(MOVES[0],0,0);window.ALL={...BY,hello:Athlete.HELLO,cheer:Athlete.CHEER}}", look)
    return b, pg
JS = r"""
() => {
  const b64 = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  const skinned = [], rigid = []; A.scene.traverse(o => { if (o.isSkinnedMesh) skinned.push(o); else if (o.isMesh && o.name) rigid.push(o); });
  // what is not solid: hair, brows, lashes, beard
  const body = skinned.filter(o => o.castShadow && !o.material.alphaTest), bike2 = A.scene.getObjectByName('bike_crank').parent.children.filter(c => !c.name)[0]; if (bike2) { bike2.name = 'bike_pedal2'; rigid.push(bike2); }
  window.CAP = { body, rigid,
    shape() { return { bones: body[0].skeleton.bones.length, body: body.map(o => ({ n: o.geometry.attributes.position.count, i: b64(Uint32Array.from(o.geometry.index.array)), j: b64(Uint8Array.from(o.geometry.attributes.skinIndex.array)), w: b64(Float32Array.from(o.geometry.attributes.skinWeight.array)) })), gear: rigid.map(o => ({ name: o.name, v: b64(Float32Array.from(o.geometry.attributes.position.array)), i: b64(Uint32Array.from(o.geometry.index.array)) })) }; },
    film(id, n) {
      const m = ALL[id], d = m.d || 2.6, N = body.reduce((a, o) => a + o.geometry.attributes.position.count, 0), V = new Int16Array(N * 3 * n), B = [], G = [], on = [], v = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3(), M = new THREE.Matrix4(); let k = 0;
      Athlete.pose.track(m);
      for (let f = 0; f < n; f++) {
        { const o = Athlete.pose(m, d * f / n); on.push([o.foot.L.on, o.foot.R.on, ...['L', 'R'].map(S => o.q.pl?.[o.grip[S].near ? 'a' : 'a2'])].map(x => x ? 1 : 0)); } // what should stand
        A.draw(m, d * f / n, 0); A.scene.updateMatrixWorld(true); const sk = body[0].skeleton; B.push(...sk.bones.flatMap(b => b.matrixWorld.elements));
        for (const o of body) { const P = o.geometry.attributes.position, J = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight, Mo = o.geometry.morphAttributes.position, I = o.morphTargetInfluences;
          for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (Mo) for (let c = 0; c < Mo.length; c++) if (I[c]) { t.fromBufferAttribute(Mo[c], i); v.addScaledVector(t, I[c]); }
            s.set(0, 0, 0); for (let c = 0; c < 4; c++) { const w = W.array[i * 4 + c]; if (w) { const b = J.array[i * 4 + c]; M.multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]); s.addScaledVector(t.copy(v).applyMatrix4(M), w); } }
            V[k++] = s.x * 100; V[k++] = s.y * 100; V[k++] = s.z * 100; } }
        G.push(rigid.map(o => o.parent.visible ? o.matrixWorld.elements.slice() : null));
      }
      const c = Athlete.clip(m, 0); return { d, n, names: rigid.map(o => o.name), on, V: b64(V), B: b64(Float32Array.from(B)), G, clip: !!c, v: m.v || 's', e: m.e || '', fly: !!m.fly, bench: !!m.bench, bike: !!m.bike, p: m.p || '', c: m.c || [], name: m.n };
    } };
  return A.scene.children.length;
}"""
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    if len(sys.argv) < 3: # everything: four browsers at once
        import subprocess; ids = re.findall(r"^  \{ id: '([\w-]+)'", open(f'{WEB}/moves.js').read(), re.M) + ['hello', 'cheer']; sys.exit(max(q.wait() for q in [subprocess.Popen([sys.executable, __file__, out, *ids[k::4]]) for k in range(4)]))
    with sync_playwright() as p:
        b, pg = page(p); pg.evaluate(JS); S = pg.evaluate('CAP.shape()'); arr = lambda s, t: np.frombuffer(base64.b64decode(s), t)
        names = pg.evaluate("AV.bones.concat('toeL','toeR')"); shape = {'bones': names, 'gear': {g['name']: (arr(g['v'], 'f4').reshape(-1, 3), arr(g['i'], 'u4').reshape(-1, 3)) for g in S['gear']}, 'J': pg.evaluate('AV.J')}
        off = 0; F, L = [], []
        for m in S['body']: F.append(arr(m['i'], 'u4').reshape(-1, 3) + off); j, w = arr(m['j'], 'u1').reshape(-1, 4), arr(m['w'], 'f4').reshape(-1, 4); L.append(j[np.arange(m['n']), w.argmax(1)]); off += m['n']
        shape['faces'] = np.concatenate(F); shape['bone'] = np.concatenate(L); tmp = f'{out}/shape.{os.getpid()}'; pickle.dump(shape, open(tmp, 'wb')); os.replace(tmp, f'{out}/shape.pkl'); print(off, 'corners', len(shape['faces']), 'faces')
        for id in sys.argv[2:] or pg.evaluate('Object.keys(ALL)'):
            d = pg.evaluate('id=>ALL[id].d||2.6', id); n = max(30, min(150, round(d * (48 if d < 2 else 30)))); r = pg.evaluate('([id,n])=>CAP.film(id,n)', [id, n])
            r['V'] = arr(r['V'], 'i2').reshape(n, -1, 3); r['B'] = arr(r['B'], 'f4').reshape(n, -1, 4, 4).transpose(0, 1, 3, 2); r['id'] = id; pickle.dump(r, open(f'{out}/{id}.pkl', 'wb')); print(id, n, end='  ', flush=True)
        b.close()
