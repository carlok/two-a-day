// Exports what every move is meant to look like, frame by frame, from the quick solver in avatar.js.
import fs from 'node:fs';
import vm from 'node:vm';
const web = process.argv[2] + '/', read = f => fs.readFileSync(web + f, 'utf8');
const box = vm.createContext({ console, atob, performance }); box.window = box.self = box.globalThis = box;
vm.runInContext(read('three.min.js'), box);
vm.runInContext(`${read('avatar-data.js')}\n;window.AV = AV;\n${read('moves.js')}\n${read('avatar.js')}\n;Object.assign(window, { MOVES, Athlete });`, box);
const { MOVES, Athlete, AV } = box, pose = Athlete.pose, r = x => +x.toFixed(4); pose.life = 0;
const out = { J: AV.J, grip: AV.grip, moves: [] };
for (const m of [...MOVES, Athlete.HELLO, Athlete.CHEER]) {
  const d = m.d || 2.6, n = Math.max(24, Math.min(150, Math.round(d * (d < 1.3 ? 40 : d < 3 ? 30 : 24)))), F = []; pose.track(m); const q3 = pose(m, 0).m;
  for (let i = 0; i < n; i++) { const o = pose(m, d * i / n), b = {}; for (const k in o.bones) b[k] = o.bones[k].elements.map(r);
    F.push({ b, foot: { L: o.foot.L.on ? 1 : 0, R: o.foot.R.on ? 1 : 0 }, fw: { L: r(o.foot.L.w || 0), R: r(o.foot.R.w || 0) }, near: o.grip.R.near ? 'R' : 'L', hand: { L: o.q.pl?.[o.grip.L.near ? 'a' : 'a2'] ? 1 : 0, R: o.q.pl?.[o.grip.R.near ? 'a' : 'a2'] ? 1 : 0 }, hw: { L: r(o.held.L || 0), R: r(o.held.R || 0) }, open: { L: r(o.open.L), R: r(o.open.R) }, gear: o.gear ? { c: o.gear.c.toArray().map(r), d: o.gear.d.toArray().map(r), w: o.gear.w } : null, fly: o.q.fly ? 1 : 0 }); }
  out.moves.push({ id: m.id, d, n, v: m.v || 's', e: m.e || '', g: q3.g || '', cup: q3.cup || '', palm: q3.palm || 0, bike: m.bike ? 1 : 0, bench: m.bench || null, cross: q3.cross ?? null, side: q3.side || 0, mat: m.mat || 0, roll: q3.roll || 0, sit: q3.sit || 0, hip: q3.hip || 0, neck: q3.neck || 0, ring: q3.ring || 0, knee: q3.knee || 0, F });
}
fs.writeFileSync('intent.json', JSON.stringify(out)); console.log(out.moves.length, 'moves', out.moves.reduce((a, m) => a + m.n, 0), 'frames');
