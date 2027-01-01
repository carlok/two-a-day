/* Two a day: the exercise list and the little engine that draws each one.
   World units: x to the right, y up, floor at y = 0. Angles in degrees, 0 = right, 90 = up.
   A limb target is [x,y] (solved with two-bone IK), P(angle,reach) or K(upperAngle,lowerAngle). */
const ARM = 25, LEG = 40, TORSO = 46;
const rad = a => a * Math.PI / 180;
const pol = (o, a, r) => [o[0] + r * Math.cos(rad(a)), o[1] + r * Math.sin(rad(a))];
const P = (a, r = 1) => ({ a, r });
const K = (u, f, lu = 1, lf = 1) => ({ u, f, lu, lf });
const mix = (a, b, t) => a + (b - a) * t;
const turn = (a, b, t) => a + (((b - a + 540) % 360 + 360) % 360 - 180) * t;

function limb(o, g, L, s, flat = 1) {
  if (g.u !== undefined) {
    const j = pol(o, g.u, L * g.lu), e = pol(j, g.f, L * g.lf);
    return { j, e, k: g };
  }
  const T = Array.isArray(g) ? g : pol(o, g.a, g.r * 2 * L);
  const dx = T[0] - o[0], dy = T[1] - o[1], raw = Math.hypot(dx, dy) || .01;
  const d = Math.min(raw, 2 * L - .01), base = Math.atan2(dy, dx) * 180 / Math.PI;
  const h = Math.sqrt(L * L - d * d / 4) * flat, e = pol(o, base, d);
  const j = pol(pol(o, base, d / 2), base + 90 * s, h);
  const ang = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI;
  const len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]) / L;
  return { j, e, k: { u: ang(o, j), f: ang(j, e), lu: len(o, j), lf: len(j, e) } };
}

/* Ankle limits for a foot in the air, from the shin's direction: 90 is standing, less points the toes, more pulls them up. */
const ankle = (shin, f, lo = 35, hi = 110) => { const a = ((f - shin + 180) % 360 + 360) % 360 - 180; return shin + Math.min(hi, Math.max(lo, a)); };
const flipT = g => Array.isArray(g) ? [-g[0], g[1]] : g.u !== undefined ? K(180 - g.u, 180 - g.f, g.lu, g.lf) : P(180 - g.a, g.r);
function fill(p, v) {
  const q = { t: 90, b: 0, n: 0, ts: 1, sw: 1, sl: 64, z: 1, ...p };
  if (v === 'f') {
    q.a2 ??= flipT(q.a); q.l2 ??= flipT(q.l); q.f ??= -25; q.f2 ??= 180 - q.f; q.ea ??= 1; q.ea2 ??= -q.ea;
  } else {
    q.a2 ??= q.a; q.l2 ??= q.l; q.f ??= 0; q.f2 ??= Array.isArray(q.l2) && !Array.isArray(q.l) ? 0 : q.f; q.ea ??= -1; q.ea2 ??= q.ea;
  }
  return q;
}
const swap = p => ({ ...p, a: p.a2, a2: p.a, l: p.l2, l2: p.l, f: p.f2 ?? p.f ?? 0, f2: p.f ?? 0 });
const mir = p => { const q = fill(p, 'f'); return { ...q, h: [-q.h[0], q.h[1]], t: 180 - q.t, n: -q.n, a: flipT(q.a2), a2: flipT(q.a), l: flipT(q.l2), l2: flipT(q.l), f: 180 - q.f2, f2: 180 - q.f }; };
const mv = (p, dx) => { const s = g => Array.isArray(g) ? [g[0] + dx, g[1]] : g; const q = { ...p, h: s(p.h) }; for (const k of ['a', 'a2', 'l', 'l2']) if (p[k]) q[k] = s(p[k]); return q; };

function solve(q, v) {
  const front = v === 'f', sh = pol(q.h, q.t, TORSO * q.ts), nx = q.t - 90;
  const sR = front ? pol(sh, nx, 16 * q.sw) : sh, sL = front ? pol(sh, nx + 180, 16 * q.sw) : sh;
  const hR = front ? [q.h[0] + 8, q.h[1]] : q.h, hL = front ? [q.h[0] - 8, q.h[1]] : q.h;
  const fa = q.sa ? .02 : 1, fl = front ? .5 : 1;
  return {
    q, sh, sR, sL, hR, hL, head: pol(sh, q.t + q.n, 21),
    a: limb(sR, q.a, ARM, q.ea, fa), a2: limb(sL, q.a2, ARM, q.ea2, fa),
    l: limb(hR, q.l, LEG, 1, fl), l2: limb(hL, q.l2, LEG, front ? -1 : 1, fl)
  };
}
const EXTRA = ['yw', 'hz', 'fz', 'az', 'pt', 'pf', 'fl', 'hy']; // only the 3D athlete reads these
function between(A, B, t, v) {
  const q = { ...A };
  for (const k of ['t', 'b', 'n', 'ts', 'sw', 'sl']) q[k] = mix(A[k], B[k], t);
  q.h = [mix(A.h[0], B.h[0], t), mix(A.h[1], B.h[1], t)];
  q.f = turn(A.f, B.f, t); q.f2 = turn(A.f2, B.f2, t);
  for (const k of EXTRA) if (A[k] !== undefined || B[k] !== undefined) q[k] = mix(A[k] ?? B[k], B[k] ?? A[k], t);
  let sa, sb;
  for (const k of ['a', 'a2', 'l', 'l2']) {
    let x = A[k], y = B[k];
    if (Array.isArray(x) && Array.isArray(y)) { const far = k[0] === 'l' && Math.abs(x[0] - y[0]) > 18 ? 9 * Math.sin(Math.PI * t) : 0; q[k] = [mix(x[0], y[0], t), mix(x[1], y[1], t) + far]; if (far > 1) (q.air ??= {})[k] = 1; continue; }
    if (x.a !== undefined && y.a !== undefined) { q[k] = P(turn(x.a, y.a, t), mix(x.r, y.r, t)); continue; }
    sa ??= solve(A, v); sb ??= solve(B, v); x = sa[k].k; y = sb[k].k;
    q[k] = K(turn(x.u, y.u, t), turn(x.f, y.f, t), mix(x.lu, y.lu, t), mix(x.lf, y.lf, t));
  }
  return q;
}
function poseAt(m, time) {
  const d = m.d || 2.6, u = ((time / d) % 1 + 1) % 1;
  if (m.fn) return fill(m.fn(u), m.v);
  m._k ??= m.k.map(p => fill(p, m.v));
  const s = m.s || m.k.map((_, i) => i), x = u * s.length, i = Math.floor(x) % s.length;
  let t = Math.min(1, Math.max(0, (x - i - .08) / .84)); t = t * t * (3 - 2 * t);
  return between(m._k[s[i]], m._k[s[(i + 1) % s.length]], t, m.v);
}

/* ---------- drawing ---------- */
const r1 = n => Math.round(n * 10) / 10;
const pt = p => r1(p[0]) + ' ' + r1(-p[1]);
const ln = (pts, w, c, x = '') => `<path d="M${pts.map(pt).join('L')}" stroke="var(--${c})" stroke-width="${w}" ${x}/>`;
const ci = (p, r, c) => `<circle cx="${r1(p[0])}" cy="${r1(-p[1])}" r="${r}" fill="var(--${c})"/>`;
const mid = (a, b, t = .5) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
const BUTT = 'stroke-linecap="butt"';

const dumbbell = (p, ang, c = 'eq') => ln([pol(p, ang, -8), pol(p, ang, 8)], 4, 'metal') +
  ln([pol(p, ang, -15), pol(p, ang, -7)], 15, c, BUTT) + ln([pol(p, ang, 7), pol(p, ang, 15)], 15, c, BUTT);
const kettle = (p, d) => { const c = pol(p, d, 5), b = pol(p, d, 19);
  return `<circle cx="${r1(c[0])}" cy="${r1(-c[1])}" r="7" fill="none" stroke="var(--metal)" stroke-width="4.5"/>` + ci(b, 12, 'eq') + ci(pol(b, 125, 6), 2.6, 'shine'); };
const rod = (c, ang, h) => ln([pol(c, ang, -h), pol(c, ang, h)], 5.5, 'eq');
const plates = p => ci([p[0] + 7, p[1] + 4], 17, 'eqd') + ln([[p[0] + 7, p[1] + 4], p], 5, 'metal') + ci(p, 17, 'eq') + ci(p, 7, 'eqd') + ci(p, 3, 'metal');

