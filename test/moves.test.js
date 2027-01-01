const { test, describe } = require('node:test'), assert = require('node:assert/strict');
const { moves: M, session: { GEAR, gearOf } } = require('./load.js');
const { MOVES, BY, LEG, ARM } = M, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m ?? ''} ${a} is not ${b}`);
const every = f => { for (const m of MOVES) f(m, m.d || 2.6); };

describe('the list', () => {
  test('ids and names are used once', () => { assert.equal(Object.keys(BY).length, MOVES.length); assert.equal(new Set(MOVES.map(m => m.n)).size, MOVES.length); });
  test('two cues each, in whole sentences', () => every(m => { assert.equal(m.c.length, 2, m.id); for (const c of m.c) { assert.match(c, /^[A-Z].*[.?]$/, m.id); assert.ok(c.length < 130, `${m.id}: ${c.length}`); } }));
  test('gear that exists, and moves for all of it', () => { every(m => { for (const g of gearOf(m)) assert.ok(GEAR[g], `${m.id}: ${g}`); }); for (const g in GEAR) assert.ok(MOVES.filter(m => gearOf(m).includes(g)).length >= 3, g); });
  test('the pull-up bar has a dead hang', () => assert.deepEqual(gearOf(BY['dead-hang']), ['rack']));
});

describe('angles and limbs', () => {
  test('an angle turns the short way', () => { assert.equal(M.turn(350, 10, .5) % 360, 0); assert.equal(M.turn(10, 350, .5), 0); assert.equal(M.wrap(190), -170); assert.equal(M.wrap(-190), 170); });
  test('a limb keeps its bones, and reaches what it can', () => { for (const t of [[30, 10], [0, -45], [-12, 33]]) { const l = M.limb([0, 0], t, 25, 1); near(dist([0, 0], l.j), 25, 1e-6); near(dist(l.j, l.e), 25, 1e-6); near(dist(l.e, t), 0, 1e-6); } const far = M.limb([0, 0], [200, 0], 25, 1); near(dist([0, 0], far.e), 50, .02); });
  test('it bends to the side it is told', () => { assert.ok(M.limb([0, 0], [40, 0], 25, 1).j[1] > 0); assert.ok(M.limb([0, 0], [40, 0], 25, -1).j[1] < 0); });
  test('by angle and reach, or by two angles', () => { near(M.limb([0, 0], { a: 90, r: .5 }, 25, 1).e[1], 25, 1e-6); const k = M.limb([0, 0], { u: 90, f: 0, lu: 1, lf: 1 }, 25, 1); near(k.e[0], 25, 1e-6); near(k.e[1], 25, 1e-6); });
  test('in a mirror, left is right', () => { const q = M.fill({ h: [5, 80], t: 80, l: [12, 5], a: [30, 100] }, 'f'), r = M.mir(M.mir(q)); for (const k of ['h', 'a', 'l']) assert.deepEqual(r[k].map(Math.round), q[k].map(Math.round)); near(r.t, q.t, 1e-9); assert.equal(M.mir(q).h[0], -5); });
});

describe('feet', () => {
  test('where the ankle is, and where the flat foot was, agree', () => { for (const f of [-60, -20, 0, 15, 50]) for (const x of [-30, 0, 12]) { const a = M.ankleOf({ x, lvl: 0, f }); near(M.flatOf(a[0], f), x, 1e-9, f); } });
  test('the heel lifts about the ball of the foot', () => { assert.ok(M.ankleOf({ x: 0, lvl: 0, f: -40 })[1] > M.ankleOf({ x: 0, lvl: 0, f: 0 })[1]); });
  test('a standing foot does not move', () => every((m, d) => {
    if (m.fn || m.walk) return; for (const k of ['l', 'l2']) { let last = null; for (let i = 0; i <= 200; i++) { const p = M.poseAt(m, d * i / 200).pl?.[k]; if (p && last) near(p.x, last.x, .011, `${m.id} ${k} at ${i}`); last = p; } }
  }));
  test('marching: each leg does what the other did half a step before', () => { for (const id of ['march', 'high-knees', 'butt-kicks', 'kb-march', 'farmer'].filter(i => BY[i]?.fn)) { const m = BY[id], d = m.d, a = M.solve(M.poseAt(m, .2 * d), m.v), b = M.solve(M.poseAt(m, .7 * d), m.v); near(dist(a.l.e, b.l2.e), 0, 1.5, id); } });
});

describe('time', () => {
  test('ease starts and ends still', () => { assert.equal(M.ease(0), 0); assert.equal(M.ease(1), 1); near(M.ease(.5), .5, 1e-9); });
  test('a curve through the keys does not overshoot them', () => { for (let i = 0; i <= 50; i++) { const v = M.herm(0, 10, M.slope(0, 0, 10, 1, 1), M.slope(0, 10, 10, 1, 1), i / 50, 1); assert.ok(v >= -1e-9 && v <= 10 + 1e-9); } });
  test('every move ends where it began', () => every((m, d) => { const a = M.solve(M.poseAt(m, 0), m.v), b = M.solve(M.poseAt(m, d), m.v); for (const k of ['a', 'a2', 'l', 'l2']) near(dist(a[k].e, b[k].e), 0, .5, `${m.id} ${k}`); near(dist(a.sh, b.sh), 0, .5, m.id); }));
  test('and nothing goes through the floor', () => every((m, d) => { for (let i = 0; i < 60; i++) { const s = M.solve(M.poseAt(m, d * i / 60), m.v); for (const k of ['a', 'a2', 'l', 'l2']) assert.ok(s[k].e[1] > -4, `${m.id} ${k}`); } }));
  test('the stick goes round evenly: the way back is the way there in a mirror', () => { for (let i = 0; i <= 20; i++) { const a = M.orbit(i / 40), b = M.orbit(1 - i / 40); near(a.x, -b.x, .2); near(a.y, b.y, .2); near(a.z, b.z, .2); near(a.tilt, -b.tilt, .5); } });
});

describe('a plank', () => {
  test('hips on the line from shoulders to ankles, unless lifted', () => { for (const [sy, up] of [[50, 0], [31, 0], [22, 3.5]]) { const p = M.plank(sy, { up }), sh = M.pol(p.h, p.t, M.TORSO), [ax, ay] = p.l, t = (p.h[0] - ax) / (sh[0] - ax); near(p.h[1] - (ay + (sh[1] - ay) * t), up, .6, `${sy}`); near(sh[1], sy, .6); assert.equal(p.up, undefined); } assert.deepEqual(M.plank(50).h, M.plank(50, { up: 0 }).h); });
});

describe('the flat figure, for phones without 3D', () => {
  test('draws every move, moving and still, without a broken number', () => every((m, d) => { for (const s of [M.still(m), M.figure(m, d * .37)]) { assert.ok(s.includes('<path'), m.id); assert.ok(!/NaN|undefined|Infinity/.test(s), m.id); } }));
  test('with its gear', () => { for (const [id, c] of [['bb-row', '--eqd'], ['stick-around', '--eq'], ['kb-swing', '--shine'], ['db-curl', '--metal'], ['dips', '--prop'], ['bike-easy', '--eq'], ['dead-hang', '--prop'], ['plank', '--prop'], ['bb-thrust', '--eqd'], ['stick-twist', '--eq'], ['kb-goblet', '--shine'], ['db-goblet', '--metal'], ['db-one-row', '--metal'], ['db-bench', '--metal']]) assert.ok(M.still(BY[id]).includes(c), id); });
});
