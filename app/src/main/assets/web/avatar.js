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
  const arms = { hz: 25 }, bb = { g: 'l', hz: 24 };
  const same = o => ({ a: o, a2: o }), GOB = [{ ...same(K(-90, 34)), fl: 32 }, { ...same(K(-92, 40)), fl: 22 }];
  const D3 = {
    'hip-circles': { fz: 1, hip: 1 }, 'hinge-drill': { hip: 1 }, 'reverse-lunge': { hip: 1 }, 'split-squat': { hip: 1 }, 'calf-raise': { hip: 1 }, bulgarian: { hip: 1, cross: -55 },
    'leg-swings': { k3: [{ pt: 97 }, { pt: 78 }] }, 'cat-cow': { palm: 1, hz: 17, cam: [34, 12] }, inchworm: { palm: 2 }, 'worlds-greatest': { k3: [{ yw: 0, hz: 15, a: [56, 3] }, { yw: -52, hz: 20 }], palm: 2, fz: 15 },
    'squat-reach': { fz: 14 }, squat: { fz: 15, hz: 12 }, 'hug-open': { k3: [{ az: -6 }, { az: 21 }] }, 'side-lunge': { k3: [{ az: 14 }, { az: 14 }, { az: 14 }], fo: 24 },
    'stick-pass': { g: 'l', deep: 1 }, 'stick-twist': { g: 'l', neck: 46, k3: [{ yw: 48 }, { yw: 0 }, { yw: -48 }], cam: [14, 14] }, 'stick-side': { g: 'l' }, 'stick-morning': { g: 'l', neck: 46 }, 'stick-lunge': { g: 'l', neck: 46 },
    'stick-kayak': { g: 'l', k3: [{ yw: 24, az: 27, a: [37, 92], a2: [-25, 121] }, { yw: -24, az: 27, a: [25, 121], a2: [-37, 92] }] }, 'stick-overhead': { g: 'l', fo: 26 }, 'stick-press': { g: 'l', k3: [{ az: 9 }, { az: 2 }] }, 'stick-situp': { g: 'l', hz: 27, k3: [{ pt: 180 }, { pt: 112 }] },
    'db-goblet': { hz: 4, fz: 16, g: 'u', gob: 1, k3: GOB }, 'kb-goblet': { hz: 6, fz: 16, g: 'u', gob: 1, k3: GOB }, 'db-lunge': { ...arms, g: 'n' }, 'db-step-up': { ...arms, g: 'n', cross: 34 }, 'step-up': { cross: 34 },
    'kb-sumo': { g: 'l', fo: 38, az: 11 }, 'glute-bridge': { palm: 1, hz: 25, fz: 11 }, 'single-bridge': { palm: 1, hz: 25 }, 'single-hinge': { hz: 20 },
    'db-rdl': { g: 'l', hz: 21 }, 'kb-swing': { g: 'l', hz: 4, fz: 21, ko: 14 }, 'kb-deadlift': { g: 'l', hz: 5, fz: 20, ko: 14, k3: [same(P(-72, .97)), {}] }, 'bb-rdl': { ...bb, cam: [54, 10] }, 'hip-thrust': { cross: -34, hz: 27, fl: 40, fz: 13 }, 'bb-thrust': { cam: [56, 18], cross: -34, g: 'l', hz: 27, fz: 13 },
    'push-up': { palm: 1, hz: 24, fl: 48 }, pike: { palm: 1, hz: 24, fl: 50 }, 'plank-up': { palm: 2, hz: 19 }, 'incline-push': { palm: 1, hz: 24, fl: 48, cross: 64 }, 'decline-push': { palm: 1, hz: 24, fl: 48, cross: -72 }, dips: { palm: 1, hz: 20, cross: -23 },
    'db-floor': { g: 'l', hz: 25, fl: 52 }, 'db-bench': { g: 'l', hz: 25, fl: 52 }, 'bb-bench': { ...bb, hz: 29, fl: 55, cam: [57, 20] }, 'bb-close': { g: 'l', hz: 15, fl: 14, cam: [57, 20] }, 'db-press': { g: 'l', k3: [{ hz: 29, ...same(K(-78, 88)) }, { hz: 19 }], fl: 60 }, 'bb-press': { ...bb, fl: 20, cam: [62, 8] },
    'db-triceps': { hz: 4, g: 'u' }, 'db-lateral': { g: 'b', az: 3 }, 'kb-press': { g: 'l', hz: 20 }, 'kb-halo': { g: 'u', halo: 1 },
    'superman-pull': { hz: 20, fl: 40 }, 'reverse-plank': { palm: 1, hz: 21, k3: [{ pt: 100 }, { pt: 156 }] }, 'elbow-press': { hz: 27, k3: [{ pt: 180 }, { pt: 178 }] },
    'db-row': { ...arms, g: 'n' }, 'db-one-row': { g: 'n', hz: 19, palm: 3, side: -13 }, 'db-curl': { g: 'L', hz: 22 }, 'bb-curl': { g: 'L', hz: 20, cam: [62, 8] }, 'db-revfly': { g: 'b', az: 4 }, 'db-pullover': { hz: 4, g: 'u' }, renegade: { g: 'n', hz: 21, fz: 17 }, 'kb-row': { g: 'n', hz: 19, fz: 11 },
    'kb-highpull': { g: 'l', fo: 36, az: 13 }, 'bb-row': { ...bb, cam: [54, 10] }, plank: { hz: 15 }, 'side-plank': { cam: [10, 10], roll: 1, k3: [{ h: [8, 27], t: 19 }, { h: [11, 15], t: 31 }] }, 'dead-bug': { k3: [{ pt: 180 }, { pt: 180 }, { pt: 180 }], palm: 4 }, bicycle: { hz: 17, fl: 60, k3: [{ pt: 176, yw: 26 }, { pt: 176, yw: -26 }] }, 'leg-raise': { palm: 1, hz: 14 },
    hollow: { k3: [{ pt: 176 }, { pt: 176 }] }, 'bird-dog': { palm: 1, hz: 17 }, taps: { palm: 2, hz: 19, fz: 17, k3: [{ hz: 19 }, { hz: 11 }, { hz: 11 }] }, flutter: { palm: 1, hz: 22, k3: [{ pt: 176 }, { pt: 176 }] },
    'seated-twist': { sit: 1, k3: [{ yw: -38 }, { yw: 38 }] }, 'db-twist': { sit: 1, g: 'u', k3: [{ yw: -38 }, { yw: 38 }] }, 'bench-tucks': { palm: 1, hz: 14, k3: [{ pt: 118 }, { pt: 128 }] }, 'kb-around': { g: 'l', ring: 1 }, 'kb-windmill': { k3: [{ pf: .2 }, { pf: .75 }], g: 'l', fo: 24 }, 'kb-march': { g: 'n', hz: 25 },
    jacks: { k3: [{ az: 2 }, { az: 2 }] }, climbers: { palm: 1, hz: 20 }, burpee: { palm: 2, hz: 18, fz: 12 }, skaters: { az: 10 }, 'squat-jump': { fz: 14 }, boxing: { k3: [{ hz: 9, yw: 0 }, { hz: 8, yw: 24 }, { hz: 8, yw: -30 }], fist: 1, fl: 18 },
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
  const SP = { belly: spine('pelvis', 'belly'), chest: spine('belly', 'chest'), neck: spine('chest', 'neck'), head: spine('neck', 'head') };

  function ik(S, E, a, b, pole) {
    let d = sub(E, S), n = d.length(); d.normalize(); n = Math.min(Math.max(n, Math.abs(a - b) + 1), a + b - .05);
    const x = (a * a - b * b + n * n) / (2 * n), h = Math.sqrt(Math.max(0, a * a - x * x)), p = perp(pole, d);
    return { j: add(S, d, x, p, h), e: add(S, d, n), hinge: cross(p, d).normalize() };
  }

  /* ---------- one pose in 3D ---------- */
  const dirOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
  const rCof = (f, u) => cross(f, u).normalize();
  function pose3(m0, time) {
    const m = in3(m0), q = poseAt(m, time), s = solve(q, m.v), front = m.v === 'f', o = { m, q, bones: {}, grip: {}, open: {} };
    const F = front ? V3(0, 0, 1) : V3(1, 0, 0), R = front ? V3(-1, 0, 0) : V3(0, 0, 1);
    const val = (k, d) => q[k] ?? m[k] ?? d;
    // spine
    const dirAt = a => V3(Math.cos(a * D2R), Math.sin(a * D2R), 0);
    let uP, uM, uC, fP, fM, fC, uH;
    if (front) {
      const pf = val('pf', .15), lean = a => { const c = q.ts < .97 ? q.ts : 1, v = dirAt(a).multiplyScalar(c); v.z = Math.sqrt(1 - c * c); return v.normalize(); };
      const aP = 90 + (q.t - 90) * pf, aC = q.t + (q.t - 90) * (1 - pf) * .35;
      uP = lean(aP); uC = lean(aC);
      const pitch = m.sit ? -30 : q.ts < .97 ? 0 : Math.max(0, 82 - q.h[1]) * .62; // degrees forward, more the deeper he sits
      if (pitch) { const ax = V3(1, 0, 0); uP.applyAxisAngle(ax, pitch * D2R); uC.applyAxisAngle(ax, pitch * (m.sit ? .55 : .8) * D2R); } uM = add(uP, uC, 1).normalize(); uH = dirAt(q.t + q.n); if (q.ts < .9) uH = add(uC, V3(0, 1, -.5), .9).normalize();
      fP = perp(F, uP); fC = perp(F, uC); fM = perp(F, uM);
    } else {
      const del = q.b * 3.2, aC = q.t - del, f = a => dirAt(a - 90); let aP = val('pt', q.t + del);
      for (const l of [s.l, s.l2]) { // hips fold about 100 degrees with a straight knee, 125 with a bent one; the back rounds for the rest
        const w = a => ((a + 180) % 360 + 360) % 360 - 180, th = dirOf(s.hR, l.j), knee = Math.abs(w(dirOf(l.j, l.e) - th)), max = 100 + 25 * Math.min(1, knee / 80), flex = w(th + 180 - aP); if (flex > max) aP += flex - max;
      }
      uP = dirAt(aP); uC = dirAt(aC); uM = dirAt((aP + aC) / 2); fP = f(aP); fC = f(aC); fM = f((aP + aC) / 2); uH = dirAt(aC + q.n);
    }
    const yw = val('yw', 0) * D2R; if (yw) { fC.applyAxisAngle(uC, yw); fM.applyAxisAngle(uM, yw * .5); }
    if (m.roll) for (const [f, u] of [[fP, uP], [fM, uM], [fC, uC]]) f.applyAxisAngle(u, -90 * D2R); // lying on its side, facing us
    const upright = m.roll ? 0 : Math.max(0, Math.min(1, (uC.y - .72) / .2)), life = pose3.life;
    const breath = Math.sin(life * 2.1) * .6 * upright; uC.applyAxisAngle(rCof(fC, uC), -breath * D2R); fC = perp(fC, uC);
    const hip = V3(q.h[0], q.h[1] + 1.4, front && !m.sit && q.ts >= .97 ? -Math.max(0, 82 - q.h[1]) * .5 : 0), B = o.bones, rP = cross(fP, uP), rC = cross(fC, uC);
    B.pelvis = frame(hip, uP, fP);
    const belly = add(hip, uP, SP.belly[0], fP, SP.belly[1]), chest = add(belly, uM, SP.chest[0], fM, SP.chest[1]), neck = add(chest, uC, SP.neck[0], fC, SP.neck[1]);
    B.belly = frame(belly, uM, fM); B.chest = frame(chest, uC, fC);
    const uN = add(uC, uH, .7).normalize(), fH = front ? perp(add(F, fC, .35), uH) : m.roll ? perp(fC, uH) : perp(add(fC, fC, 0), uH);
    if (!front && !m.roll && Math.abs(yw) < .01) fH.copy(V3(uH.y, -uH.x, 0));
    if (!front && upright && pose3.glance) { const g = pose3.glance * upright * (1 - Math.min(1, Math.abs(q.n) / 20)); fH.applyAxisAngle(uH, -g); }
    if (front && upright) fH.applyAxisAngle(uH, Math.sin(life * .7) * .06);
    B.neck = frame(neck, uN, perp(add(fC, fH, 1), uN)); B.head = frame(add(neck, uN, SP.head[0], perp(fH, uN), SP.head[1]), uH, fH);
    const hub = add(chest, uC, J.uparmL.y - J.chest.y, fC, J.uparmL.z - J.chest.z); o.hub = hub; o.uC = uC; o.fC = fC; o.rC = rC; o.uP = uP; o.fP = fP; o.hip = hip;

    for (const S of SIDE) {
      const right = S === 'R', sg = right ? 1 : -1, near = front ? !right : right, L = LEN[S], k = near ? 'a' : 'a2', kl = near ? 'l' : 'l2', out = R.clone().multiplyScalar(sg);
      // arm
      const lim = s[k], sh2 = near ? s.sR : s.sL, spec = q[k], sx = Math.abs(J.uparmL.x);
      let sp = add(hub, rC, sg * sx), target = null, pole = null;
      const wide = val('hz', Array.isArray(spec) ? 18 : 21), az = val('az', 5);
      const goal = () => {
        if (m.neck) return add(hub, rC, sg * m.neck, uC, 2, fC, -5);
        if (m.hip && !(front && spec.a !== undefined)) return add(hip, rP, sg * 16.5, uP, 11, fP, -3);
        if (m.ring) { const a = time / m.d * 6.283, sx2 = near ? 1 : -1, w = Math.min(1, Math.max(0, (Math.cos(a) * sx2 + .4) / .35)), e = w * w * (3 - 2 * w); o.hold ??= {}; o.hold[S] = e; return V3(mix(sx2 * 25, 31 * Math.cos(a), e), 101, mix(5, -23 * Math.sin(a) + 1, e)); }
        if (m.halo) return V3(lim.e[0], lim.e[1] - 3, -18 * Math.sin(time / m.d * 6.283) + 4);
        if (m.deep) { const ph = Math.PI * (.12 + .8 * (1 - Math.cos(6.283 * time / m.d))), y = -47 * Math.cos(ph), z = 47 * Math.sin(ph), dx = 27; return add(sp, V3(-sg, 0, 0), dx, UP, y * .88, F, z * .88); }
        const e = Array.isArray(spec) ? V3(lim.e[0], lim.e[1], 0) : V3(sp.x + lim.e[0] - sh2[0], sp.y + lim.e[1] - sh2[1], 0);
        if (front) { e.z = sp.z + az; if (m.sit) e.z = 24; } else e.z = sg * wide;
        if (m.roll) e.z = near ? 0 : 20;
        return e;
      };
      target = goal();
      const ad = sub(target, sp).normalize(), lift = Math.max(0, ad.dot(uC) + .25) * 4.2, fwd = Math.max(0, ad.dot(fC)) * 2.6;
      sp = add(sp, uC, lift, fC, fwd, rC, -sg * lift * .45); target = goal();
      // elbow side: keep the flat drawing's bend, let what is missing go outwards
      const e2 = lim.e, mx = (sh2[0] + e2[0]) / 2, my = (sh2[1] + e2[1]) / 2; let px = lim.j[0] - mx, py = lim.j[1] - my; const h2 = Math.hypot(px, py), dd = Math.min(49.9, sp.distanceTo(target)), h3 = Math.sqrt(625 - dd * dd / 4);
      const back = front ? add(fC, uC, .6).multiplyScalar(-1) : V3(-Math.sin(q.t * D2R) * .6 - .2, -.4, 0), c = h2 < .6 ? 0 : Math.min(1, h2 / h3), lat = Math.sqrt(1 - c * c);
      pole = h2 < .6 ? add(back, out, .35) : add(V3(px / h2, py / h2, 0), V3(), 0).multiplyScalar(c).addScaledVector(front ? add(out, fC, -.8) : out, lat * .9);
      const fl = val('fl', 0) * D2R; if (fl) pole = pole.normalize().multiplyScalar(Math.cos(fl)).addScaledVector(out, Math.sin(fl));
      if (m.neck) pole = add(uC, fC, -.2).multiplyScalar(-1).addScaledVector(out, .3);
      if (m.hip && !front) pole = add(fP, out, -1.1).multiplyScalar(-1);
      if (m.hip && front) pole = add(out, fC, -.35);
      const A = ik(sp, target, L.a, L.b, pole), fd = sub(A.e, A.j).normalize();
      // hand
      const palm = m.palm === 1 || m.palm === 2 || (m.palm === 3 && !near) || m.palm === 4, flat = m.palm === 2 ? Math.min(1, Math.max(0, (13 - A.e.y) / 7)) : 1;
      let hd = fd, g = null;
      if (palm && m.palm !== 4) { hd = add(fd.clone().multiplyScalar(1 - flat), V3(1, 0, 0), flat + .001).normalize(); g = out; }
      if (m.wave) { g = near ? out : null; if (!near) o.hipHand = 1; }
      const gk = near || m.palm !== 3 ? m.g : null;
      if (!g && gk === 'l') g = out; if (!g && gk === 'L') g = out.clone().negate(); if (!g && gk === 'n') g = cross(fd, R); if (!g && gk === 'b') g = F.clone().negate(); if (!g && gk === 'u') g = Math.abs(fd.y) > .85 ? cross(fd, R) : UP.clone().negate();
      if (m.bars) g = out.clone().addScaledVector(UP, -.3);
      const hingeP = perp(A.hinge, fd); let tw = 0, gref;
      if (g) { const gp = perp(g, fd); tw = Math.atan2(cross(hingeP, gp).dot(fd), hingeP.dot(gp)) - G[S].rest; tw = Math.atan2(Math.sin(tw), Math.cos(tw)); gref = g; }
      else { gref = hingeP.clone().applyAxisAngle(fd, G[S].rest); hd = fd; }
      const ch = J['clav' + S], co = add(chest, rC, -ch.x * 1, uC, ch.y - J.chest.y, fC, ch.z - J.chest.z);
      B['clav' + S] = frame(co, sub(sp, co), fC);
      B['uparm' + S] = frame(sp, sub(A.j, sp), A.hinge); B['forearm' + S] = frame(A.j, fd, hingeP.clone().applyAxisAngle(fd, tw * .5)); B['hand' + S] = frame(A.e, hd, gref);
      o.grip[S] = { p: G[S].grip.clone().applyMatrix4(inv['hand' + S]).applyMatrix4(B['hand' + S]), x: perp(gref, hd), d: fd, near, back: G[S].palm.clone().negate().transformDirection(inv['hand' + S]).transformDirection(B['hand' + S]) };
      o.open[S] = m.wave ? (near ? 1 : .5) : palm ? .4 + .6 * flat : m.fist || (m.e && (near || !['db1', 'kb', 'kba'].includes(m.e) || m.g)) || m.bars ? 0 : m.roll ? .9 : .55;
      // leg
      const ll = s[kl], lsp = q[kl], h2d = near ? s.hR : s.hL, hp = add(hip, rP, sg * Math.abs(J.thighL.x), uP, J.thighL.y - J.hip.y);
      const f = near ? q.f : q.f2, fz = val('fz', Array.isArray(lsp) ? 10.5 : 10);
      let ank = Array.isArray(lsp) ? V3(ll.e[0], ll.e[1], 0) : V3(hp.x + ll.e[0] - h2d[0], hp.y + ll.e[1] - h2d[1], 0), toe, top;
      if (front) { const fo = (m.fo ?? 16) * D2R; toe = add(F.clone().multiplyScalar(Math.cos(fo)), out, Math.sin(fo)); top = UP.clone(); ank.z = m.sit ? 46 : -1; if (m.sit) ank.x = -sg * 11; }
      else if (m.roll) { ank.z = near ? 0 : 3; toe = add(V3(0, -.15, 1), V3(1, 0, 0), .1); top = V3(1, 0, 0); ank.y += near ? 7 : -1; }
      else { const n = Math.sin(7 * D2R); toe = add(V3(Math.cos(f * D2R), Math.sin(f * D2R), 0), out, n); top = V3(-Math.sin(f * D2R), Math.cos(f * D2R), 0); ank.z = sg * fz; if (m.side && near) ank.z = 13; }
      const kx = (h2d[0] + ll.e[0]) / 2, ky = (h2d[1] + ll.e[1]) / 2, lx = ll.j[0] - kx, ly = ll.j[1] - ky, lh = Math.hypot(lx, ly);
      let lp;
      if (front) lp = m.sit ? add(UP, F, -.1) : add(F, out, .25 + Math.min(1.1, Math.abs(lx) / 14), UP, .1);
      else lp = (lh > .6 ? V3(lx / lh, ly / lh, 0) : V3(Math.cos((Math.atan2(ll.e[1] - h2d[1], ll.e[0] - h2d[0])) + Math.PI / 2), Math.sin(Math.atan2(ll.e[1] - h2d[1], ll.e[0] - h2d[0]) + Math.PI / 2), 0)).addScaledVector(out, Math.tan((m.ko ?? 7) * D2R));
      if (m.roll) lp = V3(.1, 0, 1);
      const SOLE = [[0, -5.3], [0, 13], [0, 20.5]].map(([x, z]) => V3(J['foot' + S].x + x, .1, J['foot' + S].z + z - 1.4).applyMatrix4(inv['foot' + S]));
      const held = Array.isArray(lsp) && !m.roll && !q.air?.[kl] && !m.bike, lvl = m.bench && ll.e[1] > 38 ? 36 : 0; let Lg, fm, planted = held && ll.e[1] - lvl < 14;
      for (let pass = 0; pass < 4; pass++) {
        Lg = ik(hp, ank, L.c, L.d, lp);
        const shin = sub(Lg.e, Lg.j).normalize(), fore = cross(shin, Lg.hinge).normalize(), side = cross(fore, shin), a = Math.atan2(toe.dot(fore), toe.dot(shin)) / D2R, lo = planted ? 18 : 35, hi = planted ? 122 : 110, c = Math.min(hi, Math.max(lo, a)) - a;
        if (Math.abs(c) > .5) { toe.applyAxisAngle(side, -c * D2R); top.applyAxisAngle(side, -c * D2R); } // heel lifts or toes drop: the ankle never over-bends
        fm = frame(Lg.e, toe, top); if (m.roll) break;
        const low = Math.min(...SOLE.map(v => v.clone().applyMatrix4(fm).y));
        if (low < lvl - .05 || (planted && low > lvl + .05)) ank = V3(Lg.e.x, Lg.e.y + lvl - low, Lg.e.z); else if (Math.abs(c) <= .5) break;
      }
      B['thigh' + S] = frame(hp, sub(Lg.j, hp), Lg.hinge); B['shin' + S] = frame(Lg.j, sub(Lg.e, Lg.j), Lg.hinge); fm.setPosition(Lg.e); B['foot' + S] = fm; o['ank' + S] = Lg.e;
    }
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
    const pic = (f, rep) => { const t = new T.TextureLoader().load(AV.tex[f]); t.encoding = T.sRGBEncoding; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
    const KIND = { skin: { map: pic('skin.jpg'), roughness: .66 }, face: { map: pic('face.jpg'), roughness: .62 }, eye: { map: pic('eye.jpg'), roughness: .18 }, hair: { map: pic('hair.png'), roughness: .7, alphaTest: .34, side: T.DoubleSide },
      brow: { map: pic('brow.png'), roughness: .9, transparent: true, depthWrite: false, side: T.DoubleSide }, lash: { map: pic('lash.png'), roughness: .9, transparent: true, depthWrite: false, side: T.DoubleSide },
      beard: { map: pic('strand.png', true), roughness: .85, alphaTest: .36, vertexColors: true }, short: { side: T.DoubleSide }, top: { side: T.DoubleSide } };
    const MAT = {}, mat = n => MAT[n] ??= new T.MeshStandardMaterial({ roughness: .78, metalness: 0, shadowSide: T.FrontSide, ...KIND[n] });
    const names = AV.bones, bones = names.map(() => { const b = new T.Bone(); b.matrixAutoUpdate = false; return b; }), root = new T.Group(); root.add(...bones); scene.add(root);
    const skel = new T.Skeleton(bones, names.map(n => inv[n])), faces = [];
    const geo = d => { const g = new T.BufferGeometry(), v = Float32Array.from(un(d.v, Int16Array), x => x * d.s); g.setAttribute('position', new T.BufferAttribute(v, 3)); g.setIndex(new T.BufferAttribute(un(d.i, Uint16Array), 1)); if (d.uv) g.setAttribute('uv', new T.BufferAttribute(Float32Array.from(un(d.uv, Uint16Array), x => x / 65535 * (d.us || 1)), 2)); if (d.a) g.setAttribute('color', new T.BufferAttribute(Float32Array.from(un(d.a, Uint8Array)).reduce((o, x, i) => (o.set([1, 1, 1, x / 255], i * 4), o), new Float32Array(un(d.a, Uint8Array).length * 4)), 4)); if (d.n) g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(un(d.n, Int8Array), x => x / 127), 3)); return g; };
    const head = new T.Group(), eyes = []; head.matrixAutoUpdate = false; scene.add(head);
    for (const [n, d] of Object.entries(AV.mesh)) {
      if (d.slot === 'eye') { const c = AV.eyes[n[0] === 'l' ? 0 : 1], e = new T.Group(), m = new T.Mesh(geo(d).translate(-c[0], -c[1], -c[2]), mat('eye')); e.position.set(...c); m.receiveShadow = true; e.add(m); head.add(e); eyes.push(e); continue; }
      const g = geo(d), N = g.attributes.position.count, j = new Uint16Array(N * 4), w = new Float32Array(N * 4);
      if (d.rigid) { const b = names.indexOf(d.rigid); for (let i = 0; i < N; i++) { j[i * 4] = b; w[i * 4] = 1; } if (!d.n) g.computeVertexNormals(); } else { j.set(un(d.j, Uint8Array)); const u = un(d.w, Uint8Array); for (let i = 0; i < u.length; i++) w[i] = u[i] / 255; if (!d.n) g.computeVertexNormals(); }
      g.setAttribute('skinIndex', new T.BufferAttribute(j, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(w, 4));
      if (d.oi || d.bi) { // hands open and close, eyes blink
        const M = [0, 1, 2].map(() => new Float32Array(N * 3)), put = (ix, ov, to) => ix.forEach((v, i) => { const t = to(v); for (let c = 0; c < 3; c++) t[v * 3 + c] = ov[i * 3 + c] * d.s; });
        if (d.oi) put(un(d.oi, Uint16Array), un(d.ov, Int16Array), v => M[g.attributes.position.array[v * 3] > 0 ? 0 : 1]);
        if (d.bi) put(un(d.bi, Uint16Array), un(d.bv, Int16Array), () => M[2]);
        g.morphAttributes.position = M.map(m => new T.BufferAttribute(m, 3)); g.morphTargetsRelative = true;
      }
      const me = new T.SkinnedMesh(g, mat(d.slot)); me.bind(skel, new T.Matrix4()); me.frustumCulled = false; me.castShadow = !['brow', 'lash', 'beard'].includes(d.slot); me.receiveShadow = true; if (d.oi || d.bi) { me.updateMorphTargets(); faces.push(me); } scene.add(me);
    }
    const GEO = Object.fromEntries(Object.entries(AV.gear).map(([k, d]) => [k, geo(d)]));
    const SLOT = { eq: 'eq', eqd: 'eqd', metal: 'metal', stripe: 'stripe', prop: 'prop', propd: 'propd', saddle: 'propd', bars: 'metal', screen: 'propd', wheel: 'eq', crank: 'metal', pedal: 'propd' };
    const make = name => { const g = new T.Group(); for (const k in GEO) if (k.startsWith(name + '_')) { const me = new T.Mesh(GEO[k], mat(SLOT[k.slice(name.length + 1)])); me.castShadow = me.receiveShadow = true; me.name = k; g.add(me); } g.visible = false; scene.add(g); return g; };
    const K = { dbL: make('dumbbell'), dbR: make('dumbbell'), kettlebell: make('kettlebell'), stick: make('stick'), barbell: make('barbell'), bench: make('bench'), mat: make('mat'), bike: make('bike') };
    const pedal2 = new T.Mesh(GEO.bike_pedal, mat('propd')); K.bike.add(pedal2); const part = n => K.bike.children.find(c => c.name === n);
    part('bike_wheel').position.set(48, 36, 0);

    const at = (g, p, x, y) => { g.visible = true; const X = x.clone().normalize(), Y = perp(y, X), Zz = cross(X, Y); g.matrixAutoUpdate = false; g.matrix.makeBasis(X, Y, Zz).setPosition(p); };
    const eyeTo = V3();
    function show(m0, time, glance = 0) {
      pose3.life = performance.now() / 1000; pose3.glance = glance; const o = pose3(m0, time), blinkT = (pose3.life % 3.7) / .16, blink = blinkT < 2 ? 1 - Math.abs(blinkT - 1) : 0;
      const m = o.m, gl = o.grip.L, gr = o.grip.R, front = m.v === 'f', n = gl.near ? gl : gr, mid = add(gl.p, gr.p, 1).multiplyScalar(.5), lat = front ? V3(1, 0, 0) : V3(0, 0, 1);
      names.forEach((b, i) => { bones[i].matrix.copy(o.bones[b]); bones[i].matrixWorldNeedsUpdate = true; });
      head.matrix.multiplyMatrices(o.bones.head, inv.head); head.matrixWorldNeedsUpdate = true;
      for (const f of faces) { f.morphTargetInfluences[0] = o.open.L; f.morphTargetInfluences[1] = o.open.R; f.morphTargetInfluences[2] = blink; }
      for (const k in K) K[k].visible = false;
      if (m.mat) { K.mat.visible = true; K.mat.position.y = -1.2; }
      if (m.bench) { const b = K.bench; b.visible = true; b.rotation.y = m.cross !== undefined ? Math.PI / 2 : 0; b.position.set(m.cross ?? (m.bench[0] + m.bench[1]) / 2, 0, m.side || 0); }
      if (m.bike) { const b = K.bike, u = time / m.d, w = -6.283 * u, c = part('bike_crank'), p1 = part('bike_pedal'); b.visible = true; c.position.set(10, 34, 0); c.rotation.z = w + Math.PI; part('bike_wheel').rotation.z = w * 2.5; p1.position.set(10 + 13 * Math.cos(w), 34 + 13 * Math.sin(w), 11); pedal2.position.set(10 - 13 * Math.cos(w), 34 - 13 * Math.sin(w), -11); }
      const down = V3(0, -1, 0);
      switch (m.e) {
        case 'db2': at(K.dbL, gl.p, gl.x, UP); at(K.dbR, gr.p, gr.x, UP); break;
        case 'db1': at(K.dbR, n.p, n.x, UP); break;
        case 'dbm': { const a = m.gob || m.sit ? UP.clone() : m.id === 'db-triceps' || m.id === 'db-pullover' ? add(gl.d, gr.d, 1).normalize() : UP.clone(); at(K.dbR, m.gob ? add(mid, down, 6) : add(mid, a, m.sit ? 0 : 8), a, lat); break; }
        case 'kb': { const d = m.id === 'kb-press' || m.id === 'kb-windmill' ? add(n.back, n.d, -.55).normalize() : down; at(K.kettlebell, n.p, n.x, d.clone().negate()); break; }
        case 'kba': at(K.kettlebell, mid, lat, add(gl.d, gr.d, 1).negate()); break;
        case 'kbm': at(K.kettlebell, m.ring ? add(gl.p.clone().multiplyScalar(o.hold.L / (o.hold.L + o.hold.R)), gr.p, o.hold.R / (o.hold.L + o.hold.R)) : m.gob ? add(mid, UP, 3) : mid, lat, m.halo ? down : UP); break;
        case 'stick': case 'bar': at(m.e === 'bar' ? K.barbell : K.stick, mid, sub(gr.p, gl.p), UP); break;
        case 'stickN': at(K.stick, add(o.hub, o.uC, 6, o.fC, -9.5), o.rC, o.uC); break;
        case 'barH': at(K.barbell, add(o.hip, o.fP, 13, o.uP, 3), lat, UP); break;
      }
      return m;
    }
    /* Framing: sample the whole movement once, then fit the camera to what it touches. */
    const FIT = {};
    function reach(m0) {
      if (FIT[m0.id]) return FIT[m0.id];
      const P3 = [], d = m0.d || 2.6, put = (v, r) => P3.push([v.x, v.y, v.z, r]);
      for (let i = 0; i < 12; i++) { const o = pose3(m0, d * i / 12), m = o.m; for (const k in o.bones) put(V3().setFromMatrixPosition(o.bones[k]), k === 'head' ? 15 : k[0] === 'f' && k[3] === 't' ? 13 : 8);
        for (const S of SIDE) put(o.grip[S].p, m.e === 'bar' ? 18 : m.e && m.e[0] === 'k' ? 20 : m.e && m.e[0] === 'd' ? 13 : 8);
        if (m.e === 'bar') for (const z of [66, -66]) put(add(add(o.grip.L.p, o.grip.R.p, 1).multiplyScalar(.5), sub(o.grip.R.p, o.grip.L.p).normalize(), z), 15); }
      if (m0.bench) { const c = D3[m0.id]?.cross, x = c ?? (m0.bench[0] + m0.bench[1]) / 2; for (const z of [-50, 50]) put(c === undefined ? V3(x + z, 18, 0) : V3(x, 18, z), 16); }
      if (m0.bike) for (const x of [-38, 62]) put(V3(x, 6, 0), 12);
      return FIT[m0.id] = P3;
    }
    const cr = V3(), cu = V3(), cf = V3(), look = (m, turn, aspect, pad, shift = 0) => {
      const c = m.cam || [m.v === 'f' ? 16 : 32, 9], a = (c[0] + turn) * D2R, e = c[1] * D2R;
      cf.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); cr.set(Math.cos(a), 0, -Math.sin(a)); cu.crossVectors(cf, cr);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y, z, r] of reach(m)) { const u = x * cr.x + z * cr.z, v = x * cu.x + y * cu.y + z * cu.z; x0 = Math.min(x0, u - r); x1 = Math.max(x1, u + r); y0 = Math.min(y0, v - r); y1 = Math.max(y1, v + r); }
      const span = Math.max(150, (y1 - y0) * pad, (x1 - x0) * pad / aspect), d = span / 2 / Math.tan(cam.fov / 2 * D2R), cx = (x0 + x1) / 2 - Math.min(span * aspect * shift, Math.max(0, span * aspect - (x1 - x0) * 1.15) / 2), cy = Math.min((y0 + y1) / 2, y0 + span / 2 - 4);
      cam.aspect = aspect; cam.position.copy(cf).multiplyScalar(d).addScaledVector(cr, cx).addScaledVector(cu, cy); cam.lookAt(cr.clone().multiplyScalar(cx).addScaledVector(cu, cy)); cam.updateProjectionMatrix();
      const k = a + .62; key.position.set(Math.sin(k) * 190, 300, Math.cos(k) * 190); rim.position.set(Math.sin(a + 3.6) * 200, 130, Math.cos(a + 3.6) * 200);
    };
    function gaze() { // the eyes meet the camera when they can
      head.updateMatrixWorld(true); eyeTo.copy(cam.position).applyMatrix4(new T.Matrix4().copy(head.matrix).invert()); const d = eyeTo.sub(V3(0, AV.eyes[0][1], AV.eyes[0][2])).normalize(), y = Math.atan2(d.x, d.z), x = Math.asin(d.y), k = Math.abs(y) > 1.1 ? .25 : 1;
      for (const e of eyes) e.rotation.set(-Math.max(-.22, Math.min(.22, x)) * k, Math.max(-.42, Math.min(.42, y)) * k, 0);
    }
    let cur = null, W = 0, H = 0;
    return {
      palette(p) { for (const k in p) if (k[0] !== '_') mat(k).color.set(p[k]); hemi.color.set(p._sky); hemi.groundColor.set(p._ground); key.color.set(p._key); rim.color.set(p._rim); floor.material.color.set(p._shadow); floor.material.opacity = p._shade; mat('metal').metalness = .35; mat('metal').roughness = .45;  mat('eq').roughness = .5; },
      size(w, h, dpr) { if (w === W && h === H) return; W = w; H = h; r.setPixelRatio(dpr); r.setSize(w, h, false); },
      draw(m, time, turn = 0, pad = 1.1, shift = 0) { cur = show(m, time, .5); look(cur, turn, W / H, pad, shift); gaze(); r.render(scene, cam); },
      thumb(m, time, out) { const w = out.width, h = out.height, k = r.getPixelRatio(); cur = show(m, time, .5); look(cur, 0, w / h, 1.06); gaze(); r.setScissorTest(true); r.setScissor(0, 0, w / k, h / k); r.setViewport(0, 0, w / k, h / k); r.render(scene, cam); r.setScissorTest(false); r.setViewport(0, 0, W, H);
        const g = out.getContext('2d'); g.clearRect(0, 0, w, h); g.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h); },
      canvas
    };
  }
  return { create, HELLO, CHEER, pose: pose3 };
})();
