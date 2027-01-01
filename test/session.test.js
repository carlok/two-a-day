const { test, describe, mock } = require('node:test'), assert = require('node:assert/strict');
const { moves: { MOVES, BY }, session: X, seeded, app } = require('./load.js');
const ALL = Object.keys(X.GEAR), HALVES = s => { const c = { U: 0, L: 0, X: 0 }; for (const p of s.parts.slice(s.warm)) c[Object.keys(X.HALF).find(h => X.HALF[h].includes(p))]++; return c; };
const PLACES = { 'home, as it comes': {}, 'everything at home': { home: ALL }, 'bench press': { place: 'gym' }, 'no gear': { place: 'none' }, 'only a stick': { home: ['stick'] }, 'no jumping': { quiet: true } };

describe('tables', () => {
  test('every move that a table names exists', () => {
    for (const [spot, ids] of Object.entries(X.LOADS)) { assert.ok(X.SORE[spot], spot); for (const id of ids) assert.ok(BY[id], `${spot}: ${id}`); }
    for (const id of [...X.UPPER, ...X.LOWER]) assert.ok(BY[id], id);
  });
  test('every part belongs to one half of the body', () => { for (const p of X.PARTS) assert.equal(Object.values(X.HALF).filter(h => h.includes(p)).length, 1, p); });
  test('push and pull moves count as upper body, legs and hinge as lower', () => { assert.equal(X.halfOf(BY['push-up']), 'U'); assert.equal(X.halfOf(BY.squat), 'L'); assert.equal(X.halfOf(BY.plank), 'X'); assert.equal(X.halfOf(BY.boxing), 'U'); assert.equal(X.halfOf(BY['bike-climb']), 'L'); });
});

describe('small things', () => {
  test('time is written as minutes and seconds, and never below zero', () => { assert.equal(X.mmss(0), '0:00'); assert.equal(X.mmss(9.2), '0:10'); assert.equal(X.mmss(60), '1:00'); assert.equal(X.mmss(1200), '20:00'); assert.equal(X.mmss(-3), '0:00'); });
  test('numbers are rounded, kept in range, and replaced when they are not numbers', () => { assert.equal(X.num('12.6', 0, 20, 5), 13); assert.equal(X.num(99, 0, 20, 5), 20); assert.equal(X.num(-4, 0, 20, 5), 0); assert.equal(X.num('soon', 0, 20, 5), 5); assert.equal(X.num(undefined, 0, 20, 5), 5); });
  test('a day is the day where you are', () => { assert.equal(X.day(new Date(2027, 0, 1, 0, 5)), '2027-01-01'); assert.equal(X.day(new Date(2027, 10, 30, 23, 55)), '2027-11-30'); });
  test('one move, two moves', () => { assert.equal(X.moves(1), '1 move'); assert.equal(X.moves(2), '2 moves'); assert.equal(X.much(1, 'minute'), '1 minute'); });
});

