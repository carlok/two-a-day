// Does the man do what the cues say? These read the motion that is shown, joint by joint.
const { test, describe } = require('node:test'), assert = require('node:assert/strict');
const { moves: { MOVES, BY, BAR }, loadAthlete } = require('./load.js');
const A = loadAthlete(), V = THREE.Vector3, N = 48, DEG = 180 / Math.PI, SIDES = ['L', 'R']; A.pose.life = 0;
const at = m => new V().setFromMatrixPosition(m), along = m => new V().setFromMatrixColumn(m, 0), angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * DEG, seen = {};
const film = id => seen[id] ??= (A.pose.track(BY[id]), [...Array(N)].map((_, i) => { const o = A.clip(BY[id], (BY[id].d || 2.6) * i / N), b = o.bones;
  return { o, p: k => at(b[k]), mid: k => at(b[k + 'L']).add(at(b[k + 'R'])).multiplyScalar(.5), elbow: S => angle(along(b['uparm' + S]), along(b['forearm' + S])), knee: S => angle(along(b['thigh' + S]), along(b['shin' + S])), lean: angle(along(b.chest), new V(0, 1, 0)), back: angle(along(b.pelvis), along(b.chest)) }; }));
const most = (id, f) => Math.max(...film(id).map(f)), least = (id, f) => Math.min(...film(id).map(f)), both = (f, g = Math.max) => x => g(f(x, 'L'), f(x, 'R')), elbow = (x, S) => x.elbow(S), knee = (x, S) => x.knee(S);
const line = x => { const s = x.mid('uparm'), h = x.mid('thigh'), a = x.mid('foot'), d = a.clone().sub(s); return h.y - (s.y + d.y * h.clone().sub(s).dot(d) / d.lengthSq()); }; // hips above the line from shoulders to ankles, cm
const upTo = (v, max, m) => assert.ok(v <= max, `${m}: ${v.toFixed(1)}, at most ${max}`), atLeast = (v, min, m) => assert.ok(v >= min, `${m}: ${v.toFixed(1)}, at least ${min}`);

describe('planks and push-ups', () => {
  test('in a forearm plank the forearms lie on the floor', () => { for (const k of ['forearmL', 'forearmR', 'handL', 'handR']) upTo(most('plank', x => x.p(k).y), 5.5, k); });
  test('elbows under the shoulders', () => upTo(most('plank', x => Math.abs(x.mid('uparm').x - x.mid('forearm').x)), 6, 'plank'));
  test('in a side plank one forearm carries him', () => upTo(most('side-plank', x => x.p('forearmL').y), 5.5, 'elbow'));
  test('plank up-downs reach the forearms', () => SIDES.forEach(S => upTo(least('plank-up', x => x.p('forearm' + S).y), 5.5, S)));
  for (const id of ['plank', 'push-up', 'plank-up', 'taps', 'incline-push', 'decline-push', 'renegade']) test(`${id}: one line from shoulders to ankles`, () => { atLeast(least(id, line), -1.5, 'hips sag'); upTo(most(id, line), 6, 'hips stick up'); });
  for (const id of ['push-up', 'taps', 'decline-push', 'plank-up']) test(`${id}: starts on straight arms`, () => upTo(film(id)[0].elbow('R'), 30, 'elbow'));
  test('a push-up goes down', () => atLeast(most('push-up', both(elbow)), 85, 'elbow'));
});

describe('arms that should be straight', () => {
  for (const id of ['dead-hang', 'scap-pull', 'hang-knees', 'stick-pass', 'farmer', 'stick-situp']) test(`${id}: all the way through`, () => upTo(most(id, both(elbow)), 26, 'elbow'));
  for (const id of ['pull-up', 'chin-up', 'bb-press', 'db-press', 'bb-bench', 'bb-close', 'db-bench', 'db-floor', 'stick-press', 'db-thruster', 'db-curlpress', 'bb-curl', 'db-curl', 'dips', 'bb-row', 'db-row']) test(`${id}: at one end`, () => upTo(least(id, both(elbow)), 26, 'elbow'));
  test('kb-press: at the top', () => upTo(least('kb-press', x => x.elbow('R')), 26, 'elbow'));
});

