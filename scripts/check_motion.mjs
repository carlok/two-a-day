// Checks the motion that is shown, in every move: what should hold still holds still, no joint jumps, none goes past its
// range. The full check, with a body in a physics engine, is avatar/motion/check.py.
import fs from 'node:fs';
import vm from 'node:vm';

const web = new URL('../app/src/main/assets/web/', import.meta.url), read = f => fs.readFileSync(new URL(f, web), 'utf8');
const box = vm.createContext({ console, atob, performance }); box.window = box.self = box.globalThis = box;
vm.runInContext(read('three.min.js'), box);
const data = read('avatar-data.js');
vm.runInContext(`${data}\n${read('motion-data.js')}\n;window.AV = AV; window.CLIPS = CLIPS;\n${read('moves.js')}\n${read('avatar.js')}\n;Object.assign(window, { MOVES, Athlete });`, box);
const { THREE, MOVES, Athlete } = box, pose = Athlete.pose, V = THREE.Vector3, DEG = 180 / Math.PI;
const at = m => new V().setFromMatrixPosition(m), axis = (m, i) => new V().setFromMatrixColumn(m, i), angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * DEG;
// Quick moves take off, land and change hands faster than strength moves do.
const QUICK = new Set(['burpee', 'squat-jump', 'butt-kicks', 'high-knees', 'climbers', 'jacks', 'skaters', 'inchworm', 'taps']);
const SHARED = new Set(['stick', 'bar', 'kba', 'dbm', 'rack']), bad = [];
pose.life = 0;

for (const m of [...MOVES, Athlete.HELLO, Athlete.CHEER]) {
  const d = m.d || 2.6, n = Math.round(d * 60), say = t => bad.push(`${m.id}: ${t}`), quick = QUICK.has(m.id), F = [];
  pose.track(m);
  for (let i = 0; i <= n + 1; i++) { const c = Athlete.clip(m, d * i / n), plan = pose(m, d * i / n); if (!c) { say('no solved motion: run avatar/motion'); break; } c.foot = plan.foot; c.off = at(c.bones.pelvis).distanceTo(at(plan.bones.pelvis)); F.push(c); }
  if (F.length < n) continue;
  if (F.reduce((a, o) => a + o.off, 0) / F.length > 12) say('the solved motion is ' + (F.reduce((a, o) => a + o.off, 0) / F.length).toFixed(0) + ' cm off and no longer matches the plan in moves.js: run avatar/motion');
  const names = Object.keys(F[0].bones), P = F.map(o => Object.fromEntries(names.map(k => [k, at(o.bones[k])])));
  if (P.some(p => names.some(k => !Number.isFinite(p[k].x + p[k].y + p[k].z)))) { say('broken pose'); continue; }

  // 1. hands keep their places on a stick, a bar or a handle
  if (SHARED.has(m.e)) { const w = F.map(o => o.grip.L.p.distanceTo(o.grip.R.p)); const s = Math.max(...w) - Math.min(...w); if (s > 1) say(`hands slide ${s.toFixed(1)} cm along the ${m.e}`); }
  // 2. a standing foot stays where it is
  for (const S of ['L', 'R']) {
    const sole = o => [[o.bones['foot' + S], -7.1, -6.8], [o.bones['toe' + S], 0, -1.8]].map(([b, x, y]) => at(b).addScaledVector(axis(b, 0), x).addScaledVector(axis(b, 1), y));
    let run = [0, 0], far = 0; for (let i = 1; i <= n; i++) { const a = sole(F[i - 1]), b = sole(F[i]); for (const j of [0, 1]) { const on = F[i].foot[S].on && F[i - 1].foot[S].on && Math.abs(a[j].y) < .7 && Math.abs(b[j].y) < .7; run[j] = on ? run[j] + Math.hypot(a[j].x - b[j].x, a[j].z - b[j].z) : 0; far = Math.max(far, run[j]); } if (Math.min(b[0].y, b[1].y) < -1) say(`${S} foot is in the floor at ${i}/${n}`); }
    if (far > 1.5) say(`standing ${S} foot slides ${far.toFixed(1)} cm`);
  }
  // 3. nothing jumps from one frame to the next
  for (const k of names) for (let i = 1; i <= n; i++) { const j = P[i + 1][k].clone().addScaledVector(P[i][k], -2).add(P[i - 1][k]).length(); if (j > (quick ? 8 : 2.3)) say(`${k} jumps ${j.toFixed(1)} cm at ${i}/${n}`); }
  // 4. joints stay in range
  for (let i = 0; i <= n; i++) { const B = F[i].bones; for (const S of ['L', 'R']) {
    const th = axis(B['thigh' + S], 0), sh = axis(B['shin' + S], 0), toe = axis(B['foot' + S], 0), fore = new V().crossVectors(sh, axis(B['thigh' + S], 1)), ankle = Math.atan2(toe.dot(fore), toe.dot(sh)) * DEG;
    const seen = { knee: [angle(th, sh), 0, 152], ankle: [ankle, 15, 128], elbow: [angle(axis(B['uparm' + S], 0), axis(B['forearm' + S], 0)), 0, 154], wrist: [angle(axis(B['forearm' + S], 0), axis(B['hand' + S], 0)), 0, 105] };
    for (const [j, [v, lo, hi]] of Object.entries(seen)) if (v < lo || v > hi) say(`${S} ${j} at ${v.toFixed(0)} degrees, ${i}/${n}`);
  } }
}
const seen = {}; for (const b of bad) { const k = b.replace(/[\d./]+/g, '#'); seen[k] ??= b; }
console.log(`${MOVES.length + 2} motions, ${Object.keys(seen).length} faults`);
if (bad.length) { console.error(Object.values(seen).join('\n')); process.exit(1); }