describe('settings', () => {
  const base = { warm: 5, main: 15, work: 50, rest: 10 };
  test('without any, the defaults', () => { for (const p of [undefined, null, {}, { warm: 'x', main: null, home: 7, sore: 'knee' }]) { const c = X.cleanPrefs(p); for (const k in base) assert.equal(c[k], base[k], k); assert.equal(c.place, 'home'); assert.equal(c.sound, true); assert.deepEqual(c.sore, []); } });
  test('numbers stay in range', () => { const c = X.cleanPrefs({ v: 2, warm: 99, main: 0, work: 1, rest: -5 }); assert.deepEqual([c.warm, c.main, c.work, c.rest], [15, 1, 10, 0]); });
  test('unknown gear, sore spots, places and moves are dropped', () => { const c = X.cleanPrefs({ home: ['stick', 'trampoline'], gym: ['rack'], sore: ['knee', 'ego'], ban: ['burpee', 'moonwalk'], place: 'moon' }); assert.deepEqual(c.home, ['stick']); assert.deepEqual(c.gym, ['rack']); assert.deepEqual(c.sore, ['knee']); assert.deepEqual(c.ban, ['burpee']); assert.equal(c.place, 'home'); });
  test('the first version’s defaults become today’s', () => { const c = X.cleanPrefs({ warm: 7, main: 20, work: 50, rest: 10, sore: ['neck'] }); assert.equal(c.warm, 5); assert.equal(c.main, 15); assert.deepEqual(c.sore, ['neck']); });
  test('but numbers someone chose are left alone', () => { assert.equal(X.cleanPrefs({ warm: 7, main: 20, work: 45, rest: 10 }).main, 20); assert.equal(X.cleanPrefs({ v: 2, warm: 7, main: 20, work: 50, rest: 10 }).main, 20); });
  test('cleaning twice changes nothing', () => { const c = X.cleanPrefs({ warm: 3, home: ['bike'], quiet: 1, sound: false, t: 5 }); assert.deepEqual(X.cleanPrefs(c), c); });
  test('what was changed here survives what arrives from the account', () => {
    const before = X.cleanPrefs({ v: 2 }), now = { ...before, work: 35 }, theirs = X.cleanPrefs({ v: 2, work: 60, home: ['stick'], t: 900 }), mine = X.changed(now, before);
    assert.deepEqual(mine, ['work']); const m = X.merged(theirs, now, mine); assert.equal(m.work, 35); assert.deepEqual(m.home, ['stick']); assert.ok(m.t > 900);
    assert.deepEqual(X.changed(before, before), []); assert.equal(X.merged(theirs, before, []).t, 900);
  });
  test('a broken line in the log is thrown away, a good one is trimmed', () => {
    for (const e of [null, {}, { d: 'today', s: 'am' }, { d: '2027-01-01', s: 'noon' }]) assert.ok(!X.cleanLog(e));
    assert.deepEqual(X.cleanLog({ d: '2027-01-01', s: 'am', n: 20.4, sec: 1e9, moves: ['squat', 'moonwalk'], x: 1 }), { d: '2027-01-01', s: 'am', n: 20, sec: 86400, hand: false, moves: ['squat'], t: 0 });
  });
});

describe('what fits you', () => {
  const ids = a => MOVES.filter(a.fits).map(m => m.id);
  test('only gear that is here', () => { for (const [name, p] of Object.entries(PLACES)) { const a = app(p), have = a.here(); for (const id of ids(a)) for (const g of X.gearOf(BY[id])) assert.ok(have.includes(g), `${name}: ${id}`); } });
  test('a pull-up bar brings its five moves', () => { const n = p => ids(app({ home: p })).length; assert.equal(n(['rack']) - n([]), 5); });
  test('gear left out for today is left out', () => { const a = app({ home: ['stick', 'bike'] }); a.st.S = { off: ['stick'] }; assert.deepEqual(a.here(), ['bike']); assert.ok(!a.fits(BY['stick-around'])); });
  test('no jumping, never again, and sore spots', () => {
    assert.ok(!ids(app({ quiet: true })).some(id => BY[id].hi)); assert.ok(!ids(app({ ban: ['squat'] })).includes('squat'));
    for (const spot of Object.keys(X.SORE)) { const left = ids(app({ home: ALL, sore: [spot] })); assert.ok(!left.some(id => X.LOADS[spot].has(id)), spot); assert.ok(left.length > 20, spot); }
  });
});

