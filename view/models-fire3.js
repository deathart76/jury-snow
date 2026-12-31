// Jury Snow! 불꽃 진영의 유닛 모형 셋째 묶음(불나방 떼, 도깨비불). view/models-fire.js 다음에 읽는다(SnowModels.define 으로 병종을 더한다).
// - 겉모습의 기준은 docs/rts/looks-tribes.md. 좌표는 models.js 와 같다: 앞 +x, 위 +y, 오른쪽 +z, 단위는 칸, 원점은 발밑.
// - 둘 다 받침 접시가 없다. 땅에 붙어 있지 않고 낮게 떠 있는 것이 이 묶음의 윤곽이다(기존 불꽃 병종은 모두 접시 위에 서 있다).
// - 몸에 주황과 빨강을 쓰지 않는다(부대 색과 헷갈린다). 불나방의 빛은 흰 노랑, 도깨비불의 불은 옅은 연보라 흰빛(파랑 편·하늘 편의 짙은 파랑과 갈리게 아주 옅게).
// - 부대 색('P')은 위에서 가장 넓게 보이는 자리: 불나방은 날개 한 쌍 전체, 도깨비불은 정수리를 덮는 감투와 꼬리 매듭.
// - 눈은 공을 얹지 않고 머리 곡면을 따라가는 한 겹의 면(film)으로 한다. 옆에서 머리 윤곽 밖으로 나오지 않는다.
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
  const puffs = (fx, t, a, b, x, y, z, n, spread, r, hex) => { if (t < a || t > b) return; const k = span(t, a, b), e = EASE.out(k); for (let i = 0; i < n; i++) { const c = i / n * PI * 2 + i; fx('puff', x + Math.cos(c) * spread * e, y + (0.5 + 0.5 * Math.sin(i * 2.1)) * k * spread - k * k * 0.1, z + Math.sin(c) * spread * e, r * (1 - k), hex); } };

  const FK = window.SnowFireKit; // 공통 틀(models-fire-kit.js)
  const CHAR = '#3a3340', CREAM = '#f3e6c8', GLOW = '#fff3b0!';
  const WISP = '#e4dcff', WISP_DEEP = '#b3a2ea', WISP_HEX = '#d9ceff'; // 도깨비불의 불: 옅은 연보라 흰빛. 끝으로 갈수록 조금 짙다

  // 곡면에 붙는 얇은 면(models-fire.js 의 군고구마 장수, models-sprout.js 의 film 과 같은 식)
  // c 머리 가운데, r 반지름, sy 세로 비율, az·el 가운데(도), w·h 반 너비·반 높이(칸). kind 1 이면 눈(반사광을 그린다)
  const film = (k, paint, c, r, sy, az, el, w, h, kind = 0, puff = 0.004) => {
    const n = k.near ? 24 : 12, rows = 3, P = [], N = [], U = [], I = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) {
      const q = i / rows, t = j / n * PI * 2, u = Math.cos(t) * q, v = Math.sin(t) * q, e = el * RAD + v * h / r, a = az * RAD + u * w / r / Math.cos(el * RAD), d = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], up = 0.007 + puff * (1 - q * q);
      P.push(c[0] + d[0] * (r + up), c[1] + d[1] * (r * sy + up), c[2] + d[2] * (r + up)); N.push(...d); U.push(u, v, kind); if (i < rows) { const x = i * n + j, y = i * n + (j + 1) % n; I.push(x, y, x + n, y, y + n, x + n); }
    }
    const g = new T.BufferGeometry(); for (const [name, list] of [['position', P], ['normal', N], ['eye', U]]) g.setAttribute(name, new T.Float32BufferAttribute(list, 3)); g.setIndex(I); return k.add(g, paint);
  };
  // 얼굴: 눈(E 마디, 깜빡인다)과 볼. 끝난 뒤의 마디는 H
  const flatFace = (k, c, r, sy, w, h, az = 28, el = 6) => {
    k.rig.E = [c[0] + r * 0.9, c[1] + Math.sin(el * RAD) * r * sy, c[2]];
    for (const s of [-1, 1]) { k.on('E'); film(k, 'ink', c, r, sy, s * az, el, w, h, 1); k.on('H'); film(k, 'cheek', c, r, sy, s * (az + 20), el - 18, w * 0.9, h * 0.55, 0, 0.002); }
    return k.on('H');
  };

  // ───────── 불나방 떼: 가장 작다. 통통한 몸보다 넓은 부대 색 날개 한 쌍이 윤곽. 접시 없이 낮게 떠서 파닥인다 ─────────
  // 날개 하나의 테두리. [바깥쪽 거리, 앞쪽 거리]. 큰 앞날개와 작은 뒷날개 사이가 패었다
  const WING = [[0, 0.1], [0.12, 0.26], [0.32, 0.33], [0.46, 0.25], [0.47, 0.08], [0.33, -0.02], [0.36, -0.15], [0.28, -0.29], [0.12, -0.28], [0, -0.1]];
  const wingLine = (s, n) => new T.SplineCurve(WING.map(([a, b]) => new T.Vector2(-s * a, b))).getPoints(n).map((v) => [v.x, v.y]); // 꺾인 점을 둥글게 잇는다
  const DIH = 24; // 쉬는 날개가 위로 들린 각도
  M.define('moth', {
    name: '불나방 떼', job: '달라붙어 타오르다 터진다', line: '파닥파닥 달려드는 불나방', look: '통통한 크림색 솜털 몸, 몸보다 넓은 부대 색 날개 한 쌍(빛나는 눈알 무늬), 깃 더듬이, 꽁무니의 불씨', skillName: '날아들기',
    r: 0.3, top: 0.82, flameAt: [0.05, 0.84, 0], period: 0.2, hop: 0.08, lean: 8, dust: 0, xParent: 'B',
    rig: { H: [0.17, 0.4, 0], A: [0.0, 0.43, 0.09], L: [0.0, 0.43, -0.09], X: [-0.34, 0.27, 0] }, dur: { attack: 0.55, skill: 0.45 }, // 자폭: 심지 0.3초 + 터진 자리의 불똥 0.25초(미리보기용). 날아들기: 선딜 0.067초 + 나는 동안 0.3초 + 추스름
    build(k) {
      // 배: 어두운 숯빛. 꽁무니 쪽에 빛나는 금 하나(벌처럼 줄무늬로 읽히지 않게 띠는 하나만, 가늘게). 꽁무니가 조금 처졌다
      k.on('B').add(k.ball(0.15, [1.5, 0.95, 1], 12), CHAR, [-0.14, 0.3, 0], [0, 0, 12]);
      k.add(k.tube(0.107, 0.107, 0.022, 14), GLOW, [-0.29, 0.268, 0], [0, 0, 102]);
      // 가슴: 크림색 솜털 덩이
      k.add(k.ball(0.17, [1, 0.98, 1.05], 12), CREAM, [0.03, 0.36, 0]);
      // 꽁무니의 불씨(X 마디. 숨 쉬듯 커졌다 작아진다)
      k.on('X').add(k.ball(0.07, [1.15, 1, 1], 9), FK.WICK, [-0.37, 0.265, 0]);
      // 머리와 얼굴
      const h = [0.2, 0.43, 0];
      k.on('H').add(k.ball(0.155, [1, 0.96, 1], 14), CREAM, h);
      flatFace(k, h, 0.155, 0.96, 0.034, 0.044, 30, 4);
      // 깃 더듬이 둘: 위·앞·바깥으로 휘는 납작한 깃
      for (const s of [-1, 1]) k.add(k.sweep([[0.22, 0.56, s * 0.06], [0.27, 0.69, s * 0.12], [0.36, 0.77, s * 0.19]], [0.016, 0.034, 0.012], { steps: 6, round: 6, wide: 0.45 }), CHAR);
      // 날개 한 쌍: 부대 색 판. 위에서 보면 몸을 다 덮는 넓이. 눈알 무늬는 흰 노랑
      for (const [bone, s] of [['A', 1], ['L', -1]]) {
        const root = [0.0, 0.43, s * 0.09], rot = [-s * DIH, 0, 0];
        // plate 는 (두께, b, -a) 로 놓인다. z 축으로 -90도 돌리면 (b, -두께, -a): b 가 앞, a 가 바깥
        k.on(bone).add(k.plate(wingLine(s, k.near ? 26 : 13), 0.035).rotateZ(-PI / 2), 'P', root, rot);
        k.add(k.tube(0.07, 0.07, 0.012, 12).translate(0.17, 0.022, s * 0.3), GLOW, root, rot);
        k.add(k.tube(0.03, 0.03, 0.014, 8).translate(0.17, 0.024, s * 0.3), CHAR + '!', root, rot);
        k.add(k.tube(0.04, 0.04, 0.012, 10).translate(-0.15, 0.022, s * 0.22), GLOW, root, rot);
      }
    },
    // 날개 치기: a 가 양수면 위로
    flap(p, a) { p.A.rx -= a; p.L.rx += a; },
    always(p, time, s, fx) { M.UNITS.moth.flap(p, Math.sin(time * 7) * 7); size(p.X, 1 + Math.sin(time * 6.3) * 0.14); },
    after(p, time, s, fx) { if (s.clip !== 'die') FK.lick(fx, FK.carry(p, M.UNITS.moth.rig, ['X'], [-0.38, 0.25, 0]), 0.2 * p.X.sx, 0.3 * p.X.sx, time, s.seed || 0, { sheets: 1, lean: 55 }); }, // 꽁무니의 작은 불(뒤로 누웠다)
    move(p, time) { // 낮게 파닥파닥: 날개를 빠르게 치고 몸은 얕게 오르내린다
      const f = Math.sin(time * 31), b = Math.sin(time * 15.5 - 0.6);
      M.UNITS.moth.flap(p, 12 + f * 34); p.B.y = 0.07 + b * 0.04; p.B.rz = -9 + b * 3; p.B.rx = Math.sin(time * 5.1) * 5; p.H.rz = 5; p.X.y -= b * 0.015;
    },
    // 심지가 타며 부푼다(자폭의 선딜). f 초에 터진다: 꽁무니 불씨가 커지며 불똥을 튀기고, 몸은 떨면서 점점 빨리 부풀고 달아오른다. 날개는 활짝 펴져 떤다
    // 터진 뒤(t >= f)에는 몸이 사라지고 불똥만 잠깐 흩어진다. 게임에서는 터지는 순간 유닛이 사라지므로 이 뒤쪽은 미리보기에서만 보인다
    swell(p, t, f, fx, out) {
      if (t >= f) { size(p.root, 0.001); puffs(fx, t, f, f + 0.25, 0, 0.4, 0, 8, 0.5, 0.12, '#fff3b0'); return; }
      const k = t / f, big = 1 + 0.2 * k + 0.22 * k * k + Math.sin(t * 88) * 0.03 * k;
      size(p.B, big); p.B.x += Math.sin(t * 95) * 0.02 * k; p.B.rz += 8 * k; p.H.rz -= 6 * k;
      M.UNITS.moth.flap(p, -DIH * Math.min(1, k * 1.8) + Math.sin(t * 85) * 7 * k);
      size(p.X, 1 + 0.45 * EASE.out(span(t, 0, 0.04)) + 0.85 * k + Math.sin(t * 70) * 0.25 * k); p.E.sy = k > 0.3 ? 0.2 : 1; p.E.sz = 1.2; // 불이 붙는 순간 불씨가 확 커진다
      if (out) out.hot = Math.max(out.hot || 0, k * k * (0.2 + 0.1 * Math.sin(t * 70))); // 폭죽 눈덩이보다 옅게: 날개의 부대 색이 끝까지 읽혀야 한다
      for (let i = 0; i < 3; i++) { const q = (t * 8 + i / 3) % 1, c = i * 2.1 + Math.floor(t * 8 + i / 3) * 1.7; fx('puff', (-0.4 - q * 0.14) * big, (0.27 + Math.cos(c) * q * 0.13) * big, Math.sin(c) * q * 0.15, 0.03 * (1 - q) * (1 + 1.5 * k), '#fff3b0'); }
    },
    // 날아드는 자세(a 0~1): 날개를 조금 세워 뒤로 젖힌 채 잘게 떨고, 몸을 앞으로 눕혀 길게 뻗는다. 꽁무니 불씨가 커지고 불똥이 뒤로 흘러 떨어진다
    dart(p, a, time, fx) {
      const up = 30 + Math.sin(time * 64) * 8;
      p.A.rx = p.A.rx * (1 - a) - up * a; p.L.rx = p.L.rx * (1 - a) + up * a; p.A.ry -= 26 * a; p.L.ry += 26 * a;
      p.B.rz -= 12 * a; p.B.sx *= 1 + 0.14 * a; p.B.sy *= 1 - 0.08 * a; p.B.sz *= 1 - 0.08 * a; p.H.rz += 9 * a; size(p.X, 1 + 0.9 * a);
      if (a > 0.5) for (let i = 0; i < 3; i++) { const q = (time * 5 + i / 3) % 1; fx('puff', -0.48 - q * 0.26, 0.3 + Math.sin(i * 2.4) * 0.05 - q * 0.1, Math.sin(i * 2.1 + 1) * 0.07, 0.05 * (1 - q), '#fff3b0'); }
    },
    attack(p, t, s, fx, out) { // 자폭: 붙어서 심지가 타는 0.3초(선딜 9스텝) 동안 부풀다가 터진다
      const U = M.UNITS.moth;
      // 날아들기로 미끄러지는 동안에는 화면이 걸음에 이 동작의 한 장면(0.2초)을 겹쳐 쓴다(battle-draw.js 의 slide). 그때는 부풀지 않고 날아드는 자세를 보인다
      if (s.moving) { U.dart(p, 1, (s.time || 0) + (s.seed || 0) * 7.3, fx); return; }
      U.swell(p, t, 0.3, fx, out);
    },
    skill(p, t, s, fx) { // 날아들기: 0.067초(선딜 2스텝) 웅크렸다가 몸을 던진다. 나는 동안은 0.3초(3칸을 초속 11칸으로 9스텝. 실제 이동은 게임이 한다)
      const U = M.UNITS.moth, c = key(t, [[0, 0], [0.067, 1, 'out'], [0.11, 0, 'in']]), a = key(t, [[0.067, 0], [0.12, 1, 'out'], [0.367, 1], [0.45, 0]]);
      squash(p.B, 1 - 0.14 * c); p.B.x -= 0.07 * c; U.flap(p, 24 * c);
      U.dart(p, a, (s.time || 0) + (s.seed || 0) * 7.3, fx); p.B.rz -= 9 * a; p.B.y += 0.06 * a; p.B.x += key(t, [[0.067, 0], [0.16, 0.26, 'out'], [0.367, 0.2], [0.45, 0]]);
    },
    fall(p, t) { p.A.rx = span(t, 0.05, 0.35) * 55; p.L.rx = -p.A.rx; p.X.sx = p.X.sy = p.X.sz = Math.max(0.001, 1 - span(t, 0.1, 0.5)); }, // 날개가 처지고 불씨가 꺼진다
  });

  // ───────── 도깨비불: 다리도 접시도 없이 떠 있는 쉼표 꼴 불덩이. 뒤로 끌리다 위로 말리는 꼬리, 정수리의 부대 색 감투와 뿔 하나 ─────────
  M.define('willOWisp', {
    name: '도깨비불', job: '깜빡이며 홀려 적이 저만 쫓게 한다', line: '약 올리며 달아나는 도깨비불', look: '떠 있는 옅은 연보라 불덩이, 뒤로 끌리다 위로 말리는 꼬리, 정수리를 덮는 부대 색 감투와 뿔 하나, 꼬리의 부대 색 매듭, 장난스러운 얼굴', skillName: '홀리기',
    r: 0.4, top: 1.12, flameAt: [0.06, 1.14, 0], period: 0.3, hop: 0.06, lean: 8, dust: 0, xParent: 'B',
    rig: { H: [0.06, 0.52, 0], A: [0.14, 0.36, 0.33], L: [0.14, 0.36, -0.33], X: [-0.2, 0.4, 0] }, dur: { attack: 0.2, skill: 0.6 }, // 평타: 선딜 3 + 뒷딜 3스텝. 홀리기: 선딜 6스텝(0.2초) 뒤 0.4초 동안 흔들리며 사그라든다
    build(k) {
      const h = [0.06, 0.52, 0], R = 0.32;
      // 불덩이(머리이자 몸)
      k.on('H').add(k.ball(R, [1, 0.96, 1], 18), FK.FIRE, h);
      // 얼굴: 큰 눈, 볼, 한쪽으로 올라간 웃는 입과 내민 혀. 모두 곡면에 붙는 면
      flatFace(k, h, R, 0.96, 0.05, 0.062, 27, 2);
      film(k, 'mouth', h, R, 0.96, 4, -24, 0.075, 0.03, 0, 0.002);
      film(k, 'tongue', h, R, 0.96, 9, -29, 0.028, 0.024, 0, 0.007);
      // 감투: 정수리를 넓게 덮는 부대 색. 챙이 불덩이보다 조금 넓다. 뒤로 접힌 끝
      k.add(k.dome(0.345, [1, 0.74, 1], 18), 'P', [0.04, 0.665, 0]).add(k.tube(0.355, 0.345, 0.05, 22), 'P', [0.04, 0.665, 0]);
      k.add(k.ball(0.1, [1.5, 0.7, 1], 8), 'Pdark', [-0.2, 0.86, 0], [0, 0, -28]);
      // 뿔 하나: 감투를 뚫고 앞으로 살짝 기운다
      k.add(k.cone(0.075, 0.24, 10), CREAM, [0.1, 1.0, 0], [0, 0, -14]).add(k.tube(0.085, 0.09, 0.035, 10), 'Pdark', [0.07, 0.9, 0], [0, 0, -14]);
      // 꼬리: 아래 뒤로 끌리다 위로 말린다. 끝이 조금 짙다
      k.on('X').add(k.sweep([[0.0, 0.46, 0], [-0.36, 0.26, 0], [-0.58, 0.3, 0], [-0.66, 0.5, 0], [-0.58, 0.66, 0]], [0.25, 0.2, 0.13, 0.075, 0.02], { steps: 14, round: 12 }), FK.FIRE);
      k.add(k.ball(0.05, [1, 1.3, 1], 7), FK.GLOW, [-0.46, 0.82, 0]);
      // 꼬리의 부대 색 매듭(위에서 감투 뒤로 보인다)
      k.add(k.ring(0.175, 0.04, 16).rotateY(PI / 2), 'P', [-0.4, 0.27, 0], [0, 0, -12]).add(k.ball(0.07, [1, 1, 1], 7), 'P', [-0.41, 0.47, 0]);
      // 옆의 작은 불길 둘(손처럼 흔든다)
      for (const [bone, s] of [['A', 1], ['L', -1]]) k.on(bone).add(k.sweep([[0.1, 0.33, s * 0.3], [0.15, 0.38, s * 0.37], [0.14, 0.5, s * 0.39]], [0.07, 0.065, 0.012], { steps: 5, round: 7 }), FK.GLOW);
    },
    after(p, time, s, fx) { if (s.clip !== 'die') FK.lick(fx, FK.carry(p, M.UNITS.willOWisp.rig, ['X'], [-0.59, 0.62, 0]), 0.26 * p.X.sx, 0.4 * p.X.sx, time, s.seed || 0, { sheets: 2, lean: s.moving || s.clip === 'move' ? 30 : 8 }); },
    always(p, time, s, fx) { p.X.rz += Math.sin(time * 3.1) * 6; p.X.ry += Math.sin(time * 2.3) * 8; const w = Math.sin(time * 4.4) * 0.02; p.A.y += w; p.L.y -= w; p.B.y += 0.03 + Math.sin(time * 2.7) * 0.03; },
    move(p, time) { // 좌우로 흔들리며 미끄러진다. 꼬리는 반 박자 늦게 따라온다
      const a = time * 8.5, sw = Math.sin(a);
      p.B.z = sw * 0.08; p.B.rx = Math.cos(a) * 10; p.B.rz = -12; p.B.y = Math.abs(Math.cos(a)) * 0.04; p.X.ry = Math.sin(a - 1.3) * 24; p.X.rz = 10; p.H.rz = 8;
      size(p.H, 1 + Math.sin(time * 27) * 0.025); p.A.x = -0.06; p.L.x = -0.06; p.A.rz = p.L.rz = -25;
    },
    attack(p, t, s, fx) { // 볼을 부풀렸다가 불똥을 뱉는다(사거리 3칸의 직사). 놓는 때는 0.1초(선딜 3스텝), 0.2초(뒷딜 3스텝)에 끝난다
      size(p.H, key(t, [[0, 1], [0.06, 1.12, 'out'], [0.1, 0.92, 'in'], [0.15, 1.03], [0.2, 1]]));
      p.B.x += key(t, [[0, 0], [0.06, -0.08, 'out'], [0.1, 0.1, 'in'], [0.2, 0]]); p.B.rz += key(t, [[0, 0], [0.06, 9, 'out'], [0.1, -13, 'in'], [0.2, 0]]);
      p.X.rz += key(t, [[0, 0], [0.06, -8], [0.1, 22, 'in'], [0.2, 0]]);
      const arm = key(t, [[0, 0], [0.06, -0.05, 'out'], [0.1, 0.15, 'in'], [0.2, 0]]); p.A.x += arm; p.L.x += arm;
      puffs(fx, t, 0.1, 0.2, 0.46, 0.5, 0, 4, 0.13, 0.06, FK.FIRE);
    },
    skill(p, t, s, fx, out) { // 홀리기: 0.2초(선딜 6스텝) 동안 떨면서 부풀고 밝아졌다가, 홀리는 순간부터 0.4초 동안 좌우로 크게 흔들리며 사그라든다
      const g = key(t, [[0, 0], [0.04, -0.12, 'out'], [0.2, 1, 'io'], [0.3, 0.8, 'out'], [0.6, 0]]), up = Math.max(0, g);
      // 흔들림: 홀리기 전에는 잘게 떨고, 뒤에는 한 번에 0.2초씩 두 번 크게 좌우로 기운다(고개도 도리도리)
      const sh = t < 0.2 ? Math.sin(t * 80) * 0.22 * span(t, 0.04, 0.2) : Math.sin((t - 0.2) * PI * 10) * (1 - span(t, 0.2, 0.6));
      size(p.H, 1 + 0.32 * g); p.B.y += 0.1 * up; p.B.rx += 20 * sh; p.B.z += 0.05 * sh; p.H.ry += 22 * sh;
      p.X.rz += 26 * up; p.X.ry -= 28 * sh; const arm = 60 * up; p.A.rz += arm; p.L.rz += arm; p.A.y += 0.1 * up; p.L.y += 0.1 * up;
      // 밝아짐: 홀리는 순간이 가장 밝고, 흔들리는 동안 한 번 더 반짝인다
      if (out) out.flash = Math.max(out.flash || 0, key(t, [[0, 0], [0.2, 0.5, 'in'], [0.27, 0.16, 'out'], [0.35, 0.34], [0.6, 0]]));
      if (t > 0.2 && t < 0.52) { const e = span(t, 0.2, 0.52); for (let i = 0; i < 6; i++) { const c = i / 6 * PI * 2 + t * 5; fx('puff', 0.06 + Math.cos(c) * (0.4 + e * 0.15), 0.6 + Math.sin(c * 2) * 0.06, Math.sin(c) * (0.4 + e * 0.15), 0.075 * (1 - e), FK.FIRE); } }
    },
    fall(p, t) { p.X.sx = p.X.sy = p.X.sz = Math.max(0.001, 1 - span(t, 0.05, 0.45)); p.A.rx = p.L.rx = 0; }, // 꼬리 불이 먼저 사그라든다
  });
})();
