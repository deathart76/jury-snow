// 베지의 격겜빙의: 연속기 몸짓과 맞는 쪽의 반응(docs/rts/human-names.md 12절). 그림만 있고 판정은 없다.
// models-heroes.js 다음에 읽는다. 모형은 고치지 않고 마디(B H A L FR, 온몸 root)만 움직이므로 어느 생김새에 붙여도 돈다. 앞은 +x, 오른쪽은 +z.
//   베지: crowd.add 에 clip 'raise', t = 시작부터의 초, moves: [{ m, at(스텝) }], lunge·center·head·hold(상대의 자리, 아래 combo), miss(안 붙잡힌 적: 업어치기 대신 바닥 내리치기)
//   맞는 쪽: 어느 병종이든 crowd.add 에 react: { m, dt } | { k(넘어가는 정도 0~1) } | { down(떨어진 뒤 초), lie(누워 있는 초) }, h(키)
(() => {
  'use strict';
  const M = window.SnowModels; if (!M || !M.kit || !M.UNITS.heroBeji) return;
  const T = window.THREE, SLEEVE = '#23232b', PANTS = '#f1f1f4', BOOTS = '#ffd21f';
  const { key, span, squash, size, EASE } = M.kit, PI = Math.PI, RAD = PI / 180, SPS = 30;
  // 맞는 순간(시작부터의 스텝). 엔진의 combo 사건에 moves 가 있으면 그것을 쓴다
  const MOVES = [{ m: 'kick', at: 6 }, { m: 'jab', at: 13 }, { m: 'cross', at: 18 }, { m: 'spin', at: 28 }, { m: 'dive', at: 44 }, { m: 'throw', at: 60 }, { m: 'slam', at: 70 }];
  const END = 78, ARC = 1.25, FREEZE = 0.075; // 맞는 순간 그림이 멎는 시간(초). 2~3 프레임
  const RISE_SEC = 0.22;

  // 스텝으로 적은 움직임 표를 초 t 에서 읽는다
  const at = (t, list) => key(t * SPS, list);
  // 맞는 순간마다 잠깐 멎는다
  const hold = (t, moves) => { for (const q of moves) { const h = q.at / SPS; if (q.m !== 'throw' && t >= h && t < h + FREEZE) return h; } return t; };
  const still = (o) => { o.x = o.y = o.z = o.rx = o.ry = o.rz = 0; o.sx = o.sy = o.sz = 1; };
  const BONES = ['B', 'H', 'A', 'L', 'FR', 'FL', 'W', 'S'];

  // ───────── 손발 ─────────
  // 콤보 동안 팔다리는 모형의 덩어리를 감추고 따로 그린다. 길이만 늘고 굵기는 원래대로, 어깨·엉덩이 쪽은 가늘고 손발만 크다.
  // 값은 models-heroes.js 의 arm·legs 와 RIG 를 따른다(S = 1.12): [관절, 손발 끝], 소매·바지 굵기, 손발 반지름(평소, 때릴 때)
  const U = 1.12, sc = (v) => new T.Vector3(v[0] * U, v[1] * U, v[2] * U);
  const LIMB = {};
  for (const [n, q] of [['A', 1], ['L', -1]]) LIMB[n] = { joint: sc([0, 0.55, q * 0.2]), tip: sc([0.168, 0.346, q * 0.332]), thick: 0.092, end: [0.1, 0.16] };
  for (const [n, q] of [['FR', 1], ['FL', -1]]) LIMB[n] = { joint: sc([0, 0.3, q * 0.105]), tip: sc([0.032, 0.08, q * 0.105]), thick: 0.102, end: [0.12, 0.19] };
  const ORIGIN = new T.Vector3(), E3 = new T.Euler(), Q3 = new T.Quaternion();
  const matrix = (o, c) => new T.Matrix4().compose(new T.Vector3(c.x + o.x, c.y + o.y, c.z + o.z), Q3.setFromEuler(E3.set(o.rx * RAD, o.ry * RAD, o.rz * RAD, 'YZX')), new T.Vector3(o.sx, o.sy, o.sz)).multiply(new T.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
  // 지금 자세에서 손발의 관절과 끝(모형 자리, 온몸 root 까지)
  const ends = (p, n, long) => {
    const m = matrix(p.root, ORIGIN).multiply(matrix(p.B, ORIGIN)), d = LIMB[n], o = p[n];
    const limb = matrix({ x: o.x, y: o.y, z: o.z, rx: o.rx, ry: o.ry, rz: o.rz, sx: 1, sy: 1, sz: 1 }, d.joint);
    return { joint: d.joint.clone().applyMatrix4(m), end: d.tip.clone().sub(d.joint).multiplyScalar(long).add(d.joint).applyMatrix4(limb).applyMatrix4(m) };
  };
  // 관절에서 끝까지의 가는 몸통 하나와 끝의 손발
  const drawLimb = (fx, joint, end, thick, size_, sleeve, mitt) => {
    const d = end.clone().sub(joint), l = d.length(); if (l < 0.01) return;
    const mid = joint.clone().addScaledVector(d, 0.5), rot = [0, Math.atan2(-d.z, d.x) / RAD, Math.atan2(d.y, Math.hypot(d.x, d.z)) / RAD];
    fx('ball', mid.x, mid.y, mid.z, [l * 0.56, thick, thick], sleeve, rot);
    fx('ball', end.x, end.y, end.z, size_, mitt, rot);
  };

  // 뒤돌려차기의 발이 지나간 자리: 끝이 가늘어지는 흰 호 조각 하나. ry 는 지금 몸이 돈 각도, k 는 남은 진하기
  const trail = (fx, x, ry, k) => {
    for (let i = 0; i < 9; i++) {
      const a = (ry + 180 - i * 11) * RAD, w = (1 - i / 10) * k, r = 0.74;
      fx('puff', x + Math.cos(a) * r, 0.5, -Math.sin(a) * r, [0.035 * w + 0.008, 0.035 * w, 0.13], '#ffffff', [0, a / RAD, 0]);
    }
  };

  // 몸짓. t 는 초. 마디를 p 에 적고, 손발마다 [늘인 길이, 끝을 키우는 정도]를 돌려준다
  function pose(p, t, miss) {
    const B = p.B, H = p.H, R = p.root, out = { A: [1, 0], L: [1, 0], FR: [1, 0], FL: [1, 0] };
    // 이 몸짓은 선 자세에서 새로 짠다. 평소 자세(주먹 올리기 따위)가 섞이면 팔이 위로 들린다
    for (const n of BONES) still(p[n]);
    const act = at(t, [[0, 0], [3, 1], [72, 1], [END, 0]]);
    const grow = (n, long, big) => { out[n][0] += long; out[n][1] = Math.max(out[n][1], big); };
    // 1) 앞차기: 무릎을 접었다가 윗몸을 젖히며 곧게 뻗는다
    const front = at(t, [[0, 0], [3, -0.35, 'out'], [6, 1, 'in'], [8, 1], [10, 0]]), fk = Math.max(0, front);
    p.FR.rz += at(t, [[0, 0], [3, -45, 'out'], [6, 70, 'in'], [8, 68], [10, 0]]); grow('FR', 1.5 * fk, fk);
    B.rz += 30 * front; H.rz -= 14 * fk; R.y += 0.1 * fk; p.A.rz -= 55 * fk; p.L.rz += 60 * fk;
    // 2) 왼 주먹, 3) 오른 주먹: 몸을 옆으로 틀어 때리는 쪽 어깨가 앞으로 나간다. 왼손과 오른손은 반대로 튼다
    const twist = at(t, [[8, 0], [11, 30, 'out'], [13, -62, 'in'], [15.5, -62], [18, 62, 'in'], [20, 60], [22, 0]]); B.ry += twist; H.ry -= twist * 0.6;
    const lj = at(t, [[9, 0], [11, -0.4, 'out'], [13, 1, 'in'], [14, 1], [16, 0]]), rj = at(t, [[13, 0], [15.5, -0.4, 'out'], [18, 1, 'in'], [20, 1], [22.5, 0]]), jab = Math.max(0, lj, rj);
    // 주먹: 아래로 늘어진 팔(-50도)을 가슴 높이 수평으로 들고, 몸을 튼 만큼 되돌려 곧게 앞을 본다. q 는 오른팔 1, 왼팔 -1
    for (const [n, a, q] of [['L', lj, -1], ['A', rj, 1]]) { const o = p[n], k = Math.max(0, a); o.rz += 52 * k + 30 * Math.min(0, a); o.ry += q * 27 * k - twist * k; o.x += 0.12 * a; grow(n, 0.75 * k, k); }
    if (lj > 0.2) p.A.rz += 40 * lj; if (rj > 0.2) p.L.rz -= 45 * rj;
    B.rz -= 14 * jab; H.x -= 0.14 * jab; B.x += 0.14 * jab; p.FR.rz += 22 * jab * (rj > 0 ? -1 : 1); p.FL.rz -= 22 * jab * (rj > 0 ? -1 : 1);
    // 4) 뒤돌려차기: 등을 보이며 돌고, 뒷발이 수평으로 크게 지나간다
    const turn = at(t, [[21, 0], [23, 45, 'in'], [28, 185, 'out'], [30, 205], [34, 360, 'io']]), sweep = at(t, [[22, 0], [25, 1, 'out'], [30, 1], [33, 0]]);
    B.ry += turn; p.FR.rz -= 112 * sweep; grow('FR', 2.0 * sweep, sweep); B.rz -= 18 * sweep; R.y += 0.26 * sweep; size(p.H, 1 - 0.08 * sweep); p.A.rx -= 75 * sweep; p.L.rx += 75 * sweep;
    // 5) 날아서 찍기: 상대 머리 위로 넘어가 한 다리를 곧게 들었다가, 윗몸을 숙이며 발뒤꿈치를 떨어뜨린다
    squash(B, at(t, [[32, 1], [35, 0.74, 'out'], [37, 1.12], [40, 1], [47, 1], [48, 0.78], [51, 1]]));
    R.y += at(t, [[35, 0], [39, 1.05, 'out'], [42, 1.05], [44, 0.62, 'in'], [46, 0.3, 'in'], [49, 0]]);
    const axe = at(t, [[35, 0], [39, 1, 'out'], [46, 1], [49, 0]]);
    p.FR.rz += at(t, [[35, 0], [40, 140, 'out'], [42, 156], [44, 48, 'in'], [46, 34], [49, 0]]); grow('FR', 1.1 * axe, axe); p.FL.rz -= 40 * axe;
    B.rz += at(t, [[35, 0], [40, 30], [42, 34], [44, -18, 'in'], [46, -22], [50, 0]]); H.x -= 0.12 * axe;
    const up = at(t, [[35, 0], [40, 1], [42, 1], [45, -0.2, 'in'], [49, 0]]); p.A.rz += 130 * up; p.L.rz += 130 * up; p.A.rx -= 40 * axe; p.L.rx += 40 * axe;
    if (miss) { // 6') 안 붙잡힌 적: 두 손을 치켜들었다가 바닥을 내리친다
      const lift = at(t, [[52, 0], [60, 1, 'out'], [66, 1], [70, -0.25, 'in'], [74, -0.2], [END, 0]]);
      p.A.rz += 190 * lift; p.L.rz += 190 * lift; grow('A', 0.5 * Math.abs(lift), Math.abs(lift)); grow('L', 0.5 * Math.abs(lift), Math.abs(lift));
      B.rz += at(t, [[52, 0], [62, 16], [66, 16], [70, -55, 'in'], [74, -50], [END, 0]]); R.y += at(t, [[55, 0], [63, 0.45, 'out'], [70, 0, 'in']]);
    } else {
      // 6) 업어치기: 등을 돌려 파고들어 두 손으로 잡고, 허리를 숙이며 어깨 너머로 메친다. 잡은 뒤의 손은 상대를 따라간다(combo)
      B.ry += at(t, [[50, 0], [56, 180, 'io'], [72, 180], [END, 360, 'io']]);
      const grab = at(t, [[52, 0], [57, 1, 'out'], [62, 1], [70, 0.55, 'in'], [73, 0.45], [END, 0]]);
      p.A.rz += grab * 200; p.L.rz += grab * 200; grow('A', 0.6 * grab, grab); grow('L', 0.6 * grab, grab);
      B.rz -= at(t, [[58, 0], [61, -12, 'out'], [66, 48, 'in'], [70, 84, 'in'], [73, 78], [END, 0]]);
      squash(B, at(t, [[55, 1], [59, 0.82], [65, 1.04], [70, 0.84, 'in'], [74, 0.9], [END, 1]]));
      p.FR.rz += at(t, [[56, 0], [60, 34], [72, 34], [END, 0]]); p.FL.rz -= at(t, [[56, 0], [60, 34], [72, 34], [END, 0]]);
      H.rz += at(t, [[58, 0], [66, 26], [72, 26], [END, 0]]);
    }
    // 뒷머리는 늘 등 뒤로 흘려 팔다리와 얼굴을 가리지 않는다. 숙일 때는 더 젖힌다
    size(p.S, 1 - 0.42 * sweep); p.S.rz -= 32 * act + 30 * sweep + at(t, [[58, 0], [68, 30], [73, 30], [END, 0]]); size(p.S, 1 - 0.14 * act); p.S.sz *= 1 - 0.16 * act;
    return out;
  }

  // 맞는 순간의 손발 끝. 상대까지 모자라는 거리는 손발을 더 늘이지 않고 몸을 옮겨 메운다
  const blank = () => Object.fromEntries(['root', ...BONES].map((n) => [n, { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1 }]));
  const HITS = [['kick', 6, 'FR'], ['jab', 13, 'L'], ['cross', 18, 'A'], ['spin', 28, 'FR'], ['apex', 40, 'FR'], ['dive', 44, 'FR'], ['throw', 60, 'A'], ['miss', 70, 'A', true]];
  const HIT_AT = Object.fromEntries(HITS.map(([m, step, n, miss]) => { const p = blank(), long = pose(p, step / SPS, miss)[n][0]; return [m, { tip: ends(p, n, long).end, rise: p.root.y }]; }));

  // s: lunge(상대 몸 겉까지), center(상대 한가운데까지), head(상대 머리 꼭대기 높이), hold(잡은 상대의 몸통 자리). 모두 모형 단위, 없으면 제자리에서 논다
  function combo(p, time, s, fx) {
    const t = hold(time, s.moves || MOVES), R = p.root, out = pose(p, t, s.miss);
    // 그림에서만 상대에게 다가선다. 판정의 자리는 그대로다
    if (s.lunge !== undefined) {
      const reach = (m) => Math.max(-0.2, s.lunge + 0.2 - HIT_AT[m].tip.x), head = s.head || 0.85, center = s.center || s.lunge + 0.15;
      const kx = reach('kick'), jx = reach('jab'), cx = reach('cross'), sx = reach('spin') + 0.14, ax = center + 0.22, dx = center + 0.14 - HIT_AT.dive.tip.x, gx = s.miss ? reach('miss') : s.lunge - 0.2;
      R.x += at(t, [[0, 0], [4, kx, 'out'], [8, kx], [13, jx], [14, jx], [18, cx], [21, cx], [28, sx], [31, sx], [35, sx], [40, ax], [42, ax], [44, dx], [47, dx], [56, gx], [72, gx], [END, 0]]);
      const over = Math.min(0.7, Math.max(0, head + 0.2 - HIT_AT.apex.rise)), down = head - HIT_AT.dive.tip.y;
      R.y += at(t, [[35, 0], [40, over], [42, over], [44, down, 'in'], [46, down * 0.5], [49, 0]]);
    }
    if (!fx) { for (const n in LIMB) size(p[n], 1); return; }
    const team = M.TEAMS[s.team || 0].color, w = s.miss || !s.hold ? 0 : at(t, [[54, 0], [59, 1], [69, 1], [72, 0]]);
    for (const n in LIMB) {
      const d = LIMB[n], arm = n === 'A' || n === 'L', e = ends(p, n, out[n][0]), big = out[n][1];
      if (arm && w > 0) { // 두 손이 잡은 상대를 따라간다
        const to = new T.Vector3(s.hold[0], s.hold[1], s.hold[2] + (n === 'A' ? 0.34 : -0.34)); e.end.lerp(to, w);
        const far = e.end.clone().sub(e.joint); if (far.length() > 1.25) e.end.copy(e.joint).addScaledVector(far.normalize(), 1.25);
      }
      drawLimb(fx, e.joint, e.end, d.thick, d.end[0] + (d.end[1] - d.end[0]) * big, arm ? SLEEVE : PANTS, arm ? team : BOOTS);
      size(p[n], 0.001);
    }
    if (t * SPS > 25 && t * SPS < 32) trail(fx, R.x, at(t, [[21, 0], [23, 45, 'in'], [28, 185, 'out'], [30, 205], [34, 360, 'io']]), 1 - span(t * SPS, 29, 32));
  }
  // 모형에 든 연속기 몸짓(맞는 때가 12절과 다르다)은 비교용으로 남겨 두고, 시작을 기다리는 동안은 주먹을 쥔 자세만 보인다
  const design = M.UNITS.heroBeji.skill;
  M.UNITS.heroBeji.skill = (p, t) => { const a = key(t, [[0, 0], [0.12, 1, 'out']]); p.B.rz += 10 * a; p.A.rz += 20 * a; p.FR.rz -= 14 * a; p.FL.rz += 18 * a; };
  M.UNITS.heroBeji.raise = combo;
  M.UNITS.heroBeji.dur.raise = END / SPS + 0.1;

  // ───────── 맞는 쪽 ─────────
  // 몸 가운데(높이 c)를 축으로 앞뒤로 돌린다. root 는 발밑이 축이라 자리를 되돌려 놓는다
  const tumble = (R, deg, c) => { const a = deg * RAD; R.rz += deg; R.x += c * Math.sin(a); R.y += c * (1 - Math.cos(a)); };
  function react(p, q, time) {
    const R = p.root, B = p.B, H = p.H, c = (q.h || 1.2) * 0.45, lay = c - 0.24;
    p.E.sy = 0.2; p.E.sz = 1.25;
    if (q.k !== undefined) { // 업어치기: 거꾸로 들려 포물선으로 넘어간다. 앞으로 270도 돌면 등이 바닥이다
      const k = q.k, turn = -270 * EASE.io(k); tumble(R, turn, c); R.y += Math.sin(k * PI) * ARC - lay * span(k, 0.6, 1);
      p.A.rz += 130; p.L.rz += 130; p.A.rx -= 30; p.L.rx += 30; return;
    }
    if (q.down !== undefined) { // 등으로 떨어졌다가 일어난다
      const rise = EASE.io(span(q.down, q.lie, q.lie + RISE_SEC)), a = 1 - rise;
      tumble(R, 90 * a, c); R.y -= lay * a; squash(B, key(q.down, [[0, 0.55], [0.07, 0.6], [0.16, 1.14, 'out'], [0.26, 1]]));
      p.A.rz += 40 * a; p.L.rz += 40 * a; p.A.rx -= 55 * a; p.L.rx += 55 * a; if (rise > 0.5) { p.E.sy = 1; p.E.sz = 1; }
      return;
    }
    const dt = Math.max(0, q.dt - FREEZE), a = key(q.dt, [[0, 0.3], [0.05, 1], [0.14, 0.9], [0.27, 0.25], [0.4, 0]]), shove = span(q.dt, 0, FREEZE);
    if (q.dt < FREEZE) R.z += Math.sin(time * 160) * 0.06; // 멎은 동안 몸이 떤다
    if (q.m === 'kick') { // 배를 차여 몸이 접힌다
      B.rz -= 46 * a; H.rz -= 22 * a; R.x -= 0.22 * a * shove; p.A.rz += 62 * a; p.L.rz += 62 * a; squash(B, 1 - 0.12 * a);
    } else if (q.m === 'jab' || q.m === 'cross') { // 고개와 윗몸이 좌우로 젖혀진다
      const side = q.m === 'jab' ? 1 : -1; H.rx += 48 * a * side; B.rx += 22 * a * side; H.rz += 16 * a; B.rz += 10 * a; R.ry += 24 * a * side; R.x -= 0.12 * a * shove;
    } else if (q.m === 'spin') { // 옆으로 팽이처럼 돈다
      R.ry += 360 * EASE.out(span(dt, 0, 0.3)); B.rx += 30 * a; H.rx += 20 * a; R.x -= 0.28 * a * shove; R.y += Math.sin(span(dt, 0, 0.26) * PI) * 0.22; p.A.rx -= 70 * a; p.L.rx += 70 * a;
    } else if (q.m === 'dive') { // 납작해졌다가 튀어 오른다
      const sy = key(q.dt, [[0, 0.4], [0.13, 0.46], [0.23, 1.25, 'out'], [0.33, 0.9], [0.42, 1]]); R.sy *= sy; R.sx *= 1 + (1 - sy) * 0.6; R.sz *= 1 + (1 - sy) * 0.6;
      R.y += Math.sin(span(q.dt, 0.15, 0.36) * PI) * 0.28;
    }
  }
  // 병종에 반응을 붙인다(한 번만). react 가 없는 병사는 아무것도 달라지지 않는다
  const wired = new WeakSet();
  const wire = (id) => {
    const u = M.UNITS[id]; if (!u || wired.has(u)) return; wired.add(u);
    const own = u.always;
    u.always = (p, time, s, fx) => { if (own) own(p, time, s, fx); if (s.react) react(p, s.react, time); };
  };
  Object.keys(M.UNITS).forEach(wire);
  // wire: 이름 차림새의 눈토끼 영웅(rabbitHero:…)처럼 나중에 생기는 병종에 붙인다
  window.SnowCombo = { MOVES, END, SEC: END / SPS, RISE_SEC, ARC, wire, design };
})();