describe('a session', () => {
  for (const [name, p] of Object.entries(PLACES)) test(`${name}: as long as asked, as much upper as lower body, everything fits`, () => {
    for (let seed = 0; seed < 60; seed++) for (const main of [1, 2, 3, 8, 15, 20]) seeded(seed * 100 + main, () => {
      const a = app({ ...p, main }), s = a.draw('am'), c = HALVES(s);
      assert.equal(s.warm, 5); assert.equal(s.list.length, 5 + main); assert.equal(s.parts.length, s.list.length); assert.equal(c.U, c.L, JSON.stringify(c)); assert.ok(Math.abs(c.X - c.U) <= 1, JSON.stringify(c));
      let u = 0, l = 0; for (const q of s.parts.slice(5)) { u += X.HALF.U.includes(q); l += X.HALF.L.includes(q); assert.ok(Math.abs(u - l) <= 1); }
      for (const h of ['U', 'L', 'X']) { const [x, y] = X.HALF[h].map(q => s.parts.slice(5).filter(z => z === q).length); assert.ok(Math.abs(x - y) <= 1, h); }
      s.list.forEach((id, i) => { assert.ok(a.fits(BY[id]), id); if (i) assert.notEqual(id, s.list[i - 1]); });
    });
  });
  test('no move comes twice when there are enough', () => { for (let i = 0; i < 80; i++) seeded(i, () => { const s = app({ home: ALL }).draw('pm'); assert.equal(new Set(s.list).size, s.list.length); }); });
  test('with sixty exercises and no gear moves repeat, but never back to back', () => seeded(3, () => { const s = app({ place: 'none', main: 60 }).draw('am'); assert.equal(s.list.length, 65); s.list.forEach((id, i) => i && assert.notEqual(id, s.list[i - 1])); }));
  test('the warm-up starts by getting warm and looks after shoulders, hips and the rest', () => { for (let i = 0; i < 60; i++) seeded(i, () => { const s = app({ warm: 6 }).draw('am'), n = h => s.list.slice(0, 6).filter(id => X.halfOf(BY[id]) === h).length; if (s.list.slice(0, 6).some(id => BY[id].pulse)) assert.ok(BY[s.list[0]].pulse, s.list[0]); assert.ok(Math.max(n('U'), n('L'), n('X')) - Math.min(n('U'), n('L'), n('X')) <= 1); }); });
  test('no warm-up is fine too', () => { const s = app({ warm: 0 }).draw('am'); assert.equal(s.warm, 0); assert.equal(s.list.length, 15); });
  test('at most two turns on the bike', () => { for (let i = 0; i < 60; i++) seeded(i, () => { const s = app({ home: ['bike'], main: 20 }).draw('am'); assert.ok(s.list.filter(id => BY[id].fam === 'bike').length <= 2); }); const a = app(); for (let i = 0; i < 400; i++) seeded(i, () => assert.notEqual(a.pick('cardio', ['bike-easy', 'bike-sprint']), 'bike-climb')); });
  test('moves of one family are spread out', () => { let twice = 0; for (let i = 0; i < 400; i++) seeded(i, () => { const f = app({ home: ALL }).draw('am').list.map(id => BY[id].fam).filter(Boolean); twice += f.length - new Set(f).size; }); assert.ok(twice / 400 < 1.7, `${twice / 400} repeats a session`); });
  test('when two moves are all there is, they take turns', () => { const two = ['squat', 'side-lunge'], a = app({ place: 'none', ban: MOVES.map(m => m.id).filter(id => !two.includes(id)) }); for (let i = 0; i < 40; i++) seeded(i, () => assert.equal(a.pick('legs', [...two, ...two], 'squat'), 'side-lunge')); });
  test('what you did lately comes up less often', () => {
    const did = ['squat', 'push-up', 'plank'], t = Date.now(), log = {}; for (let i = 1; i < 5; i++) log[`2026-12-${20 + i}-am`] = { n: 20, t: t - i * 1e7, moves: did };
    const count = l => { let n = 0; for (let i = 0; i < 300; i++) seeded(i, () => { n += app({ place: 'none' }, l).draw('am').list.filter(id => did.includes(id)).length; }); return n; };
    const fresh = count({}), tired = count(log); assert.ok(tired < fresh * .6, `${tired} against ${fresh}`);
  });
  test('the part that fell short in the last sessions goes first', () => { const log = { a: { n: 9, t: 1, moves: ['push-up', 'pike', 'dips', 'squat', 'side-lunge'] } }; for (let i = 0; i < 40; i++) seeded(i, () => { const p = app({}, log).plan(3, []); assert.ok(!p.includes('push') && !p.includes('legs'), p.join()); }); });
  test('chance at its very edge still picks a move', () => { const real = Math.random; for (const edge of [0, 1 - 1e-16, 1.01]) { Math.random = () => edge; try { assert.ok(BY[app({ home: ALL }).pick('legs', [], undefined, undefined)]); } finally { Math.random = real; } } });
  test('a log entry without moves does no harm', () => { const a = app({}, { x: { n: 1, t: 1, hand: true, moves: [] }, y: { n: 0, t: 2, moves: ['squat'] } }); assert.deepEqual(a.ages(), {}); assert.equal(a.lately().legs, 0); });
});

