// Exports what every move is meant to look like, frame by frame, from the quick solver in avatar.js.
import fs from 'node:fs';
import vm from 'node:vm';
const FOLD = { pelvi: /thigh/, thigh: /pelvis|belly/, uparm: /clav|chest/ }; // where he folds
const web = process.argv[2] + '/', read = f => fs.readFileSync(web + f, 'utf8');
const box = vm.createContext({ console, atob, performance }); box.window = box.self = box.globalThis = box;
vm.runInContext(read('three.min.js'), box);
vm.runInContext(`${read('avatar-data.js')}\n;window.AV = AV;\n${read('moves.js')}\n${read('avatar.js')}\n;Object.assign(window, { MOVES, Athlete });`, box);
const { MOVES, Athlete, AV } = box, pose = Athlete.pose, r = x => +x.toFixed(5); pose.life = 0;
const out = { J: AV.J, grip: AV.grip, skin: skin(), ...soft(), moves: [] };
/* The same skin as it is drawn, each point with the bones that pull at it: for what he lies and sits on. */
function soft() {
  const un = (s, C) => new C(Uint8Array.from(Buffer.from(s, 'base64')).buffer), P = [], J = [], W = [], names = [...AV.bones, ...['toeL', 'toeR'].filter(b => !AV.bones.includes(b))];
  for (const d of Object.values(AV.mesh)) if (d.j && !['hair', 'brow', 'lash', 'beard', 'eye'].includes(d.slot)) { const v = un(d.v, Int16Array), j = un(d.j, Uint8Array), w = un(d.w, Uint8Array); for (let i = 0; i < v.length / 3; i++) { P.push([0, 1, 2].map(c => +(v[i * 3 + c] * d.s).toFixed(2))); J.push([...j.slice(i * 4, i * 4 + 4)]); W.push([...w.slice(i * 4, i * 4 + 4)]); } }
  for (const d of Object.values(AV.mesh)) if (d.rigid?.startsWith('foot')) { const v = un(d.v, Int16Array); for (let i = 0; i < v.length / 3; i++) { const p = [0, 1, 2].map(c => +(v[i * 3 + c] * d.s).toFixed(2)); P.push(p); J.push([names.indexOf(p[2] > 13 ? d.rigid.replace('foot', 'toe') : d.rigid), 0, 0, 0]); W.push([255, 0, 0, 0]); } } // the shoes
  return { soft: { names, P, J, W }, inv: Object.fromEntries(Object.entries(Athlete.inv).map(([k, m]) => [k, m.elements.map(r)])) };
}
/* The skin, bone by bone, in the frame of each bone: what the body in MuJoCo is as thick as. Hands twice, closed and open. */
function skin() {
  const un = (s, C) => new C(Uint8Array.from(Buffer.from(s, 'base64')).buffer), names = AV.bones.concat('toeL', 'toeR'), P = {}, V = new box.THREE.Vector3();
  for (const d of Object.values(AV.mesh)) {
    if (['hair', 'brow', 'lash', 'beard', 'eye'].includes(d.slot)) continue;
    const v = Float32Array.from(un(d.v, Int16Array), x => x * d.s), n = v.length / 3, open = new Map(); if (d.oi) { const ix = un(d.oi, Uint16Array), ov = un(d.ov, Int16Array); ix.forEach((k, i) => open.set(k, [0, 1, 2].map(c => ov[i * 3 + c] * d.s))); }
    const J = d.rigid ? null : un(d.j, Uint8Array), W = d.rigid ? null : un(d.w, Uint8Array);
    for (let i = 0; i < n; i++) {
      let b = d.rigid; if (J) { let k = 0; for (let c = 1; c < 4; c++) if (W[i * 4 + c] > W[i * 4 + k]) k = c; b = names[J[i * 4 + k]]; } else if (v[i * 3 + 2] > 13) b = b.replace('foot', 'toe');
      if (J && FOLD[b.slice(0, 5)] && [0, 1, 2, 3].some(c => W[i * 4 + c] > 255 * .3 && FOLD[b.slice(0, 5)].test(names[J[i * 4 + c]]))) continue; // no solid part where a deep fold pulls the skin both ways
      const o = open.get(i) ?? [0, 0, 0], put = k => { V.set(v[i * 3] + o[0] * k, v[i * 3 + 1] + o[1] * k, v[i * 3 + 2] + o[2] * k).applyMatrix4(Athlete.inv[b]); return V.toArray().map(x => +x.toFixed(2)); };
      (P[b] ??= []).push(b.startsWith('hand') ? [...put(0), ...put(1)] : put(0));
    }
  }
  return P;
}
for (const m of [...MOVES, Athlete.HELLO, Athlete.CHEER]) {
  const d = m.d || 2.6, n = Math.max(24, Math.min(150, Math.round(d * (d < 1.3 ? 40 : d < 3 ? 30 : 24)))), F = []; pose.track(m); const q3 = pose(m, 0).m;
  for (let i = 0; i < n; i++) { const o = pose(m, d * i / n), b = {}; for (const k in o.bones) b[k] = o.bones[k].elements.map(r);
    F.push({ b, foot: { L: o.foot.L.on ? 1 : 0, R: o.foot.R.on ? 1 : 0 }, fw: { L: r(o.foot.L.w || 0), R: r(o.foot.R.w || 0) }, near: o.grip.R.near ? 'R' : 'L', hand: { L: o.q.pl?.[o.grip.L.near ? 'a' : 'a2'] ? 1 : 0, R: o.q.pl?.[o.grip.R.near ? 'a' : 'a2'] ? 1 : 0 }, hw: { L: r(o.held.L || 0), R: r(o.held.R || 0) }, open: { L: r(o.open.L), R: r(o.open.R) }, gear: o.gear ? { c: o.gear.c.toArray().map(r), d: o.gear.d.toArray().map(r), w: o.gear.w } : null, fly: o.q.fly ? 1 : 0 }); }
  out.moves.push({ id: m.id, d, n, v: m.v || 's', e: m.e || '', g: q3.g || '', cup: q3.cup || '', palm: q3.palm || 0, bike: m.bike ? 1 : 0, bench: m.bench || null, cross: q3.cross ?? null, side: q3.side || 0, mat: m.mat || 0, roll: q3.roll || 0, sit: q3.sit || 0, hip: q3.hip || 0, neck: q3.neck || 0, ring: q3.ring || 0, knee: q3.knee || 0, F });
}
fs.writeFileSync('intent.json', JSON.stringify(out)); console.log(out.moves.length, 'moves', out.moves.reduce((a, m) => a + m.n, 0), 'frames');
