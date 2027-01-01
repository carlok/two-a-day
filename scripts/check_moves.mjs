// Checks the exercise list: every move is complete, every pose can be drawn, every place has enough to do.
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../app/src/main/assets/web/moves.js', import.meta.url), 'utf8');
const { MOVES, poseAt, solve } = vm.runInNewContext(src + '\n;({ MOVES, poseAt, solve })');
const GEAR = ['stick', 'dumbbell', 'kettlebell', 'bike', 'bench', 'barbell', 'rack'];
const PARTS = ['legs', 'push', 'hinge', 'pull', 'core', 'cardio'];
const bad = [], ids = new Set();

for (const m of MOVES) {
  const say = t => bad.push(`${m.id}: ${t}`);
  if (ids.has(m.id)) say('duplicate id');
  ids.add(m.id);
  if (!m.n || !m.m || m.c?.length !== 2) say('needs a name, muscles and two cues');
  if (m.p !== 'warm' && !PARTS.includes(m.p)) say(`unknown part ${m.p}`);
  for (const g of m.g ? m.g.split(' ') : []) if (!GEAR.includes(g)) say(`unknown gear ${g}`);
  for (let i = 0; i < 40; i++) {
    const s = solve(poseAt(m, (m.d || 2.6) * i / 40), m.v);
    for (const k of ['a', 'a2', 'l', 'l2']) for (const p of [s[k].j, s[k].e]) {
      if (!p.every(Number.isFinite)) say(`broken pose at ${i}/40`);
      else if (p[1] < -4) say(`${k} goes through the floor at ${i}/40 (${p[1].toFixed(1)})`);
    }
  }
}
const places = { home: GEAR.slice(0, 5), 'bench press': ['bench', 'barbell'], 'no gear': [] };
for (const [place, have] of Object.entries(places)) {
  const ok = MOVES.filter(m => (m.g ? m.g.split(' ') : []).every(g => have.includes(g)));
  const n = Object.fromEntries(['warm', ...PARTS].map(p => [p, ok.filter(m => p === 'warm' ? m.w : m.p === p).length]));
  console.log(place.padEnd(12), JSON.stringify(n));
  if (n.warm < 7 || PARTS.some(p => n[p] < 3)) bad.push(`${place}: too few moves`);
}
console.log(`${MOVES.length} moves`);
if (bad.length) { console.error([...new Set(bad)].join('\n')); process.exit(1); }