describe('changing a session', () => {
  test('a skipped move is replaced by another one for the same part', () => { for (let i = 0; i < 40; i++) seeded(i, () => { const a = app({ home: ALL }), s = a.draw('am'), k = 5 + i % 15, old = s.list[k], id = a.replace(k); assert.notEqual(id, old); assert.equal(s.list[k], id); assert.equal(BY[id].p, s.parts[k]); }); });
  test('when nothing else fits, it says so and changes nothing', () => { const a = app({ place: 'none', ban: MOVES.map(m => m.id).filter(id => id !== 'squat') }); a.st.S = { list: ['squat'], parts: ['legs'], off: [] }; assert.equal(a.replace(0), null); assert.deepEqual(a.st.S.list, ['squat']); });
  for (const spot of ['shoulder', 'knee', 'back', 'wrist', 'elbow', 'hip', 'neck', 'ankle']) test(`sparing the ${spot} half way: nothing left loads it, what is done stays`, () => {
    for (let i = 0; i < 25; i++) seeded(i, () => { const a = app({ home: ALL }), s = a.draw('am'), before = [...s.list]; a.st.prefs.sore = [spot]; a.refit(7); assert.deepEqual(s.list.slice(0, 7), before.slice(0, 7)); for (const id of s.list.slice(7)) assert.ok(!X.LOADS[spot].has(id), id); });
  });
  test('with a sore shoulder the upper body still gets its half', () => { for (let i = 0; i < 40; i++) seeded(i, () => { const s = app({ home: ALL, sore: ['shoulder'] }).draw('am'), n = h => s.list.slice(5).filter(id => X.HALF[h].includes(BY[id].p)).length; assert.equal(n('U'), n('L')); }); });
  test('five more keep the balance', () => { for (let i = 0; i < 40; i++) seeded(i, () => { const a = app(), s = a.draw('am'); a.addMain(s, 5); const c = HALVES(s); assert.equal(s.list.length, 25); assert.ok(Math.abs(c.U - c.L) <= 1); }); });
});

