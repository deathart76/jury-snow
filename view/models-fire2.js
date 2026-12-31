// Jury Snow! 불꽃 진영의 유닛 모형 둘째 파일. view/models-fire.js 다음에 읽는다(SnowModels.define 으로 병종을 더한다).
// - 기준은 models-fire.js 머리말과 같다: 앞 +x, 위 +y, 오른쪽 +z, 단위는 칸, 원점은 발밑. 머리 위 한가운데는 불길 게이지 자리라 비운다.
// - 불의 색은 흰 노랑(FIRE)과 속불(CORE) 둘뿐이다. 주황·빨강은 부대의 색이라 고정색으로 쓰지 않는다.
// - "숯 원통 몸에 소품만 바꾼 꼴"을 피한다: 병종마다 몸의 생김(역삼각 가슴, 봉수대 탑, 수레)이 다르다.
// - 눈은 공을 얹지 않고 얼굴 곡면을 따라가는 한 겹의 면(film)이다. 옆에서 봐도 튀어나오지 않는다.
// - 동작 도구(key, span, squash, size, puffs, mask, dish, film)는 models-fire.js 안의 것과 같은 식이다. 밖으로 나와 있지 않아 여기 다시 두었다.
// - 맞는 때(초)는 core/units-fire.js 의 선딜(스텝/30)이다. 병종 머리 주석에 적었다.
(() => {
  'use strict';
  const M = window.SnowModels, T = window.THREE;
  if (!M || !M.define || !T) return;
  const K = M.kit || {}, PI = Math.PI, RAD = PI / 180;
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
  // 마디 자세 o(축 c)를 점 v 에 적용한 자리(models.js 의 carry 와 같다)
  const carry = (o, c, v, to = [0, 0, 0]) => {
    let x = (v[0] - c[0]) * o.sx, y = (v[1] - c[1]) * o.sy, z = (v[2] - c[2]) * o.sz, a = o.rx * RAD, u, C = Math.cos(a), S = Math.sin(a);
    u = y * C - z * S; z = y * S + z * C; y = u; a = o.rz * RAD; C = Math.cos(a); S = Math.sin(a); u = x * C - y * S; y = x * S + y * C; x = u; a = o.ry * RAD; C = Math.cos(a); S = Math.sin(a); u = x * C + z * S; z = -x * S + z * C; x = u;
    to[0] = x + c[0] + o.x; to[1] = y + c[1] + o.y; to[2] = z + c[2] + o.z; return to;
  };

  // 불꽃 진영의 색. 주황·빨강은 쓰지 않는다
  const CHAR = '#3a3340', BROWN = '#5a3a2a', LOG = '#7a4e2c', TIN = '#8d93a6', CREAM = '#f3e6c8', CUT = '#e8cf98', FIRE = '#ffe27a', CORE = '#fffbe6', ASH = '#b9b2bd';
  const FK = window.SnowFireKit; // 공통 틀(models-fire-kit.js)
  // 얼굴판: 머리 앞쪽 굴곡을 따르는 얕은 구면 조각(어두운 머리 위에서 눈이 보이게). lift 는 가운데를 위로 올리는 각(라디안)
  const mask = (k, c, r, paint, sy = 1, wide = 1.6, tall = 0.9, lift = 0.09, pad = 1.012) => { k.on('H'); return k.add(new T.SphereGeometry(r * pad, 18, 10, PI - wide / 2, wide, Math.max(0, PI / 2 - lift - tall / 2), tall).scale(1, sy, 1), paint, c); };
  // 곡면을 따라가는 한 겹의 면. az·el 가운데(도), w·h 반 너비·반 높이(칸). kind 1 이면 셰이더가 까만 눈과 반사광을 그린다
  const film = (k, paint, c, r, sy, az, el, w, h, kind = 0, puff = 0.004) => {
    const n = k.near ? 24 : 12, rows = 3, P = [], N = [], U = [], I = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) {
      const q = i / rows, t = j / n * PI * 2, u = Math.cos(t) * q, v = Math.sin(t) * q, e = el * RAD + v * h / r, a = az * RAD + u * w / r / Math.cos(el * RAD), d = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], up = 0.007 + puff * (1 - q * q);
      P.push(c[0] + d[0] * (r + up), c[1] + d[1] * (r * sy + up), c[2] + d[2] * (r + up)); N.push(...d); U.push(u, v, kind); if (i < rows) { const x = i * n + j, y = i * n + (j + 1) % n; I.push(x, y, x + n, y, y + n, x + n); }
    }
    const g = new T.BufferGeometry(); for (const [name, list] of [['position', P], ['normal', N], ['eye', U]]) g.setAttribute(name, new T.Float32BufferAttribute(list, 3)); g.setIndex(I); return k.add(g, paint);
  };
  // 둥근 덮개: 공의 한쪽을 덮는 동그란 조각. 가운데가 앞에서 위로 el 도, 반각 half 도. back 이면 가운데가 뒤로 기운 정수리 쪽(el 은 수직에서 뒤로 누운 각)
  const cap = (k, c, r, paint, el, half, sy = 1, top = false) => k.add(new T.SphereGeometry(r, 22, 8, 0, PI * 2, 0, half * RAD).rotateZ(top ? el * RAD : -(90 - el) * RAD).scale(1, sy, 1), paint, c);
  // 머리 하나: 둥근 머리, 얼굴판, 곡면을 따르는 눈과 볼. 눈 마디(E)의 자리도 정한다. 끝나면 마디는 H
  const head = (k, c, r, { sy = 0.96, skin = CHAR, plate = CREAM, eye = 1, wide = 1.6, tall = 0.9, gap = 27, el = 3, lift = 0.09, cheek = true, out = 20 } = {}) => {
    k.on('H').add(k.ball(r, [1, sy, 1], 16), skin, c); if (plate) mask(k, c, r, plate, sy, wide, tall, lift);
    k.rig.E = [c[0] + r * 0.9, c[1] + 0.02, c[2]]; const R = r * 1.014;
    for (const s of [-1, 1]) { k.on('E'); film(k, 'ink', c, R, sy, s * gap, el, 0.175 * r * eye, 0.23 * r * eye, 1); k.on('H'); if (cheek) film(k, 'cheek', c, R, sy, s * (gap + out), el - 17, 0.16 * r, 0.11 * r, 0, 0.002); }
    return k.on('H');
  };
  // 받침 접시(어두운 접시). 불꽃 진영의 발밑
  const dish = (k, R) => k.on('B').add(k.lathe([[0, 0], [R * 0.72, 0], [R * 0.95, 0.06], [R, 0.1], [R * 0.86, 0.09], [0, 0.07]], 22), CHAR);
  // 불꽃 한 송이: 매끈한 물방울. 아래는 속불(CORE), 위는 흰 노랑(FIRE). 밑동이 at. 테두리는 없다
  const flame = (k, at, r, h, n = 12) => k.add(k.lathe([[0, 0], [r * 0.58, h * 0.04], [r * 0.92, h * 0.17], [r, h * 0.3], [r * 0.93, h * 0.4]], n), CORE + '!', at).add(k.lathe([[r * 0.93, h * 0.4], [r * 0.7, h * 0.6], [r * 0.38, h * 0.8], [r * 0.13, h * 0.94], [0, h]], n), FIRE + '!', at);
  // 불티: 불 가까이에서 위로 오르는 작은 알갱이 n 개
  const sparks = (fx, time, x, y, z, n, spread, r) => { for (let i = 0; i < n; i++) { const k = (time * 1.9 + i / n + hash(i)) % 1, c = i * 2.4 + Math.floor(time * 1.9 + i / n + hash(i)); fx('puff', x + Math.cos(c) * spread * k, y + k * spread * 2.2, z + Math.sin(c) * spread * k, r * (1 - k) * (0.6 + hash(i + 5) * 0.6), FIRE); } };

  // ───────── 횃불싸움꾼: 어깨가 넓은 역삼각 가슴(부대 색 싸움옷), 앞으로 내지른 굵은 횃불, 뒤로 날리는 머리띠 꼬리 ─────────
  // 맞는 때: 평타 0.167초(선딜 5스텝, 끝 0.34초), 횃불 휘두르기 0.267초(선딜 8스텝, 끝 0.56초)
  // 화면이 넘겨 줄 값: s.streak(달아오른 겹 0~4. 관찰의 heat). 겹마다 횃불의 불이 커지고 불티가 는다
  const TORCH = { hand: [0.3, 0.74, 0.5], dir: [Math.cos(50 * RAD), Math.sin(50 * RAD)] }; TORCH.at = (d) => [TORCH.hand[0] + TORCH.dir[0] * d, TORCH.hand[1] + TORCH.dir[1] * d, TORCH.hand[2]]; TORCH.fire = [TORCH.at(0.7)[0] + 0.01, TORCH.at(0.7)[1] + 0.06, 0.5];
  M.define('torcher', {
    name: '횃불싸움꾼', job: '쓰러뜨릴수록 달아올라 빨라진다', line: '횃불을 내지르는 싸움꾼', look: '어깨가 넓은 역삼각 몸과 부대 색 싸움옷, 앞으로 내지른 굵은 횃불(겹이 쌓일수록 불이 커진다), 뒤로 날리는 부대 색 머리띠 꼬리', skillName: '횃불 휘두르기',
    r: 0.48, top: 1.38, flameAt: FK.hairAt([0.03, 1.12, 0], 0.27, 0.96), period: 0.3, hop: 0.1, lean: 12, dust: 0.2, xParent: 'A',
    rig: { H: [0.02, 0.92, 0], A: [0, 0.76, 0.4], L: [0, 0.74, -0.4], X: TORCH.fire, T: [-0.245, 1.13, 0] }, dur: { attack: 0.34, skill: 0.56 },
    build(k) {
      // 몸: 접시 위의 좁은 허리에서 넓은 어깨로 벌어진다. 허리 위는 통째로 부대 색 싸움옷, 허리에 새끼줄
      dish(k, 0.42).add(k.lathe([[0, 0.07], [0.25, 0.07], [0.29, 0.2], [0.31, 0.42], [0, 0.44]], 18), FIRE);
      k.add(k.lathe([[0.3, 0.36], [0.33, 0.42], [0.43, 0.68], [0.42, 0.8], [0.32, 0.9], [0.14, 0.95], [0, 0.96]], 20), 'P').add(k.flatRing(0.315, 0.04, 22), CUT, [0, 0.39, 0]);
      // 머리: 숯 머리와 얼굴판, 이마를 두른 머리띠. 매듭과 두 갈래 꼬리(T 마디)가 뒤로 날린다
      // 얼굴은 카메라 쪽(위)을 올려다본다: 얼굴판과 눈을 올리고, 머리띠는 이마 위로 뒤로 젖혀 쓴 부대 색 두건이 되어 정수리를 덮는다
      const c = [0.03, 1.12, 0], R = 0.27; head(k, c, R, { el: 24, lift: 0.5, tall: 1.5, wide: 1.9, eye: 1.12, gap: 26, skin: FIRE, plate: CORE });
      const tilt = 28, rim = 52, on = (d, h) => [c[0] - Math.sin(tilt * RAD) * h + Math.cos(tilt * RAD) * d, c[1] + Math.cos(tilt * RAD) * h + Math.sin(tilt * RAD) * d, 0]; // 두건의 축(뒤로 28도)을 따른 자리
      FK.tuft(k.on('H'), c, R, 0.96); // 두건은 띠만 남기고 불꽃 머리칼의 밑동이 솟는다
      k.add(k.flatRing(R * 1.03 * Math.sin(rim * RAD), 0.05, 24), 'P', on(0, R * 1.03 * Math.cos(rim * RAD)), [0, 0, tilt]).add(k.ball(0.065, [1, 1, 1], 8), 'P', [-0.245, 1.13, 0]);
      k.on('T'); for (const z of [-1, 1]) k.add(k.sweep([[-0.25, 1.13, z * 0.02], [-0.42, 1.19, z * 0.09], [-0.62, 1.1, z * 0.16]], [0.03, 0.048, 0.022], { steps: 7, round: 7, wide: 1.9 }), 'P');
      // 오른팔과 횃불: 손(부대 색 주먹)이 자루를 쥔다. 자루는 앞 위로 50도, 끝에 그을린 솜뭉치, 그 위의 불이 X 마디
      k.on('A').add(k.sweep([[0, 0.76, 0.4], [0.14, 0.7, 0.5], [0.28, 0.73, 0.5]], [0.115, 0.1, 0.09], { steps: 6, round: 9 }), FIRE);
      k.add(k.tube(0.045, 0.05, 0.86, 9), LOG, TORCH.at(0.22), [0, 0, -40]).add(k.tube(0.07, 0.06, 0.1, 10), CUT, TORCH.at(0.57), [0, 0, -40]).add(k.ball(0.115, [1, 1.12, 1], 12), CHAR, TORCH.at(0.68), [0, 0, -40]);
      k.mitt(TORCH.hand, 1, [0, 0, 40], 1.3);
      k.on('X').add(k.lathe([[0, 0], [0.065, 0.02], [0.1, 0.08], [0.085, 0.15], [0.04, 0.23], [0, 0.27]], 10), FK.WICK, TORCH.fire); // 단단한 심지는 작게(붉고 테두리 없음). 그 둘레의 큰 불은 반투명 효과다(always)
      // 왼팔: 가슴 앞에 올린 주먹
      k.on('L').add(k.sweep([[0, 0.74, -0.4], [0.12, 0.62, -0.5], [0.26, 0.62, -0.46]], [0.115, 0.1, 0.09], { steps: 6, round: 9 }), FIRE).mitt([0.28, 0.62, -0.46], -1, [0, 0, 30], 1.3);
    },
    after(p, time, s, fx) { // 횃불의 불: 늘 일렁이고, 겹(0~4)마다 커진다. 달리면 뒤로 눕는다
      const n = clamp(s.streak || 0, 0, 4), f = Math.sin(time * 23) * 0.07 + Math.sin(time * 37 + 1) * 0.04, moving = s.clip === 'move' || s.moving;
      size(p.X, 1 + n * 0.2); p.X.sy *= 1 + f; p.X.sx *= 1 - f * 0.6; p.X.sz *= 1 - f * 0.6; p.X.rz += Math.sin(time * 13) * 7 + (moving ? 22 : 0);
      p.T.rz += Math.sin(time * (moving ? 19 : 3)) * (moving ? 9 : 4) + (moving ? 10 : -12);
      const rig = M.UNITS.torcher.rig, dead = s.clip === 'die', out = dead ? Math.max(0, 1 - span(s.t || 0, 0, 0.18)) : 1; // 쓰러지면 횃불부터 꺼진다
      FK.blaze(p, time, s, fx, FK.hairAt([0.03, 1.12, 0], 0.27, 0.96), 0.5, 0.72, rig);
      if (out > 0.02) FK.lick(fx, FK.carry(p, rig, ['A'], [TORCH.fire[0], TORCH.fire[1] - 0.06, TORCH.fire[2]]), 0.46 * p.X.sx * out, 0.68 * p.X.sy * out, time, (s.seed || 0) + 2, { sheets: 1, lean: moving ? 22 : 0 });
      if (n > 0 && (!s.clip || s.clip === 'idle' || s.clip === 'move')) sparks(fx, time, TORCH.fire[0], TORCH.fire[1] + 0.2 + p.B.y, TORCH.fire[2], n + 1, 0.1 + n * 0.035, 0.035 + n * 0.006);
    },
    idle(p, time) { p.A.rz += Math.sin(time * 2.6) * 3; p.L.y += Math.sin(time * 5.2) * 0.012; p.B.rz -= 3; },
    attack(p, t, s, fx) { // 횃불 내려치기: 짧게 젖혔다 앞 아래로 찍는다. 맞는 때는 0.167초(선딜 5스텝), 끝은 0.34초(후딜 5스텝)
      p.A.rz += key(t, [[0, 0], [0.09, 46, 'out'], [0.167, -58, 'in'], [0.24, -46], [0.34, 0]]); p.A.x += key(t, [[0, 0], [0.09, -0.08], [0.167, 0.2, 'in'], [0.34, 0]]); p.A.y += key(t, [[0, 0], [0.09, 0.1, 'out'], [0.167, -0.02, 'in'], [0.34, 0]]);
      p.L.x += key(t, [[0, 0], [0.09, 0.08], [0.167, -0.14, 'in'], [0.34, 0]]);
      p.B.rz += key(t, [[0, 0], [0.09, 8, 'out'], [0.167, -15, 'in'], [0.24, -10], [0.34, 0]]); p.B.x += key(t, [[0, 0], [0.167, 0.14, 'in'], [0.24, 0.1], [0.34, 0]]); squash(p.B, key(t, [[0, 1], [0.09, 1.05], [0.167, 0.92, 'in'], [0.34, 1]]));
      puffs(fx, t, 0.167, 0.32, 1.0, 0.38, 0.4, 5, 0.26, 0.07, FIRE);
    },
    skill(p, t, s, fx) { // 횃불 휘두르기: 오른쪽 뒤로 틀었다가 앞을 가로질러 크게 한 번. 맞는 때는 0.267초(선딜 8스텝), 끝은 0.56초(후딜 8스텝)
      const turn = key(t, [[0, 0], [0.15, -72, 'out'], [0.2, -72], [0.267, 8, 'in'], [0.33, 78, 'lin'], [0.42, 66], [0.56, 0]]);
      p.B.ry += turn * 0.75; p.A.ry += turn * 0.5; p.A.rz += key(t, [[0, 0], [0.15, -22, 'out'], [0.4, -22], [0.56, 0]]); p.A.y += key(t, [[0, 0], [0.15, 0.06], [0.56, 0]]);
      p.B.rz += key(t, [[0, 0], [0.15, 6], [0.267, -10, 'in'], [0.42, -8], [0.56, 0]]); squash(p.B, key(t, [[0, 1], [0.15, 0.9, 'out'], [0.267, 1.05, 'in'], [0.56, 1]])); p.L.x += key(t, [[0, 0], [0.15, 0.1], [0.3, -0.16], [0.56, 0]]);
      // 불 자취: 지나간 부채꼴(좌우 45도)에 흰 노랑 알갱이가 남는다
      if (t > 0.21 && t < 0.52) { const head = key(t, [[0.21, -50], [0.34, 50, 'lin']]), fade = 1 - span(t, 0.34, 0.52); for (let i = 0; i < 9; i++) { const a = (head - i * 11) * RAD; if (a < -52 * RAD) break; const R = 1.05 + (i % 3) * 0.42; fx('puff', Math.cos(a) * R, 0.7 + Math.sin(i * 1.7) * 0.12, -Math.sin(a) * R, (0.17 - i * 0.014) * fade, i % 2 ? CORE : FIRE); } }
    },
    fall(p, t) { size(p.X, Math.max(0.001, 1 - span(t, 0, 0.18))); }, // 쓰러지면 불부터 꺼진다
  });

  // ───────── 봉화지기: 몸이 곧 작은 봉수대(아래가 넓은 돌 굴뚝). 아궁이 구멍으로 얼굴을 내밀고, 머리 위 불길 게이지가 봉화의 불이 된다 ─────────
  // 맞는 때: 평타(불씨 던지기) 0.133초(선딜 4스텝, 끝 0.34초), 봉화 올리기 0.667초(선딜 20스텝, 끝 0.95초)
  M.define('beaconKeeper', {
    name: '봉화지기', job: '봉화를 올려 고른 곳을 밝힌다', line: '걸어 다니는 작은 봉수대', look: '아래가 넓은 크림색 돌 굴뚝 몸, 벌어진 부대 색 굴뚝 테와 밑동 고리, 둥근 숯색 아궁이 테 안으로 내민 얼굴, 부대 색 손', skillName: '봉화 올리기',
    r: 0.42, top: 1.22, period: 0.4, hop: 0.08, lean: 5, dust: 0.2, xParent: 'A',
    rig: { H: [0.2, 0.58, 0], A: [0.1, 0.5, 0.42], L: [0.1, 0.5, -0.42], X: [0.2, 0.62, 0.47] }, dur: { attack: 0.34, skill: 0.95 },
    build(k) {
      // 굴뚝: 아래가 넓고 위로 좁아진다. 꼭대기는 벌어진 부대 색 테(위에서 보면 넓은 고리), 속은 숯과 불씨
      k.on('B').add(k.lathe([[0, 0], [0.4, 0], [0.425, 0.05], [0.41, 0.12], [0.345, 0.6], [0.29, 0.96], [0, 0.97]], 22), CREAM);
      k.add(k.lathe([[0.28, 0.86], [0.3, 0.9], [0.33, 0.98], [0.385, 1.1], [0.39, 1.17], [0.36, 1.2], [0.31, 1.18], [0.28, 1.1], [0, 1.09]], 22), 'P');
      k.add(k.tube(0.27, 0.27, 0.02, 16), CHAR, [0, 1.1, 0]).add(k.ball(0.13, [1, 0.3, 1], 8), FK.WICK, [0, 1.11, 0]);
      k.add(k.flatRing(0.405, 0.06, 26), 'P', [0, 0.1, 0]);
      if (k.near) for (const [y, R] of [[0.36, 0.379], [0.72, 0.328]]) k.add(k.flatRing(R, 0.008, 24), CUT + '!', [0, y, 0]); // 돌을 쌓은 줄눈
      // 아궁이 구멍과 얼굴: 둥근 숯 머리가 굴뚝 곡면에서 조금만 내민다
      // 굴뚝과 같은 크림색의 둥근 얼굴이 조금 내밀고, 그 둘레를 고른 굵기의 숯색 고리 하나가 두른다(둥근 아궁이의 테. 숯색 얼룩이 따로 떨어져 보이지 않게 머리는 크림색이다)
      const c = [0.2, 0.58, 0], R = 0.275, EL = 20, HALF = 42;
      head(k, c, R, { sy: 1, skin: FIRE, plate: null, gap: 22, el: 24, eye: 0.95, out: 8 });
      k.add(k.ring(R * Math.sin(HALF * RAD), 0.03, 26).rotateY(PI / 2), CHAR, [c[0] + Math.cos(EL * RAD) * Math.cos(HALF * RAD) * R, c[1] + Math.sin(EL * RAD) * Math.cos(HALF * RAD) * R, 0], [0, 0, EL]);
      // 손: 오른손에 던질 불씨(X), 왼손은 옆
      k.on('A').mitt([0.14, 0.48, 0.45], 1, [0, 0, 30], 0.95);
      k.on('X').add(k.ball(0.075, [1, 1, 1], 9), FIRE + '!', [0.2, 0.62, 0.47]).add(k.ball(0.045, [1, 1, 1], 7), CORE + '!', [0.2, 0.6, 0.47]);
      k.on('L').mitt([0.14, 0.48, -0.45], -1, [0, 0, 20], 0.95);
    },
    after(p, time, s, fx) { if (s.clip !== 'die') FK.lick(fx, FK.carry(p, M.UNITS.beaconKeeper.rig, [], [0, 1.1, 0]), 0.42, 0.5, time, s.seed || 0, { sheets: 2, lean: s.moving || s.clip === 'move' ? 25 : 0 }); }, // 굴뚝 속의 불(머리 위 불길 게이지가 여기서 자란다)
    idle(p, time) { p.H.ry = 0; p.H.rz = Math.sin(time * 1.3) * 3; p.A.y += Math.sin(time * 2.6) * 0.02; }, // 고개는 돌리지 않고 까딱이기만 한다
    attack(p, t, s, fx) { // 불씨 던지기: 짧게 젖혔다 던진다. 놓는 때는 0.133초(선딜 4스텝), 끝은 0.34초(후딜 6스텝)
      p.A.rz += key(t, [[0, 0], [0.07, 55, 'out'], [0.133, -40, 'in'], [0.22, -25], [0.34, 0]]); p.A.x += key(t, [[0, 0], [0.07, -0.1], [0.133, 0.24, 'in'], [0.34, 0]]); p.A.y += key(t, [[0, 0], [0.07, 0.16], [0.133, 0.08], [0.34, 0]]);
      size(p.X, key(t, [[0.125, 1], [0.133, 0.001], [0.25, 0.001], [0.33, 1, 'back']]));
      p.B.rz += key(t, [[0, 0], [0.07, 6], [0.133, -10, 'in'], [0.34, 0]]); squash(p.B, key(t, [[0, 1], [0.07, 1.04], [0.133, 0.94, 'in'], [0.34, 1]]));
      puffs(fx, t, 0.133, 0.3, 0.5, 0.7, 0.45, 3, 0.12, 0.05, FIRE);
    },
    skill(p, t, s, fx) { // 봉화 올리기: 움츠려 모았다가 두 손을 번쩍 들며 굴뚝에서 불기둥을 쏘아 올린다. 올리는 때는 0.667초(선딜 20스텝), 끝은 0.95초(후딜 8스텝)
      squash(p.B, key(t, [[0, 1], [0.45, 0.82, 'out'], [0.6, 0.8], [0.667, 1.14, 'in'], [0.8, 0.97], [0.95, 1]]));
      for (const [o, z] of [[p.A, 1], [p.L, -1]]) { o.y += key(t, [[0, 0], [0.45, -0.08, 'out'], [0.6, -0.08], [0.667, 0.62, 'in'], [0.82, 0.55], [0.95, 0]]); o.z += z * key(t, [[0, 0], [0.45, -0.04], [0.667, 0.1, 'in'], [0.95, 0]]); o.rz += key(t, [[0.6, 0], [0.667, 60, 'in'], [0.82, 50], [0.95, 0]]); }
      p.H.rz += key(t, [[0, 0], [0.45, -8], [0.667, 16, 'in'], [0.82, 12], [0.95, 0]]);
      if (t < 0.6) for (let i = 0; i < 4; i++) { const q = (t * 2.4 + i / 4) % 1, c = i * 1.9 + t * 3; fx('puff', Math.cos(c) * 0.5 * (1 - q), 1.2 + (1 - q) * 0.3, Math.sin(c) * 0.5 * (1 - q), 0.05 * Math.sin(q * PI), FIRE); } // 불씨가 굴뚝으로 모인다
      if (t > 0.667) { const q = span(t, 0.667, 0.95); for (let i = 0; i < 6; i++) { const h = q * (1.9 - i * 0.22); fx('ball', Math.sin(i * 2.1) * 0.05, 1.25 + h, Math.cos(i * 1.7) * 0.05, [0.16 - i * 0.018, 0.3 - i * 0.03, 0.16 - i * 0.018].map((v) => v * (1 - q * q)), i ? FIRE : CORE); } }
    },
  });

  // ───────── 불꽃놀이 수레: 바퀴 둘 달린 수레에 비스듬히 선 굵은 통 다발, 뒤에서 미는 작은 숯 일꾼. 가로로 가장 길고 묵직하다 ─────────
  // 맞는 때: 평타 1.0초(선딜 30스텝, 끝 1.4초), 여덟 발은 1.5초(선딜 45스텝) 자리를 잡고 1.533초부터 0.267초(8스텝)마다 한 발씩 여덟 발(마지막 3.4초), 끝 3.9초
  // 마디: S 수레 틀, W 바퀴(굴대), N 통 다발, X 통에서 내민 폭죽 머리. 일꾼은 B·H·A·L
  const CART = { man: -0.74, bar: [-0.58, 0.55], axle: [0.2, 0.32], pivot: [0.26, 0.56, 0], dir: [Math.cos(55 * RAD), Math.sin(55 * RAD)], first: 1.5 + 1 / 30, gap: 8 / 30 };
  CART.at = (d, up = 0, z = 0) => [CART.pivot[0] + CART.dir[0] * d - CART.dir[1] * up, CART.pivot[1] + CART.dir[1] * d + CART.dir[0] * up, z]; // 다발의 축을 따라 d, 축에 수직으로 up
  const cartUnit = {
    name: '불꽃놀이 수레', job: '자리를 잡고 불꽃 여덟 발을 넓게 흩뿌린다', line: '덜컹덜컹 굴러가는 불꽃놀이 수레', look: '큰 바퀴 둘의 나무 수레와 넓은 부대 색 덮개 천, 비스듬히 선 굵은 종이통 넷과 부대 색 폭죽 머리, 뒤에서 미는 작은 숯 일꾼', skillName: '여덟 발',
    r: 0.7, top: 1.04, long: 1.4, cx: CART.man, flameAt: [CART.man, 1.0, 0], xParent: null,
    extra: { S: null, W: 'S', N: 'S', X: 'N' },
    rig: { B: [CART.man, 0, 0], H: [CART.man, 0.56, 0], A: [CART.man, 0.5, 0.22], L: [CART.man, 0.5, -0.22], S: [CART.axle[0], CART.axle[1], 0], W: [CART.axle[0], CART.axle[1], 0], N: CART.pivot, X: CART.at(0.86) }, dur: { attack: 1.4, skill: 3.9 },
    build(k) {
      const ax = CART.axle[0], ay = CART.axle[1];
      // 수레 틀: 나무 바닥과 손잡이 둘, 가로대. 바닥을 덮고 옆과 앞으로 늘어진 넓은 덮개 천이 부대 색
      k.on('S').add(k.box(1.04, 0.12, 0.58, 0.04), LOG, [ax, 0.45, 0]);
      for (const z of [-1, 1]) k.add(k.tube(0.03, 0.03, 0.42, 7), LOG, [-0.44, 0.5, z * 0.22], [0, 0, 70]);
      k.add(k.tube(0.035, 0.035, 0.6, 8), LOG, [CART.bar[0], CART.bar[1], 0], [90, 0, 0]);
      k.add(k.box(0.86, 0.07, 0.66, 0.03), 'P', [ax + 0.04, 0.53, 0]); for (const z of [-1, 1]) k.add(k.box(0.86, 0.24, 0.05, 0.022), 'P', [ax + 0.04, 0.43, z * 0.325]); k.add(k.box(0.05, 0.24, 0.66, 0.022), 'P', [ax + 0.47, 0.43, 0]);
      k.add(k.box(0.1, 0.26, 0.3, 0.03), LOG, [0.5, 0.66, 0]); // 통 다발을 받치는 턱
      // 바퀴(W): 굵은 테, 살 셋, 부대 색 바퀴통
      k.on('W').add(k.tube(0.03, 0.03, 0.9, 7), LOG, [ax, ay, 0], [90, 0, 0]);
      for (const z of [-1, 1]) { k.add(k.ring(0.27, 0.052, 22), BROWN, [ax, ay, z * 0.43]).add(k.tube(0.075, 0.075, 0.1, 10), 'P', [ax, ay, z * 0.44], [90, 0, 0]); for (const a of k.near ? [0, 60, 120] : [0, 90]) k.add(k.box(0.5, 0.045, 0.035, 0.012), LOG, [ax, ay, z * 0.43], [0, 0, a]); }
      // 통 다발(N): 굵은 종이통 넷(두 줄 두 칸)이 앞 위로 55도. 통마다 부대 색 띠와 양철 테, 위 두 통에서 부대 색 폭죽 머리(X)가 내민다
      const rot = [0, 0, -35];
      for (const up of [-1, 1]) for (const z of [-1, 1]) {
        k.on('N').add(k.tube(0.125, 0.125, 0.84, 14), CREAM, CART.at(0.4, up * 0.125, z * 0.13), rot).add(k.tube(0.133, 0.133, 0.24, 14), 'P', CART.at(0.42, up * 0.125, z * 0.13), rot).add(k.tube(0.137, 0.137, 0.06, 14), TIN, CART.at(0.8, up * 0.125, z * 0.13), rot).add(k.tube(0.1, 0.1, 0.02, 10), CHAR, CART.at(0.825, up * 0.125, z * 0.13), rot);
        k.on('X').add(k.cone(0.095, 0.2, 10), 'P', CART.at(0.9, up * 0.125, z * 0.13), rot);
      }
      k.on('N').add(k.box(0.07, 0.56, 0.58, 0.03), BROWN, CART.at(0.16), rot); // 다발을 묶은 띠
      // 일꾼: 작은 숯 몸, 부대 색 두건과 목수건. 두 손은 가로대를 쥔다
      const mx = CART.man;
      k.on('B').add(k.lathe([[0, 0], [0.2, 0], [0.265, 0.06], [0.28, 0.1], [0.24, 0.09], [0, 0.07]], 18), CHAR, [mx, 0, 0]).add(k.ball(0.25, [1, 1.05, 1], 13), FIRE, [mx, 0.33, 0]).add(k.flatRing(0.2, 0.065, 18), 'P', [mx + 0.01, 0.53, 0]);
      const c = [mx + 0.02, 0.76, 0]; head(k, c, 0.25, { skin: FIRE, plate: CORE });
      FK.band(k.on('H'), c, 0.25, 0.96, { up: 0.5, w: 0.07 }); FK.tuft(k, c, 0.25, 0.96); k.add(k.ball(0.07, [1, 1, 1], 7), 'P', [c[0] - 0.24, 0.87, 0]); // 두건은 띠와 매듭만. 정수리에 불꽃 머리칼
      for (const [b, z] of [['A', 1], ['L', -1]]) k.on(b).mitt([CART.bar[0], CART.bar[1] + 0.02, z * 0.2], z, [0, 0, 20], 0.95);
    },
    // 수레가 흔들려도 두 손은 가로대를 놓지 않는다(K.pin: 손 마디의 점을 가로대의 지금 자리에 맞춘다)
    beast(p, time, t, s, clip) {
      if (clip === 'die' || !K.pin) return; const g = cartUnit.rig;
      for (const [b, z] of [['A', 1], ['L', -1]]) { if (b === 'A' && p.A.free) continue; const v = [CART.bar[0], CART.bar[1] + 0.02, z * 0.2]; K.pin(p[b], g[b], v, [[p.B, g.B]], carry(p.S, g.S, v)); }
    },
    always(p) { p.A.free = 0; },
    after(p, time, s, fx) { FK.blaze(p, time, s, fx, FK.hairAt([CART.man + 0.02, 0.76, 0], 0.25, 0.96), 0.46, 0.66, cartUnit.rig, 3); },
    idle(p, time) { p.H.ry += Math.sin(time * 0.8) * 10; },
    move(p, time, s, fx) { // 몸을 숙여 민다. 바퀴가 구르고 수레가 덜컹거린다(묵직하게)
      const w = time / 0.56, k = w - Math.floor(w), side = Math.floor(w) % 2 ? 1 : -1, up = Math.sin(k * PI);
      p.B.y = up * 0.045; p.B.rz = -12; p.B.rx = side * up * 4; squash(p.B, k < 0.15 ? 0.93 + k * 0.45 : 1); p.H.rz = 8; p.H.rx = -side * up * 4;
      p.W.rz = -time * 300; p.S.y = Math.abs(Math.sin(time * 8)) * 0.014; p.S.rz = Math.sin(time * 8) * 0.8; p.N.rz = Math.sin(time * 8 + 1) * 1.6;
      for (let i = 0; i < 6; i++) { const q = (time * 1.6 + i / 6) % 1, z = i % 2 ? 1 : -1; fx('puff', -0.15 - q * 0.6, 0.04 + Math.sin(q * PI) * 0.1, z * (0.43 + q * 0.1), 0.075 * (1 - q)); }
    },
    // 한 발: at 에 다발이 뒤로 튀고 수레가 물러났다 돌아온다. 통 끝에서 흰 노랑 불티
    kick(p, t, at, power, fx, n = 0) {
      const d = t - at; if (d < 0 || d > 0.5) return; const e = Math.exp(-d * 9) * power;
      p.N.rz += 13 * e * Math.cos(d * 22); p.S.x -= 0.09 * e; p.S.rz += 3.2 * e * Math.cos(d * 18); p.W.rz += 40 * e; p.B.x -= 0.03 * e; p.H.rz += 10 * e;
      if (d < 0.3) { const q = d / 0.3, m = CART.at(0.95 + q * 0.7, (n % 2 ? 1 : -1) * 0.12, (n % 4 < 2 ? 1 : -1) * 0.13); for (let i = 0; i < 5; i++) { const c = i * 1.3 + n; fx('puff', m[0] + Math.cos(c) * 0.16 * q, m[1] + Math.sin(c) * 0.16 * q, m[2] + Math.sin(c * 1.7) * 0.16 * q, 0.11 * power * (1 - q), i % 2 ? CORE : FIRE); } }
    },
    attack(p, t, s, fx) { // 한 발 쏘기: 일꾼이 움츠리고 귀를 막듯 몸을 낮춘 뒤 1.0초에 쏜다(선딜 30스텝). 끝은 1.4초(후딜 12스텝)
      p.N.rz += key(t, [[0, 0], [0.5, 7, 'io'], [1.0, 7], [1.3, 0]]); // 다발을 조금 세워 겨눈다
      squash(p.B, key(t, [[0, 1], [0.6, 1], [0.9, 0.86, 'out'], [1.0, 0.86], [1.1, 1.04, 'out'], [1.4, 1]])); if (t > 0.72 && t < 1.12) p.E.sy = 0.15;
      size(p.X, key(t, [[0.99, 1], [1.0, 0.001], [1.22, 0.001], [1.38, 1, 'back']]));
      cartUnit.kick(p, t, 1.0, 1, fx, 1); puffs(fx, t, 1.0, 1.35, 0.2, 0.08, 0, 6, 0.6, 0.1);
    },
    skill(p, t, s, fx) { // 여덟 발: 1.5초 동안 자리를 잡고(다발을 세우고 수레가 내려앉는다) 0.267초마다 한 발씩 여덟 발. 쏘는 동안 일꾼은 웅크린다
      const set = key(t, [[0, 0], [0.5, 0.25, 'io'], [1.3, 1, 'io'], [3.45, 1], [3.85, 0]]);
      p.N.rz += set * 16; p.S.y -= set * 0.025; squash(p.S, 1 - set * 0.03);
      squash(p.B, key(t, [[0, 1], [1.2, 1], [1.45, 0.84, 'out'], [3.45, 0.84], [3.6, 1.05, 'out'], [3.9, 1]])); if (t > 1.3 && t < 3.5) p.E.sy = 0.15;
      if (t < 1.3) { const j = Math.sin(t * 34) * (1 - span(t, 0.9, 1.3)); p.N.rz += j * 0.9; p.A.free = t > 0.15 && t < 1.15 ? 1 : 0; if (p.A.free) { const q = key(t, [[0.15, 0], [0.4, 1, 'out'], [0.9, 1], [1.15, 0]]); p.A.x += 0.52 * q; p.A.y += (0.12 + Math.sin(t * 16) * 0.05) * q; } } // 오른손으로 다발 밑의 손잡이를 돌려 세운다
      let last = -1; for (let i = 0; i < 8; i++) { const at = CART.first + i * CART.gap; cartUnit.kick(p, t, at, 0.8, fx, i); if (t >= at) last = i; }
      size(p.X, last < 0 ? 1 : last >= 7 ? key(t, [[3.5, 0.001], [3.8, 1, 'back']]) : 0.001 + 0.999 * (last % 2 ? 0 : span(t, CART.first + last * CART.gap + 0.1, CART.first + (last + 1) * CART.gap - 0.02))); // 폭죽 머리가 번갈아 찼다가 나간다
      if (t > CART.first && t < 3.6) for (let i = 0; i < 4; i++) { const q = (t * 2.2 + i / 4) % 1; fx('puff', 0.2 + (i % 2 ? 0.5 : -0.5) - q * 0.2, 0.05 + q * 0.2, (i < 2 ? 1 : -1) * (0.45 + q * 0.25), 0.09 * (1 - q)); }
    },
    fall(p, t) { // 바퀴가 빠져 구르고 다발이 앞으로 눕는다
      const d = span(t, 0.05, 0.45), e = EASE.in(d); p.A.rx = p.L.rx = 0; p.S.y = -0.08 * e; p.S.rz = -6 * e; p.W.x = 0.14 * e; p.W.rz = -150 * d; p.N.rz = -30 * e; size(p.X, Math.max(0.001, 1 - d));
    },
  };
  M.define('fireworkCart', cartUnit);
})();
