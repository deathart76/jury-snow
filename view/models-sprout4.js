// Jury Snow! 새싹 진영의 유닛 모형, 넷째 파일: 새순 병정(sproutling)과 두더지 굴꾼(mole).
// view/models.js 다음에 읽는다(SnowModels.define 으로 병종을 더한다). 좌표와 규칙은 view/models-sprout.js 머리말과 같다: 앞 +x, 위 +y, 오른쪽 +z, 단위는 칸, 원점은 발밑.
// - 머리 위에는 잎·꽃을 넣지 않는다(자람 게이지가 top 높이에 돋는다). 정수리 한가운데는 비운다.
// - 눈은 공을 얹지 않고 머리 곡면을 따라가는 한 겹의 면(film)으로 한다. 옆에서 봐도 튀어나오지 않는다.
// - 땅속 상태는 화면이 값으로 넘긴다. 새순 병정은 s.seedling(0~1), 두더지 굴꾼은 s.dig(0~1). 1 이면 몸은 안 보이고 X 마디의 흙무더기만 남는다.
//   땅은 깊이를 쓰지 않아 몸을 땅 밑으로 내려도 가려지지 않는다. 그래서 몸(B 마디)을 흙무더기 안으로 줄여 넣는다. X 마디는 뿌리에 바로 붙어(xParent: null) 몸의 크기를 물려받지 않는다.
// - 작은 도구(key, span, squash, film)는 models.js·models-sprout.js 의 것과 같은 식이다. 밖으로 나와 있지 않아 여기 옮겨 적었다.
(() => {
  'use strict';
  const M = window.SnowModels, T = window.THREE;
  if (!M || !M.define || !T) return;
  const PI = Math.PI, RAD = PI / 180;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const EASE = { lin: (k) => k, out: (k) => 1 - (1 - k) ** 3, in: (k) => k * k * k, io: (k) => k * k * (3 - 2 * k), back: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2 };
  // 시간표. [[시각, 값, 이 값까지 오는 방식], ...]
  const key = (t, list) => {
    if (t <= list[0][0]) return list[0][1];
    for (let i = 1; i < list.length; i++) if (t < list[i][0]) { const p = list[i - 1], q = list[i]; return p[1] + (q[1] - p[1]) * EASE[q[2] || 'io']((t - p[0]) / (q[0] - p[0])); }
    return list[list.length - 1][1];
  };
  const span = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const squash = (o, sy) => { const w = 1 + (1 - sy) * 0.55; o.sy *= sy; o.sx *= w; o.sz *= w; };
  const size = (o, s) => { o.sx *= s; o.sy *= s; o.sz *= s; };
  const hash = (i) => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };

  // 색. 부대 색(빨강, 파랑, 보라, 주황, 하늘)과 겹치지 않게 연두, 흙빛, 잿빛 털, 옅은 살구색만 쓴다
  const LEAF = '#6ccf5a', MOSS = '#8fdc6e', DEEP = '#4fb54a', CUT = '#f0d08e', SOIL = '#8a6242', SOILDARK = '#6f4d33', CREAM = '#fff6d8';
  const FUR = '#7b6a66', MUZZLE = '#e3d3c2', PAW = '#ffd8c4', NOSE = '#ff9db0';

  // 머리 곡면을 따라가는 한 겹의 면. c 머리 가운데, r 반지름, sy 세로 비율, az·el 가운데(도), w·h 반 너비·반 높이(칸). kind 1 이면 눈(반사광을 그린다)
  const film = (k, paint, c, r, sy, az, el, w, h, kind = 0, puff = 0.004) => {
    const n = k.near ? 24 : 12, rows = 3, P = [], N = [], U = [], I = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) {
      const q = i / rows, t = j / n * PI * 2, u = Math.cos(t) * q, v = Math.sin(t) * q, e = el * RAD + v * h / r, a = az * RAD + u * w / r / Math.cos(el * RAD), d = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], up = 0.007 + puff * (1 - q * q);
      P.push(c[0] + d[0] * (r + up), c[1] + d[1] * (r * sy + up), c[2] + d[2] * (r + up)); N.push(...d); U.push(u, v, kind); if (i < rows) { const x = i * n + j, y = i * n + (j + 1) % n; I.push(x, y, x + n, y, y + n, x + n); }
    }
    const g = new T.BufferGeometry(); for (const [name, list] of [['position', P], ['normal', N], ['eye', U]]) g.setAttribute(name, new T.Float32BufferAttribute(list, 3)); g.setIndex(I); return k.add(g, paint);
  };
  // 얼굴: 눈(E 마디, 깜빡인다)과 볼. 눈의 자리(az, el)와 크기를 병종마다 준다. 끝난 뒤의 마디는 H
  const face = (k, c, r, sy, { az = 28, el = 8, w = 0.042, h = 0.056, cheek = 47, cheekEl = -10 } = {}) => {
    k.rig.E = [c[0] + r * 0.9, c[1] + Math.sin(el * RAD) * r * sy, c[2]];
    for (const s of [-1, 1]) { k.on('E'); film(k, 'ink', c, r, sy, s * az, el, w, h, 1); k.on('H'); film(k, 'cheek', c, r, sy, s * cheek, cheekEl, w * 0.9, h * 0.6, 0, 0.002); }
    return k.on('H');
  };
  // 뿔 하나(발톱, 가시): 밑이 원점, 끝이 dir 쪽
  const horn = (k, dir, len, rad) => {
    const d = new T.Vector3(...dir).normalize(), g = k.cone(rad, len, 7).translate(0, len / 2, 0);
    return g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d));
  };
  // 흙이 튄다. e 는 지난 정도(0 → 1 로 갈수록 밖으로 퍼지고 떨어진다), much 는 양(0~1)
  const clods = (fx, e, much, R, high, n = 7, seed = 0) => {
    if (much < 0.04) return;
    for (let i = 0; i < n; i++) {
      const c = i / n * PI * 2 + seed + hash(i + seed) * 0.6, far = R * (0.45 + 0.75 * e) * (0.7 + hash(i + 3 + seed) * 0.5), y = 0.06 + Math.sin(Math.min(1, e * (0.9 + hash(i + 5) * 0.4)) * PI) * high * (0.5 + hash(i + 9 + seed) * 0.7);
      fx(i % 2 ? 'rock' : 'puff', Math.cos(c) * far, y, Math.sin(c) * far, (i % 2 ? 0.045 : 0.1) * much * (0.7 + hash(i + 1) * 0.6), i % 3 ? SOIL : SOILDARK, [e * 300 + i * 50, i * 70, e * 240]);
    }
  };

  // ───────── 새순 병정: 가장 작다. 씨앗 껍질을 모자처럼 쓴 통통한 새순. 왼손에 둥근 방패, 오른손에 나뭇가지 칼 ─────────
  // 쓰러지면 흙무더기와 떡잎 한 쌍만 남는다(s.seedling 1). 흙무더기를 두른 부대 색 테로 편을 안다
  // 몸이 드러난 정도. k = seedling. 0.2 아래에서는 발돋움하듯 살짝 늘어난다(솟을 때는 쏙 내민 뒤 제자리로, 묻힐 때는 움찔한 뒤 내려간다)
  const sprUp = (k) => k < 0.2 ? 1 + 0.16 * Math.sin(k / 0.2 * PI) : 1 - EASE.io(span(k, 0.2, 0.72));
  M.define('sproutling', {
    name: '새순 병정', job: '싼 근접 떼. 쓰러져도 씨앗이 남아 다시 돋는다', line: '병정 놀이를 하는 갓 돋은 새순', look: '통통한 연두 새순, 부대 색 씨앗 껍질 모자와 둥근 방패, 나뭇가지 칼, 목 뒤의 떡잎 한 쌍', skillName: '으쌰',
    r: 0.3, top: 0.8, period: 0.34, hop: 0.07, lean: 4, dust: 0.12, xParent: null,
    rig: { H: [0, 0.3, 0], A: [0.06, 0.29, 0.2], L: [0.06, 0.29, -0.2], X: [0, 0, 0] }, dur: { attack: 0.5, skill: 0.7, die: 1.0 },
    build(k) {
      // 몸(B): 작은 아랫몸과 발 둘. 머리가 몸보다 크다
      k.on('B').add(k.ball(0.185, [1, 0.92, 1], 14), MOSS, [0, 0.2, 0]);
      for (const s of [-1, 1]) k.add(k.ball(0.075, [1.35, 0.6, 1], 8), DEEP, [0.05, 0.045, s * 0.1]);
      // 목 뒤의 떡잎 한 쌍: 뒤 옆으로 벌어져 앞에서도 머리 양옆으로 조금 보인다(정수리는 비운다)
      for (const s of [-1, 1]) k.add(k.ball(0.1, [1.5, 0.26, 0.82], 8).translate(0.13, 0, 0).rotateZ(22 * RAD).rotateY(-s * 128 * RAD), LEAF, [-0.12, 0.33, s * 0.07]);
      // 머리(H)와 얼굴
      const h = [0.02, 0.5, 0], R = 0.25, SY = 0.94;
      k.on('H').add(k.ball(R, [1, SY, 1], 16), MOSS, h);
      face(k, h, R, SY, { az: 27, el: 6, w: 0.044, h: 0.06, cheekEl: -14 });
      film(k, 'ink', h, R, SY, 0, -19, 0.03, 0.011, 0, 0.002); // 꾹 다문 작은 입
      // 씨앗 껍질 모자: 머리 위쪽을 덮는 부대 색 반구와 테. 뒤로 살짝 젖혀 써서 눈을 가리지 않는다. 꼭지는 뒤쪽에 낮게
      const cap = (g) => g.rotateZ(16 * RAD), CAP = [-0.015, 0.635, 0];
      k.add(cap(k.dome(0.212, [1, 0.8, 1], 16)), 'P', CAP).add(cap(k.flatRing(0.212, 0.03, 22)), 'P', CAP);
      k.add(cap(k.ball(0.045, [1, 0.8, 1], 7).translate(-0.12, 0.13, 0)), 'Pdark', CAP);
      // 오른손(A): 부대 색 손과 나뭇가지 칼. 칼은 손에서 앞 위로 뻗는다
      k.on('A').add(k.sweep([[0.19, 0.25, 0.25], [0.27, 0.42, 0.25], [0.35, 0.6, 0.25]], [0.032, 0.03, 0.012], { steps: 6, round: 7 }), CUT);
      k.add(k.ball(0.04, [1, 0.5, 2.2], 6), DEEP, [0.235, 0.345, 0.25], [0, 0, 25]).add(k.ball(0.075, [1, 0.95, 1], 9), 'P', [0.2, 0.28, 0.25]);
      // 왼손(L): 둥근 방패. 앞 왼쪽을 보고, 가운데에 짙은 혹
      const turn = (g) => g.rotateY(32 * RAD), S = [0.24, 0.29, -0.24], out = [Math.cos(32 * RAD), 0, -Math.sin(32 * RAD)];
      k.on('L').add(turn(k.dome(0.17, [1, 0.32, 1], 16).rotateZ(-90 * RAD)), 'P', S).add(turn(k.ring(0.17, 0.02, 22).rotateY(90 * RAD)), 'Pdark', S);
      k.add(k.ball(0.05, [1, 1, 1], 8), 'Pdark', [S[0] + out[0] * 0.045, S[1], S[2] + out[2] * 0.05]).add(k.ball(0.07, [1, 0.95, 1], 8), 'P', [0.17, 0.28, -0.22]);
      // 땅에 남는 것(X): 흙무더기, 둘레의 부대 색 테(묻힌 화분 테), 떡잎 한 쌍이 돋은 작은 싹
      k.on('X').add(k.dome(0.23, [1, 0.5, 1], 14), SOIL, [0, 0, 0]).add(k.flatRing(0.25, 0.045, 22), 'P', [0, 0.035, 0]);
      k.add(k.sweep([[0, 0.08, 0], [0.012, 0.19, 0], [0, 0.29, 0]], [0.032, 0.027, 0.022], { steps: 6, round: 7 }), MOSS);
      for (const s of [-1, 1]) k.add(k.ball(0.1, [1.5, 0.3, 0.85], 8).translate(0.12, 0, 0).rotateZ(24 * RAD).rotateY(s * 90 * RAD), LEAF, [0, 0.285, 0]);
    },
    always(p, time, s, fx) {
      if (s.clip === 'die') return; // 아주 사라질 때는 faint 가 맡는다
      const k = clamp(s.seedling || 0, 0, 1);
      if (k <= 0.001) { size(p.X, 0.001); return; }
      // 몸: 흙무더기 안으로 줄어든다. 다 묻히면 그리지 않는다
      const up = sprUp(k);
      if (up < 0.03) size(p.B, 0.001); else { p.B.sy *= up; const w = 0.55 + 0.45 * Math.min(1, up); p.B.sx *= w; p.B.sz *= w; p.B.rz = 0; p.B.rx = 0; p.B.y = 0; }
      if (k > 0.25) p.E.sy = 0.14;
      p.A.rz += 60 * Math.sin(span(k, 0, 0.45) * PI); p.L.rz += 60 * Math.sin(span(k, 0, 0.45) * PI); // 두 손을 번쩍
      // 땅에 남는 것: 몸이 들어가며 돋는다. 다 묻힌 뒤에는 숨 쉬듯 살랑인다
      const m = EASE.out(span(k, 0.08, 0.6)), sway = k > 0.99 ? Math.sin(time * 2.4) : 0;
      p.X.sx = p.X.sz = 0.4 + 0.6 * m; p.X.sy = m * (1 + sway * 0.05); p.X.rx = sway * 3;
      clods(fx, 1 - k, Math.sin(k * PI), 0.3, 0.34, 6, 2);
    },
    faint(p, t, s, fx) { // 씨앗까지 사라진다(밟히거나 탔다). 싹이면 시들어 눕고, 서 있었으면 주저앉은 뒤 흙만 남았다가 꺼진다
      const sprout = (s.seedling || 0) > 0.5, a = sprout ? 1 : EASE.io(span(t, 0.05, 0.4)), gone = EASE.in(span(t, sprout ? 0.25 : 0.55, sprout ? 0.8 : 1.0));
      const up = 1 - a; if (up < 0.03) size(p.B, 0.001); else { p.B.sy *= up; p.B.sx *= 0.6 + 0.4 * up; p.B.sz *= 0.6 + 0.4 * up; } p.E.sy = 0.14;
      p.X.sx = p.X.sz = (0.4 + 0.6 * a) * (1 - gone * 0.6); p.X.sy = a * (1 - gone); p.X.rz = sprout ? key(t, [[0, 0], [0.3, -24, 'out']]) : 0;
      if (gone >= 1) size(p.root, 0.001);
      clods(fx, span(t, 0, 0.5), 1 - span(t, 0.1, 0.5), 0.26, 0.2, 5, 4);
    },
    attack(p, t, s, fx) { // 나뭇가지 칼을 치켜들었다가 내리친다. 맞는 때는 0.2초(선딜 6스텝)
      p.A.rz += key(t, [[0, 0], [0.13, 50, 'out'], [0.2, -62, 'in'], [0.32, -50], [0.5, 0]]); p.A.y += key(t, [[0, 0], [0.13, 0.07, 'out'], [0.2, -0.02, 'in'], [0.5, 0]]); p.A.x += key(t, [[0, 0], [0.13, -0.04], [0.2, 0.1, 'in'], [0.5, 0]]);
      p.L.x += key(t, [[0, 0], [0.13, 0.03], [0.2, -0.05, 'in'], [0.5, 0]]);
      const go = key(t, [[0, 0], [0.13, -0.04, 'out'], [0.2, 0.1, 'in'], [0.34, 0.06], [0.5, 0]]); p.B.x += go; p.B.y += key(t, [[0, 0], [0.13, 0.05, 'out'], [0.2, 0, 'in']]);
      p.B.rz += key(t, [[0, 0], [0.13, 7, 'out'], [0.2, -10, 'in'], [0.5, 0]]); p.H.rz += key(t, [[0.13, 0], [0.2, -7, 'in'], [0.5, 0]]); squash(p.B, key(t, [[0, 1], [0.13, 1.05], [0.2, 0.92, 'in'], [0.5, 1]]));
      if (t > 0.19 && t < 0.38) { const k = span(t, 0.19, 0.38); for (let i = 0; i < 4; i++) fx('puff', 0.6 + k * 0.18, 0.14 + i * 0.07, 0.25 + (i - 1.5) * 0.09 * (1 + k), 0.07 * (1 - k)); }
    },
    skill(p, t, s, fx) { // 으쌰: 칼과 방패를 번쩍 들고 폴짝 뛴다(0.27초, 선딜 8스텝)
      const up = Math.sin(span(t, 0.2, 0.55) * PI); p.B.y += up * 0.2; squash(p.B, key(t, [[0, 1], [0.2, 0.84, 'out'], [0.3, 1.1], [0.55, 0.9, 'in'], [0.7, 1]]));
      const arm = key(t, [[0, 0], [0.2, -14], [0.3, 62, 'out'], [0.55, 50], [0.7, 0]]); p.A.rz += arm; p.L.rz += arm; p.H.rz += key(t, [[0.2, 0], [0.3, 10, 'out'], [0.7, 0]]);
      if (t > 0.55) { const k = span(t, 0.55, 0.7); for (const z of [-1, 1]) fx('puff', 0, 0.05, z * (0.2 + k * 0.2), 0.1 * (1 - k)); }
    },
  });

  // ───────── 두더지 굴꾼: 앞으로 길게 내민 주둥이와 분홍 코, 삽 같은 큰 앞발 둘, 챙 넓은 부대 색 안전모 ─────────
  // 땅속(s.dig 1)에서는 흙무더기와 그 위로 삐죽 나온 안전모 꼭대기만 보인다
  const moleUp = (k) => 1 - EASE.io(span(k, 0.18, 0.7));
  M.define('mole', {
    name: '두더지 굴꾼', job: '땅속으로 가서 적 곁에서 솟는다', line: '안전모를 쓴 굴 파기 선수', look: '잿빛 통통한 몸, 길게 내민 주둥이와 분홍 코, 삽 같은 큰 앞발, 챙 넓은 부대 색 안전모와 부대 색 허리띠', skillName: '솟구치기',
    r: 0.44, top: 0.95, long: 1.15, period: 0.46, hop: 0.05, lean: 4, dust: 0.25, xParent: null,
    rig: { H: [0.16, 0.5, 0], A: [0.12, 0.42, 0.3], L: [0.12, 0.42, -0.3], X: [0, 0, 0] }, dur: { attack: 0.5, skill: 0.7 },
    build(k) {
      // 몸(B): 달걀처럼 통통한 한 덩이. 허리에 넓은 부대 색 띠
      const C = [-0.06, 0.37, 0], R = 0.36, SX = 1.12, SY = 0.93;
      k.on('B').add(k.ball(R, [SX, SY, 1], 16), FUR, C);
      const band = [-0.5, -0.33, -0.16, 0.02].map((q) => [R * Math.sqrt(1 - q * q) * 1.03, q * R * SY]);
      k.add(k.lathe(band, 20).scale(SX, 1, 1), 'P', C);
      if (k.near) k.add(k.ball(0.05, [0.6, 1, 1.2], 7), 'Pdark', [C[0] + R * SX * 0.985, C[1] - 0.085, 0]);
      for (const s of [-1, 1]) k.add(k.ball(0.085, [1.5, 0.55, 1], 8), PAW, [0.08, 0.045, s * 0.2]);
      k.add(k.sweep([[-0.42, 0.26, 0], [-0.55, 0.28, 0], [-0.63, 0.36, 0]], [0.042, 0.032, 0.02], { steps: 6, round: 7 }), PAW);
      // 머리(H): 둥근 머리, 앞으로 길게 내민 옅은 주둥이, 끝의 분홍 코. 눈은 작다
      const h = [0.24, 0.62, 0], HR = 0.26, HSY = 0.95;
      k.on('H').add(k.ball(HR, [1, HSY, 1], 16), FUR, h);
      k.add(k.lathe([[0.15, 0], [0.142, 0.1], [0.11, 0.22], [0.07, 0.3], [0, 0.33]], 14).rotateZ(-97 * RAD), MUZZLE, [0.4, 0.58, 0]);
      k.add(k.ball(0.07, [1, 0.95, 1.05], 9), NOSE, [0.73, 0.545, 0]);
      face(k, h, HR, HSY, { az: 34, el: 14, w: 0.03, h: 0.04, cheek: 56, cheekEl: -8 });
      // 안전모: 부대 색 반구와 넓은 챙. 뒤로 젖혀 써서 눈이 보인다. 앞에 작은 등(정수리는 비운다)
      const hat = (g) => g.rotateZ(8 * RAD), HAT = [0.22, 0.765, 0];
      k.add(hat(k.dome(0.238, [1, 0.8, 1], 16)), 'P', HAT).add(hat(k.tube(0.282, 0.282, 0.035, 24)), 'P', HAT);
      k.add(hat(k.ball(0.058, [0.7, 1, 1], 8).translate(0.222, 0.075, 0)), CREAM, HAT);
      // 앞발(A 오른쪽, L 왼쪽): 짧은 팔 끝의 넓적한 삽 손과 발톱 넷. 손바닥이 앞 아래를 본다
      for (const [bone, s] of [['A', 1], ['L', -1]]) {
        const at = [0.47, 0.33, s * 0.44], tilt = (g) => g.rotateZ(-28 * RAD).rotateX(s * 16 * RAD).rotateY(-s * 14 * RAD);
        k.on(bone).add(k.sweep([[0.08, 0.44, s * 0.26], [0.24, 0.41, s * 0.37], [0.38, 0.37, s * 0.42]], [0.1, 0.09, 0.085], { steps: 6, round: 8 }), FUR);
        k.add(tilt(k.ball(0.165, [1.15, 0.36, 1], 12)), PAW, at);
        for (const z of [-0.105, -0.036, 0.036, 0.105]) k.add(tilt(horn(k, [1, -0.12, z * 1.6], 0.15, 0.045).translate(0.14, 0, z)), CREAM, at);
      }
      // 땅속에서 보이는 것(X): 흙무더기, 뒤의 작은 두둑, 위로 나온 안전모 꼭대기와 등
      k.on('X').add(k.dome(0.4, [1.6, 0.16, 1.18], 18), SOILDARK, [-0.12, 0, 0]).add(k.dome(0.4, [1.3, 0.52, 1], 18), SOIL, [-0.08, 0, 0]);
      k.add(k.dome(0.2, [1, 0.8, 1], 14).rotateZ(8 * RAD), 'P', [0.06, 0.15, 0]).add(k.flatRing(0.212, 0.03, 18).rotateZ(8 * RAD), 'P', [0.06, 0.155, 0]);
      k.add(k.ball(0.045, [0.7, 1, 1], 7), CREAM, [0.25, 0.245, 0]);
    },
    always(p, time, s, fx) {
      const k = clamp(s.dig || 0, 0, 1);
      if (k <= 0.001) { size(p.X, 0.001); return; }
      const going = s.clip === 'move' || s.moving, e = 1 - k, mid = Math.sin(k * PI);
      // 몸: 흙무더기 안으로 줄어든다. 솟을 때는 앞발을 번쩍 들고 무더기 위로 튀어 오른다
      const up = moleUp(k);
      if (up < 0.03) size(p.B, 0.001);
      else {
        p.B.sy *= up; const w = 0.6 + 0.4 * up; p.B.sx *= w; p.B.sz *= w; p.B.rx = 0; p.B.rz = -4 + 10 * mid; p.B.y = Math.sin(span(k, 0, 0.5) * PI) * 0.26;
        const arm = 75 * Math.sin(span(k, 0, 0.6) * PI); p.A.rz += arm; p.L.rz += arm; p.A.ry -= arm * 0.3; p.L.ry += arm * 0.3; p.H.rz += 12 * mid;
      }
      // 흙무더기: 몸이 들어가며 솟는다. 땅속을 갈 때는 들썩이고 뒤로 흙이 밀려난다
      const m = EASE.out(span(k, 0.05, 0.55)), beat = going && k > 0.9 ? Math.sin(time * 15) : 0, slow = k > 0.99 && !going ? Math.sin(time * 2.2) : 0;
      p.X.sx = p.X.sz = 0.4 + 0.5 * m; p.X.sy = 0.9 * m * (1 + beat * 0.1 + slow * 0.03); p.X.sx *= 1 - beat * 0.04; p.X.rx = beat * 3;
      if (going && k > 0.9) {
        for (let i = 0; i < 4; i++) { const q = (time * 2.1 + i / 4) % 1; fx('puff', -0.5 - q * 0.75, 0.05 + Math.sin(q * PI) * 0.1, (hash(i) - 0.5) * 0.5, 0.13 * (1 - q), SOIL); }
        for (let i = 0; i < 3; i++) { const q = (time * 2.8 + i / 3) % 1, z = (i - 1) * 0.42; fx('rock', 0.2 - q * 0.5, 0.05 + Math.sin(q * PI) * 0.22, z * (1 + q * 0.5), 0.05 * (1 - q * q), SOILDARK, [q * 400, i * 80, q * 300]); }
      }
      // 솟거나 파고드는 동안 흙이 튄다
      clods(fx, e, mid, 0.55, 0.7, 6, 1); clods(fx, e, mid * 0.8, 0.3, 1.0, 3, 6);
    },
    move(p, time, s, fx) { // 뒤뚱뒤뚱: 몸을 좌우로 흔들며 두 앞발로 번갈아 땅을 긁는다
      const w = time / 0.46, k = w - Math.floor(w), side = Math.floor(w) % 2 ? 1 : -1, up = Math.sin(k * PI);
      p.B.rx = side * up * 7; p.B.y = up * 0.045; p.B.rz = -4; squash(p.B, k < 0.15 ? 0.94 + k * 0.4 : 1); p.H.rx = -side * up * 4; p.H.ry = side * up * 6;
      p.A.rz = side * up * 26; p.L.rz = -side * up * 26; p.A.x = side * up * 0.07; p.L.x = -side * up * 0.07;
      if (k < 0.3) for (const z of [-1, 1]) fx('puff', -0.3 - k * 0.4, 0.05 + k * 0.1, z * (0.25 + k * 0.4), (0.3 - k) * 0.25);
    },
    attack(p, t, s, fx) { // 오른 앞발을 치켜들었다가 앞을 가로질러 할퀸다. 맞는 때는 0.2초(선딜 6스텝)
      p.A.rz += key(t, [[0, 0], [0.13, 46, 'out'], [0.2, -30, 'in'], [0.32, -22], [0.5, 0]]); p.A.ry += key(t, [[0, 0], [0.13, -40, 'out'], [0.2, 38, 'in'], [0.32, 30], [0.5, 0]]);
      p.A.y += key(t, [[0, 0], [0.13, 0.1, 'out'], [0.2, -0.02, 'in'], [0.5, 0]]); p.A.x += key(t, [[0, 0], [0.13, -0.06], [0.2, 0.2, 'in'], [0.34, 0.14], [0.5, 0]]);
      p.L.rz += key(t, [[0, 0], [0.13, -10], [0.2, 14, 'in'], [0.5, 0]]);
      const go = key(t, [[0, 0], [0.13, -0.05, 'out'], [0.2, 0.12, 'in'], [0.34, 0.08], [0.5, 0]]); p.B.x += go;
      p.B.rz += key(t, [[0, 0], [0.13, 8, 'out'], [0.2, -11, 'in'], [0.5, 0]]); p.B.ry += key(t, [[0, 0], [0.13, -8, 'out'], [0.2, 12, 'in'], [0.5, 0]]); p.H.rz += key(t, [[0.13, 0], [0.2, -8, 'in'], [0.5, 0]]);
      squash(p.B, key(t, [[0, 1], [0.13, 1.04], [0.2, 0.93, 'in'], [0.5, 1]]));
      if (t > 0.18 && t < 0.36) { const k = span(t, 0.18, 0.36); for (let i = 0; i < 5; i++) fx('puff', 0.92 + k * 0.15, 0.5 - i * 0.07 - k * 0.1, 0.34 - i * 0.13 - k * 0.1, 0.075 * (1 - k)); } // 비스듬히 그은 자국
    },
    skill(p, t, s, fx) { // 솟구치기: 웅크렸다가 0.2초(선딜 6스텝)에 두 앞발로 땅을 치며 튀어 오른다
      const up = Math.sin(span(t, 0.2, 0.5) * PI); p.B.y += up * 0.22; squash(p.B, key(t, [[0, 1], [0.16, 0.8, 'out'], [0.24, 1.12, 'in'], [0.5, 0.92], [0.7, 1]]));
      const arm = key(t, [[0, 0], [0.16, 70, 'out'], [0.2, -30, 'in'], [0.45, -18], [0.7, 0]]); p.A.rz += arm; p.L.rz += arm; p.H.rz += key(t, [[0, 0], [0.16, 10], [0.24, -8], [0.7, 0]]);
      if (t > 0.2 && t < 0.65) { const k = span(t, 0.2, 0.65), R = s.radius || 1; fx('zone', 0, 0, 0, R * EASE.out(k), SOIL, [0.4 * (1 - k), 0, 0.7]); clods(fx, k, 1 - k * k, R * 0.75, 0.6, 9, 3); }
    },
  });
})();