describe('the pull-up bar', () => {
  for (const id of ['pull-up', 'chin-up']) test(`${id}: the chin clears the bar`, () => atLeast(most(id, x => x.p('head').y), BAR + 2, 'chin'));
  for (const id of ['dead-hang', 'scap-pull', 'chin-up', 'pull-up', 'hang-knees']) test(`${id}: hands on the bar, feet off the floor`, () => { for (const S of SIDES) { upTo(most(id, x => Math.abs(x.o.grip[S].p.y - BAR)), 1, 'hand'); atLeast(least(id, x => Math.min(x.p('toe' + S).y, x.p('foot' + S).y)), 3, 'foot'); } });
  test('shoulder pulls lift the body without bending the arms', () => atLeast(most('scap-pull', x => x.p('pelvis').y) - least('scap-pull', x => x.p('pelvis').y), 3.5, 'lift'));
  test('knees come up to the hips', () => atLeast(most('hang-knees', x => x.mid('shin').y - x.mid('thigh').y), 5, 'knees'));
});

describe('squats, lunges and hinges', () => {
  for (const id of ['squat', 'db-goblet', 'kb-goblet']) test(`${id}: thighs reach the horizontal`, () => upTo(least(id, x => x.mid('thigh').y - x.mid('shin').y), 2, 'hips above knees'));
  for (const id of ['reverse-lunge', 'split-squat', 'db-lunge', 'bulgarian']) test(`${id}: down, and the trunk stays up`, () => { upTo(most(id, x => x.lean), 20, 'lean'); atLeast(most(id, both(knee)), 95, 'knee'); });
  for (const id of ['bb-rdl', 'db-rdl', 'kb-swing', 'bb-row', 'db-row', 'stick-morning']) test(`${id}: bent at the hips, with a straight back`, () => { atLeast(most(id, x => x.lean), 55, 'lean'); upTo(most(id, x => x.back), 12, 'back'); upTo(most(id, both(knee)), 65, 'knee'); });
  test('the bar of a deadlift stays close to the legs, and in front of them', () => { const d = x => x.o.gear.c.x - x.mid('shin').x; atLeast(least('bb-rdl', d), 2, 'in front'); upTo(most('bb-rdl', d), 24, 'close'); });
});

describe('the stick', () => {
  const skull = x => { const h = x.p('head').add(new V(0, 8, 2)), d = x.o.gear.d, v = h.sub(x.o.gear.c); return v.addScaledVector(d, -v.dot(d)).length(); };
  test('round the head: in front, over one side, behind, over the other', () => { const F = film('stick-around').map(x => x.o.gear.c); atLeast(Math.max(...F.map(c => c.z)), 25, 'front'); upTo(Math.min(...F.map(c => c.z)), -14, 'behind'); atLeast(Math.max(...F.map(c => c.x)), 18, 'one side'); upTo(Math.min(...F.map(c => c.x)), -18, 'other side'); });
  test('at head height, and never through it', () => { atLeast(least('stick-around', x => x.o.gear.c.y - x.p('head').y), -6, 'height'); atLeast(least('stick-around', skull), 10, 'distance'); atLeast(least('stick-pass', skull), 10, 'distance'); });
  test('the way back is the way there in a mirror', () => { const F = film('stick-around'); for (let i = 1; i < N; i++) { const a = F[i].o.gear.c, b = F[N - i].o.gear.c; assert.ok(Math.hypot(a.x + b.x, a.y - b.y, a.z - b.z) < 2, `at ${i}`); } });
  test('passed from the thighs to the lower back', () => { const F = film('stick-pass').map(x => x.o.gear.c); upTo(Math.min(...F.filter(c => c.z > 10).map(c => c.y)), 95, 'front'); upTo(Math.min(...F.filter(c => c.z < -25).map(c => c.y)), 115, 'behind'); });
});

describe('every move', () => {
  test('has its motion, and a body without broken numbers', () => { for (const m of [...MOVES, A.HELLO, A.CHEER]) { const o = A.clip(m, .7); assert.ok(o, m.id); for (const k in o.bones) assert.ok(o.bones[k].elements.every(Number.isFinite), `${m.id} ${k}`); assert.ok(o.open.L >= -.01 && o.open.L <= 1.01, m.id); } });
  test('ends where it began', () => { for (const m of MOVES) { const d = m.d || 2.6, a = A.clip(m, 0), b = A.clip(m, d); for (const k in a.bones) assert.ok(at(a.bones[k]).distanceTo(at(b.bones[k])) < .01, `${m.id} ${k}`); } });
  test('can be planned without the solved motion too', () => { for (const m of MOVES) for (const t of [0, .4, 1.3]) { const o = A.pose(m, t); for (const k in o.bones) assert.ok(o.bones[k].elements.every(Number.isFinite), `${m.id} ${k}`); } });
});
