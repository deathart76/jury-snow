// Jury Snow! 불꽃 진영의 유닛 모형 넷째 파일. view/models-fire.js(와 models-fire2.js) 다음에 읽는다(SnowModels.define 으로 병종을 더한다).
// - 기준은 models-fire.js 머리말과 같다: 앞 +x, 위 +y, 오른쪽 +z, 단위는 칸, 원점은 발밑.
// - 불의 색은 흰 노랑(FIRE)과 속불(CORE) 둘뿐이다. 주황·빨강은 부대의 색이라 고정색으로 쓰지 않는다.
// - 눈은 공을 얹지 않고 얼굴 곡면을 따라가는 한 겹의 면(film)이다. 옆에서 봐도 머리 윤곽 밖으로 튀어나오지 않는다.
// - 동작 도구(key, span, squash, size, puffs, mask, dish, film, head)는 models-fire.js·models-fire2.js 안의 것과 같은 식이다. 밖으로 나와 있지 않아 여기 다시 두었다.
// - 맞는 때(초)는 core/units-fire.js 의 선딜(스텝/30)이다. 병종 머리 주석에 적었고, view/battle-info.js 의 HIT 에 같은 값을 넣는다.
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
  const hash = (n) => { const s = Math.sin(n * 91.7 + 3.1) * 9973.3; return s - Math.floor(s); };
  const puffs = (fx, t, a, b, x, y, z, n, spread, r, hex) => { if (t < a || t > b) return; const k = span(t, a, b), e = EASE.out(k); for (let i = 0; i < n; i++) { const c = i / n * PI * 2 + i; fx('puff', x + Math.cos(c) * spread * e, y + (0.5 + 0.5 * Math.sin(i * 2.1)) * k * spread - k * k * 0.1, z + Math.sin(c) * spread * e, r * (1 - k), hex); } };

  // 불꽃 진영의 색. 주황·빨강은 쓰지 않는다
  const FK = window.SnowFireKit; // 공통 틀(models-fire-kit.js)
  const CHAR = '#3a3340', CREAM = '#f3e6c8', CUT = '#e8cf98', FIRE = '#ffe27a', CORE = '#fffbe6', ASH = '#b9b2bd', SACK = '#cdbf9f', SOOT = '#5b5262';
  // 얼굴판: 머리 앞쪽 굴곡을 따르는 얕은 구면 조각(어두운 머리 위에서 눈이 보이게)
  const mask = (k, c, r, paint, sy = 1, wide = 1.6, tall = 0.9, pad = 1.012) => { k.on('H'); return k.add(new T.SphereGeometry(r * pad, 18, 10, PI - wide / 2, wide, PI / 2 - 0.09 - tall / 2, tall).scale(1, sy, 1), paint, c); };
  // 곡면을 따라가는 한 겹의 면. az·el 가운데(도), w·h 반 너비·반 높이(칸). kind 1 이면 셰이더가 까만 눈과 반사광을 그린다
  const film = (k, paint, c, r, sy, az, el, w, h, kind = 0, puff = 0.004) => {
    const n = k.near ? 24 : 12, rows = 3, P = [], N = [], U = [], I = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) {
      const q = i / rows, t = j / n * PI * 2, u = Math.cos(t) * q, v = Math.sin(t) * q, e = el * RAD + v * h / r, a = az * RAD + u * w / r / Math.cos(el * RAD), d = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], up = 0.007 + puff * (1 - q * q);
      P.push(c[0] + d[0] * (r + up), c[1] + d[1] * (r * sy + up), c[2] + d[2] * (r + up)); N.push(...d); U.push(u, v, kind); if (i < rows) { const x = i * n + j, y = i * n + (j + 1) % n; I.push(x, y, x + n, y, y + n, x + n); }
    }
    const g = new T.BufferGeometry(); for (const [name, list] of [['position', P], ['normal', N], ['eye', U]]) g.setAttribute(name, new T.Float32BufferAttribute(list, 3)); g.setIndex(I); return k.add(g, paint);
  };
  // 머리 하나: 둥근 머리, 얼굴판, 곡면을 따르는 눈과 볼. 눈 마디(E)의 자리도 정한다. 끝나면 마디는 H
  const head = (k, c, r, { sy = 0.96, skin = CHAR, plate = CREAM, eye = 1, wide = 1.6, tall = 0.9, gap = 27, el = 3, cheek = true } = {}) => {
    k.on('H').add(k.ball(r, [1, sy, 1], 16), skin, c); if (plate) mask(k, c, r, plate, sy, wide, tall);
    k.rig.E = [c[0] + r * 0.9, c[1] + 0.02, c[2]]; const R = r * 1.014;
    for (const s of [-1, 1]) { k.on('E'); film(k, 'ink', c, R, sy, s * gap, el, 0.175 * r * eye, 0.23 * r * eye, 1); k.on('H'); if (cheek) film(k, 'cheek', c, R, sy, s * (gap + 20), el - 17, 0.16 * r, 0.11 * r, 0, 0.002); }
    return k.on('H');
  };
  // 받침 접시(어두운 접시). 불꽃 진영의 발밑
  const dish = (k, R) => k.on('B').add(k.lathe([[0, 0], [R * 0.72, 0], [R * 0.95, 0.06], [R, 0.1], [R * 0.86, 0.09], [0, 0.07]], 22), CHAR);
  // 불꽃 혀: 밑동 at 에서 자라는 물방울. rz 만큼 뒤로 눕고 ry 만큼 옆으로 벌어진다. 아래는 속불(CORE), 위는 흰 노랑(FIRE). flat 은 [앞뒤, 좌우] 납작함, split 은 속불이 차지하는 높이의 몫. 테두리는 없다
  const tongue = (k, at, r, h, rz = 0, ry = 0, flat = [1, 1], n = 8, split = 0.4) => {
    const m = 1 - split, lo = k.lathe([[0, -h * 0.04], [r * 0.72, h * 0.05], [r, h * 0.25], [r * 0.9, h * split]], n), hi = k.lathe([[r * 0.9, h * split], [r * 0.6, h * (split + m * 0.42)], [r * 0.22, h * (split + m * 0.8)], [0, h]], n);
    for (const [g, paint] of [[lo, CORE + '!'], [hi, FIRE + '!']]) k.add(g.scale(flat[0], 1, flat[1]).rotateZ(rz * RAD).rotateY(ry * RAD), paint, at);
    return k;
  };

  // ───────── 숯검댕이: 제 몸보다 큰 재 자루를 등에 늘어뜨려 멘 굴뚝 청소부. 챙이 긴 납작 모자(부대 색)와 자루 위쪽의 넓은 부대 색 덧천 ─────────
  // 맞는 때(core/units-fire.js): 평타(재 뭉치 던지기) 0.167초(선딜 5스텝), 끝 0.367초(후딜 6스텝). 재 뿌리기(sootCloud) 0.467초(선딜 14스텝), 끝 0.733초(후딜 8스텝)
  const SWEEP = { c: [0.1, 0.86, 0], r: 0.24, sack: [-0.4, 0.08, 0], tilt: -15, neck: [-0.14, 0.78, 0], hand: [0.31, 0.42, 0.36] };
  M.define('sootThrower', {
    name: '숯검댕이', job: '재를 던져 맞은 적이 치유를 못 받게 한다', line: '재 자루를 멘 굴뚝 청소부', look: '작은 숯 몸, 등 뒤로 낮게 늘어진 제 몸보다 큰 삼베 재 자루와 자루 위쪽의 넓은 부대 색 덧천, 챙이 긴 납작한 부대 색 모자, 검댕 묻은 얼굴, 손에 든 재 뭉치', skillName: '재 뿌리기',
    r: 0.4, top: 1.26, flameAt: [0.08, 1.2, 0], period: 0.4, hop: 0.08, lean: 6, dust: 0.18, xParent: 'A',
    rig: { H: [0.08, 0.72, 0], A: [0.1, 0.5, 0.3], L: [0.1, 0.48, -0.3], X: [SWEEP.hand[0] + 0.03, SWEEP.hand[1] + 0.1, SWEEP.hand[2]], S: SWEEP.neck }, extra: { S: 'B' }, dur: { attack: 0.367, skill: 0.733 },
    build(k) {
      const { c, r } = SWEEP;
      dish(k, 0.4).add(k.ball(0.25, [1, 1.1, 1], 12), CHAR, [0.06, 0.4, 0]);
      for (const [a, y, b] of [[-38, 0.36, 12], [30, 0.44, -18], [115, 0.34, 20]]) k.add(k.box(0.03, 0.12, 0.04, 0.012), FK.WICK, [0.06 + Math.cos(a * RAD) * 0.243, y, Math.sin(a * RAD) * 0.243], [0, -a, b]); // 검은 몸의 갈라진 틈으로 불빛이 샌다
      // 재 자루(S 마디, 목 매듭이 축): 아래가 불룩한 삼베 자루가 등 뒤로 낮게 늘어진다. 위쪽 절반은 부대 색 덧천(위에서 넓게 보인다), 목은 끈으로 묶고 주둥이가 벌어진다
      const sack = (pts, paint, n = 16) => k.add(k.lathe(pts, n).scale(1, 1, 1.08).rotateZ(SWEEP.tilt * RAD), paint, SWEEP.sack);
      k.on('S'); sack([[0, 0], [0.2, 0.015], [0.31, 0.12], [0.35, 0.28], [0.3, 0.46], [0.17, 0.6], [0.1, 0.68], [0, 0.69]], SACK);
      sack([[0.352, 0.3], [0.31, 0.46], [0.18, 0.605], [0.11, 0.66], [0.1, 0.665]], 'P'); sack([[0.1, 0.65], [0.115, 0.665], [0.115, 0.71], [0.1, 0.725], [0, 0.73]], CUT, 12); sack([[0.07, 0.72], [0.15, 0.8], [0.16, 0.83], [0.1, 0.8], [0, 0.78]], SACK, 12);
      if (k.near) for (const [a, y, R, s] of [[70, 0.17, 0.318, 1], [-110, 0.2, 0.328, 0.8], [175, 0.14, 0.297, 0.9]]) { const q = a * RAD; k.add(k.ball(0.07 * s, [0.3, 1, 1], 7).translate(R, y, 0).rotateY(-q).scale(1, 1, 1.08).rotateZ(SWEEP.tilt * RAD), SOOT + '!', SWEEP.sack); } // 자루의 검댕 얼룩
      // 머리: 숯 머리와 얼굴판, 곡면을 따르는 눈. 얼굴판에 검댕 얼룩 셋
      head(k, c, r, { gap: 28 });
      for (const [az, el, w, h] of [[-9, -13, 0.05, 0.032], [41, 17, 0.036, 0.03], [8, 21, 0.03, 0.02]]) film(k, SOOT + '!', c, r * 1.014, 0.96, az, el, w, h, 0, 0.001);
      // 납작 모자: 머리보다 넓은 낮은 원반이 앞으로 기울고, 긴 챙이 앞으로 나온다. 꼭지 단추 하나
      const cap = [c[0] - 0.03, c[1] + 0.175, 0], tilt = -5;
      k.add(k.lathe([[0, -0.02], [0.2, -0.02], [0.31, -0.005], [0.335, 0.03], [0.3, 0.075], [0.17, 0.115], [0, 0.12]], 22).scale(1.06, 1, 1).rotateZ(tilt * RAD), 'P', cap);
      k.add(k.ball(0.17, [1.2, 0.16, 1.2], 12).rotateZ((tilt - 4) * RAD), 'P', [cap[0] + 0.31, cap[1] - 0.02, 0]).add(k.ball(0.045, [1, 0.6, 1], 8), 'Pdark', [cap[0] + 0.02, cap[1] + 0.125, 0]);
      // 오른팔은 재 뭉치(X)를 받쳐 들고, 왼손은 옆
      k.on('A').add(k.sweep([[0.1, 0.52, 0.24], [0.2, 0.44, 0.34], [0.3, 0.42, 0.36]], [0.065, 0.058, 0.055], { steps: 6, round: 8 }), CHAR).mitt(SWEEP.hand, 1, [0, 0, 30], 0.85);
      k.on('X').add(k.facet(k.ball(0.105, [1.1, 0.9, 1], 7)), ASH, [SWEEP.hand[0] + 0.03, SWEEP.hand[1] + 0.13, SWEEP.hand[2]]); if (k.near) k.add(k.ball(0.04, [1, 0.7, 1], 6), SOOT, [SWEEP.hand[0] + 0.07, SWEEP.hand[1] + 0.2, SWEEP.hand[2] - 0.03]);
      k.on('L').mitt([0.14, 0.44, -0.34], -1, [0, 0, 20], 0.85);
    },
    always(p, time, s, fx) { // 손에 든 재 뭉치의 불씨와, 자루 주둥이에서 새는 옅은 연기
      const rig = M.UNITS.sootThrower.rig; FK.smoke(fx, FK.carry(p, rig, [], [-0.2, 0.9, 0]), time, s, { r: 0.13, rise: 0.55, hex: ['#5f5a69', '#8a8594'] });
      if (s.clip !== 'die' && p.X.sx > 0.5) FK.lick(fx, FK.carry(p, rig, ['X', 'A'], [SWEEP.hand[0] + 0.03, SWEEP.hand[1] + 0.17, SWEEP.hand[2]]), 0.16, 0.22, time, s.seed || 0, { sheets: 1 });
      const fast = s.clip === 'move' || s.moving; p.S.rz += Math.sin(time * (fast ? 15.7 : 2.2)) * (fast ? 5 : 1.5); }, // 자루는 걸음마다 덜렁인다
    attack(p, t, s, fx) { // 재 뭉치를 밑에서 위로 던진다: 뒤 아래로 뺐다가 앞 위로 퍼 올린다. 놓는 때는 0.167초(선딜 5스텝), 끝은 0.367초(후딜 6스텝)
      p.A.rz += key(t, [[0, 0], [0.09, -48, 'out'], [0.167, 66, 'in'], [0.25, 78], [0.367, 0]]); p.A.x += key(t, [[0, 0], [0.09, -0.14, 'out'], [0.167, 0.12, 'in'], [0.367, 0]]); p.A.y += key(t, [[0, 0], [0.09, -0.08], [0.167, 0.12, 'in'], [0.25, 0.16], [0.367, 0]]);
      size(p.X, key(t, [[0.16, 1], [0.167, 0.001], [0.27, 0.001], [0.36, 1, 'back']]));
      p.B.rz += key(t, [[0, 0], [0.09, -8, 'out'], [0.167, 9, 'in'], [0.367, 0]]); squash(p.B, key(t, [[0, 1], [0.09, 0.92, 'out'], [0.167, 1.06, 'in'], [0.367, 1]])); p.H.rz += key(t, [[0.09, 0], [0.2, 10], [0.367, 0]]); p.L.x += key(t, [[0, 0], [0.09, 0.08], [0.167, -0.08], [0.367, 0]]);
      puffs(fx, t, 0.167, 0.33, 0.5, 0.95, 0.34, 4, 0.16, 0.07, ASH);
    },
    skill(p, t, s, fx) { // 재 뿌리기: 등의 자루를 오른쪽 어깨로 끌어 올렸다가(0.4초) 주둥이를 앞으로 내지르며 재 덩이를 날린다. 놓는 때는 0.467초(선딜 14스텝), 끝은 0.733초(후딜 8스텝). 날아가는 재와 떨어진 자리의 재 구름은 게임이 그린다
      const over = key(t, [[0, 0], [0.14, 0.05, 'out'], [0.4, 1], [0.6, 1], [0.733, 0]]), jab = key(t, [[0.4, 0], [0.467, 1, 'in'], [0.56, 0.5, 'out'], [0.733, 0]]), tip = key(t, [[0.4, 0], [0.467, 0.35, 'in'], [0.55, 1, 'out'], [0.62, 0.8], [0.733, 0]]); // 어깨에 올린 정도, 내지름, 자루 밑이 들린 정도
      p.S.rz += over * -78 - tip * 34 + key(t, [[0, 0], [0.14, 14, 'out'], [0.3, 0]]); p.S.x += over * 0.5 + jab * 0.16; p.S.z += EASE.out(over) * 0.62; p.S.y += over * 0.07 + Math.sin(over * PI) * 0.12;
      p.A.rz += over * 70; p.A.x += over * 0.22 + jab * 0.14; p.A.y += over * 0.14; p.A.z += over * 0.24; p.L.rz += over * 45; p.L.x += over * 0.16 + jab * 0.1; p.L.y += over * 0.26; p.L.z += over * 0.5; size(p.X, key(t, [[0.04, 1], [0.1, 0.001], [0.62, 0.001], [0.72, 1, 'back']]));
      p.B.rz += key(t, [[0, 0], [0.14, 8, 'out'], [0.4, 5], [0.467, -13, 'in'], [0.58, -8], [0.733, 0]]); p.B.ry += key(t, [[0, 0], [0.4, -12], [0.467, 8, 'in'], [0.733, 0]]); squash(p.B, key(t, [[0, 1], [0.14, 0.9, 'out'], [0.4, 1.04], [0.467, 0.93, 'in'], [0.733, 1]])); p.H.rz += key(t, [[0.3, 0], [0.467, 8], [0.733, 0]]);
      if (t > 0.467 && t < 0.72) { const k = span(t, 0.467, 0.72), e = EASE.out(k); for (let i = 0; i < 8; i++) { const h = 0.5 + 0.5 * hash(i + 3); fx('puff', 0.7 + e * (0.3 + 0.6 * h), 0.82 + e * 0.42 * h - k * k * 0.28, 0.62 * (1 - e * 0.55) + (hash(i + 9) - 0.5) * 0.5 * e, (0.08 + 0.09 * k) * (1 - k * k * 0.8), i % 3 ? ASH : SOOT); } } // 주둥이에서 앞 위로 터져 나오는 재(몸 앞 한 칸 반 안)
    },
    fall(p, t) { const e = EASE.in(span(t, 0.05, 0.45)); p.S.rz = 38 * e; p.S.y = -0.05 * e; p.S.x = -0.12 * e; size(p.X, Math.max(0.001, 1 - span(t, 0.1, 0.3))); }, // 자루가 뒤로 풀썩 눕는다
  });

  // ───────── 불여우 영웅: 불로 된 여우. 두 발로 선 통통한 불빛 몸, 큰 머리와 아주 크고 뾰족한 세모 귀, 가늘고 짧은 주둥이와 넓게 퍼진 흰 볼털, 부채처럼 펼친 굵은 꼬리 둘(끝은 반투명 불꽃) ─────────
  // 색: 몸·머리·꼬리는 불의 흰 노랑(FIRE), 볼털·주둥이·배·귀 속·꼬리 끝은 속불(CORE). 숯색은 귀 끝·발끝·코뿐이다. 꼬리 끝의 불은 모형이 아니라 반투명 불꽃 효과(fx 'flame' 세 겹과 'flameCore')다.
  // 부대 색은 불을 덮지 않는 넓은 면: 목도리와 가슴의 세모 수건, 뒤로 날리는 목도리 끝 둘, 꼬리마다 가운데를 두른 넓은 띠. 위에서 보면 꼬리 둘의 띠와 목도리 끝이 보인다.
  // 여우로 읽히는 표지(강아지와 가르는 것): 끝만 짙은 큰 세모 귀, 좁은 이마와 옆으로 뻗은 볼털, 가늘고 뾰족한 주둥이, 치켜 올라간 눈꼬리, 몸통만큼 굵고 끝이 밝은 꼬리, 짙은 발끝.
  // 같은 진영의 불여우 기수(foxRider: 네 발로 달리는 여우와 숯 기수)와 다르게, 두 발로 서고 굵은 꼬리가 둘이다.
  // 머리 꼭대기(두 귀 사이)는 불길 게이지 자리다(flameAt). 귀는 옆으로 벌어져 서고 끝이 숯색이라 게이지의 불과 갈린다. 꼬리는 가운데를 비우고 양옆으로 벌어진 둘이다: 가운데로 뻗은 꼬리는 카메라를 마주 볼 때 머리 위로 솟아 게이지의 불과 겹쳐 보였다.
  // 마디: 귀 FR·FL(머리에), 발 KR·KL, 꼬리 S(오른쪽)·N(왼쪽), 목도리 끝 X. J·KR2·KL2 는 꼬리 불꽃의 크기만 나르는 빈 마디다(조각이 없다. flare 가 키우고 beast 가 읽어 불꽃을 그린다).
  // 화면이 넘겨 줄 값(둘 다 0~1, 없으면 0): s.blaze = 불타오르는 중(꼬리가 활짝 펴지고 꼬리 불꽃이 1.6배, 불티가 오른다), s.ember = 식는 중(꼬리와 귀가 처지고 불꽃이 작은 불씨로 줄어든다).
  // 맞는 때(core/units-fire.js): 평타(휩쓸기 sweep) 0.267초(선딜 8스텝), 끝 0.533초(후딜 8스텝). 불타오르기(blaze) 0.133초(선딜 4스텝)에 불이 붙는다. patch 는 눈토끼의 눈 뭉쳐 붙이기와 같은 약속(멈춰 서서 제 몸을 고치는 동안 되풀이)의 불씨 살리기다
  const U = 0.845, up = (v) => v.map((a) => a * U); // 모형 전체의 배율(눈토끼 영웅과 크기를 맞춘다)
  const GLOW = '#ffcf33', EMBER = '#ff5224', SHEETS = [[1.12, 1], [0.9, 0.84], [0.68, 0.68]]; // 반투명 불꽃의 색과 세 겹(view/battle-tribe.js 의 flame 과 같다)
  // 마디 자세 o(축 c)를 점 v 에 적용한 자리(models.js 의 carry 와 같다. 밖으로 나와 있지 않아 다시 둔다)
  const carry = (o, c, v) => {
    let x = (v[0] - c[0]) * o.sx, y = (v[1] - c[1]) * o.sy, z = (v[2] - c[2]) * o.sz, a = o.rx * RAD, u, C = Math.cos(a), S = Math.sin(a);
    u = y * C - z * S; z = y * S + z * C; y = u; a = o.rz * RAD; C = Math.cos(a); S = Math.sin(a); u = x * C - y * S; y = x * S + y * C; x = u; a = o.ry * RAD; C = Math.cos(a); S = Math.sin(a); u = x * C + z * S; z = -x * S + z * C; x = u;
    return [x + c[0] + o.x, y + c[1] + o.y, z + c[2] + o.z];
  };
  const FOX = { c: [0.05, 0.76, 0], r: 0.32, sy: 0.88, body: [0, 0.28, 0], root: [-0.17, 0.3, 0] };
  FOX.ear = [FOX.c[0] - 0.05, FOX.c[1] + 0.16, 0.205];
  // 꼬리: [꼬리 마디, 불꽃 크기 마디, 옆으로 벌어진 각(도), 밑동의 z, 옆에서 본 곡선(뒤 -x, 위 +y), 굵기, 불꽃 높이]
  const TAILS = [
    ['S', 'KR2', 44, 0.07, [[0, 0], [-0.17, 0.05], [-0.37, 0.18], [-0.53, 0.37], [-0.6, 0.55]], [0.07, 0.15, 0.2, 0.175, 0.105], 0.34],
    ['N', 'KL2', -44, -0.07, [[0, 0], [-0.17, 0.05], [-0.37, 0.18], [-0.53, 0.37], [-0.6, 0.55]], [0.07, 0.15, 0.2, 0.175, 0.105], 0.34],
  ].map(([bone, tip, yaw, z, pts, rads, fh]) => {
    const a = yaw * RAD, base = [FOX.root[0], FOX.root[1], z], path = pts.map(([x, y]) => [base[0] + x * Math.cos(a), base[1] + y, base[2] - x * Math.sin(a)]), n = pts.length;
    return { bone, tip, base: up(base), path, rads, end: up(path[n - 1]), prev: up(path[n - 2]), fh: fh * U };
  });
  const TIPS = TAILS.map((q) => q.tip);
  const foxEars = (p, out, back = 0) => { p.FR.rx += out; p.FL.rx -= out; p.FR.rz += back; p.FL.rz += back; }; // out 이 +면 옆으로 눕고, back 이 +면 뒤로 눕는다
  const fan = (p, wide, droop = 0) => { p.S.ry += wide; p.N.ry -= wide; p.S.rx += droop; p.N.rx -= droop; p.S.rz += droop * 0.5; p.N.rz += droop * 0.5; }; // wide 가 +면 꼬리가 더 벌어지고, droop 이 +면 처진다(-면 선다)
  const flare = (p, g) => { for (const b of TIPS) size(p[b], g); };
  const FOXHERO = {
    name: '불여우 영웅', job: '내달리며 지나간 길에 불 자국을 남긴다', line: '불길을 끌고 내달리는 불여우', look: '불로 된 흰 노랑 여우, 끝만 숯색인 크고 뾰족한 세모 귀, 가늘고 짧은 주둥이와 옆으로 퍼진 흰 볼털, 부채처럼 펼친 굵은 꼬리 둘과 꼬리 끝의 불꽃, 부대 색 목도리와 꼬리 띠', skillName: '불타오르기',
    r: 0.42, top: 1.36 * U, flameAt: up([FOX.c[0] + 0.03, FOX.c[1] + FOX.r * FOX.sy - 0.03, 0]), long: 1.25, cx: -0.1, period: 0.28, feet: true, xParent: 'B',
    rig: { H: up([0.02, 0.5, 0]), E: up([FOX.c[0] + FOX.r * 0.9, FOX.c[1] + 0.02, 0]), A: up([0.02, 0.44, 0.18]), L: up([0.02, 0.44, -0.18]), X: up([-0.16, 0.52, 0]), T: up([0, 1, 0]), FR: up(FOX.ear), FL: up([FOX.ear[0], FOX.ear[1], -FOX.ear[2]]), KR: up([0, 0.1, 0.13]), KL: up([0, 0.1, -0.13]), ...Object.fromEntries(TAILS.map((q) => [q.bone, q.base])) },
    extra: { FR: 'H', FL: 'H', KR: 'B', KL: 'B', S: 'B', N: 'B' }, dur: { attack: 0.533, skill: 0.6, patch: 99, find: 1.5, appear: 1.0, win: 1.2, die: 1.7 }, loop: { win: [0, 1.2] },
    build(k) {
      const { c, r, sy, body } = FOX, R = r * 1.014; k.at([0, 0, 0], U);
      // 몸: 통통한 불빛 몸과 속불 배. 발끝은 숯색, 팔은 가늘고 앞발 끝도 숯색
      k.on('B').add(k.ball(0.23, [1, 1.08, 1], 14), FIRE, body).add(k.ball(0.18, [0.7, 1, 0.92], 10), CORE + '!', [0.085, 0.26, 0]);
      for (const [b, z] of [['KR', 1], ['KL', -1]]) k.on(b).add(k.ball(0.09, [1.6, 0.62, 0.9], 9), CHAR, [0.08, 0.055, z * 0.13]);
      for (const [b, z] of [['A', 1], ['L', -1]]) k.on(b).add(k.sweep([[0.02, 0.44, z * 0.17], [0.12, 0.37, z * 0.25], [0.19, 0.31, z * 0.24]], [0.052, 0.05, 0.046], { steps: 6, round: 8 }), FIRE).add(k.ball(0.062, [1.15, 0.9, 0.9], 8), CHAR, [0.215, 0.292, z * 0.235]);
      // 목도리(부대 색): 목을 두른 넓은 띠, 가슴의 세모 수건, 뒤로 날리는 끝 둘(X 마디)
      k.on('B').add(k.flatRing(0.2, 0.075, 18), 'P', [0.02, 0.51, 0], [0, 0, -8]).add(k.lathe([[0, -0.23], [0.1, -0.1], [0.17, 0], [0.1, 0.03], [0, 0.03]], 10).scale(0.42, 1, 1), 'P', [0.2, 0.49, 0], [0, 0, 12]);
      k.on('X'); for (const z of [-1, 1]) k.add(k.sweep([[-0.15, 0.53, z * 0.05], [-0.3, 0.56, z * 0.12], [-0.46, 0.5, z * 0.17]], [0.028, 0.034, 0.03], { steps: 6, round: 8, wide: 2.6 }), 'P');
      // 꼬리 둘: 밑동은 가늘고 가운데가 몸통만큼 굵은 불빛 꼬리, 가운데를 두른 넓은 부대 색 띠와 바로 이어지는 밝은 속불 끝(띠가 흰 끝에 맞닿아 노란 부대 색도 보인다). 끝의 불꽃은 beast 가 효과로 그린다
      for (const q of TAILS) {
        const curve = new T.CatmullRomCurve3(q.path.map((v) => new T.Vector3(...v))), rad = (u) => { const f = u * (q.rads.length - 1), a = Math.min(q.rads.length - 2, Math.floor(f)); return q.rads[a] + (q.rads[a + 1] - q.rads[a]) * (f - a); }, part = (at, grow) => k.sweep(at.map((u) => curve.getPoint(u).toArray()), at.map((u) => rad(u) * grow), { steps: 7, round: 10 });
        k.on(q.bone).add(k.sweep(q.path, q.rads, { steps: 12, round: 10 }), FIRE).add(part([0.44, 0.5, 0.56, 0.62], 1.05), 'P').add(part([0.66, 0.76, 0.88, 1], 1.03), CORE);
      }
      // 머리: 큰 불빛 머리. 눈 아래로 볼을 덮는 속불 털, 곡면을 따르는 눈과 치켜 올라간 눈꼬리(볼의 분홍 점은 두지 않는다: 노란 몸에 붉은 볼은 다른 캐릭터로 보인다)
      k.on('H').add(k.ball(r, [1, sy, 1], 16), FIRE, c).add(new T.SphereGeometry(r * 1.01, 20, 8, PI - 1.35, 2.7, PI / 2 + 0.1, 1.2).scale(1, sy, 1), CORE + '!', c);
      for (const s of [-1, 1]) { k.on('E'); film(k, 'ink', c, R, sy, s * 30, 5, 0.185 * r, 0.25 * r, 1); film(k, 'ink', c, R, sy, s * 42.5, 16.5, 0.075 * r, 0.05 * r, 0, 0.002); }
      // 볼털: 양옆으로 길게 뻗은 속불 세모 둘씩(좁은 이마 아래로 볼이 넓게 퍼진다)
      for (const z of [-1, 1]) for (const [y, a, h, w] of [[-0.09, 100, 0.22, 0.12], [-0.16, 116, 0.17, 0.1]]) k.add(k.lathe([[0, -0.02], [w, 0], [w * 0.78, h * 0.4], [w * 0.3, h * 0.85], [0, h]], 9).scale(0.6, 1, 1).rotateX(z * a * RAD).rotateY(z * 24 * RAD), CORE, [c[0] + 0.02, c[1] + y, z * 0.22]);
      // 주둥이: 가늘고 뾰족한 짧은 속불 원뿔과 숯색 코
      k.add(k.lathe([[0.13, 0], [0.11, 0.07], [0.06, 0.17], [0.028, 0.225], [0, 0.235]], 12).scale(1.1, 1, 0.85).rotateZ(-97 * RAD), CORE, [c[0] + r * 0.68, c[1] - 0.085, 0]).add(k.ball(0.036, [0.9, 0.85, 1.1], 7), CHAR + '!', [c[0] + r * 0.68 + 0.225, c[1] - 0.105, 0]);
      // 귀: 앞뒤로 얇은 아주 큰 세모가 옆으로 26도 벌어져 선다(두 귀 사이가 게이지 자리다). 속은 속불, 끝만 숯색
      for (const [b, z] of [['FR', 1], ['FL', -1]]) {
        const e = [FOX.ear[0], FOX.ear[1], z * FOX.ear[2]], lay = (g) => g.rotateZ(8 * RAD).rotateX(z * 26 * RAD);
        k.on(b).add(lay(k.lathe([[0, -0.06], [0.165, -0.02], [0.14, 0.12], [0.07, 0.31], [0.02, 0.41], [0, 0.43]], 10).scale(0.7, 1, 1)), FIRE, e).add(lay(k.lathe([[0.1, 0.25], [0.074, 0.31], [0.022, 0.415], [0, 0.44]], 10).scale(0.73, 1, 1)), CHAR, e).add(lay(k.lathe([[0, 0.01], [0.1, 0.03], [0.08, 0.12], [0, 0.27]], 8).scale(0.3, 1, 1).translate(0.082, 0, 0)), CORE + '!', e);
      }
    },
    idle(p, time) { // 두리번거리며 귀를 쫑긋거리고, 꼬리 둘이 엇갈려 살랑인다
      const c = (time * 0.23) % 1, flick = (a) => { const q = span(c, a, a + 0.07); return q > 0 && q < 1 ? Math.sin(q * PI * 4) * (1 - q) : 0; };
      p.H.ry += key(c, [[0.36, 0], [0.42, 24], [0.56, 24], [0.63, -22], [0.78, -22], [0.85, 0]]); p.H.rx += Math.sin(time * 1.1) * 4; p.FR.rx += flick(0.1) * 16; p.FL.rx -= flick(0.24) * 16;
      p.S.ry += Math.sin(time * 2.3) * 12; p.N.ry += Math.sin(time * 2.3 - 1.3) * 12; p.S.rz += Math.sin(time * 1.7) * 4; p.N.rz += Math.sin(time * 1.7 - 1) * 4; p.A.rz += Math.max(0, Math.sin(time * 3.1)) ** 6 * 20;
    },
    move(p, time, s, fx) { // 날렵한 달리기: 몸을 앞으로 깊이 숙이고 두 팔을 뒤로 뻗는다. 발이 번갈아 차고, 귀와 꼬리는 뒤로 흐른다
      const w = time / 0.28, k = w - Math.floor(w), a = Math.sin(k * PI * 2), b = Math.cos(k * PI * 2), lag = Math.sin(k * PI * 2 - 0.9);
      p.B.y = 0.03 + Math.abs(a) * 0.06; p.B.rz = -24 + b * 3; p.B.x = 0.06; p.H.rz = 16 - b * 3; p.H.y = -0.02;
      for (const [o, l] of [[p.KR, 0], [p.KL, PI]]) { const q = Math.cos(k * PI * 2 - l); o.x = q * 0.15; o.rz = 24 - q * 30; o.y = Math.max(0, -Math.sin(k * PI * 2 - l)) * 0.08; }
      for (const [o, z] of [[p.A, 1], [p.L, -1]]) { o.rz = 100 + lag * 8; o.x = -0.05; o.y = 0.03; o.z = z * 0.02; }
      foxEars(p, 6, 30 + lag * 6); fan(p, -26, 0); for (const b2 of ['S', 'N']) p[b2].rz += 30 + lag * 7; p.X.rz += 6 + lag * 8;
      for (let i = 0; i < 3; i++) { const q = (time * 3.4 + i / 3) % 1; fx('puff', -0.7 - q * 0.4, 0.07 + q * 0.1, (i - 1) * 0.11, 0.085 * (1 - q), i % 2 ? CORE : FIRE); } // 발밑의 불티(불 자국 자체는 게임이 그린다)
    },
    always(p, time, s, fx) { // 불타오르는 중(s.blaze)에는 꼬리가 활짝 펴지고 불꽃이 1.6배로 크며 불티가 오른다. 식는 중(s.ember)에는 꼬리와 귀가 처지고 불꽃이 작은 불씨로 줄어든다
      const hot = clamp(s.blaze || 0, 0, 1), cool = clamp(s.ember || 0, 0, 1), fast = s.clip === 'move' || s.moving;
      flare(p, (1 + 0.6 * hot) * (1 - 0.6 * cool)); fan(p, hot * 16 - cool * 12, cool * 30 - hot * 14); if (hot > 0) for (const b of ['S', 'N']) size(p[b], 1 + hot * 0.08); p.X.rz += Math.sin(time * (fast ? 19 : 3)) * (fast ? 7 : 3);
      if (cool > 0) foxEars(p, cool * 22, cool * 8);
      const n = hot > 0.3 ? 6 : cool < 0.4 && (!s.clip || s.clip === 'idle') ? 2 : 0; // 불티: 타오르는 중에는 늘, 보통 때는 서 있을 때만 조금. 머리(게이지 자리)가 아니라 꼬리 위에서 오른다
      for (let i = 0; i < n; i++) { const q = (time * (1.7 + hot) + i / n + hash(i)) % 1, e = TAILS[i % 2].end; fx('puff', e[0] + Math.sin(i * 2.4) * 0.08, e[1] + 0.25 + q * (0.4 + hot * 0.35), e[2] + Math.cos(i * 2.4) * 0.08, (0.04 + hot * 0.03) * (1 - q), i % 2 ? CORE : FIRE); }
    },
    attack(p, t, s, fx) { // 휩쓸기: 몸을 오른쪽 뒤로 틀어 웅크렸다가(0.17초) 한 바퀴 휙 돌며 펼친 꼬리 둘으로 앞을 쓸어 친다. 꼬리가 앞을 지나는 때가 맞는 때 0.267초(선딜 8스텝), 끝은 0.533초(후딜 8스텝)
      const turn = key(t, [[0, 0], [0.17, -50, 'out'], [0.267, 180, 'in'], [0.36, 320, 'lin'], [0.46, 368, 'out'], [0.533, 360]]), open = key(t, [[0, 0], [0.17, -14], [0.267, 26, 'in'], [0.38, 20], [0.533, 0]]); p.B.ry += turn; p.H.ry -= key(t, [[0, 0], [0.17, -30, 'out'], [0.25, 0], [0.533, 0]]);
      p.B.x += key(t, [[0, 0], [0.17, -0.08, 'out'], [0.267, 0.16, 'in'], [0.4, 0.1], [0.533, 0]]); p.B.y += key(t, [[0.17, 0], [0.267, 0.1, 'out'], [0.4, 0, 'in']]); squash(p.B, key(t, [[0, 1], [0.17, 0.84, 'out'], [0.267, 1.06, 'in'], [0.44, 0.94], [0.533, 1]]));
      fan(p, open, key(t, [[0, 0], [0.17, 10], [0.267, 14, 'in'], [0.4, 6], [0.533, 0]])); flare(p, key(t, [[0.17, 1], [0.267, 1.4, 'in'], [0.4, 1.2], [0.533, 1]])); for (const b of ['S', 'N']) size(p[b], key(t, [[0.17, 1], [0.267, 1.12, 'in'], [0.533, 1]]));
      for (const [o, z] of [[p.A, 1], [p.L, -1]]) { o.rz += key(t, [[0, 0], [0.17, 30, 'out'], [0.267, 60, 'in'], [0.4, 40], [0.533, 0]]); o.z += z * key(t, [[0.17, 0], [0.267, 0.1, 'in'], [0.533, 0]]); o.y += key(t, [[0.17, 0], [0.267, 0.08, 'in'], [0.533, 0]]); }
      foxEars(p, key(t, [[0, 0], [0.17, 14, 'out'], [0.3, 22, 'in'], [0.533, 0]]), key(t, [[0, 0], [0.17, 10], [0.3, 18], [0.533, 0]]));
      // 불 자취: 꼬리가 지나간 앞쪽 반원(반지름 1칸 남짓)에 흰 노랑 알갱이가 잠깐 남는다
      if (t > 0.22 && t < 0.5) { const head = key(t, [[0.22, -62], [0.34, 62, 'lin']]), fade = 1 - span(t, 0.34, 0.5); for (let i = 0; i < 8; i++) { const a = (head - i * 13) * RAD; if (a < -66 * RAD) break; const R = 0.82 + (i % 3) * 0.14; fx('puff', Math.cos(a) * R, 0.4 + Math.sin(i * 1.7) * 0.12, -Math.sin(a) * R, (0.15 - i * 0.014) * fade, i % 2 ? CORE : FIRE); } }
    },
    skill(p, t, s, fx) { // 불타오르기: 잠깐 웅크렸다가 0.133초(선딜 4스텝)에 두 팔을 벌려 발돋움하며 꼬리 둘이 활짝 서고 불꽃이 확 인다. 그 뒤 타오르는 동안(5초)의 큰 불꽃은 화면이 s.blaze 로 알린다. 달리는 중이면 몸짓 없이 불꽃만 인다
      const still = s.moving ? 0 : 1, rise = still * key(t, [[0.1, 0], [0.133, 0.5, 'in'], [0.21, 1, 'out'], [0.36, 1], [0.6, 0]]), pop = key(t, [[0, 0], [0.1, -0.25, 'out'], [0.133, 0.3, 'in'], [0.21, 0.7, 'out'], [0.6, 0]]);
      flare(p, 1 + pop * 0.8); fan(p, pop * 22, -pop * 22 + still * key(t, [[0, 0], [0.1, 16, 'out'], [0.133, 0]]));
      if (still) { squash(p.B, key(t, [[0, 1], [0.1, 0.78, 'out'], [0.21, 1.1, 'out'], [0.36, 1.06], [0.5, 0.95], [0.6, 1]])); p.H.rz += key(t, [[0, 0], [0.1, -12], [0.21, 12, 'out'], [0.36, 10], [0.6, 0]]); }
      p.B.y += rise * 0.07; for (const [o, z] of [[p.A, 1], [p.L, -1]]) { o.rz += rise * 30; o.y += rise * 0.1; o.z += z * rise * 0.12; o.rx -= z * rise * 50; }
      foxEars(p, still * key(t, [[0, 0], [0.1, 26, 'out'], [0.21, -10, 'out'], [0.36, -8], [0.6, 0]]), still * key(t, [[0, 0], [0.1, 14], [0.21, -6, 'out'], [0.6, 0]]));
      // 불이 붙는 순간의 불티: 꼬리 둘레 반 칸 안에서 위로 오른다(머리 위 게이지 자리는 비운다)
      if (t > 0.133 && t < 0.58) { const a = 1 - span(t, 0.4, 0.58), e = span(t, 0.133, 0.3); fx('zone', -0.15, 0, 0, 0.7, FIRE, [0.3 * a * e]); for (let i = 0; i < 9; i++) { const k = ((t - 0.133) * 2.6 + i / 9 + hash(i)) % 1, c = i * 2.4; fx('puff', -0.45 + Math.cos(c) * (0.5 - k * 0.12), 0.14 + k * 1.0, Math.sin(c) * (0.6 - k * 0.12), 0.09 * Math.sin(k * PI) * a, i % 3 ? FIRE : CORE); } }
    },
    patch(p, t, s, fx) { // 불씨 살리기: 귀를 눕히고 웅크려 꼬리를 몸 쪽으로 모으고 숨을 불어 넣는다. 불꽃이 숨결마다 커졌다 잦아들고, 둘레의 불티가 몸으로 모인다
      const on = key(t, [[0, 0], [0.2, 1, 'out']]), w = t * 7, puff = Math.max(0, Math.sin(w)); squash(p.B, 1 - on * (0.18 - 0.05 * puff)); p.H.y -= on * 0.04; p.H.rz -= on * (10 - puff * 5); p.E.sy = 0.3;
      foxEars(p, on * 24, on * 10 + Math.sin(w) * 3); p.A.rz += on * (24 + puff * 16); p.L.rz += on * (24 + puff * 16); flare(p, 1 - on * 0.35 + on * puff * 0.45); fan(p, -on * 18, on * 10);
      for (let i = 0; i < 6; i++) { const k = (t * 1.3 + i / 6) % 1, c = i * 2.4 + 0.3; fx('puff', -0.1 + Math.cos(c) * 0.55 * (1 - k), 0.12 + k * 0.4, Math.sin(c) * 0.55 * (1 - k), 0.07 * on * Math.sin(k * PI), i % 2 ? FIRE : CORE); }
    },
    find(p, t, s, fx) { // 귀가 번쩍 서고 꼬리가 곤두선다. 숨은 쪽으로 돌아 앞발로 가리킨다(눈토끼의 find 와 같은 약속: s.aim)
      const turn = s.aim === undefined ? 0 : (((s.aim - (s.yaw || 0)) / RAD + 540) % 360 + 360) % 360 - 180, on = key(t, [[0, 0], [0.16, 1, 'back'], [1.2, 1], [1.5, 0]]); p.root.ry += turn * key(t, [[0.1, 0], [0.3, 1, 'out'], [1.28, 1], [1.5, 0]]);
      p.B.y += key(t, [[0.02, 0], [0.12, 0.14, 'out'], [0.24, 0, 'in']]); p.B.rz -= on * 6; foxEars(p, -on * 12, -on * 6); fan(p, on * 8, -on * 16); p.A.rz += on * 62; p.A.y += on * 0.1; p.A.x += on * 0.06 + Math.sin(t * 22) * on * 0.02; p.H.rz += on * 4;
    },
    appear(p, t, s, fx) { // 불기둥이 솟고, 그 속에서 튀어나와 내려앉는다
      const pillar = key(t, [[0, 0], [0.22, 1, 'out'], [0.34, 1.1], [0.5, 0]]); if (pillar > 0.02) for (let i = 0; i < 8; i++) { const c = i * 2.4, q = (t * 3 + i / 8) % 1; fx('puff', Math.cos(c) * 0.22 * pillar, 0.1 + q * 0.9 * pillar, Math.sin(c) * 0.22 * pillar, 0.2 * pillar * (1 - q * 0.6), i % 3 ? FIRE : CORE); }
      size(p.root, key(t, [[0.26, 0.001], [0.44, 1.06, 'out'], [0.58, 1]])); p.B.y += key(t, [[0.26, 0], [0.48, 0.45, 'out'], [0.72, 0, 'in']]); squash(p.B, key(t, [[0.3, 1.1], [0.68, 1.06], [0.75, 0.74, 'out'], [0.9, 1.05], [1.0, 1]])); flare(p, key(t, [[0.26, 1.3], [0.75, 1.2], [1.0, 1]]));
      foxEars(p, key(t, [[0.26, 10], [0.55, 4], [0.75, 22], [0.86, -8, 'out'], [1.0, 0]]), key(t, [[0.26, 14], [0.6, 4], [0.76, 20], [0.88, -8, 'out'], [1.0, 0]])); fan(p, 0, key(t, [[0.26, -20], [0.7, -14], [0.78, 18, 'in'], [1.0, 0]])); puffs(fx, t, 0.72, 1.0, 0, 0.06, 0, 8, 0.5, 0.11, FIRE);
    },
    win(p, t, s, fx) { // 두 번 폴짝 뛴다. 뛸 때마다 꼬리가 펴지고 불꽃이 커진다
      const k = (t % 0.6) / 0.6, a = span(k, 0.18, 0.86), high = Math.sin(a * PI), v = a > 0 && a < 1 ? Math.cos(a * PI) : 0; p.B.y = high * 0.45; p.B.rz = v * 8; squash(p.B, k < 0.18 ? 0.8 : k > 0.88 ? 0.84 : 1 + high * 0.08); p.E.sy = high > 0.25 ? 0.24 : 1;
      for (const [o, z] of [[p.A, 1], [p.L, -1]]) { o.rz += 20 + high * 30; o.rx -= z * high * 60; o.y += high * 0.1; } for (const o of [p.KR, p.KL]) { o.rz += high * 30; o.x -= high * 0.04; } foxEars(p, -v * 12, v * 10); fan(p, high * 14, -v * 16); flare(p, 1 + high * 0.3);
      for (let i = 0; i < 5; i++) { const q = (t / 1.2 + i / 5) % 1, c = i * 2.4; fx('puff', Math.cos(c) * (0.35 + q * 0.3), 0.5 + q * 0.9, Math.sin(c) * (0.35 + q * 0.3), 0.07 * Math.sin(q * PI), i % 2 ? FIRE : CORE); }
    },
    beast(p, time, t, s, clip, fx) { // 맨 뒤에 불린다: 맞음·멈칫의 귀와 꼬리, 그리고 그때의 자세로 꼬리 끝마다 반투명 불꽃을 그린다
      if (clip === 'hit') { const a = key(t, [[0, 0], [0.05, 1, 'out'], [0.3, 0]]); foxEars(p, a * 30, a * 14); fan(p, a * 14, a * 12); p.A.rz += a * 30; p.L.rz += a * 30; flare(p, 1 - a * 0.3); }
      if (clip === 'stun') { const a = Math.sin(t * 13 - 1.6); foxEars(p, 34 + a * 4, 10); fan(p, -8 + a * 3, 30); flare(p, 0.6); p.A.rz -= 10; p.L.rz -= 10; }
      if (p.root.sx < 0.2) return;
      const B0 = FOXHERO.rig.B || [0, 0, 0], hot = clamp(s.blaze || 0, 0, 1);
      TAILS.forEach((q, i) => {
        const g = p[q.tip].sx * p[q.bone].sx; if (g < 0.06) return; const o = p[q.bone], e = carry(p.B, B0, carry(o, q.base, q.end)), m = carry(p.B, B0, carry(o, q.base, q.prev));
        let dx = e[0] - m[0], dy = e[1] - m[1], dz = e[2] - m[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dz /= l; dy = dy / l + 0.9; // 불은 꼬리가 뻗은 쪽에서 위로 휜다
        const f = 1 + (0.14 * Math.sin(time * 17 + i * 2.3) + 0.08 * Math.sin(time * 29 + i * 1.3)) * (1 + hot * 0.5), h = q.fh * g, w = (0.14 * U + h * 0.36), rot = [0, Math.atan2(dz, -dx) / RAD + Math.sin(time * 5 + i * 2) * 6, Math.atan2(Math.hypot(dx, dz), dy) / RAD + Math.sin(time * 7 + i * 1.7) * 7], x = e[0] - dx * 0.07 * U, y = e[1] - 0.05 * U, z = e[2] - dz * 0.07 * U;
        for (const [tall, wide] of SHEETS) fx('flame', x, y, z, [w * wide, (h * 1.05 + 0.1 * U) * tall * f, w * wide], GLOW, rot);
        fx('flameCore', x, y + 0.02, z, [w * 0.4, (h * 0.5 + 0.05 * U) * f, w * 0.4], EMBER, rot);
      });
    },
    faint(p, t, s, fx) { // 꼬리 불이 먼저 꺼지고, 핑 돌다 옆으로 쓰러져 발을 까딱거린 뒤 재와 함께 사라진다
      const lie = key(t, [[0.16, 0], [0.46, 1, 'in']]), rest = span(t, 0.46, 0.66), bump = key(t, [[0.46, 0], [0.54, 0.08, 'out'], [0.64, 0, 'in']]);
      flare(p, Math.max(0.001, 1 - span(t, 0, 0.3))); puffs(fx, t, 0.02, 0.4, -0.5, 0.8, 0, 6, 0.3, 0.09, ASH);
      p.B.ry = key(t, [[0, 0], [0.46, 360, 'out']]); p.B.rx = lie * 84; p.B.z = -lie * 0.1; p.B.y = lie * 0.22 + key(t, [[0.06, 0], [0.24, 0.16, 'out'], [0.46, 0, 'in']]) + bump; squash(p.B, key(t, [[0, 1], [0.06, 0.86], [0.26, 1.05], [0.46, 1], [0.5, 1.05], [0.66, 1]]));
      p.E.sy = 0.2; p.E.sz = 1.25; foxEars(p, lie * 26, lie * 10); fan(p, -lie * 10, lie * 22); for (const [o, l] of [[p.KR, 0], [p.KL, 0.5]]) o.rz = lie * (14 + Math.sin(t * 9 + l * PI * 2) * 18 * rest * (1 - span(t, 1.0, 1.3))); for (const o of [p.A, p.L]) o.rz = lie * 30;
      puffs(fx, t, 0.46, 0.8, 0, 0.08, 0.2, 8, 0.5, 0.11, ASH);
      size(p.root, Math.max(0.001, 1 - EASE.in(span(t, 1.3, 1.6)))); puffs(fx, t, 1.3, 1.7, 0, 0.2, 0, 10, 0.6, 0.15, ASH);
    },
  };
  M.define('fireHero', FOXHERO);
})();