function gear(m, s, when) {
  const e = m.e; if (!e) return '';
  const A = s.a, B = s.a2, per = l => dir(l.j, l.e) + 90, c = mid(A.e, B.e);
  if (when === 'far') return e === 'db2' ? dumbbell(B.e, m.da ?? per(B), 'eqd') : '';
  if (when !== (s.q.z < 0 ? 'back' : 'near')) return '';
  switch (e) {
    case 'db2': return (m.v === 'f' ? dumbbell(B.e, m.da ?? per(B)) : '') + dumbbell(A.e, m.da ?? per(A));
    case 'db1': return dumbbell(A.e, m.da ?? per(A));
    case 'dbm': return dumbbell(c, m.da ?? 90);
    case 'kb': return kettle(A.e, m.kd ?? -90);
    case 'kba': return kettle(A.e, dir(A.j, A.e));
    case 'kbm': return kettle(c, m.kd ?? -90);
    case 'stick': return m.v === 'f' ? rod(c, dir(B.e, A.e), s.q.sl) : rod(A.e, 24, 30);
    case 'stickN': return m.v === 'f' ? rod(c, dir(B.e, A.e), s.q.sl) : rod(pol(s.sh, s.q.t + 100, 9), 24, 30);
    case 'bar': return plates(A.e);
    case 'barH': return plates(pol(s.q.h, s.q.t - 90, 17));
  }
  return '';
}
function furniture(m) {
  let o = '';
  if (m.mat) o += `<rect x="-96" y="-2" width="192" height="6" rx="3" fill="var(--prop)"/>`;
  if (m.bench) { const [a, b] = m.bench;
    o += ln([[a + 14, 30], [a + 14, 3]], 7, 'propd') + ln([[b - 14, 30], [b - 14, 3]], 7, 'propd') + ln([[a + 4, 3], [a + 24, 3]], 6, 'propd') + ln([[b - 24, 3], [b - 4, 3]], 6, 'propd') +
      `<rect x="${a}" y="-36" width="${b - a}" height="10" rx="4" fill="var(--prop)"/>`; }
  if (m.bike) o += ln([[-44, 3], [-18, 3]], 7, 'propd') + ln([[44, 3], [72, 3]], 7, 'propd') + ln([[-31, 5], [10, 34], [58, 6]], 7, 'prop') +
    `<circle cx="48" cy="-36" r="23" fill="none" stroke="var(--eq)" stroke-width="7"/>` + ci([48, 36], 5, 'propd') +
    ln([[10, 34], [-18, 88]], 7, 'prop') + ln([[-31, 90], [-4, 90]], 8, 'propd') + ln([[44, 52], [36, 106], [50, 113]], 6, 'prop');
  return o;
}
function figure(m, time, o = {}) {
  const q = o.q || poseAt(m, time), v = m.v, s = solve(q, v), f = v === 'f';
  const arm = (l, sh, c) => ln([sh, l.j, l.e], 10, c) + ci(l.e, 5.5, c);
  const leg = (l, hip, c, fa, sc, shc) => (!f && l.e[1] > 16 && (fa = ankle(dir(l.j, l.e), fa)), '') + ln([hip, l.j], 15, c) + ln([l.j, l.e], 11.5, c) + ln([hip, mid(hip, l.j, .5)], 18, shc) +
    ln([pol(l.e, fa, -2), pol(l.e, fa, f ? 6 : 13)], 9, sc);
  const shx = s.q.h[0] * .5 + (s.l.e[0] + s.l2.e[0]) * .25;
  let out = o.ghost ? '' : `<ellipse cx="${r1(mid([shx, 0], [s.sh[0], 0], .3)[0])}" cy="4" rx="${m.mat || m.bench ? 92 : 58}" ry="6" fill="var(--shade)"/>` + furniture(m);
  out += gear(m, s, 'back');
  const bow = pol(mid(s.q.h, s.sh), q.t + 90, q.b * 2);
  const torso = f
    ? `<path d="M${pt(s.sL)}L${pt(s.sR)}L${pt(s.hR)}L${pt(s.hL)}Z" fill="var(--top)" stroke="var(--top)" stroke-width="13"/>`
    : `<path d="M${pt(s.q.h)}Q${pt(bow)} ${pt(s.sh)}" stroke="var(--top)" stroke-width="23"/>`;
  const ha = q.t + q.n, band = pol(s.head, ha, 4);
  const head = ln([s.sh, s.head], 9, 'fig') + (f || m.nn ? '' : ci(pol(s.head, ha - 90, 11), 3, 'fig')) + ci(s.head, 12, 'fig') +
    ln([pol(band, ha + 90, 10.5), pol(band, ha - 90, 10.5)], 5, 'band') + (f || m.nn ? '' : ln([pol(band, ha + 90, 10), pol(band, ha + 115, 18)], 4, 'band'));
  if (f) out += leg(s.l2, s.hL, 'fig', q.f2, 'shoe', 'short') + leg(s.l, s.hR, 'fig', q.f, 'shoe', 'short') +
    (m.ab ? arm(s.a2, s.sL, 'fig') + arm(s.a, s.sR, 'fig') : '') + torso + head + (m.ab ? '' : arm(s.a2, s.sL, 'fig') + arm(s.a, s.sR, 'fig')) + gear(m, s, 'near') +
    (m.e ? ci(s.a.e, 5.5, 'fig') + ci(s.a2.e, 5.5, 'fig') : '');
  else out += gear(m, s, 'far') + arm(s.a2, s.sL, 'far') + leg(s.l2, s.hL, 'far', q.f2, 'shoed', 'shortd') + torso + head +
    (m.bike ? ln([[10, 34], pol(s.l.e, -60, 8)], 5, 'metal') : '') + leg(s.l, s.hR, 'fig', q.f, 'shoe', 'short') +
    (m.e === 'barH' ? gear(m, s, 'near') : '') + arm(s.a, s.sR, 'fig') + (m.e && m.e !== 'barH' ? gear(m, s, 'near') + (m.e === 'bar' ? '' : ci(s.a.e, 5.5, 'fig')) : '');
  return o.ghost ? `<g opacity=".28">${out}</g>` : out;
}
const keyTime = (m, i) => { const d = m.d || 2.6; if (m.fn) return d * (i ? (m.tk ?? .3) : 0); const s = m.s || m.k.map((_, j) => j); return d * s.indexOf(i) / s.length; };
const still = m => figure(m, keyTime(m, m.k ? (m.tk ?? 1) : 1));

/* ---------- base poses ---------- */
const both = o => o?.a && !o.a2 ? { a2: o.a } : {};
const st = o => ({ h: [0, 84], l: [4, 5], l2: [-4, 5], a: P(-84, .98), a2: P(-96, .98), ...both(o), ...o });
const sq = o => ({ h: [-26, 44], t: 60, l: [6, 5], l2: [0, 5], a: P(2), n: 14, ...o });
const hg = o => ({ h: [-20, 79], t: 14, l: [4, 5], l2: [-2, 5], a: P(-90), n: 12, ...o });
const fr = o => ({ h: [0, 84], l: [12, 5], a: P(-76, .98), ...o });
const plank = (sy, o = {}, ax = -61, ay = 12) => { const dy = sy - ay, dx = Math.sqrt(126 * 126 - dy * dy);
  return { h: [ax + dx * .635, ay + dy * .635], t: Math.atan2(dy, dx) * 180 / Math.PI, l: [ax, ay], f: -75, n: 8, a: [60, 3], ...o }; };
const qd = o => ({ h: [-20, 46], t: 7, l: K(-90, 180), f: 204, a: [30, 3], n: 5, ...o });
const su = o => ({ h: [10, 10], t: 180, l: [48, 5], a: P(-4), ...o });
const bn = o => ({ h: [15, 47], t: 180, l: [48, 5], ...o });
const lunge = o => ({ h: [-20, 50], t: 88, l: [6, 5], l2: [-62, 10], f2: -60, a: P(-88, .98), a2: P(-92, .98), ...both(o), ...o });
const armsHip = { a: K(-140, -62) }, armsHipF = { a: K(-38, -148) };
const ride = (u, o) => { const w = -360 * u, C = [10, 34], A = pol(C, w, 13), B = pol(C, w + 180, 13);
  return { h: [-15, 100], t: 62, l: [A[0] - 4, A[1] + 7], l2: [B[0] - 4, B[1] + 7], f: -12, a: [48, 115], n: 12, ...o }; };

