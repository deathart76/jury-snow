// Jury Snow! 새싹 진영의 유닛 모형 셋째 묶음: 풀피리꾼(reedPiper)과 슬라임 영웅(flowerHero. 병종 id 는 그대로 두었다).
// view/models.js 와 view/models-sprout.js 다음에 읽는다(SnowModels.define 으로 병종을 더한다).
// - 겉모습의 기준은 docs/rts/looks-tribes.md. 좌표는 models.js 와 같다: 앞 +x, 위 +y, 오른쪽 +z, 단위는 칸, 원점은 발밑.
// - 부대 색('P')은 위에서도 보이는 자리에 넓게 둔다(풀피리꾼은 잎 모자, 슬라임은 몸 아래를 두른 꽃잎 깃).
// - 머리 꼭대기에는 꽃을 두지 않는다. 새싹은 머리 꼭대기(top)에서 자람 게이지(새싹과 꽃)가 돋아 헷갈린다(2026-12-31 본편과 맞춤). 슬라임의 작은 흰 꽃은 머리 옆에 있다.
// - 동작의 시각은 core/units-sprout.js 의 선딜에 맞췄다(30스텝이 1초). 화면의 HIT 값: reedPiper { attack: 0.133, skill: 0.333 }, flowerHero { attack: 0.2, skill: 0.4 }.
// - 눈은 공을 얹지 않고 머리 곡면을 따라가는 한 겹의 면(film, 슬라임은 skinFilm)으로 한다. 옆에서 머리 윤곽 밖으로 튀어나오지 않는다.
// - 동작 도구(key, span, squash, film, flatFace, pot)는 models-sprout.js 안의 것과 같은 식이다. 밖으로 나와 있지 않아 여기 작게 다시 두었다.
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
  const hash = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };

  // 새싹 진영의 색. 부대 색(빨강, 파랑, 먹색, 노랑, 하늘)과 겹치지 않게 나무 갈색과 연두만 쓴다
  const BARK = '#a0683c', CUT = '#f0d08e', LEAF = '#6ccf5a', MOSS = '#8fdc6e', DEEP = '#4fb54a', CREAM = '#fff6d8', YOLK = '#ffd84a', PINK = '#ffc2cf';
  // 화분: 아래가 좁은 나무 통과 부대 색 테
  const pot = (k, R, h, rim) => k.add(k.lathe([[0, 0], [R * 0.68, 0], [R * 0.88, h * 0.4], [R, h * 0.95], [R * 0.9, h], [0, h]], 18), BARK).add(k.flatRing(R + rim * 0.3, rim, 22), 'P', [0, h, 0]);

  // 머리 곡면에 붙는 얇은 면. c 머리 가운데, r 반지름, sy 세로 비율, az·el 가운데(도), w·h 반 너비·반 높이(칸). kind 1 이면 눈(반사광을 그린다). base 는 곡면에서 띄우는 높이
  const film = (k, paint, c, r, sy, az, el, w, h, kind = 0, puff = 0.004, base = 0.007) => {
    const n = k.near ? 24 : 12, rows = 3, P = [], N = [], U = [], I = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) {
      const q = i / rows, t = j / n * PI * 2, u = Math.cos(t) * q, v = Math.sin(t) * q, e = el * RAD + v * h / r, a = az * RAD + u * w / r / Math.cos(el * RAD), d = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], up = base + puff * (1 - q * q);
      P.push(c[0] + d[0] * (r + up), c[1] + d[1] * (r * sy + up), c[2] + d[2] * (r + up)); N.push(...d); U.push(u, v, kind); if (i < rows) { const x = i * n + j, y = i * n + (j + 1) % n; I.push(x, y, x + n, y, y + n, x + n); }
    }
    const g = new T.BufferGeometry(); for (const [name, list] of [['position', P], ['normal', N], ['eye', U]]) g.setAttribute(name, new T.Float32BufferAttribute(list, 3)); g.setIndex(I); return k.add(g, paint);
  };
  // 얼굴: 눈(E 마디, 깜빡인다)과 볼. 끝난 뒤의 마디는 H
  const flatFace = (k, c, r, sy, w = 0.042, h = 0.056, az = 28, el = 8) => {
    k.rig.E = [c[0] + r * 0.9, c[1] + Math.sin(el * RAD) * r * sy, c[2]];
    for (const s of [-1, 1]) { k.on('E'); film(k, 'ink', c, r, sy, s * az, el, w, h, 1); k.on('H'); film(k, 'cheek', c, r, sy, s * (az + 20), el - 18, w * 0.9, h * 0.6, 0, 0.002); }
    return k.on('H');
  };
  // 꽃 한 송이를 한 덩이로: 납작한 공의 둘레를 꽃잎 수만큼 올록볼록하게 한다. 꽃잎은 y 축 둘레로 펴지고, cup 만큼 끝이 들린다
  const blossom = (k, R, lobes = 5, thick = 0.3, deep = 0.36, cup = 0.25) => {
    const g = new T.SphereGeometry(R, k.near ? lobes * 4 : lobes * 2, k.near ? 5 : 4).scale(1, thick, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z), m = 1 - deep + deep * Math.abs(Math.cos(Math.atan2(z, x) * lobes / 2)); p.setXYZ(i, x * m, p.getY(i) + d * m * cup, z * m); }
    g.computeVertexNormals(); return g;
  };
  // 꽃술: 작은 반구
  const pip = (k, r, lift = 0.03) => new T.SphereGeometry(r, k.near ? 8 : 5, 3, 0, PI * 2, 0, PI / 2).scale(1, 0.8, 1).translate(0, lift, 0);
  // 작은 잎 하나(삼각형을 아낀 것): 밑동이 원점, +x 로 뻗는다
  const blade = (k, len, wide = 0.55) => new T.SphereGeometry(len / 2, k.near ? 7 : 5, k.near ? 4 : 3).scale(1, 0.22, wide).translate(len / 2, 0, 0);
  // 떠다니는 작은 잎·꽃잎(효과). 몸 가까이에서만 쓴다
  const leafFx = (fx, x, y, z, r, turn, hex = LEAF) => fx('ball', x, y, z, [r * 1.5, r * 0.35, r * 0.8], hex, [turn * 0.6, turn, 20 + turn * 0.3]);
  const teamHex = (s) => { const t = M.TEAMS && M.TEAMS[s.team || 0]; return (t && typeof t.color === 'string' && t.color) || PINK; };

  // ───────── 풀피리꾼: 뒤로 꼬리가 말린 큰 잎 모자(부대 색)와 앞으로 길게 문 갈대 피리. 옆에서 보면 앞뒤로 긴 가락 모양이다 ─────────
  // 잎 모자의 겉면. 공(반지름 HAT_R)의 점을 잎 모양으로 옮긴다: 납작하게 누르고, 뒤쪽은 길고 좁게 빠지며 끝이 들린다
  const HAT_R = 0.37, hatAt = (x, y, z) => { const u = x / HAT_R, back = u < 0 ? u * u : 0; return [x * (u < 0 ? 1 + 0.42 * back : 1 + 0.1 * u * u), (y > 0 ? y * 0.5 : y * 0.14) + HAT_R * (0.62 * back * back - (u > 0 ? 0.04 * u * u : 0)), z * (1 - 0.25 * back)]; };
  // 피리를 든 채 부는 몸짓. on 은 든 정도(0~1), at 은 되풀이 구간 안의 초(잎이 1초마다 되풀이된다), fade 는 잎의 크기.
  // 좌우 흔들림은 동작의 시각이 아니라 걸음의 박자(time, 한 걸음 0.44초)에 맞춘다. 그래서 걷기와 겹쳐도 뒤뚱거림이 어긋나지 않고, 되풀이 이음매에서도 끊기지 않는다
  const PIPER_STEP = 0.44;
  const piping = (p, s, fx, on, at, fade) => {
    const time = (s.time || 0) + (s.seed || 0) * 7.3, walk = s.clip === 'move' || s.moving, sway = -Math.sin(time / PIPER_STEP * PI) * on;
    p.X.rz += on * 32; p.H.rz += on * 12; p.B.rx += sway * (walk ? 7 : 12); p.H.rx += sway * (walk ? 5 : 7); p.B.z += sway * 0.03; p.T.rx -= sway * 5; p.X.ry += sway * 6; if (on > 0.5) p.E.sy = 0.16;
    if (fade > 0) for (let i = 0; i < 4; i++) { const q = (((at + i / 4) % 1) + 1) % 1, c = q * 5 + i * 1.7; leafFx(fx, 0.82 + Math.cos(c) * 0.12 * q, 1.28 + q * 0.5, sway * 0.12 + Math.sin(c) * 0.16 * q, 0.07 * Math.sin(q * PI) * fade, c * 60, i % 2 ? LEAF : DEEP); }
  };
  M.define('reedPiper', {
    name: '풀피리꾼', job: '풀피리 자장가로 둘레의 적을 졸게 한다', line: '잎 모자를 젖혀 쓴 피리꾼', look: '화분의 둥근 알뿌리와 잎 목깃, 뒤로 꼬리가 말린 부대 색 큰 잎 모자, 입에 문 긴 갈대 피리와 끝에 돋은 작은 잎 둘, 부대 색 화분 테와 손', skillName: '자장가',
    r: 0.4, top: 1.06, period: PIPER_STEP, hop: 0.07, lean: 3, dust: 0.16, xParent: 'H', // top 은 몸 가운데의 모자 윗면(자람 게이지가 여기서 돋는다). 꼬리의 꼭지는 이보다 낮다
    rig: { H: [0, 0.5, 0], T: [-0.05, 0.86, 0], X: [0.275, 0.66, 0], A: [0.1, 0.4, 0.2], L: [0.1, 0.4, -0.2] }, dur: { attack: 0.34, skill: 1.7 },
    loop: { skill: [0.4, 1.4] }, // 자장가를 부는 동안(u.lullSong > 0) 화면이 skill 을 hold 로 틀면 이 1초 구간이 이어진다. moving 을 함께 주면 걷기 위에 겹친다(눈보라꾼의 분무와 같은 방식)
    build(k) {
      // 몸: 화분에 든 둥근 알뿌리, 목을 두른 잎 목깃(여섯 장이 밖으로 뻗으며 조금 처진다)
      pot(k.on('B'), 0.32, 0.18, 0.065);
      k.add(k.ball(0.27, [1.03, 0.9, 1.03], 14), MOSS, [0, 0.36, 0]);
      for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * PI * 2; k.add(k.ball(0.15, [1.25, 0.22, 0.78], 7).translate(0.235, 0, 0).rotateZ(-15 * RAD).rotateY(a), i % 2 ? LEAF : DEEP, [0, 0.56, 0]); }
      // 머리와 얼굴. 눈과 볼은 머리 곡면에 붙은 얇은 면이다
      const h = [0.04, 0.7, 0];
      k.on('H').add(k.ball(0.25, [1, 0.95, 1], 16), MOSS, h);
      flatFace(k, h, 0.25, 0.95, 0.044, 0.058, 30, 9);
      film(k, 'ink', h, 0.25, 0.95, 0, -11, 0.036, 0.032, 0, 0.002); // 피리를 문 입
      // 부대 색 큰 잎 모자: 앞은 둥글고 뒤로 길게 빠지며 끝이 들린다. 얼굴이 보이게 뒤로 젖혀 썼다. 잎맥과 꼬리 끝의 짧게 말린 꼭지(머리 위로는 솟지 않는다)
      const tilt = [0, 0, 14], at = k.rig.T;
      { const g = k.ball(HAT_R, [1, 1, 1], 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...hatAt(p.getX(i), p.getY(i), p.getZ(i))); g.computeVertexNormals(); k.on('T').add(g, 'P', at, tilt); }
      const rib = (u, w = 0, out = 1.02) => { const y = Math.sqrt(Math.max(0, 1 - u * u - w * w)); return hatAt(u * HAT_R * out, y * HAT_R * out, w * HAT_R * out); };
      k.add(k.sweep([0.88, 0.5, 0, -0.5, -0.86, -0.98].map((u) => rib(u)), [0.014, 0.02, 0.022, 0.02, 0.016], { steps: 12, round: 6 }), 'Pdark', at, tilt);
      if (k.near) for (const s of [-1, 1]) for (const u of [0.4, -0.05, -0.5]) k.add(k.sweep([rib(u), rib(u - 0.14, s * 0.4), rib(u - 0.3, s * 0.74)], [0.014, 0.012, 0.008], { steps: 6, round: 5 }), 'Pdark', at, tilt);
      { const e = rib(-0.99, 0, 1); k.add(k.sweep([[e[0] + 0.04, e[1] - 0.02, 0], [e[0] - 0.05, e[1] + 0.015, 0], [e[0] - 0.095, e[1] + 0.055, 0], [e[0] - 0.075, e[1] + 0.085, 0]], [0.034, 0.03, 0.024, 0.018], { steps: 8, round: 7 }), DEEP, at, tilt); }
      // 갈대 피리: 입에서 앞 위로 18도(완두콩 사수의 누운 콩깍지와 갈린다). 마디 셋, 나팔 끝, 끝에 음표 대신 돋은 작은 잎 둘. 두 손이 피리를 받친다(손도 X 마디라 피리와 함께 움직인다)
      const piv = k.rig.X, up = [0, 0, 18], put = (g, paint) => k.add(g, paint, piv, up), along = (g, x) => g.rotateZ(-PI / 2).translate(x, 0, 0);
      k.on('X'); put(along(k.tube(0.032, 0.03, 0.66, 10), 0.33), CUT); put(along(k.tube(0.07, 0.033, 0.13, 12), 0.72), CUT); put(along(k.ring(0.068, 0.012, 12).rotateX(PI / 2), 0.785), BARK);
      for (const x of [0.16, 0.36, 0.56]) put(along(k.tube(0.039, 0.039, 0.03, 10), x), BARK);
      if (k.near) for (const x of [0.23, 0.29, 0.43, 0.49]) put(k.ball(0.014, [1, 0.5, 1], 6).translate(x, 0.031, 0), 'ink');
      for (const [s, l] of [[1, 1], [-1, 0.8]]) put(k.ball(0.11 * l, [1.5, 0.26, 0.82], 9).translate(0.12 * l, 0, 0).rotateZ(52 * RAD).rotateX(s * 38 * RAD).translate(0.77, 0.03, s * 0.03), s > 0 ? LEAF : DEEP);
      put(k.ball(0.085, [1.1, 0.95, 0.95], 9).translate(0.2, -0.015, 0.072), 'P'); put(k.ball(0.085, [1.1, 0.95, 0.95], 9).translate(0.43, -0.015, -0.072), 'P');
    },
    idle(p, time) { p.X.rz += Math.sin(time * 2.6) * 3; p.T.rz += Math.sin(time * 2.6 - 0.7) * 2; },
    attack(p, t, s, fx) { // 뺨을 부풀렸다가 짧게 한 음 분다. 놓는 때는 0.133초(선딜 4스텝), 뒤 동작은 0.2초(6스텝). 피리 끝에서 작은 잎이 하나 튄다
      p.X.rz += key(t, [[0, 0], [0.07, -8, 'out'], [0.133, 14, 'in'], [0.24, 5], [0.34, 0]]); p.H.rz += key(t, [[0, 0], [0.07, -6, 'out'], [0.133, 8, 'in'], [0.34, 0]]); p.B.rz += key(t, [[0, 0], [0.07, 5], [0.133, -6, 'in'], [0.34, 0]]);
      squash(p.H, key(t, [[0, 1], [0.07, 1.07, 'out'], [0.14, 0.93, 'in'], [0.34, 1]])); squash(p.B, key(t, [[0, 1], [0.07, 0.94], [0.14, 1.05], [0.34, 1]])); p.T.y += key(t, [[0.1, 0], [0.17, 0.04, 'out'], [0.34, 0]]);
      if (t > 0.133 && t < 0.34) { const q = span(t, 0.133, 0.34), far = s.demo ? 2.2 : 0.3; leafFx(fx, 1.1 + q * far, 0.97 + Math.sin(q * PI) * 0.12 - (s.demo ? q * 0.45 : 0), 0, 0.075 * Math.sin(Math.min(1, q * 1.6) * PI * 0.5) * (s.demo ? 1 : 1 - q * q), q * 300); } // 날아가는 것은 화면이 그린다. 도감(demo)에서만 끝까지 날린다
    },
    skill(p, t, s, fx) { // 자장가: 피리를 높이 들고 0.333초(선딜 10스텝)부터 눈을 감고 분다. 0.4~1.4초가 되풀이 구간이고, 1.4초부터 0.3초 동안 피리를 내린다
      squash(p.B, key(t, [[0, 1], [0.18, 0.9, 'out'], [0.34, 1.06], [0.4, 1]]));
      piping(p, s, fx, key(t, [[0, 0], [0.333, 1, 'back'], [1.4, 1], [1.7, 0]]), t - 0.4, span(t, 0.25, 0.4) * (1 - span(t, 1.4, 1.55)));
    },
  });

  // ───────── 슬라임 영웅: 끝이 살짝 솟은 풀빛 물방울 떡. 몸 아래를 두른 부대 색 꽃잎 깃 여덟 장, 머리 옆의 작은 흰 꽃 하나. 팔다리는 없다 ─────────
  // 머리 꼭대기(끝이 솟은 자리)는 비워 둔다. 화면이 거기서 자람 게이지(새싹과 꽃)를 돋게 하므로, 게이지가 슬라임의 새싹이 된다. top 은 그 끝의 높이다
  // 몸은 돌림꼴 하나(skin)이고 눈·볼·입·윤기 자국은 모두 그 곡면을 따라가는 얇은 면이다. 반투명 재료는 쓰지 않고 밝은 윤기 자국으로 말랑함을 보인다
  const SR = 0.56, SH0 = 0.31, SH1 = 0.52, STIP = 0.15, STOP = SH0 + SH1 + STIP; // 반지름, 가장 넓은 높이, 그 위의 높이, 솟은 끝
  const JELLY = '#8fe070', GLOSS = '#eaffd6', SEED = '#c9955a';
  const slimeRad = (el) => { const u = el * RAD, c = Math.max(0, Math.cos(u)); return SR * (u < 0 ? c ** 0.6 : c * (1 - 0.3 * clamp((el - 50) / 40, 0, 1))); };
  const skin = (az, el) => { const u = el * RAD, s = clamp((el - 48) / 42, 0, 1), r = slimeRad(el), a = az * RAD; return [Math.cos(a) * r, SH0 + (u < 0 ? SH0 : SH1) * Math.sin(u) + STIP * s * s, Math.sin(a) * r]; };
  const skinOut = (az, el) => { if (Math.abs(el) > 89.5) return [0, Math.sign(el), 0]; const p = skin(az, el), a = skin(az + 1, el), b = skin(az, el + 1), n = new T.Vector3(b[0] - p[0], b[1] - p[1], b[2] - p[2]).cross(new T.Vector3(a[0] - p[0], a[1] - p[1], a[2] - p[2])).normalize(); return [n.x, n.y, n.z]; };
  // 몸의 곡면에 붙는 얇은 면. az·el 가운데(도), w·h 반 너비·반 높이(칸). kind 1 이면 눈(반사광을 그린다)
  const skinFilm = (k, paint, az, el, w, h, kind = 0, puff = 0.004, base = 0.007) => {
    const n = k.near ? 24 : 12, rows = 3, P = [], N = [], U = [], I = [], p0 = skin(az, el), p1 = skin(az, el + 1), tall = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]) / RAD, wide = slimeRad(el);
    for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) {
      const q = i / rows, t = j / n * PI * 2, u = Math.cos(t) * q, v = Math.sin(t) * q, e = el + v * h / tall / RAD, a = az + u * w / wide / RAD, c = skin(a, e), d = skinOut(a, e), up = base + puff * (1 - q * q);
      P.push(c[0] + d[0] * up, c[1] + d[1] * up, c[2] + d[2] * up); N.push(...d); U.push(u, v, kind); if (i < rows) { const x = i * n + j, y = i * n + (j + 1) % n; I.push(x, y, x + n, y, y + n, x + n); }
    }
    const g = new T.BufferGeometry(); for (const [name, list] of [['position', P], ['normal', N], ['eye', U]]) g.setAttribute(name, new T.Float32BufferAttribute(list, 3)); g.setIndex(I); return k.add(g, paint);
  };
  // 곡면 위의 가는 띠(입). pt(t) 는 t -1~1 에서 [az, el](도), wide 는 반 너비(도)
  const skinBand = (k, paint, pt, wide, up = 0.012) => {
    const n = k.near ? 14 : 8, P = [], N = [], I = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n * 2 - 1, [a, e] = pt(t), q0 = pt(t - 0.02), q1 = pt(t + 0.02), l = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]), nx = -(q1[1] - q0[1]) / l, ny = (q1[0] - q0[0]) / l, w = wide * (Math.abs(t) > 0.9 ? 0.6 : 1);
      for (const m of [-1, 1]) { const c = skin(a + nx * m * w, e + ny * m * w), d = skinOut(a + nx * m * w, e + ny * m * w); P.push(c[0] + d[0] * up, c[1] + d[1] * up, c[2] + d[2] * up); N.push(...d); }
      if (i < n) { const j = i * 2; I.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I);
    const out = new T.Vector3().crossVectors(new T.Vector3(P[3] - P[0], P[4] - P[1], P[5] - P[2]), new T.Vector3(P[6] - P[0], P[7] - P[1], P[8] - P[2])); if (out.x < 0) g.setIndex(I.map((_, i) => I[i - i % 3 + [0, 2, 1][i % 3]])); return k.add(g, paint);
  };
  // 꽃잎 깃: 여덟 장이 저마다 마디 하나(밑동이 축). 앞(얼굴)과 뒤 한가운데는 비운다
  const PETALS = ['FR', 'FR2', 'FL', 'FL2', 'KR', 'KR2', 'KL', 'KL2'], PET_Y = 0.14, PET_IN = 0.36, petAz = (i) => (i + 0.5) / PETALS.length * PI * 2, petBase = (i) => [Math.cos(petAz(i)) * PET_IN, PET_Y, Math.sin(petAz(i)) * PET_IN];
  const BUD = [0.34, 0.86, 0], HAIR = [66, 52]; // 꽃씨 뭉치가 얹히는 이마 위, 머리 옆 꽃의 자리(az, el)
  const QT = new T.Quaternion(), EU = new T.Euler(), AX = new T.Vector3();
  // 꽃잎 깃의 몸짓은 쓰지 않는 마디 W 에 모아 두었다가(rz 들린 각, rx 팔랑임, sx 크기) beast 에서 한 번에 편다. 그래서 여러 동작이 겹쳐도 더해진다
  const ruff = (p, up, flap = 0, big = 1) => { p.W.rz += up; p.W.rx += flap; p.W.sx *= big; };
  // 꽃잎 한 장: 밑동이 원점, +x 로 len 만큼 뻗는다. wide·thick 는 길이에 대한 너비·두께의 비, cup 은 끝이 들리는 정도
  const petal = (k, len, wide, thick, cup) => { const g = new T.SphereGeometry(len / 2, k.near ? 12 : 7, k.near ? 6 : 4).scale(1, thick, wide).translate(len / 2, 0, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) + x * x / len * cup); } g.computeVertexNormals(); return g; };
  const petals = (fx, s, t, a, b, x, y, z, n, spread, r, rise = 0.5) => { if (t <= a || t >= b) return; const k = span(t, a, b), e = EASE.out(k), hue = [teamHex(s), CREAM, PINK]; for (let i = 0; i < n; i++) { const c = i / n * PI * 2 + i * 0.7; leafFx(fx, x + Math.cos(c) * spread * e, y + k * rise * (0.5 + hash(i)) - k * k * 0.12, z + Math.sin(c) * spread * e, r * (1 - k * k), c * 57 + k * 200, hue[i % 3]); } };
  M.define('flowerHero', {
    name: '슬라임 영웅', job: '지나간 자리에 꽃길을 남기고 둘레의 아군을 꽃 피운다', line: '꽃길을 여는 말랑한 풀빛 슬라임', look: '끝이 살짝 솟은 풀빛 물방울 몸과 밝은 윤기 자국, 큰 두 눈과 볼과 작은 입, 몸 아래를 두른 부대 색 꽃잎 깃 여덟 장, 머리 옆의 작은 흰 꽃', skillName: '활짝 피우기', r: 0.42, top: STOP, period: 0.4,
    // H 는 몸 전체(발밑이 축이라 기울면 젤리처럼 출렁인다), T 는 머리 옆의 꽃, N 은 이마 위의 꽃씨 뭉치(던질 때만 보인다), 꽃잎 깃 여덟 장은 PETALS
    rig: { H: [0, 0.02, 0], T: skin(...HAIR), N: BUD, ...Object.fromEntries(PETALS.map((b, i) => [b, petBase(i)])) },
    extra: { N: 'H', ...Object.fromEntries(PETALS.map((b) => [b, 'B'])) }, dur: { attack: 0.6, skill: 1.2, find: 1.5, appear: 1.1, win: 1.2, die: 2.1 }, loop: { win: [0, 1.2] },
    build(k) {
      // 몸: 돌림꼴 하나. 아래는 떡처럼 퍼지고 위는 물방울처럼 끝이 솟는다
      { const n = k.near ? 30 : 16, m = k.near ? 18 : 10, P = [], N = [], I = [];
        for (let i = 0; i <= m; i++) for (let j = 0; j < n; j++) { P.push(...skin(j / n * 360, -90 + i / m * 180)); N.push(...skinOut(j / n * 360, -90 + i / m * 180)); }
        for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; I.push(a, a + n, b, b, a + n, b + n); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); k.on('H').add(g, JELLY); }
      // 얼굴: 큰 두 눈, 볼, 작은 웃는 입. 싸움 화면은 위에서 내려다보므로 얼굴을 몸의 위쪽 앞에 둔다(올려다보는 얼굴)
      const eyeEl = 30; k.rig.E = [slimeRad(eyeEl) * 0.9, skin(0, eyeEl)[1], 0];
      for (const z of [-1, 1]) { k.on('E'); skinFilm(k, 'ink', z * 24, eyeEl, 0.078, 0.108, 1); k.on('H'); skinFilm(k, 'cheek', z * 48, 13, 0.07, 0.044, 0, 0.002); }
      skinBand(k, 'ink', (t) => [t * 8, 13.5 - (1 - t * t) * 4.2], 1.15);
      // 윤기 자국: 이마 옆의 길쭉한 밝은 면과 작은 점 하나
      skinFilm(k, GLOSS + '!', -52, 56, 0.085, 0.036, 0, 0.002, 0.005); skinFilm(k, GLOSS + '!', -74, 42, 0.026, 0.022, 0, 0.002, 0.005);
      // 머리 옆의 작은 흰 꽃(T): 곡면에 기대어 핀다. 꼭대기는 자람 게이지의 자리라 비운다
      { const at = skin(...HAIR), tip = (g) => g.rotateZ(-(90 - HAIR[1] - 8) * RAD).rotateY(-HAIR[0] * RAD); k.on('T').add(tip(blossom(k, 0.105, 5, 0.34, 0.34, 0.2).translate(0, 0.012, 0)), CREAM, at).add(tip(pip(k, 0.04, 0.03)), YOLK, at); }
      // 꽃씨 뭉치(N): 밝은 갈색 공, 박힌 씨 다섯과 떡잎 둘. 던질 때만 보인다
      k.on('N').add(k.ball(0.1, [1, 0.95, 1], 7), SEED, BUD);
      for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + 0.4, e = i % 2 ? 0.55 : -0.25; k.add(new T.SphereGeometry(0.032, 5, 3), BARK + '!', [BUD[0] + Math.cos(e) * Math.cos(a) * 0.085, BUD[1] + Math.sin(e) * 0.085, BUD[2] + Math.cos(e) * Math.sin(a) * 0.085]); }
      for (const z of [-1, 1]) k.add(blade(k, 0.1).rotateZ(60 * RAD).rotateX(z * 35 * RAD), LEAF, [BUD[0], BUD[1] + 0.08, BUD[2]]);
      // 꽃잎 깃: 부대 색 꽃잎 여덟 장이 몸 아래에서 밖으로 뻗는다. 앞의 것은 얼굴을 가리지 않게 낮고 짧으며, 뒤로 갈수록 길고 깃처럼 선다. 몸보다 넓어 위에서는 꽃 한 송이 가운데에 슬라임이 앉은 꼴이다
      for (let i = 0; i < PETALS.length; i++) { const back = (1 - Math.cos(petAz(i))) / 2; k.on(PETALS[i]).add(petal(k, 0.34 + 0.06 * back, 1.0, 0.28, 0.22).rotateZ((10 + 16 * back) * RAD).rotateY(-petAz(i)), 'P', petBase(i)); }
    },
    idle(p, time) { // 말랑말랑: 숨 쉬듯 부풀었다 꺼지고, 좌우로 느리게 출렁인다. 가끔 혼자 부르르 떤다
      const c = (time * 0.23) % 1, q = span(c, 0.5, 0.64), shake = q > 0 && q < 1 ? Math.sin(q * PI * 4) * (1 - q) : 0;
      squash(p.H, 1 + Math.sin(time * 3.1) * 0.045 - shake * 0.1); p.H.rx += Math.sin(time * 1.55) * 3 + shake * 4; p.T.rz += Math.sin(time * 3.1 - 0.9) * 5; ruff(p, Math.sin(time * 3.1 - 0.6) * 4 + shake * 10, 3);
    },
    move(p, time, s, fx) { // 통통: 납작하게 눌렸다가 길게 늘어나며 튀어 오르고, 떨어지며 다시 늘어났다가 철퍽 퍼진다. 꽃잎 깃은 한 박자 늦게 펄럭인다. 디딘 자리에 꽃잎이 조금 날린다
      const w = time / 0.4, k = w - Math.floor(w), a = span(k, 0.2, 0.94), up = Math.sin(a * PI), rise = a > 0 && a < 1 ? Math.cos(a * PI) : 0;
      p.B.y = up * 0.3; p.B.rz = -5 + rise * 9; squash(p.B, a > 0 && a < 1 ? 0.98 + Math.abs(rise) * 0.24 : key(k < 0.5 ? k : k - 1, [[-0.06, 1.2], [-0.02, 0.74, 'in'], [0.1, 0.66, 'out'], [0.2, 1.2, 'in']])); p.H.rz = -rise * 5; p.E.y = rise * 0.012;
      p.T.rz += rise * 16; ruff(p, -rise * 26 + (a > 0 && a < 1 ? 0 : 14), 4);
      if (k > 0.18 && k < 0.6) { const q = span(k, 0.18, 0.6), hue = [teamHex(s), CREAM, PINK]; for (let i = 0; i < 3; i++) leafFx(fx, -0.2 - q * 0.3 - i * 0.06, 0.06 + Math.sin(q * PI) * (0.14 + i * 0.05), (i - 1) * (0.14 + q * 0.1), 0.075 * (1 - q), q * 240 + i * 90, hue[i]); }
    },
    always(p) { p.N.sx = p.N.sy = p.N.sz = 0.001; }, // 꽃씨 뭉치는 숨겨 두고 attack 이 얹는 동안만 크기를 준다
    attack(p, t, s, fx) { // 꽃씨 뭉치를 이마에 얹고 뒤로 움츠렸다가 몸을 튕겨 쏜다. 놓는 때는 0.2초(선딜 6스텝), 뒤 동작은 0.2초(6스텝)이고 그 뒤는 출렁임이 잦아든다
      squash(p.B, key(t, [[0, 1], [0.13, 0.62, 'out'], [0.2, 1.3, 'in'], [0.3, 0.84], [0.4, 1.08], [0.5, 0.97], [0.6, 1]]));
      p.H.rz += key(t, [[0, 0], [0.13, 20, 'out'], [0.2, -24, 'in'], [0.3, -8], [0.4, 4], [0.6, 0]]); p.B.x += key(t, [[0, 0], [0.13, -0.08, 'out'], [0.2, 0.14, 'in'], [0.34, 0.03], [0.6, 0]]); p.B.y += key(t, [[0.13, 0], [0.2, 0.1, 'out'], [0.3, 0, 'in']]);
      if (t < 0.16) p.E.sy = 0.2; else if (t < 0.34) p.E.sy = 1.12; p.T.rz += key(t, [[0, 0], [0.13, -14], [0.21, 26, 'in'], [0.6, 0]]); ruff(p, key(t, [[0, 0], [0.13, -6, 'out'], [0.21, 24, 'in'], [0.34, -8], [0.6, 0]]), 0, key(t, [[0, 1], [0.13, 1.12, 'out'], [0.22, 1, 'in']]));
      p.N.sx = p.N.sy = p.N.sz = key(t, [[0, 0.001], [0.08, 1, 'back'], [0.2, 1], [0.201, 0.001]]); // 꽃씨 뭉치는 얹고 있는 0.2초까지만 보인다. 날아가는 것은 화면이 그린다
      petals(fx, s, t, 0.2, 0.42, 0.55, 0.7, 0, 4, 0.2, 0.05, 0.2);
      if (s.demo && t >= 0.2 && t < 0.54) { const q = span(t, 0.2, 0.54), y = 0.75 - 0.6 * q + Math.sin(q * PI) * 0.15; fx('ball', 0.5 + 2.4 * q, y, 0, 0.1, SEED); leafFx(fx, 0.42 + 2.4 * q, y + 0.07, 0, 0.05, q * 700); } // 도감(demo)에서만 날아가는 뭉치를 보인다
    },
    skill(p, t, s, fx) { // 활짝 피우기: 눈을 꼭 감고 납작하게 움츠려 파르르 떨다가, 0.4초(선딜 12스텝)에 활짝 부풀어 솟으며 꽃잎 깃이 크게 펴진다. 뒤 동작은 0.267초(8스텝)
      const shut = key(t, [[0, 0], [0.17, 1, 'out'], [0.36, 1], [0.4, 0, 'in']]), bloom = key(t, [[0.37, 0], [0.47, 1, 'back'], [0.9, 1], [1.2, 0]]), buzz = shut * Math.sin(t * 70) * 0.025 * span(t, 0.15, 0.3);
      squash(p.B, key(t, [[0, 1], [0.17, 0.64, 'out'], [0.36, 0.58], [0.44, 1.26, 'out'], [0.56, 0.94], [0.68, 1.06], [0.8, 1], [1.2, 1]]) + buzz); size(p.H, 1 + 0.17 * bloom); p.B.y += key(t, [[0.38, 0], [0.5, 0.26, 'out'], [0.68, 0, 'in']]);
      p.H.rz += key(t, [[0, 0], [0.17, 6], [0.4, -4], [0.5, 8, 'out'], [0.9, 5], [1.2, 0]]); if (shut > 0.4) p.E.sy = 0.16; else if (bloom > 0.5) p.E.sy = 0.24; // 힘줄 때 꼭 감고, 피우는 동안은 웃는 눈
      ruff(p, -shut * 8 - bloom * 16 + Math.sin(t * 11) * 5 * bloom, 0, (1 + 0.12 * shut) * (1 + 0.42 * bloom)); size(p.T, 1 + bloom * 0.5); p.T.rz += Math.sin(t * 11) * 8 * bloom;
      if (t > 0.4 && t < 1.0) { const q = span(t, 0.4, 1.0); fx('zone', 0, 0, 0, 0.5 + 0.35 * EASE.out(q), PINK, [0.4 * (1 - q)]); }
      petals(fx, s, t, 0.4, 1.1, 0, 0.35, 0, 12, 0.85, 0.068, 1.0); petals(fx, s, t, 0.4, 0.9, 0, STOP + 0.25, 0, 5, 0.25, 0.06, 0.2);
    },
    find(p, t, s) { // 길게 늘어나 솟으며 숨은 쪽으로 돌아 몸을 기울여 가리킨다
      const turn = s.aim === undefined ? 0 : (((s.aim - (s.yaw || 0)) / RAD + 540) % 360 + 360) % 360 - 180, on = key(t, [[0, 0], [0.16, 1, 'back'], [1.2, 1], [1.5, 0]]); p.root.ry += turn * key(t, [[0.1, 0], [0.3, 1, 'out'], [1.28, 1], [1.5, 0]]);
      p.B.y += key(t, [[0.02, 0], [0.12, 0.17, 'out'], [0.24, 0, 'in']]); squash(p.B, key(t, [[0, 1], [0.06, 0.8], [0.16, 1.3, 'out'], [0.3, 1.16], [1.2, 1.16], [1.5, 1]])); p.H.rz -= on * 13 + Math.sin(t * 9) * 2 * on; p.E.sy = 1 + 0.2 * on; ruff(p, on * 22); p.T.rz -= on * 14;
    },
    appear(p, t, s, fx) { // 꽃잎 더미가 부풀고, 그 속에서 튀어나와 철퍽 내려앉아 출렁인다
      petals(fx, s, t, 0, 0.5, 0, 0.1, 0, 9, 0.3, 0.14, 0.3);
      size(p.root, key(t, [[0.28, 0.001], [0.46, 1.06, 'out'], [0.6, 1]])); p.B.y += key(t, [[0.28, 0], [0.5, 0.75, 'out'], [0.74, 0, 'in']]); p.B.ry += key(t, [[0.28, -360], [0.7, 0, 'out']]); squash(p.B, key(t, [[0.3, 1.25], [0.7, 1.12], [0.77, 0.6, 'out'], [0.9, 1.12], [1.0, 0.95], [1.1, 1]]));
      ruff(p, key(t, [[0.28, 60], [0.6, 30], [0.77, -24, 'in'], [0.9, 12], [1.1, 0]])); petals(fx, s, t, 0.3, 0.8, 0, 0.3, 0, 12, 0.75, 0.11, 0.7); petals(fx, s, t, 0.74, 1.05, 0, 0.06, 0, 8, 0.55, 0.09, 0.2);
    },
    win(p, t, s, fx) { // 두 번 통통 뛰고, 두 번째에는 한 바퀴 돈다. 꽃잎 깃이 펄럭인다
      const n = t < 0.6 ? 0 : 1, k = (t % 0.6) / 0.6, a = span(k, 0.18, 0.86), up = Math.sin(a * PI), v = a > 0 && a < 1 ? Math.cos(a * PI) : 0, hue = [teamHex(s), CREAM, PINK]; p.B.y = up * (n ? 0.62 : 0.42); p.B.ry = n ? EASE.io(a) * 360 : Math.sin(k * PI) * 12; squash(p.B, k < 0.18 ? 0.68 + k : k > 0.88 ? 0.72 : 1 + Math.abs(v) * 0.22); p.E.sy = up > 0.25 ? 0.24 : 1;
      ruff(p, -v * 30 + up * 12, 5, 1 + up * 0.15); p.T.rz += v * 18;
      for (let i = 0; i < 6; i++) { const q = (t / 1.2 + i / 6) % 1, c = i * 2.4; leafFx(fx, Math.cos(c) * (0.35 + q * 0.45), 0.5 + q * 1.2, Math.sin(c) * (0.35 + q * 0.45), 0.085 * Math.sin(q * PI), c * 57 + t * 200, hue[i % 3]); }
    },
    beast(p, time, t, s, clip) { // 맞으면 젤리처럼 부르르 떨고, 어지러우면 반쯤 퍼져 흐느적거린다. 끝으로 꽃잎 깃의 몸짓을 편다
      if (clip === 'hit') { const a = key(t, [[0, 0], [0.05, 1, 'out'], [0.3, 0]]); squash(p.H, 1 + Math.sin(t * 46) * 0.1 * a); p.H.rx += Math.sin(t * 46) * 5 * a; ruff(p, -a * 22); p.T.rz += a * 20; }
      if (clip === 'stun') { const a = Math.sin(t * 13 - 1.6); squash(p.H, 0.84 + a * 0.04); ruff(p, -16, 6); p.T.rz += 16 + a * 8; }
      const g = p.W, phase = time * 6;
      for (let i = 0; i < PETALS.length; i++) { const o = p[PETALS[i]], az = petAz(i); QT.setFromAxisAngle(AX.set(-Math.sin(az), 0, Math.cos(az)), (g.rz + Math.sin(phase + i * 2.1) * g.rx) * RAD); EU.setFromQuaternion(QT, 'YZX'); o.rx += EU.x / RAD; o.ry += EU.y / RAD; o.rz += EU.z / RAD; size(o, g.sx); }
    },
    faint(p, t, s, fx) { // 한 번 출렁이고는 스르르 녹아 납작한 웅덩이가 되고, 꽃잎과 함께 사라진다
      const melt = key(t, [[0.22, 0], [1.25, 1, 'io']]), wob = Math.sin(t * 9) * 0.04 * (1 - melt);
      p.H.sy = key(t, [[0, 1], [0.08, 0.8, 'out'], [0.22, 1.08]]) * (1 - 0.84 * melt) + wob; p.H.sx = p.H.sz = (1 + (1 - p.H.sy) * 0.3) * (1 + 0.32 * melt); p.H.rx = Math.sin(t * 7) * 6 * (1 - melt);
      p.E.sy = 0.2; p.E.sz = 1.25; ruff(p, key(t, [[0, 0], [0.1, 20, 'out'], [0.3, -10], [1.25, -30]]), 3 * (1 - melt), Math.max(0.001, 1 - melt * 1.3)); // 꽃잎 깃은 시들어 웅덩이에 잠긴다
      if (t > 0.9 && t < 1.7) for (let i = 0; i < 3; i++) { const q = ((t - 0.9) * 1.6 + i / 3) % 1, c = i * 2.2 + 0.5; fx('ball', Math.cos(c) * 0.3, 0.1 + q * 0.14, Math.sin(c) * 0.3, 0.05 * Math.sin(q * PI) * (1 - span(t, 1.5, 1.7)), JELLY); } // 웅덩이에서 방울이 뽀글 올라온다
      size(p.root, Math.max(0.001, 1 - EASE.in(span(t, 1.65, 1.95)))); petals(fx, s, t, 1.65, 2.1, 0, 0.15, 0, 12, 0.65, 0.13, 0.6);
    },
  });
})();
