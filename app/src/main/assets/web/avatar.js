/* Two a day: the 3D athlete. Takes a flat pose from moves.js, gives it depth, and drives the skinned body.
   Needs three.js (UMD) and avatar-data.js. Character frame: F forward, R to its right, y up. */
const Athlete = (() => {
  if (!window.THREE || !window.AV) return null;
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), T = THREE;
  if ('legacyMode' in T.ColorManagement) T.ColorManagement.legacyMode = false; else T.ColorManagement.enabled = true;
  const D2R = Math.PI / 180, UP = V3(0, 1, 0), SIDE = ['L', 'R'];
  const un = (s, C) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new C(a.buffer); };

  /* Depth notes per move. g grip: l overhand, L underhand, n neutral, b thumbs forward, u upright. hz hand width, fz foot width, fl elbow flare,
     palm flat hands, pt pelvis angle, yw chest turn, az hand depth (front views), cam [turn, height], cross bench turned across, k3 per-pose changes. */
  const arms = { hz: 25 }, bb = { g: 'l', hz: 27 }, rack = { g: 'l', cam: [40, 7] };
  const same = o => ({ a: o, a2: o }), GOB = [{ ...same(K(-90, 34)), fl: 32 }, { ...same(K(-92, 40)), fl: 22 }];
  const D3 = {
    'hip-circles': { fz: 1, hip: 1 }, 'hinge-drill': { hip: 1 }, 'reverse-lunge': { hip: 1 }, 'split-squat': { hip: 1 }, 'calf-raise': { hip: 1 }, bulgarian: { hip: 1, cross: -67 },
    'leg-swings': { one: 'l2', fz: 8, k3: [{ pt: 97 }, { pt: 78 }] }, 'cat-cow': { palm: 1, hz: 17, cam: [34, 12] }, inchworm: { palm: 2 }, 'worlds-greatest': { hz: 17, k3: [{ yw: 0, hz: 15 }, { yw: -28, hz: 52 }, { yw: -52, hz: 20 }], palm: 2, fz: 15 },
    'squat-reach': { fz: 14 }, squat: { fz: 15, hz: 20 }, 'hug-open': { k3: [{ az: -6 }, { az: 19 }, { az: 19 }] }, 'side-lunge': { k3: [{ az: 14 }, { az: 14 }, { az: 14 }], fo: 24 },
    'stick-pass': { g: 'l', gw: 53, deep: 1 }, 'stick-around': { g: 'l', gw: 43, orbit: 1, cam: [22, 20] }, 'stick-twist': { g: 'l', neck: 46, k3: [{ yw: 48 }, { yw: 0 }, { yw: -48 }], cam: [14, 14] }, 'stick-side': { g: 'l', gw: 34 }, 'stick-morning': { g: 'l', neck: 46 }, 'stick-lunge': { g: 'l', neck: 46 },
    'stick-kayak': { g: 'l', gw: 34, k3: [{ yw: 24, az: 27, a: [37, 92], a2: [-25, 121] }, { yw: -24, az: 27, a: [25, 121], a2: [-37, 92] }] }, 'stick-overhead': { g: 'l', gw: 42, fo: 26 }, 'stick-press': { g: 'l', gw: 27, k3: [{ az: 9 }, { az: 2 }] }, 'stick-situp': { g: 'l', hz: 27, k3: [{ pt: 180 }, { pt: 168 }, { pt: 114 }] },
    'db-goblet': { hz: 4, fz: 16, g: 'u', gob: 1, cup: 'up', gw: 4.6, k3: GOB }, 'kb-goblet': { hz: 6, fz: 16, g: 'u', gob: 1, k3: GOB }, 'db-lunge': { ...arms, g: 'n' }, 'db-step-up': { hz: 29, g: 'n', cross: 34 }, 'step-up': { cross: 34 },
    'kb-sumo': { hang: 1, g: 'l', fo: 38, az: 11 }, 'glute-bridge': { palm: 1, hz: 25, fz: 11 }, 'single-bridge': { palm: 1, hz: 25 }, 'single-hinge': { hz: 20, one: 'l', fz: 8 },
    'db-rdl': { g: 'l', hz: 21 }, 'kb-swing': { g: 'l', hz: 4, fz: 21, ko: 14 }, 'kb-deadlift': { hang: 1, two: 1, gw: 4.8, g: 'l', hz: 5, fz: 20, ko: 14, k3: [same(P(-72, .97)), {}] }, 'bb-rdl': { ...bb, cam: [54, 10] }, 'hip-thrust': { cross: -34, hz: 27, fl: 40, fz: 13 }, 'bb-thrust': { cam: [56, 18], cross: -34, g: 'l', hz: 27, fz: 13 },
    'push-up': { palm: 1, hz: 24, fl: 48 }, pike: { palm: 1, hz: 24, fl: 50 }, 'plank-up': { palm: 2, hz: 19 }, 'incline-push': { palm: 1, hz: 24, fl: 48, cross: 64 }, 'decline-push': { palm: 1, hz: 24, fl: 48, cross: -72 }, dips: { palm: 1, hz: 20, cross: -23 },
    'db-floor': { g: 'l', hz: 25, fl: 52 }, 'db-bench': { g: 'l', hz: 25, fl: 52 }, 'bb-bench': { ...bb, hz: 33, fl: 55, cam: [57, 20] }, 'bb-close': { g: 'l', hz: 18, fl: 14, cam: [57, 20] }, 'db-press': { g: 'l', k3: [{ hz: 29, ...same(K(-78, 88)) }, { hz: 19 }], fl: 60 }, 'bb-press': { ...bb, hz: 24, fl: 20, cam: [62, 8] },
    'db-triceps': { hz: 4, g: 'u' }, 'db-lateral': { g: 'b', az: 3 }, 'kb-press': { g: 'l', hz: 20 }, 'kb-halo': { halo: 1 },
    'superman-pull': { k3: [{ hz: 20 }, { hz: 29 }], fl: 78 }, 'reverse-plank': { palm: 1, hz: 21, k3: [{ pt: 100 }, { pt: 156 }] }, 'elbow-press': { hz: 27, k3: [{ pt: 180 }, { pt: 178 }] },
    'db-row': { ...arms, g: 'n' }, 'db-one-row': { g: 'n', hz: 19, palm: 3, side: -13 }, 'db-curl': { g: 'L', hz: 22 }, 'bb-curl': { g: 'L', hz: 22, cam: [62, 8] }, 'db-revfly': { g: 'b', az: 4 }, 'db-pullover': { hz: 4, g: 'u' }, renegade: { g: 'n', hz: 21, fz: 17 }, 'kb-row': { g: 'n', hz: 19, fz: 11, knee: 1 },
    'dead-hang': { ...rack, gw: 26 }, 'scap-pull': { ...rack, gw: 26 }, 'chin-up': { ...rack, g: 'L', gw: 20 }, 'pull-up': { ...rack, gw: 31 }, 'hang-knees': { ...rack, gw: 25 },
    'kb-highpull': { hang: 1, fl: 80, g: 'l', fo: 36, az: 13 }, 'bb-row': { ...bb, cam: [54, 10] }, plank: { hz: 15, palm: 1 }, 'side-plank': { cam: [10, 10], roll: 1, k3: [{ h: [8, 30], t: 15 }, { h: [11, 17], t: 29 }] }, 'dead-bug': { k3: [{ pt: 180 }, { pt: 180 }, { pt: 180 }], palm: 4 }, bicycle: { ears: 1, k3: [{ pt: 176, yw: 26 }, { pt: 176, yw: -26 }] }, 'leg-raise': { palm: 1, hz: 17 },
    hollow: { k3: [{ pt: 176 }, { pt: 176 }] }, 'bird-dog': { palm: 1, hz: 17 }, taps: { palm: 2, hz: 19, fz: 17, k3: [{ hz: 19 }, { hz: -12 }, { hz: -12 }] }, flutter: { palm: 1, hz: 22, k3: [{ pt: 176 }, { pt: 176 }] },
    'seated-twist': { sit: 1, k3: [{ yw: -34, azL: 2, azR: 20 }, { yw: 0, azL: 20, azR: 20 }, { yw: 34, azL: 20, azR: 2 }] }, 'db-twist': { sit: 1, cup: 'ends', gw: 12.4, k3: [{ yw: -32, az: 20 }, { yw: 0, az: 30 }, { yw: 32, az: 20 }] }, 'bench-tucks': { palm: 1, hz: 20, k3: [{ pt: 118 }, { pt: 128 }] }, 'kb-around': { g: 'l', ring: 1 }, 'kb-windmill': { k3: [{ pf: .2 }, { pf: .75 }], g: 'l', fo: 24 }, 'kb-march': { g: 'n', hz: 27 },
    jacks: { k3: [{ az: 2 }, { az: 2 }] }, climbers: { palm: 1, hz: 20 }, burpee: { palm: 2, hz: 18, fz: 12 }, skaters: { az: 10, bk: -24 }, 'squat-jump': { fz: 14, hz: 30 }, boxing: { k3: [{ hz: 9, yw: 0 }, { hz: 8, yw: 24 }, { hz: 8, yw: -30 }], fist: 1, fl: 18 },
    'bike-easy': { bars: 1 }, 'bike-sprint': { bars: 1 }, 'bike-climb': { bars: 1 }, 'db-thruster': { g: 'n', k3: [{ hz: 23, ...same(K(-72, 88)) }, { hz: 17 }], fz: 15 }, farmer: { ...arms, g: 'n' }, 'db-curlpress': { g: 'n', k3: [{ hz: 24 }, { hz: 23, ...same(K(-80, 82)) }, { hz: 18 }] },
    'high-knees': { fist: 1 }, 'butt-kicks': { fist: 1 }, march: {}
  };
  const HELLO = { id: 'hello', n: 'Hello', v: 'f', d: 1.5, fo: 20, cam: [12, 5], wave: 1, k: [
    { h: [-5, 83], t: 93, n: -7, l: [12, 5], l2: [-11, 5], a: K(28, 74), a2: K(222, -30), pf: 1, yw: -6 }, { h: [-5, 83], t: 92, n: -4, l: [12, 5], l2: [-11, 5], a: K(28, 112), a2: K(222, -30), pf: 1, yw: -6 }] };
  const CHEER = { id: 'cheer', n: 'Done', v: 'f', d: 1.5, fo: 20, cam: [14, 5], fist: 1, s: [0, 1, 0, 2], k: [
    { h: [0, 76], t: 90, l: [15, 5], a: K(-20, 100), a2: K(200, 80) }, { h: [0, 86], t: 88, n: -5, l: [15, 5], a: K(58, 92), a2: K(200, 78) }, { h: [0, 86], t: 92, n: 5, l: [15, 5], a: K(-20, 102), a2: K(122, 88) }] };
  const in3 = m => m._3 ??= { ...m, ...(D3[m.id] || {}), _k: undefined, k: m.k?.map((p, i) => ({ ...p, ...(D3[m.id]?.k3?.[i] || {}) })) };

  /* ---------- skeleton ---------- */
  const J = Object.fromEntries(Object.entries(AV.J).map(([k, v]) => [k, V3(...v)])), G = {};
  for (const s of SIDE) G[s] = Object.fromEntries(Object.entries(AV.grip[s]).map(([k, v]) => [k, V3(...v)]));
  const sub = (a, b) => a.clone().sub(b), cross = (a, b) => a.clone().cross(b), perp = (v, d) => v.clone().addScaledVector(d, -v.dot(d)).normalize();
  const add = (a, ...r) => { const o = a.clone(); for (let i = 0; i < r.length; i += 2) o.addScaledVector(r[i], r[i + 1]); return o; };
  function frame(o, d, ref) { const x = d.clone().normalize(), y = perp(ref, x), z = cross(x, y); return new T.Matrix4().makeBasis(x, y, z).setPosition(o); }
  const LEN = {}, bind = {}, Z = V3(0, 0, 1);
  for (const b of ['pelvis', 'belly', 'chest', 'neck', 'head']) bind[b] = frame(b === 'pelvis' ? J.hip : J[b], UP, Z);
  for (const s of SIDE) {
    LEN[s] = { a: J['uparm' + s].distanceTo(J['forearm' + s]), b: J['forearm' + s].distanceTo(J['hand' + s]), c: J['thigh' + s].distanceTo(J['shin' + s]), d: J['shin' + s].distanceTo(J['foot' + s]) };
    const S = J['uparm' + s], E = J['forearm' + s], H = J['hand' + s], ad = sub(H, S).normalize(), hin = cross(perp(sub(E, S), ad), ad).normalize(), fd = sub(H, E).normalize();
    bind['clav' + s] = frame(J['clav' + s], sub(S, J['clav' + s]), Z); bind['uparm' + s] = frame(S, sub(E, S), hin); bind['forearm' + s] = frame(E, fd, hin); bind['hand' + s] = frame(H, G[s].dir, G[s].axis);
    const gp = perp(G[s].axis, fd), hp = perp(hin, fd); G[s].rest = Math.atan2(cross(hp, gp).dot(fd), hp.dot(gp));
    const A = J['thigh' + s], K = J['shin' + s], F = J['foot' + s], ld = sub(F, A).normalize(), lh = cross(perp(Z, ld), ld).normalize();
    bind['thigh' + s] = frame(A, sub(K, A), lh); bind['shin' + s] = frame(K, sub(F, K), lh); bind['foot' + s] = frame(F, Z, UP);
  }
  const inv = Object.fromEntries(Object.entries(bind).map(([k, m]) => [k, m.clone().invert()]));
  const spine = (a, b) => { const d = sub(J[b], a === 'pelvis' ? J.hip : J[a]); return [d.y, d.z]; };
  /* The shoe bends at the ball of the foot. */
  const TOE = 13, names0 = AV.bones.concat('toeL', 'toeR');
  for (const s of SIDE) { J['toe' + s] = V3(J['foot' + s].x, 1.8, TOE); bind['toe' + s] = frame(J['toe' + s], Z, UP); inv['toe' + s] = bind['toe' + s].clone().invert(); }
  const SP = { belly: spine('pelvis', 'belly'), chest: spine('belly', 'chest'), neck: spine('chest', 'neck'), head: spine('neck', 'head') };

  function ik(S, E, a, b, pole) {
    let d = sub(E, S), n = d.length(); d.normalize(); n = Math.min(Math.max(n, Math.abs(a - b) + 1), a + b - .05);
    const x = (a * a - b * b + n * n) / (2 * n), h = Math.sqrt(Math.max(0, a * a - x * x)), p = perp(pole, d);
    return { j: add(S, d, x, p, h), e: add(S, d, n), hinge: cross(p, d).normalize() };
  }

  /* ---------- one pose in 3D ---------- */
  const dirOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
  const rCof = (f, u) => cross(f, u).normalize();
  /* A limb that stretches out eases into its full length, it does not snap straight. */
  const soft = (d, max, k) => { const y = max - d; return max - (y + Math.sqrt(y * y + k * k)) / 2; };
  /* Which way the elbows point, smoothed over the whole cycle of a move, so that an arm never flips from one solution to
     another. A straight arm has no opinion: it counts by how far the elbow stands out. Kept in the chest's own frame. */
  const NT = 56;
  function track(m0) {
    const m = in3(m0), d = m.d || 2.6, sg = Math.max(2, Math.min(.13, d * .055) / d * NT), W = [], out = { L: [], R: [], dip: [] }, rec = [], keep = pose3.life; pose3.life = 0;
    for (let i = 0; i < NT; i++) { const o = pose3(m0, d * i / NT, 0, 0, 1); rec.push({ ...o.elbow, t: o.twist, dip: V3(o.dip) }); }
    for (let j = -Math.ceil(sg * 3); j <= sg * 3; j++) W.push([j, Math.exp(-j * j / 2 / sg / sg)]);
    for (const S of ['L', 'R', 'dip']) for (let i = 0; i < NT; i++) { const v = V3(); let sum = 0; for (const [j, w] of W) v.addScaledVector(rec[((i + j) % NT + NT) % NT][S], w), sum += w; out[S].push(v.multiplyScalar(1 / sum)); }
    for (const S of SIDE) { // unwind the roll of the forearm, starting where it is smallest
      let k = 0; for (let i = 1; i < NT; i++) if (Math.abs(rec[i].t[S]) < Math.abs(rec[k].t[S])) k = i;
      const t = []; let c = rec[k].t[S]; for (let i = 0; i < NT; i++) { const j = (k + i) % NT; c += wrap((rec[j].t[S] - c) / D2R) * D2R; t[j] = V3(c); } out['t' + S] = t;
    }
    pose3.life = keep; return m._e = out;
  }
  const along = (T, u) => { const x = ((u % 1 + 1) % 1) * NT, i = Math.floor(x) % NT; return T[i].clone().lerp(T[(i + 1) % NT], x - Math.floor(x)); };
  const TWO = { rack: 1, stick: 1, bar: 1, kba: 1, kbm: 1, dbm: 1, stickN: 1, barH: 1 };
  const clampA = (v, d) => Math.max(-d, Math.min(d, v)), fade = t => 1 - ease(clamp01(t / .24));
  function pose3(m0, time, dip = 0, pass = 0, raw = 0) {
    const m = in3(m0), q = poseAt(m, time); if (!pass && !raw && m._e) dip = along(m._e.dip, time / (m.d || 2.6)).x; q.t += dip; const s = solve(q, m.v), front = m.v === 'f', o = { m, q, bones: {}, grip: {}, open: {}, foot: {} };
    const F = front ? V3(0, 0, 1) : V3(1, 0, 0), R = front ? V3(-1, 0, 0) : V3(0, 0, 1), B = o.bones;
    const val = (k, d) => q[k] ?? m[k] ?? d;
    /* ---- trunk: which way pelvis, waist and chest point ---- */
    const dirAt = a => V3(Math.cos(a * D2R), Math.sin(a * D2R), 0);
    let uP, uM, uC, fP, fM, fC, uH;
    if (front) {
      const pf = val('pf', .15), lean = a => { const c = q.ts < .97 ? q.ts : 1, v = dirAt(a).multiplyScalar(c); v.z = Math.sqrt(1 - c * c); return v.normalize(); };
      const aP = 90 + (q.t - 90) * pf, aC = q.t + (q.t - 90) * (1 - pf) * .35;
      uP = lean(aP); uC = lean(aC);
      const pitch = m.sit ? -38 : q.ts < .97 ? 0 : Math.max(0, 82 - q.h[1]) * .62; // degrees forward, more the deeper he sits
      if (pitch) { const ax = V3(1, 0, 0); uP.applyAxisAngle(ax, pitch * D2R); uC.applyAxisAngle(ax, pitch * (m.sit ? .55 : .8) * D2R); } uM = add(uP, uC, 1).normalize(); uH = dirAt(q.t + q.n); if (q.ts < .9) uH = add(uC, V3(0, 1, -.5), .9).normalize();
      fP = perp(F, uP); fC = perp(F, uC); fM = perp(F, uM);
    } else {
      const del = q.b * 3.2, aC = q.t - del, f = a => dirAt(a - 90); let aP = val('pt', q.t + del);
      for (const l of [s.l, s.l2]) { // hips fold about 100 degrees with a straight knee, 125 with a bent one; the back rounds for the rest
        const th = dirOf(s.hR, l.j), knee = Math.abs(wrap(dirOf(l.j, l.e) - th)), max = 100 + 25 * Math.min(1, knee / 80), flex = wrap(th + 60 - aP) + 120; if (flex > max) aP += flex - max;
      }
      uP = dirAt(aP); uC = dirAt(aC); uM = dirAt((aP + aC) / 2); fP = f(aP); fC = f(aC); fM = f((aP + aC) / 2); uH = dirAt(aC + q.n);
    }
    /* ---- balance: the weight goes over the foot that stands, that hip rides higher, shoulders turn against the hips ---- */
    const standing = m.roll || m.bike || m.sit ? 0 : ease(clamp01((uP.y - .3) / .45)), hold = k => q.pl?.[k] ? 1 : 1 / (1 + Math.pow(Math.max(0, s[k].e[1] - 7) / 5, 2));
    let side = 0;
    if ((standing || m.one) && !front) {
      const r = m.one ? +(m.one === 'l') : hold('l'), l = m.one ? 1 - r : hold('l2'), on = (r - l) / (r + l + .15), quick = q.gait && q.gait < .5 ? .45 : 1, ob = on * (q.gait ? 4 * quick : -2.5) * D2R * standing; side = on * (m.one ? 7 : 5.5) * quick * (m.one ? 1 : standing);
      uP.applyAxisAngle(fP, ob); uM.applyAxisAngle(fM, ob * .2); uC.applyAxisAngle(fC, -ob * .35);
      const turnP = clampA((s.l.j[0] - s.l2.j[0]) * .14, 6) * D2R * standing, free = !TWO[m.e] && !m.hip && !m.palm && !q.pl?.a && !q.pl?.a2, turnC = free ? clampA((s.a.e[0] - s.a2.e[0]) * .2, 12) * D2R * standing : -turnP * .6;
      if (!m.neck) { fP.applyAxisAngle(uP, turnP); fM.applyAxisAngle(uM, (turnP + turnC) * .4); fC.applyAxisAngle(uC, turnC); }
    }
    const yw = val('yw', 0) * D2R; if (yw) { fC.applyAxisAngle(uC, yw); fM.applyAxisAngle(uM, yw * .5); }
    if (m.roll) for (const [f, u] of [[fP, uP], [fM, uM], [fC, uC]]) f.applyAxisAngle(u, -90 * D2R); // lying on its side, facing us
    fP = perp(fP, uP); fM = perp(fM, uM); fC = perp(fC, uC);
    const upright = m.roll ? 0 : clamp01((uC.y - .72) / .2), life = pose3.life || 0;
    const breath = Math.sin(life * 2.1) * .6 * upright; uC.applyAxisAngle(rCof(fC, uC), -breath * D2R); fC = perp(fC, uC);
    const hip = V3(q.h[0], q.h[1] + 1.4, front ? (!m.sit && q.ts >= .97 ? -Math.max(0, 82 - q.h[1]) * .5 : 0) : side), rP = cross(fP, uP), rC = cross(fC, uC);

    /* ---- legs: a standing foot is fixed to the floor, everything above adapts ---- */
    const leg = (S, hp) => {
      const right = S === 'R', sg = right ? 1 : -1, near = front ? !right : right, kl = near ? 'l' : 'l2', L = LEN[S], ll = s[kl], lsp = q[kl], h2d = near ? s.hR : s.hL, out = R.clone().multiplyScalar(sg), f2 = near ? q.f : q.f2, pl = q.pl?.[kl], air = q.air?.[kl];
      const fz = val('fz', q.gait ? 7.5 : Array.isArray(lsp) ? 10.5 : 10), psi = (front ? m.fo ?? 16 : 7) * D2R, dF = add(F.clone().multiplyScalar(Math.cos(psi)), out, Math.sin(psi)), zf = front ? -1 : sg * fz;
      const kx = (h2d[0] + ll.e[0]) / 2, ky = (h2d[1] + ll.e[1]) / 2, lx = ll.j[0] - kx, ly = ll.j[1] - ky, lh = Math.hypot(lx, ly), la = Math.atan2(ll.e[1] - h2d[1], ll.e[0] - h2d[0]) + Math.PI / 2;
      let lp;
      if (front) lp = m.sit ? add(UP, F, -.1) : add(F, out, .25 + Math.min(1.1, Math.abs(lx) / 14), UP, .1);
      else lp = (lh > .6 ? V3(lx / lh, ly / lh, 0) : V3(Math.cos(la), Math.sin(la), 0)).addScaledVector(out, Math.tan((m.ko ?? 7) * D2R));
      if (m.roll) lp = V3(.1, 0, 1);
      const pitched = f => { const c = Math.cos(f * D2R), n = Math.sin(f * D2R); return [dF.clone().multiplyScalar(c).addScaledVector(UP, n), UP.clone().multiplyScalar(c).addScaledVector(dF, -n)]; };
      const angle = (G, toe) => { const shin = sub(G.e, G.j).normalize(), fore = cross(shin, G.hinge); return Math.atan2(toe.dot(fore), toe.dot(shin)) / D2R; };
      const stand = p => {
        const A0 = V3(p.x, p.lvl + ANK + .1, zf), ball = add(A0, dF, BALL[0], UP, BALL[1]), heel = add(A0, dF, HEEL[0], UP, HEEL[1]); let f = p.f, toe, top, ank, G, over;
        for (let n = 0; n < 12; n++) {
          [toe, top] = pitched(f); ank = f <= 0 ? add(ball, toe, -BALL[0], top, -BALL[1]) : add(heel, toe, -HEEL[0], top, -HEEL[1]);
          G = ik(hp, ank, L.c, L.d, lp); over = hp.distanceTo(ank) - (L.c + L.d - .06);
          const a = angle(G, toe); let g = f + Math.min(122, Math.max(18, a)) - a; if (over > 0 && f <= 0) g = Math.min(g, f - Math.min(5, over * 1.5)); // the heel lifts when shin or reach ask for it
          g = Math.max(-80, Math.min(72, g)); if (Math.abs(g - f) < .15) break; f += (g - f) * .8;
        }
        return { G, toe, top, ank, f, over, flat: 1 };
      };
      if (pl && !m.roll) return { S, ...stand(pl), lp, dF, on: 1 };
      let ank = Array.isArray(lsp) ? V3(ll.e[0], ll.e[1], zf) : V3(hp.x + ll.e[0] - h2d[0], hp.y + ll.e[1] - h2d[1], zf), f = front ? (air?.from && air.to ? f2 : 0) : f2, toe, top, w = 0;
      if (front) { if (m.sit) { ank.z = 54; ank.y = 7.4; ank.x = -sg * 11; w = 1; } else if (!air || !(air.from && air.to)) { ank.z += (m.bk || 0) * clamp01((ll.e[1] - 6) / 10); if (ll.e[1] > 8) f = -28 * clamp01((ll.e[1] - 6) / 10); } }
      if (m.roll) { ank.z = near ? 0 : 3; toe = add(V3(0, -.15, 1), V3(1, 0, 0), .1); top = V3(1, 0, 0); ank.y += near ? 9 : -1; const G = ik(hp, ank, L.c, L.d, lp); return { S, G, toe, top, ank: G.e, f: 0, over: -1, dF, lp }; }
      if (m.side && near) ank.z = 13;
      if (air) for (const [p, t] of [[air.from, air.t], [air.to, 1 - air.t]]) if (p && t < .24) { const g = stand(p), v = fade(t); ank.lerp(g.ank, v); f = turn(f, g.f, v); w = Math.max(w, v); } // it leaves and lands exactly where it stands
      if (Array.isArray(lsp) || air) { const v = sub(ank, hp), n = v.length(); ank = add(hp, v, soft(n, L.c + L.d - .1, 1.6) / n); }
      let G; const gap = air || standing > .5 && !(Array.isArray(lsp) && m.bench) ? 2.2 * Math.sqrt(1 - w) : 0;
      for (let n = 0; n < 6; n++) {
        [toe, top] = pitched(f); G = ik(hp, ank, L.c, L.d, lp);
        const a = angle(G, toe), c = Math.min(mix(112, 122, w), Math.max(mix(38, 18, w), a)) - a; if (Math.abs(c) > .2) { f += c; [toe, top] = pitched(f); }
        const bend = Math.max(0, Math.min(80, -f)) * w, tip = pitched(f + bend)[0], lvl = m.bench && ll.e[1] > 38 && !air ? 36 : 0, mtp = add(G.e, toe, BALL[0], top, BALL[1]);
        const low = Math.min(add(G.e, toe, HEEL[0], top, HEEL[1]).y, mtp.y - 1.8 * top.y, add(mtp, tip, 7.5, top, -1.8).y) - lvl - gap; if (low < -.05) ank = V3(G.e.x, G.e.y - low, G.e.z); else if (Math.abs(c) < .3) break;
      }
      return { S, G, toe, top, ank: G.e, f, over: -1, dF, lp, w };
    };
    const hipOf = S => add(hip, rP, (S === 'R' ? 1 : -1) * Math.abs(J.thighL.x), uP, J.thighL.y - J.hip.y);
    { const mv3 = V3(); for (const S of SIDE) { const g = leg(S, hipOf(S)); if (!g.on) continue; const v = sub(hipOf(S), g.ank), n = v.length(), e = n - soft(n, LEN[S].c + LEN[S].d - .1, 1.6); if (e > mv3.length()) mv3.copy(v.multiplyScalar(-e / n)); } hip.add(mv3); }
    let legs; for (let n = 0; n < 7; n++) { // if a standing leg is too short, the pelvis gives way, never the foot
      legs = SIDE.map(S => leg(S, hipOf(S))); let moved = 0; for (const g of legs) if (g.on && g.over > .02) { hip.addScaledVector(sub(g.ank, hipOf(g.S)).normalize(), g.over); moved = 1; } if (!moved) break;
    }
    for (const g of legs) {
      const S = g.S, hp = hipOf(S), G = g.G, fm = frame(G.e, g.toe, g.top), bend = g.on || g.w ? Math.max(0, Math.min(80, -g.f)) * (g.on ? 1 : g.w) : 0, [td, tu] = bend ? [Math.cos((g.f + bend) * D2R), Math.sin((g.f + bend) * D2R)] : [0, 0];
      B['thigh' + S] = frame(hp, sub(G.j, hp), G.hinge); B['shin' + S] = frame(G.j, sub(G.e, G.j), G.hinge); B['foot' + S] = fm; o['ank' + S] = G.e; o.foot[S] = g;
      const at = add(G.e, g.toe, BALL[0], g.top, BALL[1]); B['toe' + S] = bend ? frame(at, g.dF.clone().multiplyScalar(td).addScaledVector(UP, tu), UP.clone().multiplyScalar(td).addScaledVector(g.dF, -tu)) : frame(at, g.toe, g.top);
    }

    /* ---- spine and head, built on the pelvis ---- */
    B.pelvis = frame(hip, uP, fP);
    const belly = add(hip, uP, SP.belly[0], fP, SP.belly[1]), chest = add(belly, uM, SP.chest[0], fM, SP.chest[1]), neck = add(chest, uC, SP.neck[0], fC, SP.neck[1]);
    B.belly = frame(belly, uM, fM); B.chest = frame(chest, uC, fC);
    const uN = add(uC, uH, .7).normalize(), fH = front ? perp(add(F, fC, .35), uH) : perp(fC, uH);
    if (!front && !m.roll && Math.abs(yw) < .01) fH.copy(V3(uH.y, -uH.x, 0));
    if (!front && upright && pose3.glance) { const g = pose3.glance * upright * (1 - Math.min(1, Math.abs(q.n) / 20)); fH.applyAxisAngle(uH, -g); }
    if (front && upright) fH.applyAxisAngle(uH, Math.sin(life * .7) * .06);
    B.neck = frame(neck, uN, perp(add(fC, fH, 1), uN)); B.head = frame(add(neck, uN, SP.head[0], perp(fH, uN), SP.head[1]), uH, fH);
    const hub = add(chest, uC, J.uparmL.y - J.chest.y, fC, J.uparmL.z - J.chest.z); Object.assign(o, { hub, uC, fC, rC, uP, fP, hip });

    /* ---- arms: first where each hand would like to be, then the gear, then hands that stay where they hold it ---- */
    const arm = {};
    for (const S of SIDE) {
      const right = S === 'R', sg = right ? 1 : -1, near = front ? !right : right, L = LEN[S], k = near ? 'a' : 'a2', out = R.clone().multiplyScalar(sg), lim = s[k], sh2 = near ? s.sR : s.sL, spec = q[k], sx = Math.abs(J.uparmL.x), pl = q.pl?.[k];
      const sp0 = add(hub, rC, sg * sx), wide = val('hz', Array.isArray(spec) ? 18 : 21), az = val('az' + S, val('az', 5)), on3 = m.knee && !near;
      const goal = sp => {
        if (on3) { const g = o.foot[near ? 'L' : 'R'] ?? legs[1], K3 = legs.find(x => x.S === 'L').G; return add(K3.j, UP, 7.5, sub(hipOf('L'), K3.j).normalize(), 7, out, -2); }
        if (pl) return V3(pl.x, pl.y, sg * (m.hz ?? 18));
        if (m.hip && !(front && spec.a !== undefined)) return add(hip, rP, sg * 16.5, uP, 11, fP, -3);
        if (m.ears) { const c = k => V3().setFromMatrixColumn(B.head, k); return add(V3().setFromMatrixPosition(B.head), c(0), 4, c(1), -7, c(2), sg * 20); }
        if (m.ring) return V3(-sg * 25, 99, 5);
        if (m.halo) return V3(lim.e[0], lim.e[1] + 4, -21 * Math.sin(time / m.d * 6.283) + 7);
        if (m.deep) { const ph = Math.PI * (.12 + .8 * (1 - Math.cos(6.283 * time / m.d))), y = -47 * Math.cos(ph), z = 47 * Math.sin(ph); return add(sp, V3(-sg, 0, 0), 27, UP, y * (y > 0 ? 1.1 : .88), F, z * .88); }
        const e = Array.isArray(spec) ? V3(lim.e[0], lim.e[1], 0) : V3(sp.x + lim.e[0] - sh2[0], sp.y + lim.e[1] - sh2[1], 0);
        if (front) e.z = m.sit ? az : sp.z + az; else e.z = sg * wide + (Array.isArray(spec) ? 0 : sp0.z - sg * sx) * standing;
        if (m.roll) e.z = near ? 0 : 20;
        return e;
      };
      const shoulder = tg => { const ad = sub(tg, sp0).normalize(), lift = Math.max(0, ad.dot(uC) + .25) * 4.2, fwd = Math.max(0, ad.dot(fC)) * (pl ? 3.4 : 2.6); return add(sp0, uC, lift, fC, fwd, rC, -sg * lift * .45); };
      // which way the elbow points: keep the flat drawing's bend, let what is missing go outwards
      const e2 = lim.e, px = lim.j[0] - (sh2[0] + e2[0]) / 2, py = lim.j[1] - (sh2[1] + e2[1]) / 2, h2 = Math.hypot(px, py), fl = val('fl', 0) * D2R;
      const el = !raw && m._e ? along(m._e[S], time / (m.d || 2.6)) : null, ep = el && add(uC.clone().multiplyScalar(el.x), fC, el.y, rC, el.z);
      const poleOf = (sp, tg) => {
        if (m.orbit) { const u2 = Math.pow(sub(tg, sp).normalize().dot(uC), 2); return add(out.clone().multiplyScalar(u2 + .15), uC, u2 - 1); } // elbows hang, and point outwards overhead
        if (m.sit) return add(out, UP, -.8);
        if (m.ears) return add(out, fC, .2);
        if (m.halo) { const u = time / m.d * 6.283; return V3(-sg * .8, Math.sin(u), .7 * Math.max(0, Math.cos(u) * sg)); } // behind the head the elbows point up, before it down, and the arm that crosses goes in front
        if (ep) return ep;
        if (m.neck) return add(uC, fC, -.2).multiplyScalar(-1).addScaledVector(out, .3);
        if (m.hip) return front ? add(out, fC, -.35) : add(fP, out, -1.1).multiplyScalar(-1);
        const dd = Math.min(49.9, sp.distanceTo(tg)), h3 = Math.sqrt(625 - dd * dd / 4), back = front ? add(fC, uC, .6).multiplyScalar(-1) : V3(-Math.sin(q.t * D2R) * .6 - .2, -.4, 0), c = h2 < .6 ? 0 : Math.min(1, h2 / h3), lat = Math.sqrt(1 - c * c), w = clamp01((h2 - .3) / 1.2);
        let p = add(back, out, .35).multiplyScalar(1 - w); if (w) p = add(p, V3(px / h2, py / h2, 0).multiplyScalar(c).addScaledVector(front ? add(out, fC, -.8) : out, lat * .9), w);
        return fl ? p.normalize().multiplyScalar(Math.cos(fl)).addScaledVector(out, Math.sin(fl)) : p;
      };
      let tg = goal(sp0), sp = shoulder(tg); tg = goal(sp); sp = shoulder(tg);
      if (!pl && !q.air?.[k]?.walk) { const v = sub(tg, sp), n = v.length(); tg = add(sp, v, Math.max(soft(n, L.a + L.b - .05, 1.6), 13 + Math.max(0, n - 9) * .25) / n); }
      let x0w = pl ? 1 : 0; const ha = q.air?.[k]; if (ha?.walk) x0w = 1; else if (ha) { let v = 0; for (const [p, t] of [[ha.from, ha.t], [ha.to, 1 - ha.t]]) if (p && t < .24) { v = fade(t); tg.lerp(V3(p.x, p.y, sg * (m.hz ?? 18)), v); } tg.y = Math.max(tg.y, (ha.from ?? ha.to ?? { y: 3 }).y + 2.6 * (1 - fade(ha.t)) * (1 - fade(1 - ha.t))); x0w = v; sp = shoulder(tg); }
      const A = ik(sp, tg, L.a, L.b, poleOf(sp, tg)), fd = sub(A.e, A.j).normalize(), palm = m.palm === 1 || m.palm === 2 || (m.palm === 3 && !near), gk = near || m.palm !== 3 ? m.g : null;
      /* the axis that runs through the closed hand, towards the thumb or away from it */
      const axis = d => m.wave ? (near ? out : null) : m.bars ? out.clone() : gk === 'l' ? out.clone() : gk === 'L' ? out.clone().negate() : gk === 'n' ? cross(d, R) : gk === 'b' ? F.clone().negate() : gk === 'u' ? (m.sit ? null : cross(d, R)) : null;
      arm[S] = { plw: x0w, S, sg, near, L, out, pl, A, fd, sp, tg, palm, gk, shoulder, poleOf, axis, k, hd: fd, on3 };
      if (m.wave && !near) o.hipHand = 1;
    }
    const gripAt = (S, hd, g) => G[S].grip.clone().applyMatrix4(inv['hand' + S]).applyMatrix4(frame(V3(), hd, g)); // from wrist to the middle of the grip
    const bar = m.e === 'stick' || m.e === 'bar' || m.e === 'stickN' || m.e === 'barH' || m.e === 'rack' || m.bars, two = m.ring ? 0 : TWO[m.e] || m.bars || m.two;
    if (two) {
      const a = arm.L, b = arm.R, lat = m.sit || m.e === 'stickN' ? rC.clone() : R.clone(), raw = x => add(x.A.e, gripAt(x.S, x.fd, x.axis(x.fd) ?? x.out), 1);
      let c, d = lat, w, fixed = 0;
      if (m.e === 'stickN') { c = add(hub, uC, 6, fC, -10.5); w = m.neck; fixed = 1; } else if (m.e === 'barH') { c = add(hip, fP, 16.5, uP, 7); w = m.gw ?? 27; fixed = 1; } else if (m.bars) { c = V3(47.5, 112.5, 0); w = 17; fixed = 1; } else if (m.e === 'rack') { c = V3(0, BAR, 0); w = m.gw; fixed = 1; }
      else if (m.orbit) { const p = orbit(time / m.d), t = p.tilt * D2R; c = V3(p.x, p.y, p.z); w = m.gw; d = V3(-Math.cos(t), -Math.sin(t), 0); }
      else { const ga = raw(a), gb = raw(b); c = add(ga, gb, 1).multiplyScalar(.5); w = m.gw ?? (bar ? m.hz ?? 30 : 5); if (front && bar && !m.deep) d = sub(gb, ga).normalize(); if (!front) c.z = (sp0z(a, b)); else if (!m.sit && m.id.startsWith('kb') && !m.halo) c.x = m.cx ?? c.x; }
      for (let n = 0; n < 20; n++) {
        const push = V3(); let far = 0;
        for (const x of [a, b]) {
          const gp = add(c, d, x.sg * w); let g, hd = x.fd;
          if (bar || m.g === 'l' || m.g === 'L') { // fingers wrap around it: the hand turns square to the bar as far as a wrist can
            g = d.clone().multiplyScalar(x.sg * (m.g === 'L' ? -1 : 1)); const sq = perp(m.hang ? add(x.fd, UP, -1.5) : x.fd, d), dev = Math.acos(Math.min(1, sq.dot(x.fd))) / D2R; const most = m.orbit ? 48 : 36; hd = dev > most && !m.hang ? add(sq.multiplyScalar(most / dev), x.fd, 1 - most / dev).normalize() : sq;
          } else if (m.cup) { // open hands pressing on a dumbbell from both sides
            const want = m.cup === 'up' ? perp(add(UP, F, .45, x.out, -.15), d) : perp(x.fd, d), dev = Math.acos(Math.min(1, want.dot(x.fd))) / D2R; hd = dev > 50 ? add(want.multiplyScalar(50 / dev), x.fd, 1 - 50 / dev).normalize() : want;
            g = perp(m.cup === 'up' ? F : UP.clone().negate(), hd);
          } else g = x.axis(x.fd) ?? perp(x.A.hinge, x.fd).applyAxisAngle(x.fd, G[x.S].rest);
          const wr = sub(gp, gripAt(x.S, hd, g)), sp = x.shoulder(wr), r = x.L.a + x.L.b - .25, e = wr.distanceTo(sp) - r; if (e > 0) { push.addScaledVector(sub(sp, wr).normalize(), e); far = Math.max(far, e); } else if (e + r < 14) { push.addScaledVector(sub(wr, sp).normalize(), 14 - e - r); far = 1; }
          x.sp = sp; x.tg = wr; x.A = ik(sp, wr, x.L.a, x.L.b, x.poleOf(sp, wr)); x.fd = n < 19 ? add(sub(x.A.e, x.A.j).normalize(), x.fd, 1).normalize() : sub(x.A.e, x.A.j).normalize(); x.hd = hd; x.g = g;
        }
        if (!fixed && far > .02) c.addScaledVector(push, .6); // out of reach: the gear comes closer, the hands keep their places on it
      }
      o.gear = { c, d, w };
    }
    if (m.ring) { // around the body: one hand takes over from the other on the same handle
      const a = time / m.d * 6.283, c = V3(35 * Math.cos(a), 91, -28 * Math.sin(a) + 1), X = V3(1, 0, 0);
      for (const x of [arm.L, arm.R]) { const s2 = -x.sg, w = ease(clamp01((Math.cos(a) * s2 + .55) / .55)), rest = x.tg; x.ringw = w; for (let n = 0; n < 8; n++) { const g = x.out.clone(), hd = perp(x.fd, X), wr = sub(add(c, X, s2 * 4.6), gripAt(x.S, hd, g)), tg = rest.clone().lerp(wr, w), r1 = Math.hypot(rest.x, rest.z), r2 = Math.hypot(wr.x, wr.z), a1 = Math.atan2(rest.z, s2 * rest.x), a2 = Math.atan2(wr.z, s2 * wr.x), r = r1 + (r2 - r1) * w, q = a1 + (a2 - a1) * w; tg.x = s2 * r * Math.cos(q); tg.z = r * Math.sin(q); // round the hip, not through it
        x.sp = x.shoulder(tg); x.A = ik(x.sp, tg, x.L.a, x.L.b, x.poleOf(x.sp, tg)); x.fd = sub(x.A.e, x.A.j).normalize(); x.hd = w > .02 ? add(x.fd.clone().multiplyScalar(1 - w), hd, w).normalize() : x.fd; x.g = g; } }
      o.gear = { c, d: X, w: 4.6 };
    }
    let tip = 0, short = 0; for (const S of SIDE) { // a hand on the floor is out of reach: lean the trunk the way that brings the shoulder closer
      const x = arm[S]; if (!x.plw) continue; const v = sub(x.tg, x.sp), n = v.length(), e = n - x.L.a - x.L.b + .06; if (e <= short) continue;
      const r = sub(x.sp, hip), g = (-r.y * v.x + r.x * v.y) / n; short = e; tip = clampA(e * g / (g * g + 90) / D2R, 8);
    }
    if (short > .03 && pass < 8 && !front && Math.abs(dip + tip) < 40) return pose3(m0, time, dip + tip, pass + 1, raw); // the hands stay down, so the shoulders come to them
    for (const S of SIDE) {
      const x = arm[S], { A, near, out, sg } = x; let { fd, hd } = x, g = x.g ?? x.axis(fd), flat = 1;
      if (x.on3) { hd = add(fd, V3(.5, -.6, 0), 1).normalize(); g = out; }
      else if (x.palm) { flat = x.pl ? 1 : m.palm === 2 ? clamp01((13 - A.e.y) / 9) : 1; { // from a free hand to one laid flat, by the shortest turn
        const qt = h => new T.Quaternion().setFromRotationMatrix(h), free = frame(V3(), fd, perp(A.hinge, fd).applyAxisAngle(fd, G[S].rest)), q2 = qt(free).slerp(qt(frame(V3(), V3(1, 0, 0), out)), flat); hd = V3(1, 0, 0).applyQuaternion(q2); g = V3(0, 1, 0).applyQuaternion(q2); }
      }
      else if (x.plw && m.e === 'db2') { hd = hd.clone().lerp(V3(.1, -1, 0), x.plw).normalize(); g = cross(hd, R); } // the dumbbell stands on the floor
      const hinge = perp(A.hinge, fd); let tw = 0, gref;
      if (g) { const gp = perp(g, fd); tw = Math.atan2(cross(hinge, gp).dot(fd), hinge.dot(gp)) - G[S].rest; tw = Math.atan2(Math.sin(tw), Math.cos(tw)); if (!raw && m._e) { const c = along(m._e['t' + S], time / (m.d || 2.6)).x; tw = c + wrap((tw - c) / D2R) * D2R; } gref = g; } else { gref = hinge.clone().applyAxisAngle(fd, G[S].rest); hd = fd; }
      const ch = J['clav' + S], co = add(chest, rC, -ch.x, uC, ch.y - J.chest.y, fC, ch.z - J.chest.z);
      B['clav' + S] = frame(co, sub(x.sp, co), fC);
      B['uparm' + S] = frame(x.sp, sub(A.j, x.sp), A.hinge); B['forearm' + S] = frame(A.j, fd, hinge.clone().applyAxisAngle(fd, clampA(tw, 1.9) * .5)); B['hand' + S] = frame(A.e, hd, gref);
      (o.twist ??= {})[S] = tw; o.grip[S] = { p: add(A.e, gripAt(S, hd, gref), 1), x: perp(gref, hd), d: fd, near, back: G[S].palm.clone().negate().transformDirection(inv['hand' + S]).transformDirection(B['hand' + S]) };
      o.open[S] = m.cup ? .6 : m.wave ? (near ? 1 : .5) : x.on3 ? .8 : x.palm ? .4 + .6 * flat : m.fist || (m.e && (near || !['db1', 'kb', 'kba'].includes(m.e) || m.g)) || m.bars ? 0 : m.roll ? .9 : .55;
    }
    o.dip = dip; o.held = { L: arm.L.ringw ?? arm.L.plw, R: arm.R.ringw ?? arm.R.plw }; o.elbow = {}; for (const S of SIDE) { const x = arm[S], v = sub(x.A.j, x.sp), d = sub(x.A.e, x.sp).normalize(); v.addScaledVector(d, -v.dot(d)); o.elbow[S] = V3(v.dot(uC), v.dot(fC), v.dot(rC)); }
    return o;
  }
  pose3.track = track;
  const sp0z = (a, b) => (a.sp.z + b.sp.z) / 2;

  /* ---------- the motion that is shown ----------
     pose3 above says what a move should look like. avatar/motion then solves it for a body with human joints and solid
     limbs, and motion-data.js holds the result. Without it the plan is drawn as it is. */
  const CL = window.CLIPS, RAW = {};
  function clip(m0, time) {
    const c = CL?.move[m0.id]; if (!c) return null;
    const n = c[0], D = RAW[m0.id] ??= un(c[1], Int16Array), W = D.length / n, NB = CL.order.length, x = (((time / (m0.d || 2.6)) % 1 + 1) % 1) * n, i = Math.floor(x) % n, j = (i + 1) % n, t = x - Math.floor(x), h = (i + n - 1) % n, l = (j + 1) % n;
    const C4 = [(-t + 2 * t * t - t * t * t) / 2, (2 - 5 * t * t + 3 * t * t * t) / 2, (t + 4 * t * t - 3 * t * t * t) / 2, (t * t * t - t * t) / 2], v = k => C4[0] * D[h * W + k] + C4[1] * D[i * W + k] + C4[2] * D[j * W + k] + C4[3] * D[l * W + k]; // a smooth curve through the stored frames
    const quat = (f, b) => { const k = f * W + 3 + b * 3, a = D[k], e = D[k + 1], g = D[k + 2], left = (a & 1) | (e & 1) << 1, r = [a >> 1, e >> 1, g >> 1].map(z => z / 16383 * .70711), w = Math.sqrt(Math.max(0, 1 - r[0] * r[0] - r[1] * r[1] - r[2] * r[2])); r.splice(left, 0, w); return new T.Quaternion(r[1], r[2], r[3], r[0]); };
    const m = in3(m0), front = m.v === 'f', o = { m, bones: {}, grip: {}, open: {} }, P = [], Q = [];
    for (let b = 0; b < NB; b++) {
      const q = [h, i, j, l].map(f => quat(f, b)), s = new T.Quaternion(0, 0, 0, 0); q.forEach((a, k) => { const c = C4[k] * (a.dot(q[1]) < 0 ? -1 : 1); s.set(s.x + c * a.x, s.y + c * a.y, s.z + c * a.z, s.w + c * a.w); }); Q[b] = s.normalize(); P[b] = b ? V3(...CL.off[b]).applyQuaternion(Q[CL.par[b]]).add(P[CL.par[b]]) : V3(v(0) / 150, v(1) / 150, v(2) / 150);
      o.bones[CL.order[b]] = new T.Matrix4().makeRotationFromQuaternion(Q[b]).setPosition(P[b]);
    }
    const e = 3 + NB * 3; o.open = { L: v(e) / 1000, R: v(e + 1) / 1000 };
    if (W > e + 2) o.gear = { c: V3(v(e + 2) / 150, v(e + 3) / 150, v(e + 4) / 150), d: V3(v(e + 5), v(e + 6), v(e + 7)).normalize() };
    const col = (b, k) => V3().setFromMatrixColumn(o.bones[b], k), C = 'chest', hub = add(V3().setFromMatrixPosition(o.bones[C]), col(C, 0), J.uparmL.y - J.chest.y, col(C, 1), J.uparmL.z - J.chest.z);
    Object.assign(o, { hub, uC: col(C, 0), fC: col(C, 1), uP: col('pelvis', 0), fP: col('pelvis', 1), hip: P[0] });
    for (const S of SIDE) { const h = o.bones['hand' + S]; o.grip[S] = { p: G[S].grip.clone().applyMatrix4(inv['hand' + S]).applyMatrix4(h), x: col('hand' + S, 1), d: col('forearm' + S, 0), near: front ? S !== 'R' : S === 'R', back: G[S].palm.clone().negate().transformDirection(inv['hand' + S]).transformDirection(h) }; }
    return o;
  }

  /* ---------- scene ---------- */
  function create(canvas) {
    const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false, powerPreference: 'low-power' });
    r.outputEncoding = T.sRGBEncoding; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.setClearColor(0, 0);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 50, 2000);
    const hemi = new T.HemisphereLight(0xffffff, 0xffffff, .95), key = new T.DirectionalLight(0xffffff, 1.0), rim = new T.DirectionalLight(0xffffff, .5);
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -150, right: 150, top: 210, bottom: -90, near: 50, far: 700 }); key.shadow.bias = -.0012; key.shadow.normalBias = 1.2; key.shadow.radius = 5;
    scene.add(hemi, key, key.target, rim);
    const floor = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.ShadowMaterial({ opacity: .2 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const wait = [], pic = (f, rep) => { let t; wait.push(new Promise(ok => { t = new T.TextureLoader().load(AV.tex[f], ok, undefined, ok); })); t.encoding = T.sRGBEncoding; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
    const KIND = { skin: { map: pic('skin.jpg'), roughness: .66 }, face: { map: pic('face.jpg'), roughness: .62 }, eye: { map: pic('eye.jpg'), roughness: .18 }, hair: { map: pic('hair.png'), roughness: .7, alphaTest: .34, side: T.DoubleSide },
      brow: { map: pic('brow.png'), roughness: .9, transparent: true, depthWrite: false, side: T.DoubleSide }, lash: { map: pic('lash.png'), roughness: .9, transparent: true, depthWrite: false, side: T.DoubleSide },
      beard: { map: pic('strand.png', true), roughness: .85, alphaTest: .36, vertexColors: true }, short: { side: T.DoubleSide }, top: { side: T.DoubleSide } };
    const MAT = {}, mat = n => MAT[n] ??= new T.MeshStandardMaterial({ roughness: .78, metalness: 0, shadowSide: T.FrontSide, ...KIND[n] });
    const names = names0, bones = names.map(() => { const b = new T.Bone(); b.matrixAutoUpdate = false; return b; }), root = new T.Group(); root.add(...bones); scene.add(root);
    const skel = new T.Skeleton(bones, names.map(n => inv[n])), faces = [];
    const geo = d => { const g = new T.BufferGeometry(), v = Float32Array.from(un(d.v, Int16Array), x => x * d.s); g.setAttribute('position', new T.BufferAttribute(v, 3)); g.setIndex(new T.BufferAttribute(un(d.i, Uint16Array), 1)); if (d.uv) g.setAttribute('uv', new T.BufferAttribute(Float32Array.from(un(d.uv, Uint16Array), x => x / 65535 * (d.us || 1)), 2)); if (d.a) g.setAttribute('color', new T.BufferAttribute(Float32Array.from(un(d.a, Uint8Array)).reduce((o, x, i) => (o.set([1, 1, 1, x / 255], i * 4), o), new Float32Array(un(d.a, Uint8Array).length * 4)), 4)); if (d.n) g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(un(d.n, Int8Array), x => x / 127), 3)); return g; };
    const head = new T.Group(), eyes = []; head.matrixAutoUpdate = false; scene.add(head);
    for (const [n, d] of Object.entries(AV.mesh)) {
      if (d.slot === 'eye') { const c = AV.eyes[n[0] === 'l' ? 0 : 1], e = new T.Group(), m = new T.Mesh(geo(d).translate(-c[0], -c[1], -c[2]), mat('eye')); e.position.set(...c); m.receiveShadow = true; e.add(m); head.add(e); eyes.push(e); continue; }
      const g = geo(d), N = g.attributes.position.count, j = new Uint16Array(N * 4), w = new Float32Array(N * 4);
      if (d.rigid) { const b = names.indexOf(d.rigid), t = names.indexOf(d.rigid.replace('foot', 'toe')), P0 = g.attributes.position.array; for (let i = 0; i < N; i++) { const v = t === b ? 0 : ease(clamp01((P0[i * 3 + 2] - TOE + 2.2) / 4.4)); j[i * 4] = b; w[i * 4] = 1 - v; j[i * 4 + 1] = t; w[i * 4 + 1] = v; } if (!d.n) g.computeVertexNormals(); } else { j.set(un(d.j, Uint8Array)); const u = un(d.w, Uint8Array); for (let i = 0; i < u.length; i++) w[i] = u[i] / 255; if (!d.n) g.computeVertexNormals(); }
      g.setAttribute('skinIndex', new T.BufferAttribute(j, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(w, 4));
      if (d.oi || d.bi) { // hands open and close, eyes blink
        const M = [0, 1, 2, 3].map(() => new Float32Array(N * 3)), put = (ix, ov, to) => ix.forEach((v, i) => { const t = to(v); for (let c = 0; c < 3; c++) t[v * 3 + c] = ov[i * 3 + c] * d.s; });
        if (d.oi) put(un(d.oi, Uint16Array), un(d.ov, Int16Array), v => M[g.attributes.position.array[v * 3] > 0 ? 0 : 1]);
        if (d.ti) put(un(d.ti, Uint16Array), un(d.tv, Int16Array), () => M[3]);
        if (d.bi) put(un(d.bi, Uint16Array), un(d.bv, Int16Array), () => M[2]);
        g.morphAttributes.position = M.map(m => new T.BufferAttribute(m, 3)); g.morphTargetsRelative = true;
      }
      const me = new T.SkinnedMesh(g, mat(d.slot)); me.bind(skel, new T.Matrix4()); me.frustumCulled = false; me.castShadow = !['brow', 'lash', 'beard'].includes(d.slot); me.receiveShadow = true; if (d.oi || d.bi) { me.updateMorphTargets(); faces.push(me); } scene.add(me);
    }
    const GEO = Object.fromEntries(Object.entries(AV.gear).map(([k, d]) => [k, geo(d)]));
    const SLOT = { eq: 'eq', eqd: 'eqd', metal: 'metal', stripe: 'stripe', prop: 'prop', propd: 'propd', saddle: 'propd', bars: 'metal', screen: 'propd', wheel: 'eq', crank: 'metal', pedal: 'propd' };
    const make = name => { const g = new T.Group(); for (const k in GEO) if (k.startsWith(name + '_')) { const me = new T.Mesh(GEO[k], mat(SLOT[k.slice(name.length + 1)])); me.castShadow = me.receiveShadow = true; me.name = k; g.add(me); } g.visible = false; scene.add(g); return g; };
    const K = { dbL: make('dumbbell'), dbR: make('dumbbell'), kettlebell: make('kettlebell'), stick: make('stick'), barbell: make('barbell'), bench: make('bench'), mat: make('mat'), bike: make('bike'), rack: make('rack') };
    const pedal2 = new T.Mesh(GEO.bike_pedal, mat('propd')); K.bike.add(pedal2); const part = n => K.bike.children.find(c => c.name === n);
    part('bike_wheel').position.set(48, 36, 0);

    const at = (g, p, x, y) => { g.visible = true; const X = x.clone().normalize(), Y = perp(y, X), Zz = cross(X, Y); g.matrixAutoUpdate = false; g.matrix.makeBasis(X, Y, Zz).setPosition(p); };
    const eyeTo = V3(), api = { awake: 0, ready: Promise.all(wait) }; // awake: no blinking, for a picture that is kept. ready: skin and hair are there
    function show(m0, time, glance = 0, live = 0) {
      pose3.life = performance.now() / 1000; pose3.glance = glance; const o = clip(m0, time) || (live && !in3(m0)._e && track(m0), pose3(m0, time)), blinkT = live && !api.awake ? (pose3.life % 3.7) / .16 : 9, blink = blinkT < 2 ? 1 - Math.abs(blinkT - 1) : 0;
      const m = o.m, gl = o.grip.L, gr = o.grip.R, front = m.v === 'f', n = gl.near ? gl : gr, mid = o.gear ? o.gear.c : add(gl.p, gr.p, 1).multiplyScalar(.5), lat = front ? V3(1, 0, 0) : V3(0, 0, 1);
      names.forEach((b, i) => { bones[i].matrix.copy(o.bones[b]); bones[i].matrixWorldNeedsUpdate = true; });
      head.matrix.multiplyMatrices(o.bones.head, inv.head); head.matrixWorldNeedsUpdate = true;
      for (const f of faces) { f.morphTargetInfluences[0] = o.open.L; f.morphTargetInfluences[1] = o.open.R; f.morphTargetInfluences[2] = blink; f.morphTargetInfluences[3] = m.fist ? 1 : 0; }
      for (const k in K) K[k].visible = false;
      if (m.mat) { K.mat.visible = true; K.mat.position.y = -1.2; }
      if (m.bench) { const b = K.bench; b.visible = true; b.rotation.y = m.cross !== undefined ? Math.PI / 2 : 0; b.position.set(m.cross ?? (m.bench[0] + m.bench[1]) / 2, 0, m.side || 0); }
      if (m.bike) { const b = K.bike, u = time / m.d, w = -6.283 * u, c = part('bike_crank'), p1 = part('bike_pedal'); b.visible = true; c.position.set(10, 34, 0); c.rotation.z = w + Math.PI; part('bike_wheel').rotation.z = w * 2.5; p1.position.set(10 + 13 * Math.cos(w), 34 + 13 * Math.sin(w), 11); pedal2.position.set(10 - 13 * Math.cos(w), 34 - 13 * Math.sin(w), -11); }
      const down = V3(0, -1, 0);
      switch (m.e) {
        case 'db2': at(K.dbL, gl.p, gl.x, UP); at(K.dbR, gr.p, gr.x, UP); break;
        case 'db1': at(K.dbR, n.p, n.x, UP); break;
        case 'dbm': { if (m.cup === 'ends') { at(K.dbR, mid, o.gear.d, UP); break; } const a = m.gob ? UP.clone() : m.id === 'db-triceps' || m.id === 'db-pullover' ? add(gl.d, gr.d, 1).normalize() : UP.clone(); at(K.dbR, m.gob ? add(mid, down, 8) : add(mid, a, 8), a, lat); break; }
        case 'kb': if (m.two) { at(K.kettlebell, mid, o.gear.d, UP); break; } { const d = m.id === 'kb-press' || m.id === 'kb-windmill' ? add(n.back, n.d, -.55).normalize() : down; at(K.kettlebell, n.p, n.x, d.clone().negate()); break; }
        case 'kba': at(K.kettlebell, mid, lat, add(gl.d, gr.d, 1).negate()); break;
        case 'kbm': at(K.kettlebell, m.gob ? add(mid, UP, 3) : mid, lat, m.halo ? down : UP); break;
        case 'stick': case 'bar': at(m.e === 'bar' ? K.barbell : K.stick, mid, o.gear.d, UP); break;
        case 'rack': at(K.rack, V3(0, BAR, 0), lat, UP); break;
        case 'stickN': at(K.stick, mid, o.gear.d, o.uC); break;
        case 'barH': at(K.barbell, mid, lat, UP); break;
      }
      return m;
    }
    /* Framing: sample the whole movement once, then fit the camera to what it touches. */
    const FIT = {};
    function reach(m0) {
      if (FIT[m0.id]) return FIT[m0.id];
      const P3 = [], d = m0.d || 2.6, put = (v, r) => P3.push([v.x, v.y, v.z, r]);
      for (let i = 0; i < 12; i++) { const o = clip(m0, d * i / 12) || pose3(m0, d * i / 12), m = o.m; for (const k in o.bones) put(V3().setFromMatrixPosition(o.bones[k]), k === 'head' ? 15 : k[0] === 'f' && k[3] === 't' ? 13 : 8);
        for (const S of SIDE) put(o.grip[S].p, m.e === 'bar' ? 18 : m.e && m.e[0] === 'k' ? 20 : m.e && m.e[0] === 'd' ? 13 : 8);
        if (o.gear && m.e?.startsWith('stick')) for (const z of [64, -64]) put(add(o.gear.c, o.gear.d, z), 4);
        if (m.e === 'bar') for (const z of [66, -66]) put(add(add(o.grip.L.p, o.grip.R.p, 1).multiplyScalar(.5), sub(o.grip.R.p, o.grip.L.p).normalize(), z), 15); }
      if (m0.bench) { const c = D3[m0.id]?.cross, x = c ?? (m0.bench[0] + m0.bench[1]) / 2; for (const z of [-50, 50]) put(c === undefined ? V3(x + z, 18, 0) : V3(x, 18, z), 16); }
      if (m0.e === 'rack') for (const z of [-69, 69]) for (const y of [3, BAR]) put(V3(0, y, z), 6);
      if (m0.bike) for (const x of [-38, 62]) put(V3(x, 6, 0), 12);
      return FIT[m0.id] = P3;
    }
    const cr = V3(), cu = V3(), cf = V3(), look = (m, turn, aspect, pad, shift = 0, keep) => {
      const c = m.cam || [m.v === 'f' ? 16 : 32, 9], a = (c[0] + turn) * D2R, e = c[1] * D2R;
      cf.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); cr.set(Math.cos(a), 0, -Math.sin(a)); cu.crossVectors(cf, cr);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y, z, r] of reach(m)) { const u = x * cr.x + z * cr.z, v = x * cu.x + y * cu.y + z * cu.z; x0 = Math.min(x0, u - r); x1 = Math.max(x1, u + r); y0 = Math.min(y0, v - r); y1 = Math.max(y1, v + r); }
      let span = Math.max(150, (y1 - y0) * pad, (x1 - x0) * pad / aspect), cx = (x0 + x1) / 2 - Math.min(span * aspect * shift, Math.max(0, span * aspect - (x1 - x0) * 1.15) / 2), cy = Math.min((y0 + y1) / 2, y0 + span / 2 - 4);
      if (keep && .5 + (x0 - cx) / span / aspect < keep[0] && .5 - (y1 - cy) / span < keep[1]) { // the clock is in the top left corner: stand beside it, or lie below it, whichever leaves him larger
        const beside = Math.max(span, (x1 - x0) / aspect / (1 - keep[0])), below = Math.max(span, (y1 - y0 + 4) / (1 - keep[1])), w = Math.min(beside, below, span * 1.3), out = x1 - x0 > w * aspect ? (x0 + x1) / 2 : x1 - w * aspect / 2; // never much smaller: then into the other corner
        cx = w < Math.min(beside, below) ? out : beside <= below ? x0 - (keep[0] - .5) * w * aspect : (x0 + x1) / 2; span = w; cy = y0 + span / 2 - 4;
      }
      const d = span / 2 / Math.tan(cam.fov / 2 * D2R);
      cam.aspect = aspect; cam.position.copy(cf).multiplyScalar(d).addScaledVector(cr, cx).addScaledVector(cu, cy); cam.lookAt(cr.clone().multiplyScalar(cx).addScaledVector(cu, cy)); cam.updateProjectionMatrix();
      const k = a + .62; key.position.set(Math.sin(k) * 190, 300, Math.cos(k) * 190); rim.position.set(Math.sin(a + 3.6) * 200, 130, Math.cos(a + 3.6) * 200);
    };
    function gaze() { // the eyes meet the camera when they can
      head.updateMatrixWorld(true); eyeTo.copy(cam.position).applyMatrix4(new T.Matrix4().copy(head.matrix).invert()); const d = eyeTo.sub(V3(0, AV.eyes[0][1], AV.eyes[0][2])).normalize(), y = Math.atan2(d.x, d.z), x = Math.asin(d.y), k = Math.abs(y) > 1.1 ? .25 : 1;
      for (const e of eyes) e.rotation.set(-Math.max(-.22, Math.min(.22, x)) * k, Math.max(-.42, Math.min(.42, y)) * k, 0);
    }
    let cur = null, W = 0, H = 0;
    return Object.assign(api, {
      palette(p) { for (const k in p) if (k[0] !== '_') mat(k).color.set(p[k]); hemi.color.set(p._sky); hemi.groundColor.set(p._ground); key.color.set(p._key); rim.color.set(p._rim); floor.material.color.set(p._shadow); floor.material.opacity = p._shade; mat('metal').metalness = .35; mat('metal').roughness = .45;  mat('eq').roughness = .5; },
      size(w, h, dpr) { if (w === W && h === H) return; W = w; H = h; r.setPixelRatio(dpr); r.setSize(w, h, false); },
      draw(m, time, turn = 0, pad = 1.1, shift = 0, keep) { cur = show(m, time, .5, 1); look(cur, turn, W / H, pad, shift, keep); gaze(); r.render(scene, cam); },
      thumb(m, time, out) { const w = out.width, h = out.height, k = r.getPixelRatio(); cur = show(m, time, .5); look(cur, 0, w / h, 1.06); gaze(); r.setScissorTest(true); r.setScissor(0, 0, w / k, h / k); r.setViewport(0, 0, w / k, h / k); r.render(scene, cam); r.setScissorTest(false); r.setViewport(0, 0, W, H);
        const g = out.getContext('2d'); g.clearRect(0, 0, w, h); g.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h); },
      canvas, scene // scene: for avatar/audit, which measures what is drawn
    });
  }
  return { create, HELLO, CHEER, pose: pose3, clip, inv }; // inv: for avatar/motion, which needs the skin bone by bone
})();
if (typeof module === 'object') module.exports = Athlete;