const DB = 'dumbbell', KB = 'kettlebell', ST = 'stick', BK = 'bike', BE = 'bench', BB = 'barbell';
/* p pattern · fam similar moves · g gear · m muscles · c cues · sd change side · hi jumping · w also a warm-up */
const MOVES = [
  /* ---- warm-up ---- */
  { id: 'march', n: 'March on the spot', p: 'warm', w: 1, pulse: 1, m: 'Whole body', c: ['Lift each knee to hip height and swing the opposite arm.', 'Stay tall and breathe through your nose if you can.'], d: 1.9, s: [0, 1, 2, 1],
    k: [st({ l: K(-6, -94), l2: [-2, 5], f: -8, a: K(-118, -50), a2: K(-62, 25) }), st(), swap(st({ l: K(-6, -94), l2: [-2, 5], f: -8, a: K(-118, -50), a2: K(-62, 25) }))], tk: 0 },
  { id: 'arm-circles', n: 'Big arm circles', p: 'warm', w: 1, m: 'Shoulders', c: ['Draw slow circles as large as your shoulders allow.', 'Go backwards first, then forwards.'], d: 3, fn: u => st({ a: P(-90 - 360 * u), a2: P(90 - 360 * u) }), tk: .35 },
  { id: 'neck-tilts', n: 'Neck tilts', p: 'warm', w: 1, m: 'Neck', c: ['Drop one ear towards the shoulder, pause, change side.', 'Keep both shoulders low. Never force it.'], v: 'f', d: 4, s: [0, 1, 2, 1], k: [fr({ n: -26 }), fr({}), fr({ n: 26 })], tk: 0 },
  { id: 'hip-circles', n: 'Hip circles', p: 'warm', w: 1, m: 'Hips, lower back', c: ['Hands on hips, draw a wide circle with the pelvis.', 'Feet stay flat. Reverse halfway.'], v: 'f', d: 2.6, fn: u => { const c = Math.cos(6.283 * u), s = Math.sin(6.283 * u); return fr({ h: [14 * c, 82 + 3 * s], t: 90 + 16 * c, n: -14 * c, l: [20, 5], ...armsHipF }); }, tk: 0 },
  { id: 'side-bends', n: 'Standing side bends', p: 'warm', w: 1, m: 'Waist, lats', c: ['Reach one arm over your head and lean away from it.', 'Bend straight to the side, without twisting.'], v: 'f', d: 3.6, s: [0, 1, 2, 1], k: [fr({ h: [-8, 83], t: 68, l: [18, 5], a: P(-96, .95), a2: P(58), ea2: 1 }), fr({ l: [18, 5] }), mir(fr({ h: [-8, 83], t: 68, l: [18, 5], a: P(-96, .95), a2: P(58), ea2: 1 }))], tk: 0 },
  { id: 'leg-swings', n: 'Leg swings', p: 'warm', w: 1, sd: 1, m: 'Hips, hamstrings', c: ['Swing one straight leg forwards and back like a pendulum.', 'Hold a wall or your stick if you wobble.'], d: 1.9, k: [st({ l: P(-50, .93), f: 42, l2: [-2, 5], a: P(-120), a2: P(-45) }), st({ l: P(-120, .93), f: -42, l2: [-2, 5], a: P(-48), a2: P(-122), t: 84 })], tk: 0 },
  { id: 'cat-cow', n: 'Cat and cow', p: 'warm', w: 1, mat: 1, m: 'Spine', c: ['On hands and knees, round your back up and drop the head.', 'Then let the belly sink and look forward. Move with your breath.'], d: 4, k: [qd({ b: 13, n: -48 }), qd({ b: -9, n: 30 })], tk: 0 },
  { id: 'inchworm', n: 'Inchworm', p: 'warm', w: 1, m: 'Hamstrings, shoulders, core', c: ['Fold down, put your hands on the floor and walk them out to a plank.', 'Walk them back and stand up. Bend the knees as much as you need.'], d: 5, s: [0, 1, 2, 1],
    k: [mv(st({ a: P(-88) }), -50), mv({ h: [-10, 80], t: -62, l: [4, 5], l2: [-2, 5], a: [31, 3], n: -10 }, -50), plank(50, { a: [77, 3] }, -46)], tk: 1 },
  { id: 'worlds-greatest', n: 'Lunge and open', p: 'warm', w: 1, sd: 1, m: 'Hips, upper back', c: ['Step into a long lunge and put the inside hand on the floor.', 'Turn your chest and reach the other arm to the ceiling.'], d: 3.6, k: [{ h: [3, 38], t: 17, l: [40, 5], l2: [-64, 12], f2: -70, a: P(-90, .94), a2: [54, 3], n: 6 }, { h: [3, 38], t: 19, l: [40, 5], l2: [-64, 12], f2: -70, a: P(90), a2: [54, 3], n: 6 }] },
  { id: 'hinge-drill', n: 'Hip hinge, hands on hips', p: 'warm', w: 1, fam: 'goodmorning', m: 'Hamstrings, glutes', c: ['Push your hips back as if closing a door with them.', 'Back flat, knees soft. Stop when the hamstrings pull.'], k: [st(armsHip), hg({ a: K(-216, -138) })] },
  { id: 'squat-reach', n: 'Squat and reach', p: 'warm', w: 1, fam: 'squat', m: 'Legs, shoulders', c: ['Sit into an easy squat, then stand and reach for the ceiling.', 'Only go as deep as feels smooth.'], k: [st({ a: P(86), a2: P(92) }), sq({ h: [-22, 52], t: 62, a: P(-20) })] },
  { id: 'toe-sky', n: 'Toes, then sky', p: 'warm', w: 1, m: 'Hamstrings, back', c: ['Fold forward and let the arms hang towards your toes.', 'Roll up slowly and stretch tall.'], d: 4, k: [st({ a: P(86), a2: P(92) }), { h: [-12, 81], t: -52, l: [4, 5], l2: [-2, 5], a: [16, 4], b: 5, n: -12 }] },
  { id: 'hug-open', n: 'Hug and open', p: 'warm', w: 1, m: 'Chest, upper back', c: ['Open your arms wide and squeeze the shoulder blades.', 'Then give yourself a hug, swapping the arm on top each time.'], v: 'f', d: 2.2, k: [fr({ a: P(6) }), fr({ a: K(-20, 196, .7, .95), a2: K(200, -12, .7, .95) })], tk: 0 },
  { id: 'stick-pass', n: 'Stick pass-through', p: 'warm', w: 1, g: ST, m: 'Shoulders, chest', c: ['Hold the stick very wide and lift it over your head and down behind you.', 'Arms straight. Widen the grip if the shoulders pinch.'], v: 'f', e: 'stick', d: 4.6, fn: u => { const q = .12 + .8 * (1 - Math.cos(6.283 * u)), ph = Math.PI * q; return fr({ a: [42, 134 - 45 * Math.cos(ph)], sa: 1, sl: 66, z: q > 1.04 ? -1 : 1 }); }, tk: .27 },
  { id: 'stick-twist', n: 'Stick twists', p: 'warm', w: 1, g: ST, m: 'Waist, mid back', c: ['Rest the stick across your upper back, hands on its ends.', 'Turn the chest left and right. Hips face forward.'], v: 'f', e: 'stickN', d: 2.6, s: [0, 1, 2, 1], k: [fr({ l: [16, 5], sw: .6, a: [26, 126], a2: [-26, 142], sl: 38, ea: -1 }), fr({ l: [16, 5], a: [48, 136], sl: 66, ea: -1 }), fr({ l: [16, 5], sw: .6, a: [26, 142], a2: [-26, 126], sl: 38, ea: -1 })] },
  { id: 'stick-side', n: 'Stick side bends', p: 'warm', w: 1, g: ST, m: 'Waist, lats', c: ['Hold the stick overhead with a wide grip.', 'Lean to one side, pause, come up, then the other.'], v: 'f', e: 'stick', d: 3.6, s: [0, 1, 2, 1], k: [fr({ h: [-9, 83], t: 68, l: [18, 5], a: P(44), a2: P(92), ea: -1 }), fr({ l: [18, 5], a: P(66), ea: -1 }), mir(fr({ h: [-9, 83], t: 68, l: [18, 5], a: P(44), a2: P(92), ea: -1 }))], tk: 0 },
  { id: 'stick-morning', n: 'Stick good morning', p: 'warm', w: 1, g: ST, fam: 'goodmorning', m: 'Hamstrings, back', c: ['Stick across your upper back. Push the hips back and bow.', 'The back stays as straight as the stick.'], e: 'stickN', k: [st({ a: K(-100, 105, .8, .9) }), hg({ a: K(-176, 29, .8, .9) })] },
  { id: 'stick-kayak', n: 'Kayak strokes', p: 'warm', w: 1, pulse: 1, g: ST, m: 'Shoulders, waist', c: ['Knees slightly bent, paddle the stick from side to side.', 'Let the trunk turn with every stroke. Keep it flowing.'], v: 'f', e: 'stick', d: 1.5, k: [fr({ h: [0, 76], l: [20, 5], a: [36, 92], a2: [-20, 134], sw: .85 }), mir(fr({ h: [0, 76], l: [20, 5], a: [36, 92], a2: [-20, 134], sw: .85 }))], tk: 0 },
  { id: 'bike-easy', n: 'Easy spin', p: 'warm', w: 1, pulse: 1, g: BK, fam: 'bike', bike: 1, m: 'Legs, heart', c: ['Light resistance, smooth circles.', 'You should be able to chat.'], d: 1, fn: u => ride(u) },

  /* ---- legs ---- */
  { id: 'squat', n: 'Bodyweight squat', p: 'legs', fam: 'squat', m: 'Quads, glutes', c: ['Feet shoulder-width, sit down between your heels.', 'Chest up, knees follow the toes. Drive up through the whole foot.'], k: [st(), sq()] },
  { id: 'reverse-lunge', n: 'Reverse lunge', p: 'legs', fam: 'lunge', m: 'Quads, glutes', c: ['Step back and lower the back knee close to the floor.', 'Push through the front heel to return. Alternate legs.'], d: 4.4, s: [0, 1, 0, 2], k: [st(armsHip), lunge({ ...armsHip }), swap(lunge({ a: K(-140, -62), a2: K(-140, -62) }))] },
  { id: 'split-squat', n: 'Split squat', p: 'legs', fam: 'lunge', sd: 1, m: 'Quads, glutes', c: ['Stay in a long split stance and move straight up and down.', 'Front heel heavy, torso tall.'], k: [{ h: [-24, 74], t: 90, l: [6, 5], l2: [-60, 11], f2: -60, ...armsHip }, lunge({ ...armsHip })] },
  { id: 'side-lunge', n: 'Side lunge', p: 'legs', w: 1, fam: 'sidelunge', m: 'Inner thighs, glutes', c: ['Take a wide stance and sit to one side, other leg straight.', 'Both feet stay flat. Push back to the middle and change.'], v: 'f', d: 4, s: [0, 1, 2, 1], k: [fr({ h: [26, 50], t: 78, l: [44, 5], l2: [-46, 5], a: K(-60, 170), a2: K(230, 20) }), fr({ h: [0, 74], l: [45, 5], l2: [-45, 5], a: K(-60, 190), a2: K(240, -10) }), mir(fr({ h: [26, 50], t: 78, l: [44, 5], l2: [-46, 5], a: K(-60, 170), a2: K(230, 20) }))], tk: 0 },
  { id: 'calf-raise', n: 'Calf raises', p: 'legs', w: 1, light: 1, fam: 'calf', m: 'Calves', c: ['Rise onto the balls of your feet, pause at the top.', 'Lower slowly. Do them one leg at a time if it is too easy.'], d: 2.2, k: [st(armsHip), st({ h: [3, 95], l: [3, 16], l2: [-4, 16], f: -48, ...armsHip })] },
  { id: 'db-goblet', n: 'Dumbbell goblet squat', p: 'legs', g: DB, fam: 'squat', m: 'Quads, glutes, core', c: ['Hold one dumbbell upright against your chest.', 'Squat between your knees, elbows pointing down.'], e: 'dbm', k: [st({ a: K(-72, 40) }), sq({ a: K(-85, 30), t: 66 })] },
  { id: 'db-lunge', n: 'Dumbbell reverse lunge', p: 'legs', g: DB, fam: 'lunge', m: 'Quads, glutes, grip', c: ['A dumbbell in each hand, arms hanging.', 'Step back, lower under control, return. Alternate legs.'], e: 'db2', da: 0, d: 4.4, s: [0, 1, 0, 2], k: [st({ a: P(-90), a2: P(-90) }), lunge({ a: P(-90), a2: P(-90) }), swap(lunge({ a: P(-90), a2: P(-90) }))] },
  { id: 'db-step-up', n: 'Dumbbell step-up', p: 'legs', g: DB + ' ' + BE, fam: 'step', sd: 1, m: 'Glutes, quads', c: ['Whole foot on the bench. Stand up using that leg only.', 'Step down slowly. Check first that the bench does not rock.'], e: 'db2', da: 0, bench: [16, 122], d: 3.4, k: [mv(st({ l: [56, 41], l2: [2, 5], a: P(-90), a2: P(-90), t: 82 }), -18), { h: [30, 119], t: 88, l: [36, 41], l2: [28, 44], a: P(-90), a2: P(-90) }] },
  { id: 'step-up', n: 'Step-up', p: 'legs', g: BE, fam: 'step', m: 'Glutes, quads', c: ['Step onto the bench, stand tall, step down the same way.', 'Keep the knee over the foot. Alternate legs.'], bench: [16, 122], d: 2.8, k: [mv(st({ l: [56, 41], l2: [2, 5], t: 80, a: K(-110, -40), a2: K(-60, 30) }), -18), { h: [30, 119], t: 90, l: [36, 41], l2: [28, 44], a: K(-70, 10), a2: K(-110, -40) }] },
  { id: 'bulgarian', n: 'Bulgarian split squat', p: 'legs', g: BE, fam: 'lunge', sd: 1, m: 'Quads, glutes', c: ['Back foot on the bench, front foot well forward.', 'Drop straight down. Add dumbbells when it gets easy.'], bench: [-124, -40], k: [{ h: [-2, 80], t: 86, l: [20, 5], l2: [-54, 46], f2: 200, ...armsHip }, { h: [-8, 50], t: 80, l: [20, 5], l2: [-54, 46], f2: 200, ...armsHip }] },
  { id: 'kb-goblet', n: 'Kettlebell goblet squat', p: 'legs', g: KB, fam: 'squat', m: 'Quads, glutes, core', c: ['Hold the kettlebell by the horns, close to your chest.', 'Sit deep, let the elbows pass inside the knees.'], e: 'kbm', k: [st({ a: K(-72, 48) }), sq({ a: K(-85, 34), t: 66 })] },
  { id: 'kb-sumo', n: 'Kettlebell sumo squat', p: 'legs', g: KB, fam: 'squat', m: 'Inner thighs, glutes', c: ['Wide stance, toes turned out, kettlebell hanging between your legs.', 'Sit straight down. Squeeze the glutes at the top.'], v: 'f', e: 'kbm', k: [fr({ h: [0, 78], l: [34, 5], a: [4, 82] }), fr({ h: [0, 50], l: [34, 5], a: [4, 52] })] },
  { id: 'stick-overhead', n: 'Stick overhead squat', p: 'legs', w: 1, g: ST, fam: 'squat', m: 'Legs, shoulders, upper back', c: ['Press the stick overhead with a wide grip and keep it there.', 'Squat as deep as you can with the stick above your feet.'], v: 'f', e: 'stick', k: [fr({ l: [22, 5], a: P(62), ea: -1 }), fr({ h: [0, 48], l: [22, 5], a: P(62), ea: -1 })] },
  { id: 'stick-lunge', n: 'Stick lunge', p: 'legs', g: ST, fam: 'lunge', m: 'Quads, glutes, balance', c: ['Stick across your upper back, chest proud.', 'Step back into a lunge and return. Alternate legs.'], e: 'stickN', d: 4.4, s: [0, 1, 0, 2], k: [st({ a: K(-100, 105, .8, .9), a2: K(-100, 105, .8, .9) }), lunge({ a: K(-100, 105, .8, .9), a2: K(-100, 105, .8, .9) }), swap(lunge({ a: K(-100, 105, .8, .9), a2: K(-100, 105, .8, .9) }))] },

  /* ---- hinge ---- */
  { id: 'glute-bridge', n: 'Glute bridge', p: 'hinge', w: 1, fam: 'bridge', mat: 1, m: 'Glutes, hamstrings', c: ['On your back, feet close to your hips. Lift until knees, hips and shoulders line up.', 'Squeeze for a second at the top.'], k: [su(), su({ h: [-3, 35], t: 212, n: -40 })] },
  { id: 'single-bridge', n: 'Single-leg glute bridge', p: 'hinge', fam: 'bridge', sd: 1, mat: 1, m: 'Glutes, hamstrings', c: ['One foot on the floor, the other leg straight out.', 'Lift the hips without letting one side drop.'], k: [su({ l2: P(28) }), su({ h: [-3, 35], t: 212, l2: P(12), n: -39 })] },
  { id: 'single-hinge', n: 'Single-leg hinge', p: 'hinge', fam: 'hinge', sd: 1, m: 'Hamstrings, balance', c: ['Stand on one leg and tip forward, the other leg long behind you.', 'Hips stay level. Touch a wall if you need to.'], k: [st({ l2: [-7, 5], f2: 0 }), { h: [-6, 83], t: 8, l: [2, 5], l2: P(174), f2: -90, a: P(-90), n: 10 }] },
  { id: 'db-rdl', n: 'Dumbbell Romanian deadlift', p: 'hinge', g: DB, fam: 'hinge', m: 'Hamstrings, glutes, back', c: ['Slide the dumbbells down your thighs as the hips go back.', 'Stop mid-shin, back flat, then stand tall.'], e: 'db2', da: 0, k: [st({ a: P(-82), a2: P(-86) }), hg()] },
  { id: 'kb-swing', n: 'Kettlebell swing', p: 'hinge', g: KB, fam: 'swing', m: 'Glutes, hamstrings, heart', c: ['Hike the bell back between your legs, then snap the hips forward.', 'The arms only guide it. Stop if your lower back takes over.'], e: 'kba', d: 1.7, k: [hg({ h: [-22, 73], t: 24, a: P(-122) }), st({ t: 92, a: P(4), a2: P(4) })], tk: 1 },
  { id: 'kb-deadlift', n: 'Kettlebell deadlift', p: 'hinge', g: KB, fam: 'hinge', m: 'Glutes, hamstrings, back', c: ['Kettlebell between your feet. Hips back, grab it, chest up.', 'Push the floor away and stand. Same path down.'], e: 'kb', k: [st({ a: P(-88), a2: P(-88) }), { h: [-26, 58], t: 34, l: [6, 5], l2: [0, 5], a: [14, 34], n: 14 }] },
  { id: 'hip-thrust', n: 'Hip thrust on bench', p: 'hinge', g: BE, fam: 'bridge', m: 'Glutes', c: ['Upper back on the long edge of the bench, feet flat.', 'Drive the hips up to a flat table. Chin tucked.'], bench: [-98, -18], k: [{ h: [12, 19], t: 148, l: [56, 5], a: K(-60, 20, .9, .8), n: -14 }, { h: [20, 46], t: 180, l: [56, 5], a: K(-30, 10, .9, .8), n: -14 }] },
  { id: 'bb-rdl', n: 'Barbell Romanian deadlift', p: 'hinge', g: BB, fam: 'hinge', m: 'Hamstrings, glutes, back', c: ['Bar close to your legs, hips travel back, knees soft.', 'Stop when the hamstrings are tight, then stand.'], e: 'bar', k: [st({ a: P(-82), a2: P(-82) }), hg()] },
  { id: 'bb-thrust', n: 'Barbell hip thrust', p: 'hinge', g: BB + ' ' + BE, fam: 'bridge', m: 'Glutes', c: ['Shoulders on the bench, padded bar across your hips.', 'Lift until the body is flat, pause, lower slowly.'], e: 'barH', bench: [-98, -18], k: [{ h: [12, 19], t: 148, l: [56, 5], a: K(-50, 10), n: -14 }, { h: [20, 46], t: 180, l: [56, 5], a: K(-10, 10), n: -14 }] },

  /* ---- push ---- */
  { id: 'push-up', n: 'Push-up', p: 'push', fam: 'pushup', m: 'Chest, triceps, core', c: ['Hands under the shoulders, body in one line.', 'Elbows at 45 degrees. Drop to your knees when form goes.'], k: [plank(50), plank(21)] },
  { id: 'pike', n: 'Pike push-up', p: 'push', fam: 'press', m: 'Shoulders, triceps', c: ['Hips high, like an upside-down V.', 'Lower the head between your hands and press back up.'], k: [{ h: [-4, 77], t: -36, l: [-45, 12], f: -60, a: [56, 3] }, { h: [-2, 74], t: -58, l: [-45, 12], f: -60, a: [56, 3] }] },
  { id: 'plank-up', n: 'Plank up-downs', p: 'push', fam: 'plank', m: 'Triceps, core', c: ['From your forearms, press up to your hands one arm at a time.', 'Go back down the same way. Keep the hips quiet.'], d: 3, k: [plank(50), plank(29, { a: K(-92, 0) })] },
  { id: 'incline-push', n: 'Incline push-up', p: 'push', g: BE, fam: 'pushup', m: 'Chest, triceps', c: ['Hands on the edge of the bench, body straight.', 'Bring the chest to the bench and press away.'], bench: [50, 140], k: [plank(89, { a: [58, 40] }), plank(62, { a: [58, 40] })] },
  { id: 'decline-push', n: 'Feet-up push-up', p: 'push', g: BE, fam: 'pushup', m: 'Upper chest, shoulders', c: ['Toes on the bench, hands on the floor.', 'Brace the belly so the back does not sag.'], bench: [-142, -58], k: [plank(50, {}, -68, 47), plank(23, {}, -68, 47)] },
  { id: 'dips', n: 'Bench dips', p: 'push', g: BE, fam: 'triceps', m: 'Triceps, chest', c: ['Hands on the edge behind you, hips close to the bench.', 'Lower until the elbows reach 90 degrees. Bend the knees to make it easier.'], bench: [-108, -8], k: [{ h: [3, 41], t: 100, l: [74, 7], f: 60, a: [-14, 40] }, { h: [5, 20], t: 103, l: [74, 7], f: 60, a: [-14, 40] }] },
  { id: 'db-floor', n: 'Dumbbell floor press', p: 'push', g: DB, fam: 'bench', mat: 1, m: 'Chest, triceps', c: ['On your back, knees bent. Press both dumbbells up.', 'Lower until the elbows touch the floor, pause, press.'], e: 'db2', da: 0, k: [su({ a: P(90) }), su({ a: K(-4, 90) })], tk: 0 },
  { id: 'db-bench', n: 'Dumbbell bench press', p: 'push', g: DB + ' ' + BE, fam: 'bench', m: 'Chest, triceps', c: ['Feet planted, shoulder blades pinned to the bench.', 'Lower to chest level, press up over the shoulders.'], e: 'db2', da: 0, bench: [-84, 34], k: [bn({ a: P(90) }), bn({ a: K(-28, 90) })], tk: 0 },
  { id: 'db-press', n: 'Dumbbell shoulder press', p: 'push', g: DB, fam: 'press', m: 'Shoulders, triceps', c: ['Start at the shoulders and press straight up.', 'Ribs down: do not lean back.'], e: 'db2', da: 0, k: [st({ a: K(-50, 84), a2: K(-50, 84) }), st({ a: P(88), a2: P(88) })] },
  { id: 'db-triceps', n: 'Overhead triceps extension', p: 'push', g: DB, fam: 'triceps', m: 'Triceps', c: ['Hold one dumbbell overhead with both hands.', 'Bend the elbows to lower it behind your head, then straighten.'], e: 'dbm', da: 90, k: [st({ a: P(88), a2: P(88) }), st({ a: K(78, -152), a2: K(78, -152) })] },
  { id: 'db-lateral', n: 'Lateral raise', p: 'push', g: DB, fam: 'raise', m: 'Side shoulders', c: ['Light weights. Lift the arms out to shoulder height.', 'Lead with the elbows, lower slowly.'], v: 'f', e: 'db2', k: [fr({ a: P(-80) }), fr({ a: P(0) })] },
  { id: 'kb-press', n: 'One-arm kettlebell press', p: 'push', g: KB, fam: 'press', sd: 1, m: 'Shoulder, triceps, core', c: ['Start with the fist under your chin, bell resting on the forearm.', 'Squeeze the glutes and press straight up.'], e: 'kb', kd: 205, k: [st({ a: K(-65, 92), a2: P(-98) }), st({ a: P(88), a2: P(-98) })] },
  { id: 'kb-halo', n: 'Kettlebell halo', p: 'push', g: KB, fam: 'raise', w: 1, m: 'Shoulders, upper back', c: ['Hold the kettlebell upside down by the horns.', 'Circle it slowly around your head, close to the ears. Reverse halfway.'], v: 'f', e: 'kbm', kd: 90, d: 3.4, fn: u => { const x = Math.cos(6.283 * u), y = Math.sin(6.283 * u); return fr({ l: [14, 5], a: [26 * x + 3, 146 + 8 * y], a2: [26 * x - 3, 146 + 8 * y], z: y > .15 ? -1 : 1, ea: -1, ea2: 1 }); }, tk: .72 },
  { id: 'stick-press', n: 'Fast stick press', p: 'push', g: ST, fam: 'press', m: 'Shoulders, heart', c: ['Press the stick from chest to overhead, quick and light.', 'Aim for a steady rhythm until the click.'], v: 'f', e: 'stick', d: 1.3, k: [fr({ l: [16, 5], a: K(-62, 88, .8, .9) }), fr({ l: [16, 5], a: P(78) })] },
  { id: 'bb-bench', n: 'Bench press', p: 'push', g: BB + ' ' + BE, fam: 'bench', m: 'Chest, triceps', c: ['Shoulder blades back, feet planted, bar over the shoulders.', 'Touch mid-chest, press up. Alone? Keep it light and stop 2 or 3 reps early.'], e: 'bar', bench: [-84, 34], k: [bn({ a: P(90) }), bn({ a: K(-26, 88) })], tk: 0 },
  { id: 'bb-close', n: 'Close-grip bench press', p: 'push', g: BB + ' ' + BE, fam: 'bench', m: 'Triceps, chest', c: ['Hands shoulder-width, elbows close to your ribs.', 'Use less weight than usual. Alone? Stop 2 or 3 reps early.'], e: 'bar', bench: [-84, 34], k: [bn({ a: P(88) }), bn({ a: K(-14, 96) })], tk: 0 },
  { id: 'bb-press', n: 'Standing barbell press', p: 'push', g: BB, fam: 'press', m: 'Shoulders, triceps, core', c: ['Bar on the front of your shoulders, glutes tight.', 'Press up and move the head through at the top.'], e: 'bar', k: [st({ a: K(-52, 78), a2: K(-52, 78) }), st({ a: P(88), a2: P(88) })] },

  /* ---- pull ---- */
  { id: 'superman-pull', n: 'Superman pull-down', p: 'pull', fam: 'prone', mat: 1, m: 'Upper back, lower back', c: ['Face down, chest slightly up, arms stretched forward.', 'Pull the elbows to your ribs, squeeze, reach out again.'], d: 2.8, k: [{ h: [-10, 11], t: 14, b: -3, l: P(176), f: 222, a: P(14), n: 8 }, { h: [-10, 11], t: 20, b: -3, l: P(174), f: 222, a: K(192, 30), n: 8 }], tk: 0 },
  { id: 'swimmers', n: 'Swimmers', p: 'pull', fam: 'prone', mat: 1, m: 'Whole back, glutes', c: ['Face down, lift opposite arm and leg, then change.', 'Small quick flutters, looking at the floor.'], d: 1.1, k: [{ h: [-10, 11], t: 13, b: -3, l: P(180), l2: P(166), f: 224, f2: 212, a: P(26), a2: P(4), n: 6 }, { h: [-10, 11], t: 13, b: -3, l: P(166), l2: P(180), f: 212, f2: 224, a: P(4), a2: P(26), n: 6 }] },
  { id: 'reverse-plank', n: 'Reverse plank lifts', p: 'pull', fam: 'revplank', mat: 1, m: 'Back of the shoulders, glutes', c: ['Sit with hands behind you, fingers towards your feet.', 'Lift the hips until the body is straight, hold a second, lower.'], k: [{ h: [-20, 12], t: 117, l: [58, 8], f: 70, a: [-60, 3] }, { h: [-15, 37], t: 159, l: [60, 8], f: 40, a: [-62, 3], n: -6 }] },
  { id: 'elbow-press', n: 'Elbow press', p: 'pull', fam: 'widow', mat: 1, m: 'Upper back, rear shoulders', c: ['On your back, elbows on the floor beside you, fists up.', 'Drive the elbows down to lift your upper back. Hold, lower.'], d: 2.8, k: [su({ a: K(-12, 88) }), su({ t: 163, a: K(-58, 96), n: -10 })] },
  { id: 'db-row', n: 'Bent-over dumbbell row', p: 'pull', g: DB, fam: 'row', m: 'Upper back, biceps', c: ['Hinge forward with a flat back, arms hanging.', 'Pull the elbows past your ribs, lower slowly.'], e: 'db2', da: 0, k: [hg({ t: 24 }), hg({ t: 24, a: K(196, -72) })] },
  { id: 'db-one-row', n: 'One-arm row on bench', p: 'pull', g: DB + ' ' + BE, fam: 'row', sd: 1, m: 'Lats, biceps', c: ['One knee and one hand on the bench, back flat.', 'Pull the dumbbell to your hip, not to your armpit.'], e: 'db1', da: 0, bench: [-66, 50], k: [{ h: [-20, 81], t: 4, l: [-28, 5], l2: K(-88, 180), f2: 180, a2: [34, 39], a: P(-90), n: 10 }, { h: [-20, 81], t: 6, l: [-28, 5], l2: K(-88, 180), f2: 180, a2: [34, 39], a: K(176, -84), n: 10 }] },
  { id: 'db-curl', n: 'Dumbbell curl', p: 'pull', g: DB, fam: 'curl', m: 'Biceps', c: ['Elbows pinned to your sides. Curl up without swinging.', 'Take twice as long on the way down.'], e: 'db2', k: [st({ a: P(-86), a2: P(-90) }), st({ a: K(-84, 62), a2: K(-88, 58) })] },
  { id: 'db-revfly', n: 'Reverse fly', p: 'pull', g: DB, fam: 'revfly', m: 'Rear shoulders, upper back', c: ['Bend forward at the hips, light weights under your chest.', 'Open the arms wide and squeeze the shoulder blades.'], v: 'f', e: 'db2', k: [fr({ h: [0, 78], ts: .5, l: [14, 5], a: P(-96), n: 0 }), fr({ h: [0, 78], ts: .5, l: [14, 5], a: P(4) })] },
  { id: 'db-pullover', n: 'Dumbbell pullover', p: 'pull', g: DB + ' ' + BE, fam: 'pullover', m: 'Lats, chest', c: ['Lie on the bench, one dumbbell in both hands over your chest.', 'Lower it behind your head with long arms, then pull it back.'], e: 'dbm', da: 90, bench: [-84, 34], d: 3.4, k: [bn({ a: P(90) }), bn({ a: P(162) })] },
  { id: 'renegade', n: 'Renegade row', p: 'pull', g: DB, fam: 'row', m: 'Back, core', c: ['Plank with your hands on the dumbbells, feet wide.', 'Row one, put it down, row the other. Hips stay square.'], e: 'db2', da: 0, d: 4, s: [0, 1, 0, 2], k: [plank(54, { a: [62, 8] }), plank(54, { a: K(172, -80), a2: [62, 8] }), plank(54, { a: [62, 8], a2: K(172, -80) })] },
  { id: 'kb-row', n: 'One-arm kettlebell row', p: 'pull', g: KB, fam: 'row', sd: 1, m: 'Lats, biceps', c: ['Split stance, free hand on the front thigh, back flat.', 'Pull the bell to your hip and lower it slowly.'], e: 'kb', k: [{ h: [-16, 72], t: 28, l: [-46, 9], f: -30, l2: [22, 5], a: P(-90), a2: K(-60, -130), n: 10 }, { h: [-16, 72], t: 30, l: [-46, 9], f: -30, l2: [22, 5], a: K(200, -70), a2: K(-60, -130), n: 10 }] },
  { id: 'kb-highpull', n: 'Kettlebell high pull', p: 'pull', g: KB, fam: 'highpull', m: 'Upper back, glutes', c: ['From a wide squat, stand up and pull the bell to your chest.', 'Elbows finish higher than the hands.'], v: 'f', e: 'kbm', d: 2.2, k: [fr({ h: [0, 54], l: [32, 5], a: [4, 56] }), fr({ h: [0, 80], l: [32, 5], a: K(24, 220, .85, 1) })] },
  { id: 'bb-row', n: 'Barbell row', p: 'pull', g: BB, fam: 'row', m: 'Back, biceps', c: ['Hinge forward, bar hanging under your shoulders.', 'Pull it to your belly button. Torso does not bounce.'], e: 'bar', k: [hg({ t: 26 }), hg({ t: 26, a: K(200, -66) })] },
  { id: 'bb-curl', n: 'Barbell curl', p: 'pull', g: BB, fam: 'curl', m: 'Biceps', c: ['Hands shoulder-width, elbows still.', 'Curl without leaning back. Slow on the way down.'], e: 'bar', k: [st({ a: P(-84), a2: P(-84) }), st({ a: K(-82, 58), a2: K(-82, 58) })] },

  /* ---- core ---- */
  { id: 'plank', n: 'Forearm plank', p: 'core', fam: 'plank', mat: 1, m: 'Core', c: ['Elbows under shoulders, one straight line from head to heels.', 'Squeeze glutes and belly. Keep breathing.'], d: 3, k: [plank(29, { a: K(-90, 0) }), plank(30, { a: K(-90, 0) })] },
  { id: 'side-plank', n: 'Side plank dips', p: 'core', fam: 'sideplank', sd: 1, mat: 1, nn: 1, m: 'Waist, hips', c: ['On one forearm, feet stacked, body straight.', 'Dip the hip towards the floor and lift it again.'], k: [{ h: [12, 24], t: 9, l: [-66, 8], f: 60, a: P(92), a2: K(-90, 0, 1, .7) }, { h: [13, 13], t: 21, l: [-65, 8], f: 60, a: P(96), a2: K(-90, 0, 1, .7) }], tk: 0 },
  { id: 'dead-bug', n: 'Dead bug', p: 'core', fam: 'deadbug', mat: 1, m: 'Deep core', c: ['On your back, arms up, knees over hips.', 'Lower the opposite arm and leg. Lower back stays glued to the floor.'], d: 4.4, s: [0, 1, 0, 2], k: [su({ l: K(88, 2), a: P(90) }), su({ l: P(10), l2: K(88, 2), a: P(90), a2: P(168) }), su({ l: K(88, 2), l2: P(10), a: P(168), a2: P(90) })] },
  { id: 'bicycle', n: 'Bicycle crunch', p: 'core', fam: 'crunch', mat: 1, m: 'Abs, waist', c: ['Hands by your ears, elbow towards the opposite knee.', 'Slow and wide beats fast and sloppy.'], d: 2.2, k: [su({ t: 152, l: K(112, -4), l2: P(13), a: K(62, 172), a2: K(50, 165), n: -12 }), su({ t: 152, l: P(13), l2: K(112, -4), a: K(62, 172), a2: K(50, 165), n: -12 })], tk: 0 },
  { id: 'leg-raise', n: 'Leg raises', p: 'core', fam: 'legraise', mat: 1, m: 'Lower abs', c: ['Hands under your hips, legs together.', 'Raise to vertical, lower until the back wants to arch, no further.'], d: 3.4, k: [su({ l: P(6), f: 60 }), su({ l: P(84), f: 120 })] },
  { id: 'hollow', n: 'Hollow hold', p: 'core', fam: 'deadbug', mat: 1, m: 'Abs', c: ['Press the lower back into the floor, lift shoulders and legs.', 'Tuck the knees if the back lifts.'], d: 3, k: [su({ t: 162, l: P(16), a: P(150), f: 50, n: -10 }), su({ t: 159, l: P(19), a: P(146), f: 50, n: -10 })] },
  { id: 'bird-dog', n: 'Bird dog', p: 'core', w: 1, fam: 'quadruped', mat: 1, m: 'Core, back', c: ['On hands and knees, stretch the opposite arm and leg.', 'Pause without tipping, then change side.'], d: 4.8, s: [0, 1, 0, 2], k: [qd(), qd({ a: P(8), l2: P(176), f2: 245 }), qd({ a2: P(8), l: P(176), f: 245, l2: K(-90, 180), f2: 204 })] },
  { id: 'taps', n: 'Plank shoulder taps', p: 'core', fam: 'plank', m: 'Core, shoulders', c: ['High plank, feet wide. Tap one shoulder, then the other.', 'Hips should not rock.'], d: 2.6, s: [0, 1, 0, 2], k: [plank(50), plank(50, { a: K(-50, 150, .9, .9), a2: [62, 3] }), plank(50, { a: [62, 3], a2: K(-50, 150, .9, .9) })] },
  { id: 'flutter', n: 'Flutter kicks', p: 'core', fam: 'legraise', mat: 1, m: 'Lower abs, hips', c: ['On your back, legs just off the floor.', 'Small fast kicks, belly tight, lower back down.'], d: .8, k: [su({ t: 168, l: P(9), l2: P(26), f: 40, n: -12 }), su({ t: 168, l: P(26), l2: P(9), f: 40, n: -12 })] },
  { id: 'seated-twist', n: 'Seated twist', p: 'core', fam: 'twist', mat: 1, v: 'f', m: 'Waist, abs', c: ['Sit back with your chest up and knees bent.', 'Turn from side to side and touch the floor by your hip.'], d: 1.9, k: [{ h: [0, 14], ts: .95, sw: .8, l: K(56, -100, .75, .8), a: [40, 24], a2: [26, 24], ea: -1, ea2: -1 }, mir({ h: [0, 14], ts: .95, sw: .8, l: K(56, -100, .75, .8), a: [40, 24], a2: [26, 24], ea: -1, ea2: -1 })], tk: 0 },
  { id: 'bench-tucks', n: 'Knee tucks on bench', p: 'core', g: BE, fam: 'tuck', m: 'Abs, hips', c: ['Sit on the edge, hold on behind you and lean back.', 'Pull the knees to your chest, then stretch the legs out.'], bench: [-98, 14], k: [{ h: [0, 48], t: 128, l: P(-6, .97), f: 50, a: [-38, 40] }, { h: [0, 48], t: 108, l: K(62, -62), f: -10, a: [-32, 40] }] },
  { id: 'db-twist', n: 'Dumbbell twist', p: 'core', g: DB, fam: 'twist', mat: 1, v: 'f', e: 'dbm', da: 90, m: 'Waist, abs', c: ['Sit back, chest up, one dumbbell in both hands.', 'Turn the whole chest, not just the arms.'], d: 2.2, k: [{ h: [0, 14], ts: .95, sw: .8, l: K(56, -100, .75, .8), a: [40, 30], a2: [34, 30], ea: -1, ea2: -1 }, mir({ h: [0, 14], ts: .95, sw: .8, l: K(56, -100, .75, .8), a: [40, 30], a2: [34, 30], ea: -1, ea2: -1 })], tk: 0 },
  { id: 'kb-around', n: 'Around the body', p: 'core', g: KB, fam: 'around', v: 'f', e: 'kbm', m: 'Core, grip', c: ['Pass the kettlebell around your waist, hand to hand.', 'Hips stay still. Reverse halfway.'], d: 2, fn: u => { const x = Math.cos(6.283 * u), y = Math.sin(6.283 * u), w = (x + 1) / 2, p = [34 * x, 98 + 4 * y]; return fr({ l: [14, 5], a: x > -.25 ? p : [-9, 98], a2: x < .25 ? p : [9, 98], ...(x > .25 ? { a2: [-26, 92] } : x < -.25 ? { a: [26, 92] } : {}), z: y > 0 ? -1 : 1 }); }, tk: .9 },
  { id: 'kb-windmill', n: 'Kettlebell windmill', p: 'core', g: KB, fam: 'windmill', sd: 1, v: 'f', e: 'kb', kd: 35, m: 'Waist, shoulder, hips', c: ['Bell locked overhead, eyes on it. Push the hip out to that side.', 'Slide the other hand down your leg. Start light.'], d: 4.4, k: [fr({ h: [0, 80], l: [26, 5], a: P(90), a2: P(-100, .96) }), fr({ h: [18, 78], t: 148, n: 8, l: [26, 5], a: P(88), a2: P(-92) })] },
  { id: 'kb-march', n: 'Suitcase march', p: 'core', g: KB, fam: 'march', sd: 1, e: 'kb', m: 'Waist, grip, hips', c: ['Kettlebell in one hand like a suitcase.', 'March on the spot without leaning.'], d: 2.2, s: [0, 1, 2, 1], k: [st({ l: K(-6, -94), l2: [-2, 5], f: -8, a: P(-90), a2: K(-70, 10) }), st({ a: P(-90) }), st({ l2: K(-6, -94), l: [2, 5], f: 0, f2: -8, a: P(-90), a2: K(-110, -60) })], tk: 0 },
  { id: 'stick-situp', n: 'Stick sit-up', p: 'core', g: ST, fam: 'crunch', mat: 1, e: 'stick', m: 'Abs, hips', c: ['Lie down with the stick over your chest, arms straight.', 'Sit up and push the stick to the ceiling. Roll down slowly.'], d: 3.4, k: [su({ a: P(92) }), su({ t: 100, a: P(84) })] },

  /* ---- cardio ---- */
  { id: 'jacks', n: 'Jumping jacks', p: 'cardio', w: 1, hi: 1, pulse: 1, fam: 'jump', v: 'f', m: 'Heart, shoulders', c: ['Jump the feet out as the arms go up, then back in.', 'Land softly on the balls of your feet.'], d: 1.1, k: [fr({ h: [0, 84], l: [9, 5], a: P(-80) }), fr({ h: [0, 82], l: [34, 5], a: P(66), ea: -1 })] },
  { id: 'high-knees', n: 'High knees', p: 'cardio', hi: 1, fam: 'run', m: 'Heart, hips', c: ['Run on the spot, knees to hip height.', 'Quick feet, tall chest.'], d: .75, k: [st({ h: [0, 87], l: K(4, -96), l2: [-2, 8], f: -8, f2: -25, a: K(-125, -40), a2: K(-60, 45) }), swap(st({ h: [0, 87], l: K(4, -96), l2: [-2, 8], f: -8, f2: -25, a: K(-125, -40), a2: K(-60, 45) }))], tk: 0 },
  { id: 'butt-kicks', n: 'Butt kicks', p: 'cardio', w: 1, hi: 1, pulse: 1, fam: 'run', m: 'Heart, hamstrings', c: ['Jog on the spot and flick the heels to your glutes.', 'Stay light and relaxed.'], d: .8, k: [st({ h: [0, 86], t: 86, l: K(-96, 168), l2: [-2, 7], f: 232, f2: -18, a: K(-120, -35), a2: K(-65, 40) }), swap(st({ h: [0, 86], t: 86, l: K(-96, 168), l2: [-2, 7], f: 232, f2: -18, a: K(-120, -35), a2: K(-65, 40) }))], tk: 0 },
  { id: 'climbers', n: 'Mountain climbers', p: 'cardio', fam: 'climb', m: 'Heart, core', c: ['High plank. Drive the knees to your chest one after the other.', 'Shoulders stay over the hands.'], d: .95, k: [plank(50, { h: [9, 50], t: 1, l: [6, 15], l2: [-61, 12], f: -72, f2: -75 }), plank(50, { h: [9, 50], t: 1, l: [-61, 12], l2: [6, 15], f: -75, f2: -72 })], tk: 0 },
  { id: 'burpee', n: 'Burpee', p: 'cardio', hi: 1, fam: 'burpee', m: 'Everything', c: ['Hands down, jump back to a plank, jump in, leap up.', 'For a calmer version, step back and skip the leap.'], d: 3.6, s: [0, 1, 2, 1, 3], k: [mv(st(), -40), mv({ h: [-20, 56], t: -9, l: [2, 8], f: -25, a: [34, 3], n: 22 }, -40), plank(50, { a: [62, 3] }), mv(st({ h: [0, 98], l: P(-92, .97), l2: P(-97, .97), f: -60, a: P(84), a2: P(94) }), -40)], tk: 2 },
  { id: 'skaters', n: 'Skater hops', p: 'cardio', hi: 1, fam: 'jump', v: 'f', m: 'Heart, glutes, balance', c: ['Hop sideways from one foot to the other.', 'Land on a bent knee, the free leg sweeps behind.'], d: 1.7, k: [fr({ h: [32, 62], t: 72, n: 10, l: [40, 5], l2: [-22, 14], a: P(-120, .9), a2: P(-50, .9) }), mir(fr({ h: [32, 62], t: 72, n: 10, l: [40, 5], l2: [-22, 14], a: P(-120, .9), a2: P(-50, .9) }))], tk: 0 },
  { id: 'squat-jump', n: 'Squat jump', p: 'cardio', hi: 1, fam: 'jump', m: 'Legs, heart', c: ['Sit into a squat, then jump straight up.', 'Land softly and sink into the next one.'], d: 1.7, k: [sq({ a: P(-130), a2: P(-130) }), st({ h: [0, 104], l: P(-91, .98), l2: P(-97, .98), f: -60, a: P(70), a2: P(76) })] },
  { id: 'boxing', n: 'Shadow boxing', p: 'cardio', fam: 'box', m: 'Heart, shoulders, waist', c: ['Hands by your chin, knees soft. Jab, cross, repeat.', 'Turn the hips into every punch and bring the fist straight back.'], d: 1.3, s: [0, 1, 0, 2], k: [{ h: [-4, 78], t: 84, l: [20, 5], l2: [-24, 8], f2: -25, a: K(-58, 72), a2: K(-50, 68) }, { h: [0, 78], t: 80, l: [20, 5], l2: [-24, 8], f2: -25, a: P(4), a2: K(-60, 74) }, { h: [2, 77], t: 76, l: [20, 5], l2: [-24, 8], f2: -35, a: K(-62, 74), a2: P(6) }] },
  { id: 'bike-sprint', n: 'Bike sprint', p: 'cardio', g: BK, fam: 'bike', bike: 1, m: 'Heart, legs', c: ['Medium resistance. Ride hard until the click.', 'Ease off if you are bouncing on the saddle.'], d: .5, fn: u => ride(u, { t: 52, a: [47, 114], n: 22 }) },
  { id: 'bike-climb', n: 'Bike climb', p: 'cardio', g: BK, fam: 'bike', bike: 1, m: 'Quads, glutes, heart', c: ['Turn the resistance up and push slow, heavy circles.', 'Stay seated unless your bike is built for standing.'], d: 1.5, fn: u => ride(u, { t: 55, a: [47, 114], n: 20 }) },
  { id: 'db-thruster', n: 'Dumbbell thruster', p: 'cardio', g: DB, fam: 'thruster', e: 'db2', da: 0, m: 'Legs, shoulders, heart', c: ['Dumbbells at the shoulders. Squat, then stand and press in one go.', 'Let the legs start the press.'], d: 2.4, k: [sq({ t: 72, a: K(-50, 80) }), st({ a: P(88), a2: P(88) })] },
  { id: 'farmer', n: 'Farmer march', p: 'cardio', g: DB, fam: 'march', e: 'db2', da: 0, m: 'Grip, hips, heart', c: ['Your heaviest dumbbells, arms long, shoulders back.', 'March on the spot, or walk if you have the room.'], d: 1.9, s: [0, 1, 2, 1], k: [st({ l: K(-6, -94), l2: [-2, 5], f: -8, a: P(-90), a2: P(-90) }), st({ a: P(-90), a2: P(-90) }), st({ l2: K(-6, -94), l: [2, 5], f: 0, f2: -8, a: P(-90), a2: P(-90) })], tk: 0 },
  { id: 'db-curlpress', n: 'Curl to press', p: 'cardio', g: DB, fam: 'thruster', e: 'db2', da: 0, m: 'Arms, shoulders', c: ['Curl the dumbbells to your shoulders, then press overhead.', 'Reverse the same path. Keep it moving.'], d: 3.4, s: [0, 1, 2, 1], k: [st({ a: P(-86), a2: P(-88) }), st({ a: K(-66, 78), a2: K(-66, 78) }), st({ a: P(88), a2: P(88) })], tk: 2 },
];
const BY = Object.fromEntries(MOVES.map(m => [m.id, m]));
