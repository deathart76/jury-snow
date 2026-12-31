// 인간 진영의 모형(첫 여섯). models.js 가 내보내는 define 으로 등록한다. 그림만 있고 판정은 없다.
// 눈싸움하러 나온 동네 아이들이다. 살색 얼굴과 두 다리로 다른 세 진영과 갈리고, 저마다 겨울 놀이 하나를 들고 온다.
// 부대 색은 병종마다 다른 물건에 넓게 둔다: 냄비와 뚜껑, 모자 달린 패딩, 차양, 고무줄과 털모자, 털옷과 썰매 판, 차체. 같은 자리에 두면 모두 한 모양으로 보인다.
// 축: 앞 +x, 위 +y, 오른쪽 +z. 원점은 발밑 가운데. 머리 위에는 잎·꽃·불 같은 것을 두지 않는다(게임이 top 높이에 표시를 그린다).
// 때리거나 놓는 순간(초)은 HIT_HUMAN 에 있다. 게임은 엔진의 선딜을 여기에 맞춘다(view/battle-info.js 의 HIT).
(() => {
  'use strict';
  const M = window.SnowModels, T = window.THREE; if (!M || !M.define || !M.kit || !T) return;
  const { key, span, squash, size, hash, burst, lob, EASE } = M.kit, PI = Math.PI, RAD = PI / 180;
  const lerp = (a, b, k) => a + (b - a) * k, seat = (v, o, s) => v.map((a, i) => a * s + o[i]);

  const SKIN = '#ffd9b6', NOSE = '#f5b086', HAIR = '#4a3128', PANTS = '#5b6280', BOOT = '#7b553c', OAT = '#f1e5cc', CAMEL = '#c89c6c', COCOA = '#7a4a34', RUBBER = '#3a4058', TIRE = '#363b50';
  const TEAM = (s) => M.TEAMS[s.team || 0].color;

  // ───────── 아이 ─────────
  // 마디 이름. 둘이 함께 하는 병종의 둘째 아이는 남는 마디를 쓴다
  const ONE = { body: 'B', head: 'H', eye: 'E', hat: 'T', right: 'A', left: 'L', rightLeg: 'FR', leftLeg: 'FL' };
  const TWO = { body: 'S', head: 'N', eye: 'N', hat: 'N', right: 'KR2', left: 'KL2', rightLeg: 'KR', leftLeg: 'KL' };
  const LEGS = { FR: 'B', FL: 'B' }, SECOND = { S: null, N: 'S', KR2: 'S', KL2: 'S', KR: 'S', KL: 'S' };
  // 볼이 달아오르는 자리(몸이 녹을 때 게임이 그린다). 머리 가운데 c, 반지름 r, 옮김 o, 배율 s
  const blush = (o = [0, 0, 0], s = 1, c = [0.02, 0.88, 0], r = 0.27) => [-1, 1].map((q) => { const e = -6 * RAD, a = q * 45 * RAD; return seat([c[0] + Math.cos(e) * Math.cos(a) * r, c[1] + Math.sin(e) * r, c[2] + Math.cos(e) * Math.sin(a) * r], o, s); });
  // 마디의 축. o 로 옮기고 s 로 줄인 아이
  const joints = (b, o = [0, 0, 0], s = 1) => {
    const g = { [b.hat]: seat([-0.02, 0.95, 0], o, s), [b.body]: o, [b.right]: seat([0, 0.55, 0.2], o, s), [b.left]: seat([0, 0.55, -0.2], o, s), [b.rightLeg]: seat([0, 0.3, 0.105], o, s), [b.leftLeg]: seat([0, 0.3, -0.105], o, s) };
    g[b.head] = seat([0, 0.62, 0], o, s); if (b.eye === 'E') { g.E = seat([0.27, 0.88, 0], o, s); g.cheeks = blush(o, s); } return g;
  };
  // 두 점을 잇는 끝이 둥근 막대(팔, 자루)
  const UP = new T.Vector3(0, 1, 0);
  const limb = (k, a, b, r, paint, r2 = r, n = 10) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = d.length() / 2;
    const g = k.lathe([[0, -h - r * 0.8], [r * 0.75, -h - r * 0.5], [r, -h + r * 0.2], [r2, h - r2 * 0.2], [r2 * 0.75, h + r2 * 0.5], [0, h + r2 * 0.8]], n);
    return k.add(g.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.normalize())), paint, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  };
  // 눈과 볼은 머리 곡면을 그대로 따라가는 한 겹의 얇은 면이다(눈토끼 영웅과 같은 방법). 납작한 공을 얹으면 옆에서 볼 때 얼굴 밖으로 튀어나온다
  // az·el 가운데(도), w·h 반 너비·반 높이(칸), kind 는 눈 셰이더의 종류(0 이면 눈이 아니다)
  const film = (k, paint, { c, r, sy }, az, el, w, h, kind = 0, puff = 0.006) => {
    const n = k.near ? 28 : 12, rows = k.near ? 3 : 2, R = [r, r * sy, r], P = [], N = [], U = [], I = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) {
      const q = i / rows, t = j / n * PI * 2, u = Math.cos(t) * q, v = Math.sin(t) * q, e = el * RAD + v * h / r, a = az * RAD + u * w / r / Math.cos(el * RAD);
      const d = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], up = 0.004 + puff * (1 - q * q);
      P.push(...d.map((x, m) => c[m] + x * (R[m] + up))); N.push(...d); U.push(u, v, kind);
      if (i < rows) { const x = i * n + j, y = i * n + (j + 1) % n; I.push(x, y, x + n, y, y + n, x + n); }
    }
    const g = new T.BufferGeometry(); for (const [name, list] of [['position', P], ['normal', N], ['eye', U]]) g.setAttribute(name, new T.Float32BufferAttribute(list, 3)); g.setIndex(I);
    return k.add(g, paint);
  };
  // 얼굴: 까만 눈, 분홍 볼, 작은 살색 코(눈사람의 당근 코가 없다)
  const face = (k, b, { c, r, sy = 0.97, up = 2, mouth = 'smile', brow, lash, eye = 1 }) => {
    const stick = (g, paint, az, el, out = 1) => { const e = (el + up) * RAD, a = az * RAD; g.rotateZ(e).rotateY(-a); return k.add(g, paint, [c[0] + Math.cos(e) * Math.cos(a) * r * out, c[1] + Math.sin(e) * r * sy * out, c[2] + Math.cos(e) * Math.sin(a) * r * out]); };
    const R = 0.056 * eye;
    for (const s of [-1, 1]) {
      k.on(b.eye); film(k, 'ink', { c, r, sy }, s * 25, 4 + up, R, R * 1.32, 1);
      k.on(b.head); film(k, 'cheek', { c, r, sy }, s * 47, -13 + up, 0.055, 0.038, 0, 0.002);
      if (brow) { const [tilt, el, w = 0.1] = brow; stick(k.box(0.03, 0.028, w, 0.013).rotateX(-s * tilt * RAD), HAIR, s * 25, el, 1.0); }
      if (lash && k.near) stick(k.box(0.02, 0.018, 0.05, 0.009).rotateX(-s * 28 * RAD), 'ink', s * 39, 13, 0.995);
    }
    stick(k.ball(0.031, [0.9, 0.85, 1.05], 7), NOSE, 0, -7, 1.0);
    if (mouth === 'smile') stick(k.ring(0.047, 0.0115, 10, PI).rotateZ(PI).rotateY(PI / 2), 'ink', 0, -19, 0.99);
    if (mouth === 'open') { stick(k.ball(0.055, [0.3, 0.85, 1.05], 8), 'mouth', 0, -27, 0.985); if (k.near) stick(k.ball(0.034, [0.36, 0.5, 1], 6), 'tongue', 0, -32, 1.0); }
    if (mouth === 'grin') { stick(k.box(0.03, 0.07, 0.15, 0.014), 'ink', 0, -26, 0.99); stick(k.box(0.03, 0.04, 0.125, 0.012), 'trim', 0, -26, 1.012); } // 이를 드러낸 웃음
    if (mouth === 'flat') stick(k.box(0.02, 0.022, 0.08, 0.01), 'ink', 0, -24, 0.995);
    return k;
  };
  // 머리와 뒷머리. open 은 얼굴 쪽을 비우는 폭(라디안)
  const head = (k, b, { c = [0.02, 0.88, 0], r = 0.27, hair = HAIR, open = 2.5, low = 1.85, crown, ...look }) => {
    k.on(b.head).add(k.ball(r, [1, 0.97, 1], 16), SKIN, c);
    if (hair) k.add(new T.SphereGeometry(r * 1.07, k.near ? 20 : 9, k.near ? 12 : 6, PI + open / 2, PI * 2 - open, 0.25, low), hair, [c[0] - 0.01, c[1], c[2]]);
    if (crown) k.add(k.dome(r * 1.07, [1, 0.98, 1], 12), hair, [c[0] - 0.03, c[1] + r * 0.1, c[2]], [0, 0, 16]); // 모자가 벗겨져도 정수리가 비지 않게
    return face(k, b, { c, r, ...look });
  };
  const legs = (k, b, { pants = PANTS, boot = BOOT, r = 0.086, z = 0.105 } = {}) => {
    for (const [n, s] of [[b.rightLeg, 1], [b.leftLeg, -1]]) { k.on(n).add(k.tube(r, r * 1.05, 0.22, 10), pants, [0, 0.21, s * z]).add(k.ball(0.1, [1.32, 0.8, 1.02], 9), boot, [0.032, 0.08, s * z]); if (k.near) k.add(k.flatRing(r * 1.02, 0.026, 12), 'trim', [0, 0.14, s * z]); }
    return k;
  };
  // 팔: 어깨에서 손까지. 어깨를 축으로 돈다
  const arm = (k, b, side, to, { sleeve = 'P', mitt = 'trim', r = 0.082 } = {}) => { k.on(side > 0 ? b.right : b.left); limb(k, [0, 0.54, side * 0.2], to, r, sleeve, r * 0.92); return k.add(k.ball(0.084, [1.05, 1, 1], 9), mitt, seat(to, [(to[0]) * 0.22, (to[1] - 0.54) * 0.22, (to[2] - side * 0.2) * 0.22], 1)); };

  // ───────── 함께 쓰는 동작 ─────────
  // 두 다리로 달린다. 팔은 다리와 엇갈려 젓는다
  const run = (p, b, time, { period = 0.38, swing = 46, hop = 0.07, lean = 10, arms = 34, sway = 4 } = {}) => {
    const a = time / period * PI * 2, s = Math.sin(a), B = p[b.body];
    p[b.rightLeg].rz += s * swing; p[b.leftLeg].rz -= s * swing; p[b.right].rz -= s * arms; p[b.left].rz += s * arms;
    B.y += Math.abs(s) * hop; B.rz -= lean; B.rx += Math.cos(a) * sway; p[b.head].rz += lean * 0.7; return s;
  };
  const kick = (fx, time, period, x, n = 2, r = 0.09) => { for (let i = 0; i < n; i++) { const k = (time / period * 2 + i / n) % 1; fx('puff', x - k * 0.35, 0.05 + Math.sin(k * PI) * 0.09, (i % 2 ? 1 : -1) * 0.12, r * (1 - k)); } }; // 발뒤로 튀는 눈
  // 첫 아이의 자세를 둘째에게 옮긴다. 맞거나 멈칫할 때 둘이 함께 반응한다
  const twin = (p) => { for (const n in ONE) if (n !== 'hat' && n !== 'eye') Object.assign(p[TWO[n]], p[ONE[n]]); };
  // 쓰러짐: 엉덩방아를 찧고 뒤로 벌렁 누워 팔다리를 파닥인다(눈 천사). 사람이라 눈사람처럼 녹거나 머리가 구르지 않는다
  const flop = (p, t, b = ONE, thick = 0.2) => {
    const lie = key(t, [[0.06, 0], [0.34, 1, 'in']]), wave = Math.sin(t * 12) * span(t, 0.42, 0.5) * (1 - span(t, 0.88, 0.98)), B = p[b.body];
    B.rz += lie * 84; B.x += lie * 0.4; B.y += lie * thick + key(t, [[0, 0], [0.15, 0.18, 'out'], [0.34, 0, 'in'], [0.41, 0.06, 'out'], [0.5, 0, 'in']]);
    p[b.right].rx -= lie * (62 + wave * 24); p[b.left].rx += lie * (62 + wave * 24); p[b.rightLeg].rx -= lie * (13 + wave * 13); p[b.leftLeg].rx += lie * (13 + wave * 13); p.E.sy = 0.2; p.E.sz = 1.25;
  };
  const dizzy = (fx, t, a, b, x, y, z = 0) => { if (t < a || t > b) return; for (let i = 0; i < 3; i++) { const c = t * 5 + i * PI * 2 / 3; fx('star', x + Math.cos(c) * 0.26, y + Math.sin(c * 2) * 0.03, z + Math.sin(c) * 0.26, 0.09 * span(t, a, a + 0.12), M.HEX.gold, [0, -c / RAD + 90, 0]); } };
  // 눈가루에 덮여 사라진다. a 초에 시작해 0.22초
  const vanish = (p, t, fx, a, R = 0.5, x = -0.2) => { size(p.root, Math.max(0.001, 1 - EASE.in(span(t, a, a + 0.22)))); burst(fx, t, a - 0.04, a + 0.34, x, 0.12, 0, 13, R, 0.2); };
  // 물건을 머리 위로 드는 동안(눈보라 병): 왼팔을 곧게 든다. 팔이 어깨에 붙어 있어 손만 옮기는 기본 동작을 쓰지 않는다
  const raise = (p, s, up = 150) => { if (!(s.hoist > 0)) return; const k = s.toss || 0, back = k > 0 && k < 0.42 ? Math.sin(k / 0.42 * PI / 2) : 0, go = k > 0.42 ? Math.sin(Math.min(1, (k - 0.42) / 0.4) * PI) : 0; p.L.rz = lerp(p.L.rz, up + 30 * back - 120 * go, s.hoist); p.L.rx = 0; p.L.ry = 0; };

  // 마디 자세 o(축 c)를 점 v 에 적용한 자리
  const carry = (o, c, v) => {
    let x = (v[0] - c[0]) * o.sx, y = (v[1] - c[1]) * o.sy, z = (v[2] - c[2]) * o.sz, a = o.rx * RAD, C = Math.cos(a), S = Math.sin(a), u = y * C - z * S; z = y * S + z * C; y = u;
    a = o.rz * RAD; C = Math.cos(a); S = Math.sin(a); u = x * C - y * S; y = x * S + y * C; x = u; a = o.ry * RAD; C = Math.cos(a); S = Math.sin(a); u = x * C + z * S; z = -x * S + z * C; x = u; return [x + c[0] + o.x, y + c[1] + o.y, z + c[2] + o.z];
  };
  // 두 점을 잇는 줄. sag 만큼 처지고 n 토막으로 그린다
  const rope = (fx, a, b, w, hex, sag = 0, n = 1) => {
    const at = (k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k) - Math.sin(k * PI) * sag, lerp(a[2], b[2], k)];
    for (let i = 0; i < n; i++) { const u = at(i / n), v = at((i + 1) / n), d = [v[0] - u[0], v[1] - u[1], v[2] - u[2]], flat = Math.hypot(d[0], d[2]), l = Math.hypot(flat, d[1]); fx('rope', (u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2, [Math.max(0.031, l * 1.05), w, w], hex, [0, Math.atan2(-d[2], d[0]) / RAD, Math.atan2(d[1], flat) / RAD]); }
  };

  // 때리거나 놓는 순간(초)
  const HIT = { boss: { attack: 0.2, skill: 0.2 }, kid: { attack: 0.2, skill: 0.4 }, cocoa: { attack: 0.24, skill: 0.5 }, bigSling: { attack: 1, skill: 1.5 }, sledBros: { attack: 0.17, skill: 0.2 }, plow: { attack: 0.4, skill: 0.33 } };
  M.HIT_HUMAN = HIT;

  // ───────── 골목대장: 거꾸로 쓴 냄비와 커다란 뚜껑 방패. 위가 납작한 통이고 앞이 둥근 판이다 ─────────
  const BOSS = 1.24;
  M.define('boss', {
    name: '골목대장', job: '앞에서 버티며 둘레의 적을 저만 치게 한다', line: '"다 덤벼!" 하고 외치는 골목대장', look: '투구처럼 거꾸로 쓴 부대 색 냄비, 부대 색 냄비 뚜껑 방패, 국자, 두툼한 외투', skillName: '다 덤벼!',
    r: 0.6, top: 1.66, extra: LEGS, rig: { ...joints(ONE, [0, 0, 0], BOSS), T: [-0.05, 1.24, 0] }, dur: { attack: 0.55, skill: 1.1, die: 1.3 },
    build(k) {
      k.at([0, 0, 0], BOSS); legs(k, ONE, { r: 0.1, z: 0.13 });
      // 무릎까지 오는 두툼한 외투와 떡볶이 단추
      k.on('B').add(k.lathe([[0, 0.24], [0.3, 0.24], [0.335, 0.27], [0.33, 0.38], [0.285, 0.52], [0.18, 0.63], [0, 0.65]], 20), CAMEL).add(k.flatRing(0.325, 0.03, 24), 'trim', [0, 0.27, 0]);
      if (k.near) for (const y of [0.34, 0.435, 0.53]) k.add(k.box(0.03, 0.03, 0.13, 0.014), COCOA, [0.345 - (y - 0.34) * 0.32, y, 0.02]);
      k.add(k.flatRing(0.2, 0.075, 20).scale(1, 0.85, 1), OAT, [0, 0.64, 0]).add(k.box(0.07, 0.22, 0.12, 0.034), OAT, [0.24, 0.53, 0.16], [-10, -28, 12]);
      head(k, ONE, { c: [0.02, 0.89, 0], r: 0.265, mouth: 'grin', brow: [-20, 19, 0.12], crown: true });
      // 냄비: 바닥이 위로 간 통. 테와 귀 둘
      const tilt = [0, 0, 15];
      k.on('T').add(k.lathe([[0.305, 0], [0.3, 0.14], [0.285, 0.23], [0.25, 0.265], [0, 0.265]], 24), 'P', [-0.045, 0.995, 0], tilt).add(k.flatRing(0.312, 0.036, 26), 'metal', [-0.045, 1.0, 0], tilt).add(k.flatRing(0.185, 0.014, 22), 'Pdark', [-0.114, 1.253, 0], tilt);
      for (const z of [-1, 1]) k.add(k.box(0.13, 0.045, 0.1, 0.022), RUBBER, [-0.06, 1.06, z * 0.345], tilt);
      // 뚜껑 방패: 앞 위를 본다
      const lean = [0, 0, -62], n = [Math.sin(62 * RAD), Math.cos(62 * RAD)], at = (d) => [0.37 + n[0] * d, 0.5 + n[1] * d, -0.12];
      arm(k, ONE, -1, [0.24, 0.46, -0.18], { sleeve: CAMEL, mitt: COCOA, r: 0.095 }).add(k.lathe([[0, -0.02], [0.36, -0.02], [0.375, 0.005], [0.34, 0.05], [0.2, 0.095], [0, 0.11]], 26), 'P', at(0), lean).add(k.flatRing(0.362, 0.046, 28), 'metal', at(0), lean).add(k.tube(0.085, 0.1, 0.03, 14), 'metal', at(0.105), lean).add(k.ball(0.062, [1, 0.8, 1], 10), RUBBER, at(0.15), lean); // 굵은 쇠테와 쇠 받침 위의 꼭지: 불꽃 진영의 부채와 갈리는 자리
      if (k.near) k.add(k.flatRing(0.2, 0.012, 22), 'Pdark', at(0.093), lean);
      // 국자
      arm(k, ONE, 1, [0.17, 0.44, 0.32], { sleeve: CAMEL, mitt: COCOA, r: 0.095 }); limb(k, [0.2, 0.34, 0.33], [0.3, 0.9, 0.41], 0.026, 'metal', 0.026, 8).add(k.lathe([[0, -0.1], [0.07, -0.085], [0.115, -0.02], [0.12, 0.015], [0.1, 0.015], [0.06, -0.05], [0, -0.06]], 16), 'metal', [0.345, 0.97, 0.42], [0, 0, -78]);
    },
    move(p, time, s, fx) { run(p, ONE, time, { period: 0.52, swing: 40, hop: 0.06, lean: 7, arms: 10, sway: 8 }); kick(fx, time, 0.52, -0.2, 2, 0.12); },
    beast(p, time, t, s) { if (s.hoist > 0) p.A.rz += 46 * s.hoist; }, // 왼팔은 뚜껑을 들고 있어, 물건을 들 때는 국자를 치켜든다
    attack(p, t, s, fx) { // 국자로 내려친다. 뚜껑은 앞에 그대로 든다
      p.A.rz += key(t, [[0, 0], [0.1, 62, 'out'], [0.2, -72, 'in'], [0.32, -58], [0.55, 0]]); p.A.ry += key(t, [[0.1, 0], [0.2, 22], [0.55, 0]]); p.B.ry += key(t, [[0, 0], [0.1, -22, 'out'], [0.2, 26, 'in'], [0.32, 20], [0.55, 0]]); p.B.rz += key(t, [[0, 0], [0.1, 9, 'out'], [0.2, -17, 'in'], [0.32, -12], [0.55, 0]]); p.B.x += key(t, [[0, 0], [0.1, -0.05], [0.2, 0.17, 'in'], [0.55, 0]]);
      p.FL.rz += key(t, [[0, 0], [0.2, 30, 'in'], [0.55, 0]]); p.FR.rz += key(t, [[0, 0], [0.2, -24, 'in'], [0.55, 0]]); squash(p.B, key(t, [[0, 1], [0.1, 1.05], [0.21, 0.92, 'in'], [0.55, 1]])); burst(fx, t, 0.19, 0.45, 0.85, 0.42, 0.2, 7, 0.36, 0.1);
    },
    skill(p, t, s, fx) { // 국자로 뚜껑을 땅땅땅 치며 외친다. 첫 소리가 0.2초
      const beat = [0.2, 0.42, 0.64]; let hit = 0; for (const a of beat) hit = Math.max(hit, key(t, [[a - 0.12, 0], [a - 0.05, -0.55, 'out'], [a, 1, 'in'], [a + 0.05, 0.9], [a + 0.13, 0]]));
      const on = key(t, [[0, 0], [0.12, 1, 'out'], [0.8, 1], [1.1, 0]]); p.A.ry += on * 30 + hit * 46; p.A.rz += on * 6 - Math.min(0, hit) * 40; p.A.x += on * 0.1; p.L.rz += on * 16; p.L.y += on * 0.07; p.B.rz += on * 9 - hit * 7; p.H.rz += on * 14; p.B.y += Math.max(0, Math.sin(span(t, 0.1, 0.3) * PI)) * 0.13; squash(p.B, 1 + on * 0.03 - Math.max(0, hit) * 0.06); p.L.x -= Math.max(0, hit) * 0.03;
      p.FR.rx -= on * 14; p.FL.rx += on * 14; // 다리를 벌리고 버틴다
      for (const a of beat) { const k = span(t, a, a + 0.42); if (k > 0 && k < 1) { fx('wave', 0.45, 0.72, -0.14, [0.35 + EASE.out(k) * 0.85, 1.6 * (1 - k), 0.35 + EASE.out(k) * 0.85], '#ffffff', [0, 0, -62]); } } for (let i = 0; i < 5; i++) { const k = span(t, 0.2 + i * 0.09, 0.55 + i * 0.09), c = i * 2.4; if (k > 0 && k < 1) fx('star', 0.7 + Math.cos(c) * k * 0.5, 0.85 + k * 0.35, -0.14 + Math.sin(c) * k * 0.6, 0.1 * Math.sin(k * PI), M.HEX.gold, [0, i * 40, 0]); }
    },
    faint(p, t, s, fx) { flop(p, t, ONE, 0.26); p.T.y += key(t, [[0.05, 0], [0.24, 0.5, 'out'], [0.46, 0, 'in']]); p.T.rz += key(t, [[0.05, 0], [0.46, 360, 'lin']]); dizzy(fx, t, 0.42, 1.0, -0.62, 0.86); burst(fx, t, 0.33, 0.65, -0.3, 0.06, 0, 9, 0.6, 0.14); vanish(p, t, fx, 1.04, 0.7, -0.3); },
  });

  // ───────── 눈싸움 꼬마: 모자를 뒤집어쓴 부대 색 패딩. 가장 작고, 위에서 보면 온통 부대 색인 동그라미다 ─────────
  M.define('kid', {
    name: '눈싸움 꼬마', job: '눈덩이를 던지고, 짝이 곁에 있으면 더 빨리 던진다', line: '둘이 모이면 더 신나는 꼬마', look: '모자를 뒤집어쓴 부대 색 패딩, 얼굴을 두른 흰 솜털, 손에 든 눈덩이', skillName: '한꺼번에 던지기',
    r: 0.4, top: 1.24, extra: LEGS, rig: { ...joints(ONE), X: [0.27, 0.68, 0.34], cheeks: blush([0, 0, 0], 1, [0.09, 0.865, 0], 0.262) }, dur: { attack: 0.62, skill: 0.95, die: 1.25 },
    build(k) {
      legs(k, ONE);
      k.on('B').add(k.lathe([[0, 0.25], [0.23, 0.25], [0.285, 0.285], [0.288, 0.335], [0.258, 0.365], [0.278, 0.4], [0.268, 0.455], [0.232, 0.49], [0.236, 0.53], [0.17, 0.61], [0, 0.63]], 18), 'P'); // 올록볼록한 패딩
      if (k.near) for (const [x, y, h] of [[0.281, 0.31, 0.07], [0.268, 0.42, 0.1], [0.23, 0.53, 0.07]]) k.add(k.box(0.03, h, 0.036, 0.012), 'trim', [x, y, 0], [0, 0, y > 0.5 ? 18 : 0]);
      // 머리에 뒤집어쓴 모자와 흰 솜털 테. 얼굴이 그 안에서 내다본다
      k.on('H').add(k.ball(0.335, [1, 0.98, 1.02], 16), 'P', [-0.05, 0.875, 0]).add(k.sweep([[-0.12, 1.02, 0], [-0.3, 1.1, 0], [-0.47, 1.08, 0]], [0.24, 0.14, 0.035], { steps: 7, round: 12 }), 'P').add(k.fluff(0.24, 0.058, 12), 'trim', [0.185, 0.875, 0], [0, 0, -86]);
      head(k, ONE, { c: [0.09, 0.865, 0], r: 0.262, hair: null, mouth: 'open', brow: [10, 24, 0.09] }); k.add(k.ball(0.12, [0.5, 0.5, 1.3], 8), HAIR, [0.27, 1.05, 0.03], [0, 0, -30]); // 모자 밑으로 삐져나온 앞머리
      arm(k, ONE, 1, [0.17, 0.6, 0.31]).on('X').snowball(0.115, [0.27, 0.7, 0.34]); arm(k, ONE, -1, [0.09, 0.36, -0.3]);
    },
    move(p, time, s, fx) { run(p, ONE, time, { period: 0.34, swing: 50, hop: 0.08, lean: 12, arms: 30 }); kick(fx, time, 0.34, -0.14); },
    beast(p, time, t, s) { raise(p, s); },
    attack(p, t, s, fx) { // 크게 젖혔다가 온몸으로 던진다. 놓는 때는 0.2초
      p.A.rz += key(t, [[0, 0], [0.13, 128, 'out'], [0.21, -46, 'in'], [0.38, -40], [0.62, 0]]); p.A.ry += key(t, [[0.13, 0], [0.21, 24, 'in'], [0.38, 20], [0.62, 0]]); p.L.rz += key(t, [[0, 0], [0.13, 74, 'out'], [0.21, -40, 'in'], [0.4, -34], [0.62, 0]]);
      p.B.ry += key(t, [[0, 0], [0.13, -44, 'out'], [0.21, 34, 'in'], [0.4, 28], [0.62, 0]]); p.B.rz += key(t, [[0, 0], [0.13, 20, 'out'], [0.21, -30, 'in'], [0.4, -25], [0.62, 0]]); p.B.x += key(t, [[0, 0], [0.13, -0.09, 'out'], [0.21, 0.15, 'in'], [0.62, 0]]); p.B.y += key(t, [[0, 0], [0.13, 0.12, 'out'], [0.21, 0, 'in']]);
      p.FL.rz += key(t, [[0, 0], [0.13, 46, 'out'], [0.21, 34], [0.62, 0]]); p.FR.rz += key(t, [[0, 0], [0.13, -8], [0.21, -40, 'in'], [0.4, -34], [0.62, 0]]); size(p.X, key(t, [[0.2, 1], [0.201, 0.001], [0.44, 0.001], [0.62, 1, 'back']])); lob(fx, s, t, 0.2, 0.55, 0.5, 0.95, 0.2, 2.2, 0.15, 0.115);
    },
    skill(p, t, s, fx) { // 두 손으로 큰 눈덩이를 머리 위로 들었다가 뛰어오르며 던진다. 놓는 때는 0.4초
      const up = key(t, [[0, 0], [0.26, 1, 'out'], [0.33, 1], [0.4, 0, 'in']]), go = key(t, [[0.33, 0], [0.41, 1, 'in'], [0.6, 0.9], [0.95, 0]]); p.A.rz += up * 82 - go * 60; p.A.rx += up * 22; p.L.rz += up * 168 + go * 20; p.L.rx -= up * 22; p.B.rz += up * 15 - go * 34; p.B.x += go * 0.16 - up * 0.05; p.B.y += key(t, [[0, 0], [0.12, -0.02], [0.33, 0.26, 'out'], [0.43, 0, 'in']]); squash(p.B, key(t, [[0, 1], [0.14, 0.86, 'out'], [0.3, 1.08], [0.44, 0.88, 'in'], [0.7, 1]])); p.H.rz += up * 12;
      p.FL.rz += up * 34 + go * 30; p.FR.rz -= up * 30 + go * 34; size(p.X, key(t, [[0, 1], [0.24, 2, 'out'], [0.4, 2], [0.401, 0.001], [0.78, 0.001], [0.95, 1, 'back']])); p.X.z -= up * 0.2; lob(fx, s, t, 0.4, 0.78, 0.5, 1.0, 0, 2.4, 0.2, 0.22); burst(fx, t, 0.38, 0.72, 0.45, 0.55, 0, 8, 0.45, 0.11);
    },
    faint(p, t, s, fx) { flop(p, t); dizzy(fx, t, 0.42, 0.98, -0.48, 0.72); burst(fx, t, 0.33, 0.62, -0.2, 0.05, 0, 8, 0.45, 0.11); vanish(p, t, fx, 1.0); },
  });

  // ───────── 코코아 수레: 줄무늬 차양을 친 작은 수레와 양 갈래 머리 아이. 위에서 보면 부대 색 줄무늬 네모다 ─────────
  const CART = [0.13, 0, 0], GIRL = { o: [-0.47, 0, 0], s: 0.9 };
  M.define('cocoa', {
    name: '코코아 수레', job: '코코아를 나눠 줘 고치고 방해를 푼다', line: '따뜻한 코코아를 나눠 주는 수레', look: '부대 색 줄무늬 차양을 친 작은 수레, 김이 나는 코코아 솥, 앞 선반의 컵, 양 갈래로 땋은 머리', skillName: '코코아 한 잔',
    r: 0.42, top: 1.62, long: 1.2, xParent: null, headAt: () => [-0.47, 0],
    extra: { ...LEGS, S: null, W: 'S', J: 'S' }, rig: { ...joints(ONE, GIRL.o, GIRL.s), S: CART, W: [0.13, 0.17, 0], J: [0.13, 1.3, 0], X: [0.52, 0.53, 0] }, dur: { attack: 0.7, skill: 1.1, die: 1.3 },
    build(k) {
      // 수레: 바퀴 둘, 나무 상자, 솥, 기둥 넷
      k.on('W'); for (const z of [-1, 1]) { k.add(k.tube(0.17, 0.17, 0.05, 18), 'woodLight', [0.13, 0.17, z * 0.33], [90, 0, 0]).add(k.ring(0.165, 0.028, 20), 'wood', [0.13, 0.17, z * 0.335]).add(k.ball(0.045, [1, 1, 0.7], 8), COCOA, [0.13, 0.17, z * 0.36]); if (k.near) for (const a of [0, 90]) k.add(k.box(0.3, 0.035, 0.02, 0.008), 'wood', [0.13, 0.17, z * 0.358], [0, 0, a]); }
      k.on('S').add(k.box(0.56, 0.26, 0.56, 0.04), 'wood', [0.13, 0.36, 0]).add(k.box(0.62, 0.05, 0.62, 0.02), 'woodLight', [0.13, 0.5, 0]).add(k.lathe([[0, 0], [0.17, 0], [0.2, 0.05], [0.2, 0.24], [0.185, 0.27], [0.165, 0.25], [0, 0.25]], 20), 'metal', [0.17, 0.52, 0]).add(k.tube(0.165, 0.165, 0.03, 16), COCOA, [0.17, 0.765, 0]);
      for (const x of [-0.13, 0.39]) for (const z of [-0.27, 0.27]) k.add(k.tube(0.02, 0.02, 0.86, 6), 'woodLight', [x, 0.93, z]);
      limb(k, [-0.14, 0.45, 0.2], [-0.34, 0.52, 0.2], 0.022, 'woodLight', 0.022, 7); limb(k, [-0.14, 0.45, -0.2], [-0.34, 0.52, -0.2], 0.022, 'woodLight', 0.022, 7).add(k.tube(0.025, 0.025, 0.46, 8), 'woodLight', [-0.34, 0.52, 0], [90, 0, 0]);
      k.add(k.box(0.025, 0.15, 0.36, 0.01), OAT, [0.41, 0.36, 0]); // 앞판
      // 차양: 가운데가 높은 줄무늬 천과 앞뒤로 늘어진 물결 자락
      k.on('J'); for (let i = -2; i <= 2; i++) { const odd = i % 2, w = odd ? 0.1 : 0.215, z = i * 0.16, y = 1.42 - Math.abs(i) * 0.045; k.add(k.box(0.8, 0.05, w, 0.02), odd ? 'trim' : 'P', [0.13, y, z], [i * 13, 0, 0]); for (const x of [-1, 1]) k.add(k.ball(w * 0.5, [0.3, 1.0, 1], 8), odd ? 'trim' : 'P', [0.13 + x * 0.395, y - 0.03, z]); }
      // 수레를 미는 아이
      k.at(GIRL.o, GIRL.s); legs(k, ONE, { pants: COCOA });
      k.on('B').add(k.lathe([[0, 0.2], [0.3, 0.2], [0.31, 0.24], [0.255, 0.42], [0.2, 0.56], [0.14, 0.62], [0, 0.63]], 18), OAT).add(k.flatRing(0.18, 0.062, 18), COCOA, [0, 0.62, 0]);
      head(k, ONE, { mouth: 'smile', lash: 1, open: 2.2 }); for (const z of [-1, 1]) for (const [x, y, r] of [[-0.02, 0.78, 0.075], [0, 0.66, 0.066], [0.02, 0.56, 0.055]]) k.add(k.ball(r, [1, 1, 1], 8), HAIR, [x, y, z * 0.29]); // 땋은 머리
      k.on('T').add(k.lathe([[0.2, -0.02], [0.27, 0.0], [0.33, 0.06], [0.3, 0.12], [0.16, 0.16], [0, 0.17]], 20), COCOA, [-0.05, 1.06, 0], [6, 0, 12]).add(k.ball(0.035, [1, 1.2, 1], 7), COCOA, [-0.09, 1.25, 0.02]); // 베레모
      arm(k, ONE, 1, [0.16, 0.52, 0.26], { sleeve: OAT, mitt: COCOA }); arm(k, ONE, -1, [0.16, 0.52, -0.26], { sleeve: OAT, mitt: COCOA });
      k.at().on('S').add(k.box(0.2, 0.045, 0.4, 0.018), 'woodLight', [0.5, 0.5, 0]).on('X').add(k.tube(0.095, 0.082, 0.17, 14), 'trim', [0.52, 0.61, 0]).add(k.ring(0.055, 0.021, 12), 'trim', [0.52, 0.61, 0.105]).add(k.tube(0.078, 0.078, 0.02, 12), COCOA, [0.52, 0.696, 0]); // 앞 선반의 컵
    },
    always(p, time, s, fx) { if (s.clip === 'die') return; p.J.rx += Math.sin(time * 2.1) * 1.5; for (let i = 0; i < 2; i++) { const k = (time * 0.7 + i / 2 + (s.seed || 0)) % 1; fx('puff', 0.4 + k * 0.12, 0.82 + k * 0.42, (i - 0.5) * 0.12, 0.075 * Math.sin(k * PI)); } }, // 솥의 김
    move(p, time, s, fx) { run(p, ONE, time, { period: 0.42, swing: 40, hop: 0.04, lean: 13, arms: 0 }); p.W.rz -= time * 700 % 360; p.S.y += Math.abs(Math.sin(time * 15)) * 0.02; p.S.rz += Math.sin(time * 15) * 1.6; p.J.rz += Math.sin(time * 15 - 0.8) * 2; p.X.y += p.S.y; kick(fx, time, 0.42, -0.6); },
    beast(p, time, t, s, clip) { raise(p, s, 130); if (clip === 'hit' || clip === 'stun') { p.S.rz += p.B.rz * 0.5; p.J.rx += p.B.rx; } },
    attack(p, t, s, fx) { // 수레를 콩 밀어 앞 선반의 컵을 내준다. 컵이 뜨는 때는 0.24초
      const push = key(t, [[0, 0], [0.12, -0.4, 'out'], [0.24, 1, 'in'], [0.42, 0.55], [0.7, 0]]); p.B.x += push * 0.1; p.B.rz -= push * 13; p.B.y += Math.max(0, Math.sin(span(t, 0.06, 0.26) * PI)) * 0.08; p.FL.rz += push * 26; p.FR.rz -= push * 24; p.H.rz += push * 9; p.S.x += push * 0.08; p.S.rz -= push * 4; p.J.rz += push * 5; p.W.rz -= push * 26; if (t > 0.24 && t < 0.55) p.E.sy = 0.16;
      if (t < 0.55) { p.X.x += key(t, [[0, 0], [0.24, 0.12, 'in'], [0.54, 0.72, 'lin']]); p.X.y += key(t, [[0, 0], [0.12, -0.02], [0.3, 0.42, 'out'], [0.54, 0.16, 'in']]); p.X.rz -= span(t, 0.24, 0.54) * 34; } size(p.X, key(t, [[0, 1], [0.28, 1.45, 'out'], [0.46, 1.35], [0.54, 0.001], [0.57, 0.001], [0.7, 1, 'back']]));
      for (let i = 0; i < 3; i++) { const k = span(t, 0.26 + i * 0.05, 0.6 + i * 0.04); if (k > 0 && k < 1) { fx('cross', 0.85 + i * 0.16, 0.95 + k * 0.42, (i - 1) * 0.24, 0.085 * Math.sin(k * PI), M.HEX.mint); fx('puff', 0.7 + i * 0.12, 1.0 + k * 0.4, (i - 1) * 0.1, 0.075 * Math.sin(k * PI)); } }
    },
    skill(p, t, s, fx) { // 큰 컵 가득 담아 띄웠다가 앞으로 던져 놓는다. 놓는 때는 0.5초
      const up = key(t, [[0, 0], [0.12, -0.25, 'out'], [0.36, 1, 'out'], [0.43, 1], [0.5, 0, 'in']]), go = key(t, [[0.43, 0], [0.5, 1, 'in'], [0.7, 0.8], [1.1, 0]]); p.B.y += Math.max(0, up) * 0.2; p.B.rz += up * 13 - go * 24; p.B.x += go * 0.1; p.A.rz += up * 78; p.L.rz += up * 78; p.FR.rz += up * 24 - go * 26; p.FL.rz -= up * 18 - go * 30; p.H.rz += up * 9; p.S.rz += up * 10 - go * 10; p.S.y += Math.max(0, up) * 0.05; p.J.rz += up * 5 - go * 9; squash(p.B, key(t, [[0, 1], [0.12, 0.88], [0.34, 1.06], [0.5, 0.9, 'in'], [0.8, 1]]));
      if (t < 0.52) { p.X.y += Math.max(0, up) * 0.46 + go * 0.4; p.X.x += Math.max(0, up) * 0.06 + go * 0.4; p.X.rz += up * 16 - go * 50; } size(p.X, key(t, [[0, 1], [0.1, 0.9], [0.36, 2.5, 'back'], [0.5, 2.5], [0.52, 0.001], [0.92, 0.001], [1.1, 1, 'back']]));
      for (let i = 0; i < 4; i++) { const k = span(t, 0.16 + i * 0.07, 0.48 + i * 0.05); if (k > 0 && k < 1) fx('puff', 0.58 + (hash(i) - 0.5) * 0.25, 1.15 + k * 0.45, (hash(i + 4) - 0.5) * 0.3, 0.12 * Math.sin(k * PI)); } burst(fx, t, 0.49, 0.85, 0.95, 0.85, 0, 9, 0.5, 0.12); lob(fx, s, t, 0.5, 0.86, 0.9, 1.2, 0, 1.9, 0.35, 0.18, 0.1, '#8a5a40');
    },
    faint(p, t, s, fx) { size(p.X, Math.max(0.001, 1 - span(t, 0.05, 0.2))); flop(p, t, ONE, 0.18); const tip = key(t, [[0.05, 0], [0.4, 1, 'in'], [0.5, 0.9, 'out'], [0.6, 1]]); p.S.rx += tip * 78; p.S.y += tip * 0.3; p.S.z += tip * 0.1; p.J.rx += tip * 12; dizzy(fx, t, 0.42, 1.0, -0.85, 0.66); burst(fx, t, 0.36, 0.75, 0.2, 0.08, 0.4, 10, 0.55, 0.14); vanish(p, t, fx, 1.04, 0.7, -0.1); },
  });

  // ───────── 큰 새총조: 키보다 큰 갈래 나무와 부대 색 고무줄, 고무줄을 당기는 두 아이. 위에서 보면 V 자다 ─────────
  const KIDS = { a: { o: [-0.5, 0, 0.27], s: 0.8 }, b: { o: [-0.56, 0, -0.27], s: 0.8 } }, FORK = { tip: [0.33, 1.3, 0.43], rest: [-0.08, 0.86, 0] };
  M.define('bigSling', {
    name: '큰 새총조', job: '자리를 잡고 멀리 넓게 쏜다', line: '둘이 힘을 합쳐 당기는 큰 새총', look: '아이 키보다 큰 갈래 나무 새총, 두 아이가 함께 당기는 굵은 부대 색 고무줄, 부대 색 털모자 둘', skillName: '왕구슬',
    r: 0.5, top: 1.5, long: 1.3, xParent: null, headAt: () => [-0.5, 0.27],
    extra: { ...LEGS, ...SECOND, D: null, J: 'X', W: 'X' }, rig: { ...joints(ONE, KIDS.a.o, KIDS.a.s), ...joints(TWO, KIDS.b.o, KIDS.b.s), D: [0.33, 0.1, 0], X: FORK.rest, J: FORK.rest, W: FORK.rest }, dur: { attack: 1.55, skill: 2.1, die: 1.35 },
    build(k) {
      // 갈래 나무: 밑동은 작은 썰매에 꽂혀 있다
      k.on('D'); for (const z of [-1, 1]) k.add(k.sweep([[-0.1, 0.09, z * 0.2], [0.02, 0.045, z * 0.2], [0.5, 0.045, z * 0.2], [0.66, 0.1, z * 0.2], [0.68, 0.22, z * 0.2]], [0.032, 0.036, 0.036, 0.034, 0.028], { steps: 10, round: 7, wide: 1.3 }), 'woodLight');
      k.add(k.box(0.5, 0.07, 0.52, 0.03), 'woodLight', [0.3, 0.13, 0]).add(k.tube(0.095, 0.12, 0.62, 12), 'wood', [0.33, 0.44, 0]).add(k.ball(0.125, [1, 1, 1.1], 10), 'wood', [0.33, 0.76, 0]);
      for (const z of [-1, 1]) { limb(k, [0.33, 0.76, z * 0.03], [0.33, 1.02, z * 0.33], 0.088, 'wood', 0.082); limb(k, [0.33, 1.02, z * 0.33], [0.33, 1.42, z * 0.44], 0.082, 'wood', 0.07).add(k.tube(0.1, 0.1, 0.17, 14), 'P', [0.33, 1.29, z * 0.405], [z * 15, 0, 0]); }
      k.add(k.tube(0.115, 0.12, 0.2, 14), 'P', [0.33, 0.5, 0]); // 손잡이에 감은 천
      // 가죽 받침과 눈덩이, 왕구슬
      k.on('X').add(k.ball(0.13, [0.35, 0.85, 1.35], 9), COCOA, [-0.14, 0.86, 0]).on('J').snowball(0.15, [-0.03, 0.87, 0]).on('W').add(k.ball(0.23, [1, 1, 1], 16), 'ice', [0.02, 0.89, 0]).add(k.ring(0.2, 0.055, 18), 'P', [0.02, 0.89, 0], [30, 20, 0]).add(k.ring(0.2, 0.05, 18), 'P', [0.02, 0.89, 0], [100, 0, 0]);
      // 두 아이: 뒤로 늘어진 고깔모자, 색이 다른 외투
      for (const [b, q, coat, mouth, side] of [[ONE, KIDS.a, CAMEL, 'open', 1], [TWO, KIDS.b, OAT, 'flat', -1]]) {
        k.at(q.o, q.s); legs(k, b); k.on(b.body).add(k.lathe([[0, 0.25], [0.24, 0.25], [0.275, 0.29], [0.27, 0.41], [0.22, 0.55], [0.15, 0.62], [0, 0.63]], 16), coat).add(k.flatRing(0.17, 0.06, 16), side > 0 ? OAT : CAMEL, [0, 0.62, 0]);
        head(k, b, { mouth, brow: [-12, 21, 0.1] }); k.on(b.hat);
        if (side > 0) k.add(k.sweep([[0.02, 0.98, 0], [-0.06, 1.18, 0], [-0.24, 1.26, 0.05], [-0.46, 1.1, 0.1]], [0.285, 0.22, 0.12, 0.04], { steps: 10, round: 13 }), 'P').add(k.pom(0.09), 'trim', [-0.5, 1.04, 0.11]); else k.add(k.dome(0.29, [1, 0.95, 1.02], 15), 'P', [0, 0.97, 0], [0, 0, 12]).add(k.pom(0.115), 'trim', [-0.07, 1.29, 0]);
        k.add(k.flatRing(0.278, 0.05, 20), 'Pdark', [0.015, 0.985, 0], [0, 0, 14]);
        arm(k, b, 1, [0.26, 0.5, 0.12], { sleeve: coat, mitt: COCOA }); arm(k, b, -1, [0.26, 0.5, -0.12], { sleeve: coat, mitt: COCOA });
      }
    },
    always(p, time, s) { if (s.clip !== 'skill') size(p.W, 0.001); },
    move(p, time, s, fx) { run(p, ONE, time, { period: 0.46, swing: 38, hop: 0.05, lean: 14, arms: 6 }); p.D.rz += Math.sin(time * 13) * 2.4; p.D.y += Math.abs(Math.sin(time * 13)) * 0.02; p.X.y += Math.sin(time * 13 - 0.6) * 0.03; kick(fx, time, 0.46, -0.65); },
    beast(p, time, t, s, clip, fx) {
      if (clip === 'die') return; twin(p); raise(p, s, 130);
      if (clip === 'move') { const q = {}; for (const n in ONE) if (n !== 'hat' && n !== 'eye') q[n] = p[TWO[n]]; q.rightLeg.rz *= -1; q.leftLeg.rz *= -1; } // 둘의 걸음이 엇갈린다
      if (clip === 'attack' || clip === 'skill') { p.S.rz += p.B.rz * 0.12; p.S.y += p.B.y * 0.6; }
      bands(p, s, fx);
    },
    pull(p, t, off, far, end, fx) { // 고무줄을 off 초까지 당겼다가 놓는다. 둘은 뒤로 몸을 젖혔다가 앞으로 쏠린다
      const back = key(t, [[0, 0], [off * 0.62, 0.86, 'io'], [off - 0.06, 1, 'io'], [off, 0, 'in']]), shake = back > 0.8 && t < off ? Math.sin(t * 60) * 0.008 : 0, spring = t > off ? Math.sin((t - off) * 38) * Math.exp(-(t - off) * 7) : 0, fallOn = key(t, [[off, 0], [off + 0.09, 1, 'out'], [off + 0.3, 0.9], [end, 0]]);
      p.X.x += -back * far + spring * 0.42 + shake; p.X.y += -back * 0.12 + spring * 0.05; p.D.rz += back * 5 - spring * 7; p.B.x += -back * (far - 0.05) * 0.9; p.B.rz += back * 24 - fallOn * 24; p.B.y += key(t, [[off, 0], [off + 0.1, 0.12, 'out'], [off + 0.24, 0, 'in']]); const grip = back * 18 + fallOn * 88; p.A.rz += grip; p.L.rz += grip; p.H.rz -= back * 12 - fallOn * 14; p.FR.rz += back * 8 - fallOn * 16; p.FL.rz -= back * 10 - fallOn * 22; p.B.y -= back * 0.035; if (back > 0.6) p.E.sy = 0.5;
      if (t > off) size(p.J, t < end - 0.2 ? 0.001 : span(t, end - 0.2, end)); burst(fx, t, off, off + 0.32, 0.62, 1.0, 0, 9, 0.5, 0.12); burst(fx, t, off, off + 0.3, -0.5, 0.05, 0, 6, 0.5, 0.1);
    },
    attack(p, t, s, fx) { M.UNITS.bigSling.pull(p, t, 1, 0.42, 1.55, fx); lob(fx, s, t, 1, 1.5, 0.4, 1.05, 0, 2.6, 0.7, 0.15); },
    skill(p, t, s, fx) { M.UNITS.bigSling.pull(p, t, 1.5, 0.52, 2.1, fx); size(p.J, 0.001); size(p.W, t < 1.5 ? key(t, [[0, 0.2], [0.25, 1, 'back']]) : 0.001); p.W.rz += t * 60; lob(fx, s, t, 1.5, 1.95, 0.4, 1.05, 0, 2.6, 0.9, 0.23, 0.2, M.HEX.ice); },
    faint(p, t, s, fx) { twin(p); flop(p, t, ONE, 0.17); flop(p, t - 0.05, TWO, 0.17); const tip = key(t, [[0.1, 0], [0.48, 1, 'in'], [0.56, 0.94, 'out'], [0.64, 1]]); p.D.rz -= tip * 82; p.D.y += tip * 0.06; size(p.X, 1 - span(t, 0.05, 0.2) * 0.999); dizzy(fx, t, 0.42, 1.02, -0.9, 0.62, 0.27); dizzy(fx, t, 0.47, 1.02, -0.96, 0.62, -0.27); burst(fx, t, 0.44, 0.8, 0.9, 0.06, 0, 10, 0.55, 0.13); vanish(p, t, fx, 1.08, 0.8, -0.3); },
  });
  // 고무줄: 갈래 끝과 가죽 받침을 잇는다. 두 끝이 서로 다른 마디라 매 순간의 자리를 이어 그린다
  function bands(p, s, fx) {
    const g = M.UNITS.bigSling.rig, k = p.root.sx, hex = TEAM(s); if (p.X.sx < 0.02) return;
    for (const z of [-1, 1]) rope(fx, carry(p.D, g.D, [0.33, 1.3, z * 0.41]), carry(p.X, g.X, [-0.14, 0.86, z * 0.13]), 0.085 * k, hex);
  }

  // ───────── 눈썰매 형제: 앞에서 줄을 끄는 형과, 긴 썰매에 앉은 부대 색 곰 털옷의 동생. 앞뒤로 길다 ─────────
  const ELDER = { o: [0.52, 0, 0], s: 0.98 }, BABY = { o: [-0.42, 0.12, 0], s: 0.82 };
  M.define('sledBros', {
    name: '눈썰매 형제', job: '들이받고, 달리면서 동생이 눈을 던진다', line: '형이 끌고 동생이 던지는 단짝', look: '줄을 끄는 형의 휘날리는 부대 색 목도리와 머리띠, 앞이 말린 긴 나무 썰매, 부대 색 곰 털옷을 입고 앉은 동생', skillName: '형제 돌진',
    r: 0.55, top: 1.34, long: 1.75, xParent: 'B', headAt: () => [0.52, 0],
    extra: { ...LEGS, S: null, N: 'S', J: 'N', KR2: 'N', KL2: 'N' }, rig: { ...joints(ONE, ELDER.o, ELDER.s), S: [-0.4, 0.05, 0], N: seat([0, 0.16, 0], BABY.o, BABY.s), J: seat([0, 0.52, 0], BABY.o, BABY.s), KR2: seat([0, 0.45, 0.19], BABY.o, BABY.s), KL2: seat([0, 0.45, -0.19], BABY.o, BABY.s), X: [0.34, 0.66, -0.04] }, dur: { attack: 0.55, skill: 1.1, die: 1.35 },
    build(k) {
      // 썰매 판: 앞이 말려 올라간 넓은 판과 날 둘
      k.on('S').add(k.sweep([[-0.98, 0.17, 0], [-0.7, 0.13, 0], [-0.25, 0.13, 0], [-0.02, 0.18, 0], [0.07, 0.31, 0], [0.0, 0.41, 0]], [0.034, 0.036, 0.036, 0.036, 0.034, 0.03], { steps: 18, round: 10, wide: 8.6 }), 'woodLight');
      for (const z of [-1, 1]) k.add(k.box(0.92, 0.05, 0.05, 0.02), 'wood', [-0.5, 0.05, z * 0.2]).add(k.box(0.8, 0.075, 0.06, 0.026), 'P', [-0.52, 0.185, z * 0.255]);
      // 앉은 동생: 곰 귀가 달린 부대 색 털옷
      k.at(BABY.o, BABY.s).on('N'); for (const z of [-1, 1]) { limb(k, [0.02, 0.14, z * 0.11], [0.34, 0.12, z * 0.15], 0.085, 'P').add(k.ball(0.09, [0.9, 1.15, 1], 8), BOOT, [0.42, 0.15, z * 0.155]); }
      k.add(k.ball(0.25, [1, 1.02, 1], 13), 'P', [0, 0.29, 0]).add(k.ball(0.17, [0.5, 1, 1], 10), OAT, [0.18, 0.29, 0]).on('J').add(k.ball(0.315, [1, 0.98, 1.02], 15), 'P', [-0.045, 0.73, 0]); for (const z of [-1, 1]) k.add(k.ball(0.115, [0.6, 1, 1], 9), 'P', [-0.05, 1.03, z * 0.215]).add(k.ball(0.062, [0.5, 1, 1], 7), OAT, [0.012, 1.035, z * 0.215]);
      head(k, { ...ONE, head: 'J', eye: 'J' }, { c: [0.075, 0.715, 0], r: 0.25, hair: null, mouth: 'open' }); k.add(k.flatRing(0.262, 0.04, 20), OAT, [0.125, 0.715, 0], [0, 0, -90]).on('N');
      limb(k.on('KR2'), [0, 0.45, 0.19], [0.14, 0.62, 0.32], 0.075, 'P').add(k.ball(0.08, [1, 1, 1], 8), 'trim', [0.17, 0.67, 0.34]).snowball(0.115, [0.22, 0.76, 0.35]); limb(k.on('KL2'), [0, 0.45, -0.19], [0.2, 0.36, -0.25], 0.075, 'P').add(k.ball(0.08, [1, 1, 1], 8), 'trim', [0.25, 0.35, -0.26]);
      // 끄는 형: 짧은 외투, 귀마개, 뒤로 휘날리는 긴 목도리
      k.at(ELDER.o, ELDER.s); legs(k, ONE); k.on('B').add(k.lathe([[0, 0.26], [0.24, 0.26], [0.27, 0.3], [0.26, 0.42], [0.21, 0.56], [0.15, 0.62], [0, 0.63]], 17), CAMEL).add(k.flatRing(0.185, 0.07, 18), 'P', [0, 0.635, 0]);
      head(k, ONE, { mouth: 'grin', brow: [-16, 21, 0.11], open: 2.4 }); k.add(k.ball(0.2, [1.1, 0.62, 1.15], 11), HAIR, [0.04, 1.08, 0]); for (const [x, z, a] of [[0.17, 0.07, -20], [0.12, -0.1, -8], [-0.08, 0.02, 24]]) k.add(k.cone(0.07, 0.17, 6), HAIR, [x, 1.17, z], [0, 0, a]); // 삐죽 솟은 머리
      k.on('T').add(k.ring(0.297, 0.05, 22, PI).scale(1, 1, 2.1).rotateY(PI / 2), 'P', [0.0, 0.9, 0], [0, 0, 4]); for (const z of [-1, 1]) k.add(k.ball(0.115, [1, 1, 0.6], 10), 'trim', [0.0, 0.89, z * 0.3]); // 넓은 부대 색 머리띠와 귀마개
      for (const z of [1, -1]) arm(k, ONE, z, [-0.1, 0.42, z * 0.3], { sleeve: CAMEL, mitt: 'trim' });
      k.on('X').add(k.sweep([[-0.12, 0.65, -0.05], [-0.34, 0.72, -0.07], [-0.58, 0.66, -0.05], [-0.8, 0.74, -0.02]], [0.03, 0.034, 0.034, 0.028], { steps: 9, round: 9, wide: 3.6 }), 'P');
    },
    always(p, time, s) { const fast = s.clip === 'move' || s.moving; p.X.rz += Math.sin(time * (fast ? 23 : 3)) * (fast ? 9 : 4) + (fast ? -4 : 46); p.X.ry += Math.sin(time * (fast ? 17 : 2)) * 7; p.J.ry += Math.sin(time * 0.9) * 12; p.J.y += Math.sin(time * 5) * 0.01; },
    move(p, time, s, fx) { // 형제 돌진으로 밀고 나가는 동안은 게임이 attack 0.2초에 멈춰 두고 moving 으로 부른다. 그때는 더 낮게, 더 빨리 달린다
      const dash = s.clip === 'attack'; run(p, ONE, time, dash ? { period: 0.2, swing: 62, hop: 0.1, lean: 30, arms: 8 } : { period: 0.29, swing: 56, hop: 0.09, lean: 20, arms: 12 }); glide(p, time, fx, dash ? 1.7 : 1);
    },
    beast(p, time, t, s, clip, fx) {
      if (clip === 'die') return; raise(p, s, 130); if (clip === 'hit' || clip === 'stun') { p.N.rz += p.B.rz * 0.8; p.N.rx += p.B.rx; p.J.rx += p.H.rx; }
      const g = M.UNITS.sledBros.rig, k = p.root.sx; for (const [n, z] of [['A', 1], ['L', -1]]) rope(fx, carry(p.B, g.B, carry(p[n], g[n], seat([-0.12, 0.4, z * 0.32], ELDER.o, ELDER.s))), carry(p.S, g.S, [0.03, 0.36, z * 0.19]), 0.034 * k, '#6b4a34', 0.03, 3);
    },
    attack(p, t, s, fx) {
      if (s.moving) return; // 돌진하는 중이다. 자세는 move 가 이미 잡았다
      // 멈춰 서서는 형이 어깨로 들이받고 동생이 눈덩이를 휘두른다. 부딪는 때는 0.17초
      p.B.x += key(t, [[0, 0], [0.09, -0.12, 'out'], [0.17, 0.26, 'in'], [0.3, 0.18], [0.55, 0]]); p.B.rz += key(t, [[0, 0], [0.09, 12, 'out'], [0.17, -30, 'in'], [0.3, -22], [0.55, 0]]); p.B.ry += key(t, [[0, 0], [0.09, -14], [0.17, 26, 'in'], [0.55, 0]]); p.FR.rz += key(t, [[0, 0], [0.17, -38, 'in'], [0.55, 0]]); p.FL.rz += key(t, [[0, 0], [0.17, 34, 'in'], [0.55, 0]]); p.H.rz += key(t, [[0.1, 0], [0.17, 14], [0.55, 0]]); p.S.x += key(t, [[0.1, 0], [0.24, 0.12, 'out'], [0.55, 0]]); p.N.rz += key(t, [[0.1, 0], [0.22, -14, 'out'], [0.55, 0]]); p.KR2.rz += key(t, [[0, 0], [0.12, 40], [0.24, -60, 'in'], [0.55, 0]]); burst(fx, t, 0.16, 0.42, 1.0, 0.55, 0, 7, 0.4, 0.1);
    },
    skill(p, t, s, fx) { // 형이 몸을 숙이고 발을 굴렀다가 튀어 나간다. 나가는 때는 0.2초(그 뒤로는 게임이 움직이고 attack 을 부른다)
      const low = key(t, [[0, 0], [0.13, 1, 'out'], [0.2, 0, 'in']]), go = key(t, [[0.13, 0], [0.24, 1, 'in'], [0.8, 1], [1.1, 0]]); p.B.y -= low * 0.05; squash(p.B, 1 - low * 0.14 + go * 0.03); p.B.x += -low * 0.14 + go * (s.demo ? 0.5 : 0.1); p.S.x += -low * 0.05 + go * (s.demo ? 0.5 : 0.1); p.S.rz += go * 5; if (go > 0.2) { run(p, ONE, s.time || 0, { period: 0.2, swing: 62 * go, hop: 0.1, lean: 28 * go, arms: 8 }); glide(p, s.time || 0, fx, 1.7 * go); } else p.B.rz -= low * 16; p.KR2.rz += go * 40; p.KL2.rz += go * 120; p.J.rz += go * 12;
    },
    faint(p, t, s, fx) { flop(p, t, ONE, 0.2); const roll = key(t, [[0.05, 0], [0.42, 1, 'in']]); p.S.rx += roll * 24; p.S.y += Math.sin(span(t, 0.05, 0.42) * PI) * 0.2; p.N.rx += roll * 62; p.N.z += roll * 0.34; p.N.y += roll * 0.08 + Math.sin(span(t, 0.05, 0.42) * PI) * 0.22; p.KR2.rx -= roll * 40; p.KL2.rx += roll * 40; dizzy(fx, t, 0.42, 1.02, 0.05, 0.74); burst(fx, t, 0.38, 0.75, -0.3, 0.06, 0.3, 10, 0.55, 0.14); vanish(p, t, fx, 1.08, 0.8, 0); },
  });
  // 썰매가 눈을 가르며 미끄러진다. power 가 크면 앞이 들리고 눈보라가 커진다
  function glide(p, time, fx, power) {
    p.S.y += Math.abs(Math.sin(time * 17)) * 0.018; p.S.rz += 1.5 + power * 1.5 + Math.sin(time * 11) * 1.6; p.S.ry += Math.sin(time * 5) * 4; p.N.rz += 7 + Math.sin(time * 11 - 0.8) * 4; p.KR2.rz += Math.sin(time * 9) * 16 + 14; p.KL2.rz += Math.sin(time * 9 + 1) * 10;
    for (let i = 0; i < 8; i++) { const k = (time * 2.7 + i / 8) % 1, z = i % 2 ? 1 : -1; fx('puff', -0.85 - k * 0.8, 0.06 + Math.sin(k * PI) * 0.2 * power * (0.6 + hash(i)), z * (0.24 + k * 0.24 * hash(i + 4)), 0.11 * power * (1 - k) * (0.6 + hash(i + 2) * 0.7)); }
  }

  // ───────── 제설차: 넓은 눈삽날을 단 작은 차. 아이가 뚜껑 없는 운전석에서 내다본다. 위에서 보면 T 자다 ─────────
  const DRIVER = { o: [-0.34, 0.5, 0], s: 1.0 };
  M.define('plow', {
    name: '제설차', job: '밀고 지나가며 땅 위의 것을 치우고 길을 낸다', line: '무엇이든 밀고 가는 꼬마 제설차', look: '차보다 넓은 쇠 눈삽날, 부대 색 차체, 무한궤도, 뚜껑 없는 운전석에서 내다보는 아이', skillName: '밀고 나가기',
    r: 0.8, top: 1.92, long: 1.35, xParent: 'B', headAt: () => [-0.34, 0],
    extra: { S: 'B', W: 'B', J: 'B' }, rig: { cheeks: blush(DRIVER.o, DRIVER.s), B: [0, 0, 0], H: seat([0, 0.62, 0], DRIVER.o, DRIVER.s), E: seat([0.27, 0.88, 0], DRIVER.o, DRIVER.s), T: seat([-0.02, 0.95, 0], DRIVER.o, DRIVER.s), L: seat([0, 0.55, 0], DRIVER.o, DRIVER.s), A: [0.5, 0.32, 0], X: [-0.78, 1.16, -0.3], S: [-0.34, 0.8, 0], W: [0.1, 0.55, 0], J: [-0.72, 0.95, 0.3] }, dur: { attack: 0.95, skill: 1.4, die: 1.5 },
    build(k) {
      // 무한궤도 둘
      k.on('B'); for (const z of [-1, 1]) { k.add(k.box(1.3, 0.38, 0.26, 0.17), TIRE, [-0.08, 0.2, z * 0.46]); if (k.near) { for (const x of [-0.52, -0.23, 0.07, 0.36]) k.add(k.tube(0.1, 0.1, 0.03, 12), 'metal', [x, 0.18, z * 0.595], [90, 0, 0]); for (let i = 0; i < 6; i++) k.add(k.box(0.07, 0.03, 0.28, 0.01), 'metalDark', [-0.55 + i * 0.19, 0.392, z * 0.46]); } }
      k.add(k.box(1.2, 0.24, 0.7, 0.05), 'metalDark', [-0.08, 0.36, 0]);
      // 차체: 앞의 보닛, 위가 열린 운전석, 바퀴 위 덮개
      k.add(k.box(0.52, 0.34, 0.66, 0.1), 'P', [0.3, 0.62, 0]).add(k.box(0.72, 0.5, 0.84, 0.12), 'P', [-0.36, 0.68, 0]).add(k.box(0.44, 0.05, 0.54, 0.02), 'ink', [-0.33, 0.925, 0]); for (const z of [-1, 1]) k.add(k.box(1.18, 0.07, 0.3, 0.03), 'P', [-0.1, 0.44, z * 0.47]).add(k.ball(0.075, [0.7, 1, 1], 9), '#fff3b0', [0.555, 0.68, z * 0.21]);
      k.add(k.box(0.035, 0.24, 0.62, 0.015), 'ice', [0.03, 0.96, 0], [0, 0, 14]).add(k.box(0.05, 0.04, 0.68, 0.018), 'trim', [0.0, 1.085, 0], [0, 0, 14]);
      if (k.near) for (const z of [-0.1, 0, 0.1]) k.add(k.box(0.02, 0.16, 0.035, 0.008), 'metalDark', [0.562, 0.56, z]);
      // 배기통과 경광등
      k.add(k.tube(0.045, 0.05, 0.42, 10), 'metalDark', [-0.72, 1.05, 0.3]).add(k.tube(0.02, 0.02, 0.3, 6), 'metalDark', [-0.72, 1.0, -0.3]).on('X').add(k.dome(0.08, [1, 1.3, 1], 10), 'gold', [-0.72, 1.14, -0.3]);
      // 눈삽날: 앞이 오목한 넓은 쇠판과 부대 색 윗단
      k.on('A'); for (const z of [-1, 1]) limb(k, [0.42, 0.3, z * 0.24], [0.86, 0.27, z * 0.24], 0.05, 'metalDark', 0.05, 8);
      const blade = [[0.98, 0.02], [0.9, 0.12], [0.87, 0.28], [0.9, 0.44], [0.99, 0.58], [1.04, 0.56], [0.96, 0.42], [0.94, 0.28], [0.97, 0.13], [1.05, 0.03]];
      k.add(new T.ExtrudeGeometry(new T.Shape(blade.map(([a, b]) => new T.Vector2(a, b))), { depth: 1.76, bevelEnabled: false }).translate(0, 0, -0.88), 'metal').add(k.box(0.13, 0.08, 1.82, 0.03), 'P', [1.0, 0.6, 0], [0, 0, 24]); for (const z of [-1, 1]) k.add(k.box(0.2, 0.56, 0.05, 0.02), 'P', [0.98, 0.31, z * 0.885]);
      // 운전하는 아이: 귀 덮개 모자와 물안경
      k.at(DRIVER.o, DRIVER.s).on('S').add(k.ball(0.25, [1, 1.05, 1.05], 12), OAT, [0, 0.45, 0]).add(k.flatRing(0.18, 0.066, 18), CAMEL, [0, 0.63, 0]); head(k, ONE, { mouth: 'grin', brow: [-14, 20, 0.1], crown: true });
      const r = [0, 0, 12]; k.on('T').add(k.dome(0.3, [1, 0.96, 1.02], 15), CAMEL, [-0.02, 0.965, 0], r).add(k.flatRing(0.298, 0.035, 22), OAT, [-0.02, 0.97, 0], r); for (const z of [-1, 1]) k.add(k.box(0.17, 0.24, 0.07, 0.034), CAMEL, [-0.03, 0.86, z * 0.29], [z * 6, 0, 6]).add(k.ring(0.075, 0.026, 14).rotateY(PI / 2), RUBBER, [0.225, 1.1, z * 0.09], [0, z * -20, 30]).add(k.ball(0.066, [0.4, 1, 1], 8), 'ice', [0.222, 1.1, z * 0.09], [0, z * -20, 30]);
      k.on('L'); for (const z of [-1, 1]) limb(k, [0, 0.54, z * 0.2], [0.24, 0.47, z * 0.13], 0.08, OAT).add(k.ball(0.08, [1, 1, 1], 8), CAMEL, [0.29, 0.46, z * 0.12]); k.add(k.ring(0.14, 0.022, 18).rotateY(PI / 2), RUBBER, [0.31, 0.46, 0], [0, 0, 24]);
    },
    always(p, time, s, fx) { if (s.clip === 'die') return; const fast = s.clip === 'move' || s.moving, v = Math.sin(time * (fast ? 46 : 30)); p.B.y += v * (fast ? 0.008 : 0.005); p.L.rx += Math.sin(time * 1.7) * (fast ? 14 : 5); size(p.X, 1 + 0.16 * Math.sin(time * 11)); for (let i = 0; i < 2; i++) { const k = (time * (fast ? 1.7 : 0.8) + i / 2) % 1; fx('puff', -0.74 - k * 0.34, 1.3 + k * 0.4, 0.3, 0.1 * Math.sin(k * PI) + 0.02, '#e4e9f4'); } }, // 배기통의 김
    move(p, time, s, fx) { const dash = s.clip === 'attack'; p.B.rz += Math.sin(time * 9) * 1.1; p.B.rx += Math.sin(time * 6.5) * 1; p.H.rz += Math.sin(time * 9 - 1) * 3; p.S.rz += Math.sin(time * 9 - 0.6) * 2; if (dash) { p.B.rz -= 4; p.H.rz -= 6; p.S.rz -= 6; p.A.y -= 0.02; } shove(p, time, fx, dash ? 1.6 : 0.8); }, // 밀고 나가는 동안(attack 0.2초에 멈춘 채 moving)은 앞으로 쏠리고 눈을 더 크게 밀어낸다
    beast(p, time, t, s) { if (s.hoist > 0) p.L.rz += 120 * s.hoist; },
    attack(p, t, s, fx) {
      if (s.moving) return; // 밀고 나가는 중이다. 자세는 move 가 이미 잡았다
      // 날을 옆으로 젖혔다가 앞을 쓸어 낸다. 닿는 때는 0.4초
      p.A.ry += key(t, [[0, 0], [0.24, 26, 'out'], [0.44, -30, 'in'], [0.62, -24], [0.95, 0]]); p.A.x += key(t, [[0, 0], [0.24, -0.1, 'out'], [0.4, 0.2, 'in'], [0.62, 0.12], [0.95, 0]]); p.B.ry += key(t, [[0, 0], [0.24, 12, 'out'], [0.44, -16, 'in'], [0.95, 0]]); p.B.x += key(t, [[0, 0], [0.24, -0.12, 'out'], [0.4, 0.14, 'in'], [0.95, 0]]); p.B.rz += key(t, [[0, 0], [0.24, 5, 'out'], [0.4, -6, 'in'], [0.95, 0]]); p.H.rz += key(t, [[0, 0], [0.24, -8], [0.42, 12, 'in'], [0.95, 0]]); p.L.rx += key(t, [[0, 0], [0.24, 40], [0.44, -40], [0.95, 0]]);
      for (let i = 0; i < 12; i++) { const k = span(t, 0.32 + i * 0.012, 0.74 + i * 0.012), c = (-42 + i * 7.6) * RAD, d = 1.15 + EASE.out(k) * 0.55; if (k > 0 && k < 1) fx('puff', Math.cos(c) * d, 0.12 + Math.sin(k * PI) * 0.42 * (0.6 + hash(i) * 0.7), Math.sin(c) * d, 0.2 * (1 - k) * (0.7 + hash(i + 3) * 0.6)); }
    },
    skill(p, t, s, fx) { // 뒤로 물렀다가 날을 내리고 박차고 나간다. 나가는 때는 0.33초(그 뒤로는 게임이 움직이고 attack 을 부른다)
      const back = key(t, [[0, 0], [0.22, 1, 'out'], [0.33, 0, 'in']]), go = key(t, [[0.24, 0], [0.38, 1, 'in'], [1.05, 1], [1.4, 0]]); p.B.x += -back * 0.2 + go * (s.demo ? 0.45 : 0.08); p.B.rz += back * 9 - go * 4; p.A.rz += back * 12; p.H.rz += back * -9 + go * 8; p.S.rz += back * 6 - go * 7; p.B.y += Math.sin(t * 90) * 0.012 * (back + go * 0.5); if (go > 0.1) shove(p, s.time || 0, fx, 1.6 * go); burst(fx, t, 0.3, 0.7, -0.75, 0.08, 0, 9, 0.6, 0.18);
    },
    faint(p, t, s, fx) { // 덜컥 멈춰 앞으로 고꾸라지고, 김을 뿜으며 눈에 묻힌다. 아이는 튀어 올랐다가 핑 돈다
      const nose = key(t, [[0, 0], [0.14, -13, 'out'], [0.3, 5], [0.45, -7], [0.6, -6]]); p.B.rz += nose; p.B.x += key(t, [[0, 0], [0.14, 0.12, 'out'], [0.5, 0.05]]); p.B.y -= key(t, [[0.5, 0], [1.2, 0.3]]); p.B.rx += key(t, [[0.1, 0], [0.4, 9, 'out'], [1.2, 13]]); p.A.rz += key(t, [[0.08, 0], [0.24, -16, 'in'], [0.34, -12]]); p.H.rx += Math.sin(t * 9) * 14 * span(t, 0.3, 0.5); p.T.y += key(t, [[0.08, 0], [0.26, 0.4, 'out'], [0.46, 0, 'in']]); p.E.sy = 0.2; p.E.sz = 1.25; p.L.rz += key(t, [[0.05, 0], [0.2, 110, 'out'], [0.5, 20]]); size(p.X, 1 - span(t, 0.2, 0.3) * 0.5);
      for (let i = 0; i < 6; i++) { const k = (t * 1.5 + i / 6) % 1; if (t > 0.15 && t < 1.2) fx('puff', 0.3 + (hash(i) - 0.5) * 0.4, 0.85 + k * 0.75, (hash(i + 4) - 0.5) * 0.5, 0.2 * Math.sin(k * PI), '#cfd6e6'); } dizzy(fx, t, 0.4, 1.15, -0.2, 1.72); burst(fx, t, 0.12, 0.5, 0.95, 0.08, 0, 12, 0.8, 0.2); vanish(p, t, fx, 1.22, 1.1, 0);
    },
  });
  // 눈삽날이 밀어내는 눈: 날 양 끝에서 옆으로 갈라져 뿜는다
  function shove(p, time, fx, power) {
    for (let i = 0; i < 12; i++) { const k = (time * 2.2 + i / 12) % 1, z = i % 2 ? 1 : -1, w = 0.25 + 0.65 * hash(i + 2); fx('puff', 1.08 - k * 0.7 * power * 0.6, 0.1 + Math.sin(k * PI) * 0.3 * power * (0.5 + hash(i) * 0.7), z * (w + k * 0.62 * power * (0.5 + hash(i + 5) * 0.6)), 0.15 * Math.sqrt(power) * (1 - k) * (0.6 + hash(i + 7) * 0.7)); }
    for (let i = 0; i < 4; i++) { const k = (time * 2 + i / 4) % 1; fx('puff', -0.75 - k * 0.45, 0.06 + Math.sin(k * PI) * 0.12, (i % 2 ? 1 : -1) * 0.46, 0.1 * (1 - k)); }
  }

  // ═════════ 둘째 묶음 ═════════
  const STRAW = '#ecd08a', NAVY = '#44547f';
  // 둥근 판의 챙: 좌우(z)는 up 만큼 말려 올라가고 앞뒤(x)는 down 만큼 처진다
  const brim = (k, R, up, down, w = 0.026) => {
    const g = k.lathe([[0, -w], [R * 0.5, -w], [R * 0.8, -w], [R * 0.97, -w], [R, 0], [R * 0.97, w], [R * 0.8, w], [R * 0.5, w], [0, w]], 26), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / R, z = p.getZ(i) / R; p.setY(i, p.getY(i) + z * z * up - x * x * down); }
    g.computeVertexNormals(); return g;
  };
  // 앞으로 밀려 나가는 눈: x 자리의 너비 half 짜리 날에서 양옆으로 갈라진다
  const spray = (fx, time, x, half, power, n = 10) => { for (let i = 0; i < n; i++) { const k = (time * 2.3 + i / n) % 1, z = i % 2 ? 1 : -1, w = half * (0.3 + 0.7 * hash(i + 2)); fx('puff', x - k * 0.4 * power, 0.08 + Math.sin(k * PI) * 0.26 * power * (0.5 + hash(i) * 0.7), z * (w + k * 0.5 * power * (0.5 + hash(i + 5) * 0.6)), 0.13 * Math.sqrt(power) * (1 - k) * (0.6 + hash(i + 7) * 0.7)); } };

  // 둥근 머리에 그린 무늬: 곡면을 그대로 따라가는 한 겹의 얇은 띠라 옆에서 봐도 튀어나오지 않는다. 얼굴은 face 가 그리고, 여기서는 face 에 없는 것(감고 웃는 눈, 흰 눈썹, 닭 두건의 눈)만 그린다
  // ball { c 가운데, r 반지름, sy 위아래 눌림 }, az·el 자리(도), w 반 너비(칸), edge(u) → [위, 아래](칸, u 는 -1~1)
  const drawn = (k, paint, { c, r, sy = 0.97 }, az, el, w, edge) => {
    const n = k.near ? 14 : 7, P = [], N = [], I = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n * 2 - 1, a = az * RAD + u * w / r / Math.cos(el * RAD);
      edge(u).forEach((v) => { const e = el * RAD + v / r, d = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)]; N.push(...d); P.push(...d.map((x, m) => c[m] + x * ((m === 1 ? r * sy : r) + 0.006))); });
      if (i < n) { const q = i * 2; I.push(q, q + 2, q + 3, q, q + 3, q + 1); }
    }
    const g = new T.BufferGeometry(); for (const [name, list, size] of [['position', P, 3], ['normal', N, 3], ['eye', P.map(() => 0), 3]]) g.setAttribute(name, new T.Float32BufferAttribute(list, size)); g.setIndex(I);
    return k.add(g, paint);
  };
  const oval = (h) => (u) => { const q = h * Math.sqrt(Math.max(0, 1 - u * u)); return [q, -q]; };   // 동그라미
  const bow = (rise, h, tilt = 0) => (u) => { const y = rise * (0.5 - u * u) + u * tilt, q = h * (1 - 0.75 * u * u); return [y + q, y - q]; };   // 가운데가 솟은 활. 끝으로 갈수록 가늘다

  // ───────── 닭싸움꾼: 볏 달린 부대 색 닭 두건, 두 손으로 붙든 한쪽 다리, 앞으로 내민 부대 색 무릎. 늘 한 발로 뛴다 ─────────
  M.define('hopper', {
    name: '닭싸움꾼', job: '한 발로 뛰어들어 무릎으로 받는다', line: '두 손으로 한 발을 붙들고 뛰는 닭싸움꾼', look: '볏과 부리가 달린 부대 색 닭 두건, 두 손으로 붙든 다리, 앞으로 내민 부대 색 무릎 보호대, 부대 색 꽁지깃', skillName: '힘껏 받기',
    r: 0.45, top: 1.56, extra: { ...LEGS, S: 'B' }, rig: { ...joints(ONE, [0, 0.08, 0]), B: [0, 0, 0], FL: [0, 0.38, -0.05], S: [-0.2, 0.5, 0], T: [-0.05, 1.2, 0], cheeks: blush([0, 0.08, 0], 1, [0.08, 0.86, 0], 0.255) }, dur: { attack: 0.52, skill: 1.0, die: 1.3 },
    build(k) {
      // 딛고 선 왼다리 하나
      k.on('FL').add(k.tube(0.088, 0.094, 0.32, 10), PANTS, [0, 0.25, -0.05]).add(k.ball(0.105, [1.45, 0.8, 1.08], 9), BOOT, [0.035, 0.08, -0.05]); if (k.near) k.add(k.flatRing(0.092, 0.027, 12), 'trim', [0, 0.15, -0.05]);
      // 접어 든 오른다리: 무릎이 앞 오른쪽으로 나오고 발은 왼쪽 허벅지 앞에 온다
      k.at([0, 0.08, 0]).on('FR'); limb(k, [0.02, 0.31, 0.12], [0.45, 0.47, 0.19], 0.1, PANTS, 0.096); limb(k, [0.44, 0.45, 0.17], [0.25, 0.3, -0.08], 0.084, PANTS, 0.078);
      k.add(k.ball(0.105, [1.05, 0.95, 1.35], 9), BOOT, [0.27, 0.285, -0.14], [0, 24, 0]).add(k.ball(0.145, [0.95, 1.08, 1.02], 12), 'P', [0.5, 0.49, 0.2], [0, 0, 20]).add(k.ball(0.08, [0.5, 1, 1], 9), 'trim', [0.622, 0.525, 0.205], [0, -8, 20]);
      // 몸: 크림색 닭 옷
      k.on('B').add(k.lathe([[0, 0.24], [0.2, 0.24], [0.275, 0.3], [0.285, 0.39], [0.245, 0.51], [0.17, 0.61], [0, 0.63]], 18), OAT);
      if (k.near) for (const [x, y, z] of [[0.262, 0.44, -0.08], [0.255, 0.46, 0.1], [0.225, 0.53, 0.01]]) k.add(k.ball(0.036, [0.4, 1, 1.2], 6), 'trim', [x, y, z]);
      // 꽁지깃: 뒤로 솟은 세 가닥
      k.on('S'); for (const [z, h, a, paint] of [[-0.11, 0.3, 40, 'P'], [0.11, 0.3, 40, 'P'], [0, 0.4, 30, 'P']]) k.add(k.ball(0.115, [0.62, h * 5.2, 1], 9), paint, [-0.31 - (z ? 0.02 : 0.04), 0.6 + (z ? 0 : 0.05), z], [z * 130, 0, a]);
      // 닭 두건: 얼굴 둘레가 트인 부대 색 머리, 부리, 볏, 눈
      k.on('H').add(k.ball(0.33, [1, 1, 1.02], 16), 'P', [-0.055, 0.885, 0]).add(k.flatRing(0.232, 0.05, 20), 'P', [0.175, 0.86, 0], [0, 0, -84]);
      head(k, ONE, { c: [0.08, 0.86, 0], r: 0.258, hair: null, mouth: 'grin', brow: [-22, 21, 0.11] });
      k.add(k.cone(0.085, 0.21, 9), 'gold', [0.335, 1.16, 0], [0, 0, -92]); for (const z of [-1, 1]) drawn(k, 'ink', { c: [-0.055, 0.885, 0], r: 0.332, sy: 1 }, z * 56, 41, 0.05, oval(0.056));
      k.on('T'); for (const [x, y, r] of [[0.14, 1.235, 0.1], [-0.03, 1.29, 0.125], [-0.21, 1.245, 0.115], [-0.345, 1.13, 0.09]]) k.add(k.ball(r, [1, 1.15, 0.52], 10), 'trim', [x, y, 0]);
      // 두 손은 붙든 발목에 있다. 소매는 날개다
      for (const z of [1, -1]) { arm(k, ONE, z, [0.24, 0.36, z > 0 ? 0.03 : -0.17], { sleeve: 'P', mitt: 'trim', r: 0.086 }); k.add(k.ball(0.13, [1.05, 1.25, 0.5], 9), 'P', [-0.06, 0.48, z * 0.265], [z * -14, 0, 22]); }
      k.at();
    },
    idle(p, time) { const w = time * 1.15, k = w - Math.floor(w), up = k < 0.34 ? Math.sin(k / 0.34 * PI) : 0; p.B.y += up * 0.09; squash(p.B, k < 0.34 ? 1 + up * 0.04 : 1 - Math.max(0, 0.1 - (k - 0.34)) * 0.9); p.B.rx += Math.sin(time * 2.3) * 4; p.H.rx -= Math.sin(time * 2.3) * 3; p.S.rz += up * 14; p.T.rz += up * 5; }, // 한 발로 콩콩 뛰며 균형을 잡는다
    move(p, time, s, fx) {
      if (s.clip === 'attack') { // 힘껏 받으러 날아가는 동안(게임이 attack 0.2초에 멈춘 채 moving 으로 부른다): 몸을 젖히고 무릎을 앞세운다
        p.B.y += 0.17 + Math.sin(time * 16) * 0.015; p.B.rz += 20; p.B.x += 0.05; p.FR.rz += 26; p.FR.x += 0.07; p.FL.rz -= 48; p.H.rz -= 16; p.S.rz -= 26 + Math.sin(time * 40) * 6; p.T.rz += 9; p.A.x += 0.05; p.L.x += 0.05;
        for (let i = 0; i < 7; i++) { const k = (time * 3.4 + i / 7) % 1; fx('puff', -0.25 - k * 0.85, 0.2 + hash(i) * 0.5, (hash(i + 3) - 0.5) * 0.5, 0.13 * (1 - k)); } return;
      }
      const w = time / 0.33, k = w - Math.floor(w), up = Math.sin(k * PI); p.B.y += up * 0.17; p.B.rz -= 9 - up * 5; p.B.rx += Math.sin(time * 6) * 4; squash(p.B, k < 0.16 ? 0.86 + k * 0.9 : 1 + up * 0.05); p.FL.rz += Math.cos(k * PI) * -26; p.FR.rz += up * 9; p.H.rz += 7; p.H.y += Math.sin((k - 0.14) * PI) * 0.025; p.S.rz += 10 - up * 26; p.T.rz += 6 - up * 12; if (k < 0.34) for (const z of [-1, 1]) fx('puff', -0.1 - k * 0.5, 0.05 + k * 0.1, z * (0.07 + k * 0.4), (0.34 - k) * 0.26);
    },
    beast(p, time, t, s) { raise(p, s, 140); },
    attack(p, t, s, fx) { // 깡충 뛰어 무릎으로 받는다. 닿는 때는 0.2초
      if (s.moving) return; // 날아가는 중이다. 자세는 move 가 이미 잡았다
      const go = key(t, [[0, 0], [0.09, -0.35, 'out'], [0.2, 1, 'in'], [0.28, 0.9], [0.52, 0]]); p.B.x += go * 0.24; p.B.y += key(t, [[0.07, 0], [0.17, 0.17, 'out'], [0.34, 0, 'in']]); p.B.rz += go * 17; p.B.ry += go * 14; p.FR.rz += go * 26; p.FR.x += Math.max(0, go) * 0.08; p.FL.rz -= go * 26; p.H.rz -= go * 12; p.S.rz -= go * 22; p.T.rz += go * 8; squash(p.B, key(t, [[0, 1], [0.08, 0.86, 'out'], [0.18, 1.07], [0.36, 0.9, 'in'], [0.52, 1]])); burst(fx, t, 0.19, 0.44, 0.78, 0.5, 0.15, 8, 0.42, 0.11);
    },
    skill(p, t, s, fx) { // 바짝 웅크렸다가 크게 뛰어오른다. 나가는 때는 0.2초(그 뒤로는 게임이 움직이고 attack 을 부른다)
      const low = key(t, [[0, 0], [0.13, 1, 'out'], [0.2, 0, 'in']]), go = key(t, [[0.15, 0], [0.24, 1, 'out'], [0.6, 1], [0.74, 0.1, 'in'], [1, 0]]); squash(p.B, 1 - low * 0.26 + go * 0.05); p.B.rz += -low * 10 + go * 21; p.B.y += go * 0.19; p.B.x += -low * 0.08 + go * (s.demo ? 0.5 : 0.08); p.FR.rz += go * 27; p.FR.x += go * 0.07; p.FL.rz -= go * 48; p.H.rz -= go * 15; p.S.rz += low * 24 - go * 30; p.T.rz += go * 9; burst(fx, t, 0.18, 0.5, -0.15, 0.05, 0, 9, 0.5, 0.13); if (s.demo) burst(fx, t, 0.6, 0.95, 1.15, 0.5, 0.1, 10, 0.5, 0.13);
    },
    faint(p, t, s, fx) { flop(p, t, ONE, 0.2); p.FR.rz += span(t, 0.06, 0.3) * -30; dizzy(fx, t, 0.42, 1.0, -0.5, 0.76); burst(fx, t, 0.33, 0.64, -0.2, 0.05, 0, 9, 0.5, 0.12); vanish(p, t, fx, 1.04); },
  });

  // ───────── 넉가래꾼: 어깨가 넓은 부대 색 누비옷과 털모자, 몸보다 훨씬 넓은 부대 색 넉가래. 위에서 보면 T 자다(제설차보다 작고 자루가 길다) ─────────
  const JANITOR = 1.1, SCOOP = { foot: [0.82, 0.04], grip: [0.11, 0.785] }; // 판이 땅에 닿는 자리와 손잡이 자리
  M.define('pusher', {
    name: '넉가래꾼', job: '앞의 한 줄을 통째로 밀어내고 땅 위의 것을 치운다', line: '넓은 넉가래로 길을 내는 아이', look: '몸보다 훨씬 넓은 부대 색 넉가래와 긴 자루, 어깨가 넓은 부대 색 누비옷, 솜털이 북슬한 귀달이 모자', skillName: '쭉 밀기',
    r: 0.55, top: 1.5, long: 1.15, xParent: null, extra: LEGS, rig: { ...joints(ONE, [-0.2, 0, 0], JANITOR), X: [SCOOP.foot[0], SCOOP.foot[1], 0] }, dur: { attack: 0.75, skill: 1.25, die: 1.35 },
    build(k) {
      k.at([-0.2, 0, 0], JANITOR); legs(k, ONE, { boot: RUBBER, r: 0.1, z: 0.125 });
      // 누비옷: 줄줄이 부푼 넓은 몸과 어깨
      k.on('B').add(k.lathe([[0, 0.23], [0.26, 0.23], [0.325, 0.27], [0.33, 0.32], [0.305, 0.355], [0.335, 0.39], [0.34, 0.45], [0.31, 0.48], [0.33, 0.52], [0.31, 0.585], [0.2, 0.655], [0, 0.67]], 20), 'P'); if (k.near) for (const [y, r] of [[0.355, 0.318], [0.482, 0.322]]) k.add(k.flatRing(r, 0.012, 24), 'Pdark', [0, y, 0]);
      for (const z of [-1, 1]) k.add(k.ball(0.14, [1.05, 0.9, 1], 10), 'P', [0, 0.57, z * 0.255]); k.add(k.flatRing(0.185, 0.07, 18), OAT, [0, 0.665, 0]);
      // 귀달이 털모자
      head(k, ONE, { c: [0.02, 0.89, 0], mouth: 'grin', brow: [-8, 20, 0.12], crown: true });
      const r = [0, 0, 10]; k.on('T').add(k.dome(0.3, [1, 0.92, 1.03], 15), 'P', [-0.03, 0.985, 0], r).add(k.box(0.13, 0.17, 0.4, 0.06), OAT, [0.225, 1.1, 0], [0, 0, 20]).add(k.fluff(0.29, 0.058, 13), OAT, [-0.03, 0.99, 0], r); for (const z of [-1, 1]) k.add(k.box(0.19, 0.27, 0.1, 0.048), OAT, [-0.02, 0.84, z * 0.3], [z * 9, 0, 4]);
      // 넉가래: 앞이 오목한 넓은 판, 자루 둘이 모여 손잡이로 간다. 두 팔이 함께 붙어 있다
      k.at().on('X'); const blade = [[0.84, 0.03], [0.74, 0.08], [0.69, 0.2], [0.7, 0.36], [0.76, 0.5], [0.82, 0.5], [0.77, 0.36], [0.765, 0.22], [0.8, 0.12], [0.88, 0.05]];
      k.add(new T.ExtrudeGeometry(new T.Shape(blade.map(([a, b]) => new T.Vector2(a, b))), { depth: 1.5, bevelEnabled: false }).translate(0, 0, -0.75), 'P').add(k.box(0.1, 0.07, 1.54, 0.03), 'trim', [0.79, 0.515, 0], [0, 0, 18]).add(k.box(0.12, 0.035, 1.52, 0.014), 'metal', [0.86, 0.035, 0], [0, 0, -14]);
      for (const z of [-1, 1]) { limb(k, [0.7, 0.3, z * 0.42], [0.42, 0.53, z * 0.05], 0.036, 'woodLight', 0.034, 8); if (k.near) k.add(k.box(0.03, 0.4, 0.05, 0.012), 'Pdark', [0.775, 0.28, z * 0.37], [0, 0, -3]); }
      limb(k, [0.46, 0.5, 0], [0.12, 0.76, 0], 0.042, 'woodLight', 0.042, 9).add(k.tube(0.036, 0.036, 0.46, 9), 'wood', [0.1, 0.775, 0], [90, 0, 0]);
      for (const z of [-1, 1]) { k.on(z > 0 ? 'A' : 'L'); limb(k, [-0.19, 0.625, z * 0.28], [0.06, 0.77, z * 0.19], 0.104, 'P', 0.098).add(k.ball(0.096, [1.05, 1, 1.05], 9), COCOA, [0.11, 0.79, z * 0.165]); }
    },
    idle(p, time) { p.H.ry += Math.sin(time * 0.9) * 9; },
    move(p, time, s) { const dash = s.clip === 'attack'; run(p, ONE, time, dash ? { period: 0.27, swing: 52, hop: 0.05, lean: 22, arms: 0, sway: 5 } : { period: 0.47, swing: 38, hop: 0.045, lean: 9, arms: 0, sway: 5 }); if (dash) p.E.sy = 0.5; }, // 쭉 밀고 나가는 동안(attack 0.2초에 멈춘 채 moving)은 더 숙인다
    beast(p, time, t, s, clip, fx) {
      if (clip === 'die') return; const dash = clip === 'attack' && s.moving, go = clip === 'skill' ? key(t, [[0.28, 0], [0.38, 1, 'in'], [0.95, 1], [1.25, 0]]) : 0; if (clip === 'move' || dash) p.X.y += Math.abs(Math.sin(time * 13)) * 0.008;
      scoop(p); if (clip === 'move' || dash) spray(fx, time, 0.92 + p.X.x, 0.7, dash ? 1.7 : 0.7, dash ? 14 : 8); if (go > 0.1) spray(fx, time, 0.92 + p.X.x, 0.7, 1.7 * go, 14);
    },
    attack(p, t, s, fx) { // 넉가래를 옆으로 젖혔다가 몸째 돌며 앞을 휩쓴다. 닿는 때는 0.27초
      if (s.moving) return; // 밀고 나가는 중이다. 자세는 move 가 이미 잡았다
      const a = key(t, [[0, 0], [0.16, 48, 'out'], [0.3, -44, 'in'], [0.44, -36], [0.75, 0]]), go = key(t, [[0, 0], [0.16, -0.6, 'out'], [0.27, 1, 'in'], [0.44, 0.7], [0.75, 0]]); p.B.ry += a; p.X.y += key(t, [[0, 0], [0.16, 0.16, 'out'], [0.27, 0.03, 'in'], [0.75, 0]]); p.B.rz -= go * 11; p.B.x += go * 0.09; p.H.ry -= a * 0.35; p.FR.rz -= go * 24; p.FL.rz += go * 24;
      for (let i = 0; i < 10; i++) { const k = span(t, 0.21 + i * 0.011, 0.6 + i * 0.012), c = (42 - i * 9.2) * RAD, d = 0.98 + EASE.out(k) * 0.42; if (k > 0 && k < 1) fx('puff', Math.cos(c) * d - 0.1, 0.12 + Math.sin(k * PI) * 0.34 * (0.6 + hash(i) * 0.7), -Math.sin(c) * d, 0.17 * (1 - k) * (0.7 + hash(i + 3) * 0.6)); }
    },
    skill(p, t, s, fx) { // 넉가래를 당겨 땅에 박고 이를 악문 뒤 밀고 나간다. 나가는 때는 0.33초(그 뒤로는 게임이 움직이고 attack 을 부른다)
      const back = key(t, [[0, 0], [0.2, 1, 'out'], [0.33, 0, 'in']]), go = key(t, [[0.24, 0], [0.38, 1, 'in'], [0.95, 1], [1.25, 0]]); p.B.x += -back * 0.17 + go * (s.demo ? 0.5 : 0.06); p.B.rz += back * 13 - go * 22; p.H.rz += -back * 8 + go * 14; squash(p.B, 1 - back * 0.1); p.FR.rz += -back * 26; p.FL.rz += back * 26; if (back > 0.5 || go > 0.1) p.E.sy = 0.5;
      if (go > 0.1) { const w = (s.time || 0) / 0.27 * PI * 2; p.FR.rz += Math.sin(w) * 52 * go; p.FL.rz -= Math.sin(w) * 52 * go; p.B.y += Math.abs(Math.sin(w)) * 0.05 * go; } burst(fx, t, 0.17, 0.42, 0.62, 0.05, 0, 8, 0.6, 0.12);
    },
    faint(p, t, s, fx) { // 엉덩방아를 찧고, 놓친 넉가래는 자루가 툭 넘어온다
      flop(p, t, ONE, 0.24); const f = key(t, [[0.06, 0], [0.38, 1, 'in'], [0.45, 0.9, 'out'], [0.52, 1]]); p.X.rz += f * 41; p.X.ry += f * 14; p.X.x += f * 0.22; p.T.y += key(t, [[0.05, 0], [0.24, 0.42, 'out'], [0.46, 0, 'in']]); dizzy(fx, t, 0.42, 1.02, -0.86, 0.82); burst(fx, t, 0.33, 0.68, -0.35, 0.05, 0, 10, 0.6, 0.14); vanish(p, t, fx, 1.08, 0.75, -0.2);
    },
  });
  // 손잡이가 손에 오도록 넉가래를 놓는다. 판의 밑단은 늘 땅에 붙고(X.y 만큼만 뜬다), 몸이 기울면 자루가 눕고 몸이 돌면 판도 돈다
  function scoop(p) {
    const [fx0, fy0] = SCOOP.foot, [gx, gy] = SCOOP.grip, l = Math.hypot(gx - fx0, gy - fy0), h = carry(p.B, M.UNITS.pusher.rig.B, [gx, gy, 0]), yaw = p.B.ry, floor = fy0 + p.X.y, tilt = Math.asin(Math.min(0.98, Math.max(0.1, (h[1] - floor) / l))), d = l * Math.cos(tilt);
    p.X.rz = (Math.asin((gy - fy0) / l) - tilt) / RAD; p.X.ry = yaw; p.X.x = h[0] + d * Math.cos(yaw * RAD) - fx0; p.X.z = h[2] - d * Math.sin(yaw * RAD);
  }

  // ───────── 새총잡이: 챙이 양옆으로 말려 올라간 커다란 부대 색 총잡이 모자, 앞으로 내민 새총과 뺨까지 당긴 고무줄 ─────────
  const YFORK = { grip: [0.46, 0.6, -0.12], tip: [[0.53, 1.03, 0.06], [0.53, 1.03, -0.3]] };
  M.define('slinger', {
    name: '새총잡이', job: '멀리서 큰 몸을 노리고, 맞은 적을 드러낸다', line: '한쪽 눈을 감고 겨누는 골목의 명사수', look: '챙이 양옆으로 말려 올라간 부대 색 총잡이 모자, 앞으로 내민 새총, 뺨까지 당긴 고무줄, 목에 두른 손수건', skillName: '구슬 세 알',
    r: 0.38, top: 1.46, long: 1.0, extra: { ...LEGS, S: 'L', D: 'A' }, rig: { ...joints(ONE), A: [0, 0.55, 0.2], X: [0.06, 0.8, 0.09], D: [0.06, 0.8, 0.09], T: [-0.02, 1.06, 0] }, dur: { attack: 0.9, skill: 1.2, die: 1.25 },
    build(k) {
      legs(k, ONE, { pants: NAVY, boot: COCOA });
      k.on('B').add(k.lathe([[0, 0.26], [0.21, 0.26], [0.235, 0.3], [0.225, 0.42], [0.19, 0.56], [0.14, 0.62], [0, 0.63]], 17), CAMEL).add(k.flatRing(0.226, 0.036, 20), COCOA, [0, 0.315, 0]).add(k.ball(0.052, [0.5, 1, 1], 8), 'gold', [0.235, 0.315, 0]);
      for (const z of [-1, 1]) k.add(k.box(0.2, 0.3, 0.14, 0.05), 'P', [0.075, 0.475, z * 0.135], [z * -8, z * -18, 6]); k.add(k.box(0.1, 0.31, 0.34, 0.05), 'P', [-0.165, 0.475, 0], [0, 0, -8]); // 앞이 트인 부대 색 조끼
      k.add(k.flatRing(0.165, 0.056, 18), 'trim', [0, 0.62, 0]).add(k.cone(0.115, 0.2, 4), 'trim', [0.18, 0.545, 0], [0, 45, 164]).add(k.ball(0.1, [0.95, 1.05, 0.8], 9), COCOA, [-0.02, 0.29, 0.235]); // 손수건과 구슬 주머니
      head(k, ONE, { mouth: 'flat', brow: [-18, 19, 0.11], open: 2.3 });
      // 총잡이 모자: 말린 챙, 가운데가 눌린 운두, 띠
      const r = [0, 0, 17]; k.on('T').add(brim(k, 0.46, 0.22, 0.03), 'P', [-0.035, 1.075, 0], r).add(k.lathe([[0.262, 0], [0.25, 0.1], [0.225, 0.2], [0.17, 0.245], [0.09, 0.23], [0, 0.175]], 20).scale(1.08, 1, 0.92), 'P', [-0.05, 1.08, 0], r).add(k.flatRing(0.262, 0.03, 22).scale(1.06, 1.5, 0.92), 'trim', [-0.06, 1.125, 0], r);
      // 왼손: 앞으로 내민 새총
      const g = YFORK.grip; arm(k, ONE, -1, [0.4, 0.6, -0.13], { sleeve: CAMEL, mitt: COCOA, r: 0.074 }); limb(k, [g[0] - 0.01, 0.42, g[2]], [g[0] + 0.02, 0.77, g[2]], 0.052, 'wood', 0.054, 9); for (const e of YFORK.tip) limb(k, [g[0] + 0.02, 0.76, g[2]], e, 0.052, 'wood', 0.046, 9).add(k.tube(0.064, 0.064, 0.1, 10), 'P', [e[0] - 0.005, e[1] - 0.045, e[2]], [Math.sign(e[2] - g[2]) * 26, 0, 0]);
      // 오른손: 뺨까지 당긴 받침과 구슬
      k.on('A'); limb(k, [0, 0.55, 0.2], [-0.02, 0.7, 0.31], 0.076, CAMEL, 0.072); limb(k, [-0.02, 0.7, 0.31], [0.05, 0.8, 0.16], 0.072, CAMEL, 0.068).add(k.ball(0.078, [1, 1, 1], 8), COCOA, [0.06, 0.8, 0.13]).on('D').add(k.ball(0.055, [0.6, 1, 1.4], 7), COCOA, [0.1, 0.8, 0.06]).on('X').add(k.ball(0.062, [1, 1, 1], 9), 'ice', [0.13, 0.805, 0.05]);
    },
    idle(p, time) { p.L.rz += Math.sin(time * 1.6) * 3; p.H.rz += Math.sin(time * 1.6 - 0.5) * 2; },
    move(p, time, s, fx) { run(p, ONE, time, { period: 0.37, swing: 46, hop: 0.065, lean: 11, arms: 0 }); p.T.y += Math.max(0, Math.sin(time / 0.37 * PI * 4 - 0.6)) * 0.02; kick(fx, time, 0.37, -0.15); },
    beast(p, time, t, s, clip, fx) { if (clip === 'die') return; if (s.hoist > 0) raise(p, s, 95); strings(p, s, fx); },
    attack(p, t, s, fx) { // 끝까지 당겨 한쪽 눈을 감고 겨눴다가 놓는다. 놓는 때는 0.4초
      const pull = key(t, [[0, 0], [0.24, 1, 'io'], [0.38, 1], [0.4, 0, 'in']]), kickBack = key(t, [[0.4, 0], [0.45, 1, 'out'], [0.62, 0.3], [0.9, 0]]); p.A.x -= pull * 0.13; p.A.y += pull * 0.015; p.B.ry += pull * 16 - kickBack * 10; p.L.ry -= pull * 9; p.L.x += pull * 0.05 - kickBack * 0.06; p.L.rz += kickBack * 16; p.A.rz += kickBack * 30; p.B.rz += pull * 3 + kickBack * 8; p.H.rz -= pull * 4; p.H.ry -= pull * 9; p.T.rz += kickBack * 9; p.T.y += kickBack * 0.03; if (t > 0.12 && t < 0.42) p.E.sy = 0.45; p.FR.rz -= pull * 14; p.FL.rz += pull * 14;
      size(p.X, t < 0.4 ? 1 : t < 0.7 ? 0.001 : span(t, 0.7, 0.85)); burst(fx, t, 0.39, 0.62, 0.62, 0.86, -0.12, 6, 0.26, 0.075); if (s.demo && t > 0.4 && t < 0.62) { const k = span(t, 0.4, 0.62); fx('ball', 0.6 + k * 2.6, 0.86 - k * 0.3, -0.1, 0.065, M.HEX.ice); }
    },
    skill(p, t, s, fx) { // 한쪽 무릎을 꿇고 구슬 셋을 한꺼번에 얹어 당긴다. 놓는 때는 0.5초
      const low = key(t, [[0, 0], [0.18, 1, 'out'], [0.72, 1], [1.2, 0]]), pull = key(t, [[0.08, 0], [0.34, 1, 'io'], [0.48, 1], [0.5, 0, 'in']]), kickBack = key(t, [[0.5, 0], [0.55, 1, 'out'], [0.74, 0.35], [1.2, 0]]); p.B.y -= low * 0.09; p.FR.rz -= low * 58; p.FR.x -= low * 0.04; p.FL.rz += low * 62; p.FL.y += low * 0.06; p.B.rz += -low * 5 + kickBack * 13; p.A.x -= pull * 0.17; p.A.y += pull * 0.02; p.B.ry += pull * 18 - kickBack * 10; p.L.ry -= pull * 10; p.L.x += pull * 0.06 - kickBack * 0.08; p.L.rz += kickBack * 22; p.A.rz += kickBack * 38; p.H.ry -= pull * 10; p.T.y += kickBack * 0.07; p.T.rz += kickBack * 14; if (t > 0.14 && t < 0.52) p.E.sy = 0.4;
      size(p.X, t < 0.5 ? 1.25 : t < 0.95 ? 0.001 : span(t, 0.95, 1.1)); for (const z of [-1, 1]) if (t > 0.1 && t < 0.5) fx('ball', 0.13 - pull * 0.17, 0.81 - low * 0.09, 0.05 + z * 0.12, 0.07 * span(t, 0.1, 0.2), M.HEX.ice); burst(fx, t, 0.49, 0.8, 0.68, 0.76, -0.1, 10, 0.42, 0.11); if (s.demo && t > 0.5 && t < 0.74) { const k = span(t, 0.5, 0.74); for (const z of [-1, 0, 1]) fx('ball', 0.65 + k * 2.6, 0.72 - k * 0.2, z * (0.12 + k * 0.45), 0.07, M.HEX.ice); }
    },
    faint(p, t, s, fx) { flop(p, t); p.T.y += key(t, [[0.05, 0], [0.26, 0.5, 'out'], [0.5, 0.02, 'in']]); p.T.rx += key(t, [[0.05, 0], [0.5, 220, 'lin']]); size(p.X, 1 - span(t, 0.05, 0.15) * 0.999); dizzy(fx, t, 0.42, 0.98, -0.5, 0.72); burst(fx, t, 0.33, 0.62, -0.2, 0.05, 0, 8, 0.45, 0.11); vanish(p, t, fx, 1.0); },
  });
  // 새총의 고무줄: 두 갈래 끝(왼팔에 붙음)과 받침(오른팔에 붙음)을 잇는다
  function strings(p, s, fx) { const g = M.UNITS.slinger.rig, k = p.root.sx, body = (v) => carry(p.B, g.B || [0, 0, 0], v), hand = body(carry(p.A, g.A, [0.1, 0.805, 0.055])); for (const e of YFORK.tip) rope(fx, body(carry(p.L, g.L, e)), hand, 0.046 * k, '#4b3550'); }

  // ───────── 기마전 기수: 세 아이가 어깨를 맞대 만든 말과 그 위의 기수. 뺏은 모자를 머리에 쌓아 쓴다. 위에서 보면 세모로 모인 부대 색 털모자 셋이다 ─────────
  // 게임이 넘길 값: hats(쌓은 모자 수 0~10), whirl(회오리에 쓴 모자 수, 도는 동안만), whirlR(회오리의 둘레. 없으면 1.1)
  const RIDER = { o: [-0.12, 0.52, 0], s: 0.88 }, STACK = ['X', 'D', 'W', 'KR2', 'KL2'], HATS = [OAT, COCOA, 'trim', NAVY, CAMEL];
  const HORSE = [{ b: 'S', legs: ['KR', 'KL'], o: [0.34, 0, 0], coat: CAMEL }, { b: 'N', legs: ['FR', 'FR2'], o: [-0.3, 0, 0.29], coat: OAT }, { b: 'J', legs: ['FL', 'FL2'], o: [-0.3, 0, -0.29], coat: COCOA }], PONY = 0.76;
  const hatAt = (i) => [-0.14 - i * 0.004, 1.475 + i * 0.098, 0], hatR = (i) => 0.232 - i * 0.008;
  const heap = (s) => { const show = s.demo && s.hats === undefined, spin = s.whirl || (show && s.clip === 'skill' && s.t > 0.2 && s.t < 1.3 ? 3 : 0); return { spin, n: spin ? 0 : show ? 3 : s.hats || 0, fast: s.clip === 'move' || s.moving }; };
  // i 번째 모자의 지금 자리와 기울기, 크기: 쌓여 있으면 머리 위에서 흔들리고(여섯부터는 서로 눌려 조금 촘촘해진다), 회오리 동안은 몸 둘레를 난다
  const hatNow = (i, { spin, n, fast }, time, R) => {
    const [x, y] = hatAt(i);
    if (spin) { const a = time * 11 + i * PI * 2 / spin, r = R * (0.86 + (i % 2) * 0.14); return { x: x + Math.cos(a) * r - 0.02, y: 0.95 + Math.sin(time * 7 + i * 2) * 0.1, z: Math.sin(a) * r, rx: 24, ry: -a / RAD, rz: 0, k: 1.25, r }; }
    const w = Math.sin(time * (fast ? 12 : 2.4) - i * 0.5) * (fast ? 1 : 0.55), up = fast ? Math.max(0, Math.sin(time * 12 - i * 0.6)) * 0.014 * i : 0, snug = Math.max(0, n - STACK.length) * 0.0016;
    return { x: x + w * -0.008 * (i + 1), y: y + up - i * snug, z: 0, rx: 0, ry: 0, rz: w * (1.5 + i * 1.4), k: 1 };
  };
  // 관절은 다섯뿐이라 여섯째부터는 효과로 그린다(납작한 덩이 둘: 모자와 챙). 몸과 머리의 기울기가 다 정해진 뒤(beast)에 부른다
  const moreHats = (p, time, s, fx) => {
    const q = heap(s), all = Math.max(q.n, q.spin); if (all <= STACK.length || s.clip === 'die') return;
    const g = M.UNITS.hatRider.rig, sag = s.sag > 0.02 ? s.sag : 0, B = { ...p.B, rz: p.B.rz - 5 * sag, sy: p.B.sy * (1 - 0.14 * sag) }, H = { ...p.H, rz: p.H.rz - 13 * sag, x: p.H.x + 0.02 * sag, y: p.H.y - 0.03 * sag };
    for (let i = STACK.length; i < all; i++) {
      const h = hatNow(i, q, time, s.whirlR || 1.1), r = hatR(i) * h.k, at = carry(B, g.B, carry(H, g.H, [h.x, h.y, h.z])), tilt = [h.rx + B.rx + H.rx, h.ry + B.ry + H.ry, h.rz + B.rz + H.rz], hue = HATS[i % HATS.length];
      fx('ball', at[0], at[1] + 0.05 * h.k, at[2], [r * 0.96, 0.1 * h.k, r * 0.96], hue === 'trim' ? '#ffffff' : hue, tilt); fx('ball', at[0], at[1] + 0.012, at[2], [r * 1.13, 0.036 * h.k, r * 1.13], i % 2 ? OAT : COCOA, tilt);
    }
  };
  M.define('hatRider', {
    name: '기마전 기수', job: '모자를 뺏어 쌓았다가 한꺼번에 돌린다', line: '친구 셋의 어깨에 올라탄 모자 도둑', look: '부대 색 털모자를 쓴 세 아이가 만든 말, 그 위에 앉은 부대 색 망토의 기수, 머리에 층층이 쌓은 뺏은 모자', skillName: '모자 회오리',
    r: 0.6, top: 1.78, long: 1.2, xParent: 'H', headAt: () => [-0.12, 0],
    extra: { S: null, N: null, J: null, KR: 'S', KL: 'S', FR: 'N', FR2: 'N', FL: 'J', FL2: 'J', D: 'H', W: 'H', KR2: 'H', KL2: 'H' },
    rig: { ...joints(ONE, RIDER.o, RIDER.s), T: seat([-0.27, 0.95, 0], RIDER.o, RIDER.s), S: HORSE[0].o, N: HORSE[1].o, J: HORSE[2].o, ...Object.fromEntries(HORSE.flatMap((h) => h.legs.map((n, i) => [n, seat([0, 0.3, i ? -0.1 : 0.1], h.o, PONY)]))), ...Object.fromEntries(STACK.map((n, i) => [n, hatAt(i)])) }, dur: { attack: 0.5, skill: 1.5, die: 1.4 },
    build(k) {
      // 말이 된 세 아이: 부대 색 털모자, 저마다 다른 외투
      for (const h of HORSE) {
        k.at(h.o, PONY); h.legs.forEach((n, i) => { const z = i ? -0.1 : 0.1; k.on(n).add(k.tube(0.09, 0.095, 0.24, 8), PANTS, [0, 0.21, z]).add(k.ball(0.105, [1.3, 0.8, 1], 7), BOOT, [0.032, 0.08, z]); });
        k.on(h.b).add(k.lathe([[0, 0.25], [0.25, 0.25], [0.28, 0.3], [0.265, 0.43], [0.2, 0.57], [0, 0.63]], 13), h.coat).add(k.ball(0.27, [1, 0.97, 1], 11), SKIN, [0.02, 0.88, 0]).add(k.ball(0.285, [0.95, 0.9, 1], 9), HAIR, [-0.045, 0.875, 0]);
        face(k, { eye: h.b, head: h.b }, { c: [0.02, 0.88, 0], r: 0.27, mouth: 'flat' });
        k.add(k.dome(0.3, [1, 0.98, 1.02], 11), 'P', [-0.005, 0.965, 0], [0, 0, 10]).add(k.flatRing(0.29, 0.046, 16), 'trim', [0.0, 0.975, 0], [0, 0, 10]);
      }
      // 앞 아이의 어깨를 짚은 뒤 두 아이의 팔, 기수를 받친 팔
      for (const [i, z] of [[1, 1], [2, -1]]) { const h = HORSE[i]; k.at().on(h.b); limb(k, [-0.2, 0.44, z * 0.36], [0.2, 0.46, z * 0.22], 0.062, h.coat, 0.058, 8).add(k.ball(0.066, [1, 1, 1], 7), 'trim', [0.235, 0.465, z * 0.21]); limb(k, [-0.24, 0.42, z * 0.2], [0.04, 0.43, z * -0.02], 0.056, h.coat, 0.054, 7); }
      // 기수: 앉은 다리, 부대 색 망토와 저고리, 부대 색 머리띠
      k.at(RIDER.o, RIDER.s).on('B'); for (const z of [-1, 1]) { limb(k, [0.02, 0.2, z * 0.13], [0.26, 0.17, z * 0.21], 0.092, PANTS, 0.086, 9); limb(k, [0.26, 0.17, z * 0.21], [0.27, -0.03, z * 0.23], 0.08, PANTS, 0.076, 8).add(k.ball(0.095, [1.3, 0.8, 1], 8), BOOT, [0.31, -0.09, z * 0.23]); }
      k.add(k.lathe([[0, 0.12], [0.21, 0.12], [0.235, 0.2], [0.23, 0.38], [0.19, 0.55], [0.13, 0.62], [0, 0.63]], 16), OAT).add(k.flatRing(0.17, 0.06, 16), 'P', [0, 0.62, 0]);
      k.add(k.sweep([[-0.09, 0.62, 0], [-0.24, 0.5, 0], [-0.34, 0.3, 0], [-0.43, 0.08, 0]], [0.07, 0.075, 0.07, 0.05], { steps: 8, round: 10, wide: 4.4 }), 'P'); // 망토
      head(k, ONE, { mouth: 'grin', brow: [-20, 20, 0.11], open: 2.3 }); k.on('H').add(k.ball(0.2, [1.1, 0.6, 1.15], 9), HAIR, [0.0, 1.08, 0]).add(k.flatRing(0.282, 0.05, 20).scale(1, 1.25, 1), 'P', [0.012, 0.985, 0], [0, 0, 8]);
      k.on('T'); for (const z of [-1, 1]) k.add(k.box(0.27, 0.09, 0.03, 0.013), 'P', [-0.37, 0.925, z * 0.045], [z * 12, z * 14, 24]); // 머리띠 꼬리
      arm(k, ONE, 1, [0.3, 0.66, 0.27], { sleeve: OAT, mitt: 'trim' }); arm(k, ONE, -1, [0.27, 0.42, -0.2], { sleeve: OAT, mitt: 'trim' });
      // 쌓아 쓰는 모자 다섯: 크림색, 갈색, 흰색, 남색, 낙타색 차례
      k.at(); STACK.forEach((n, i) => { const [x, y] = hatAt(i), r = hatR(i); k.on(n).add(k.lathe([[r, 0], [r * 0.96, 0.075], [r * 0.68, 0.14], [0, 0.155]], 13), HATS[i], [x, y, 0]).add(k.flatRing(r, 0.034, 14), i % 2 ? OAT : COCOA, [x, y + 0.012, 0]); });
    },
    always(p, time, s, fx) {
      if (s.clip === 'die') return; const q = heap(s), { spin, n, fast } = q;
      STACK.forEach((b, i) => {
        const o = p[b]; if (i >= Math.max(n, spin)) { size(o, 0.001); return; }
        const h = hatNow(i, q, time, s.whirlR || 1.1), c = hatAt(i); o.x += h.x - c[0]; o.y += h.y - c[1]; o.z += h.z; o.rx += h.rx; o.ry += h.ry; o.rz += h.rz; if (spin) size(o, h.k);
      });
      for (let i = 0; i < spin; i++) { const h = hatNow(i, q, time, s.whirlR || 1.1); fx('gust', 0, h.y + 0.06, 0, [h.r, 1.6, h.r], i % 2 ? '#ffffff' : M.HEX.paleIce, [0, h.ry + 4, 0]); }
      p.T.rz += Math.sin(time * (fast ? 19 : 3)) * (fast ? 10 : 4) + (fast ? -14 : 26);
    },
    idle(p, time) { p.S.y += Math.abs(Math.sin(time * 2.6)) * 0.012; p.N.y += Math.abs(Math.sin(time * 2.6 + 1)) * 0.012; p.J.y += Math.abs(Math.sin(time * 2.6 + 2)) * 0.012; p.A.rz += Math.sin(time * 2) * 6; },
    move(p, time, s, fx) { trot(p, time, fx, 1); p.B.rz -= 9; p.H.rz += 7; },
    beast(p, time, t, s, clip, fx) { raise(p, s, 120); if (clip === 'hit' || clip === 'stun') for (const [n, w] of [['S', 0.5], ['N', 0.4], ['J', 0.4]]) { p[n].rz += p.B.rz * w; p[n].rx += p.B.rx * w; } if (s.whirl && clip !== 'die') { p.A.rz += 70; p.L.rz += 90; p.B.ry += Math.sin(time * 9) * 10; } moreHats(p, time, s, fx); },
    attack(p, t, s, fx) { // 말이 왈칵 다가서고 기수가 손을 뻗어 모자를 낚아챈다. 채는 때는 0.13초
      const go = key(t, [[0, 0], [0.06, -0.4, 'out'], [0.13, 1, 'in'], [0.22, 0.85], [0.5, 0]]), up = key(t, [[0.13, 0], [0.26, 1, 'out'], [0.38, 0.8], [0.5, 0]]); for (const n of ['S', 'N', 'J']) { p[n].x += go * 0.13; p[n].rz -= go * 7; } p.B.x += go * 0.2; p.B.rz -= go * 26 - up * 14; p.B.ry += go * 20; p.B.y += Math.max(0, go) * 0.03; p.A.rz += -go * 12 + up * 74; p.A.ry += go * 26; p.L.rz += go * 12; p.H.rz += go * 14; for (const h of HORSE) h.legs.forEach((n, i) => { p[n].rz += (i ? -1 : 1) * go * 22; }); burst(fx, t, 0.12, 0.36, 0.92, 0.95, 0.12, 7, 0.36, 0.1);
    },
    skill(p, t, s, fx) { // 두 손으로 모자를 움켜쥐었다가 하늘로 펼친다. 도는 때는 0.2초(그 뒤로는 whirl 이 그린다)
      const low = key(t, [[0, 0], [0.12, 1, 'out'], [0.2, 0, 'in']]), up = key(t, [[0.14, 0], [0.24, 1, 'out'], [1.2, 1], [1.5, 0]]); p.A.rz += low * 70 + up * 86; p.L.rz += low * 100 + up * 112; p.A.rx += up * 26; p.L.rx -= up * 26; p.B.rz += up * 7 - low * 6; squash(p.B, 1 - low * 0.12 + up * 0.04); p.B.ry += up * Math.sin(t * 9) * 16; for (const n of ['S', 'N', 'J']) p[n].y += Math.abs(Math.sin(t * 13)) * 0.03 * up; burst(fx, t, 0.18, 0.55, -0.1, 1.25, 0, 11, 0.62, 0.12);
    },
    faint(p, t, s, fx) { // 말이 와르르 무너진다. 셋은 저마다 다른 쪽으로 넘어지고 기수는 엉덩방아를 찧는다. 쌓은 모자는 흩어진다
      const a = key(t, [[0.04, 0], [0.4, 1, 'in']]), b = key(t, [[0.08, 0], [0.44, 1, 'in']]); p.S.rz -= a * 80; p.S.x -= a * 0.1; p.S.y += a * 0.16; p.N.rx += b * 80; p.N.z += b * 0.16; p.N.y += b * 0.17; p.J.rx -= a * 80; p.J.z -= a * 0.16; p.J.y += a * 0.17; for (const h of HORSE) h.legs.forEach((n, i) => { p[n].rz += Math.sin(t * 13 + i * PI) * 22 * span(t, 0.42, 0.55) * (1 - span(t, 0.95, 1.05)); });
      flop(p, t, ONE, 0.2); p.B.y -= key(t, [[0.05, 0], [0.38, 0.49, 'in']]); const n = s.demo && s.hats === undefined ? 3 : s.hats || 0; STACK.forEach((q, i) => { if (i >= n) return size(p[q], 0.001); const c = i * 2.4, e = EASE.out(span(t, 0.06, 0.6)); p[q].x += Math.cos(c) * e * 0.5; p[q].z += Math.sin(c) * e * 0.5; p[q].y += Math.sin(span(t, 0.06, 0.5) * PI) * 0.3; p[q].rz += e * 160; });
      dizzy(fx, t, 0.44, 1.08, -0.62, 0.78); burst(fx, t, 0.34, 0.72, 0, 0.06, 0, 12, 0.75, 0.16); vanish(p, t, fx, 1.14, 0.9, -0.05);
    },
  });
  // 말이 된 셋의 달리기: 발이 서로 엇갈리고 몸이 차례로 들썩인다
  function trot(p, time, fx, power) {
    const a = time / 0.34 * PI * 2; HORSE.forEach((h, j) => { const c = a + j * 2.1, v = Math.sin(c); p[h.legs[0]].rz += v * 48 * power; p[h.legs[1]].rz -= v * 48 * power; p[h.b].y += Math.abs(v) * 0.05; p[h.b].rz -= 9; }); p.B.y += Math.abs(Math.sin(a + 0.7)) * 0.05; p.B.rx += Math.cos(a) * 3; kick(fx, time, 0.34, -0.45, 3, 0.12);
  }

  // ───────── 무궁화 술래: 단발머리 위의 커다란 부대 색 리본과 자락이 퍼진 부대 색 외투. 외칠 때는 땅에서 기둥이 솟고, 돌아서서 얼굴을 묻는다 ─────────
  M.define('tagger', {
    name: '무궁화 술래', job: '외치고 돌아보는 순간 움직이던 적을 잡는다', line: '"무궁화 꽃이 피었습니다!" 눈이 밝은 술래', look: '단발머리 위의 커다란 부대 색 리본, 자락이 퍼진 부대 색 외투와 흰 깃, 외칠 때 얼굴을 묻는 나무 기둥', skillName: '무궁화 꽃이 피었습니다',
    r: 0.42, top: 1.44, xParent: null, extra: { ...LEGS, S: 'B' }, rig: { ...joints(ONE), T: [-0.06, 1.13, 0], S: [0, 0.5, 0], X: [-0.5, 0, 0] }, dur: { attack: 0.5, skill: 2.2, die: 1.25 },
    build(k) {
      legs(k, ONE, { pants: 'trim', boot: COCOA, r: 0.078 });
      // 자락이 퍼진 외투와 둥근 깃, 단추 둘
      k.on('B').add(k.lathe([[0, 0.3], [0.17, 0.3], [0.2, 0.42], [0.185, 0.56], [0.13, 0.62], [0, 0.63]], 16), 'P'); k.on('S').add(k.lathe([[0.12, 0.27], [0.36, 0.215], [0.385, 0.235], [0.365, 0.28], [0.25, 0.42], [0.195, 0.52], [0.15, 0.54]], 20), 'P').add(k.flatRing(0.372, 0.032, 24), 'trim', [0, 0.235, 0]);
      k.on('B').add(k.lathe([[0.1, 0.59], [0.2, 0.555], [0.27, 0.535], [0.275, 0.555], [0.2, 0.625], [0.1, 0.665]], 18), 'trim'); if (k.near) for (const y of [0.36, 0.46]) k.add(k.ball(0.034, [0.6, 1, 1], 7), 'gold', [0.215 + (0.46 - y) * 0.75, y, 0]);
      // 단발머리: 턱까지 내려오는 종 모양과 가지런한 앞머리
      head(k, ONE, { mouth: 'open', lash: 1, hair: null, brow: [6, 22, 0.09] });
      k.add(new T.SphereGeometry(0.312, k.near ? 22 : 11, k.near ? 14 : 7, PI + 0.98, PI * 2 - 1.96, 0.02, 2.02).scale(1, 1.04, 1.03), HAIR, [-0.02, 0.885, 0]).add(k.dome(0.306, [1, 0.9, 1.02], 13), HAIR, [-0.015, 1.0, 0], [0, 0, 5]); for (const z of [-1, 1]) k.add(k.ball(0.105, [0.95, 1.55, 0.62], 9), HAIR, [0.105, 0.82, z * 0.262], [z * 5, z * -14, 0]);
      // 커다란 리본
      k.on('T'); for (const z of [-1, 1]) k.add(k.lathe([[0.055, 0], [0.12, 0.09], [0.19, 0.24], [0.2, 0.33], [0.15, 0.36], [0, 0.31]], 14).scale(0.62, 1, 1), 'P', [-0.05, 1.235, z * 0.03], [z * 78, 0, 16]).add(k.box(0.05, 0.34, 0.14, 0.022), 'P', [-0.335, 1.02, z * 0.1], [z * -14, 0, -17]); // 가운데서 벌어지는 고리 둘과 뒤로 늘어진 끈
      k.add(k.box(0.15, 0.17, 0.13, 0.055), 'trim', [-0.05, 1.24, 0], [0, 0, 16]);
      arm(k, ONE, 1, [0.13, 0.37, 0.31], { sleeve: 'P', mitt: 'trim', r: 0.078 }); arm(k, ONE, -1, [0.13, 0.37, -0.31], { sleeve: 'P', mitt: 'trim', r: 0.078 });
      // 외칠 때만 솟는 기둥
      k.on('X').add(k.tube(0.105, 0.12, 1.5, 13), 'wood', [-0.5, 0.75, 0]).add(k.dome(0.105, [1, 0.5, 1], 12), 'woodLight', [-0.5, 1.5, 0]).add(k.tube(0.122, 0.124, 0.17, 13), 'P', [-0.5, 1.24, 0]).add(k.ball(0.26, [1, 0.32, 1], 10), 'snow', [-0.5, 0.03, 0]);
    },
    always(p, time, s) { if (s.clip !== 'skill') size(p.X, 0.001); p.T.rz += Math.sin(time * 2.7) * 2.5; },
    move(p, time, s, fx) { run(p, ONE, time, { period: 0.36, swing: 44, hop: 0.065, lean: 9, arms: 32 }); const w = Math.sin(time / 0.36 * PI * 4); p.S.rz += w * 3; p.T.y += Math.max(0, w) * 0.03; p.T.rz += w * 6; kick(fx, time, 0.36, -0.15); },
    beast(p, time, t, s) { raise(p, s); },
    attack(p, t, s, fx) { // 가볍게 눈을 던진다. 놓는 때는 0.15초
      p.A.rz += key(t, [[0, 0], [0.09, 150, 'out'], [0.16, 38, 'in'], [0.28, 30], [0.5, 0]]); p.A.ry += key(t, [[0.09, 0], [0.16, 22], [0.5, 0]]); p.L.rz += key(t, [[0, 0], [0.09, 60, 'out'], [0.17, -30, 'in'], [0.5, 0]]); p.B.ry += key(t, [[0, 0], [0.09, -30, 'out'], [0.16, 24, 'in'], [0.3, 18], [0.5, 0]]); p.B.rz += key(t, [[0, 0], [0.09, 10, 'out'], [0.16, -17, 'in'], [0.3, -13], [0.5, 0]]); p.S.ry += key(t, [[0.1, 0], [0.2, -16], [0.5, 0]]); p.FL.rz += key(t, [[0, 0], [0.1, 24], [0.5, 0]]); p.FR.rz += key(t, [[0, 0], [0.16, -24], [0.5, 0]]); p.T.rz += key(t, [[0.1, 0], [0.18, 13], [0.5, 0]]); if (t > 0.03 && t < 0.15) fx('ball', -0.05 + t * 1.5, 0.95 + t * 1.2, 0.25, 0.09); lob(fx, s, t, 0.15, 0.48, 0.45, 0.95, 0.15, 2, 0.15, 0.095);
    },
    skill(p, sec, s, fx) { // 돌아서서 기둥에 얼굴을 묻고 외친 뒤 홱 돌아본다. 돌아보는 때는 1.5초
      const t = sec < 1.5 ? sec * 4 / 3 : sec + 0.5; // 아래의 때는 돌아보기까지를 2초로 놓고 적었다
      const turn = key(t, [[0, 0], [0.2, 180, 'io'], [1.86, 180], [2, 360, 'in']]), on = key(t, [[0.06, 0], [0.24, 1, 'out'], [1.86, 1], [1.95, 0]]), snap = key(t, [[1.92, 0], [2.02, 1, 'out'], [2.4, 0.9], [2.7, 0]]); p.B.ry += turn; size(p.X, Math.max(0.001, key(t, [[0, 0], [0.17, 1, 'back'], [2.05, 1], [2.25, 0.001, 'in']])));
      // 외치는 동안: 두 팔을 모아 얼굴을 가리고 말마디마다 들썩인다(두 글자에 한 번씩 다섯 번)
      const beat = on * Math.abs(Math.sin(span(t, 0.24, 1.86) * PI * 5)); p.B.x -= on * 0.1; p.B.rz -= on * 9; p.H.rz -= on * 9; p.A.rz += on * 116; p.L.rz += on * 116; p.A.ry += on * 40; p.L.ry -= on * 40; p.B.y += beat * 0.035; squash(p.B, 1 - on * 0.03 + beat * 0.05); p.T.y += beat * 0.03; p.T.rz += beat * 7; if (on > 0.5) p.E.sy = 0.12; p.FL.rz += on * 11 * Math.sin(t * 6);
      for (let i = 0; i < 3; i++) { const k = (t * 1.5 + i / 3) % 1; if (on > 0.6) fx('wave', -0.42, 0.98, 0, [0.16 + k * 0.42, 1.3 * (1 - k), 0.16 + k * 0.42], '#ffffff', [0, 0, 90]); }
      // 돌아본 순간: 한 팔로 앞을 가리키고 눈을 크게 뜬다
      p.A.rz += snap * 84; p.A.ry += snap * 20; p.A.x += snap * 0.1; size(p.A, 1 + snap * 0.3); p.L.rz -= snap * 26; p.L.rx += snap * 34; p.B.rz -= snap * 10; p.B.x += snap * 0.08; p.B.y += key(t, [[1.9, 0], [2, 0.09, 'out'], [2.12, 0, 'in']]); p.FR.rz -= snap * 24; p.FL.rz += snap * 24; p.S.ry += key(t, [[1.9, 0], [2.02, 40, 'out'], [2.3, -10], [2.6, 0]]); p.T.ry += key(t, [[1.9, 0], [2.02, 26, 'out'], [2.3, -6], [2.6, 0]]); if (snap > 0.5) { p.E.sy = 1.18; p.E.sz = 1.12; }
      const w = span(t, 2, 2.4); if (w > 0 && w < 1) for (const [q, a] of [[1, 1.5], [0.7, 1]]) fx('wave', 0.2, 0.62, 0, [0.3 + EASE.out(w) * 1.1 * q, a * 1.5 * (1 - w), 0.3 + EASE.out(w) * 1.1 * q], '#ffffff'); burst(fx, t, 1.98, 2.35, 0, 0.06, 0, 10, 0.6, 0.12);
    },
    faint(p, t, s, fx) { flop(p, t, ONE, 0.22); p.S.rz += span(t, 0.1, 0.34) * 14; dizzy(fx, t, 0.42, 0.98, -0.5, 0.76); burst(fx, t, 0.33, 0.62, -0.2, 0.05, 0, 8, 0.5, 0.11); vanish(p, t, fx, 1.0); },
  });

  // ───────── 투호꾼: 소매가 넓은 부대 색 두루마기와 초립, 등에 부챗살로 꽂은 긴 화살. 손에도 제 키만 한 화살을 들었다 ─────────
  // 화살 깃: a 에서 b 로 가는 대의 b 쪽 끝에 엇갈린 깃판 둘
  const fletch = (k, a, b, len, w, paint) => { const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), d); for (const turn of [35, 125]) k.add(k.box(len, w, 0.026, 0.011).rotateX(turn * RAD).applyQuaternion(q), paint, [b[0] - d.x * len * 0.42, b[1] - d.y * len * 0.42, b[2] - d.z * len * 0.42]); return k; };
  const QUIVER = [-0.36, -0.18, 0, 0.18, 0.36];
  M.define('tuho', {
    name: '투호꾼', job: '한 자리를 좁게 노리고, 거듭 넣을수록 세다', line: '한 자리에 다섯 대를 꽂는 던지기 선수', look: '소매가 넓은 부대 색 두루마기, 챙이 둥근 초립, 등에 부챗살로 꽂은 부대 색 깃의 긴 화살, 손에 든 화살', skillName: '연달아 던지기',
    r: 0.45, top: 1.54, long: 1.05, extra: { ...LEGS, S: 'B' }, rig: { ...joints(ONE), X: [0.17, 0.62, 0.36], T: [-0.02, 1.06, 0], S: [-0.2, 0.6, 0] }, dur: { attack: 1.0, skill: 2.0, die: 1.3 },
    build(k) {
      legs(k, ONE, { pants: OAT, boot: COCOA });
      // 두루마기: 발목 위까지 퍼지는 자락, 흰 깃과 고름
      k.on('B').add(k.lathe([[0, 0.17], [0.31, 0.17], [0.33, 0.195], [0.3, 0.3], [0.25, 0.44], [0.215, 0.56], [0.15, 0.63], [0, 0.64]], 20), 'P'); for (const z of [-1, 1]) k.add(k.box(0.05, 0.25, 0.06, 0.02), 'trim', [0.182, 0.54, z * 0.055], [z * 24, 0, 20]);
      k.add(k.box(0.035, 0.3, 0.065, 0.015), 'trim', [0.275, 0.36, 0.07], [6, 0, 13]).add(k.box(0.035, 0.22, 0.06, 0.015), 'Pdark', [0.272, 0.39, 0.13], [16, 0, 12]).add(k.ball(0.042, [0.6, 1, 1.2], 7), 'trim', [0.23, 0.485, 0.075]);
      // 넓은 소매: 손목으로 갈수록 벌어진다
      for (const z of [1, -1]) { const to = z > 0 ? [0.14, 0.6, 0.36] : [0.16, 0.4, -0.33], a = [0, 0.56, z * 0.17], d = to.map((v, i) => v - a[i]), q = (m) => a.map((v, i) => v + d[i] * m); k.on(z > 0 ? 'A' : 'L'); limb(k, a, to, 0.085, 'P', 0.13, 11); limb(k, q(0.93), q(1.07), 0.128, 'trim', 0.128, 11); k.add(k.box(0.15, 0.2, 0.08, 0.036), 'P', [q(0.82)[0] - 0.02, q(0.82)[1] - 0.12, q(0.82)[2]], [z * 10, 0, 0]).add(k.ball(0.078, [1, 1, 1], 8), SKIN, q(1.24)); }
      // 머리: 땋아 내린 머리와 초립
      head(k, ONE, { mouth: 'smile', brow: [2, 21, 0.1] }); for (const [x, y, r] of [[-0.27, 0.74, 0.07], [-0.3, 0.62, 0.062], [-0.32, 0.51, 0.054]]) k.add(k.ball(r, [1, 1.1, 1], 8), HAIR, [x, y, 0]); k.add(k.box(0.05, 0.12, 0.11, 0.02), 'P', [-0.335, 0.41, 0], [0, 0, -8]);
      const r = [0, 0, 8]; k.on('T').add(brim(k, 0.37, -0.02, 0.02, 0.022), STRAW, [-0.005, 1.055, 0], r).add(k.lathe([[0.225, 0], [0.19, 0.16], [0.155, 0.27], [0.14, 0.285], [0, 0.295]], 18), STRAW, [-0.02, 1.065, 0], r).add(k.lathe([[0.232, 0.0], [0.232, 0.02], [0.212, 0.115], [0.2, 0.12]], 18), 'P', [-0.02, 1.075, 0], r); if (k.near) k.add(k.flatRing(0.36, 0.014, 26), CAMEL, [-0.005, 1.06, 0], r);
      // 화살통과 부챗살로 벌어진 화살 다섯
      k.on('S').add(k.tube(0.115, 0.095, 0.42, 12), COCOA, [-0.31, 0.5, 0], [0, 0, 14]).add(k.flatRing(0.115, 0.026, 14), 'trim', [-0.36, 0.71, 0], [0, 0, 14]);
      for (const z of QUIVER) { const top = [-0.52 + Math.abs(z) * 0.12, 1.34 - Math.abs(z) * 0.55, z * 1.15]; limb(k, [-0.33, 0.6, z * 0.18], top, 0.022, 'woodLight', 0.022, 6); fletch(k, [-0.33, 0.6, z * 0.18], top, 0.25, 0.17, 'P'); }
      // 손에 든 화살: 뭉툭한 끝과 부대 색 깃
      k.on('X'); limb(k, [-0.42, 0.58, 0.4], [0.62, 0.74, 0.4], 0.024, 'woodLight', 0.024, 7).add(k.ball(0.05, [1.3, 1, 1], 8), 'trim', [0.66, 0.746, 0.4], [0, 0, 9]); for (const a of [0, 90]) k.add(k.box(0.24, 0.13, 0.024, 0.01), 'P', [-0.35, 0.592, 0.4], [a, 0, 9]);
    },
    idle(p, time) { p.A.rz += Math.sin(time * 1.7) * 3; },
    move(p, time, s, fx) { run(p, ONE, time, { period: 0.42, swing: 34, hop: 0.05, lean: 8, arms: 8 }); p.S.rz += Math.sin(time / 0.42 * PI * 4) * 3; kick(fx, time, 0.42, -0.2); },
    beast(p, time, t, s) { raise(p, s); },
    fling(p, t, at, back, fx, hex) { // at 초에 화살 하나를 놓는다. back 초 전부터 뒤로 젖힌다
      const w = key(t, [[at - back, 0], [at - 0.09, 1, 'io'], [at, 0, 'in']]), go = key(t, [[at - 0.09, 0], [at, 1, 'in'], [at + 0.12, 0.85], [at + 0.36, 0]]); p.A.rz += w * 46 - go * 6; p.A.x += -w * 0.13 + go * 0.13; p.A.y += w * 0.2 + go * 0.13; p.X.rz += w * -16 + go * 16; p.B.rz += w * 11 - go * 13; p.B.ry += w * -26 + go * 18; p.L.rz += w * 52 - go * 20; p.H.rz += w * 6 - go * 2; p.FL.rz += w * 22 - go * 4; p.FR.rz += w * -6 - go * 22; return go;
    },
    attack(p, t, s, fx) { // 화살을 어깨 뒤로 당겼다가 높이 던진다. 놓는 때는 0.5초
      M.UNITS.tuho.fling(p, t, 0.5, 0.45, fx); size(p.X, t < 0.5 ? 1 : t < 0.78 ? 0.001 : span(t, 0.78, 0.94)); burst(fx, t, 0.49, 0.72, 0.55, 1.05, 0.25, 5, 0.26, 0.07); if (s.demo && t > 0.5 && t < 0.95) flyArrow(fx, span(t, 0.5, 0.95), TEAM(s));
    },
    skill(p, t, s, fx) { // 겨눈 자리를 재 보고, 다섯 대를 잇달아 던진다. 첫 대가 떠나는 때는 1초
      const aim = key(t, [[0, 0], [0.2, 1, 'out'], [0.62, 1], [0.8, 0]]); p.L.rz += aim * 84; p.L.ry += aim * 12; p.A.rz += aim * 26; p.H.rz += aim * 5; p.B.rz += aim * 5; if (aim > 0.5) p.E.sy = 0.5; p.S.y += key(t, [[0.2, 0], [0.4, 0.05], [0.8, 0]]);
      const gap = 0.16, i = Math.max(0, Math.min(4, Math.floor((t - 1 + gap * 0.62) / gap))), at = 1 + i * gap; M.UNITS.tuho.fling(p, t, at, i ? gap * 0.6 : 0.4, fx); size(p.X, t > 1 + gap * 4 ? (t < 1.8 ? 0.001 : span(t, 1.8, 1.95)) : t > at && t < at + gap * 0.38 ? 0.001 : 1);
      for (let j = 0; j < 5; j++) { const a = 1 + j * gap; burst(fx, t, a - 0.01, a + 0.2, 0.55, 1.05, 0.25, 4, 0.26, 0.07); if (s.demo && t > a && t < a + 0.42) flyArrow(fx, span(t, a, a + 0.42), TEAM(s)); }
    },
    faint(p, t, s, fx) { flop(p, t, ONE, 0.26); size(p.X, 1 - span(t, 0.05, 0.16) * 0.999); { const lie = span(t, 0.08, 0.36); p.S.x += lie * 0.3; p.S.rz -= lie * 16; } p.T.y += key(t, [[0.05, 0], [0.26, 0.46, 'out'], [0.5, 0, 'in']]); p.T.rz += key(t, [[0.05, 0], [0.5, 200, 'lin']]); dizzy(fx, t, 0.42, 1.0, -0.55, 0.8); burst(fx, t, 0.33, 0.64, -0.2, 0.05, 0, 9, 0.5, 0.12); vanish(p, t, fx, 1.04); },
  });
  // 보기 화면에서만: 날아가는 화살(게임에서는 전투 화면이 그린다)
  function flyArrow(fx, k, hex) { const x = 0.7 + k * 2.4, y = 1.15 + Math.sin(k * PI) * 0.8 - k * 0.95, a = Math.atan2(Math.cos(k * PI) * PI * 0.8 - 0.95, 2.4) / RAD; fx('rope', x, y, 0.25, [0.8, 0.045, 0.045], M.HEX.woodLight, [0, 0, a]); fx('block', x - Math.cos(a * RAD) * 0.32, y - Math.sin(a * RAD) * 0.32, 0.25, [0.2, 0.12, 0.03], hex, [0, 0, a]); }

  Object.assign(HIT, { hopper: { attack: 0.2, skill: 0.2 }, pusher: { attack: 0.27, skill: 0.33 }, slinger: { attack: 0.4, skill: 0.5 }, hatRider: { attack: 0.13, skill: 0.2 }, tagger: { attack: 0.15, skill: 1.5 }, tuho: { attack: 0.5, skill: 1 } });

  // ═════════ 셋째 묶음 ═════════
  const { beastRig, beastBody, gallop, beastRest, trail, plant } = M.kit, CARD = '#dcb07c', SILVER = '#b7b5c9', ASH = '#8f8ca6', ORIGIN = [0, 0, 0];
  // 팽이: 뾰족한 끝으로 선다. 윗면의 부대 색 둥근 테와 흰 쐐기 셋으로 도는 것이 보인다
  const topBody = (k, at) => {
    const q = (x, y, z = 0) => [at[0] + x, at[1] + y, at[2] + z];
    k.add(k.lathe([[0, 0], [0.03, 0.02], [0.05, 0.07], [0.135, 0.15], [0.225, 0.24], [0.258, 0.3], [0.2, 0.3]], 18), 'woodLight', at).add(k.lathe([[0.2, 0.285], [0.262, 0.285], [0.282, 0.31], [0.282, 0.4], [0.262, 0.425], [0, 0.425]], 22), 'P', at);
    k.add(k.tube(0.172, 0.172, 0.022, 20), 'trim', q(0, 0.43)).add(k.tube(0.1, 0.1, 0.034, 16), 'P', q(0, 0.437)).add(k.tube(0.028, 0.036, 0.1, 8), 'gold', q(0, 0.49)); if (k.near) k.add(k.flatRing(0.2, 0.014, 20), 'wood', q(0, 0.215));
    for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; k.add(k.box(0.085, 0.022, 0.06, 0.009), 'trim', q(Math.cos(a) * 0.222, 0.424, Math.sin(a) * 0.222), [0, -a / RAD, 0]); }
    return k;
  };
  const swirl = (fx, x, y, z, R, time, n = 2) => { for (let i = 0; i < n; i++) fx('gust', x, y, z, [R, 1.1, R], i % 2 ? '#ffffff' : M.HEX.paleIce, [0, -time * 820 + i * 180, 0]); };

  // ───────── 팽이꾼: 팽이처럼 둥글넓적한 부대 색 베레모, 갈래가 셋인 부대 색 팽이채, 앞에서 도는 커다란 팽이 ─────────
  const SPIN = { o: [-0.17, 0, -0.03], top: [0.5, 0, 0.1], tip: [-0.03, 1.17, 0.5] };
  M.define('spinner', {
    name: '팽이꾼', job: '팽이를 쳐 보내고, 도는 팽이를 또 쳐서 더 세게 돌린다', line: '얼음판에서 팽이를 가장 오래 돌리는 아이', look: '둥글넓적한 부대 색 베레모, 갈래가 셋인 부대 색 팽이채, 앞에서 도는 커다란 팽이', skillName: '왕팽이',
    r: 0.4, top: 1.34, long: 1.25, xParent: null, extra: { ...LEGS, S: 'A' }, rig: { ...joints(ONE, SPIN.o), T: seat([-0.04, 1.04, 0], SPIN.o, 1), X: SPIN.top, S: seat(SPIN.tip, SPIN.o, 1) }, dur: { attack: 1.0, skill: 1.5, die: 1.3 },
    build(k) {
      k.at(SPIN.o); legs(k, ONE, { pants: NAVY, boot: COCOA });
      // 크림색 털옷: 가슴에 부대 색 띠
      k.on('B').add(k.lathe([[0, 0.25], [0.22, 0.25], [0.265, 0.285], [0.27, 0.36], [0.235, 0.5], [0.165, 0.61], [0, 0.63]], 18), OAT).add(k.lathe([[0.274, 0.325], [0.278, 0.37], [0.262, 0.43], [0.255, 0.44]], 18), 'P').add(k.flatRing(0.262, 0.028, 20), 'trim', [0, 0.28, 0]).add(k.flatRing(0.165, 0.058, 18), 'P', [0, 0.62, 0]).add(k.box(0.07, 0.22, 0.11, 0.03), 'P', [0.215, 0.5, -0.12], [8, 24, 12]);
      head(k, ONE, { mouth: 'grin', brow: [-14, 20, 0.11], open: 2.3, crown: true });
      // 베레모: 넓고 납작하다. 가운데 꼭지와 흰 테가 팽이 윗면을 닮았다
      const r = [9, 0, 11]; k.on('T').add(k.ball(0.375, [1, 0.36, 1], 16), 'P', [-0.075, 1.125, 0.015], r).add(k.flatRing(0.245, 0.042, 20), 'trim', [-0.02, 1.045, 0], r).add(k.flatRing(0.2, 0.019, 20), 'trim', [-0.098, 1.236, -0.004], r).add(k.tube(0.02, 0.028, 0.075, 7), 'Pdark', [-0.108, 1.285, -0.006], r);
      // 팽이채: 대와 부대 색 갈래 셋
      arm(k, ONE, 1, [0.12, 0.68, 0.35], { sleeve: OAT, mitt: COCOA, r: 0.078 }); limb(k, [0.17, 0.58, 0.36], SPIN.tip, 0.026, 'woodLight', 0.024, 8); arm(k, ONE, -1, [0.17, 0.45, -0.29], { sleeve: OAT, mitt: COCOA, r: 0.078 });
      k.on('S').add(k.ball(0.045, [1, 1, 1], 8), 'trim', SPIN.tip); for (const j of [-1, 0, 1]) k.add(k.sweep([[-0.03, 1.17, 0.5], [-0.2, 1.23, 0.5 + j * 0.06], [-0.4, 1.12 + j * 0.02, 0.51 + j * 0.12], [-0.55, 0.93 + j * 0.03, 0.52 + j * 0.16]], [0.024, 0.046, 0.05, 0.022], { steps: 8, round: 7 }), 'P');
      topBody(k.at().on('X'), SPIN.top);
    },
    always(p, time, s, fx) { p.X.ry += time * 760; p.X.rz += s.clip === 'die' ? 0 : 5; if (!['die', 'attack', 'skill'].includes(s.clip)) swirl(fx, SPIN.top[0], 0.1, SPIN.top[2], 0.3, time); },
    idle(p, time) { p.H.rz -= 7; p.H.ry += Math.sin(time * 0.8) * 7; p.A.rz += Math.sin(time * 2.2) * 7; p.S.rz += Math.sin(time * 2.2 - 0.9) * 13; p.X.x += Math.sin(time * 1.3) * 0.03; p.X.z += Math.cos(time * 1.7) * 0.03; },
    move(p, time, s, fx) { const a = Math.sin(time / 0.4 * PI * 2); run(p, ONE, time, { period: 0.4, swing: 42, hop: 0.06, lean: 9, arms: 22 }); p.S.rz += a * 20 - 12; p.S.rx += a * 8; p.X.y += Math.abs(Math.sin(time * 9)) * 0.035; p.X.z += Math.sin(time * 5) * 0.03; p.T.y += Math.max(0, a) * 0.02; kick(fx, time, 0.4, -0.35); },
    beast(p, time, t, s) { raise(p, s); },
    attack(p, t, s, fx) { // 채를 뒤로 젖혔다가 팽이 옆구리를 후려친다. 닿는 때는 0.2초
      const up = key(t, [[0, 0], [0.11, 1, 'out'], [0.2, 0, 'in']]), hit = key(t, [[0.12, 0], [0.2, 1, 'in'], [0.34, 0.85], [0.72, 0]]); p.A.rz += up * 52 - hit * 84; p.A.ry += hit * 26 - up * 14; p.S.rz += -up * 46 + hit * 74; p.B.ry += -up * 26 + hit * 24; p.B.rz += up * 9 - hit * 19; p.B.x += hit * 0.09; p.L.rz += up * 46 - hit * 22; p.H.rz -= hit * 4; p.FL.rz += hit * 26; p.FR.rz -= hit * 24; p.T.rz -= hit * 6;
      const out = span(t, 0.2, 0.52), back = span(t, 0.68, 0.84); if (s.demo && t < 0.52) { p.X.x += out * 2.3; p.X.y += Math.sin(out * PI) * 0.22; } else if (t > 0.2) size(p.X, t < 0.68 ? 0.001 : EASE.back(back)); if (t > 0.68) p.X.y += (1 - EASE.in(back)) * 0.5; p.L.rz += key(t, [[0.5, 0], [0.66, 60, 'out'], [0.8, 0]]);
      burst(fx, t, 0.19, 0.42, 0.42, 0.25, 0.1, 7, 0.36, 0.1); if (t < 0.2 || t > 0.86) swirl(fx, SPIN.top[0], 0.1, SPIN.top[2], 0.3, s.time || t);
    },
    skill(p, t, s, fx) { // 제자리에서 한 바퀴 돌며 팽이를 크게 키워 쳐 보낸다. 떠나는 때는 0.5초
      const grow = key(t, [[0, 1], [0.42, 2.3, 'io'], [0.5, 2.5]]), wind = key(t, [[0, 0], [0.1, -30, 'out'], [0.5, 360, 'in']]), up = key(t, [[0, 0], [0.12, 1, 'out'], [0.4, 1], [0.5, 0, 'in']]), hit = key(t, [[0.42, 0], [0.5, 1, 'in'], [0.72, 0.8], [1.2, 0]]); p.B.ry += t < 0.5 ? wind : 0; p.A.rz += up * 34 - hit * 86; p.S.rz += -up * 60 + hit * 70; p.L.rz += up * 70; p.B.rz += up * 5 - hit * 20; p.B.y += Math.sin(span(t, 0.1, 0.5) * PI) * 0.13; p.FL.rz += hit * 28 + up * 20; p.FR.rz -= hit * 26 + up * 14; p.T.y += up * 0.03;
      if (t < 0.5) { size(p.X, grow); p.X.x += (grow - 1) * 0.2; swirl(fx, SPIN.top[0] + (grow - 1) * 0.2, 0.18, SPIN.top[2], 0.32 * grow, t, 3); } else if (s.demo && t < 1.3) { const far = EASE.out(span(t, 0.5, 0.75)) * 1.5; size(p.X, 2.5 * (1 - span(t, 1.15, 1.3) * 0.98)); p.X.x += 0.3 + far; swirl(fx, SPIN.top[0] + 0.3 + far, 0.18, SPIN.top[2], 0.8, t, 3); } else size(p.X, t < 1.3 ? 0.001 : EASE.back(span(t, 1.3, 1.46)));
      burst(fx, t, 0.49, 0.85, 0.6, 0.3, 0.1, 11, 0.6, 0.14);
    },
    faint(p, t, s, fx) { flop(p, t, ONE, 0.2); const f = key(t, [[0.1, 0], [0.5, 1, 'in']]); p.X.ry *= 1 - f; p.X.rz += f * 74; p.X.y += f * 0.05; p.X.x += f * 0.14; p.T.y += key(t, [[0.05, 0], [0.26, 0.42, 'out'], [0.5, 0, 'in']]); p.T.rz += key(t, [[0.05, 0], [0.5, 180, 'lin']]); dizzy(fx, t, 0.42, 1.0, -0.66, 0.74, -0.03); burst(fx, t, 0.33, 0.64, -0.35, 0.05, 0, 9, 0.5, 0.12); vanish(p, t, fx, 1.04, 0.6, -0.2); },
  });
  // 땅에서 도는 팽이(게임이 장판 자리에 그린다). whips 채찍질 수, left 남은 초, scale 크기(팽이 1, 왕팽이 3.4 쯤)
  M.define('humanTop', {
    prop: true, name: '도는 팽이', r: 0.3, top: 0.55, rig: { B: [0, 0, 0] }, build(k) { topBody(k.on('B'), [0, 0, 0]); },
    pose(p, s, fx) { const time = s.time || 0, w = s.whips || 0, left = s.left ?? 9, weak = left < 0.8 ? 1 - left / 0.8 : 0; p.B.ry = time * (700 + w * 220) * (1 - weak * 0.6); p.B.rz = 4 + weak * 24; p.B.x = Math.sin(time * 3) * 0.02; size(p.root, Math.max(0.03, EASE.back(Math.min(1, (s.age ?? 9) / 0.2))) * (1 - span(weak, 0.85, 1) * 0.9)); swirl(fx, 0, 0.1, 0, 0.3 + w * 0.05, time, 2 + Math.min(2, w)); for (let i = 0; i < 3 + w; i++) { const k = (time * 2.6 + i / (3 + w)) % 1, c = i * 2.4 + time * 5; fx('puff', Math.cos(c) * (0.16 + k * 0.34), 0.04 + k * 0.05, Math.sin(c) * (0.16 + k * 0.34), 0.08 * (1 - k)); } },
  });

  // ───────── 숨바꼭질꾼: 부대 색 뚜껑 넷이 사방으로 벌어진 종이 상자를 입었다. 숨을 때는 쏙 들어가 뚜껑을 닫는다 ─────────
  // 게임이 넘길 값: tuck(0 나와 있음 ~ 1 숨음)
  const BOX = { x: 0.265, z: 0.29, lo: 0.19, hi: 0.67 };
  M.define('hider', {
    name: '숨바꼭질꾼', job: '가만히 숨어 있다가 뛰쳐나와 붙잡는다', line: '상자 속에 숨어 숨을 참는 아이', look: '부대 색 뚜껑 넷이 사방으로 벌어진 종이 상자, 그 위로 내민 더벅머리, 상자 밑의 짧은 두 다리', skillName: '찾았다!',
    r: 0.38, top: 1.26, extra: { ...LEGS, S: 'B', N: 'B', J: 'B', W: 'B' }, rig: { ...joints(ONE, [0.0, 0.02, 0]), B: [0, 0, 0], FR: [0, 0.3, 0.11], FL: [0, 0.3, -0.11], S: [BOX.x, BOX.hi, 0], N: [-BOX.x, BOX.hi, 0], J: [0, BOX.hi, BOX.z], W: [0, BOX.hi, -BOX.z] }, dur: { attack: 0.5, skill: 1.0, die: 1.3 },
    build(k) {
      legs(k, ONE, { pants: NAVY, boot: COCOA, z: 0.115 }); const mid = (BOX.lo + BOX.hi) / 2, tall = BOX.hi - BOX.lo, wide = BOX.z * 2;
      // 상자: 앞뒤와 옆판, 둘레에 칠한 부대 색 띠, 앞의 흰 별
      k.on('B'); for (const q of [-1, 1]) { k.add(k.box(0.04, tall, wide + 0.04, 0.014), CARD, [q * BOX.x, mid, 0]).add(k.box(BOX.x * 2, tall, 0.04, 0.014), CARD, [0, mid, q * BOX.z]).add(k.box(0.052, 0.17, wide + 0.056, 0.016), 'P', [q * BOX.x, mid - 0.02, 0]).add(k.box(BOX.x * 2, 0.17, 0.052, 0.016), 'P', [0, mid - 0.02, q * BOX.z]); if (k.near) k.add(k.ball(0.05, [1.5, 0.55, 0.3], 8), COCOA, [0, mid + 0.13, q * (BOX.z + 0.015)]); }
      k.add(k.box(BOX.x * 2, 0.03, wide, 0.01), CARD, [0, BOX.lo + 0.02, 0]).add(k.star(0.085, 0.03), 'trim', [BOX.x + 0.035, mid - 0.02, 0]).add(k.lathe([[0, 0.3], [0.2, 0.3], [0.2, 0.5], [0.15, 0.62], [0, 0.64]], 14), OAT);
      // 벌어진 뚜껑 넷
      k.on('S').add(k.box(0.25, 0.032, wide, 0.013), 'P', [BOX.x + 0.13, BOX.hi, 0]).on('N').add(k.box(0.25, 0.032, wide, 0.013), 'P', [-BOX.x - 0.13, BOX.hi, 0]).on('J').add(k.box(BOX.x * 2, 0.032, 0.27, 0.013), 'P', [0, BOX.hi + 0.012, BOX.z + 0.14]).on('W').add(k.box(BOX.x * 2, 0.032, 0.27, 0.013), 'P', [0, BOX.hi + 0.012, -BOX.z - 0.14]);
      k.on('S').add(k.box(0.028, 0.04, wide - 0.03, 0.01), 'trim', [BOX.x + 0.25, BOX.hi, 0]).on('N').add(k.box(0.028, 0.04, wide - 0.03, 0.01), 'trim', [-BOX.x - 0.25, BOX.hi, 0]).on('J').add(k.box(BOX.x * 2 - 0.03, 0.04, 0.028, 0.01), 'trim', [0, BOX.hi + 0.012, BOX.z + 0.27]).on('W').add(k.box(BOX.x * 2 - 0.03, 0.04, 0.028, 0.01), 'trim', [0, BOX.hi + 0.012, -BOX.z - 0.27]);
      // 더벅머리와 장난스러운 얼굴
      head(k, ONE, { c: [0.03, 0.91, 0], r: 0.262, mouth: 'grin', brow: [12, 23, 0.1], open: 2.35, crown: true }); k.on('T'); for (const [x, y, z, rx, rz] of [[-0.02, 1.2, 0, 0, 8], [0.13, 1.17, 0.08, 22, -26], [0.12, 1.17, -0.09, -22, -30], [-0.17, 1.13, 0.1, 30, 46], [-0.16, 1.14, -0.1, -28, 40], [-0.27, 1.0, 0.02, 4, 74]]) k.add(k.cone(0.085, 0.2, 7), HAIR, [x, y, z], [rx, 0, rz]);
      // 상자 테두리를 붙든 두 손
      for (const z of [1, -1]) arm(k, ONE, z, [0.21, 0.7, z * 0.2], { sleeve: OAT, mitt: 'trim', r: 0.068 });
      k.at();
    },
    always(p, time, s, fx) { // 뚜껑은 늘 조금 처져 벌어져 있다. 숨을 때는 넷이 차례로 닫힌다
      const k = Math.min(1, Math.max(0, s.tuck || 0)), a = span(k, 0.35, 0.8), b = span(k, 0.5, 1), w = (time * 0.3) % 1, peek = k > 0.98 && w < 0.16 ? Math.sin(w / 0.16 * PI) : 0; p.S.rz += -20 + (198 - peek * 30) * a; p.N.rz += 20 - 198 * a; p.J.rx += 20 - 198 * b; p.W.rx += -20 + 198 * b;
      if (k > 0) { p.B.y -= 0.18 * k; for (const n of ['FR', 'FL']) size(p[n], Math.max(0.001, 1 - k * 1.3)); p.H.y -= 0.4 * span(k, 0, 0.5); size(p.H, 1 - 0.24 * span(k, 0, 0.5)); for (const n of ['A', 'L']) size(p[n], Math.max(0.001, 1 - span(k, 0, 0.45))); if (k > 0.8) for (const [x, z, r] of [[0, 0, 0.24], [0.12, 0.13, 0.13], [-0.13, -0.1, 0.15]]) fx('ball', x, 0.5, z, [r * span(k, 0.8, 1), 0.05, r * span(k, 0.8, 1)]); }
    },
    idle(p, time, s) { const w = (time * 0.21) % 1, d = w < 0.22 ? Math.sin(w / 0.22 * PI) : 0; if (s.tuck) return; p.H.y -= d * 0.27; p.S.rz += d * 34; p.N.rz -= d * 34; p.H.ry += Math.sin(time * 1.1) * 16; for (const n of ['A', 'L']) p[n].y -= d * 0.02; }, // 이따금 상자 속으로 쏙 들어갔다 나온다
    move(p, time, s, fx) {
      if (s.clip === 'attack') { // 뛰쳐나가는 동안(게임이 attack 0.13초에 멈춘 채 moving 으로 부른다): 두 팔을 벌리고 난다
        p.B.y += 0.17 + Math.sin(time * 18) * 0.012; p.B.rz -= 24; p.H.rz += 16; p.H.y += 0.05; p.A.rz += 34; p.A.rx += 52; p.L.rz += 34; p.L.rx -= 52; for (const n of ['A', 'L']) size(p[n], 1.3); p.FR.rz -= 62; p.FL.rz -= 44; p.S.rz += 66 + Math.sin(time * 44) * 8; p.J.rx -= 46 + Math.sin(time * 40) * 8; p.W.rx += 46 + Math.sin(time * 40) * 8; p.N.rz += 14;
        for (let i = 0; i < 7; i++) { const k = (time * 3.4 + i / 7) % 1; fx('puff', -0.3 - k * 0.8, 0.15 + hash(i) * 0.5, (hash(i + 3) - 0.5) * 0.5, 0.13 * (1 - k)); } return;
      }
      run(p, ONE, time, { period: 0.29, swing: 54, hop: 0.07, lean: 8, arms: 0, sway: 6 }); const f = Math.sin(time / 0.29 * PI * 4) * 13; p.S.rz += f; p.N.rz -= f; p.J.rx -= f; p.W.rx += f; p.H.y += Math.sin(time / 0.29 * PI * 4 - 0.8) * 0.02; kick(fx, time, 0.29, -0.16, 2, 0.08);
    },
    beast(p, time, t, s) { raise(p, s, 120); },
    attack(p, t, s, fx) { // 상자째 몸을 내밀며 "찜!" 하고 손으로 친다. 닿는 때는 0.13초
      if (s.moving) return; const up = key(t, [[0, 0], [0.07, 1, 'out'], [0.13, 0, 'in']]), go = key(t, [[0.06, 0], [0.13, 1, 'in'], [0.22, 0.85], [0.5, 0]]); p.A.rz += up * 66 - go * 10; p.A.ry += go * 14; p.A.x += go * 0.17; size(p.A, 1 + go * 0.2); p.B.x += go * 0.19 - up * 0.05; p.B.rz += up * 9 - go * 20; p.B.ry += go * 24 - up * 16; p.H.rz += go * 8; p.FR.rz -= go * 34; p.FL.rz += go * 30; p.S.rz += up * 26 - go * 22; p.N.rz -= go * 40; p.J.rx -= go * 26; p.W.rx += go * 26; burst(fx, t, 0.12, 0.36, 0.78, 0.62, 0.12, 7, 0.34, 0.1);
    },
    skill(p, t, s, fx) { // 상자 속으로 움츠렸다가 두 팔을 번쩍 들고 튀어나온다. 나가는 때는 0.17초(그 뒤로는 게임이 움직이고 attack 을 부른다)
      const low = key(t, [[0, 0], [0.1, 1, 'out'], [0.17, 0, 'in']]), pop = key(t, [[0.11, 0], [0.22, 1, 'back'], [0.7, 1], [1, 0]]); p.H.y += -low * 0.3 + pop * 0.08; p.B.y += -low * 0.05 + pop * 0.12; squash(p.B, 1 - low * 0.12 + pop * 0.05); p.B.x += pop * (s.demo ? 0.4 : 0.06); p.B.rz -= pop * 9; p.A.rz += pop * 58; p.L.rz += pop * 58; p.A.rx += pop * 46; p.L.rx -= pop * 46; for (const n of ['A', 'L']) { size(p[n], 1 + pop * 0.45); p[n].y += pop * 0.06; } p.S.rz += low * 80 + pop * 20; p.N.rz -= low * 80 + pop * 20; p.J.rx -= low * 80 + pop * 24; p.W.rx += low * 80 + pop * 24; p.FR.rz -= pop * 26; p.FL.rz += pop * 30; if (pop > 0.5) { p.E.sy = 1.16; p.E.sz = 1.1; }
      for (let i = 0; i < 6; i++) { const k = span(t, 0.16 + i * 0.02, 0.55 + i * 0.03), c = i * PI / 3 + 0.3; if (k > 0 && k < 1) fx('star', Math.cos(c) * (0.35 + k * 0.45), 0.85 + k * 0.4, Math.sin(c) * (0.35 + k * 0.45), 0.11 * Math.sin(k * PI), M.HEX.gold, [0, i * 60, 0]); } burst(fx, t, 0.15, 0.48, 0, 0.2, 0, 10, 0.6, 0.13);
    },
    faint(p, t, s, fx) { flop(p, t, ONE, 0.29); const f = span(t, 0.12, 0.4); p.S.rz += f * 60 + Math.sin(t * 14) * 8 * (1 - span(t, 0.4, 0.8)); p.N.rz += f * 26; p.J.rx -= f * 30; p.W.rx += f * 30; dizzy(fx, t, 0.42, 1.0, -0.62, 0.86); burst(fx, t, 0.33, 0.64, -0.25, 0.05, 0, 9, 0.55, 0.12); vanish(p, t, fx, 1.04, 0.6, -0.2); },
  });

  // ───────── 강아지 산책꾼: 부대 색 누비옷을 입은 큰 바둑이가 앞에서 끌고, 발목까지 오는 긴 외투의 아이가 뒤로 젖힌 채 미끄러져 끌려간다 ─────────
  // 게임이 넘길 값: dog({ x, z, yaw } 제자리에서 개가 떨어진 칸과 도는 각. 물어 와!의 개가 나가 있는 동안)
  const PUP = { o: [0.36, 0, 0], s: 0.8 }, WALKER = { o: [-0.66, 0, 0], s: 0.95 }, PATCH = '#8d5f41', LED = { ...ONE, rightLeg: 'G', leftLeg: 'G' }, HOLD = [0.33, 0.53, 0.05], RING = [0.0, 0.9, 0];
  M.define('dogWalker', {
    name: '강아지 산책꾼', job: '움직이는 적을 쫓아가 문다', line: '산책을 시키는지 끌려다니는지 모를 아이', look: '부대 색 누비옷을 입은 큰 바둑이, 부대 색 줄, 발목까지 오는 긴 남색 외투와 부대 색 챙 모자', skillName: '물어 와!',
    r: 0.55, top: 1.34, long: 1.75, cx: -0.62, rig: { ...joints(ONE, WALKER.o, WALKER.s), ...beastRig(PUP.o, PUP.s), X: seat([0.36, 0.6, 0.12], WALKER.o, WALKER.s) }, dur: { attack: 0.55, skill: 1.7, die: 1.3 },
    build(k) {
      // 바둑이: 흰 털에 갈색 귀와 무늬, 부대 색 누비옷과 흰 털깃
      k.at(PUP.o, PUP.s); beastBody(k, { fur: 'trim', dark: PATCH, light: 'trim', wolf: false });
      k.on('N').add(k.ball(0.125, [0.72, 1, 0.8], 10), PATCH, [0.715, 1.035, -0.13], [0, 24, 0]).on('S').add(k.ball(0.17, [1.1, 0.62, 0.95], 10), PATCH, [-0.37, 0.7, 0.04]).on('W').add(k.ball(0.1, [1, 0.9, 1], 8), PATCH, [-0.44, 1.04, 0]);
      k.on('D').add(k.ball(0.296, [1.22, 1.0, 0.98], 15), 'P', [0.13, 0.575, 0]).add(k.flatRing(0.225, 0.066, 18).rotateZ(-58 * RAD), 'trim', [0.385, 0.69, 0]).add(k.ring(0.052, 0.018, 12), 'gold', RING); if (k.near) for (const x of [0.02, 0.24]) k.add(k.ring(0.29 - Math.abs(x - 0.13) * 0.22, 0.013, 18).rotateY(PI / 2), 'Pdark', [x, 0.577, 0]);
      k.on('N').add(k.ball(0.055, [1, 1, 1], 8), 'gold', [0.56, 0.66, 0]);
      // 아이: 줄줄이 누빈 긴 외투, 두 발은 썰매처럼 앞을 본다
      k.at(WALKER.o, WALKER.s).on('B'); for (const z of [-1, 1]) k.add(k.ball(0.11, [1.5, 0.72, 0.98], 9), RUBBER, [0.07, 0.07, z * 0.115]);
      k.add(k.lathe([[0, 0.11], [0.235, 0.11], [0.275, 0.145], [0.268, 0.21], [0.248, 0.235], [0.282, 0.275], [0.28, 0.345], [0.25, 0.37], [0.272, 0.41], [0.262, 0.475], [0.228, 0.5], [0.232, 0.54], [0.17, 0.62], [0, 0.64]], 18), NAVY).add(k.box(0.03, 0.4, 0.035, 0.012), 'trim', [0.272, 0.33, 0], [0, 0, 4]).add(k.flatRing(0.17, 0.062, 18), 'P', [0, 0.625, 0]).add(k.ball(0.16, [0.72, 0.75, 1.25], 10), NAVY, [-0.21, 0.63, 0]);
      head(k, ONE, { mouth: 'open', brow: [16, 23, 0.1] });
      // 챙 모자
      const r = [0, 0, 7]; k.on('T').add(k.dome(0.293, [1, 0.86, 1.02], 15), 'P', [-0.005, 0.975, 0], r).add(k.ball(0.21, [1.12, 0.15, 1.12], 12), 'P', [0.265, 1.02, 0], [0, 0, -4]).add(k.flatRing(0.292, 0.024, 20), 'trim', [-0.004, 0.985, 0], r).add(k.ball(0.035, [1, 0.7, 1], 7), 'trim', [-0.035, 1.232, 0]);
      for (const z of [1, -1]) arm(k, ONE, z, [0.29, 0.53, z * 0.045], { sleeve: NAVY, mitt: CAMEL, r: 0.084 });
      k.on('X').add(k.ball(0.075, [1, 1, 1], 9), 'gold', [0.36, 0.6, 0.12]);
    },
    always(p, time, s) { if (s.clip !== 'skill') size(p.X, 0.001); },
    idle(p, time) { p.B.rz += 4 + Math.sin(time * 1.4) * 2; p.H.ry += Math.sin(time * 0.7) * 10; },
    move(p, time, s, fx) { const w = time / 0.32 * PI * 2; p.B.rz += 19 + Math.sin(w) * 3; p.B.y += Math.max(0, Math.sin(w)) * 0.03; p.B.rx += Math.sin(time * 5) * 5; p.B.x -= 0.04; p.H.rz -= 10 + Math.sin(w - 0.6) * 4; p.T.y += Math.max(0, Math.sin(w - 1)) * 0.03; trail(fx, time, -0.72, 0.15, 6, 0.12); trail(fx, time + 0.2, 0.1, 0.12, 3, 0.07); },
    beast(p, time, t, s, clip, fx) {
      const g = M.UNITS.dogWalker.rig, away = s.dog, go = (clip === 'move' || s.moving || away) && !['die', 'stun'].includes(clip); if (go) gallop(p, (time / 0.32) % 1, PUP.s); beastRest(p, time, t, s, clip, PUP.s, go || clip === 'attack' || clip === 'skill');
      if (away) { p.D.x += away.x; p.D.z += away.z; p.D.ry += away.yaw || 0; } plant(p, g, PUP.s, clip); raise(p, s, 120);
      const k = p.root.sx, hand = carry(p.root, ORIGIN, carry(p.B, g.B, carry(p.A, g.A, seat(HOLD, WALKER.o, WALKER.s)))), ring = carry(p.root, ORIGIN, carry(p.D, g.D, seat([RING[0], RING[1] + 0.04, 0], PUP.o, PUP.s))); if (k > 0.1 && !away && !(s.demo && clip === 'skill' && t > 0.3 && t < 1.4)) rope(fx, hand, ring, 0.042 * k, TEAM(s), Math.max(0, 0.62 - Math.hypot(ring[0] - hand[0], ring[1] - hand[1])) * 0.5, 4);
    },
    attack(p, t, s, fx) { // 개가 왈칵 달려들어 문다. 아이는 앞으로 끌려간다. 무는 때는 0.13초
      const go = key(t, [[0, 0], [0.06, -0.45, 'out'], [0.13, 1, 'in'], [0.24, 0.8], [0.55, 0]]), on = Math.max(0, go), shake = Math.sin(t * 40) * span(t, 0.13, 0.17) * (1 - span(t, 0.3, 0.4)); p.D.x += go * 0.3; p.D.rz += go * -8; p.N.rz += key(t, [[0, 0], [0.06, 20, 'out'], [0.13, -22, 'in'], [0.32, -10], [0.55, 0]]); p.N.ry += shake * 18; p.J.rz += key(t, [[0, 0], [0.07, -44, 'out'], [0.11, -44], [0.14, -4, 'in'], [0.4, -8], [0.55, 0]]); p.W.rz -= on * 24;
      for (const [q, a] of [['FR', 1], ['FL', 0.8]]) p[q].rz += on * 46 * a; for (const q of ['KR', 'KL']) p[q].rz -= on * 34; p.B.rz += Math.min(0, go) * -14 - on * 17; p.B.x += on * 0.12; p.H.rz += on * 9; p.L.rz += on * 40; burst(fx, t, 0.12, 0.38, 1.35, 0.62, 0, 7, 0.38, 0.1);
    },
    skill(p, t, s, fx) { // 공을 던지고, 개가 쏜살같이 달려 나갔다가 돌아온다. 놓는 때는 0.27초
      const up = key(t, [[0, 0], [0.17, 1, 'out'], [0.27, 0, 'in']]), go = key(t, [[0.18, 0], [0.27, 1, 'in'], [0.5, 0.85], [0.85, 0]]); p.A.rz += up * 118 - go * 22; p.A.ry -= up * 16; p.B.rz += up * 13 - go * 17; p.B.ry += -up * 24 + go * 18; p.B.x += go * 0.07; p.L.rz += up * 30 - go * 20; p.H.rz += up * 6 + go * 6; if (t > 0.27) size(p.X, 0.001); lob(fx, s, t, 0.27, 0.72, -0.35, 1.1, 0.1, 2.5, 0.5, 0.075, 0.1, M.HEX.gold);
      const low = key(t, [[0, 0], [0.16, 1, 'out'], [0.3, 0, 'in']]); p.D.y -= low * 0.07; p.N.rz += low * 14; p.W.ry += Math.sin(t * 40) * 24 * low; if (!s.demo || t < 0.3 || t > 1.5) return;
      const out = key(t, [[0.3, 0], [0.8, 1.55, 'io'], [1.45, 0, 'io']]), turn = key(t, [[0.74, 0], [0.9, 180, 'io'], [1.36, 180], [1.5, 360, 'io']]); gallop(p, (t / 0.27) % 1, PUP.s); p.D.x += out; p.D.ry += turn;
    },
    faint(p, t, s, fx) { flop(p, t, LED, 0.2); dizzy(fx, t, 0.42, 1.0, -1.12, 0.74); burst(fx, t, 0.33, 0.66, -0.75, 0.05, 0, 9, 0.55, 0.12); vanish(p, t, fx, 1.04, 0.85, -0.1); },
  });

  // ───────── 윷놀이 할머니: 잿빛 쪽 찐 머리와 긴 금비녀, 어깨를 덮은 넓은 부대 색 숄, 커다란 윷가락 넷이 담긴 채반 ─────────
  // 게임이 넘길 값: yut(다음 끗 1 도 ~ 5 모). 채반의 윷가락이 배를 보인 수로 드러난다(모는 넷 다 엎어짐)
  const STICKS = ['S', 'N', 'J', 'W'], LANE = [-0.219, -0.073, 0.073, 0.219], TRAY = [0.5, 0.5, 0];
  M.define('yutGran', {
    name: '윷놀이 할머니', job: '윷을 던져 나온 만큼 아군을 빠르고 세게 한다', line: '던졌다 하면 윷 아니면 모라는 할머니', look: '머리 위에 틀어 올린 잿빛 쪽과 긴 금비녀, 어깨를 덮은 넓은 부대 색 숄, 커다란 윷가락 넷이 담긴 둥근 채반', skillName: '말 달리기',
    r: 0.48, top: 1.38, xParent: 'B', extra: { ...LEGS, S: 'X', N: 'X', J: 'X', W: 'X' }, rig: { ...joints(ONE), H: [0.06, 0.62, 0], E: [0.34, 0.88, 0], X: TRAY, ...Object.fromEntries(STICKS.map((b, i) => [b, [TRAY[0], TRAY[1] + 0.075, LANE[i]]])), cheeks: blush([0, 0, 0], 1, [0.09, 0.88, 0], 0.265) }, dur: { attack: 0.6, skill: 1.5, die: 1.3 },
    build(k) {
      // 흰 고무신과 퍼진 치마
      for (const [b, z] of [['FR', 1], ['FL', -1]]) k.on(b).add(k.ball(0.09, [1.45, 0.7, 1], 8), 'trim', [0.1, 0.05, z * 0.11]).add(k.tube(0.06, 0.06, 0.2, 7), OAT, [0.02, 0.16, z * 0.1]);
      k.on('B').add(k.lathe([[0, 0.1], [0.32, 0.1], [0.355, 0.125], [0.34, 0.2], [0.285, 0.34], [0.22, 0.47], [0, 0.49]], 20), '#94685c').add(k.flatRing(0.35, 0.022, 24), 'trim', [0, 0.125, 0]);
      // 숄: 앞으로 굽은 어깨를 덮는다. 아랫단은 흰 술
      const r = [0, 0, -10]; k.add(k.lathe([[0.18, 0.34], [0.36, 0.335], [0.395, 0.365], [0.37, 0.45], [0.28, 0.565], [0.18, 0.645], [0, 0.665]], 22), 'P', [-0.05, 0.02, 0], r).add(k.fluff(0.372, 0.034, 18), 'trim', [0.015, 0.36, 0], r).add(k.flatRing(0.185, 0.048, 18), 'Pdark', [0.065, 0.645, 0], [0, 0, -16]).add(k.ball(0.052, [0.7, 1, 1], 8), 'gold', [0.29, 0.515, 0]);
      // 머리: 가운데 가르마를 탄 잿빛 머리, 정수리 뒤의 쪽, 긴 비녀. 눈은 늘 웃는다
      const c = [0.09, 0.88, 0], r0 = 0.265; head(k, ONE, { c, r: r0, hair: SILVER, mouth: 'smile', eye: 0, open: 2.5, crown: true });
      for (const s of [-1, 1]) { k.on('E'); drawn(k, 'ink', { c, r: r0 }, s * 25, 3, 0.056, bow(0.042, 0.0135)); k.on('H'); drawn(k, ASH, { c, r: r0 }, s * 27, 15.5, 0.05, bow(0.014, 0.011, s * -0.012)); }
      for (const z of [-1, 1]) k.add(k.ball(0.17, [1.2, 0.62, 0.8], 10), SILVER, [0.115, 1.085, z * 0.115], [z * 24, 0, -14]); k.add(k.ball(0.15, [1, 0.92, 1.12], 12), SILVER, [-0.1, 1.2, 0]).add(k.flatRing(0.1, 0.04, 14), ASH, [-0.085, 1.118, 0], [0, 0, 8]).add(k.tube(0.021, 0.021, 0.56, 8), 'gold', [-0.1, 1.215, 0], [84, 0, 0]).add(k.ball(0.05, [1, 1, 1], 8), 'P', [-0.1, 1.243, 0.28]).add(k.ball(0.033, [1, 1, 1], 7), 'gold', [-0.1, 1.187, -0.28]); if (k.near) for (const z of [-1, 1]) k.add(k.box(0.2, 0.012, 0.014, 0.005), ASH, [0.12, 1.185, z * 0.1], [z * 24, z * 10, -16]);
      // 채반과 윷가락. 납작한 배는 밝고 둥근 등은 짙다
      k.on('X').add(k.lathe([[0, 0.475], [0.31, 0.475], [0.375, 0.52], [0.392, 0.545], [0.375, 0.562], [0.33, 0.53], [0.295, 0.512], [0, 0.51]], 24).scale(0.94, 1, 1.04), STRAW, [TRAY[0], 0, 0]).add(k.flatRing(0.387, 0.029, 26).scale(0.94, 1, 1.04), 'P', [TRAY[0], 0.553, 0]);
      STICKS.forEach((b, i) => { const l = 0.54 - Math.abs(LANE[i]) * 0.72, y = TRAY[1] + 0.075; k.on(b).add(k.lathe([[0, -l / 2], [0.034, -l / 2], [0.048, -l * 0.36], [0.052, 0], [0.048, l * 0.36], [0.034, l / 2], [0, l / 2]], 10).rotateZ(PI / 2).scale(1, 0.95, 1), COCOA, [TRAY[0], y - 0.004, LANE[i]]).add(k.box(l * 0.93, 0.042, 0.084, 0.014), '#fbe7bd', [TRAY[0], y + 0.024, LANE[i]]); if (k.near) for (const x of [-0.12, 0, 0.12]) for (const a of [45, -45]) k.add(k.box(0.066, 0.008, 0.015, 0.003), COCOA, [TRAY[0] + x * (l / 0.44), y + 0.047, LANE[i]], [0, a, 0]); });
      for (const z of [1, -1]) arm(k, ONE, z, [0.36, 0.5, z * 0.3], { sleeve: OAT, mitt: SKIN, r: 0.074 });
    },
    always(p, time, s) { const n = s.yut || 3, flat = n > 4 ? 0 : n; STICKS.forEach((b, i) => { if (i >= flat) p[b].rx += 180; }); }, // 배를 보인 수 = 끗. 모는 하나도 없다
    idle(p, time) { p.H.rz += Math.sin(time * 1.5) * 4 - 3; p.X.y += Math.sin(time * 1.5) * 0.008; p.B.rx += Math.sin(time * 1.1) * 1.5; },
    move(p, time, s, fx) { const a = time / 0.3 * PI * 2; p.FR.rz += Math.sin(a) * 34; p.FL.rz -= Math.sin(a) * 34; p.B.y += Math.abs(Math.sin(a)) * 0.03; p.B.rx += Math.cos(a) * 5; p.B.rz -= 5; p.H.rz += 3; p.X.rx -= Math.cos(a) * 4; STICKS.forEach((b, i) => { p[b].y += Math.max(0, Math.sin(a * 2 + i)) * 0.018; }); kick(fx, time, 0.3, -0.24, 2, 0.08); },
    beast(p, time, t, s) { raise(p, s); },
    attack(p, t, s, fx) { // 채반을 한 손에 얹고 눈을 휙 던진다. 놓는 때는 0.2초
      p.A.rz += key(t, [[0, 0], [0.12, 140, 'out'], [0.21, 14, 'in'], [0.36, 8], [0.6, 0]]); p.A.ry += key(t, [[0.12, 0], [0.21, 18], [0.6, 0]]); p.B.ry += key(t, [[0, 0], [0.12, -24, 'out'], [0.21, 18, 'in'], [0.4, 12], [0.6, 0]]); p.B.rz += key(t, [[0, 0], [0.12, 9, 'out'], [0.21, -9, 'in'], [0.6, 0]]); p.X.z -= key(t, [[0, 0], [0.12, 0.05], [0.6, 0]]); p.X.rx += key(t, [[0, 0], [0.12, 7], [0.6, 0]]); p.H.rz += key(t, [[0, 0], [0.12, 8], [0.21, -6], [0.6, 0]]); if (t > 0.04 && t < 0.2) fx('ball', 0.0 + t * 0.9, 0.96 + t * 1.1, 0.24, 0.1); lob(fx, s, t, 0.2, 0.55, 0.4, 1.0, 0.18, 2.1, 0.15, 0.105);
    },
    skill(p, t, s, fx) { // 채반을 낮췄다가 윷가락 넷을 번쩍 던져 올린다. 놓는 때는 0.27초, 떨어지는 때는 0.9초
      const low = key(t, [[0, 0], [0.16, 1, 'out'], [0.27, 0, 'in']]), up = key(t, [[0.2, 0], [0.3, 1, 'out'], [0.8, 0.7], [0.9, 0, 'in']]), land = key(t, [[0.88, 0], [0.94, 1, 'out'], [1.1, 0]]); p.B.rz += low * -10 + up * 13; p.X.y += -low * 0.12 + up * 0.17 - land * 0.05; p.A.rz += -low * 14 + up * 24; p.L.rz += -low * 14 + up * 24; p.H.rz += up * 17 - land * 8; squash(p.B, 1 - low * 0.1 + up * 0.04 - land * 0.05);
      STICKS.forEach((b, i) => { const k = span(t, 0.25 + i * 0.018, 0.86 + i * 0.02); if (k <= 0 || k >= 1) return; const h = Math.sin(k * PI); p[b].y += h * (0.62 + (i % 2) * 0.16); p[b].x += h * 0.1; p[b].z += LANE[i] * h * 0.9; p[b].rx += k * 720; p[b].ry += h * (i - 1.5) * 34; });
      burst(fx, t, 0.87, 1.2, 0.5, 0.6, 0, 8, 0.45, 0.09); const w = span(t, 0.9, 1.35); if (w > 0 && w < 1) fx('zone', 0, 0, 0, 0.4 + EASE.out(w) * 1.5, '#ffe58a', [0.6 * (1 - w)]); for (let i = 0; i < 5; i++) { const k = span(t, 0.9 + i * 0.03, 1.35 + i * 0.03), c = i * 1.257; if (k > 0 && k < 1) fx('star', 0.5 + Math.cos(c) * k * 0.5, 0.65 + k * 0.55, Math.sin(c) * k * 0.5, 0.1 * Math.sin(k * PI), M.HEX.gold, [0, i * 50, 0]); }
    },
    faint(p, t, s, fx) { flop(p, t, ONE, 0.24); const f = EASE.out(span(t, 0.05, 0.5)), a = p.B.rz * RAD, C = Math.cos(a), S = Math.sin(a), fly = Math.sin(span(t, 0.05, 0.46) * PI); // 채반은 몸에서 떨어져 발치에 놓이고, 윷가락은 그 둘레로 흩어진다
      const c = joints(ONE).B, x = 0.5 + f * 0.36 - c[0] - p.B.x, y = 0.5 - f * 0.46 + fly * 0.34 - c[1] - p.B.y; p.X.x = c[0] + x * C + y * S - TRAY[0]; p.X.y = c[1] - x * S + y * C - TRAY[1]; p.X.rz = -p.B.rz + fly * 24;
      STICKS.forEach((b, i) => { const far = [[0.1, -0.44, 34], [0.34, -0.16, -58], [0.2, 0.36, 16], [-0.14, 0.52, -40]][i]; p[b].x += f * far[0]; p[b].y += fly * (0.42 + (i % 2) * 0.16) - f * 0.05; p[b].z += f * (far[1] - LANE[i]); p[b].ry += f * far[2]; p[b].rx += f * 360; }); dizzy(fx, t, 0.42, 1.0, -0.52, 0.8); burst(fx, t, 0.33, 0.64, -0.2, 0.05, 0, 9, 0.5, 0.12); vanish(p, t, fx, 1.04); },
  });

  // ───────── 줄다리기 패: 한 줄로 서서 굵은 밧줄을 쥔 세 아이. 위에서 보면 밧줄에 꿴 구슬 셋이다 ─────────
  // 게임이 넘길 값: pull(0~1. 당기는 동안 몸을 뒤로 눕힌다)
  const CREW = [{ b: 'B', legs: ['FR', 'FL'], o: [0.5, 0, -0.21], s: 0.84 }, { b: 'S', legs: ['KR', 'KL'], o: [-0.06, 0, 0.21], s: 0.76 }, { b: 'J', legs: ['FR2', 'FL2'], o: [-0.66, 0, -0.17], s: 1.0 }], CORD = 0.5;
  M.define('tugTeam', {
    name: '줄다리기 패', job: '밧줄로 적 여럿을 걸어 끌어당긴다', line: '"영차, 영차!" 셋이서 한 몸인 아이들', look: '한 줄로 선 부대 색 웃옷의 세 아이, 부대 색 머리띠, 부대 색 매듭을 묶은 굵은 밧줄', skillName: '줄다리기',
    r: 0.6, top: 1.34, long: 1.55, xParent: null, extra: { W: null, X: 'W', FR: 'B', FL: 'B', S: null, KR: 'S', KL: 'S', J: null, FR2: 'J', FL2: 'J', N: 'J' },
    rig: { ...joints(ONE, CREW[0].o, CREW[0].s), S: CREW[1].o, J: CREW[2].o, N: CREW[2].o, ...Object.fromEntries(CREW.flatMap((c) => c.legs.map((n, i) => [n, seat([0, 0.3, i ? -0.105 : 0.105], c.o, c.s)]))), W: [0.3, CORD, 0], X: [0.8, CORD, 0] }, dur: { attack: 0.75, skill: 1.7, die: 1.4 },
    build(k) {
      CREW.forEach((c, i) => {
        const at = (v) => seat(v, c.o, c.s), grip = (x) => [(x - c.o[0]) / c.s, CORD / c.s, -c.o[2] / c.s]; k.at(c.o, c.s); c.legs.forEach((n, j) => { const z = j ? -0.105 : 0.105; k.on(n).add(k.tube(0.09, 0.094, 0.22, 9), NAVY, [0, 0.21, z]).add(k.ball(0.105, [1.32, 0.8, 1.02], 8), BOOT, [0.032, 0.08, z]); });
        const fat = i === 2 ? 1.14 : 1; k.on(c.b).add(k.lathe([[0, 0.24], [0.24, 0.24], [0.285, 0.28], [0.285, 0.36], [0.245, 0.5], [0.175, 0.61], [0, 0.635]], 17).scale(fat, 1, fat), 'P').add(k.lathe([[0.292, 0.3], [0.295, 0.335], [0.283, 0.385], [0.276, 0.39]], 17).scale(fat, 1, fat), 'trim').add(k.flatRing(0.17, 0.05, 15), 'trim', [0, 0.625, 0]);
        const who = i ? { eye: c.b, head: c.b } : ONE; head(k, who, { mouth: ['open', 'grin', 'flat'][i], brow: [[-20, 21, 0.11], [-12, 21, 0.1], [-24, 20, 0.12]][i], hair: [HAIR, '#5d3b2a', '#33262b'][i], open: 2.4, crown: true });
        k.on(i ? c.b : 'H').add(k.flatRing(0.287, 0.047, 20).scale(1, 1.35, 1), 'P', [0.01, 0.985, 0], [0, 0, 9]); for (const z of k.near ? [-1, 1] : [1]) k.add(k.box(0.2, 0.07, 0.028, 0.012), 'P', [-0.36, 0.92, z * 0.045], [z * 14, z * 16, 26]); // 머리띠와 뒤로 묶은 꼬리
        if (i === 0) k.on('H').add(k.ball(0.11, [1.15, 1, 1], 9), HAIR, [-0.2, 1.17, 0]).add(k.ball(0.085, [1.3, 0.85, 0.9], 8), HAIR, [-0.34, 1.13, 0], [0, 0, 30]); if (i === 1) k.add(k.ball(0.2, [1.1, 0.5, 1.15], 9), '#5d3b2a', [0.06, 1.11, 0]);
        // 두 손으로 밧줄을 쥔다
        const s = Math.sign(-c.o[2]), near = [0, 0.54, s * 0.2 * fat], farS = [0, 0.54, -s * 0.2 * fat], g1 = grip(c.o[0] + 0.24 * c.s), g2 = grip(c.o[0] + 0.05 * c.s); k.on(i ? c.b : s > 0 ? 'A' : 'L'); limb(k, near, g1, 0.082, 'P', 0.074, 8).add(k.ball(0.088, [1, 1, 1], 7), OAT, g1); if (!k.near) return; k.on(i ? c.b : s > 0 ? 'L' : 'A'); limb(k, farS, g2, 0.08, 'P', 0.072, 8).add(k.ball(0.086, [1, 1, 1], 7), OAT, g2); // 멀리용은 뒷손을 뺀다
      });
      // 밧줄: 짚 색 줄에 부대 색 매듭. 앞 끝(X)은 따로 휘두른다
      k.at().on('W'); limb(k, [-1.02, CORD - 0.03, 0], [0.82, CORD, 0], 0.074, STRAW, 0.074, 10); for (let i = 0; i < 6; i++) k.add(k.tube(0.09, 0.09, 0.13, 12), 'P', [-0.86 + i * 0.32, CORD - 0.01, 0], [0, 0, 90]);
      k.add(k.ball(0.11, [1, 1, 1], 9), STRAW, [-1.06, CORD - 0.03, 0]).on('X'); limb(k, [0.8, CORD, 0], [1.1, CORD - 0.05, 0], 0.074, STRAW, 0.072, 10).add(k.tube(0.09, 0.09, 0.11, 12), 'P', [0.94, CORD - 0.025, 0], [0, 0, 82]).add(k.ball(0.13, [1, 1, 1], 11), 'P', [1.15, CORD - 0.06, 0]).add(k.cone(0.115, 0.22, 9), STRAW, [1.31, CORD - 0.09, 0], [0, 0, 78]);
    },
    heave(p, k) { for (const c of CREW) { p[c.b].rz += 25 * k; p[c.b].x -= 0.03 * k; for (const n of c.legs) p[n].rz += 13 * k; } p.W.x -= 0.21 * k; p.W.y -= 0.035 * k; p.H.rz -= 9 * k; }, // 셋이 함께 뒤로 눕는다
    always(p, time, s, fx) { if (s.pull > 0 && s.clip !== 'die') { M.UNITS.tugTeam.heave(p, s.pull * (0.8 + 0.2 * Math.sin(time * 16))); for (let i = 0; i < 6; i++) { const k = (time * 2.4 + i / 6) % 1, c = CREW[i % 3]; fx('puff', c.o[0] + 0.1 + k * 0.3, 0.05 + Math.sin(k * PI) * 0.12, c.o[2] + (i % 2 ? 0.12 : -0.12), 0.1 * (1 - k)); } } },
    idle(p, time) { const k = 0.5 + Math.sin(time * 2.1) * 0.16; M.UNITS.tugTeam.heave(p, k); p.S.ry += Math.sin(time * 1.3) * 5; p.J.ry += Math.sin(time * 1.1 + 1) * 4; p.X.rz -= 10 + Math.sin(time * 2.1) * 6; },
    move(p, time, s, fx) { const a = time / 0.42 * PI * 2; CREW.forEach((c, j) => { const w = Math.sin(a - j * 1.1); p[c.legs[0]].rz += w * 42; p[c.legs[1]].rz -= w * 42; p[c.b].y += Math.abs(w) * 0.05; p[c.b].rz += 4; p[c.b].rx += Math.cos(a - j * 1.1) * 3; }); p.W.y += Math.abs(Math.sin(a)) * 0.03; p.W.x += 0.05; p.X.rz += Math.sin(a * 2) * 12 - 8; kick(fx, time, 0.42, -0.6, 3, 0.11); },
    beast(p, time, t, s, clip) { raise(p, s, 130); if (clip === 'hit' || clip === 'stun') for (const n of ['S', 'J']) { p[n].rz += p.B.rz * 0.7; p[n].rx += p.B.rx * 0.7; } },
    attack(p, t, s, fx) { // 밧줄 앞 끝을 크게 휘둘러 앞을 쓴다. 닿는 때는 0.27초
      const a = key(t, [[0, 0], [0.16, 82, 'out'], [0.31, -74, 'in'], [0.42, -60], [0.75, 0]]), go = key(t, [[0, 0], [0.16, -0.5, 'out'], [0.27, 1, 'in'], [0.44, 0.7], [0.75, 0]]); p.X.ry += a; size(p.X, 1 + Math.max(0, go) * 0.35); p.W.ry += a * 0.06; p.B.ry += a * 0.42; p.B.rz -= go * 9; p.B.x += go * 0.06; p.A.ry += a * 0.2; p.L.ry += a * 0.2; for (const n of ['S', 'J']) { p[n].rz += Math.max(0, go) * 7; p[n].ry += a * 0.1; }
      for (let i = 0; i < 9; i++) { const k = span(t, 0.2 + i * 0.013, 0.56 + i * 0.014), c = (62 - i * 15) * RAD, d = 0.6 + EASE.out(k) * 0.3; if (k > 0 && k < 1) fx('puff', 0.8 + Math.cos(c) * d, 0.28 + Math.sin(k * PI) * 0.2 * (0.5 + hash(i)), -Math.sin(c) * d, 0.15 * (1 - k) * (0.7 + hash(i + 3) * 0.6)); }
    },
    skill(p, t, s, fx) { // 밧줄 끝을 머리 위로 돌리다 던지고, 셋이 "영차!" 하며 세 번 당긴다. 거는 때는 0.4초
      const wind = key(t, [[0, 0], [0.3, 1, 'out'], [0.4, 0, 'in']]), beats = Math.max(0, Math.sin(span(t, 0.46, 1.42) * PI * 3)), pull = key(t, [[0.42, 0], [0.54, 0.75, 'out'], [1.42, 0.9], [1.7, 0]]) + beats * 0.35; p.X.rz += wind * 74; p.X.ry += t < 0.4 ? wind * Math.sin(t * 26) * 40 : 0; p.B.rz += wind * 6; p.H.rz += wind * 8; p.A.rz += wind * 26; p.L.rz += wind * 26; M.UNITS.tugTeam.heave(p, pull); if (beats > 0.3) p.E.sy = 0.4;
      if (s.demo && t > 0.4 && t < 1.5) { size(p.X, 0.001); const len = t < 0.52 ? span(t, 0.4, 0.52) * 2.3 : 2.3 - EASE.io(span(t, 0.55, 1.42)) * 1.5, x0 = 0.8 + p.W.x; rope(fx, [x0, CORD, 0], [x0 + len, CORD - 0.1, 0], 0.115, STRAW, t < 0.52 ? -0.1 : 0, 3); fx('ball', x0 + len, CORD - 0.1, 0, 0.13, TEAM(s)); } else if (!s.demo && t > 0.4 && t < 1.1) size(p.X, 0.001);
      for (let i = 0; i < 6; i++) { const k = (t * 2.6 + i / 6) % 1, c = CREW[i % 3]; if (pull > 0.4) fx('puff', c.o[0] + 0.12 + k * 0.3, 0.05 + Math.sin(k * PI) * 0.12, c.o[2] + (i % 2 ? 0.12 : -0.12), 0.11 * (1 - k)); }
    },
    faint(p, t, s, fx) { // 줄이 툭 끊어진 것처럼 셋이 저마다 넘어진다
      const a = key(t, [[0.04, 0], [0.38, 1, 'in']]), b = key(t, [[0.08, 0], [0.42, 1, 'in']]), c = key(t, [[0.12, 0], [0.46, 1, 'in']]); p.B.rx -= a * 82; p.B.z -= a * 0.12; p.B.y += a * 0.17; p.S.rx += b * 82; p.S.z += b * 0.12; p.S.y += b * 0.15; p.J.rz += c * 82; p.J.x += c * 0.14; p.J.y += c * 0.23; p.E.sy = 0.2; p.E.sz = 1.25; for (const m of CREW) m.legs.forEach((n, i) => { p[n].rz += Math.sin(t * 13 + i * PI) * 22 * span(t, 0.42, 0.55) * (1 - span(t, 0.95, 1.05)); });
      p.W.y -= key(t, [[0.05, 0], [0.36, CORD - 0.07, 'in']]); p.W.ry += a * 9; p.X.ry -= a * 30; dizzy(fx, t, 0.44, 1.08, 0.44, 0.62, -0.75); burst(fx, t, 0.34, 0.72, -0.1, 0.06, 0, 12, 0.85, 0.16); vanish(p, t, fx, 1.14, 0.95, -0.1);
    },
  });

  Object.assign(HIT, { spinner: { attack: 0.2, skill: 0.5 }, hider: { attack: 0.13, skill: 0.17 }, dogWalker: { attack: 0.13, skill: 0.27 }, yutGran: { attack: 0.2, skill: 0.27 }, tugTeam: { attack: 0.27, skill: 0.4 } });
})();
