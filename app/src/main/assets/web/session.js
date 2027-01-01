/* Two a day: everything about a session that is not drawing or sound. What you have, what fits you, how a session is drawn,
   how the clock moves, what is remembered. Needs moves.js. Tested in test/session.test.js. */
const GEAR = { stick: 'Stick', dumbbell: 'Dumbbells', kettlebell: 'Kettlebell', bike: 'Cyclette', bench: 'Bench', barbell: 'Barbell', rack: 'Pull-up bar' };
const PLACES = { home: 'Home', gym: 'Bench press', none: 'No gear' };
const SLOT = { am: 'Morning', pm: 'Evening' };
const SORE = { neck: 'Neck', shoulder: 'Shoulder', elbow: 'Elbow', wrist: 'Wrist', back: 'Lower back', hip: 'Hip', knee: 'Knee', ankle: 'Ankle' };
// Which moves load which spot. Anything not listed is gentle on all of them.
const LOADS = {
  neck: 'neck-tilts stick-twist stick-morning stick-lunge bicycle hollow flutter superman-pull swimmers kb-halo hip-thrust bb-thrust glute-bridge single-bridge stick-situp pike bb-press db-press',
  shoulder: 'arm-circles worlds-greatest inchworm squat-reach stick-pass stick-around stick-side stick-kayak stick-twist stick-overhead kb-swing push-up pike plank-up incline-push decline-push dips db-floor db-bench db-press db-triceps db-lateral kb-press kb-halo stick-press bb-bench bb-close bb-press superman-pull swimmers reverse-plank db-revfly db-pullover renegade kb-highpull side-plank taps bench-tucks kb-windmill stick-situp jacks climbers burpee boxing db-thruster db-curlpress side-bends dead-hang scap-pull chin-up pull-up hang-knees',
  elbow: 'push-up pike plank-up incline-push decline-push dips db-floor db-bench db-press db-triceps kb-press bb-bench bb-close bb-press db-row db-one-row db-curl renegade kb-row kb-highpull bb-row bb-curl burpee boxing db-thruster db-curlpress elbow-press stick-press chin-up pull-up',
  wrist: 'cat-cow inchworm worlds-greatest push-up pike plank-up incline-push decline-push dips bird-dog taps climbers burpee reverse-plank renegade bench-tucks kb-swing kb-highpull bb-curl bb-bench bb-close bb-press dead-hang scap-pull chin-up pull-up hang-knees',
  back: 'inchworm toe-sky stick-morning hinge-drill single-hinge db-rdl kb-swing kb-deadlift bb-rdl bb-thrust superman-pull swimmers db-row db-revfly kb-row kb-highpull bb-row leg-raise hollow flutter bicycle seated-twist db-twist stick-situp bench-tucks kb-windmill burpee renegade bb-press hip-circles',
  hip: 'hip-circles leg-swings worlds-greatest side-lunge reverse-lunge split-squat db-lunge stick-lunge bulgarian step-up db-step-up kb-sumo kb-highpull single-hinge hip-thrust bb-thrust leg-raise flutter climbers high-knees skaters kb-march farmer burpee kb-swing hang-knees',
  knee: 'squat-reach worlds-greatest squat reverse-lunge split-squat side-lunge db-goblet db-lunge db-step-up step-up bulgarian kb-goblet kb-sumo stick-overhead stick-lunge jacks high-knees butt-kicks burpee skaters squat-jump bike-sprint bike-climb db-thruster kb-highpull cat-cow bird-dog db-one-row climbers',
  ankle: 'calf-raise side-lunge reverse-lunge split-squat bulgarian step-up db-step-up db-lunge stick-lunge jacks high-knees butt-kicks burpee skaters squat-jump climbers inchworm squat-reach kb-march farmer march'
};
for (const k in LOADS) LOADS[k] = new Set(LOADS[k].split(' '));
const mmss = t => { t = Math.max(0, Math.ceil(t - .001)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const PARTS = ['legs', 'push', 'hinge', 'pull', 'core', 'cardio'];
/* Upper body, lower body, and the rest. Warm-ups and cardio are told apart by name. */
const HALF = { U: ['push', 'pull'], L: ['legs', 'hinge'], X: ['core', 'cardio'] };
const UPPER = new Set('arm-circles neck-tilts hug-open stick-pass stick-around stick-kayak boxing db-curlpress'.split(' ')), LOWER = new Set('leg-swings hip-circles hinge-drill stick-morning high-knees butt-kicks skaters squat-jump bike-easy bike-sprint bike-climb'.split(' '));
const halfOf = m => UPPER.has(m.id) ? 'U' : LOWER.has(m.id) ? 'L' : Object.keys(HALF).find(h => HALF[h].includes(m.p)) || 'X';
const gearOf = m => m.g ? m.g.split(' ') : [];
const num = (v, lo, hi, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const day = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const moves = n => n + (n === 1 ? ' move' : ' moves');
const mins = e => e?.n > 0 && e.sec ? Math.max(1, Math.round(e.sec / 60)) : 0, much = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---------- what is remembered ---------- */
const BASE = { warm: 5, main: 15, work: 50, rest: 10 }, WAS = { warm: 7, main: 20, work: 50, rest: 10 }; // the defaults, and the ones of the first version
const cleanPrefs = p => { if (p && !p.v && Object.keys(WAS).every(k => p[k] === WAS[k])) p = { ...p, ...BASE }; return {
  v: 2,
  place: PLACES[p?.place] ? p.place : 'home',
  home: Array.isArray(p?.home) ? p.home.filter(g => GEAR[g]) : ['stick', 'dumbbell', 'kettlebell', 'bike', 'bench'],
  gym: Array.isArray(p?.gym) ? p.gym.filter(g => GEAR[g]) : ['bench', 'barbell'],
  warm: num(p?.warm ?? BASE.warm, 0, 15, BASE.warm), main: num(p?.main ?? BASE.main, 1, 60, BASE.main), work: num(p?.work ?? BASE.work, 10, 300, BASE.work), rest: num(p?.rest ?? BASE.rest, 0, 120, BASE.rest), quiet: !!p?.quiet, sound: p?.sound !== false,
  sore: Array.isArray(p?.sore) ? p.sore.filter(k => SORE[k]) : [],
  ban: Array.isArray(p?.ban) ? p.ban.filter(i => BY[i]) : [], t: Number(p?.t) || 0
}; };
const cleanLog = e => e && /^\d{4}-\d\d-\d\d$/.test(e.d) && SLOT[e.s] ? { d: e.d, s: e.s, n: num(e.n, 0, 999, 0), sec: num(e.sec ?? 0, 0, 86400, 0), hand: !!e.hand, moves: (Array.isArray(e.moves) ? e.moves : []).filter(i => BY[i]), t: Number(e.t) || 0 } : null;
/* Settings from the account reach a device where some were already changed by hand. Which ones, and the two put together. */
const changed = (now, before) => Object.keys(before).filter(k => k !== 't' && JSON.stringify(now[k]) !== JSON.stringify(before[k]));
const merged = (theirs, now, mine) => ({ ...theirs, ...Object.fromEntries(mine.map(k => [k, now[k]])), t: mine.length ? Date.now() : theirs.t });

/* st holds the state the page keeps: prefs, log, and S, the session of the moment. */
function sessionFor(st) {
  /* ---------- drawing a session ---------- */
  const here = () => (st.prefs.place === 'none' ? [] : st.prefs[st.prefs.place]).filter(g => !(st.S?.off || []).includes(g));
  const fits = m => { const h = here(); return gearOf(m).every(g => h.includes(g)) && !st.prefs.ban.includes(m.id) && !(st.prefs.quiet && m.hi) && !st.prefs.sore.some(k => LOADS[k].has(m.id)); };
  function ages() {
    const a = {}, keys = Object.keys(st.log).filter(k => st.log[k].n > 0).sort((x, y) => st.log[y].t - st.log[x].t).slice(0, 12);
    keys.forEach((k, i) => st.log[k].moves.forEach(id => a[id] ??= i)); return a;
  }
  function pick(part, used, prev, old) {
    const age = ages(), fam = {}; used.forEach(id => { const f = BY[id].fam; if (f) fam[f] = (fam[f] || 0) + 1; });
    const half = Object.keys(HALF).find(h => HALF[h].includes(part)), able = MOVES.filter(m => fits(m) && m.id !== old), warm = part.startsWith('warm');
    let ok = able.filter(m => warm ? m.w && (!part[4] || halfOf(m) === part[4]) : m.p === part);
    if (!ok.length) ok = able.filter(m => warm ? m.w : HALF[half].includes(m.p)); // nothing left for this part: stay with the same half of the body
    let c = ok.filter(m => !used.includes(m.id) && !(m.fam === 'bike' && fam.bike > 1));
    if (!c.length) { // everything in this group is used: take the least repeated, never twice in a row
      const n = id => used.filter(x => x === id).length, rest = ok.length ? ok : MOVES.filter(m => m.p !== 'warm' && fits(m) && m.id !== old), r2 = rest.filter(m => m.id !== prev), base = r2.length ? r2 : rest;
      const lo = Math.min(...base.map(m => n(m.id))); c = base.filter(m => n(m.id) === lo);
    }
    if (!c.length) return null;
    const last = prev && BY[prev].fam, w = c.map(m => (.12 + Math.min(age[m.id] ?? 10, 10) / 10) * (m.g ? 1.5 : 1) * (.35 ** (fam[m.fam] || 0)) * (m.light ? .4 : 1) * (m.fam && m.fam === last ? .05 : 1) * (part === 'cardio' ? .3 ** ahead(halfOf(m), used) : 1));
    let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < c.length; i++) if ((r -= w[i]) <= 0) return c[i].id;
    return c[c.length - 1].id;
  }
  const any = a => a[Math.floor(Math.random() * a.length)];
  const ahead = (h, used) => h === 'X' ? 0 : Math.max(0, used.filter(id => BY[id].p === 'cardio' && halfOf(BY[id]) === h).length - used.filter(id => BY[id].p === 'cardio' && halfOf(BY[id]) !== h).length);
  /* How often each part came up in the last sessions: what fell short goes first today. */
  function lately() {
    const c = Object.fromEntries(PARTS.map(p => [p, 0])); Object.values(st.log).filter(e => e.n > 0).sort((a, b) => b.t - a.t).slice(0, 6).forEach(e => e.moves.forEach(id => { const p = BY[id].p; if (p in c) c[p]++; })); return c;
  }
  /* The order of the parts for n moves. Upper and lower body come up equally often, whatever n is, and never drift more
     than one move apart on the way. Within each half, push and pull, legs and hinge take turns. */
  function plan(n, before) {
    const out = [], seen = lately(), had = p => before.concat(out).filter(x => x === p).length, half = h => HALF[h].reduce((a, p) => a + had(p), 0);
    while (out.length < n) {
      const left = n - out.length, u = half('U'), l = half('L'), x = half('X'), last = out[out.length - 1] || before[before.length - 1];
      let hs = u !== l ? [u < l ? 'U' : 'L', ...(left > 1 && x < Math.max(u, l) ? ['X'] : [])] : left === 1 ? ['X'] : left === 2 ? ['U', 'L'] : x < u ? ['X'] : x > u ? ['U', 'L'] : ['U', 'L', 'X'];
      const fresh = hs.filter(h => !HALF[h].includes(last)); if (fresh.length) hs = fresh;
      const ps = HALF[any(hs)], lo = Math.min(...ps.map(had)), tie = ps.filter(p => had(p) === lo), few = Math.min(...tie.map(p => seen[p])); out.push(any(tie.filter(p => seen[p] === few)));
    }
    return out;
  }
  function addMain(s, n) { for (const part of plan(n, s.parts.slice(s.warm))) { const id = pick(part, s.list, s.list[s.list.length - 1]); if (!id) break; s.list.push(id); s.parts.push(part); } }
  function addWarm(s, n, a = []) { // shoulders, hips and the whole body take turns here too
    const has = h => a.filter(i => halfOf(BY[i]) === h).length;
    while (a.length < n) { const lo = Math.min(...'ULX'.split('').map(has)), id = pick('warm' + any('ULX'.split('').filter(h => has(h) === lo)), a, a[a.length - 1]); if (!id) break; a.push(id); }
    const first = a.findIndex(i => BY[i].pulse); if (first > 0) a.unshift(a.splice(first, 1)[0]); // get warm first, then move the joints
    return a;
  }
  function draw(slot) {
    const s = st.S = { slot, date: day(), list: [], parts: [], warm: 0, i: 0, skips: 0, on: false, off: [], run: false, phase: 'ready', left: 0, sec: 0 };
    s.list = addWarm(s, st.prefs.warm); s.parts = s.list.map(i => 'warm' + halfOf(BY[i])); s.warm = s.list.length; addMain(s, st.prefs.main); return s;
  }
  function replace(i) { const id = pick(st.S.parts[i], st.S.list, st.S.list[i - 1], st.S.list[i]); if (id) st.S.list[i] = id; return id; }
  function refit(from) { for (let i = from; i < st.S.list.length; i++) if (!fits(BY[st.S.list[i]])) replace(i); }

  const didIt = (d, s) => (st.log[d + '-' + s]?.n || 0) > 0;
  const slotSec = () => st.prefs.work + st.prefs.rest;
  const toGo = () => st.S.left + (st.S.phase === 'ready' ? st.prefs.work : 0) + (st.S.list.length - st.S.i - 1) * slotSec();
  function enter() { st.S.phase = st.prefs.rest ? 'ready' : 'work'; st.S.left = st.prefs.rest || st.prefs.work; }

  /* Moves the clock on by dt seconds and says what happened on the way, in order: soon (one of the last three seconds),
     half (time to change side), go (work begins), next (on to the next move), end. */
  function advance(dt) {
    const S = st.S, seen = [];
    while (dt > 0) {
      const was = S.left, step = Math.min(dt, S.left), m = BY[S.list[S.i]], c = Math.ceil(S.left - step); S.left -= step; S.sec += step; dt -= step;
      if (c < Math.ceil(was) && c > 0 && c <= 3) seen.push('soon');
      if (m.sd && S.phase === 'work' && was > st.prefs.work / 2 && S.left <= st.prefs.work / 2) seen.push('half');
      if (S.left > .001) break;
      if (S.phase === 'ready') { S.phase = 'work'; S.left = st.prefs.work; seen.push('go'); continue; }
      S.i++; seen.push('next'); if (S.i >= S.list.length) { seen.push('end'); break; }
      enter();
    }
    return seen;
  }

  /* ---------- results ---------- */
  const PART = { am: 'this morning', pm: 'this evening' };
  const today = () => ['am', 'pm'].map(s => st.log[day() + '-' + s]).filter(e => e?.n > 0).sort((a, b) => b.t - a.t)[0];
  const week = () => [...Array(7)].map((_, i) => { const x = new Date(); x.setDate(x.getDate() - 6 + i); return { x, am: st.log[day(x) + '-am'], pm: st.log[day(x) + '-pm'] }; });
  function results(span) { // what the picture and the message say
    const e = today(), W = week(), done = W.flatMap(d => [d.am, d.pm]).filter(x => x?.n > 0), m = done.reduce((a, x) => a + mins(x), 0);
    if (span === 'today' && e) { const hand = e.hand || !mins(e); return { slot: e.s, big: hand ? 'Done' : String(mins(e)), unit: hand ? '' : 'min', line: hand ? `One session ${PART[e.s]}` : `${moves(e.n)} ${PART[e.s]}`, ids: e.moves, text: hand ? `One session done ${PART[e.s]}, with Two a day.` : `${much(mins(e), 'minute')}, ${moves(e.n)} ${PART[e.s]}, with Two a day.` }; }
    if (done.length) return { slot: st.S.slot, week: W, big: String(done.length), unit: 'of 14', line: m ? `sessions in seven days, ${much(m, 'minute')}` : 'sessions in seven days', ids: done.flatMap(x => x.moves), text: `${much(done.length, 'session')} in seven days${m ? ', ' + much(m, 'minute') : ''}, with Two a day.` };
    return null;
  }
  return { here, fits, ages, pick, lately, plan, addMain, addWarm, draw, replace, refit, didIt, slotSec, toGo, enter, advance, today, week, results };
}
if (typeof module === 'object') module.exports = { GEAR, PLACES, SLOT, SORE, LOADS, PARTS, HALF, UPPER, LOWER, mmss, halfOf, gearOf, num, day, moves, BASE, cleanPrefs, cleanLog, changed, merged, mins, much, sessionFor };