describe('the clock', () => {
  const start = (p, list) => { const a = app(p); a.st.S = { slot: 'am', list, parts: list.map(i => BY[i].p), warm: 0, i: 0, skips: 0, sec: 0, off: [], left: 0 }; a.enter(); return a; };
  const two = ['squat', 'plank'];
  test('a session takes exactly moves times seconds, however often it is looked at', () => { for (const dt of [.2, .33, 1, 7.7, 61, 1e4]) { const a = start({}, two); let n = 0; while (a.st.S.i < 2 && n++ < 1e4) a.advance(dt); assert.ok(Math.abs(a.st.S.sec - 120) < .02, `${dt}: ${a.st.S.sec}`); } });
  test('it says what happens, in order', () => { const a = start({}, two), seen = []; for (let i = 0; i < 1200; i++) if (a.st.S.i < 2) seen.push(...a.advance(.1)); assert.deepEqual(seen, [...Array(2)].flatMap((_, i) => ['soon', 'soon', 'soon', 'go', 'soon', 'soon', 'soon', 'next', ...(i ? ['end'] : [])])); });
  test('half way only for moves with two sides', () => { const sided = MOVES.find(m => m.sd).id; assert.ok(start({}, [sided]).advance(36).includes('half')); assert.ok(!start({}, ['plank']).advance(36).includes('half')); });
  test('half way comes once', () => { const a = start({}, [MOVES.find(m => m.sd).id]); let n = 0; for (let i = 0; i < 299; i++) n += a.advance(.2).filter(x => x === 'half').length; assert.equal(n, 1); });
  test('without time to change, work starts at once', () => { const a = start({ rest: 0 }, two); assert.equal(a.st.S.phase, 'work'); assert.equal(a.st.S.left, 50); a.advance(50); assert.equal(a.st.S.i, 1); assert.equal(a.st.S.phase, 'work'); });
  test('a phone that slept through the session wakes up at its end, not beyond', () => { const a = start({}, two), seen = a.advance(5000); assert.equal(seen.at(-1), 'end'); assert.equal(a.st.S.i, 2); assert.ok(Math.abs(a.st.S.sec - 120) < .01); });
  test('no time, no change', () => { const a = start({}, two); assert.deepEqual(a.advance(0), []); assert.equal(a.st.S.left, 10); });
  test('what is left of the whole session', () => { const a = start({}, two); assert.equal(a.toGo(), 120); a.advance(30); assert.equal(Math.round(a.toGo()), 90); assert.equal(a.slotSec(), 60); });
});

describe('results', () => {
  const at = (n, s, sec, more) => { const d = new Date(); d.setDate(d.getDate() - n); const k = X.day(d); return [`${k}-${s}`, { d: k, s, n: 20, sec, moves: ['squat'], t: Date.now() - n * 864e5, ...more }]; };
  const withLog = (...e) => { const a = app({}, Object.fromEntries(e)); a.st.S = { slot: 'pm' }; return a; };
  test('nothing yet', () => { assert.equal(withLog().results('today'), null); assert.equal(withLog().results('week'), null); assert.equal(withLog(at(0, 'am', 60, { n: 0 })).results('today'), null); });
  test('today, the later of the two', () => { const a = withLog(at(0, 'am', 1200, { t: 1 }), at(0, 'pm', 1260, { t: 2, n: 21 })), r = a.results('today'); assert.equal(r.slot, 'pm'); assert.equal(r.big, '21'); assert.equal(r.line, '21 moves this evening'); assert.equal(r.text, '21 minutes, 21 moves this evening, with Two a day.'); assert.ok(a.didIt(X.day(), 'am')); });
  test('a few seconds count as a minute', () => { const r = withLog(at(0, 'am', 20, { n: 1 })).results('today'); assert.equal(r.text, '1 minute, 1 move this morning, with Two a day.'); });
  test('a session ticked by hand has no minutes', () => { const r = withLog(at(0, 'am', 0, { hand: true })).results('today'); assert.equal(r.big, 'Done'); assert.equal(r.unit, ''); assert.equal(r.text, 'One session done this morning, with Two a day.'); });
  test('the week counts seven days and no more', () => { const r = withLog(at(1, 'am', 1200), at(6, 'pm', 600), at(7, 'am', 1200)).results('today'); assert.equal(r.big, '2'); assert.equal(r.week.length, 7); assert.equal(r.text, '2 sessions in seven days, 30 minutes, with Two a day.'); assert.ok(r.week[0].pm && r.week[5].am); });
  test('a week ticked by hand', () => { const r = withLog(at(1, 'am', 0, { hand: true })).results('week'); assert.equal(r.line, 'sessions in seven days'); assert.equal(r.text, '1 session in seven days, with Two a day.'); });
  test('the week is right on the days the clocks change', () => { mock.timers.enable({ apis: ['Date'], now: new Date(2027, 2, 29, 0, 30) }); try { const d = withLog().week().map(x => X.day(x.x)); assert.deepEqual(d, ['2027-03-23', '2027-03-24', '2027-03-25', '2027-03-26', '2027-03-27', '2027-03-28', '2027-03-29']); } finally { mock.timers.reset(); } });
});
