// Jury Snow! 새싹 진영의 유닛 모형, 둘째 파일. view/models-sprout.js 바로 다음에 읽는다(SnowModels.define 으로 병종을 더한다).
// - 겉모습의 기준은 docs/rts/looks-tribes.md. 좌표는 models.js 와 같다: 앞 +x, 위 +y, 오른쪽 +z, 단위는 칸, 원점은 발밑.
// - 머리 위 한가운데에는 높은 것을 두지 않는다. 자람 게이지(떡잎 → 잎 넷 → 꽃)를 view/battle-tribe.js 가 모형의 top 높이에 그린다.
// - 눈은 공을 얹지 않고 머리 곡면을 따라가는 한 겹의 면으로 한다(models-sprout.js 의 film 과 같은 식. 그 파일의 도구는 밖으로 나와 있지 않아 여기 다시 두었다).
// - 동작 도구(key, span, squash, size)는 models.js 가 kit 으로 내준 것을 쓴다.
(() => {
  'use strict';
  const M = window.SnowModels, T = window.THREE;
  if (!M || !M.define || !M.kit || !T) return;
  const PI = Math.PI, RAD = PI / 180, { key, span, squash, size, EASE } = M.kit;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // 새싹 진영의 색(models-sprout.js 와 같다). 부대 색과 겹치지 않게 나무 갈색, 연두, 크림만 쓴다
  const BARK = '#a0683c', CUT = '#f0d08e', LEAF = '#6ccf5a', MOSS = '#8fdc6e';
  const SOIL = '#6e4a34';   // 거름과 흙: 붉은 기가 적은 어두운 갈색

  // 화분: 갈색 통과 부대 색 테두리. x 는 가운데의 앞뒤 자리
  const pot = (k, R, h, rim, x = 0) => k.add(k.lathe([[0, 0], [R * 0.68, 0], [R * 0.88, h * 0.4], [R, h * 0.95], [R * 0.9, h], [0, h]], 18), BARK, [x, 0, 0]).add(k.flatRing(R + rim * 0.3, rim, 22), 'P', [x, h, 0]);
  // 곡면을 따라가는 한 겹의 면. c 머리 가운데, r 반지름, sy 세로 비율, az·el 가운데(도), w·h 반 너비·반 높이(칸). kind 1 이면 눈(반사광을 그린다)
  const film = (k, paint, c, r, sy, az, el, w, h, kind = 0, puff = 0.004) => {
    const n = k.near ? 24 : 12, rows = 3, P = [], N = [], U = [], I = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) {
      const q = i / rows, t = j / n * PI * 2, u = Math.cos(t) * q, v = Math.sin(t) * q, e = el * RAD + v * h / r, a = az * RAD + u * w / r / Math.cos(el * RAD), d = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], up = 0.007 + puff * (1 - q * q);
      P.push(c[0] + d[0] * (r + up), c[1] + d[1] * (r * sy + up), c[2] + d[2] * (r + up)); N.push(...d); U.push(u, v, kind); if (i < rows) { const x = i * n + j, y = i * n + (j + 1) % n; I.push(x, y, x + n, y, y + n, x + n); }
    }
    const g = new T.BufferGeometry(); for (const [name, list] of [['position', P], ['normal', N], ['eye', U]]) g.setAttribute(name, new T.Float32BufferAttribute(list, 3)); g.setIndex(I); return k.add(g, paint);
  };
  // 같은 면을 곧은 통(반지름 r, 가운데 축 c)에 붙인다. y 는 가운데 높이
  const filmTube = (k, paint, c, r, az, y, w, h, kind = 0, puff = 0.004) => {
    const n = k.near ? 24 : 12, rows = 3, P = [], N = [], U = [], I = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) {
      const q = i / rows, t = j / n * PI * 2, u = Math.cos(t) * q, v = Math.sin(t) * q, a = az * RAD + u * w / r, up = 0.007 + puff * (1 - q * q);
      P.push(c[0] + Math.cos(a) * (r + up), y + v * h, c[2] + Math.sin(a) * (r + up)); N.push(Math.cos(a), 0, Math.sin(a)); U.push(u, v, kind); if (i < rows) { const x = i * n + j, z = i * n + (j + 1) % n; I.push(x, z, x + n, z, z + n, x + n); }
    }
    const g = new T.BufferGeometry(); for (const [name, list] of [['position', P], ['normal', N], ['eye', U]]) g.setAttribute(name, new T.Float32BufferAttribute(list, 3)); g.setIndex(I); return k.add(g, paint);
  };
  // 얼굴: 눈(E 마디, 깜빡인다)과 볼. 끝난 뒤의 마디는 H. cheek 을 0 으로 주면 볼이 없다
  const flatFace = (k, c, r, sy, w = 0.042, h = 0.056, cheek = 1) => {
    k.rig.E = [c[0] + r * 0.9, c[1] + Math.sin(8 * RAD) * r * sy, c[2]];
    for (const s of [-1, 1]) { k.on('E'); film(k, 'ink', c, r, sy, s * 28, 8, w, h, 1); k.on('H'); if (cheek) film(k, 'cheek', c, r, sy, s * 47, -10, w * 0.9, h * 0.6, 0, 0.002); }
    return k.on('H');
  };
  // 가시 하나: 밑이 at, 끝이 dir 쪽
  const spike = (k, at, dir, len, rad, paint, n = 6) => {
    const d = new T.Vector3(...dir).normalize(), g = k.cone(rad, len, n).translate(0, len / 2, 0);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d));
    return k.add(g, paint, at);
  };
  // 둥근 덩어리가 퍼지는 효과(models-sprout.js 의 것과 같은 식)
  const puffs = (fx, t, a, b, x, y, z, n, spread, r, hex) => { if (t < a || t > b) return; const k = span(t, a, b), e = EASE.out(k); for (let i = 0; i < n; i++) { const c = i / n * PI * 2 + i; fx('puff', x + Math.cos(c) * spread * e, y + (0.5 + 0.5 * Math.sin(i * 2.1)) * k * spread - k * k * 0.1, z + Math.sin(c) * spread * e, r * (1 - k), hex); } };
  // 묵직한 걸음: 좌우로 뒤뚱이며 한 발씩 딛는다. 돌려주는 값은 [걸음 안의 자리 0~1, 딛는 쪽, 들린 정도]
  const trudge = (p, time, period, hop, sway) => {
    const w = time / period, k = w - Math.floor(w), side = Math.floor(w) % 2 ? 1 : -1, up = Math.sin(k * PI);
    p.B.y = up * hop; p.B.rx = side * up * sway; p.B.rz = -3; squash(p.B, k < 0.15 ? 0.93 + k * 0.45 : 1); p.H.rx = -side * up * sway * 0.5;
    return [k, side, up];
  };

  // ───────── 대나무 창꾼: 대나무 두 마디의 곧은 몸에 낮은 부대 색 뚜껑과 어깨 깃, 몸보다 긴 대나무 창과 깃발. 창은 마디(s.grown 0~4)마다 길어진다 ─────────
  // 창은 손(G)을 지나는 곧은 막대로 앞(+x)을 보게 만들고 자세에서 세운다. 손잡이는 A, 늘어나는 창대는 X(A 의 아이, 앞뒤로만 늘인다), 창날과 매듭은 W(A 의 아이, 창대를 따라 밀려 나간다)
  const G = [0.3, 0.56, 0.43], F0 = 0.75, STEP = 0.35, REST = 55, CANE = '#dbe79e', NODE = '#4f9a4b', STALK = '#8fd47c';
  const knots = (s) => clamp(s.grown || 0, 0, 4);
  M.define('spearman', {
    name: '대나무 창꾼', job: '쓰러뜨릴수록 창이 길어진다', line: '벽 너머로 찌르는 둘째 줄', look: '대나무 두 마디의 곧은 몸, 부대 색 낮은 뚜껑과 어깨 깃, 몸보다 긴 대나무 창과 부대 색 창 깃발', skillName: '일제히 찌르기',
    r: 0.45, top: 1.2, period: 0.56, hop: 0.045, lean: 3, dust: 0.25, extra: { W: 'A' },
    rig: { H: [0, 0.5, 0], A: G, L: [0.22, 0.48, -0.37], X: G, W: G }, dur: { attack: 0.37, skill: 0.47 },
    build(k) {
      // 아랫마디(B)와 부대 색 허리띠, 작은 발
      k.on('B').add(k.lathe([[0, 0], [0.26, 0], [0.3, 0.03], [0.295, 0.1], [0.28, 0.42], [0.3, 0.5], [0, 0.5]], 18), STALK).add(k.tube(0.297, 0.302, 0.1, 18), 'P', [0, 0.2, 0]);
      for (const s of [-1, 1]) k.add(k.ball(0.1, [1.35, 0.55, 1], 8), NODE, [0.13, 0.05, s * 0.16]);
      // 윗마디(H): 곧은 통에 둥근 꼭대기. 마디의 테
      k.on('H').add(k.lathe([[0, 0.5], [0.3, 0.5], [0.31, 0.58], [0.31, 0.92], [0.285, 1.0], [0.2, 1.06], [0, 1.08]], 18), STALK).add(k.flatRing(0.305, 0.03, 18), NODE, [0, 0.5, 0]);
      const c = [0, 0.8, 0];
      k.rig.E = [0.29, 0.8, 0];
      for (const s of [-1, 1]) { k.on('E'); filmTube(k, 'ink', c, 0.31, s * 26, 0.8, 0.045, 0.06, 1); k.on('H'); filmTube(k, 'cheek', c, 0.31, s * 47, 0.71, 0.04, 0.03, 0, 0.002); }
      filmTube(k, 'ink', c, 0.31, 0, 0.7, 0.036, 0.011, 0, 0.002); // 꾹 다문 입
      // 부대 색 뚜껑: 윗마디의 둥근 꼭대기를 덮는 낮은 뚜껑(챙이 없어 위에서도 눈을 가리지 않는다)과 뒤통수의 매듭 자락
      k.add(k.lathe([[0.3, 0.9], [0.322, 0.905], [0.322, 0.97], [0.295, 1.02], [0.2, 1.075], [0, 1.095]], 18), 'P').add(k.ball(0.075, [1, 1, 1], 7), 'P', [-0.33, 0.94, 0]);
      for (const s of [-1, 1]) k.add(k.sweep([[-0.33, 0.94, 0], [-0.45, 0.88, s * 0.08], [-0.5, 0.74, s * 0.12]], [0.05, 0.048, 0.03], { steps: 5, round: 6 }), 'P');
      // 어깨 깃: 마디를 두르는 부대 색 넓은 깃
      k.on('B').add(k.lathe([[0.3, 0.38], [0.385, 0.4], [0.4, 0.45], [0.34, 0.56], [0.305, 0.6]], 18), 'P');
      // 창: 손잡이(A)와 오른손, 늘어나는 창대(X), 창날과 술과 매듭(W)
      k.on('A').add(k.tube(0.034, 0.034, 0.5, 8), CANE, [G[0] - 0.25, G[1], G[2]], [0, 0, 90]).add(k.ball(0.045, [1, 1, 1], 6), NODE, [G[0] - 0.5, G[1], G[2]]).add(k.ball(0.11, [1.1, 0.95, 0.95], 9), 'P', G);
      k.on('X').add(k.tube(0.034, 0.034, F0, 8), CANE, [G[0] + F0 / 2, G[1], G[2]], [0, 0, 90]);
      const tip = G[0] + F0;
      k.on('W').add(k.cone(0.07, 0.34, 8), CUT, [tip + 0.2, G[1], G[2]], [0, 0, -90]).add(k.ball(0.085, [1, 1, 1], 9), 'P', [tip, G[1], G[2]]);
      for (const d of [0.3, 0.65, 1.0]) k.add(k.flatRing(0.042, 0.016, 10), NODE, [tip - d, G[1], G[2]], [0, 0, 90]);
      k.add(k.box(0.3, 0.2, 0.035, 0.016), 'P', [tip - 0.22, G[1] - 0.13, G[2]]).add(k.box(0.1, 0.1, 0.037, 0.016), 'Pdark', [tip - 0.22, G[1] - 0.13, G[2]]); // 창 깃발
      // 왼손
      k.on('L').add(k.ball(0.1, [1.1, 0.95, 0.95], 9), 'P', [0.24, 0.48, -0.37]);
    },
    always(p, time, s) { const g = knots(s); p.H.rz += 7; p.A.rz += REST; p.X.sx *= (F0 + STEP * g) / F0; p.W.x += STEP * g; }, // 창을 세워 들고, 마디만큼 늘인다
    move(p, time, s, fx) { // 묵직하게 뒤뚱뒤뚱. 창은 걸음에 맞춰 조금 끄덕인다
      const [k, side, up] = trudge(p, time, 0.56, 0.045, 5);
      p.A.y = up * 0.04; p.A.rz = side * up * 3; p.L.x = -side * up * 0.06; p.L.y = up * 0.03;
      if (k < 0.3) for (const z of [-1, 1]) fx('puff', -0.2 - k * 0.3, 0.04 + k * 0.1, z * (0.2 + k * 0.3), (0.3 - k) * 0.25);
    },
    attack(p, t, s, fx) { // 창을 눕혀 당겼다가 찌른다. 맞는 때는 0.17초(선딜 5스텝), 끝은 0.37초(후딜 6스텝)
      const F = F0 + STEP * knots(s);
      p.A.rz += key(t, [[0, 0], [0.09, -REST, 'out'], [0.27, -REST], [0.37, 0]]); p.A.x += key(t, [[0, 0], [0.1, -0.16, 'out'], [0.167, 0.3, 'in'], [0.26, 0.2], [0.37, 0]]);
      const lean = key(t, [[0, 0], [0.1, 5, 'out'], [0.167, -8, 'in'], [0.37, 0]]); p.B.rz += lean; p.A.rz -= lean; p.B.x += key(t, [[0, 0], [0.1, -0.04], [0.167, 0.07, 'in'], [0.37, 0]]); squash(p.B, key(t, [[0, 1], [0.1, 0.95], [0.167, 1.04, 'in'], [0.37, 1]]));
      p.L.x += key(t, [[0, 0], [0.1, 0.1], [0.167, -0.1, 'in'], [0.37, 0]]);
      puffs(fx, t, 0.167, 0.32, G[0] + 0.3 + F + 0.3, G[1], G[2], 4, 0.16, 0.07, '#ffffff');
    },
    skill(p, t, s, fx) { // 일제히 찌르기: 몸을 낮춰 깊이 당겼다가 온몸으로 내지른다. 맞는 때는 0.2초(선딜 6스텝), 끝은 0.47초(후딜 8스텝)
      const F = F0 + STEP * knots(s);
      p.A.rz += key(t, [[0, 0], [0.1, -REST - 6, 'out'], [0.2, -REST, 'in'], [0.36, -REST], [0.47, 0]]); p.A.x += key(t, [[0, 0], [0.13, -0.26, 'out'], [0.2, 0.4, 'in'], [0.34, 0.3], [0.47, 0]]);
      const go = key(t, [[0, 0], [0.13, -0.1, 'out'], [0.2, 0.22, 'in'], [0.34, 0.16], [0.47, 0]]); p.B.x += go;
      const lean = key(t, [[0, 0], [0.13, 9, 'out'], [0.2, -14, 'in'], [0.34, -9], [0.47, 0]]); p.B.rz += lean; p.A.rz -= lean; squash(p.B, key(t, [[0, 1], [0.13, 0.86, 'out'], [0.2, 1.08, 'in'], [0.34, 1], [0.47, 1]]));
      p.L.x += key(t, [[0, 0], [0.13, 0.14], [0.2, -0.16, 'in'], [0.47, 0]]);
      const x = G[0] + 0.62 + F + 0.3;
      if (t > 0.19 && t < 0.4) { const q = span(t, 0.19, 0.4); fx('star', x, G[1], G[2], 0.22 * Math.sin(q * PI), '#ffffff', [0, 90, t * 300]); }
      puffs(fx, t, 0.2, 0.42, x, G[1], G[2], 7, 0.3, 0.09, '#ffffff');
    },
  });

  // ───────── 가시 장미꾼: 머리를 감싼 큰 장미(꽃잎이 부대 색), 가시 돋친 작은 몸, 손에 든 큰 가시 ─────────
  const STEM = '#4aa54c';
  M.define('roser', {
    name: '가시 장미꾼', job: '큰 적에게 가시를 겹겹이 박는다', line: '장미를 쓴 가시 사수', look: '얼굴 뒤와 위를 두른 부대 색 장미 꽃잎 다섯 장과 말린 봉오리, 가시 돋친 작은 몸, 손에 든 큰 가시, 부대 색 화분 테와 손', skillName: '가시 깊이 박기',
    r: 0.4, top: 1.14, period: 0.46, hop: 0.07, lean: 4, dust: 0.18,
    rig: { H: [0, 0.52, 0], A: [0.2, 0.48, 0.32], L: [0.16, 0.42, -0.3], X: [0.24, 0.5, 0.32] }, dur: { attack: 0.4, skill: 1.0 },
    build(k) {
      pot(k.on('B'), 0.3, 0.18, 0.065);
      k.add(k.ball(0.23, [1, 0.95, 1], 14), STEM, [0, 0.36, 0]);
      // 몸의 가시: 옆과 뒤로
      for (const s of [-1, 1]) { spike(k, [-0.02, 0.42, s * 0.2], [-0.15, 0.35, s], 0.17, 0.055, CUT); spike(k, [-0.13, 0.3, s * 0.16], [-0.7, -0.05, s], 0.15, 0.05, CUT); }
      spike(k, [-0.2, 0.43, 0], [-1, 0.45, 0], 0.17, 0.055, CUT);
      // 머리와 얼굴
      const h = [0.03, 0.8, 0], r = 0.25;
      k.on('H').add(k.ball(r, [1, 0.95, 1], 16), MOSS, h);
      flatFace(k, h, r, 0.95);
      film(k, 'mouth', h, r, 0.95, 0, -18, 0.026, 0.022, 0, 0.002);
      // 장미: 앞 위를 보는 꽃. 넓고 둥근 꽃잎 다섯 장이 얼굴 뒤와 위를 깃처럼 두르고(끝이 바깥으로 말린다), 머리 뒤 위에 말린 봉오리가 하나 있다
      const lift = 48 * RAD, ax = [Math.cos(lift), Math.sin(lift), 0], e1 = [-Math.sin(lift), Math.cos(lift), 0], F = [h[0] - 0.23, h[1] - 0.02, 0];
      const petal = (phi, rise, far, R, paint) => {
        const rad = [e1[0] * Math.cos(phi), e1[1] * Math.cos(phi), Math.sin(phi)], c = Math.cos(rise), q = Math.sin(rise), out = [0, 1, 2].map((i) => rad[i] * c + ax[i] * q), nor = [0, 1, 2].map((i) => ax[i] * c - rad[i] * q);
        const g = k.ball(R, [1, 0.26, 1.1], 12), P = g.attributes.position;
        for (let i = 0; i < P.count; i++) { const t = clamp((P.getX(i) / R - 0.25) / 0.75, 0, 1); P.setY(i, P.getY(i) - t * t * R * 0.42); } // 끝을 바깥으로 만다
        g.computeVertexNormals();
        const X = new T.Vector3(...out), Y = new T.Vector3(...nor);
        g.applyMatrix4(new T.Matrix4().makeBasis(X, Y, new T.Vector3().crossVectors(X, Y)));
        k.add(g, paint, [0, 1, 2].map((i) => F[i] + out[i] * far));
      };
      k.add(new T.SphereGeometry(r * 1.07, k.near ? 20 : 12, k.near ? 9 : 5, 0, PI * 2, 0, 93 * RAD).rotateZ(74 * RAD), 'P', h); // 꽃받침 자리: 뒤통수와 정수리를 덮어 꽃잎 사이로 머리가 비치지 않게 한다
      for (const [deg, rise, far] of [[0, 50, 0.29], [70, 46, 0.28], [-70, 46, 0.28], [136, 32, 0.26], [-136, 32, 0.26]]) petal(deg * RAD, rise * RAD, far, 0.245, 'P');
      const bud = [h[0] - 0.2, h[1] + 0.2, 0], cap = (R, deg) => k.lathe([[(R - 0.03) * Math.sin(deg * RAD), (R - 0.03) * Math.cos(deg * RAD)], ...Array.from({ length: 6 }, (_, i) => { const q = (1 - i / 5) * deg * RAD; return [R * Math.sin(q), R * Math.cos(q)]; })], 14);
      k.add(k.ball(0.15, [1, 1, 1], 11), 'Pdark', bud).add(cap(0.17, 62).rotateX(12 * RAD).rotateZ(-20 * RAD), 'P', bud).add(cap(0.19, 30).rotateX(-14 * RAD).rotateZ(-34 * RAD), 'Pdark', bud);
      // 어깨의 잎
      for (const s of [-1, 1]) k.on('B').add(k.ball(0.12, [1.5, 0.28, 0.8], 7), LEAF, [-0.02, 0.56, s * 0.22], [s * 25, s * 20, 0]);
      // 손에 든 큰 가시(X: 던지면 사라졌다가 다시 돋는다)와 두 손
      spike(k.on('X'), [0.24, 0.5, 0.32], [1, 0.3, 0], 0.4, 0.062, CUT, 7);
      k.on('A').add(k.ball(0.095, [1.1, 0.95, 0.95], 9), 'P', [0.22, 0.48, 0.32]).on('L').add(k.ball(0.09, [1.1, 0.95, 0.95], 9), 'P', [0.16, 0.42, -0.3]);
    },
    always(p) { p.H.rz += 10; p.H.x -= 0.03; }, // 고개를 들어 위에서도 얼굴이 보이게 한다
    attack(p, t, s, fx) { // 가시를 뒤로 뺐다가 던진다. 던지는 때는 0.2초(선딜 6스텝), 끝은 0.4초(후딜 6스텝). 던진 가시는 0.3초부터 다시 돋는다
      p.A.rz += key(t, [[0, 0], [0.14, 42, 'out'], [0.2, -30, 'in'], [0.3, -14], [0.4, 0]]); p.A.x += key(t, [[0, 0], [0.14, -0.14, 'out'], [0.2, 0.24, 'in'], [0.4, 0]]); p.A.y += key(t, [[0, 0], [0.14, 0.1, 'out'], [0.2, 0.04], [0.4, 0]]);
      p.B.rz += key(t, [[0, 0], [0.14, 6], [0.2, -9, 'in'], [0.4, 0]]); squash(p.B, key(t, [[0, 1], [0.14, 1.04], [0.2, 0.94, 'in'], [0.4, 1]]));
      size(p.X, t < 0.2 ? 1 : Math.max(0.001, key(t, [[0.3, 0], [0.4, 1, 'back']])));
      puffs(fx, t, 0.2, 0.34, 0.7, 0.58, 0.32, 3, 0.12, 0.05, '#ffffff');
    },
    skill(p, t, s, fx) { // 가시 깊이 박기: 가시를 머리 위로 들어 크게 키웠다가 힘껏 던진다. 던지는 때는 0.67초(선딜 20스텝), 끝은 1.0초(후딜 10스텝)
      p.A.rz += key(t, [[0, 0], [0.5, 60, 'out'], [0.6, 66], [0.667, -34, 'in'], [0.8, -16], [1, 0]]); p.A.y += key(t, [[0, 0], [0.5, 0.42, 'out'], [0.6, 0.44], [0.667, 0.1, 'in'], [1, 0]]); p.A.x += key(t, [[0, 0], [0.5, -0.2, 'out'], [0.667, 0.3, 'in'], [1, 0]]);
      p.L.x += key(t, [[0, 0], [0.5, 0.12], [0.667, -0.1, 'in'], [1, 0]]); p.B.rz += key(t, [[0, 0], [0.5, 10, 'out'], [0.667, -14, 'in'], [0.82, -6], [1, 0]]); squash(p.B, key(t, [[0, 1], [0.5, 0.9, 'out'], [0.667, 1.07, 'in'], [0.85, 1], [1, 1]])); p.H.rz += key(t, [[0, 0], [0.5, 8], [0.667, -8, 'in'], [1, 0]]);
      size(p.X, t < 0.667 ? key(t, [[0, 1], [0.5, 1.9, 'out'], [0.667, 2]]) : Math.max(0.001, key(t, [[0.86, 0], [1, 1, 'back']])));
      if (t > 0.2 && t < 0.66) { const q = span(t, 0.2, 0.66); fx('star', 0.2, 1.42, 0.32, 0.1 * q * (0.7 + 0.3 * Math.sin(t * 40)), '#ffffff', [0, 90, t * 260]); }
      puffs(fx, t, 0.667, 0.9, 0.75, 0.7, 0.32, 6, 0.26, 0.08, '#ffffff');
    },
  });

  // ───────── 거름꾼: 거름을 수북이 실은 외바퀴 수레를 민다. 수레 통이 부대 색, 얼굴에는 부대 색 수건 ─────────
  // 수레와 두 손은 X(몸과 따로 논다. 바퀴 축이 돌쩌귀), 거름 더미는 W(X 의 아이. 뿌리면 줄었다가 다시 찬다)
  const BX = -0.24, WX = BX + 1.04;
  M.define('manurer', {
    name: '거름꾼', job: '거름을 뿌려 아군을 바로 자라게 한다', line: '외바퀴 수레를 미는 농부', look: '거름을 수북이 실은 부대 색 외바퀴 수레, 거름에 꽂은 삽, 얼굴을 가린 부대 색 수건, 부대 색 화분 테와 손', skillName: '거름 뿌리기',
    r: 0.42, long: 1.3, top: 1.04, period: 0.5, hop: 0.05, lean: 3, dust: 0.2, xParent: null, extra: { W: 'X' },
    rig: { B: [BX, 0, 0], H: [BX, 0.5, 0], X: [WX, 0.16, 0], W: [WX - 0.42, 0.46, 0] }, dur: { attack: 0.33, skill: 0.77 },
    build(k) {
      pot(k.on('B'), 0.32, 0.18, 0.07, BX);
      k.add(k.ball(0.27, [1, 0.92, 1], 14), MOSS, [BX, 0.37, 0]);
      // 머리와 눈. 코 아래는 부대 색 수건이 가린다(뒤통수에 매듭)
      const h = [BX + 0.03, 0.77, 0], r = 0.25;
      k.on('H').add(k.ball(r, [1, 0.95, 1], 16), MOSS, h);
      flatFace(k, h, r, 0.95, 0.042, 0.056, 0);
      k.add(new T.SphereGeometry(r * 1.045, k.near ? 22 : 12, k.near ? 6 : 3, 0, PI * 2, 93 * RAD, 55 * RAD).scale(1, 0.95, 1), 'P', h);
      k.add(k.ball(0.07, [1, 1, 1], 7), 'P', [h[0] - 0.27, 0.7, 0]);
      for (const s of [-1, 1]) k.add(k.sweep([[h[0] - 0.27, 0.7, 0], [h[0] - 0.38, 0.64, s * 0.07], [h[0] - 0.42, 0.52, s * 0.1]], [0.05, 0.045, 0.03], { steps: 5, round: 6 }), 'P');
      // 수레(X): 바퀴, 부대 색 통, 손잡이 둘과 두 손, 받침 다리, 거름에 꽂은 삽
      k.on('X').add(k.tube(0.16, 0.16, 0.09, 16), BARK, [WX, 0.16, 0], [90, 0, 0]).add(k.ball(0.065, [1, 1, 1.2], 7), CUT, [WX, 0.16, 0]);
      k.add(k.box(0.58, 0.24, 0.52, 0.07), 'P', [WX - 0.42, 0.4, 0], [0, 0, 5]);
      for (const s of [-1, 1]) {
        k.add(k.sweep([[WX, 0.16, s * 0.08], [WX - 0.14, 0.3, s * 0.12]], [0.03, 0.03], { steps: 3, round: 6 }), BARK);
        k.add(k.sweep([[WX - 0.66, 0.4, s * 0.22], [WX - 0.84, 0.46, s * 0.28], [WX - 0.98, 0.51, s * 0.31]], [0.036, 0.034, 0.032], { steps: 5, round: 6 }), BARK);
        k.add(k.ball(0.1, [1.1, 0.95, 0.95], 9), 'P', [WX - 0.98, 0.51, s * 0.31]);
        k.add(k.box(0.06, 0.26, 0.06, 0.025), BARK, [WX - 0.6, 0.15, s * 0.19]);
      }
      k.add(k.sweep([[WX - 0.34, 0.56, 0.16], [WX - 0.38, 0.8, 0.23], [WX - 0.42, 0.98, 0.28]], [0.03, 0.028, 0.028], { steps: 5, round: 6 }), BARK).add(k.box(0.05, 0.05, 0.16, 0.022), CUT, [WX - 0.424, 1.0, 0.285]);
      // 거름 더미(W)
      k.on('W').add(k.ball(0.26, [1.02, 0.66, 0.9], 12), SOIL, [WX - 0.42, 0.53, 0]);
      if (k.near) for (const [x, y, z, q] of [[-0.3, 0.64, -0.12, 0.08], [-0.55, 0.62, 0.1, 0.07], [-0.44, 0.7, -0.02, 0.075]]) k.add(k.ball(q, [1, 0.8, 1], 6), SOIL, [WX + x, y, z]);
    },
    move(p, time, s, fx) { // 수레에 기대어 묵직하게 민다. 수레는 땅에 붙어 조금 덜컹인다
      const [k, side, up] = trudge(p, time, 0.5, 0.05, 4);
      p.B.rz = -6; p.X.rz = Math.sin(time * 25) * 0.7 - 1; p.X.x = up * 0.02;
      if (k < 0.3) for (const z of [-1, 1]) fx('puff', BX - 0.2 - k * 0.3, 0.04 + k * 0.1, z * (0.2 + k * 0.3), (0.3 - k) * 0.22);
    },
    attack(p, t, s, fx) { // 손잡이를 탁 쳐올려 거름 덩이를 날린다. 날리는 때는 0.13초(선딜 4스텝), 끝은 0.33초(후딜 6스텝)
      p.X.rz += key(t, [[0, 0], [0.07, 5, 'out'], [0.133, -15, 'in'], [0.22, -6], [0.33, 0]]); p.X.x += key(t, [[0, 0], [0.07, -0.04], [0.133, 0.08, 'in'], [0.33, 0]]);
      squash(p.B, key(t, [[0, 1], [0.07, 0.94, 'out'], [0.133, 1.1, 'in'], [0.25, 1], [0.33, 1]])); p.B.rz += key(t, [[0, 0], [0.133, -7, 'in'], [0.33, 0]]); p.H.rz += key(t, [[0, 0], [0.07, 6], [0.133, -8, 'in'], [0.33, 0]]);
      if (t > 0.133 && t < 0.33) { const q = span(t, 0.133, 0.33); fx('ball', WX - 0.3 + q * 1.3, 0.7 + Math.sin(q * PI * 0.8) * 0.5, 0, 0.09 * (1 - q * 0.3), SOIL); }
      puffs(fx, t, 0.133, 0.28, WX - 0.4, 0.7, 0, 4, 0.2, 0.06, SOIL);
    },
    skill(p, t, s, fx) { // 거름 뿌리기: 손잡이를 번쩍 들어 수레를 앞으로 쏟는다. 쏟는 때는 0.5초(선딜 15스텝), 끝은 0.77초(후딜 8스텝). 자라는 범위와 효과는 게임이 그린다
      const tip = key(t, [[0, 0], [0.34, 7, 'out'], [0.5, -40, 'in'], [0.62, -34], [0.77, 0]]); p.X.rz += tip; p.X.x += key(t, [[0, 0], [0.34, -0.06], [0.5, 0.1, 'in'], [0.77, 0]]);
      const lift = Math.max(0, -tip) / 40; p.B.y += lift * 0.2; p.B.x += lift * 0.2; p.B.rz += key(t, [[0, 0], [0.34, 6, 'out'], [0.5, -16, 'in'], [0.62, -13], [0.77, 0]]);
      squash(p.B, key(t, [[0, 1], [0.34, 0.86, 'out'], [0.5, 1.16, 'in'], [0.62, 1.1], [0.77, 1]])); p.H.rz += key(t, [[0, 0], [0.34, 8], [0.5, -6, 'in'], [0.77, 0]]);
      size(p.W, key(t, [[0.46, 1], [0.56, 0.35, 'out'], [0.68, 0.35], [0.77, 1, 'back']]));
      if (t > 0.48 && t < 0.77) { const q = span(t, 0.48, 0.77); for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 1.5, d = 0.5 + q * (0.8 + (i % 3) * 0.25); fx(i % 3 ? 'ball' : 'puff', WX - 0.1 + Math.cos(a) * d, 0.45 + Math.sin(q * PI) * (0.5 + (i % 4) * 0.12) - q * 0.35, Math.sin(a) * d, (i % 3 ? 0.07 : 0.12) * (1 - q * 0.6), SOIL); } }
    },
  });
})();
