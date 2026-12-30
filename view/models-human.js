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
  const eyed = (g, R) => { const p = g.attributes.position, e = []; for (let i = 0; i < p.count; i++) e.push(p.getZ(i) / R, p.getY(i) / (R * 1.32), 1); g.setAttribute('eye', new T.Float32BufferAttribute(e, 3)); return g; };
  // 얼굴: 까만 눈, 분홍 볼, 작은 살색 코(눈사람의 당근 코가 없다)
  const face = (k, b, { c, r, sy = 0.97, up = 2, mouth = 'smile', brow, lash, eye = 1 }) => {
    const stick = (g, paint, az, el, out = 1) => { const e = (el + up) * RAD, a = az * RAD; g.rotateZ(e).rotateY(-a); return k.add(g, paint, [c[0] + Math.cos(e) * Math.cos(a) * r * out, c[1] + Math.sin(e) * r * sy * out, c[2] + Math.cos(e) * Math.sin(a) * r * out]); };
    const R = 0.056 * eye;
    for (const s of [-1, 1]) {
      k.on(b.eye); stick(eyed(k.ball(R, [0.42, 1.32, 1], 9), R), 'ink', s * 25, 4, 0.985);
      k.on(b.head); stick(k.ball(0.055, [0.26, 0.7, 1.05], 8), 'cheek', s * 47, -13, 0.995);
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
})();
